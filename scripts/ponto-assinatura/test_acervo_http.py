"""Acervo sintetico populado via HTTP real, SQLite persistente e PDF real.

O manifesto de assinatura e duble EXCLUSIVO da fixture de armazenamento.
Nao usa /recibos/salvar, certificado real, WhatsApp ou configuracao permanente;
nao demonstra assinatura ICP-Brasil nem autoriza emissao oficial.
"""
import base64
import hashlib
import json
import tempfile
import threading
import unittest
from datetime import datetime, timezone
from pathlib import Path
from http.server import HTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from unittest.mock import patch
from comprovantes import Cofre
from worker import handler, renderizar


class AcervoHttpTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(prefix='acervo-http-sintetico-')
        self.path=Path(self.tmp.name)/'cofre.sqlite'
        self.now=datetime(2026,11,6,21,tzinfo=timezone.utc).timestamp()
        self.secret='fixture-http-local-sem-validade-oficial-00000000'
        self.pdf=renderizar([['Validade','ENSAIO SINTETICO - NAO ASSINADO'],['Pessoa','PESSOA A SINTETICA']],{})
        self.factory=patch('worker.Cofre',lambda arquivo:Cofre(arquivo,agora=lambda:self.now))
        self.factory.start()
        self.seed('empresa-a','pessoa-a','a0',self.now)
        self.seed('empresa-a','pessoa-a','a48',self.now-48*3600)
        self.seed('empresa-a','pessoa-a','a72',self.now-72*3600)
        self.seed('empresa-a','pessoa-b','b0',self.now)
        self.seed('empresa-b','pessoa-a','outra',self.now)
        self.server=HTTPServer(('127.0.0.1',0),handler({'cofreArquivo':str(self.path)},self.secret))
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True)
        self.thread.start()
        self.base='http://127.0.0.1:'+str(self.server.server_port)

    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.thread.join()
        self.factory.stop();self.tmp.cleanup()

    def seed(self,company,pessoa,event,marked):
        c=Cofre(self.path,agora=lambda:self.now)
        try:
            manifesto={'companyId':company,'employeeId':pessoa,'eventId':event,'nsr':1,
                'marcadoEm':datetime.fromtimestamp(marked,timezone.utc).isoformat(),
                'status':'assinado_validado','padrao':'PAdES','sha256':hashlib.sha256(self.pdf).hexdigest()}
            c.salvar(company,base64.b64encode(self.pdf).decode(),manifesto)
        finally:c.fechar()

    def post(self,route,payload,secret=True):
        headers={'Content-Type':'application/json'}
        if secret:headers['Authorization']='Bearer '+self.secret
        with urlopen(Request(self.base+'/recibos/'+route,data=json.dumps(payload).encode(),headers=headers),timeout=5) as r:
            return r.status,r.headers,json.load(r)

    def acesso(self,company='empresa-a',employee='pessoa-a'):
        return self.post('acesso',{'companyId':company,'employeeId':employee})[2]['token']

    def test_pdf_das_48_horas_e_anterior_sem_envio_sao_consultaveis(self):
        token=self.acesso()
        status,headers,r=self.post('consultar',{'companyId':'empresa-a','prova':token})
        self.assertEqual(status,200);self.assertEqual(headers['Cache-Control'],'no-store')
        self.assertEqual({x['eventId'] for x in r['comprovantes']},{'a0','a48','a72'})
        for event in ['a0','a48','a72']:
            status,headers,result=self.post('consultar',{'companyId':'empresa-a','prova':token,'eventId':event})
            self.assertEqual(status,200);self.assertEqual(headers['Cache-Control'],'no-store')
            out=result['arquivo']
            raw=base64.b64decode(out['base64']);self.assertEqual(raw,self.pdf)
            self.assertEqual(hashlib.sha256(raw).hexdigest(),out['manifesto']['sha256'])
        c=Cofre(self.path)
        try:self.assertEqual(c.db.execute("select distinct envio from recibos").fetchall(),[('pendente',)])
        finally:c.fechar()

    def test_nao_cruza_empresa_titular_ou_evento_e_nao_revela_tokens(self):
        token=self.acesso()
        for payload in [
            {'companyId':'empresa-b','prova':token},
            {'companyId':'empresa-a','prova':token,'eventId':'b0'},
            {'companyId':'empresa-a','prova':token,'eventId':'outra'},
            {'companyId':'empresa-a','prova':'52998224725'},
        ]:
            with self.assertRaises(HTTPError) as fail:self.post('consultar',payload)
            body=fail.exception.read().decode();self.assertEqual(fail.exception.code,422)
            self.assertNotIn(token,body);self.assertNotIn(self.secret,body);fail.exception.close()
        with self.assertRaises(HTTPError) as fail:self.post('acesso',{'companyId':'empresa-a','employeeId':'pessoa-a'},secret=False)
        self.assertEqual(fail.exception.code,403);fail.exception.close()

    def test_rotacao_revogacao_expiracao_e_reabertura_persistem(self):
        old=self.acesso();new=self.acesso()
        with self.assertRaises(HTTPError) as fail:self.post('consultar',{'companyId':'empresa-a','prova':old})
        fail.exception.close()
        self.assertEqual(len(self.post('consultar',{'companyId':'empresa-a','prova':new})[2]['comprovantes']),3)
        self.post('revogar',{'companyId':'empresa-a','employeeId':'pessoa-a'})
        with self.assertRaises(HTTPError) as fail:self.post('consultar',{'companyId':'empresa-a','prova':new})
        fail.exception.close()
        expiring=self.acesso();self.now+=90*86400
        with self.assertRaises(HTTPError) as fail:self.post('consultar',{'companyId':'empresa-a','prova':expiring})
        fail.exception.close()

    def test_paginacao_http_com_novo_recibo_nao_oculta_os_anteriores(self):
        for n in range(205):self.seed('empresa-a','pessoa-a','p'+str(n).zfill(4),self.now-3600)
        token=self.acesso();ids=[];cursor=None
        for page in range(3):
            payload={'companyId':'empresa-a','prova':token}
            if cursor:payload['antes']=cursor
            r=self.post('consultar',payload)[2];ids.extend(x['eventId'] for x in r['comprovantes']);cursor=r['proximo']
            if page==0:self.now+=1;self.seed('empresa-a','pessoa-a','novo',self.now)
            if not cursor:break
        self.assertEqual(len(ids),208);self.assertEqual(len(set(ids)),208)
        self.assertIn('a48',ids);self.assertNotIn('novo',ids)

    def test_evento_vazio_nao_se_transforma_em_listagem(self):
        token=self.acesso()
        for event in ['',False,0,[],{}]:
            with self.assertRaises(HTTPError) as fail:self.post('consultar',{'companyId':'empresa-a','prova':token,'eventId':event})
            self.assertEqual(fail.exception.code,422);fail.exception.close()


if __name__=='__main__':unittest.main()
