"""Ensaio isolado JS -> processador -> SQLite -> acesso. Sem rede ou assinatura real."""
import base64
import hashlib
import json
import sys
import tempfile
from pathlib import Path
from datetime import datetime
from comprovantes import Cofre
from processador import Processador

payload=json.load(sys.stdin)
origem=payload['origem']; company='empresa-sintetica-local'; estab='estab-sintetico'
now=datetime.fromisoformat('2026-11-04T14:00:00+00:00')
with tempfile.TemporaryDirectory(prefix='ponto-comprovante-ensaio-') as tmp:
    policy=Path(tmp)/'politica.json'
    policy.write_text(json.dumps({'versaoRecorte':2,'liberarAPartirDe':'2026-11-04T03:00:00Z',
        'companyId':company,'modo':'somente_pdf_oficial',
        'envioHabilitado':False,'bloqueios':[], 'escopoSolicitado':{
            'fuso':'America/Bahia','incluirDiasAnteriores':False,'dataLocal':'2026-11-03',
            'normalDesde':'2026-11-04','normalNovasBatidas':True}}))
    cofre=Cofre(Path(tmp)/'cofre.sqlite',lambda:now.timestamp())
    calls=[]
    # A assinatura é dublê explícito; a validação criptográfica real é outro ensaio.
    raw=b'%PDF-1.7\nSIMULACAO SEM VALIDADE FISCAL'
    manifesto={**origem,'companyId':company,'status':'assinado_validado','padrao':'PAdES',
        'sha256':hashlib.sha256(raw).hexdigest()}
    def api(body):
        calls.append(body['operacao'])
        if body['operacao']=='listar':return {'eventos':[origem] if body['aposNsr']==0 else [],'proximoNsr':1}
        if body['operacao']=='prontidao':return payload['resposta']
        if body['operacao']=='emitir':
            cofre.salvar(company,base64.b64encode(raw).decode(),manifesto)
            return {'arquivo':cofre.obter(company,origem['eventId'])}
        raise AssertionError('OPERACAO_INESPERADA')
    p=Processador({'companyId':company,'estabelecimentos':[estab],'exigirProntidaoFiscal':True,
        'politicaEnvioArquivo':str(policy)},cofre,api,None,agora=lambda:now)
    p.rodada();p.rodada()
    access=cofre.acesso(company,origem['employeeId'])
    visible=cofre.consultar(company,access['token'])
    print(json.dumps({'simulacao':True,'calls':calls,'visiveis':len(visible['comprovantes']),
        'pdfPersistido':cofre.obter(company,origem['eventId']) is not None,
        'politicaInalterada':json.loads(policy.read_text())['envioHabilitado'] is False}))
    cofre.fechar()
