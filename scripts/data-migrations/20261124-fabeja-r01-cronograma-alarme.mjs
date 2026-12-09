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

const memoryKey = 'auditoriaCronogramaAlarme20261124';
const adminStage = 'us7lhhr8lewo';
const planId = '8xw7erclog6h';
const obraId = 'da3v6mk9nhy5';
const stage = 'fabeja-r01-pci-alarme';
const staffCodes = ['93565','94295','100534','100321','93563','93566'];
const alarmTitle = 'fabeja-r01-pci-infra-pendente';
const segments = [["697BE4","Térreo",9.436613],["697BE5","Térreo",10.3],["697BE6","Térreo",2.124315],["697BE7","Térreo",2.388152],["697BE8","Térreo",3.514982],["697BE9","Térreo",8.99625],["697BEA","Térreo",0.182755],["697BEB","Térreo",9.381098],["697BEC","Térreo",9.108421],["697BED","Térreo",9.351158],["697BEE","Térreo",35.9],["697BEF","Térreo",9.8],["697BF0","Térreo",6.420255],["697BF1","Térreo",4.38],["697BF2","Térreo",1.16164],["697BF3","Térreo",0.98],["697BF4","Térreo",4.620846],["697BF5","Térreo",3.640673],["697BF6","Térreo",0.075],["697BF7","Térreo",2.846871],["69AC78","1º pavimento",23.08352],["69AC79","1º pavimento",8.732967],["69AC7A","1º pavimento",9.401408],["69AC7B","1º pavimento",9.513661],["69AC7C","1º pavimento",9.109712],["69AC7D","1º pavimento",9.454623],["69AC7E","1º pavimento",9.451844],["69AC7F","1º pavimento",9.45516],["69AC80","1º pavimento",14.8],["69AC82","1º pavimento",3.549743],["69AC83","1º pavimento",3.881946],["69AC84","1º pavimento",0.799331]];
const alarmSource = 'DWG d582389_20261111172437639_cfp__vers_o_cliente, Model, 32 linhas A-DETL das plantas de incêndio e notas 3/4 pol. / 3 × 1,5 mm²; conferência da escala pela cota 695890 (0,28 m) e dimensões arquitetônicas.';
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


async function getSchedule(sql) {
  const [row] = await sql`select value from public.company_app_data where company_id=${company} and key='arced_ponto_v1'`;
  const plans = decodeAppData(row.value).planos.filter(plan => plan.obraId === obraId);
  assert.equal(plans.length,1);
  const [plan] = plans;
  assert.equal(plan.id, planId);
  assert.equal(plan.budgetId, budgetId);
  assert.equal(plan.budgetVersionId, budgetId);
  assert.equal(plan.tarefas.length,53);
  assert.equal(plan.baseline.length,0);
  assert.ok(!plan.baselineData);
  const start = plan.tarefas.map(task=>task.inicio).filter(Boolean).sort().at(0);
  const end = plan.tarefas.map(task=>task.fim).filter(Boolean).sort().at(-1);
  assert.equal(start,'2026-11-03');
  assert.equal(end,'2027-08-12');
  const monthIndex = date => Number(date.slice(0,4))*12 + Number(date.slice(5,7));
  return {id:plan.id,start,end,months:monthIndex(end)-monthIndex(start)+1,tasks:plan.tarefas.length};
}

function staffItem(item, plan) {
  assert.equal(item.etapaId,adminStage);
  assert.equal(item.quantidade,36);
  assert.equal(item.unidade,'MES');
  const source = 'Planejamento do ERP, cronograma FABEJA vinculado ao R01, 53 atividades, 03/11/2026 a 12/08/2027.';
  const note = 'Provisão por dez competências integrais (11/2026–08/2027), mantendo um posto integral de cada função. A estimativa conservadora inclui o primeiro e o último mês inteiros. Ajustar dedicação por fase após validar a linha de base e incluir as frentes ausentes, como combate a incêndio. O critério de pagamento segue a execução financeira se adotado contratualmente. Registro anterior de 36 meses por posto na memória de auditoria.';
  const memory = {version:1,model:'direct',unit:'MES',signature:itemMemorySignature(item),active:true,source,note,origin:'manual',
    rows:[{id:'cronograma-competencias-provisorias',local:'ERP · nov/2026 a ago/2027, inclusive',operation:'add',values:{quantity:plan.months}}]};
  const measured = calculateItemMemory(memory,item.unidade);
  assert.ok(measured.valid && measured.total === 10);
  return {...item,quantidade:measured.total,memorialMedicao:memory,composicao:source+' '+note};
}

