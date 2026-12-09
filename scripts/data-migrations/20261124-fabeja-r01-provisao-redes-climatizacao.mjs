import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const stageId = 'fabeja-r01-climatizacao';
const memoryKey = 'provisaoInfraestruturaClimatizacao20261124';
const baseMemory = 'compatibilizacaoClimatizacao20261124';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const orse = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const stageNames = { cobre:'LINHAS FRIGORÍGENAS', dreno:'DRENOS DE CONDENSADO', ar:'RENOVAÇÃO DE AR', circuitos:'CIRCUITOS ADICIONAIS DE CLIMATIZAÇÃO' };
const stage = group => `${stageId}-${group}`;
const newStages = Object.entries(stageNames).map(([group,nome])=>({id:stage(group),nome,parentId:stageId}));
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
if(mode==='--apply') assert.ok(backupPath);

const anchors = ['fabeja-r01-nota-climatizacao','fabeja-r01-ac-memoria-redes','fabeja-r01-ac-memoria-ar-exterior'];
const reusableCopper = new Map([
  ['97327','8r435qrpog6g'], ['97328','ofe20g68og6g'], ['97330','i9e9bj7oog6g'],
]);
const inactiveCopper = new Map([
  ['6dgrqsydog6g','3/8″ em forro. Alternativa à 97328. O cenário cobre todo o diâmetro em uma única linha.'],
  ['v2m5ex5cog6g','1/2″ sem quantidade no cenário. Confirmar bitolas com os modelos executivos.'],
]);
const ventilation = [
  {"floor":"Térreo","name":"Administração","air":69.98,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Administração","air":70.91,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Antessala","air":281.36,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Atendimento","air":122.18,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Auditório","air":3365.37,"modules":3,"large":true,"terminals":6,"ducts":26.4},
  {"floor":"Térreo","name":"Caixa","air":47.4,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Coordenação","air":100.81,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Diploma","air":54.17,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Escritório","air":51.98,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Espera","air":158.18,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Financeiro","air":52.8,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Presidência / Reunião","air":141.93,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Projeção","air":58.03,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Refeitório","air":131.8,"modules":1,"large":false,"terminals":1,"ducts":3.5},
  {"floor":"Térreo","name":"Sala 01","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"Térreo","name":"Sala 02","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"Térreo","name":"Sala 03","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"Térreo","name":"Sala 04","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"Térreo","name":"Sala 05","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"Térreo","name":"Sala 06","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"Térreo","name":"Sala 07","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"Térreo","name":"Sala 08","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"Térreo","name":"Sala 09","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Auditório","air":995.4,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Laboratório","air":702.07,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Laboratório","air":708.12,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 10","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 11","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 12","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 13","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 14","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 15","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 16","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 17","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
  {"floor":"1º pavimento","name":"Sala 18","air":1040.76,"modules":1,"large":true,"terminals":2,"ducts":8.8},
];
const outlets = [
  {group:'Salas 10 e 11',quantity:4,length:38,section:6,conduit:32,breaker:32},
  {group:'Sala 12',quantity:2,length:28,section:6,conduit:32,breaker:32},
  {group:'Auditório superior',quantity:2,length:64,section:6,conduit:32,breaker:32},
  {group:'Auditório principal',quantity:1,length:25,section:6,conduit:32,breaker:40},
  {group:'Laboratório 46,90 m²',quantity:1,length:46,section:10,conduit:32,breaker:50},
  {group:'Laboratório 49,00 m²',quantity:1,length:52,section:10,conduit:32,breaker:50},
  {group:'Apoio — três pontos de menor porte',quantity:3,length:20,section:2.5,conduit:25,breaker:16},
  {group:'Apoio — um ponto de maior porte',quantity:1,length:20,section:4,conduit:25,breaker:25},
];
const sources = {
  "large": [
    "https://www.novaexaustores.com.br/exaustores/caixa-de-ventilacao/exaustor-e-insuflador-de-ar-com-filtro-fh315-g4-m5",
    "https://www.tecnologiar.com.br/caixas-de-filtragem/sicflux/fh/fh-315-com-filtro-g4-m5"
  ],
  "small": [
    "https://www.movear.com.br/caixa-de-filtragem/caixa-de-ventilacao-fh-150-filtro-g4-m5-220v-sicflux",
    "https://www.novaexaustores.com.br/exaustores/caixa-de-ventilacao/exaustor-e-insuflador-de-ar-com-filtro-fh150-g4-m5"
  ],
  "installation": "https://sgl.goinfra.go.gov.br/portal_licitacao/arquivo.php?idDocumento=17082",
  "diffuser": "https://loja.multivac.com.br/difusor-4vias-com-registro-branco-adlq-ag-t4",
  "louver": "https://www.frioshopping.com/difusao-de-ar/grelhas/tomada-de-ar-externo/veneziana-para-tomada-de-ar-externo-300x300mm-",
  "insulation25": "https://www.cibrel.com.br/tubo-esponjoso-elastomerico-interno-25mm-a-espessura-9mm",
  "insulation32": "https://www.cibrel.com.br/produto/tubo-esponjoso-elastomerico-1-14-32mm-x-9mm-3-metros.html"
};
const amounts = {
  large:[4375,5468.49], small:[2347,2770.75], install:1320.05,
  diffuser:502.93, louver:259.90, insulation25:59.90, insulation32:64.90,
};
const noteText = [
  'Provisão de redes precificada em 24/11/2026. O elétrico identifica 43 circuitos para 58 aparelhos. Orçados 15 circuitos adicionais sob hipótese de reaproveitamento integral dos existentes. Os traçados e proteções são referências de custo e serão revistos em projeto.',
  'Orçados 886,92 m de cobre isolado em quatro bitolas e 471,26 m de drenos de condensado, com conexões e isolamento nos trechos indicados. Memória anterior por ambiente e composição dos preços nesta revisão.',
  'Orçados 37 módulos de insuflamento filtrado para 25.846,17 m³/h de ar exterior, com dutos, terminais e venezianas no cenário. Conferir filtragem, pressão, equilíbrio, ruído, alimentação dos módulos e necessidade de recuperação de calor. A montagem dos módulos cobre ligação local. Alimentadores gerais e ramais dedicados da renovação de ar dependem do projeto.',
];
const refCodes = ['97327','97328','97330','106034','104315','104316','89408','104319','104324','103953','11501','9845','100308','88243',
  '91835','91837','93661','93663','93664','93665','93666','91943','91933','88264'];
const round2 = value => Math.round(Number(value) * 100 + 1e-8) / 100;
const sum = values => values.reduce((x,y)=>x+y,0);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:10});

