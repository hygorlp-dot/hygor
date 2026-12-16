// Somente arquivos locais. Não conecta ao banco, não sincroniza aparelhos e não ativa corte.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { prepararCorteDeInventario } from './lib/preparar-corte-inventario-local.mjs';
import { avaliarAtivacaoLocal } from './lib/ativacao-sequencia-local.mjs';
const [leituraPath,conciliacaoPath,snapshotPath,saida]=process.argv.slice(2);
if(!leituraPath||!conciliacaoPath||!snapshotPath||!saida)throw Error('Informe leitura, conciliacao, snapshot preservado e pasta de saida');
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const antes=[leituraPath,conciliacaoPath,snapshotPath].map(p=>sha(fs.readFileSync(p)));
const leitura=read(leituraPath),conciliacao=read(conciliacaoPath);
if(conciliacao.sourceSha256!==antes[2]||conciliacao.sequenciaUnica?.ativa!==false)throw Error('ORIGEM_LOCAL_DIVERGENTE');
const snapshots=read(snapshotPath).map(x=>x.snapshot);
const contexto={companyId:'arcd',cnpj:conciliacao.empregadora.cnpj,destinoLocal:conciliacao.estabelecimentoCanonico,
 origens:snapshots.map(s=>s.estabelecimento.id),
 obras:[...new Set(leitura.vinculosObra.filter(v=>snapshots.some(s=>s.estabelecimento.id===v.estabelecimento_id)).map(v=>v.obra_id))],origemSha256:antes[2]};
if(contexto.obras.length!==2)throw Error('ESCOPO_DE_OBRAS_NAO_CONFIRMADO');
const {plano,resumo}=prepararCorteDeInventario(leitura,contexto);
const avaliacao=await avaliarAtivacaoLocal(plano);
if(avaliacao.aptaParaEnsaio||avaliacao.podeAtivarProducao||plano.corte!==null)throw Error('CORTE_REAL_NAO_AUTORIZADO');
fs.mkdirSync(saida,{recursive:true});
for(const [nome,conteudo] of Object.entries({'PLANO-CORTE-REAL-LOCAL.json':plano,'RESUMO-INVENTARIO.json':resumo,
 'VALIDACAO-CORTE-REAL-LOCAL.json':{executadoEm:new Date().toISOString(),...avaliacao,fontesSha256:antes,
  somenteArquivosLocais:true,escritasEmBanco:0,corteEfetivo:null,filasConferidas:0}})){
 const arquivo=path.join(saida,nome),texto=JSON.stringify(conteudo,null,2);
 if(fs.existsSync(arquivo))throw Error('SAIDA_EXISTENTE_NAO_SERA_SOBRESCRITA');
 fs.writeFileSync(arquivo,texto,{flag:'wx'});
}
if([leituraPath,conciliacaoPath,snapshotPath].some((p,i)=>sha(fs.readFileSync(p))!==antes[i]))throw Error('FONTE_ALTERADA');
console.log(JSON.stringify({estado:'CORTE_PREPARADO_CONDICIONAL_SEM_ATIVACAO',consultadoEm:leitura.consultadoEm,
 cadastros:resumo.cadastrosTotais,noRecorte:resumo.noRecorte.length,corte:null,pendencias:avaliacao.pendencias}));
