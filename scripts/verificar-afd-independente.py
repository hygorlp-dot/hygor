"""Verificador de bytes AFD 004, independente do gerador JS. Nao valida CAdES.
Regra tecnica ensaiada: SHA-256 encadeia campos hash existentes, somente tipo 7.
"""
import argparse
import hashlib
import json
import re
from datetime import datetime
from pathlib import Path

def crc_kermit(data):
    crc=0
    for byte in data:
        for bit in range(8):
            mix=(crc^(byte>>bit))&1
            crc>>=1
            if mix:crc^=0x8408
    return ('%04X'%crc).encode()

def verificar(data,hash_anterior='',ancoras=None):
    errors=[];parts=data.split(b'\r\n');ancoras=ancoras or {}
    if parts.pop()!=b'' or len(parts)<3 or any(not x or b'\n' in x or b'\r' in x for x in parts):return {'ok':False,'erros':['QUEBRAS_INVALIDAS']}
    header=parts.pop(0);signature=parts.pop();trailer=parts.pop()
    if len(header)!=302 or header[250:253]!=b'004' or crc_kermit(header[:-4])!=header[-4:]:errors.append('CABECALHO_INVALIDO')
    if signature!=b'ASSINATURA_DIGITAL_EM_ARQUIVO_P7S'.ljust(100):errors.append('ASSINATURA_EXTERNA_AUSENTE')
    counts={t:0 for t in (2,3,4,5,6,7)};last_nsr=0;previous=hash_anterior.encode();hashes={}
    for line in parts:
        if len(line)<10 or not re.fullmatch(rb'[0-9]+ *',line[:9]):errors.append('NSR_INVALIDO');continue
        nsr=int(line[:9]);kind=int(line[9:10]) if line[9:10].isdigit() else 0
        if nsr<1 or nsr<=last_nsr:errors.append('NSR_FORA_DE_ORDEM')
        last_nsr=nsr
        if kind not in counts:errors.append('TIPO_INVALIDO');continue
        counts[kind]+=1
        if len(line)!={2:331,4:73,5:118,6:36,7:137}.get(kind):errors.append('TAMANHO_INVALIDO');continue
        if kind in (2,4,5) and crc_kermit(line[:-4])!=line[-4:]:errors.append('CRC_INVALIDO')
        stamps=[line[10:34]]+([line[34:58]] if kind==4 else [line[46:70]] if kind==7 else [])
        for stamp in stamps:
            try:
                if not re.fullmatch(rb'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00[+-]\d{4}',stamp):raise ValueError()
                datetime.strptime(stamp.decode(),'%Y-%m-%dT%H:%M:%S%z')
            except (ValueError,UnicodeError):errors.append('HORARIO_INVALIDO')
        if kind==6 and line[34:36] not in (b'02',b'07',b'08'):errors.append('EVENTO_INVALIDO')
        if kind==5 and line[34:35] not in (b'I',b'A',b'E'):errors.append('OPERACAO_INVALIDA')
        if kind==7:
            if line[70:72] not in (b'01',b'02',b'03',b'04',b'05') or line[72:73] not in (b'0',b'1'):errors.append('CAPTURA_INVALIDA')
            if str(nsr) in ancoras:previous=ancoras[str(nsr)].encode()
            if previous and not re.fullmatch(rb'[a-f0-9]{64}',previous):errors.append('ANCORA_INVALIDA')
            expected=hashlib.sha256(line[:73]+previous).hexdigest().encode()
            if expected!=line[73:137]:errors.append('HASH_INVALIDO')
            previous=line[73:137];hashes[str(nsr)]=previous.decode()
    expected=b'999999999'+b''.join(str(counts[t]).encode().ljust(9) for t in (2,3,4,5,6,7))+b'9'
    if trailer!=expected:errors.append('TRAILER_INVALIDO')
    return {'ok':not errors,'erros':errors,'contagens':counts,'hashes':hashes,'assinaturaVerificada':False,
        'regraHash':'sha256_tipo7_anterior_v1','contextoExterno':bool(hash_anterior or ancoras)}

def main():
    p=argparse.ArgumentParser();p.add_argument('arquivo');p.add_argument('--hash-anterior',default='');p.add_argument('--contexto');a=p.parse_args()
    contexto=json.loads(Path(a.contexto).read_text(encoding='utf-8')) if a.contexto else {}
    r=verificar(Path(a.arquivo).read_bytes(),a.hash_anterior,contexto);print(json.dumps(r));raise SystemExit(0 if r['ok'] else 1)
if __name__=='__main__':main()
