"""HTTP/SQLite reais e PDFs sintéticos; validação ICP é dublê explícito.
Não usa certificado real, produção, acervo permanente ou WhatsApp.
"""
import asyncio
import base64
import hashlib
import io
import json
import tempfile
import threading
import unittest
from pathlib import Path
from http.server import HTTPServer
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from unittest.mock import patch
from reportlab.pdfgen import canvas
from comprovantes import Cofre
from worker import handler
from worker import renderizar
from vinculo_pdf import normalizar_vinculo, validar_vinculo_pdf

PREFIX='MARCELL-PONTO-VINCULO-1:'
def vinculo():
    return {'versao':1,'companyId':'empresa-sintetica','employeeId':'pessoa-sintetica',
        'eventId':'33333333-3333-4333-8333-000000000001',
        'estabelecimentoId':'11111111-1111-4111-8111-111111111111','nsr':1,
        'marcadoEm':'2026-11-04T10:00:00.000Z','timezone':'America/Bahia'}
def pdf(binding):
    output=io.BytesIO();c=canvas.Canvas(output)
    if binding is not None:c.setSubject(PREFIX+json.dumps(binding,sort_keys=True,separators=(',',':')))
    c.drawString(40,780,'PDF SINTETICO PARA TESTE DE VINCULO - NAO ICP-BRASIL');c.save();return output.getvalue()

class VinculoPdfHttpTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(prefix='vinculo-pdf-local-');self.path=Path(self.tmp.name)/'cofre.sqlite'
        async def validation_stub(*args):return {k:True for k in ['integridade','confiavel','icpBrasil','documentoInteiro','desenvolvedorConferido']}|{'revogacao':'verificada'}
        self.stub=patch('worker.validar',validation_stub);self.stub.start()
        self.token='fixture-isolada-nao-e-segredo-operacional-00000'
        self.server=HTTPServer(('127.0.0.1',0),handler({'cofreArquivo':str(self.path)},self.token))
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.thread.join();self.stub.stop();self.tmp.cleanup()
    def post(self,raw,metadata):
        m={**metadata,'status':'assinado_validado','padrao':'PAdES','sha256':hashlib.sha256(raw).hexdigest()}
        payload={'companyId':metadata['companyId'],'base64':base64.b64encode(raw).decode(),'manifesto':m}
        req=Request('http://127.0.0.1:'+str(self.server.server_port)+'/recibos/salvar',data=json.dumps(payload).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer '+self.token})
        try:
            with urlopen(req,timeout=5) as response:return response.status,json.load(response)
        except HTTPError as error:
            try:return error.code,json.load(error)
            finally:error.close()
    def count(self):
        c=Cofre(self.path)
        try:return c.db.execute('select count(*) from recibos').fetchone()[0]
        finally:c.fechar()
    def test_pdf_sem_vinculo_nao_pode_ser_atribuido_por_manifesto(self):
        code,_=self.post(pdf(None),vinculo());self.assertEqual(code,422);self.assertEqual(self.count(),0)
    def test_identidades_externas_diferentes_do_pdf_sao_recusadas(self):
        original=vinculo();raw=pdf(original)
        for field,value in [('employeeId','outra-pessoa'),('eventId','outro-evento'),('companyId','outra-empresa'),('nsr',2),('estabelecimentoId','outro-estabelecimento'),('marcadoEm','2026-11-04T11:00:00.000Z'),('timezone','America/Recife')]:
            with self.subTest(field=field):
                code,_=self.post(raw,{**original,field:value});self.assertEqual(code,422);self.assertEqual(self.count(),0)
    def test_vinculo_valido_e_repeticao_preservam_um_unico_pdf(self):
        metadata=vinculo();raw=pdf(metadata)
        self.assertEqual(self.post(raw,metadata)[0],200);self.assertEqual(self.post(raw,metadata)[0],200);self.assertEqual(self.count(),1)
class VinculoPdfCriptograficoTests(unittest.TestCase):
    def test_vinculo_renderizado_permanece_coberto_por_pades_sintetico(self):
        from test_assinador import AssinaturaTests
        from assinador import assinar,validar
        fixture=AssinaturaTests(methodName='test_pades_assina_valida_e_nao_se_declara_icp')
        fixture.setUp()
        try:
            metadata=vinculo()
            raw=renderizar([['Validade','SIMULACAO CRIPTOGRAFICA - NAO ICP-BRASIL']],{},metadata)
            signed,report=asyncio.run(assinar(raw,'pdf',fixture.config))
            self.assertEqual(validar_vinculo_pdf(signed,metadata),metadata)
            self.assertFalse(report['icpBrasil']);self.assertTrue(report['integridade']);self.assertTrue(report['documentoInteiro'])
            self.assertTrue(asyncio.run(validar(signed,'pdf',fixture.config))['confiavel'])
            with self.assertRaises(ValueError):validar_vinculo_pdf(signed,{**metadata,'employeeId':'outra-pessoa'})
        finally:fixture.tearDown()
    def test_formato_de_vinculo_invalido_e_recusado_antes_de_renderizar(self):
        for field,value in [('versao',True),('versao',2),('nsr',True),('nsr',0),('companyId',''),('employeeId',' x '),('marcadoEm','2026-11-04T10:00:00'),('timezone','FUSO-INEXISTENTE')]:
            with self.subTest(field=field,value=value):
                with self.assertRaises(Exception):normalizar_vinculo({**vinculo(),field:value})

if __name__=='__main__':unittest.main()
