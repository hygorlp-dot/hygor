"""Monitor separado: somente provas operacionais. Nao emite PDF ou WhatsApp."""
import argparse
import base64
import json
import os
import socket
import sqlite3
import struct
import time
import uuid
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

SERVIDORES = ('a.st1.ntp.br','b.st1.ntp.br','c.st1.ntp.br','d.st1.ntp.br')
class SemRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): raise ValueError('REDIRECT_RECUSADO')

def validar_url(url, local=False):
    p=urlsplit(url)
    if p.username or p.password or p.fragment or p.query: raise ValueError('URL_INVALIDA')
    if p.scheme=='https' and p.hostname: return url
    if local and p.scheme=='http' and p.hostname in ('127.0.0.1','localhost'): return url
    raise ValueError('HTTPS_OBRIGATORIO')

def requisitar(url, token, payload, timeout=5):
    r=Request(url,json.dumps({'action':'ponto-operacao-monitor',**payload}).encode(),
        {'Content-Type':'application/json','Authorization':'Bearer '+token})
    with build_opener(SemRedirect).open(r,timeout=timeout) as response:
        raw=response.read(1000001)
        if len(raw)>1000000: raise ValueError('RESPOSTA_EXCESSIVA')
        return json.loads(raw)

class FilaMonitor:
    def __init__(self,path):
        self.db=sqlite3.connect(path,timeout=5)
        self.db.execute('PRAGMA journal_mode=WAL')
        self.db.executescript("""CREATE TABLE IF NOT EXISTS sequencias(estab TEXT PRIMARY KEY,seq INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS provas(desafio TEXT PRIMARY KEY,estab TEXT,seq INTEGER,prova TEXT,estado TEXT NOT NULL DEFAULT 'pendente');
        CREATE TABLE IF NOT EXISTS diagnosticos(id INTEGER PRIMARY KEY,estab TEXT,instante REAL,codigo TEXT);""")
    def sequencia(self,estab):
        with self.db:
            self.db.execute('BEGIN IMMEDIATE')
            self.db.execute('INSERT INTO sequencias VALUES(?,1) ON CONFLICT(estab) DO UPDATE SET seq=seq+1',(estab,))
            return self.db.execute('SELECT seq FROM sequencias WHERE estab=?',(estab,)).fetchone()[0]
    def guardar(self,estab,seq,desafio,prova):
        with self.db:self.db.execute('INSERT OR IGNORE INTO provas(desafio,estab,seq,prova) VALUES(?,?,?,?)',(desafio,estab,seq,json.dumps(prova)))
    def pendentes(self,estab):
        return self.db.execute("SELECT desafio,prova FROM provas WHERE estab=? AND estado='pendente' ORDER BY seq",(estab,)).fetchall()
    def confirmar(self,desafio):
        with self.db:self.db.execute("UPDATE provas SET estado='registrado' WHERE desafio=?",(desafio,))
    def diagnostico(self,estab,codigo):
        with self.db:self.db.execute('INSERT INTO diagnosticos(estab,instante,codigo) VALUES(?,?,?)',(estab,time.time(),codigo))
    def close(self):self.db.close()

def medir_ntp(timeout=1.5):
    for host in SERVIDORES:
        try:
            with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:
                s.settimeout(timeout);s.connect((host,123))
                inicio=time.monotonic();t0=time.time()*1000
                seg=int(t0/1000)+2208988800;frac=int((t0/1000-int(t0/1000))*2**32)
                pacote=bytearray(48);pacote[0]=35;struct.pack_into('!II',pacote,40,seg,frac)
                s.send(pacote);resposta=s.recv(512);t3=time.time()*1000
                if len(resposta)<48:raise ValueError('NTP_CURTO')
                return {'servidor':host,'t0Ms':t0,'t3Ms':t3,'respostaBase64':base64.b64encode(resposta).decode(),
                    'duracaoNtpMonotonicaMs':(time.monotonic()-inicio)*1000,'fimNtpMonotonicoMs':time.monotonic()*1000}
        except (OSError,ValueError):continue
    return None

class Monitor:
    def __init__(self,fila,api,estabelecimentos,ajustar=False,ntp=medir_ntp,relogio=lambda:time.time()*1000,monotonico=lambda:time.monotonic()*1000):
        self.fila,self.api,self.estabelecimentos=fila,api,estabelecimentos
        self.ajustar,self.ntp,self.relogio,self.monotonico=ajustar,ntp,relogio,monotonico
    def descarregar(self,estab):
        for desafio,prova in self.fila.pendentes(estab):
            r=self.api({'operacao':'registrar','estabelecimentoId':estab,'prova':json.loads(prova)})
            if r.get('registrado') is not True:raise ValueError('REGISTRO_NAO_CONFIRMADO')
            self.fila.confirmar(desafio)
    def rodada(self):
        for estab in self.estabelecimentos:
            try:
                self.descarregar(estab)
                amostra=self.ntp() if self.ajustar else None
                desafio=str(uuid.uuid4());seq=self.fila.sequencia(estab)
                inicio=self.monotonico();ida=self.relogio()
                result=self.api({'operacao':'sondar','estabelecimentoId':estab,'desafio':desafio,'sequencia':seq})
                volta=self.relogio();duracao=self.monotonico()-inicio
                prova=result.get('prova')
                if not isinstance(prova,dict) or not isinstance(prova.get('dados'),str) or not isinstance(prova.get('assinatura'),str):raise ValueError('SEM_PROVA')
                # Correlacao minima local; a assinatura e validada pelo backend.
                p=json.loads(base64.urlsafe_b64decode(prova['dados']+'='*(-len(prova['dados'])%4)))
                if p.get('desafio')!=desafio or p.get('sequencia')!=seq or p.get('estabelecimentoId')!=estab:raise ValueError('PROVA_DE_OUTRA_SONDA')
                self.fila.guardar(estab,seq,desafio,prova)
                self.descarregar(estab)
                if amostra:
                    amostra.update(idaMs=ida,voltaMs=volta,duracaoMonotonicaMs=duracao,
                        duracaoEntreNtpESondaMs=inicio-amostra.pop('fimNtpMonotonicoMs'))
                    r=self.api({'operacao':'ajustar-relogio','estabelecimentoId':estab,'prova':prova,'amostra':amostra})
                    if r.get('error'):self.fila.diagnostico(estab,'hora_requer_conferencia')
            except Exception:
                # Rede/monitor fora do ar nao prova falha do REP nem retorno de energia.
                self.fila.diagnostico(estab,'consulta_inconclusiva_ou_registro_pendente')

def main():
    p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--uma-vez',action='store_true');p.add_argument('--ajustar-relogio',action='store_true');a=p.parse_args()
    c=json.loads(Path(a.config).read_text(encoding='utf-8-sig'))
    token=os.environ.get('PONTO_MONITOR_TOKEN','')
    if len(token)<32:raise SystemExit('TOKEN_MONITOR_AUSENTE')
    url=validar_url(c['apiUrl'],local=os.environ.get('PONTO_MONITOR_LOCAL')=='1')
    fila=FilaMonitor(c['filaArquivo'])
    try:
        m=Monitor(fila,lambda body:requisitar(url,token,body),c['estabelecimentos'],ajustar=a.ajustar_relogio)
        while True:
            m.rodada()
            if a.uma_vez:break
            time.sleep(max(60,int(c.get('intervaloSegundos',300))))
    finally:fila.close()
if __name__=='__main__':main()
