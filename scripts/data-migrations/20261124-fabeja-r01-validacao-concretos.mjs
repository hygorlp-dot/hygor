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



import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const memoryKey='validacaoConcretosForaAdministracao20261124';
const baseId='0988a487-3678-4dd2-a607-917b97cf8e93';
const footingId='05s3kyatheue';
const slabId='ref-fabeja-FABEJA-LAJ20-RES';
const residualId='fabeja-r01-laj20-res-concreto-complementar';
const noteId='4r2cfbgrog6g';
const slabSource='Estrutural R02, E29/31 e E31/31. Laje de vigotas do reservatório superior: 68,94 m² e 6,070 m³ de concreto. Tabela específica E31, Grupo 4: EPS de 16 cm, capa de 4 cm, C25 e 0,088 m³/m².';
const footingSource='Estrutural R02, E02–E04/31, sapatas em concreto C25, brita 1, consistência S100, dosado em central e concretagem bombeada.';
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





const money=number=>Math.round(number*100)/100;

async function getReferences(sql) {
  const [prices, inputs, coeffs]=await Promise.all([
    sql`select code,price_not,unit from public.budget_reference_items where company_id=${company} and base_id=${baseId}
      and source='SINAPI' and code=any(${['96558','103674']})`,
    sql`select code,price_not,unit from public.budget_reference_inputs where company_id=${company} and base_id=${baseId}
      and source='SINAPI' and code=any(${['1525','1527']})`,
    sql`select composition_code,item_code,coefficient from public.budget_reference_components where company_id=${company} and base_id=${baseId}
      and ((composition_code='96558' and item_code='1525') or (composition_code='101953' and item_code='103674'))`,
  ]);
  assert.equal(prices.length,2);
  assert.equal(inputs.length,2);
  assert.equal(coeffs.length,2);
  assert.ok([...prices,...inputs].every(p=>p.unit.toUpperCase()==='M3'));
  const amounts=new Map([...prices,...inputs].map(p=>[p.code,Number(p.price_not)]));
  const coeff=(key)=>Number(coeffs.find(x=>x.composition_code===key).coefficient);
  assert.deepEqual([...amounts.entries()].sort(),[['103674',733.87],['1525',619.99],['1527',601.49],['96558',821.65]]);
  assert.equal(coeff('96558'),1.26);
  assert.equal(coeff('101953'),0.068);
  return {amounts,coeff};
}

