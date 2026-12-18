import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company='arcd';
const key='arced_ponto_v1__orcamentos';
const budgetId='dieurms4og6f';
const memoryKey='auditoria32Zeradas20261124';
const base='0988a487-3678-4dd2-a607-917b97cf8e93';
const serviceId='fabeja-r01-brita-caixas-inspecao';
const source='Hidrossanitário CFP.pdf, H09/09 (detalhes das caixas de inspeção e pluviais), dimensões da H01/09 e Hidrossanitário.rvt anterior.';
const checks=[
  {id:'esgoto',description:'Caixas de inspeção de esgoto',activeId:'fabeja-r01-caixas-inspecao-conferidas',count:8,
    width:0.8,length:0.8,thicknessCm:10,dimensionPt:90.705505,dimensionM:0.8,layerPt:11.25},
  {id:'pluvial',description:'Caixas pluviais com grelha',activeId:'ref-fabeja-FABEJA-CP',count:9,
    width:0.8,length:0.8,thicknessCm:10,dimensionPt:10.485107,dimensionM:0.1,layerPt:10.375},
];
const refreshed={
  'Piscina':'Os materiais de água e fibra e os nomes de piscina do CFP27.rvt são referências do cadastro do modelo. A pesquisa por instâncias de obra e o estrutural R02 não forneceram planta, seção ou equipamento executável da piscina. Requer projeto com localização e identificação das 12 linhas.',
  'Lastro de baldrames':'A prancha estrutural R02 E20 remete à conferência do apoio das vigas de travamento. A vista e as seções da escada não trazem espessura e extensão do lastro. A fundação do edifício está documentada em outras pranchas. Aguardar indicação por trecho.',
  'Piso sobre solo':'A busca nas pranchas R02 e no tipo de piso do CFP27.rvt não identificou seção executiva do piso sobre solo com as camadas das quatro linhas. O lastro de brita medido nesta rodada serve às caixas de inspeção, que ficam em Sanitário/Drenagem. Aguardar corte do piso térreo.',
  'Alvenaria':'A busca pelas anotações de projeto do CFP27.rvt manteve a pendência dos detalhes de contraverga e encunhamento. As aberturas modeladas servem de base para futura medição quando seção, apoios, trechos e tipo de fixação forem definidos.',
  'Acabamentos internos':'As menções a sanca no CFP27.rvt constam em legenda e checklist. O levantamento dos oito forros ativos não indicou medição de sancas. Gesso sarrafeado nas paredes requer áreas e especificação próprias.',
  'Pintura externa complementar':'O CFP27.rvt registra acabamento por face no recorte já orçado. A anotação de textura tipo cimento queimado pertence a detalhe interno genérico. Massa acrílica e textura externa pedem quadro de acabamentos, com áreas que substituam a pintura compatível já orçada.',
  'Climatização':'As fontes consultadas sustentam os pontos elétricos e o cenário de bitolas já orçado. A bitola de 1/2 pol. e seu comprimento dependem do projeto frigorígeno e do modelo selecionado.',
  'Implantação e paisagismo':'Os quatro elementos de vegetação do CFP27.rvt têm materiais de árvores e terra. Grama e concregrama aparecem em legenda e materiais do cadastro. Demolição de guia, guia e sarjeta e plantio requerem planta de implantação com trechos, seção e área por espécie.',
};
const individual={
  n696v6soog6g:'Os detalhes H09 sustentam brita nº 2 em caixas. O lastro com seixo permanece sem localização. O concreto magro das sapatas e dos reservatórios está em composições próprias.',
  j99thrayog6g:'O lastro de brita das caixas foi medido pela H09. A composição de escavação mecanizada com alta interferência continua pendente de perfil, largura, profundidade, solo e interferências identificadas por trecho.',
};
const [mode,backup]=process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
assert.ok(mode==='--dry-run'||backup);
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const round=(value,digits=6)=>Number(value.toFixed(digits));
const sum=(items,fn)=>items.reduce((n,x)=>n+fn(x),0);

