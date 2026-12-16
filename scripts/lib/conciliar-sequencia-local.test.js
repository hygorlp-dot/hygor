// @vitest-environment node
import { afterEach, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { createHash } from 'node:crypto';
import { conciliarSequenciaLocal } from './conciliar-sequencia-local.mjs';
const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const target='33333333-3333-4333-8333-333333333333',cnpj='11222333000181';
const raw=Buffer.from(JSON.stringify({sintetico:true,cadeias:[[{nsr:1,hash:'a'.repeat(64)}],[{nsr:1,hash:'b'.repeat(64)}]]}));
const sourceSha256=createHash('sha256').update(raw).digest('hex');
const options={companyId:'fixture',cnpj,nome:'EMPREGADOR SINTETICO',origens:ids,obras:['obra-a','obra-b'],sourceSha256,novoId:target};
const bancos=[];afterEach(async()=>{for(const db of bancos.splice(0))await db.close();});
async function seed(){
 const db=new PGlite();bancos.push(db);
 await db.exec(`create table ponto_estabelecimentos(company_id text,id uuid primary key,nome text,tipo_inscricao text,numero_inscricao text,cno text,caepf text,timezone text,ativo boolean);
 create table ponto_estabelecimento_obras(company_id text,obra_id text primary key,estabelecimento_id uuid);
 create table origem_historica(id integer primary key,sha256 text,conteudo bytea);
 create table auditoria_cadastro_local(chave text primary key,estabelecimento_id uuid,antes jsonb,depois jsonb,registrado_em timestamptz,autorizacao text);`);
 await db.query('insert into origem_historica values(1,$1,$2)',[sourceSha256,raw]);
 for(let i=0;i<2;i++){
  await db.query("insert into ponto_estabelecimentos values('fixture',$1,'EMPREGADOR SINTETICO','cnpj',$2,null,null,'America/Bahia',true)",[ids[i],cnpj]);
  await db.query("insert into ponto_estabelecimento_obras values('fixture',$1,$2)",[options.obras[i],ids[i]]);
 }
 return db;
}
it('duas obras passam a uma identidade e um contador inativo; cadeias com NSRs iguais continuam intactas',async()=>{
 const db=await seed();await conciliarSequenciaLocal(db,options);
 expect((await db.query('select id from ponto_estabelecimentos where ativo')).rows).toEqual([{id:target}]);
 expect((await db.query('select distinct estabelecimento_id from ponto_estabelecimento_obras')).rows).toEqual([{estabelecimento_id:target}]);
 expect((await db.query('select * from sequencia_fiscal_preparacao_local')).rows).toMatchObject([{ultimo_nsr:0,ativa:false,ultimo_hash:'0'.repeat(64)}]);
 expect(Buffer.from((await db.query('select conteudo from origem_historica')).rows[0].conteudo)).toEqual(raw);
 expect((await db.query('select count(*)::int as n from ponto_estabelecimentos where not ativo')).rows[0].n).toBe(2);
});
it('reexecução é idempotente e não cria outra identidade, auditoria ou contador',async()=>{
 const db=await seed();await conciliarSequenciaLocal(db,options);
 expect(await conciliarSequenciaLocal(db,{...options,novoId:'44444444-4444-4444-8444-444444444444'})).toMatchObject({existente:true,estabelecimentoId:target});
 expect((await db.query('select count(*)::int as n from auditoria_cadastro_local')).rows[0].n).toBe(1);
 expect((await db.query('select count(*)::int as n from sequencia_fiscal_preparacao_local')).rows[0].n).toBe(1);
});
it('CNPJ já ocupado por outro cadastro ativo provoca rollback integral',async()=>{
 const db=await seed();await db.query("insert into ponto_estabelecimentos values('fixture',$1,'OUTRO','cnpj',$2,null,null,'America/Bahia',true)",['44444444-4444-4444-8444-444444444444',cnpj]);
 await expect(conciliarSequenciaLocal(db,options)).rejects.toThrow();
 expect((await db.query('select count(*)::int as n from ponto_estabelecimentos where ativo')).rows[0].n).toBe(3);
 expect((await db.query('select estabelecimento_id from ponto_estabelecimento_obras order by obra_id')).rows.map(x=>x.estabelecimento_id)).toEqual(ids);
});
it('obra adicional não inventariada impede a conciliação sem alterar vínculos',async()=>{
 const db=await seed();await db.query("insert into ponto_estabelecimento_obras values('fixture','obra-fora',$1)",[ids[0]]);
 await expect(conciliarSequenciaLocal(db,options)).rejects.toThrow('VINCULOS_DE_ORIGEM_DIVERGENTES');
 expect((await db.query('select count(*)::int as n from ponto_estabelecimentos where ativo')).rows[0].n).toBe(2);
});
it('arquivo alterado e banco sem a origem privada são recusados antes da preparação',async()=>{
 const db=await seed();await db.query('update origem_historica set conteudo=$1',[Buffer.from('ALTERADO')]);
 await expect(conciliarSequenciaLocal(db,options)).rejects.toThrow('ARQUIVO_HISTORICO_LOCAL_DIVERGENTE');
 const empty=new PGlite();bancos.push(empty);
 await expect(conciliarSequenciaLocal(empty,options)).rejects.toThrow();
 expect((await empty.query("select to_regclass('conciliacao_fiscal_local') as tabela")).rows[0].tabela).toBeNull();
});
it('recusa CNPJ com máscara para não criar outra chave para a mesma inscrição',async()=>{
 const db=await seed();
 await expect(conciliarSequenciaLocal(db,{...options,cnpj:'11.222.333/0001-81'})).rejects.toThrow('IDENTIFICACAO_LOCAL_INVALIDA');
 expect((await db.query('select count(*)::int as n from ponto_estabelecimentos where ativo')).rows[0].n).toBe(2);
});
it('plano selado, inscrição ativa única e sequência inativa não aceitam contorno',async()=>{
 const db=await seed();await conciliarSequenciaLocal(db,options);
 await expect(db.query('delete from conciliacao_fiscal_local')).rejects.toThrow('CONCILIACAO_LOCAL_IMUTAVEL');
 await expect(db.query('update sequencia_fiscal_preparacao_local set ativa=true')).rejects.toThrow();
 await expect(db.query('update sequencia_fiscal_preparacao_local set ultimo_nsr=1')).rejects.toThrow();
 await expect(db.query("insert into ponto_estabelecimentos values('fixture',$1,'DUPLICADO','cnpj',$2,null,null,'America/Bahia',true)",['55555555-5555-4555-8555-555555555555',cnpj])).rejects.toThrow();
 await expect(conciliarSequenciaLocal(db,{...options,obras:['obra-a','outra']})).rejects.toThrow('REEXECUCAO_LOCAL_DIVERGENTE');
});
