// Executor transacional restrito a bancos sintéticos de ensaio; sem rota de API.
import { selarCorteDeEnsaio,conferirSeloDeEnsaio } from './ativacao-sequencia-local.mjs';
const H='0'.repeat(64);
const exigir=(v,c)=>{if(!v)throw Error(c);};
export async function executarAtivacaoEnsaioLocal(db,plano,executadoEm){
 const selo=await selarCorteDeEnsaio(plano);conferirSeloDeEnsaio(selo);
 // Banco cadastral privado e produção não possuem este marcador: falham antes de DDL.
 const marker=(await db.query("select finalidade from marcador_ensaio_ativacao where id=1")).rows[0];
 exigir(marker?.finalidade==='SOMENTE_FIXTURES_SINTETICAS','BANCO_NAO_E_ENSAIO');
 return db.transaction(async tx=>{
  await tx.exec('create table if not exists ativacao_corte_ensaio(company_id text,destino uuid,corte timestamptz,politica_sha256 text,politica jsonb,primary key(company_id,destino))');
  const existing=(await tx.query('select politica_sha256 from ativacao_corte_ensaio where company_id=$1 and destino=$2',[plano.companyId,plano.destino])).rows[0];
  if(existing){exigir(existing.politica_sha256===selo.sha256,'CORTE_DE_ENSAIO_JA_FIXADO');return {estado:'ativada_somente_em_ensaio',existente:true,politicaSha256:selo.sha256};}
  exigir(Date.parse(executadoEm)===Date.parse(plano.corte),'CORTE_NAO_CORRESPONDE_A_EXECUCAO_DO_ENSAIO');
  const dest=(await tx.query('select * from ponto_estabelecimentos where company_id=$1 and id=$2 for update',[plano.companyId,plano.destino])).rows[0];
  exigir(dest?.ativo&&dest.tipo_inscricao==='cnpj'&&dest.numero_inscricao===plano.cnpj,'DESTINO_FISCAL_DIVERGENTE');
  const old=(await tx.query('select * from ponto_estabelecimentos where company_id=$1 and id=any($2::uuid[]) for update',[plano.companyId,plano.origens])).rows;
  exigir(old.length===plano.origens.length&&old.every(e=>e.ativo),'ORIGEM_NAO_PODE_SER_DESATIVADA_COM_PENDENCIAS');
  const tip=(await tx.query('select ultimo_nsr,ultimo_hash_fiscal from ponto_arp_contadores where company_id=$1 and estabelecimento_id=$2 for update',[plano.companyId,plano.destino])).rows[0];
  exigir(Number(tip?.ultimo_nsr||0)===plano.topoDestino.ultimoNsr&&(tip?.ultimo_hash_fiscal||H)===plano.topoDestino.ultimoHash,'TOPO_DESTINO_FICOU_DESATUALIZADO');
  for(const d of plano.inventario){
   const device=(await tx.query('select estabelecimento_id,ultima_sequencia_local,ultimo_hash_local,status from ponto_dispositivos where company_id=$1 and id=$2 for update',[plano.companyId,d.deviceId])).rows[0];
   const statusPreservado=device?.status==='ativo'||(device?.status==='revogado'&&d.quantidadePendente===0&&d.conferidoNoAparelho===true);
   exigir(statusPreservado&&device.estabelecimento_id===d.estabelecimentoId&&Number(device.ultima_sequencia_local)===d.ultimaSequenciaAceita&&device.ultimo_hash_local===d.hashAceito,'INVENTARIO_FICOU_DESATUALIZADO');
  }
  const links=(await tx.query('select obra_id from ponto_estabelecimento_obras where company_id=$1 and estabelecimento_id=any($2::uuid[])',[plano.companyId,plano.origens])).rows.map(x=>x.obra_id).sort();
  exigir(Array.isArray(plano.obras)&&JSON.stringify(links)===JSON.stringify([...plano.obras].sort()),'OBRAS_DE_CORTE_DIVERGENTES');
  await tx.query('update ponto_estabelecimento_obras set estabelecimento_id=$1 where company_id=$2 and obra_id=any($3::text[])',[plano.destino,plano.companyId,plano.obras]);
  await tx.query('insert into ativacao_corte_ensaio values($1,$2,$3,$4,$5)',[plano.companyId,plano.destino,plano.corte,selo.sha256,JSON.stringify(plano)]);
  await tx.exec(`create or replace function impedir_edicao_corte_ensaio() returns trigger language plpgsql as $$begin raise exception 'CORTE_DE_ENSAIO_IMUTAVEL';end$$;
   create trigger corte_ensaio_imutavel before update or delete or truncate on ativacao_corte_ensaio for each statement execute function impedir_edicao_corte_ensaio();`);
  return {estado:'ativada_somente_em_ensaio',existente:false,politicaSha256:selo.sha256};
 });
}
