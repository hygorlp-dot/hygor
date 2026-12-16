// Somente para o banco cadastral de preparação. Não é migration operacional.
import { createHash, randomUUID } from 'node:crypto';
import { cnpjValido } from '../../src/domains/ponto-eletronico/estabelecimento.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const exigir=(ok,code)=>{if(!ok)throw Error(code);};
const ordenados=a=>JSON.stringify([...a].sort());
export async function conciliarSequenciaLocal(db,{companyId,cnpj,nome,origens,obras,sourceSha256,novoId=randomUUID()}){
 exigir(typeof companyId==='string'&&companyId.trim()===companyId&&companyId.length>0&&typeof cnpj==='string'&&/^\d{14}$/.test(cnpj)&&cnpjValido(cnpj)&&typeof nome==='string'&&nome.trim()===nome&&nome.length>0,'IDENTIFICACAO_LOCAL_INVALIDA');
 exigir(Array.isArray(origens)&&origens.length>=2&&new Set(origens).size===origens.length&&Array.isArray(obras)&&obras.length>0&&new Set(obras).size===obras.length,'ESCOPO_LOCAL_INVALIDO');
 exigir(/^[a-f0-9-]{36}$/i.test(novoId)&&!origens.includes(novoId)&&/^[a-f0-9]{64}$/.test(sourceSha256),'ORIGEM_LOCAL_INVALIDA');
 // Esta tabela privada é pré-condição. Banco operacional sem ela falha ANTES de DDL.
 const arquivo=(await db.query('select sha256,conteudo from origem_historica where id=1')).rows[0];
 exigir(arquivo?.sha256===sourceSha256&&hash(arquivo.conteudo)===sourceSha256,'ARQUIVO_HISTORICO_LOCAL_DIVERGENTE');
 return db.transaction(async tx=>{
  await tx.exec(`create table if not exists conciliacao_fiscal_local(
   company_id text not null,cnpj text not null,estabelecimento_id uuid not null,origens jsonb not null,obras jsonb not null,
   origem_sha256 text not null,estado text not null check(estado='preparada_inativa'),criado_em timestamptz not null,
   primary key(company_id,cnpj));
   create table if not exists sequencia_fiscal_preparacao_local(
   company_id text not null,cnpj text not null,estabelecimento_id uuid not null,ultimo_nsr bigint not null check(ultimo_nsr=0),
   ultimo_hash text not null check(ultimo_hash=repeat('0',64)),ativa boolean not null check(not ativa),
   primary key(company_id,cnpj));`);
  const anterior=(await tx.query('select * from conciliacao_fiscal_local where company_id=$1 and cnpj=$2',[companyId,cnpj])).rows[0];
  if(anterior){
   exigir(anterior.origem_sha256===sourceSha256&&ordenados(anterior.origens)===ordenados(origens)&&ordenados(anterior.obras)===ordenados(obras),'REEXECUCAO_LOCAL_DIVERGENTE');
   const cadastro=(await tx.query('select * from ponto_estabelecimentos where id=$1 and company_id=$2',[anterior.estabelecimento_id,companyId])).rows[0];
   const links=(await tx.query('select obra_id from ponto_estabelecimento_obras where company_id=$1 and estabelecimento_id=$2',[companyId,anterior.estabelecimento_id])).rows;
   const seq=(await tx.query('select * from sequencia_fiscal_preparacao_local where company_id=$1 and cnpj=$2',[companyId,cnpj])).rows[0];
   exigir(cadastro?.ativo&&cadastro.numero_inscricao===cnpj&&cadastro.nome===nome&&ordenados(links.map(x=>x.obra_id))===ordenados(obras)&&seq?.estabelecimento_id===cadastro.id&&Number(seq.ultimo_nsr)===0&&seq.ativa===false,'CONCILIACAO_LOCAL_ALTERADA');
   return {estabelecimentoId:cadastro.id,existente:true,estado:'preparada_inativa',nsrsGerados:0};
  }
  const antigos=(await tx.query('select * from ponto_estabelecimentos where company_id=$1 and id=any($2::uuid[]) order by id',[companyId,origens])).rows;
  exigir(antigos.length===origens.length&&antigos.every(e=>e.ativo&&e.tipo_inscricao==='cnpj'&&e.numero_inscricao===cnpj),'CADASTROS_DE_ORIGEM_DIVERGENTES');
  exigir(new Set(antigos.map(e=>e.timezone)).size===1&&antigos[0].timezone,'FUSOS_DIVERGENTES');
  const links=(await tx.query('select * from ponto_estabelecimento_obras where company_id=$1 and estabelecimento_id=any($2::uuid[])',[companyId,origens])).rows;
  exigir(ordenados(links.map(x=>x.obra_id))===ordenados(obras),'VINCULOS_DE_ORIGEM_DIVERGENTES');
  await tx.query('update ponto_estabelecimentos set ativo=false where company_id=$1 and id=any($2::uuid[])',[companyId,origens]);
  await tx.exec('create unique index if not exists preparo_local_inscricao_ativa_unica on ponto_estabelecimentos(company_id,tipo_inscricao,numero_inscricao) where ativo and numero_inscricao is not null');
  await tx.query('insert into ponto_estabelecimentos values($1,$2,$3,$4,$5,null,null,$6,true)',[companyId,novoId,nome,'cnpj',cnpj,antigos[0].timezone]);
  await tx.query('update ponto_estabelecimento_obras set estabelecimento_id=$1 where company_id=$2 and obra_id=any($3::text[])',[novoId,companyId,obras]);
  await tx.query("insert into sequencia_fiscal_preparacao_local values($1,$2,$3,0,repeat('0',64),false)",[companyId,cnpj,novoId]);
  const agora=new Date().toISOString();
  await tx.query("insert into conciliacao_fiscal_local values($1,$2,$3,$4,$5,$6,'preparada_inativa',$7)",[companyId,cnpj,novoId,JSON.stringify(origens),JSON.stringify(obras),sourceSha256,agora]);
  await tx.query('insert into auditoria_cadastro_local values($1,$2,$3,$4,$5,$6)',[
   'conciliacao-local-'+companyId+'-'+cnpj,novoId,JSON.stringify({cadastros:antigos,vinculos:links}),
   JSON.stringify({estabelecimentoId:novoId,cnpj,obras,estado:'preparada_inativa',nsrsGerados:0}),agora,
   'Autorização expressa para conciliação LOCAL; sem ativação, reatribuição ou renumeração histórica.']);
  await tx.exec(`create or replace function impedir_edicao_conciliacao_local() returns trigger language plpgsql as $$begin raise exception 'CONCILIACAO_LOCAL_IMUTAVEL';end$$;
   create trigger conciliacao_local_imutavel before update or delete or truncate on conciliacao_fiscal_local for each statement execute function impedir_edicao_conciliacao_local();`);
  return {estabelecimentoId:novoId,existente:false,estado:'preparada_inativa',nsrsGerados:0};
 });
}