async function read(sql,lock=false){
  const records=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key}
    ${lock?sql`for update`:sql``}`;
  assert.equal(records.length,1);
  return records[0];
}
async function build(sql,budget){
  const old=new Map(budget.itens.map(i=>[i.id,i]));
  const inspection=budget.memoriaCalculo.auditoriaInspecaoReservatorios20261123.takeoff;
  const rain=budget.memoriaCalculo.medicaoHidrossanitarioOriginal20261123;
  const components=[...inspection.flatMap(i=>i.components),...rain.componentCosts];
  assert.ok(components.some(x=>x.code==='101616'));
  assert.ok(!components.some(x=>['101619','101624','100324','4718','4720'].includes(x.code)));
  assert.equal(inspection.length,8);
  assert.equal(rain.pluvialIds.length,9);
  assert.ok(!budget.itens.some(i=>i.id===serviceId||
    i.quantidade>0&&i.etapaId==='v3oms9vzog6f'&&/lastro granu|lastro de brita/i.test(i.descricao||'')));
  assert.equal(old.get('ref-fabeja-FABEJA-CI').quantidade,2);
  for(const c of checks){
    const existing=old.get(c.activeId);
    assert.equal(existing?.quantidade,c.count);
    assert.equal(existing?.etapaId,'v3oms9vzog6f');
    const inferred=c.layerPt*c.dimensionM/c.dimensionPt;
    assert.ok(Math.abs(inferred-c.thicknessCm/100)<0.002);
  }
  const [reference]=await sql`select r.price_not,r.unit,c.coefficient from public.budget_reference_items r
    join public.budget_reference_components c on r.company_id=c.company_id and r.base_id=c.base_id and r.code=c.composition_code
    where r.company_id=${company} and r.base_id=${base} and r.source='SINAPI' and r.code='101619' and c.item_code='4720'`;
  assert.equal(reference?.unit,'M3');
  const inputs=await sql`select code,unit,price_not from public.budget_reference_inputs where company_id=${company}
    and base_id=${base} and code in ('4718','4720')`;
  assert.equal(inputs.length,2);
  assert.ok(inputs.every(i=>i.unit==='M3'&&Number(i.price_not)>0));
  const prices=new Map(inputs.map(i=>[i.code,Number(i.price_not)]));
  const basePrice=Number(reference.price_not);
  const coefficient=Number(reference.coefficient);
  assert.ok(basePrice>0&&coefficient>0);
  const rate=round(basePrice+coefficient*(prices.get('4718')-prices.get('4720')),2);
  const measured=checks.map(c=>({...c,inferredCm:round(c.layerPt*c.dimensionM/c.dimensionPt*100,3),
    volume:round(c.width*c.length*c.thicknessCm/100*c.count),
    elementIds:c.id==='esgoto'?inspection.map(x=>x.id):rain.pluvialIds}));
  const total=round(sum(measured,c=>c.volume));
  assert.equal(total,1.088);
  const note='H09 confirma uma camada de brita nº 2. Espessura aproximada de 10 cm lida graficamente: 11,25 pt ÷ 90,705505 pt × 0,80 m no detalhe sanitário e 10,375 pt ÷ 10,485107 pt × 0,10 m no detalhe pluvial. A espessura da brita carece de cota direta. Adotada somente a projeção externa de 0,80 × 0,80 m das caixas, sem extensão lateral. Oito caixas sanitárias conformes × 0,064 = 0,512 m³ e nove pluviais × 0,064 = 0,576 m³. Total de 1,088 m³. As duas caixas sanitárias divergentes e a caixa de gordura em PVC ficam fora da medição. As composições ativas já pagam o acerto de fundo em solo natural, 101616. Esta linha paga a camada granular. Custo adaptado da SINAPI 101619 PE 07/2026 não desonerada, R$ '+basePrice.toFixed(2)+', com substituição de '+coefficient+' m³ de brita nº 0 (4720, R$ '+prices.get('4720').toFixed(2)+') por brita nº 2 (4718, R$ '+prices.get('4718').toFixed(2)+') por m³ executado. Mantidos execução e equipamento.';
  const entry={id:serviceId,etapaId:'v3oms9vzog6f',tipo:'item',fonte:'EXTERNO',codigo:'FABEJA-HID-LASTRO-BRITA2',
    descricao:'Lastro de brita nº 2 sob caixas de inspeção de esgoto e pluviais',
    unidade:'M3',quantidade:total,precoUnit:rate,precoRef:0,bdi:'',baseData:'2026-07',baseUf:'PE',detailUrl:'',
    codigoNaoEncontrado:false,composicao:source+' '+note};
  const rows=measured.map(c=>({id:'lastro-'+c.id,local:c.description+' · '+c.elementIds.join(', '),
    operation:'add',values:{length:c.length,width:c.width,thickness:c.thicknessCm,count:c.count}}));
  const mem={version:1,model:'layer',unit:'M3',signature:itemMemorySignature(entry),active:true,source,note,origin:'manual',rows};
  const calculation=calculateItemMemory(mem,'M3');
  assert.ok(calculation.valid&&Math.abs(calculation.total-total)<0.000001);
  const eligible=budget.memoriaCalculo.auditoria33Zeradas20261124.audited.filter(x=>x.status==='Pendente');
  const zeros=calculateBudget(budget).items.filter(x=>x.quantidade===0);
  assert.equal(zeros.length,32);
  assert.equal(eligible.length,32);
  const audited=zeros.map(i=>{
    const prior=eligible.find(x=>x.id===i.id);
    assert.ok(prior,i.id);
    const evidence=individual[i.id]??refreshed[prior.group];
    assert.ok(evidence,i.id);
    return {...prior,desc:old.get(i.id).descricao,evidence};
  });
  const pending=audited.map(a=>{
    const current=old.get(a.id);
    return {...current,composicao:[current.composicao,'Conferência das 32 linhas, 24/11/2026. '+a.evidence].filter(Boolean).join(' ')};
  });
  return {line:{...entry,memorialMedicao:mem},measured,pending,audited};
}

function summary(budget,plan){
  const calc=calculateBudget(budget);
  const row=calc.items.find(i=>i.id===serviceId);
  assert.equal(row.quantidade,1.088);
  return {mode,before:plan.before,total:calc.total,bdi:budget.bdi,zeros:calc.items.filter(x=>x.quantidade===0).length,
    line:{code:row.codigo,quantity:row.quantidade,unit:row.unidade,rate:row.custoUnitario,
      direct:row.custoDiretoCentavos/100,total:row.totalCentavos/100},
    measured:plan.measured,audited:plan.audited};
}
async function run(sql){
  const record=await read(sql,mode==='--apply');
  const payload=decodeAppData(record.value);
  const budget=payload.orcamentos.find(b=>b.id===budgetId);
  assert.ok(budget?.obraId==='da3v6mk9nhy5'&&budget.status==='rascunho'&&!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const saved=budget.memoriaCalculo?.[memoryKey];
  if(saved){
    const expected=[saved.line,...saved.pending];
    for(const i of expected)assert.deepEqual(budget.itens.find(x=>x.id===i.id),i);
    if(mode==='--verify'){
      const original=JSON.parse(await readFile(backup,'utf8')).before;
      const ids=new Set(expected.map(i=>i.id));
      assert.deepEqual(budget.itens.filter(i=>!ids.has(i.id)),original.itens.filter(i=>!ids.has(i.id)));
      assert.deepEqual(budget.etapas,original.etapas);
      assert.equal(budget.bdi,original.bdi);
    }
    return summary(budget,saved);
  }
  assert.notEqual(mode,'--verify');
  const before=calculateBudget(budget);
  const plan={...await build(sql,budget),before:before.total,date:'2026-11-24'};
  const changes=new Map(plan.pending.map(i=>[i.id,i]));
  assert.equal(changes.size,32);
  const revised={...budget,updatedAt:new Date().toISOString(),
    itens:[...budget.itens.map(i=>changes.get(i.id)??i),plan.line],
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:plan}};
  assertBudgetHierarchy(revised);
  const result=summary(revised,plan);
  assert.equal(result.zeros,32);
  assert.equal(calculateBudget(revised).totalCentavos-before.totalCentavos,Math.round(result.line.total*100));
  if(mode==='--apply'){
    await writeFile(backup,JSON.stringify({company,key,before:budget,rowTimestamp:record.updated_at}),{flag:'wx',mode:0o600});
    const next={...payload,orcamentos:payload.orcamentos.map(i=>i.id===budgetId?revised:i)};
    const stored=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(stored.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),next);
  }
  return result;
}
try{
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db),null,2));
}catch(e){
  console.error(e.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{
  await db.end();
}
