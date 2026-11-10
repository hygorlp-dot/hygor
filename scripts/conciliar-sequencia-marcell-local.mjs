// Conciliação da cópia privada já preparada; nenhuma URL ou credencial de produção.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { conciliarSequenciaLocal } from './lib/conciliar-sequencia-local.mjs';
const root='C:/Users/hygor/.codex/private-config/repp-tecnico-20261110/cadastro-marcell';
const arquivo='C:/Users/hygor/.codex/private-config/ponto-fiscal/diagnostico-integridade-20261105/snapshot.json';
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=fs.readFileSync(arquivo),sourceSha256=hash(raw);
const snapshots=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,'')).map(x=>x.snapshot);
const origens=['6b4d6fb9-5c55-4f4b-9f98-b31554cdd5ab','b50c74e5-d4db-4df5-b309-0afff2f57fd2'];
const obras=['rx7uzocuy5dj','kep278px87cr'];
if(!fs.existsSync(path.join(root,'pglite'))||snapshots.length!==2||!origens.every(id=>snapshots.some(s=>s.estabelecimento.id===id)))throw Error('BASE_PRIVADA_NAO_CONFERIDA');
const exportPath=path.join(root,'CADASTRO-ATUAL-CORRIGIDO.json'),backupPath=path.join(root,'CADASTRO-ANTES-DA-CONCILIACAO.json');
const before=fs.readFileSync(exportPath);
if(!fs.existsSync(backupPath))fs.writeFileSync(backupPath,before,{flag:'wx'});
const dbPath=path.join(root,'pglite');let db=new PGlite(dbPath);
try{
 const result=await conciliarSequenciaLocal(db,{companyId:'arcd',cnpj:'69946654000109',nome:'MARCELL ENGENHARIA LTDA',origens,obras,sourceSha256});
 const historicos=snapshots.map(s=>({estabelecimentoIdOriginal:s.estabelecimento.id,eventos:s.eventos.length,
  primeiroNsr:Math.min(...s.registros.map(r=>Number(r.nsr))),ultimoNsr:Math.max(...s.registros.map(r=>Number(r.nsr))),
  hashFiscalFinal:[...s.registros].sort((a,b)=>Number(a.nsr)-Number(b.nsr)).at(-1).fiscal_hash}));
 const current=(await db.query('select e.*,o.obra_id from ponto_estabelecimentos e join ponto_estabelecimento_obras o on e.id=o.estabelecimento_id where e.ativo order by o.obra_id')).rows;
 const seq=(await db.query('select * from sequencia_fiscal_preparacao_local')).rows;
 if(current.length!==2||new Set(current.map(x=>x.id)).size!==1||seq.length!==1||Number(seq[0].ultimo_nsr)!==0||seq[0].ativa)throw Error('CONCILIACAO_LOCAL_INCONSISTENTE');
 if(hash((await db.query('select conteudo from origem_historica where id=1')).rows[0].conteudo)!==sourceSha256||hash(fs.readFileSync(arquivo))!==sourceSha256)throw Error('HISTORICO_ALTERADO');
 const retry=await conciliarSequenciaLocal(db,{companyId:'arcd',cnpj:'69946654000109',nome:'MARCELL ENGENHARIA LTDA',origens,obras,sourceSha256});
 if(!retry.existente||retry.estabelecimentoId!==result.estabelecimentoId)throw Error('REEXECUCAO_DIVERGENTE');
 await db.close();db=new PGlite(dbPath);
 if((await db.query('select id from ponto_estabelecimentos where ativo')).rows[0]?.id!==result.estabelecimentoId)throw Error('PERSISTENCIA_DIVERGENTE');
 const report={executadoEm:new Date().toISOString(),estado:'CONCILIACAO_LOCAL_PREPARADA_INATIVA',estabelecimentoCanonico:result.estabelecimentoId,
  empregadora:{nome:'MARCELL ENGENHARIA LTDA',cnpj:'69946654000109'},obras:['B2-04','P1-08'],cadastros:current,
  historicosPreservados:historicos,sourceSha256,backupCadastroSha256:hash(fs.readFileSync(backupPath)),
  sequenciaUnica:{estabelecimentoId:result.estabelecimentoId,ultimoNsr:0,ativa:false,primeiroNsrOperacionalNaoAtribuido:true},
  arquivoOriginalPreservado:true,persistenciaAposReabrir:true,reexecucaoIdempotente:true,nsrsHistoricosRenumerados:0,batidasMigradas:0,nsrsNovosGerados:0,
  historicoReatribuido:false,apksAlterados:false,producaoAcessada:false,pagamentosAcessados:false,pdfsOficiaisLiberados:false,
  limites:['Não é ativação operacional, reprocessamento histórico ou autorização de emissão',
   'Inventário fiscal completo e corte efetivo exigidos antes de instalar; não presumir primeiro NSR oficial pela cópia local',
   'Filas dos aparelhos antigos continuam nas identidades originais; nenhum pareamento alterado']};
 fs.writeFileSync(path.join(root,'CONCILIACAO-SEQUENCIA-RESULTADO.json'),JSON.stringify(report,null,2));
 fs.writeFileSync(exportPath,JSON.stringify({somenteLocal:true,usoFiscalOperacionalLiberado:false,estado:report.estado,cadastros:current},null,2));
 console.log(JSON.stringify({estado:report.estado,estabelecimentosAtivos:1,obrasVinculadas:2,historicosPreservados:historicos.map(h=>({eventos:h.eventos,primeiroNsr:h.primeiroNsr,ultimoNsr:h.ultimoNsr})),sequenciaAtiva:false,nsrsGerados:0}));
}finally{await db.close();}