function correctedItems(originals, refs) {
  const [footing,slab,observation]=originals;
  assert.equal(footing.id,footingId);
  assert.equal(footing.codigo,'96558');
  assert.equal(footing.quantidade,46.360538);
  assert.equal(footing.unidade,'M3');
  assert.equal(footing.precoUnit,refs.amounts.get('96558'));
  assert.equal(slab.id,slabId);
  assert.equal(slab.codigo,'101953');
  assert.equal(slab.quantidade,68.94);
  assert.equal(slab.etapaId,'n0nan3nrog6f');
  assert.equal(observation.id,noteId);
  assert.equal(observation.tipo,'titulo');
  const footingPrice=money(refs.amounts.get('96558') + refs.coeff('96558')*(refs.amounts.get('1527')-refs.amounts.get('1525')));
  assert.equal(footingPrice,798.34);
  const footingNote='SINAPI PE 07/2026 sem desoneração. Composição própria adaptada da SINAPI 96558. Substituição do insumo C30 1525 (R$ 619,99/m³) pelo C25 1527 (R$ 601,49/m³), mantendo coeficiente de 1,26, mão de obra, equipamento e volume já lançado. Custo direto: R$ 821,65 − 1,26 × (619,99 − 601,49) = R$ 798,34/m³.';
  let modifiedFooting={...footing,fonte:'EXTERNO',codigo:'FABEJA-EST-SAPATA-C25',descricao:'Concretagem de sapatas em C25 bombeado — lançamento, adensamento e acabamento',
    precoUnit:footingPrice,precoRef:0,baseData:'2026-07',baseUf:'PE',detailUrl:'',composicao:[footing.composicao,footingSource,footingNote].filter(Boolean).join(' ')};
  if(footing.memorialMedicao)modifiedFooting={...modifiedFooting,memorialMedicao:{...footing.memorialMedicao,signature:itemMemorySignature(modifiedFooting)}};
  const included=Number((slab.quantidade*refs.coeff('101953')).toFixed(5));
  const residual=Number((6.07-included).toFixed(5));
  assert.equal(residual,1.38208);
  const slabNote='SINAPI 101953 inclui 0,068 m³/m² de SINAPI 103674, correspondente a 4,68792 m³. Complemento: 6,07000 − 4,68792 = 1,38208 m³, pela SINAPI 103674, PE 07/2026 sem desoneração.';
  const item={id:residualId,tipo:'item',etapaId:slab.etapaId,fonte:'SINAPI',codigo:'103674',unidade:'M3',
    descricao:'Complemento de concretagem C25 bombeada — laje do reservatório superior',
    precoUnit:refs.amounts.get('103674'),precoRef:refs.amounts.get('103674'),baseData:'2026-07',baseUf:'PE',
    bdi:slab.bdi??'',codigoNaoEncontrado:false,detailUrl:'',composicao:slabSource+' '+slabNote};
  const memory={version:1,model:'direct',unit:'M3',signature:itemMemorySignature(item),active:true,source:slabSource,note:slabNote,origin:'manual',rows:[
    {id:'e29-volume',local:'E29/31 · volume de projeto',operation:'add',values:{quantity:6.07}},
    {id:'101953-incluso',local:'SINAPI 101953 · concreto já orçado',operation:'subtract',values:{quantity:included}},
  ]};
  const measured=calculateItemMemory(memory,item.unidade);
  assert.ok(measured.valid&&Math.abs(measured.total-residual)<0.000001);
  return {edited:[
    modifiedFooting,
    {...slab,composicao:[slab.composicao,slabSource,slabNote].filter(Boolean).join(' ')},
    {...observation,descricao:'Concretagem da laje do reservatório superior — consumo conciliado',
      composicao:slabSource+' '+slabNote+' O complemento está em linha própria.'},
  ],added:{...item,quantidade:residual,memorialMedicao:memory}};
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
  assert.equal(before.bdi,24.89);
  assert.ok(!budgetIsImmutable(before));
  const items=new Map(before.itens.map(i=>[i.id,i]));
  const saved=before.memoriaCalculo?.[memoryKey];
  if(mode==='--verify')assert.ok(saved);
  const originals=saved?.originals??[footingId,slabId,noteId].map(id=>items.get(id));
  const {edited,added}=correctedItems(originals,await getReferences(sql));
  if(saved){for(const item of [...edited,added])assert.deepEqual(items.get(item.id),item);}
  else {
    assert.ok(!items.has(residualId));
    assert.deepEqual(before.itens.filter(i=>i.etapaId===added.etapaId&&i.tipo==='item'&&i.quantidade>0).map(i=>i.id),[slabId]);
  }
  const changes=new Map(edited.map(i=>[i.id,i]));
  const after=saved?before:{...before,updatedAt:new Date().toISOString(),
    itens:[...before.itens.map(i=>changes.get(i.id)??i),added],
    memoriaCalculo:{...before.memoriaCalculo,[memoryKey]:{data:'2026-11-24',originals,slabSource,footingSource,
      impact:'Ajuste na previsão do orçamento. Sem lançamento no DRE realizado.'}}};
  assertBudgetHierarchy(after);
  const c=calculateBudget(after),previous=calculateBudget(before);
  const audit=auditBudget(after,c);
  const foot=c.items.find(i=>i.id===footingId);
  const comp=c.items.find(i=>i.id===residualId);
  const footPrior=previous.items.find(i=>i.id===footingId);
  if(!saved)assert.equal(c.totalCentavos-previous.totalCentavos,foot.totalCentavos-footPrior.totalCentavos+comp.totalCentavos);
  if(mode==='--apply'&&!saved){
    await writeFile(filePath,JSON.stringify({company,key,before,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?after:i)};
    const updated=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value),payload);
  }
  return {audit,footing:foot.total,footingSavings:(footPrior.totalCentavos-foot.totalCentavos)/100,complement:comp.total,
    delta:(c.totalCentavos-previous.totalCentavos)/100};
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
