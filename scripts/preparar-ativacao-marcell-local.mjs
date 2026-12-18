// Plano real incompleto: não presume corte ou fila vazia e não ativa nada.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { avaliarAtivacaoLocal } from './lib/ativacao-sequencia-local.mjs';
const root='C:/Users/hygor/.codex/private-config/repp-tecnico-20261110/cadastro-marcell';
const arquivo='C:/Users/hygor/.codex/private-config/ponto-fiscal/diagnostico-integridade-20261105/snapshot.json';
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=fs.readFileSync(arquivo),sourceHash=hash(raw),snapshots=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,'')).map(x=>x.snapshot);
const conciliacao=JSON.parse(fs.readFileSync(path.join(root,'CONCILIACAO-SEQUENCIA-RESULTADO.json'),'utf8'));
if(conciliacao.sourceSha256!==sourceHash||conciliacao.sequenciaUnica.ativa!==false)throw Error('ORIGEM_LOCAL_DIVERGENTE');
const expected=snapshots.flatMap(s=>s.dispositivos.map(d=>({deviceId:d.id,estabelecimentoId:s.estabelecimento.id})));
const plano={versao:1,modo:'preparacao_local',companyId:'arcd',cnpj:'69946654000109',origemSha256:sourceHash,
 destino:conciliacao.estabelecimentoCanonico,origens:snapshots.map(s=>s.estabelecimento.id),corte:null,
 inventarioAtualConferido:false,topoDestino:{ultimoNsr:null,ultimoHash:null},preservarOrigensParaRecebimento:true,
 dispositivosEsperados:expected,inventario:expected.map(d=>({...d,conferidoNoAparelho:false,conferidoEm:null,
  ultimaSequenciaLocal:null,ultimaSequenciaAceita:null,hashAceito:null,hashLocal:null,quantidadePendente:null,eventosPendentes:null,
  reparearAgora:false,vinculoOriginalConferido:false})),
 observacoes:['Lista de aparelhos derivada do snapshot de 05/11; não substitui inventário atual',
  'Não preencher pendências desconhecidas com zero','Não definir corte efetivo ou resetar contador a partir da preparação local',
  'Origens precisam continuar recebendo pelos vínculos antigos até concluir a migração; inatividade cadastral da preparação não pode ser copiada como bloqueio de ingestão']};
const result=await avaliarAtivacaoLocal(plano);
if(result.aptaParaEnsaio||result.podeAtivarProducao)throw Error('ATIVACAO_INDEVIDA');
const out=path.join(root,'ativacao-preparada');fs.mkdirSync(out,{recursive:true});
const destino=path.join(out,'PLANO-REAL-PENDENTE.json');
if(fs.existsSync(destino)&&fs.readFileSync(destino,'utf8')!==JSON.stringify(plano,null,2))throw Error('PLANO_EXISTENTE_NAO_SERA_SOBRESCRITO');
if(!fs.existsSync(destino))fs.writeFileSync(destino,JSON.stringify(plano,null,2),{flag:'wx'});
fs.writeFileSync(path.join(out,'VALIDACAO-PLANO-REAL.json'),JSON.stringify({executadoEm:new Date().toISOString(),...result,
 corteDefinido:false,aparelhosNoSnapshot:expected.length,filasReaisConferidas:0,semEscritaNoBancoLocal:true,semEscritaProducao:true,semAlterarAPKs:true},null,2));
if(hash(fs.readFileSync(arquivo))!==sourceHash)throw Error('ORIGEM_ALTERADA');
console.log(JSON.stringify({estado:'PREPARADA_MAS_BLOQUEADA_POR_DADOS_REAIS_PENDENTES',aparelhosNoSnapshot:expected.length,corte:null,pendencias:result.pendencias}));
