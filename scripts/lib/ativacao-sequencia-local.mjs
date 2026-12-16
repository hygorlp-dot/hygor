// Política de preparação/ensaio. Não é gancho instalado na API ou liberação fiscal.
import { createHash } from 'node:crypto';
import { instante } from '../../server/ponto-eletronico/fiscal/campos.js';
import { validarEvento, calcularHashLocal } from '../../src/domains/ponto-eletronico/evento.js';
const hash=v=>createHash('sha256').update(v).digest('hex');
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
function stamp(value){try{instante(value);return Date.parse(value);}catch{return null;}}
export async function avaliarAtivacaoLocal(p){
 const pendencias=[];const add=c=>{if(!pendencias.includes(c))pendencias.push(c);};
 if(p?.versao!==1||typeof p?.companyId!=='string'||!p.companyId.trim()||!uuid(p?.destino)||!Array.isArray(p?.origens)||!p.origens.length||p.origens.some(id=>!uuid(id))||p.origens.includes(p.destino)||new Set(p.origens).size!==p.origens.length||!hex(p?.origemSha256))add('PLANO_LOCAL_INVALIDO');
 if(pendencias.length)return {versao:1,aptaParaEnsaio:false,podeAtivarProducao:false,pdfsOficiaisLiberados:false,pendencias};
 if(stamp(p?.corte)===null)add('CORTE_EFETIVO_NAO_DEFINIDO');
 if(p.destinoPresenteNoServidor===false)add('ESTABELECIMENTO_DESTINO_AINDA_NAO_INSTALADO');
 if(p.historicoAdministrativoInstalado===false)add('ATUALIZACAO_FISCAL_AINDA_NAO_INSTALADA');
 if(p?.inventarioAtualConferido!==true)add('INVENTARIO_ATUAL_DO_DESTINO_PENDENTE');
 if(!integer(p?.topoDestino?.ultimoNsr)||p?.topoDestino?.ultimoNsr>999999999||!hex(p?.topoDestino?.ultimoHash)||(p?.topoDestino?.ultimoNsr===0&&p?.topoDestino?.ultimoHash!=='0'.repeat(64)))add('TOPO_DA_SEQUENCIA_DESTINO_NAO_CONFERIDO');
 if(p?.preservarOrigensParaRecebimento!==true)add('ORIGENS_PRECISAM_RECEBER_PENDENTES');
 const expected=p?.dispositivosEsperados,inventory=p?.inventario;
 const expectedMap=new Map((Array.isArray(expected)?expected:[]).filter(d=>d&&typeof d==='object').map(d=>[d.deviceId,d.estabelecimentoId]));
 if(!Array.isArray(expected)||!expected.length||expected.some(d=>!uuid(d?.deviceId))||expectedMap.size!==expected.length||!Array.isArray(inventory)||inventory.length!==expected.length||new Set(inventory.map(d=>d?.deviceId)).size!==expected.length||inventory.some(d=>!expectedMap.has(d?.deviceId)))add('INVENTARIO_DE_APARELHOS_INCOMPLETO');
 for(const d of Array.isArray(inventory)?inventory:[]){
  if(!d||typeof d!=='object'){add('INVENTARIO_DE_APARELHOS_INCOMPLETO');continue;}
  if(d.statusNoServidor==='revogado'&&(d.quantidadePendente!==0||d.conferidoNoAparelho!==true))add('FILA_DE_APARELHO_REVOGADO_NAO_ESCLARECIDA');
  if(!p.origens?.includes(d.estabelecimentoId)||expectedMap.get(d.deviceId)!==d.estabelecimentoId)add('ORIGEM_DE_APARELHO_DIVERGENTE');
  if(d.conferidoNoAparelho!==true||stamp(d.conferidoEm)===null||!integer(d.ultimaSequenciaLocal)||!integer(d.ultimaSequenciaAceita)||!hex(d.hashAceito)||!hex(d.hashLocal)||!integer(d.quantidadePendente)||!Array.isArray(d.eventosPendentes)){
   add('FILA_REAL_DO_APARELHO_NAO_CONFERIDA');continue;
  }
  if(d.reparearAgora===true&&(d.quantidadePendente!==0||d.ultimaSequenciaLocal!==d.ultimaSequenciaAceita))add('REAPARELHAMENTO_COM_FILA_PENDENTE');
  if(d.ultimaSequenciaLocal-d.ultimaSequenciaAceita!==d.quantidadePendente||d.eventosPendentes.length!==d.quantidadePendente){add('INVENTARIO_DA_FILA_DIVERGENTE');continue;}
  let previous=d.hashAceito,seq=d.ultimaSequenciaAceita;
  for(const e of d.eventosPendentes){
   if(!validarEvento(e).ok||e.deviceId!==d.deviceId||(e.estabelecimentoId?e.estabelecimentoId!==d.estabelecimentoId:d.vinculoOriginalConferido!==true)||e.localSequence!==++seq||e.localPreviousHash!==previous||await calcularHashLocal(e,hash)!==e.localHash)add('CADEIA_PENDENTE_INVALIDA');
   previous=e.localHash;
  }
  if(seq!==d.ultimaSequenciaLocal||previous!==d.hashLocal)add('TOPO_LOCAL_DIVERGENTE');
 }
 return {versao:1,aptaParaEnsaio:pendencias.length===0,podeAtivarProducao:false,pdfsOficiaisLiberados:false,pendencias};
}
export function classificarBatidaNoCorte(plano,event,dispositivo){
 const cut=stamp(plano?.corte),marked=stamp(event?.marcadoEm);
 if(cut===null||marked===null)throw Error('CORTE_OU_HORARIO_INVALIDO');
 if(!dispositivo?.deviceId||event.deviceId!==dispositivo.deviceId||!dispositivo.estabelecimentoId||!plano.companyId||dispositivo.companyId!==plano.companyId)throw Error('IDENTIDADE_DE_APARELHO_INVALIDA');
 // Campo ausente de coletor antigo não é inventado; usa-se o vínculo original do token.
 if(event.estabelecimentoId&&event.estabelecimentoId!==dispositivo.estabelecimentoId)throw Error('IDENTIDADE_DA_CAPTURA_DIVERGENTE');
 const origem=dispositivo.estabelecimentoId;
 if(plano.origens.includes(origem))return {destino:origem,preservarPayload:true,fluxo:'origem_historica',
  depoisDoCorte:marked>=cut,requerConferencia:marked>=cut,aptoParaPdfCanonico:false};
 if(origem!==plano.destino)throw Error('ESTABELECIMENTO_FORA_DO_PLANO');
 if(marked<cut)return {destino:origem,preservarPayload:true,fluxo:'aguardar_conferencia_sem_nsr',requerConferencia:true,aptoParaPdfCanonico:false};
 return {destino:origem,preservarPayload:true,fluxo:'sequencia_comum_em_ensaio',requerConferencia:false,aptoParaPdfCanonico:false};
}
export async function selarCorteDeEnsaio(plano){
 const r=await avaliarAtivacaoLocal(plano);
 if(!r.aptaParaEnsaio)throw Error('ATIVACAO_LOCAL_BLOQUEADA: '+r.pendencias.join(','));
 if(plano.modo!=='ensaio_sintetico')throw Error('SO_E_PERMITIDO_ATIVAR_ENSAIO_SINTETICO');
 const politica=structuredClone(plano);
 return {estado:'ativada_somente_em_ensaio',corte:plano.corte,politica,sha256:hash(JSON.stringify(politica)),podeAtivarProducao:false,pdfsOficiaisLiberados:false};
}
export function conferirSeloDeEnsaio(selo){
 if(selo?.estado!=='ativada_somente_em_ensaio'||selo?.politica?.modo!=='ensaio_sintetico'||selo.corte!==selo.politica.corte||hash(JSON.stringify(selo.politica))!==selo.sha256||selo.podeAtivarProducao!==false||selo.pdfsOficiaisLiberados!==false)throw Error('SELO_DE_ENSAIO_DIVERGENTE');
 return structuredClone(selo.politica);
}
