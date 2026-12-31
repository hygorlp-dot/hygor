import sys
import unittest
from unittest import mock

import processador


class IntervaloRodadaTests(unittest.TestCase):
    def test_espera_cinco_minutos_entre_rodadas(self):
        # A 15 s o processador sozinho passava da cota de processador da Vercel.
        esperas=[]
        class Parar(Exception):pass
        def dormir(segundos):
            esperas.append(segundos)
            raise Parar
        config={'automacao':{'apiUrl':'https://exemplo.test/api','companyId':'c','estabelecimentos':[]},'cofreArquivo':':memory:'}
        with mock.patch.object(sys,'argv',['processador.py']), \
             mock.patch.dict(processador.os.environ,{'PONTO_ASSINATURA_CONFIG':'x','PONTO_FISCAL_AUTOMACAO_TOKEN':'t'*32,'PONTO_WHATSAPP_HABILITADO':'0'},clear=False), \
             mock.patch.object(processador.Path,'read_text',return_value=processador.json.dumps(config)), \
             mock.patch.object(processador,'Cofre'), \
             mock.patch.object(processador.Processador,'rodada',return_value={}), \
             mock.patch.object(processador.Processador,'__init__',return_value=None), \
             mock.patch.object(processador.time,'sleep',dormir):
            with self.assertRaises(Parar):processador.main()
        self.assertEqual(esperas,[300])


if __name__=='__main__':unittest.main()
