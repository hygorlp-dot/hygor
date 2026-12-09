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



const memoryKey = 'rastreabilidadeOrseTcu20261124';
const referenceBase = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const competence = '2026-06';
const targets = [
  {id:'pi0hfy8av97b',code:'1058',table:'items',price:23.53,qty:6,unit:'UN'},
  {id:'la12vo99xw0m',code:'13049',table:'items',price:601.34,qty:16.8,unit:'M2'},
  {id:'pre-fabeja-41',code:'11645',table:'inputs',price:2192.84,qty:4,unit:'UN',ownCode:'FABEJA-CANT-ARMARIO-12P'},
  {id:'pre-fabeja-42',code:'8978',table:'inputs',price:3.77,qty:1441.44,unit:'M3',ownCode:'FABEJA-CANT-CONSUMO-AGUA'},
  {id:'pre-fabeja-43',code:'15',table:'inputs',price:0.66,qty:47520,unit:'KH',ownCode:'FABEJA-CANT-CONSUMO-ENERGIA'},
];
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




async function verifiedEdit(sql,item,target) {
  assert.equal(item.tipo,'item');
  assert.equal(item.fonte,'ORSE');
  assert.equal(item.codigo,target.code);
  assert.equal(item.quantidade,target.qty);
  assert.equal(item.precoUnit,target.price);
  assert.equal(item.unidade.toUpperCase(),target.unit);
  assert.equal(item.baseData,target.ownCode?competence:'2026-07');
  assert.ok(!item.memorialMedicao?.active);
  const rows=await sql`select r.description,r.unit,r.price_not,b.competence from ${sql('public.budget_reference_'+target.table)} r
    join public.budget_reference_bases b on b.id=r.base_id where r.company_id=${company} and r.base_id=${referenceBase}
    and r.source='ORSE' and r.code=${target.code}`;
  assert.equal(rows.length,1);
  const [ref]=rows;
  assert.equal(ref.competence,competence);
  assert.equal(ref.unit.toUpperCase(),target.unit);
  assert.equal(Number(ref.price_not),target.price);
  assert.equal(ref.description.trim().toUpperCase(),item.descricao.trim().toUpperCase());
  if(target.ownCode){
    const [service]=await sql`select description,unit from public.budget_reference_items
      where company_id=${company} and base_id=${referenceBase} and source='ORSE' and code=${target.code}`;
    assert.ok(service&&service.unit.toUpperCase()!==target.unit);
  }
  const evidence=target.ownCode
    ? 'Referência de custo: insumo ORSE '+target.code+', base 06/2026. O catálogo de serviços ORSE tem outro objeto sob o mesmo código. Linha com código próprio e referência do insumo registrada para rastreabilidade. Fornecimento/consumo de canteiro.'
    : 'Auditoria de data-base: serviço ORSE '+target.code+', base 06/2026. Descrição, unidade e preço unitário conferidos com a base vinculada.';
  return {...item, ...(target.ownCode?{fonte:'EXTERNO',codigo:target.ownCode,precoRef:0,detailUrl:''}:{}),
    baseData:competence,composicao:[item.composicao,evidence].filter(Boolean).join(' ')};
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
  const items=new Map(before.itens.map(i=>[i.id,i]));
  const saved=before.memoriaCalculo?.[memoryKey];
  if(mode==='--verify')assert.ok(saved);
  const originals=saved?.originals??targets.map(t=>items.get(t.id));
  const corrected=await Promise.all(targets.map((target,i)=>verifiedEdit(sql,originals[i],target)));
  const changes=new Map(corrected.map(i=>[i.id,i]));
  if(saved)for(const item of corrected)assert.deepEqual(items.get(item.id),item);
  const after=saved?before:{...before,updatedAt:new Date().toISOString(),
    itens:before.itens.map(i=>changes.get(i.id)??i),
    memoriaCalculo:{...before.memoriaCalculo,[memoryKey]:{data:'2026-11-24',referenceBase,competence,originals,
      impact:'Revisão de rastreabilidade no orçamento. Sem impacto financeiro ou no DRE.'}}};
  assertBudgetHierarchy(after);
  const calc=calculateBudget(after);
  assert.equal(calc.totalCentavos,calculateBudget(before).totalCentavos);
  const audit=auditBudget(after,calc);
  if(mode==='--apply'&&!saved){
    await writeFile(filePath,JSON.stringify({company,key,before,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?after:i)};
    const updated=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value),payload);
  }
  return {audit,corrected:corrected.length};
}

try{
  const {audit,corrected}=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--verify'&&filePath)await writeFile(filePath,JSON.stringify(audit));
  const {zeroIds,...status}=audit;
  console.log(JSON.stringify({mode,corrected,...status},null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}
