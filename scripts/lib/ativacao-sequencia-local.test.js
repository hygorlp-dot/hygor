// @vitest-environment node
import { expect,it } from 'vitest';
import { createHash } from 'node:crypto';
import { snapshotFixture } from '../../server/ponto-eletronico/fiscal/fixtures.test-helper.js';
import { calcularHashLocal } from '../../src/domains/ponto-eletronico/evento.js';
import { avaliarAtivacaoLocal,classificarBatidaNoCorte,selarCorteDeEnsaio,conferirSeloDeEnsaio } from './ativacao-sequencia-local.mjs';
const H='0'.repeat(64),sha=v=>createHash('sha256').update(v).digest('hex');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',C='33333333-3333-4333-8333-333333333333';
const dev='44444444-4444-4444-8444-444444444444';
async function fixture(){
 const s=await snapshotFixture(),e={...s.eventos[0].payload,deviceId:dev,estabelecimentoId:A,localSequence:1,localPreviousHash:H};
 e.localHash=await calcularHashLocal(e,sha);
 const p={versao:1,modo:'ensaio_sintetico',companyId:'fixture',origemSha256:'a'.repeat(64),origens:[A,B],destino:C,
  corte:'2026-11-04T12:00:00-03:00',inventarioAtualConferido:true,topoDestino:{ultimoNsr:0,ultimoHash:H},preservarOrigensParaRecebimento:true,
  dispositivosEsperados:[{deviceId:dev,estabelecimentoId:A}],inventario:[{deviceId:dev,estabelecimentoId:A,
   conferidoNoAparelho:true,conferidoEm:'2026-11-04T11:00:00-03:00',ultimaSequenciaLocal:1,ultimaSequenciaAceita:0,
   hashAceito:H,hashLocal:e.localHash,quantidadePendente:1,eventosPendentes:[e],reparearAgora:false}]};
 return {p,e,binding:{deviceId:dev,estabelecimentoId:A,companyId:'fixture'}};
}
it('ensaio admite fila antiga conhecida, sem reaparelhar, zerar ou alterar os eventos',async()=>{
 const {p}=await fixture(),before=JSON.stringify(p);
 expect(await avaliarAtivacaoLocal(p)).toMatchObject({aptaParaEnsaio:true,podeAtivarProducao:false});
 expect(await selarCorteDeEnsaio(p)).toMatchObject({estado:'ativada_somente_em_ensaio',corte:p.corte,pdfsOficiaisLiberados:false});
 expect(JSON.stringify(p)).toBe(before);
});
it.each(['corte','inventarioAtualConferido','topoDestino','preservarOrigensParaRecebimento'])('não libera %s desconhecido',async key=>{
 const {p}=await fixture();delete p[key];expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
 await expect(selarCorteDeEnsaio(p)).rejects.toThrow('ATIVACAO_LOCAL_BLOQUEADA');
});
it('fila desconhecida, inconsistente ou não inventariada não é tratada como vazia',async()=>{
 for(const change of [d=>d.quantidadePendente=null,d=>d.eventosPendentes=[],d=>d.ultimaSequenciaAceita=2,d=>d.hashLocal=H,d=>d.conferidoNoAparelho=false]){
  const {p}=await fixture();change(p.inventario[0]);expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
 }
 const {p}=await fixture();p.inventario.push({...p.inventario[0]});expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
});
it('reparear com pendência, trocar origem ou adulterar payload é bloqueado',async()=>{
 for(const change of [d=>d.reparearAgora=true,d=>d.estabelecimentoId=B,d=>d.eventosPendentes[0].cpf='11144477735']){
  const {p}=await fixture();change(p.inventario[0]);expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
 }
});
it('topo pré-existente no destino é conferido, sem reinício implícito',async()=>{
 const {p}=await fixture();p.topoDestino={ultimoNsr:9,ultimoHash:'b'.repeat(64)};
 const r=await selarCorteDeEnsaio(p);expect(r.politica.topoDestino).toEqual(p.topoDestino);
});
it('somente fixture pode selar ativação; corte fica vinculado ao hash da política',async()=>{
 const {p}=await fixture(),a=await selarCorteDeEnsaio(p),b=await selarCorteDeEnsaio(p);
 expect(a.sha256).toBe(b.sha256);p.corte='2026-11-04T13:00:00-03:00';expect((await selarCorteDeEnsaio(p)).sha256).not.toBe(a.sha256);
 p.modo='preparacao_local';await expect(selarCorteDeEnsaio(p)).rejects.toThrow('SO_E_PERMITIDO_ATIVAR_ENSAIO_SINTETICO');
});
it('alteração posterior do corte ou do inventário invalida o checksum do ensaio',async()=>{
 const {p}=await fixture(),s=await selarCorteDeEnsaio(p);
 expect(conferirSeloDeEnsaio(s)).toEqual(p);
 s.politica.inventario[0].quantidadePendente=0;
 expect(()=>conferirSeloDeEnsaio(s)).toThrow('SELO_DE_ENSAIO_DIVERGENTE');
});
it('plano malformado e dispositivo sem identidade não liberam ensaio',async()=>{
 expect((await avaliarAtivacaoLocal(null)).aptaParaEnsaio).toBe(false);
 const {p}=await fixture();p.dispositivosEsperados=[{}];p.inventario=[null];
 expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
});
it('destino explicitamente ausente e esquema não instalado não viram topo zero válido',async()=>{
 for(const key of ['destinoPresenteNoServidor','historicoAdministrativoInstalado']){
  const {p}=await fixture();p[key]=false;expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
 }
});
it('aparelho revogado com fila pendente ou desconhecida exige resolução, sem reativação automática',async()=>{
 const {p}=await fixture();p.inventario[0].statusNoServidor='revogado';
 expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
 p.inventario[0].quantidadePendente=null;expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
});
it('fila vazia conferida de aparelho revogado não exige mudar seu status',async()=>{
 const {p}=await fixture(),d=p.inventario[0];
 Object.assign(d,{statusNoServidor:'revogado',ultimaSequenciaLocal:0,hashLocal:H,quantidadePendente:0,eventosPendentes:[]});
 expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(true);expect(d.statusNoServidor).toBe('revogado');
});
it('pendente antiga sempre mantém a origem, inclusive recebida ou capturada após o corte',async()=>{
 const {p,e,binding}=await fixture(),before=JSON.stringify(e);
 expect(classificarBatidaNoCorte(p,e,binding)).toMatchObject({destino:A,fluxo:'origem_historica',depoisDoCorte:false});
 expect(classificarBatidaNoCorte(p,{...e,marcadoEm:'2026-11-04T16:00:00Z'},binding)).toMatchObject({destino:A,requerConferencia:true,aptoParaPdfCanonico:false});
 expect(JSON.stringify(e)).toBe(before);
});
it('destino comum respeita antes, exatamente no corte e depois; identidade não pode ser remapeada',async()=>{
 const {p,e}=await fixture(),binding={deviceId:dev,estabelecimentoId:C,companyId:'fixture'};
 const n={...e,estabelecimentoId:C};
 expect(classificarBatidaNoCorte(p,n,binding).fluxo).toBe('aguardar_conferencia_sem_nsr');
 expect(classificarBatidaNoCorte(p,{...n,marcadoEm:p.corte},binding).fluxo).toBe('sequencia_comum_em_ensaio');
 expect(()=>classificarBatidaNoCorte(p,e,binding)).toThrow('IDENTIDADE_DA_CAPTURA_DIVERGENTE');
 expect(()=>classificarBatidaNoCorte(p,e,{...binding,companyId:'outra'})).toThrow('IDENTIDADE_DE_APARELHO_INVALIDA');
});
it('coletor antigo sem campo de estabelecimento exige vínculo original conferido, sem editar o payload',async()=>{
 const {p,e,binding}=await fixture();delete e.estabelecimentoId;e.localHash=await calcularHashLocal(e,sha);
 p.inventario[0].hashLocal=e.localHash;
 expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(false);
 p.inventario[0].vinculoOriginalConferido=true;
 expect((await avaliarAtivacaoLocal(p)).aptaParaEnsaio).toBe(true);
 expect(classificarBatidaNoCorte(p,e,binding).destino).toBe(A);expect(e.estabelecimentoId).toBeUndefined();
});
