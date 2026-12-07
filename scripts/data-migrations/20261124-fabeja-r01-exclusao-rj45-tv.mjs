import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateBdi, classifyBdi } from '../../src/domains/orcamentos/bdi.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';




const memoryKey='exclusaoRj45Tv20261124';
const sheetSource='Elétrico CFP2027.pdf, legenda das plantas.';
const closures=[
  [
    "3d3rnn6sog6g",
    "98307",
    "Pontos RJ45 — excluídos do orçamento por decisão do responsável",
    "Símbolo na legenda da página PDF 1. Quantidade em planta não comprovada. Exclusão do orçamento a pedido do responsável.",
    []
  ],
  [
    "b09a8ph7og6g",
    "12657",
    "Pontos de TV — excluídos do orçamento por decisão do responsável",
    "Símbolo de TV na legenda. Quantidade em planta não comprovada. Exclusão do orçamento a pedido do responsável.",
    []
  ]
];
const stillOpen=[];
const [mode, filePath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(filePath);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function readRow(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id = ${company} and key = ${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}





function auditBudget(budget, calc) {
  const positive = calc.items.filter(item => item.quantidade > 0);
  const zeros = calc.items.filter(item => item.quantidade === 0);
  const stages = new Map(budget.etapas.map(stage => [stage.id, stage]));
  const root = id => stages.get(id).parentId ? root(stages.get(id).parentId) : stages.get(id).nome;
  const totals = positive.reduce((sum, item) => {
    const direct = Math.round(item.quantidade * item.custoUnitario * 100);
    sum.direct += direct;
    sum.bdi += Math.round(direct * item.bdiEfetivo / 100);
    return sum;
  }, { direct: 0, bdi: 0 });
  const rootTotal = calc.etapas.filter(stage => !stage.parentId).reduce((sum, stage) => sum + stage.totalCentavos, 0);
  const audit = {
    status: budget.status, total: calc.total, direct: calc.custoDireto, bdiValor: calc.valorBDI, bdi: budget.bdi,
    calcBdi: calculateBdi(budget.bdiParams).bdi, faixa: classifyBdi(budget.bdi, budget.bdiTipo).st,
    quantityPositive: positive.length, zeros: zeros.length, unpriced: positive.filter(item => item.custoUnitario <= 0).length,
    reconcilia: totals.direct === calc.custoDiretoCentavos && totals.bdi === calc.valorBDICentavos && rootTotal === calc.totalCentavos,
    zeroGroups: Object.fromEntries(Object.entries(Object.groupBy(zeros, item => root(item.etapaId))).map(([name, items]) => [name, items.length])),
    zeroIds: zeros.map(item => item.id),
  };
  assert.ok(audit.reconcilia && audit.unpriced === 0 && audit.faixa === 'dentro');
  return audit;
}





async function run(sql){
  const row=await readRow(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const matches=data.orcamentos.filter(b=>b.id===budgetId);
  assert.equal(matches.length,1);
  const [before]=matches;
  assert.equal(before.obraId,'da3v6mk9nhy5');
  assert.equal(before.status,'rascunho');
  assert.ok(!budgetIsImmutable(before));
  const byId=new Map(before.itens.map(i=>[i.id,i]));
  const saved=before.memoriaCalculo?.[memoryKey];
  if(mode==='--verify')assert.ok(saved);
  const originals=saved?.originals??[...closures,...stillOpen].map(([id])=>byId.get(id));
  const index=new Map(originals.map(x=>[x.id,x]));
  const revised=new Map();
  for(const [id,code,title,note,covered] of closures){
    const item=index.get(id);
    assert.ok(item?.tipo==='item'&&item.codigo===code&&item.quantidade===0&&!item.memorialMedicao?.active);
    for(const [activeId,qty] of covered)assert.ok(byId.get(activeId)?.tipo==='item'&&byId.get(activeId)?.quantidade===qty);
    const {memorialMedicao:_previous,...rest}=item;
    revised.set(id,{...rest,tipo:'titulo',descricao:title,composicao:sheetSource+' '+note+' Referência original mantida na memória de auditoria.'});
  }
  for(const [id,code,note] of stillOpen){
    const item=index.get(id);
    assert.ok(item?.tipo==='item'&&item.codigo===code&&item.quantidade===0);
    revised.set(id,{...item,composicao:[item.composicao,'Elétrico CFP2027.pdf. '+note].filter(Boolean).join(' ')});
  }
  if(saved)for(const [id,i] of revised)assert.deepEqual(byId.get(id),i);
  const after=saved?before:{...before,updatedAt:new Date().toISOString(),
    itens:before.itens.map(i=>revised.get(i.id)??i),
    memoriaCalculo:{...before.memoriaCalculo,[memoryKey]:{data:'2026-11-24',sheetSource,originals,impact:'Revisão de escopo. Sem mudança de preço ou efeito no DRE.'}}};
  assertBudgetHierarchy(after);
  const c=calculateBudget(after),prior=calculateBudget(before);
  const audit=auditBudget(after,c);
  assert.equal(c.totalCentavos,prior.totalCentavos);
  if(!saved)assert.equal(prior.items.filter(i=>i.quantidade===0).length-audit.zeros,closures.length);
  if(mode==='--apply'&&!saved){
    await writeFile(filePath,JSON.stringify({company,key,before,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?after:i)};
    const updated=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value),payload);
  }
  return {audit,closed:closures.length};
}
try{
  const {audit,closed}=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--verify'&&filePath)await writeFile(filePath,JSON.stringify(audit));
  const {zeroIds,...status}=audit;
  console.log(JSON.stringify({mode,closed,...status},null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}
