import copy
import unittest
from processador import prontidao_liberada

CODES = ['INPI','DESENVOLVEDOR','ASSINATURA','ATESTADO','INTEGRIDADE','AFD',
         'ACESSO_TRABALHADOR','HLB','ARP','COLETOR']
def resposta():
    return {'workerConectado':True, 'prontidao':{'podePrepararEmissao':True,
        'requisitos':[{'codigo':'AEJ','status':'pendente'}],
        'comprovantes':{'versao':1,'podeEmitir':True,
            'requisitos':[{'codigo':c,'status':'evidencia_informada'} for c in CODES]}}}

class ProntidaoDocumentoTests(unittest.TestCase):
    def test_jornada_aberta_sem_aej_nao_bloqueia_comprovante(self):
        r=resposta(); antes=copy.deepcopy(r)
        self.assertTrue(prontidao_liberada(r));self.assertEqual(r,antes)

    def test_cada_requisito_restante_continua_obrigatorio(self):
        for code in CODES:
            for mode in ('ausente','pendente'):
                with self.subTest(code=code,mode=mode):
                    r=resposta(); items=r['prontidao']['comprovantes']['requisitos']
                    item=next(i for i in items if i['codigo']==code)
                    if mode=='ausente':items.remove(item)
                    else:item['status']='pendente'
                    self.assertFalse(prontidao_liberada(r))

    def test_versao_legada_duplicados_desconhecidos_e_flags_incoerentes_bloqueiam(self):
        for mode in ('legado','versao','boolean','duplicado','novo','emitir','preparar','worker'):
            with self.subTest(mode=mode):
                r=resposta(); c=r['prontidao']['comprovantes']
                if mode=='legado':del r['prontidao']['comprovantes']
                if mode=='versao':c['versao']=2
                if mode=='boolean':c['versao']=True
                if mode=='duplicado':c['requisitos'][1]=c['requisitos'][0]
                if mode=='novo':c['requisitos'].append({'codigo':'NOVO','status':'evidencia_informada'})
                if mode=='emitir':c['podeEmitir']=False
                if mode=='preparar':r['prontidao']['podePrepararEmissao']=False
                if mode=='worker':r['workerConectado']=False
                self.assertFalse(prontidao_liberada(r))
