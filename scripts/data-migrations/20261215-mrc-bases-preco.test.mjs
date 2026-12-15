// @vitest-environment node
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {beforeAll, afterAll, beforeEach, expect, it} from 'vitest';
import {copyReferenceBases} from './20261215-mrc-bases-preco.mjs';

const db = new PGlite();
const run = mode => db.transaction(tx => copyReferenceBases(
  async (sql, params) => (await tx.query(sql, params)).rows, mode
));

beforeAll(async () => {
  const schema = await readFile(new URL('../../schema.sql', import.meta.url), 'utf8');
  const audit = await readFile(new URL('../../migrations/20260725_append_only_audit.sql', import.meta.url), 'utf8');
  await db.exec(schema.slice(schema.indexOf('create table if not exists public.budget_reference_bases'),
    schema.indexOf('create index if not exists budget_reference_bases_company_idx')));
  await db.exec(audit.slice(audit.indexOf('create table if not exists public.audit_events'),
    audit.indexOf('create index if not exists audit_events_company_created_idx')));
}, 30000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec(`
    truncate budget_reference_bases, audit_events cascade;
    insert into budget_reference_bases(company_id,source,competence,uf,desonerado,status,item_count) values
      ('arcd','ORSE','2026-06',null,null,'ready',1),
      ('arcd','SINAPI','2026-07','PE',false,'ready',1),
      ('arcd','SINAPI','2026-07','PE',true,'ready',1),
      ('arcd','SINAPI','2026-06','PE',false,'ready',1),
      ('mrc','SINAPI','2026-07','AL',false,'ready',1);
    insert into budget_reference_items(base_id,company_id,source,code,description,unit,price_not,search_text)
      select id,company_id,source,'1','Serviço','M2',12.34,'servico' from budget_reference_bases;
    insert into budget_reference_inputs(base_id,company_id,source,code,description,unit,price_not,search_text)
      select id,company_id,source,'2','Cimento','KG',0.432101,'cimento' from budget_reference_bases;
    insert into budget_reference_components(base_id,company_id,source,composition_code,item_type,item_code,coefficient)
      select id,company_id,source,'1','INSUMO','2',1.123456789 from budget_reference_bases;
  `);
});
it('copia somente as duas bases em transação, com novos IDs, e aceita reenvio sem duplicar', async () => {
  const before = await db.query("select * from budget_reference_bases where company_id='arcd' order by id");
  expect((await run('--check')).map(row=>row.state)).toEqual(['pending','pending']);
  expect((await run('--apply')).map(row=>row.state)).toEqual(['copied','copied']);
  expect((await run('--apply')).map(row=>row.state)).toEqual(['verified','verified']);
  expect((await run('--verify')).length).toBe(2);
  const {rows} = await db.query(`select b.source,b.uf,b.competence,b.desonerado,i.price_not::text as preco
    from budget_reference_bases b join budget_reference_inputs i on b.id=i.base_id and b.company_id=i.company_id
    where b.company_id='mrc' and i.search_text ilike '%cimento%' order by b.source,b.uf`);
  expect(rows.map(row=>Object.values(row))).toEqual([
    ['ORSE',null,'2026-06',null,'0.432101'],['SINAPI','AL','2026-07',false,'0.432101'],['SINAPI','PE','2026-07',false,'0.432101']
  ]);
  expect((await db.query('select count(*)::int n from audit_events')).rows[0].n).toBe(2);
  expect((await db.query("select * from budget_reference_bases where company_id='arcd' order by id")).rows).toEqual(before.rows);
});
it('cancela o lote inteiro se uma base vier incompleta', async () => {
  await db.exec("delete from budget_reference_components where base_id in (select id from budget_reference_bases where uf='PE')");
  await expect(run('--apply')).rejects.toThrow(/incomplet/);
  expect((await db.query("select source from budget_reference_bases where company_id='mrc'")).rows).toHaveLength(1);
  expect((await db.query('select id from audit_events')).rows).toHaveLength(0);
});
it('preserva a cópia da MRC se um preço for alterado depois da importação', async () => {
  await run('--apply');
  await db.exec("update budget_reference_inputs set price_not=42 where company_id='mrc' and source='ORSE'");
  await expect(run('--apply')).rejects.toThrow(/diverg/);
  expect((await db.query("select price_not::int as preco from budget_reference_inputs where company_id='mrc' and source='ORSE'")).rows[0].preco).toBe(42);
});