function alarmItem({id,description,code,price,note}) {
  const item = {
    id, tipo:'item', etapaId:stage, fonte:'EXTERNO', codigo:code, descricao:description, unidade:'M', quantidade:0,
    precoUnit:price, precoRef:0, baseData:'', baseUf:'', bdi:'', codigoNaoEncontrado:false, detailUrl:'',
    composicao:alarmSource+' '+note,
  };
  const memory = {version:1,model:'direct',unit:'M',signature:itemMemorySignature(item),active:true,source:alarmSource,note,origin:'manual',
    rows:segments.map(([handle,floor,quantity])=>({id:'dwg-'+handle,local:floor+' · DWG '+handle,operation:'add',values:{quantity}}))};
  const measured=calculateItemMemory(memory,item.unidade);
  assert.ok(measured.valid && Math.abs(measured.total-245.842944)<0.000001);
  return {...item,quantidade:measured.total,memorialMedicao:memory};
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
  const [before]=data.orcamentos.filter(budget=>budget.id===budgetId);
  assert.equal(before.obraId,obraId);
  assert.equal(before.nome,'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.status,'rascunho');
  assert.equal(before.bdi,24.89);
  assert.ok(!budgetIsImmutable(before));
  assert.equal(before.etapas.find(s=>s.id===adminStage)?.nome,'ADMINISTRAÇÃO LOCAL');
  assert.equal(before.etapas.find(s=>s.id===stage)?.nome,'DETECÇÃO E ALARME');
  assert.equal(new Set(segments.map(s=>s[0])).size,32);
  const plan=await getSchedule(sql);
  const items=new Map(before.itens.map(i=>[i.id,i]));
  const saved=before.memoriaCalculo?.[memoryKey];
  if(mode==='--verify')assert.ok(saved);
  const staff=saved?.staff ?? before.itens.filter(i=>i.etapaId===adminStage&&i.tipo==='item'&&i.quantidade>0);
  assert.deepEqual(staff.map(i=>i.codigo).sort(),[...staffCodes].sort());
  const staffRefs=await sql`select code,price_not,unit from public.budget_reference_items where company_id=${company}
    and base_id='0988a487-3678-4dd2-a607-917b97cf8e93' and source='SINAPI' and code=any(${staffCodes})`;
  assert.equal(staffRefs.length,6);
  for(const item of staff)assert.ok(staffRefs.some(ref=>ref.code===item.codigo&&Number(ref.price_not)===item.precoUnit&&ref.unit.toUpperCase()===item.unidade));
  const originalTitle=saved?.title ?? items.get(alarmTitle);
  assert.equal(originalTitle.tipo,'titulo');
  const title={...originalTitle,descricao:'Alarme — trechos retos orçados, complementos a definir',
    composicao:'32 trechos retos em planta. Manter em aberto as prumadas, as travessias e os trechos fora da planta, a topologia completa do laço, as caixas, a alimentação e o comissionamento. Confirmar material/instalação do eletroduto e blindagem/especificação do cabo.'};
  const refs=await sql`select code,price_not,unit from public.budget_reference_items where company_id=${company}
    and base_id='a94158b3-9dd5-4f33-bb9a-a6636c929254' and source='ORSE' and code=any(${['11855','13613']})`;
  assert.equal(refs.length,2);
  assert.ok(refs.every(r=>r.unit.toUpperCase()==='M'));
  const costs=new Map(refs.map(r=>[r.code,Number(r.price_not)]));
  assert.equal(costs.get('11855'),28.19);
  assert.equal(costs.get('13613'),18.74);
  const changes=new Map([...staff.map(i=>staffItem(i,plan)),title].map(i=>[i.id,i]));
  const additional=[
    alarmItem({id:'fabeja-r01-pci-trechos-eletroduto',code:'FABEJA-PCI-ELETRODUTO-34',description:'Eletroduto de alarme 3/4″ — trechos retos medidos em planta',price:costs.get('13613'),
      note:'Provisão ORSE 13613 de 06/2026, eletroduto galvanizado em teto por analogia. Confirmar material, fixação e tipo de instalação. A medição exclui curvas, prumadas, travessias e interrupções do desenho.'}),
    alarmItem({id:'fabeja-r01-pci-trechos-cabo',code:'FABEJA-PCI-CABO-3X15',description:'Cabo de alarme 3 × 1,5 mm² — trechos retos medidos em planta',price:costs.get('11855'),
      note:'Um cabo de três vias por segmento medido, preço provisório ORSE 11855 de 06/2026 (blindado), com lançamento. Confirmar topologia, blindagem e retornos. A composição já inclui o coeficiente de consumo do cabo. Medição de prumadas e trechos ausentes adiada.'}),
  ];
  if(saved){for(const item of [...changes.values(),...additional])assert.deepEqual(items.get(item.id),item);}
  else assert.ok(additional.every(item=>!items.has(item.id)));
  const after=saved ? before : {...before,updatedAt:new Date().toISOString(),
    itens:[...before.itens.map(i=>changes.get(i.id)??i),...additional],
    memoriaCalculo:{...before.memoriaCalculo,[memoryKey]:{data:'2026-11-24',plan,staff,title:originalTitle,segments,alarmSource,
      impact:'Ajuste na previsão do rascunho. Sem reconhecimento no DRE realizado.'}}};
  assertBudgetHierarchy(after);
  const calc=calculateBudget(after), old=calculateBudget(before);
  const audit=auditBudget(after,calc);
  const amount=(computed,ids)=>computed.items.filter(i=>ids.includes(i.id)).reduce((sum,i)=>sum+i.totalCentavos,0);
  const staffIds=staff.map(i=>i.id);
  const oldStaff=calculateBudget({...before,itens:staff}).total;
  const admin=amount(calc,staffIds)/100, alarm=amount(calc,additional.map(i=>i.id))/100;
  assert.equal(audit.zeros,old.items.filter(i=>i.quantidade===0).length);
  if(!saved)assert.equal(calc.totalCentavos-old.totalCentavos,Math.round((admin-oldStaff+alarm)*100));
  if(mode==='--apply'&&!saved){
    await writeFile(filePath,JSON.stringify({company,key,before,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?after:i)};
    const updated=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value),payload);
  }
  return {audit,admin,oldStaff,alarm,plan,delta:(calc.totalCentavos-old.totalCentavos)/100};
}

try{
  const {audit, ...result}=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--verify'&&filePath)await writeFile(filePath,JSON.stringify(audit));
  const {zeroIds,...status}=audit;
  console.log(JSON.stringify({mode,...result,...status},null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}
