import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'auditoria40Zeradas20261124';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const coatingId = 'tnf7mxziog6g';
const source = 'Hidrossanitário CFP.pdf, H01/09, planta e corte da caixa de inspeção, H09/09, quantitativo, e Hidrossanitário.rvt anterior.';
const boxes = [[25409643,0.6,0.6,0.6,0.1],[25409856,0.52,0.6,0.4,0.1],[25430146,0.55,0.62,0.45,0.1],[25431995,0.6,0.6,0.3,0.1],[25432132,0.6,0.6,0.4,0.1],[25432255,0.6,0.6,0.45,0.1],[25432857,0.6,0.6,0.65,0.1],[25432877,0.6,0.6,0.85,0.1],[25432893,0.6,0.6,1.1,0.1],[25432911,0.6,0.6,1.25,0.1]];
const electrical = [
  ['rwmnppg9og6g','91859','Eletroduto DN 32 — lista especifica PVC corrugado',
    'A lista EL-11/11 indica 626,84 m de PVC corrugado DN 32 já orçados no item ORSE 4278. O código 91859 identifica PEAD liso em parede. A revisão consultada e seus quantitativos sustentam o material e o serviço da linha ativa.',
    [['fabeja-r01-el-eletroduto-corrugado-32',626.84]]],
  ['9lpqogtrog6g','91850','Eletroduto PEAD — lista indica Ø50 em linha própria',
    'A lista EL-11/11 indica 29,58 m de eletroduto flexível corrugado preto Ø50, já orçado. Ø40 em PEAD para laje permanece como referência de outra especificação, sem percurso na lista desta revisão.',
    [['fabeja-r01-el-eletroduto-preto-50',29.58]]],
  ['0s1hovoqog6g','91933','Cabo de 10 mm² — bitola fora do quadro de fiação desta revisão',
    'Na EL-11/11, a medida de 10 mm no detalhe de aterramento se refere ao diâmetro da barra. O quadro de fiação apresenta os cabos instalados por bitola. A metragem do código 91933 carece de indicação de circuito na revisão consultada.',
    []],
  ['vhxfqfx1og6g','92023','Interruptor de uma tecla com tomada — conjuntos lançados individualmente',
    'A EL-11/11 descreve interruptores de uma tecla e tomadas 10 A como conjuntos distintos. A linha mista é uma referência de composição. Eventual conjunto previsto em revisão executiva deve substituir os itens correspondentes.',
    [['z1znnjzkog6g',35],['fabeja-r01-el-tomada-10',378]]],
  ['wll58qiqog6g','92027','Interruptor de duas teclas com tomada — conjuntos lançados individualmente',
    'A EL-11/11 identifica dois conjuntos de duas teclas simples 4 × 2 e quantifica as tomadas separadamente. Eventual conjunto previsto em revisão executiva deve substituir os itens correspondentes.',
    [['pua8x7asog6g',2],['fabeja-r01-el-tomada-10',378]]],
  ['rnkxkgicog6g','91950','Placa de parede 4 × 4 — quadro especifica saída de fio 4 × 2',
    'A EL-11/11 identifica 54 placas de saída de fio Ø11 mm em 4 × 2 já lançadas. Trata as caixas octogonais de laje 4 × 4 em lista própria. A revisão consultada não indica placa para ponto em parede 4 × 4 avulsa.',
    [['fabeja-r01-el-saida-fio',54]]],
];
const extraEvidence = {
  'Piscina': 'Nova verificação no Hidrossanitário.rvt: termos de piscina aparecem em materiais, parâmetros ou componentes de biblioteca, sem instâncias de família na obra com nome de filtro, bomba ou ralo de piscina. Os dois IFC estruturais contêm 617 vigas, 326 pilares, 102 sapatas, 92 panos de laje e uma escada em cada arquivo, sem recipiente ou equipamentos de piscina. Mantida pendência de identificação do escopo.',
  'Lastro de baldrames': 'Nota E20 confirmada no DWG 5-Escada_LEGENDAS_R01_PLOT_R02, MText 1029FA8. A nota indica verificar o apoio das vigas de travamento. Os dois IFC apresentam vigas e sapatas estruturais e não acrescentam elementos de lastro medíveis. Aguardar seção com espessura e extensão de aplicação.',
  'Piso sobre solo': 'Os dois IFC classificam seus 92 panos como lajes de vigotas armadas. O IFC original localiza 86 no primeiro pavimento e seis no reservatório. O quadro de pisos do CFP27.rvt tem tipos genéricos e áreas de implantação agregadas. Aguardar corte executivo das camadas sob o piso térreo.',
  'Alvenaria': 'O quadro 7.1.1 do CFP27.rvt informa janelas e peitoris. Os dois IFC têm elementos de concreto estrutural e não documentam contravergas ou encunhamento. Aguardar detalhe do apoio e identificação das paredes e vãos aplicáveis.',
  'Acabamentos internos': 'O quadro 2.6.2 do CFP27.rvt quantifica oito elementos de forro de gesso e cerca de 2.510,8 m² já orçados. Aguardar locação de sancas e especificação de gesso sarrafeado em paredes.',
  'Pintura externa complementar': 'As elevações e os materiais de face do CFP27.rvt confirmam as cores antes levantadas. Massa externa ou textura em duas cores dependem de especificação própria. Conciliar eventual substituição com os 796,85175 m² de pintura acrílica já lançados.',
  'Climatização': 'Os projetos elétrico e de arquitetura mostram pontos para equipamentos. Os IFC trazem somente estrutura. A bitola de 1/2 pol. e sua extensão dependem da seleção e da planta executiva das linhas frigorígenas.',
  'Implantação e paisagismo': 'A tabela 1.6.1 do CFP27.rvt lista quatro elementos genéricos de vegetação, sem indicar área, espécie ou plantio de grama. O material de intertravado consta no piso geral da situação e na escada. Aguardar planta com os limites executáveis das áreas verdes, passeios, guias e demolição.',
};
const byId = {
  n696v6soog6g: 'E02–E04 indicam lastro de concreto não estrutural em sapatas, cuja composição está ativa. Os IFC só trazem concreto C25 estrutural. H09 especifica brita nº 2 nos detalhes das caixas. A linha de concreto magro com seixo não tem trecho ou especificação compatível.',
  j99thrayog6g: 'As pranchas H locam as redes e as caixas. Profundidade média, largura, classe de solo, interferências e identificação dos trechos em saldo precisam de perfil e seção executivos para enquadramento na composição 102276.',
};
const [mode,path]=process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
assert.ok(mode==='--dry-run'||path);
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const round=(value,digits=6)=>Number(value.toFixed(digits));
const sum=(items,fn)=>items.reduce((a,x)=>a+fn(x),0);