async function read(sql,lock=false){
  const [row]=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.ok(row);
  return row;
}
async function references(sql){
  const items=await sql`select source, code, unit, price_not, description from public.budget_reference_items
    where company_id=${company} and base_id in (${sinapi},${orse}) and code in ${sql(refCodes)}`;
  const inputs=await sql`select source, code, price_not from public.budget_reference_inputs where company_id=${company}
    and ((base_id=${sinapi} and code in ('9867','9868','1020')) or (base_id=${orse} and code in ('4125','10269')))`;
  const analytic=await sql`select composition_code,item_code,coefficient from public.budget_reference_components
    where company_id=${company} and base_id=${sinapi} and ((composition_code='91933' and item_code='1020') or (composition_code='104315' and item_code='9867'))`;
  const candidates = new Map(items.map(x=>[`${x.source}:${x.code}`,x]));
  const costs = new Map(inputs.map(x=>[`${x.source}:${x.code}`, Number(x.price_not)]));
  assert.equal(candidates.size,refCodes.length);
  assert.equal(costs.size,5);
  assert.equal(analytic.length,2);
  return { candidates,costs,analytic };
}

function pricedLines(budget,refs,design){
  const { candidates,costs,analytic } = refs;
  const buy = (source,code)=>costs.get(`${source}:${code}`);
  const cat = (source,code)=>candidates.get(`${source}:${code}`);
  const rate = (code,source='SINAPI')=>Number(cat(source,code).price_not);
  const coeff = (service,input)=>Number(analytic.find(x=>x.composition_code===service&&x.item_code===input)?.coefficient);
  const quoted = (group,code,name,unit,quantity,price,note,date='2026-11',uf='')=>({
    id:`fabeja-r01-infra-ac-${code}`,etapaId:stage(group),tipo:'item',fonte:'EXTERNO',codigo:code,descricao:name+' (provisão)',
    unidade:unit,quantidade:round2(quantity),precoUnit:round2(price),precoRef:0,bdi:'',codigoNaoEncontrado:false,baseData:date,baseUf:uf,detailUrl:'',composicao:note,
  });
  const official = (group,code,quantity,note,source='SINAPI')=>{
    const record=cat(source,code);
    assert.ok(record);
    const r=quoted(group,code,record.description,record.unit.toUpperCase(),quantity,record.price_not,note,source==='SINAPI'?'2026-07':'2026-06',source==='SINAPI'?'PE':'');
    return {...r,fonte:source,precoRef:r.precoUnit,id:reusableCopper.get(code)??r.id};
  };
  const basis = 'Provisão baseada na memória de climatização por ambiente de 24/11/2026.';
  const add = [];
  const copper = [['97327','1/4'],['97328','3/8'],['97330','5/8'],['106034','3/4']];
  for(const [code,diameter] of copper){
    add.push(official('cobre',code,design.copperByDiameter[diameter],
      `${basis} Tubo isolado, bitola ${diameter}″. Foram adotados dois tubos por percurso, com a mesma extensão em cada linha. As composições incluem isolamento. Atualizar após medir rotas e validar bitolas.`));
  }
  const totalUnits=design.totals.units;
  const rooms=design.rooms.length;
  const dz=design.totals;
  const pvc25=round2(rate('104315')+coeff('104315','9867')*(buy('SINAPI','9868')-buy('SINAPI','9867')));
  add.push(
    quoted('dreno','FABEJA-AC-PVC25','Ramal de dreno em PVC soldável DN25, instalado','M',dz.drain,pvc25,
      `${basis} Um ramal por aparelho. Adaptação SINAPI 104315, PE 07/2026: troca do insumo 9867 DN20 por 9868 DN25, coeficiente 1,0549.`,'2026-07','PE'),
    official('dreno','104316',dz.collector,`${basis} Coletor/prumada DN32 estimados, um por ambiente.`),
    official('dreno','89408',totalUnits*2,'Provisão de dois joelhos DN25 por ramal. Referência de instalação em PVC soldável adaptada ao condensado.'),
    official('dreno','104319',rooms,'Provisão de um joelho DN32 por coletor de ambiente.'),
    official('dreno','104324',totalUnits-rooms,'Provisão de 23 tês DN32 para as derivações adicionais, 58 ramais menos 35 coletores.'),
    official('dreno','103953',totalUnits,'Provisão de uma redução 32 × 25 mm por ramal na junção ao coletor. Referência de instalação em PVC soldável.'),
    quoted('dreno','FABEJA-AC-ISO25','Isolamento elastomérico de ramal DN25 instalado','M',dz.drain,
      amounts.insulation25/2+0.10*(rate('100308')+rate('88243')), `Isolamento estimado em todos os ramais internos. Barra de 2 m a R$ 59,90 na Cibrel e 0,10 h/m de mecânico e auxiliar SINAPI PE 07/2026. ${sources.insulation25}`),
    quoted('dreno','FABEJA-AC-ISO32','Isolamento elastomérico do trecho interno do coletor DN32 instalado','M',rooms*2,
      amounts.insulation32/2+0.10*(rate('100308')+rate('88243')), `Trecho interno de 2 m × 35 ambientes. Barra de 2 m a R$ 64,90 na Cibrel e 0,10 h/m de mecânico e auxiliar SINAPI PE 07/2026. ${sources.insulation32}`),
  );
  for(const large of [false,true]){
    const grade = large?'large':'small';
    const quantity=sum(ventilation.filter(x=>x.large===large).map(x=>x.modules));
    const average=round2(sum(amounts[grade])/2);
    const desc=large?'Caixa de insuflamento filtrado classe de vazão 1.500 m³/h, instalada':'Caixa de insuflamento filtrado classe de vazão 480 m³/h, instalada';
    add.push(quoted('ar',large?'FABEJA-AC-AR1500':'FABEJA-AC-AR480',desc,'UN',quantity,average+amounts.install,
      `Caixa com filtragem em dois estágios (G4+M5 como referência de preço). Média das duas ofertas sem frete de R$ ${average.toFixed(2)} e R$ 1.320,05 de mão de obra de montagem por analogia GOINFRA ${large?'CPU4861':'CPU4878'}. Inclui ligação final local. Confirmar desempenho no ponto de operação, classe de filtro e alimentação a partir dos quadros. ${sources[grade].join(' ')} ${sources.installation}`));
  }
  const ductArea=round2(sum(ventilation.map(x=>x.ducts))*1.15);
  const largeTerminals=sum(ventilation.filter(x=>x.large).map(x=>x.terminals));
  const smallTerminals=sum(ventilation.filter(x=>!x.large).map(x=>x.terminals));
  const moduleCount=sum(ventilation.map(x=>x.modules));
  const terminalLabor=round2(rate('9845','ORSE')-buy('ORSE','10269'));
  add.push(
    official('ar','11501',ductArea,'Desenvolvimento geométrico do duto por módulo somado com 15% para curvas, transições e plenos. Revisar área de chapa, estanqueidade, apoios, isolamento e atenuação.','ORSE'),
    official('ar','9845',smallTerminals,'Um terminal de insuflamento com registro por módulo compacto dos ambientes de apoio. Cotejar alcance e perda de pressão.','ORSE'),
    quoted('ar','FABEJA-AC-DIFUSOR-T4','Difusor de quatro vias com registro instalado','UN',largeTerminals,amounts.diffuser+terminalLabor,
      `Dois terminais por módulo de 1.500 m³/h. Multivac ADLQ-AG T4 a R$ 502,93. Instalação por analogia ao saldo da ORSE 9845 após retirar o insumo 10269, R$ ${terminalLabor.toFixed(2)}. ${sources.diffuser}`),
    quoted('ar','FABEJA-AC-VENEZIANA','Veneziana externa 400 × 400 mm com tela instalada','UN',moduleCount*2,amounts.louver+0.5*(rate('100308')+rate('88243')),
      `Uma tomada e uma saída de alívio de referência por módulo. Frioshopping R$ 259,90 e 0,50 h de mecânico e auxiliar SINAPI PE 07/2026. Confirmar área livre, pressão e distâncias de captação/descarga. Exaustão específica dos laboratórios requer projeto. ${sources.louver}`),
  );
  const electricalRates=new Map([[2.5,'fabeja-r01-el-cabo-2-5'],[4,'fabeja-r01-el-cabo-4'],[6,'fabeja-r01-el-cabo-6']]);
  const oldCable=buy('SINAPI','1020');
  const epr10=round2(rate('91933')-coeff('91933','1020')*oldCable+buy('ORSE','4125'));
  const measuredWire=section=>round2(sum(outlets.filter(x=>x.section===section).map(x=>x.quantity*x.length))*3*1.05);
  for(const section of [2.5,4,6,10]){
    const existing=budget.itens.find(x=>x.id===electricalRates.get(section));
    const price=section===10?epr10:existing?.precoUnit;
    assert.ok(price>0);
    const note=section===10
      ? `Adaptação SINAPI 91933 PE 07/2026 menos 1,2434 × insumo PVC 1020 (R$ ${oldCable.toFixed(2)}) mais um metro do HEPR ORSE 4125 (R$ 12,55, ORSE 06/2026), sem repetir perda já computada na quantidade.`
      : `Mesmo custo instalado da composição EPR/XLPE ativa ${existing.codigo} no ERP, sem repetir os percursos da elétrica original.`;
    add.push(quoted('circuitos',`FABEJA-AC-EPR-${String(section).replace('.','-')}`,`Cabo EPR/HEPR 0,6/1 kV, 90 °C, ${section} mm² instalado`,'M',measuredWire(section),price,
      `${note} Provisão de 3 condutores (dois ativos e PE) por percurso acrescidos de 5%. Seção de orçamento condicionada ao projeto.`,'2026-07','PE'));
  }
  for(const [dn,code] of [[25,'91835'],[32,'91837']]){
    add.push(official('circuitos',code,sum(outlets.filter(x=>x.conduit===dn).map(x=>x.quantity*x.length)),
      'Percurso provisório apenas para os 15 pontos adicionais do ar-condicionado, premissa de eletroduto próprio. Conciliar reaproveitamento de eletrocalhas.'));
  }
  for(const [current,code] of [[16,'93661'],[25,'93663'],[32,'93664'],[40,'93665'],[50,'93666']]){
    add.push(official('circuitos',code,sum(outlets.filter(x=>x.breaker===current).map(x=>x.quantity)),
      'Proteção bipolar tomada como referência de custo para circuito adicional. Corrente nominal, polos e capacidade de interrupção dependem da alimentação, equipamento e estudo de proteção.'));
  }
  add.push(official('circuitos','91943',15,'Uma caixa de ligação por circuito novo, usada como referência de custo. Definir invólucro, grau de proteção e eventual seccionamento local.'));
  assert.deepEqual(add.filter(x => !(x.quantidade > 0 && x.precoUnit > 0)).map(x => [x.codigo,x.quantidade,x.precoUnit]), []);
  assert.equal(sum(outlets.map(x=>x.quantity)),15);
  assert.equal(sum(outlets.map(x=>x.quantity*x.length)),539);
  assert.equal(round2(sum(add.filter(x=>x.etapaId===stage('cobre')).map(x=>x.quantidade))),886.92);
  assert.equal(moduleCount,37);
  assert.equal(ductArea,295.21);
  return add;
}

