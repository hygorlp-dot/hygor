import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateBdi, classifyBdi } from '../../src/domains/orcamentos/bdi.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';


const memoryKey = 'auditoriaPrazo24Meses20261124';
const adminStage = 'us7lhhr8lewo';
const staffCodes = ['93565','94295','100534','100321','93563','93566'];
const horizon = 24;
const source = 'Prazo médio de dois anos informado pelo responsável pelo orçamento em 24/11/2026.';
const note = 'Provisão de 24 meses-postos por função, mantendo a hipótese de um posto integral por função ao longo de todo o prazo. A quantidade provisória anterior de 10 meses foi baseada no cronograma parcial do ERP. Dimensionar efetivo e dedicação por fase após revisar e aprovar o cronograma físico-financeiro de 24 meses. O custo da administração local está discriminado na planilha. A medição contratual deve seguir o avanço financeiro da obra quando aplicável o critério do Acórdão TCU 2.622/2013, itens 9.2.2 e 9.3.2.2.';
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



function staffItem(item) {
  assert.equal(item.etapaId,adminStage);
  assert.equal(item.quantidade,10);
  assert.equal(item.unidade,'MES');
  const memory = {version:1,model:'direct',unit:'MES',signature:itemMemorySignature(item),active:true,source,note,origin:'manual',
    rows:[{id:'prazo-provisorio-24-meses',local:'Horizonte provisório de 24 meses · um posto integral',operation:'add',values:{quantity:horizon}}]};
  const measured=calculateItemMemory(memory,item.unidade);
  assert.ok(measured.valid && measured.total===horizon);
  return {...item,quantidade:measured.total,memorialMedicao:memory,composicao:source+' '+note};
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



async function run(sql) {
  const row=await readRow(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const matches=data.orcamentos.filter(b=>b.id===budgetId);
  assert.equal(matches.length,1);
  const [before]=matches;
  assert.equal(before.obraId,'da3v6mk9nhy5');
  assert.equal(before.status,'rascunho');
  assert.equal(before.bdi,24.89);
  assert.ok(!budgetIsImmutable(before));
  assert.equal(before.etapas.find(s=>s.id===adminStage)?.nome,'ADMINISTRAÇÃO LOCAL');
  assert.ok(before.memoriaCalculo?.auditoriaCronogramaAlarme20261124);
  const current=before.itens.filter(i=>i.etapaId===adminStage&&i.tipo==='item'&&i.quantidade>0);
  assert.deepEqual(current.map(i=>i.codigo).sort(),[...staffCodes].sort());
  const saved=before.memoriaCalculo?.[memoryKey];
  if(mode==='--verify')assert.ok(saved);
  const originals=saved?.originals??current;
  const changes=new Map(originals.map(i=>[i.id,staffItem(i)]));
  if(saved)for(const i of current)assert.deepEqual(i,changes.get(i.id));
  const after=saved?before:{...before,updatedAt:new Date().toISOString(),
    itens:before.itens.map(i=>changes.get(i.id)??i),
    memoriaCalculo:{...before.memoriaCalculo,[memoryKey]:{data:'2026-11-24',source,horizon,note,originals,
      impact:'Ajuste de previsão do rascunho, sem reconhecimento no DRE realizado.'}}};
  assertBudgetHierarchy(after);
  const calc=calculateBudget(after), old=calculateBudget(before);
  const audit=auditBudget(after,calc);
  const admin=calc.etapas.find(s=>s.id===adminStage);
  const oldAdmin=old.etapas.find(s=>s.id===adminStage);
  assert.equal(audit.zeros,old.items.filter(i=>i.quantidade===0).length);
  assert.equal(calc.totalCentavos-old.totalCentavos,admin.totalCentavos-oldAdmin.totalCentavos);
  if(mode==='--apply'&&!saved){
    await writeFile(filePath,JSON.stringify({company,key,before,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?after:i)};
    const updated=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value),payload);
  }
  return {audit,admin:admin.total,adminDirect:admin.custoDireto,adminShare:100*admin.custoDiretoCentavos/calc.custoDiretoCentavos,
    previousTotal:old.total,delta:(calc.totalCentavos-old.totalCentavos)/100};
}

try{
  const {audit,...impact}=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--verify'&&filePath)await writeFile(filePath,JSON.stringify(audit));
  const {zeroIds,...status}=audit;
  console.log(JSON.stringify({mode,...impact,...status},null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}
