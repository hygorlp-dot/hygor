import base64
import json
import tempfile
import unittest
from pathlib import Path
from monitor import FilaMonitor, Monitor, validar_url

class MonitorTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.path=str(Path(self.temp.name)/'fila.sqlite3');self.f=FilaMonitor(self.path);self.calls=[];self.falha=False
    def tearDown(self):self.f.close();self.temp.cleanup()
    def api(self,b):
        self.calls.append(b)
        if b['operacao']=='registrar':
            if self.falha:raise TimeoutError()
            return {'registrado':True}
        data={'desafio':b['desafio'],'sequencia':b['sequencia'],'estabelecimentoId':b['estabelecimentoId']}
        return {'prova':{'dados':base64.urlsafe_b64encode(json.dumps(data).encode()).decode(),'assinatura':'sintetica'}}
    def test_restart_preserva_e_reenvia_somente_prova_operacional(self):
        self.falha=True;Monitor(self.f,self.api,['e']).rodada();self.assertEqual(len(self.f.pendentes('e')),1)
        self.f.close();self.f=FilaMonitor(self.path);self.falha=False;Monitor(self.f,self.api,['e']).rodada()
        self.assertEqual(self.f.pendentes('e'),[]);self.assertEqual([b['operacao'] for b in self.calls],['sondar','registrar','registrar','sondar','registrar'])
        self.assertEqual(self.calls[1]['prova'],self.calls[2]['prova'])
    def test_timeout_nao_inventa_falha_do_rep(self):
        def api(_):raise TimeoutError()
        Monitor(self.f,api,['e']).rodada();self.assertEqual(self.f.pendentes('e'),[])
        self.assertEqual(self.f.db.execute('select count(*) from diagnosticos').fetchone()[0],1)
    def test_prova_de_outra_sonda_nao_e_guardada(self):
        def api(b):
            r=self.api(b);r['prova']['dados']=base64.urlsafe_b64encode(b'{}').decode();return r
        Monitor(self.f,api,['e']).rodada();self.assertEqual(self.f.pendentes('e'),[])
    def test_sequencia_nao_reinicia(self):
        self.assertEqual(self.f.sequencia('e'),1);self.f.close();self.f=FilaMonitor(self.path);self.assertEqual(self.f.sequencia('e'),2)
    def test_sem_ajuste_nao_consulta_ntp(self):
        def ntp():self.fail('NTP inesperado')
        Monitor(self.f,self.api,['e'],ntp=ntp).rodada();self.assertEqual(len(self.calls),2)
    def test_ajuste_carrega_intervalo_monotonico_entre_ntp_e_sonda(self):
        def api(b):
            if b['operacao']=='ajustar-relogio':self.calls.append(b);return {'ajuste':True}
            return self.api(b)
        civil=iter([2030,2050]);mono=iter([1030,1050])
        Monitor(self.f,api,['e'],ajustar=True,ntp=lambda:{'fimNtpMonotonicoMs':1021},relogio=lambda:next(civil),monotonico=lambda:next(mono)).rodada()
        a=self.calls[-1]['amostra'];self.assertEqual(a['duracaoEntreNtpESondaMs'],9);self.assertEqual(a['duracaoMonotonicaMs'],20)
        self.assertNotIn('fimNtpMonotonicoMs',a)
    def test_config_https_sem_token_na_url(self):
        self.assertEqual(validar_url('https://example.invalid/api/data'),'https://example.invalid/api/data')
        for url in ['http://example.invalid','https://a:b@example.invalid','https://example.invalid/?token=x']:
            with self.assertRaises(ValueError):validar_url(url)
        self.assertEqual(validar_url('http://127.0.0.1:1234',local=True),'http://127.0.0.1:1234')

if __name__=='__main__':unittest.main()