async function read(sql,lock=false) {
  const rows=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key}
    ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}

async function build(sql,budget){
  const items=new Map(budget.itens.map(i=>[i.id,i]));
  const history=budget.memoriaCalculo.auditoria47Zeradas20261124.audited;
  const originalCoating=items.get(coatingId);
  assert.ok(originalCoating?.codigo==='98557'&&originalCoating.quantidade===0);
  const measured=budget.memoriaCalculo.auditoriaInspecaoReservatorios20261123.takeoff;
  const existingLine=items.get('fabeja-r01-caixas-inspecao-conferidas');
  assert.equal(existingLine.quantidade,8);
  assert.equal(measured.length,existingLine.quantidade);
  const unresolved=items.get('ref-fabeja-FABEJA-CI');
  assert.equal(unresolved.quantidade,2);
  assert.equal(unresolved.etapaId,existingLine.etapaId);
  const [reference]=await sql`select unit,price_not from public.budget_reference_items
    where company_id=${company} and base_id=${sinapi} and source='SINAPI' and code='98555'`;
  assert.equal(reference?.unit,'M2');
  const price=Number(reference.price_not);
  assert.ok(price>0);
  const conforming=boxes.filter(([,width,length])=>width===0.6&&length===0.6);
  const conflicts=boxes.filter(([,width,length])=>width<0.6||length<0.6);
  assert.equal(conforming.length,8);
  assert.deepEqual(conflicts.map(x=>x[0]).sort(),[25409856,25430146]);
  const takeoff=conforming.map(([id,width,length,depth])=>{
    const historical=measured.find(x=>x.id===id);
    assert.equal(historical?.depth,depth);
    const [included]=historical.components.filter(c=>c.code==='98555');
    assert.equal(included.unitPrice,price);
    const required=round(width*length+2*(width+length)*depth);
    const residual=round(required-included.quantity);
    assert.ok(residual>0);
    return {id,width,length,depth,required,included:included.quantity,residual};
  });
  const area=round(sum(takeoff,x=>x.residual));
  assert.equal(area,6.72);
  const note='A prancha H01 especifica revestimento semiflexível no fundo e nas quatro faces internas da caixa. Fórmula por caixa: largura × comprimento + 2 × (largura + comprimento) × profundidade, em projeção interna. Área das oito caixas de 0,60 × 0,60 m: 16,32 m². Abatidos 9,60 m² de SINAPI 98555 já incluídos no item FABEJA-HID-CI60-QTO (memória auditoriaInspecaoReservatorios20261123). Saldo: 6,72 m². As duas caixas com largura divergente da H01, elementos 25409856 e 25430146, permanecem separadas para compatibilização. A referência anterior de emulsão asfáltica 98557 não se aplica a este detalhe. Não foi adicionada área da tampa, nem outros tratamentos localizados. SINAPI PE 07/2026 não desonerado.';
  const coating={...originalCoating,etapaId:existingLine.etapaId,fonte:'SINAPI',codigo:'98555',
    descricao:'Complemento de impermeabilização semiflexível em oito caixas de inspeção de esgoto',
    unidade:'M2',quantidade:area,precoUnit:price,precoRef:price,baseData:'2026-07',baseUf:'PE',
    codigoNaoEncontrado:false,composicao:source+' '+note};
  const rows=takeoff.flatMap(x=>[
    {id:'caixa-'+x.id,local:'Caixa '+x.id+' · 0,60 × 0,60 m · h = '+x.depth+' m',
      operation:'add',values:{quantity:x.required}},
    {id:'abatimento-'+x.id,local:'Caixa '+x.id+' · membrana já incluída no FABEJA-HID-CI60-QTO',
      operation:'subtract',values:{quantity:x.included}},
  ]);
  coating.memorialMedicao={version:1,model:'direct',unit:'M2',signature:itemMemorySignature(coating),
    active:true,source,note,origin:'manual',rows};
  const measurement=calculateItemMemory(coating.memorialMedicao,coating.unidade);
  assert.ok(measurement.valid&&Math.abs(measurement.total-area)<0.000001);
  const pastActive=new Set(budget.itens.filter(x=>x.tipo==='item'&&x.quantidade>0).map(x=>x.id));
  const references=electrical.map(([id,code,descricao,observation,dependencies])=>{
    const previous=items.get(id);
    assert.ok(previous?.codigo===code&&previous.quantidade===0);
    for(const [id,qty] of dependencies){
      assert.ok(pastActive.has(id));
      assert.equal(items.get(id).quantidade,qty,id);
    }
    const {memorialMedicao,...fields}=previous;
    return {...fields,tipo:'titulo',descricao,composicao:'Elétrico CFP2027.pdf, página 10, prancha EL-11/11. '+observation};
  });
  const zeros=calculateBudget(budget).items.filter(i=>i.quantidade===0);
  assert.equal(zeros.length,40);
  const closed=new Map(references.map(x=>[x.id,x]));
  const audited=zeros.map(item=>{
    const i=items.get(item.id);
    if(i.id===coating.id)return {id:i.id,code:i.codigo,desc:i.descricao,group:'Hidrossanitário',status:'Lançado',evidence:note};
    if(closed.has(i.id))return {id:i.id,code:i.codigo,desc:i.descricao,group:'Elétrica',status:'Referência conciliada',evidence:closed.get(i.id).composicao};
    const earlier=history.find(x=>x.id===i.id);
    assert.ok(earlier,i.id);
    const evidence=byId[i.id]??extraEvidence[earlier.group];
    assert.ok(evidence,i.id);
    return {id:i.id,code:i.codigo,desc:i.descricao,group:earlier.group,status:'Pendente',evidence};
  });
  const pending=audited.filter(a=>a.status==='Pendente').map(a=>{
    const item=items.get(a.id);
    return {...item,composicao:[item.composicao,'Revisão complementar de 24/11/2026. '+a.evidence].filter(Boolean).join(' ')};
  });
  return {coating,takeoff,conflicts,references,pending,audited};
}

