import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import postgres from 'postgres';
import {decodeAppData,encodeAppData} from '../../server/data-codec.js';
import {calculateBudget,budgetIsImmutable} from '../../src/domains/orcamentos/calculations.js';
import {itemMemorySignature} from '../../src/domains/orcamentos/item-memory-models.js';
const [mode,folder]=process.argv.slice(2);
assert.ok(folder&&['--dry-run','--apply'].includes(mode));
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const company='arcd',key='arced_ponto_v1__orcamentos',id='01629a6b3cec';
const memoryKey='padronizacaoCodigosPropriosR0220261125';
async function load(sql,lock=false) {
  const rows=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key} ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}
async function run(sql) {
  const {value}=await load(sql,mode==='--apply');
  const data=decodeAppData(value);
  const budget=data.orcamentos.find(i=>i.id===id);
  assert.ok(budget?.versionNumber===2&&budget.obraId==='da3v6mk9nhy5'&&budget.status==='rascunho'&&!budgetIsImmutable(budget));
  if(budget.memoriaCalculo[memoryKey])return budget.memoriaCalculo[memoryKey];
  const before=calculateBudget(budget);
  const stageOrder=new Map(budget.etapas.map((e,i)=>[e.id,i]));
  const catalogue=new Map(budget.composicoesProprias.map(c=>[c.codigo,c]));
  assert.equal(catalogue.size,budget.composicoesProprias.length);
  const active=budget.itens.filter(i=>i.tipo==='item'&&i.fonte==='PRÓPRIA')
    .toSorted((a,b)=>stageOrder.get(a.etapaId)-stageOrder.get(b.etapaId));
  assert.ok(active.every(i=>catalogue.has(i.codigo)));
  const ordered=[...new Set([...active.map(i=>i.codigo),...catalogue.keys()])];
  const map=new Map(ordered.map((code,i)=>[code,'CP-'+String(i+1).padStart(3,'0')]));
  const used=new Set(budget.itens.filter(i=>i.fonte!=='PRÓPRIA').map(i=>i.codigo));
  assert.ok([...map.values()].every(code=>!used.has(code)));
  const counts=new Map();
  for(const item of active) counts.set(item.codigo,(counts.get(item.codigo)||0)+1);
  assert.ok([...catalogue.values()].flatMap(c=>c.itens).every(i=>i.fonte!=='PRÓPRIA'||!map.has(i.codigo)));
  const items=budget.itens.map(i=>{
    if(i.tipo!=='item'||i.fonte!=='PRÓPRIA')return i;
    const item={...i,codigo:map.get(i.codigo)};
    if(i.memorialMedicao)item.memorialMedicao={...i.memorialMedicao,signature:itemMemorySignature(item)};
    return item;
  });
  const compositions=ordered.map(code=>({...catalogue.get(code),codigo:map.get(code)}));
  const index=ordered.map(previous=>({previous,code:map.get(previous),description:catalogue.get(previous).descricao,
    origin:catalogue.get(previous).origemCodigo,count:counts.get(previous)||0}));
  const report={date:'2026-11-25',pattern:'CP-001',count:index.length,active:active.length,total:before.total,index};
  const revised={...budget,updatedAt:new Date().toISOString(),itens:items,composicoesProprias:compositions,
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:report}};
  const after=calculateBudget(revised);
  const metric=x=>[x.id,x.quantidade,x.unidade,x.bdiEfetivo,x.custoUnitario,x.totalCentavos];
  assert.deepEqual(after.items.map(metric),before.items.map(metric));
  assert.deepEqual(after.etapas,before.etapas);
  assert.equal(after.total,before.total);
  assert.ok(items.filter(i=>i.tipo==='item'&&i.fonte==='PRÓPRIA').every(i=>i.codigo&&new RegExp('^CP-[0-9]{3,}$').test(i.codigo)));
  const savedByCode=new Map(compositions.map(c=>[c.codigo,c]));
  for(const i of active) {
    const next=items.find(x=>x.id===i.id);
    assert.equal(next.composicao,i.composicao);
    assert.deepEqual(next.memorialMedicao?.rows,i.memorialMedicao?.rows);
    assert.deepEqual(savedByCode.get(next.codigo).itens,catalogue.get(i.codigo).itens);
  }
  if(mode==='--apply') {
    await writeFile(join(folder,'antes-padrao-cp-'+randomUUID()+'.json'),JSON.stringify(budget),{flag:'wx'});
    const next={...data,orcamentos:data.orcamentos.map(i=>i.id===id?revised:i)};
    const affected=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(affected.length,1);
    assert.deepEqual(decodeAppData((await load(sql)).value),next);
  }
  return report;
}
try {
  const report=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--apply')assert.deepEqual(decodeAppData((await load(db)).value).orcamentos.find(i=>i.id===id).memoriaCalculo[memoryKey],report);
  console.log(JSON.stringify({...report,index:undefined,first:report.index[0].code,last:report.index.at(-1).code}));
} finally {await db.end();}