function audit(budget,lines,baseline,mode){
  const calc=calculateBudget(budget);
  const planned=new Set(lines.map(x=>x.id));
  const active=calc.items.filter(x=>planned.has(x.id));
  assert.equal(active.length,lines.length);
  assert.ok(active.every(x=>x.quantidade>0&&x.custoUnitario>0));
  const groups=Object.fromEntries(Object.keys(stageNames).map(k=>[k,sum(active.filter(x=>x.etapaId===stage(k)).map(x=>x.totalCentavos))/100]));
  return {mode,baseline,total:calc.total,direct:calc.custoDireto,bdi:budget.bdi,impact:sum(active.map(x=>x.totalCentavos))/100,
    zeros:calc.items.filter(x=>x.quantidade===0).length,groups,
    lines:active.map(x=>({id:x.id,code:x.codigo,group:x.etapaId.replace(stageId+'-',''),name:x.descricao,unit:x.unidade,quantity:x.quantidade,price:x.custoUnitario,total:x.total}))};
}

async function run(sql){
  const row=await read(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const budget=data.orcamentos.find(x=>x.id===budgetId);
  assert.equal(budget?.obraId,'da3v6mk9nhy5');
  assert.equal(budget.status,'rascunho');
  assert.ok(!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const design=budget.memoriaCalculo?.[baseMemory]?.project;
  assert.equal(design?.circuits.length,43);
  assert.equal(design?.totals.units,58);
  assert.equal(design?.totals.air,25846.17);
  const lines=pricedLines(budget,await references(sql),design);
  const saved=budget.memoriaCalculo?.[memoryKey];
  const byId=new Map(budget.itens.map(x=>[x.id,x]));
  if(saved){
    for(const x of lines) assert.deepEqual(byId.get(x.id),x);
    assert.ok(anchors.every((id,i)=>byId.get(id)?.composicao===noteText[i]));
    return audit(budget,lines,saved.baseline,mode);
  }
  assert.notEqual(mode,'--verify');
  assert.ok(!budget.etapas.some(x=>newStages.some(y=>x.id===y.id)));
  assert.ok(budget.itens.filter(x=>x.etapaId===stageId&&x.tipo==='item'&&x.quantidade===0).length===5);
  const changedIds=[...reusableCopper.values(),...inactiveCopper.keys(),...anchors];
  assert.ok(changedIds.every(id=>byId.has(id)));
  const replacements=new Map(lines.filter(x=>byId.has(x.id)).map(x=>[x.id,x]));
  assert.equal(replacements.size,3);
  for(const id of inactiveCopper.keys()){
    replacements.set(id,{...byId.get(id),etapaId:stage('cobre'),composicao:inactiveCopper.get(id)});
  }
  for(const [i,id] of anchors.entries()){
    replacements.set(id,{...byId.get(id),composicao:noteText[i]});
  }
  const prior=calculateBudget(budget);
  const updated={
    ...budget,updatedAt:new Date().toISOString(),etapas:[...budget.etapas,...newStages],
    itens:[...budget.itens.map(x=>replacements.get(x.id)??x),...lines.filter(x=>!byId.has(x.id))],
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:{date:'2026-11-24',baseline:prior.total,originalRows:changedIds.map(id=>byId.get(id)),
      outlets,ventilation,designSources:sources,prices:amounts,lead:'Provisão, traçados e seleção pendentes',lines}},
  };
  assertBudgetHierarchy(updated);
  const final=audit(updated,lines,prior.total,mode);
  assert.equal(calculateBudget(updated).totalCentavos-prior.totalCentavos,Math.round(final.impact*100));
  assert.equal(prior.items.filter(x=>x.quantidade===0).length-final.zeros,3);
  if(mode==='--apply'){
    await writeFile(backupPath,JSON.stringify({company,key,before:budget,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(x=>x.id===budgetId?updated:x)};
    const savedRows=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(savedRows.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),payload);
  }
  return final;
}

try{
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db),null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}