function summary(budget,saved) {
  const after=calculateBudget(budget);
  const row=after.items.find(x=>x.id===coatingId);
  assert.equal(row.quantidade,6.72);
  return {mode,before:saved.before,total:after.total,bdi:budget.bdi,zeros:after.items.filter(x=>x.quantidade===0).length,
    line:{code:row.codigo,quantity:row.quantidade,unit:row.unidade,price:row.custoUnitario,
      direct:row.custoDiretoCentavos/100,total:row.totalCentavos/100},
    audited:saved.audited,takeoff:saved.takeoff,conflicts:saved.conflicts};
}

async function run(sql){
  const record=await read(sql,mode==='--apply');
  const data=decodeAppData(record.value);
  const budget=data.orcamentos.find(b=>b.id===budgetId);
  assert.ok(budget?.obraId==='da3v6mk9nhy5'&&budget.status==='rascunho'&&!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const saved=budget.memoriaCalculo?.[memoryKey];
  if(saved){
    const expected=[saved.coating,...saved.references,...saved.pending];
    for(const item of expected)assert.deepEqual(budget.itens.find(i=>i.id===item.id),item);
    if(mode==='--verify'){
      const old=JSON.parse(await readFile(path,'utf8')).before;
      const ids=new Set(expected.map(i=>i.id));
      assert.deepEqual(budget.itens.filter(i=>!ids.has(i.id)),old.itens.filter(i=>!ids.has(i.id)));
      assert.deepEqual(budget.etapas,old.etapas);
      assert.equal(budget.bdi,old.bdi);
    }
    return summary(budget,saved);
  }
  assert.notEqual(mode,'--verify');
  const previous=calculateBudget(budget);
  const plan=await build(sql,budget);
  const changes=new Map([plan.coating,...plan.references,...plan.pending].map(i=>[i.id,i]));
  assert.equal(changes.size,40);
  const journal={...plan,before:previous.total,date:'2026-11-24',originalCoating:budget.itens.find(i=>i.id===coatingId)};
  const revised={...budget,itens:budget.itens.map(i=>changes.get(i.id)??i),updatedAt:new Date().toISOString(),
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:journal}};
  assertBudgetHierarchy(revised);
  const result=summary(revised,journal);
  assert.equal(result.zeros,33);
  assert.equal(calculateBudget(revised).totalCentavos-previous.totalCentavos,Math.round(result.line.total*100));
  if(mode==='--apply'){
    await writeFile(path,JSON.stringify({company,key,before:budget,rowTimestamp:record.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?revised:i)};
    const written=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(written.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),payload);
  }
  return result;
}
try{
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db),null,2));
}catch(error){
  console.error(error.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{
  await db.end();
}
