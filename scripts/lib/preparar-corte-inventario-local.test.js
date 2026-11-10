// @vitest-environment node
import {expect,it} from 'vitest';
import {prepararCorteDeInventario} from './preparar-corte-inventario-local.mjs';
import {avaliarAtivacaoLocal} from './ativacao-sequencia-local.mjs';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',C='33333333-3333-4333-8333-333333333333',D='44444444-4444-4444-8444-444444444444',H='0'.repeat(64);
function fixture(){
 const context={companyId:'fixture',cnpj:'11222333000181',destinoLocal:C,origens:[A,B],obras:['a','b'],origemSha256:'a'.repeat(64)};
 const reading={consultadoEm:'2026-11-10T19:00:00Z',estabelecimentos:[{company_id:'fixture',id:A,numero_inscricao:null}],tabelaAdministrativaFiscalInstalada:false,
  aparelhos:[{company_id:'fixture',id:D,nome:'SINTETICO',obra_id:'a',estabelecimento_id:A,status:'ativo',ultima_sequencia_local:38,ultimo_hash_local:'b'.repeat(64),eventos_recebidos:38,maior_sequencia_local_recebida:38,hash_ultimo_evento_recebido:'b'.repeat(64)}],
  topos:[{company_id:'fixture',estabelecimento_id:A,ultimo_nsr:81,registros_fiscais:81,maior_nsr_recebido:81,ultimo_hash_fiscal:'c'.repeat(64),hash_ultimo_registro_recebido:'c'.repeat(64)}]};
 return {context,reading};
}
it('topo recebido preenche somente servidor; fila e corte continuam desconhecidos',async()=>{
 const {context,reading}=fixture(),before=JSON.stringify(reading);const r=prepararCorteDeInventario(reading,context);
 expect(r.plano.inventario[0]).toMatchObject({ultimaSequenciaAceita:38,ultimaSequenciaLocal:null,quantidadePendente:null,conferidoNoAparelho:false});
 expect(r.plano.corte).toBeNull();expect(r.plano.cortePreparado.naoUsarHorarioDaConsultaComoCorte).toBe(true);
 expect(r.plano.topoDestino).toMatchObject({ultimoNsr:null,estado:'destino_nao_instalado'});
 expect((await avaliarAtivacaoLocal(r.plano)).aptaParaEnsaio).toBe(false);expect(JSON.stringify(reading)).toBe(before);
});
it('cadastro com zero eventos também não é prova de fila vazia',()=>{
 const {context,reading}=fixture();Object.assign(reading.aparelhos[0],{ultima_sequencia_local:0,ultimo_hash_local:H,eventos_recebidos:0,maior_sequencia_local_recebida:null});
 const r=prepararCorteDeInventario(reading,context);expect(r.resumo.noRecorte[0].filaLocal.quantidade).toBeNull();
});
it('contador real existente é preservado, sem usar o zero da preparação',()=>{
 const {context,reading}=fixture();reading.estabelecimentos.push({company_id:'fixture',id:C,tipo_inscricao:'cnpj',numero_inscricao:context.cnpj});
 reading.topos.push({company_id:'fixture',estabelecimento_id:C,ultimo_nsr:97,ultimo_hash_fiscal:'d'.repeat(64)});
 expect(prepararCorteDeInventario(reading,context).plano.topoDestino).toMatchObject({ultimoNsr:97,ultimoHash:'d'.repeat(64)});
});
it('outro cadastro MARCELL já existente é identificado; duplicidade não é ocultada',()=>{
 const {context,reading}=fixture();reading.estabelecimentos.push({company_id:'fixture',id:D,tipo_inscricao:'cnpj',numero_inscricao:context.cnpj});
 expect(prepararCorteDeInventario(reading,context).plano.destino).toBe(D);
 reading.estabelecimentos.push({company_id:'fixture',id:C,tipo_inscricao:'cnpj',numero_inscricao:context.cnpj});
 expect(()=>prepararCorteDeInventario(reading,context)).toThrow('MAIS_DE_UM_ESTABELECIMENTO');
});
it('cadastro revogado continua identificado e fila desconhecida bloqueada',async()=>{
 const {context,reading}=fixture();reading.aparelhos[0].status='revogado';
 const r=prepararCorteDeInventario(reading,context);expect(r.resumo.revogados).toBe(1);
 expect((await avaliarAtivacaoLocal(r.plano)).pendencias).toContain('FILA_DE_APARELHO_REVOGADO_NAO_ESCLARECIDA');
});
it('aparelho fora das obras não é silenciosamente incluído na migração',()=>{
 const {context,reading}=fixture();reading.aparelhos[0].obra_id='fora';reading.aparelhos[0].estabelecimento_id=null;
 const r=prepararCorteDeInventario(reading,context);expect(r.resumo.foraDoRecorte).toHaveLength(1);expect(r.plano.inventario).toHaveLength(0);
});
