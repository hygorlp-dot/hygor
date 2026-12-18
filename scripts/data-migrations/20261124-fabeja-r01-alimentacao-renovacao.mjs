import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const electricalStage = {id:'fabeja-r01-clima-alimentacao-renovacao',nome:'ALIMENTAÇÃO ELÉTRICA DA RENOVAÇÃO DE AR',parentId:'fabeja-r01-climatizacao-ar'};
const memoryKey = 'alimentacaoRenovacaoAr20261124';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const plan = {
  "circuits": [
    {
      "id": "RA-01",
      "board": "T1",
      "rooms": [
        "Sala 02",
        "Sala 03"
      ],
      "x": [
        1212,
        980
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 27,
      "dv": 0.7757,
      "phase": "C"
    },
    {
      "id": "RA-02",
      "board": "T1",
      "rooms": [
        "Sala 05",
        "Sala 07"
      ],
      "x": [
        748,
        517
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 47,
      "dv": 1.3503,
      "phase": "A"
    },
    {
      "id": "RA-03",
      "board": "T1",
      "rooms": [
        "Sala 09"
      ],
      "x": [
        287
      ],
      "count": 1,
      "watts": 309,
      "va": 386.25,
      "i": 1.7557,
      "length": 52,
      "dv": 0.747,
      "phase": "C"
    },
    {
      "id": "RA-04",
      "board": "T2",
      "rooms": [
        "Sala 01",
        "Sala 04"
      ],
      "x": [
        1212,
        748
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 36,
      "dv": 1.0343,
      "phase": "B"
    },
    {
      "id": "RA-05",
      "board": "T2",
      "rooms": [
        "Sala 06",
        "Sala 08"
      ],
      "x": [
        517,
        287
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 56,
      "dv": 1.6088,
      "phase": "B"
    },
    {
      "id": "RA-06",
      "board": "B",
      "rooms": [
        "Sala 17",
        "Sala 18"
      ],
      "x": [
        319,
        319
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 24,
      "dv": 0.6895,
      "phase": "C"
    },
    {
      "id": "RA-07",
      "board": "B",
      "rooms": [
        "Sala 15",
        "Sala 16"
      ],
      "x": [
        550,
        550
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 14,
      "dv": 0.4022,
      "phase": "C"
    },
    {
      "id": "RA-08",
      "board": "B",
      "rooms": [
        "Sala 13",
        "Sala 14"
      ],
      "x": [
        780,
        780
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 23,
      "dv": 0.6608,
      "phase": "B"
    },
    {
      "id": "RA-09",
      "board": "P",
      "rooms": [
        "Sala 10",
        "Sala 11"
      ],
      "x": [
        1240,
        1240
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 17,
      "dv": 0.4884,
      "phase": "B"
    },
    {
      "id": "RA-10",
      "board": "P",
      "rooms": [
        "Sala 12"
      ],
      "x": [
        1010
      ],
      "count": 1,
      "watts": 309,
      "va": 386.25,
      "i": 1.7557,
      "length": 22,
      "dv": 0.316,
      "phase": "A"
    },
    {
      "id": "RA-11",
      "board": "P",
      "rooms": [
        "Laboratórios (46,90 e 49,00 m²)"
      ],
      "x": [
        1440,
        1600
      ],
      "count": 2,
      "watts": 618,
      "va": 772.5,
      "i": 3.5114,
      "length": 25,
      "dv": 0.7182,
      "phase": "C"
    },
    {
      "id": "RA-12",
      "board": "P",
      "rooms": [
        "Auditório superior"
      ],
      "x": [
        1840
      ],
      "count": 1,
      "watts": 309,
      "va": 386.25,
      "i": 1.7557,
      "length": 31,
      "dv": 0.4453,
      "phase": "B"
    },
    {
      "id": "RA-13",
      "board": "ADM",
      "rooms": [
        "Atendimento",
        "Espera",
        "Caixa",
        "Escritório"
      ],
      "x": [
        1350,
        1350,
        1415,
        1430
      ],
      "count": 4,
      "watts": 356,
      "va": 445,
      "i": 2.0227,
      "length": 29,
      "dv": 0.4799,
      "phase": "B"
    },
    {
      "id": "RA-14",
      "board": "ADM",
      "rooms": [
        "Financeiro",
        "Diploma",
        "Coordenação"
      ],
      "x": [
        1470,
        1495,
        1570
      ],
      "count": 3,
      "watts": 267,
      "va": 333.75,
      "i": 1.517,
      "length": 31,
      "dv": 0.3848,
      "phase": "B"
    },
    {
      "id": "RA-15",
      "board": "ADM",
      "rooms": [
        "Refeitório",
        "Administração 1",
        "Administração 2",
        "Presidência / Reunião"
      ],
      "x": [
        1670,
        1760,
        1820,
        1800
      ],
      "count": 4,
      "watts": 356,
      "va": 445,
      "i": 2.0227,
      "length": 46,
      "dv": 0.7613,
      "phase": "B"
    },
    {
      "id": "RA-16",
      "board": "ADM",
      "rooms": [
        "Antessala",
        "Projeção"
      ],
      "x": [
        1725,
        1725
      ],
      "count": 2,
      "watts": 178,
      "va": 222.5,
      "i": 1.0114,
      "length": 32,
      "dv": 0.2648,
      "phase": "A"
    },
    {
      "id": "RA-17",
      "board": "AUD",
      "rooms": [
        "Auditório principal"
      ],
      "x": [
        1850,
        2000,
        2180
      ],
      "count": 3,
      "watts": 927,
      "va": 1158.75,
      "i": 5.267,
      "length": 41,
      "dv": 1.7669,
      "phase": "B"
    }
  ],
  "boards": {
    "T1": {
      "name": "QDC Salas Térreo 01",
      "x": 1285,
      "va": 54220,
      "rating": 125,
      "section": 35,
      "active": [
        17248,
        18104,
        17088
      ],
      "postCurrent": [
        84.57,
        85.08,
        85.58
      ],
      "addVa": 1931.25,
      "circuits": 3
    },
    "T2": {
      "name": "QDC Salas Térreo 02",
      "x": 1268,
      "va": 44328,
      "rating": 100,
      "section": 35,
      "active": [
        15928,
        12736,
        14504
      ],
      "postCurrent": [
        74.35,
        66.47,
        67.7
      ],
      "addVa": 1545,
      "circuits": 2
    },
    "B": {
      "name": "QDC Pav. 1 B",
      "x": 555,
      "va": 63840,
      "rating": 150,
      "section": 70,
      "active": [
        22128,
        20464,
        19472
      ],
      "postCurrent": [
        103.46,
        99.19,
        98.06
      ],
      "addVa": 2317.5,
      "circuits": 3
    },
    "P": {
      "name": "QDC 1º Pavimento",
      "x": 1332,
      "va": 57340,
      "rating": 125,
      "section": 35,
      "active": [
        18732,
        18220,
        18548
      ],
      "postCurrent": [
        89.72,
        90.83,
        90.62
      ],
      "addVa": 2317.5,
      "circuits": 4
    },
    "ADM": {
      "name": "QDC Adm. e Pátio",
      "x": 1293,
      "va": 50780,
      "rating": 125,
      "section": 35,
      "active": [
        16080,
        15200,
        16860
      ],
      "postCurrent": [
        78.11,
        78.44,
        80.84
      ],
      "addVa": 1446.25,
      "circuits": 4
    },
    "AUD": {
      "name": "QDC Auditório",
      "x": 1673,
      "va": 32475,
      "rating": 80,
      "section": 35,
      "active": [
        13000,
        9445,
        9650
      ],
      "postCurrent": [
        59.79,
        48.71,
        44.38
      ],
      "addVa": 1158.75,
      "circuits": 1
    }
  },
  "quantities": {
    "length": 553,
    "wire": 1741.95,
    "point": 37,
    "circuits": 17,
    "tee": 20,
    "pull": 9,
    "watts": 8573,
    "va": 10716.25,
    "maxDv": 1.7668543388429752
  }
};
const source = 'https://mail.sicflux.com.br/produto/fh-com-filtro-g4-m5/';
const standard = 'https://www.neoenergia.com/documents/d/sp/dis-nor-030-rev07?download=true';
const note = 'Cenário de orçamento por ambiente para as 37 caixas já previstas. 13 × 89 W (FH150) e 24 × 309 W (FH315), 8.573 W; FP 0,80 para custo, 10,716 kVA e 16,3 A equivalentes a 380 V trifásicos. Previsão de 17 ramais F+N+PE em 220 V, a partir de seis quadros da EL01/EL04, com 553 m de eletroduto e 1.741,95 m de cabos EPR 2,5 mm². As metragens são provisórias. A ligação final do equipamento já compõe a montagem das caixas.';
const general = 'EL11 apresenta 302,983 kVA como soma dos alimentadores e 210,368 kVA como segundo valor do quadro geral, sem identificação inequívoca da natureza na extração. O disjuntor geral da EL11 está 0 A / 0 kA. Os 180 A provisionados no ERP equivalem a 118,47 kVA a 380 V. Caso 210,368 kVA seja a demanda, equivalerá a 319,6 A antes da renovação e 335,9 A com soma integral da ventilação. Revalidar demanda, padrão/atendimento da distribuidora, alimentador geral, capacidade de interrupção, barramentos, espaços e coordenação. Ramais orçados. Reforço, novo quadro e padrão de entrada pendentes de dimensionamento.';
const [mode,backupPath]=process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
if (mode==='--apply') assert.ok(backupPath);
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:10});
const sums=(rows,fn)=>rows.reduce((a,x)=>a+fn(x),0);

async function read(sql,lock){
  const [row]=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.ok(row);
  return row;
}
function baseLine(id,fonte,codigo,descricao,unidade,quantidade,precoUnit,composicao){
  return {id:'fabeja-r01-renova-eletrica-'+id,etapaId:electricalStage.id,tipo:'item',fonte,codigo,descricao,unidade,quantidade,precoUnit,
    precoRef:fonte==='SINAPI'?precoUnit:0,baseData:'2026-07',baseUf:'PE',detailUrl:'',bdi:'',codigoNaoEncontrado:false,composicao};
}
function title(id,descricao,composicao){
  return {...baseLine(id,'','',descricao,'',0,0,composicao),tipo:'titulo'};
}
async function buildLines(sql,budget){
  const q=plan.quantities;
  assert.equal(plan.circuits.length,17);
  assert.equal(sums(plan.circuits,x=>x.count),37);
  assert.equal(sums(plan.circuits.filter(x=>x.board==='ADM'),x=>x.count),13);
  assert.equal(sums(plan.circuits,x=>x.watts),8573);
  assert.equal(sums(plan.circuits,x=>x.length),553);
  assert.ok(plan.circuits.every(x=>x.i<10&&x.dv<2));
  assert.equal(sums(plan.circuits,x=>x.va),10716.25);
  const scope=[
    ['95727',q.length,'Eletroduto rígido DN25, percurso dos 17 ramais em área acessível ou forro. Percurso por projeção de eixos na EL01/EL04, aproximação de 23 px/m na renderização a 0,60, mais 3 m para aproximação de cada quadro e 5 m por caixa até ponto de entrega.'],
    ['104396',q.circuits,'Um condulete terminal por ramal. A ligação do condulete ao equipamento está na composição de montagem anterior.'],
    ['104404',q.tee,'20 derivações, uma para cada caixa intermediária. Total de 37 caixas atendidas por 17 ramais, com um terminal por ramal.'],
    ['104402',q.pull,'Provisão de uma caixa de passagem reta nos nove ramais com percurso acima de 30 m. Validar pontos de inspeção conforme curvaturas e detalhes de montagem.'],
    ['93660',q.circuits,'Uma proteção por ramal. A referência de preço é DIN bipolar 10 A. Confirmar proteção da fase, seccionamento do neutro conforme esquema, corrente de partida, seletividade e capacidade de interrupção antes de especificar.'],
  ];
  const records=await sql`select source,code,unit,description,price_not from public.budget_reference_items where company_id=${company}
    and base_id=${sinapi} and source='SINAPI' and code in ${sql(scope.map(x=>x[0]))}`;
  assert.equal(records.length,scope.length);
  const refs=new Map(records.map(x=>[x.code,x]));
  const existing=budget.itens.find(item=>item.id==='fabeja-r01-el-cabo-2-5');
  assert.ok(existing?.quantidade>0&&existing?.precoUnit>0);
  const info = 'Provisão para alimentação da renovação. ';
  return [
    baseLine('cabo','EXTERNO','FABEJA-RA-EPR-2-5','Cabo de cobre EPR/XLPE 0,6/1 kV, 90 °C, 2,5 mm² para renovação, instalado (provisão)','M',q.wire,existing.precoUnit,
      '553 m × 3 condutores (fase, neutro e proteção) × 1,05 de folga. Custo de enfiação reutilizado do item FABEJA-EL-CABO-2-5 da elétrica. Origem do custo na memória dessa composição, e competência de referência do orçamento PE 07/2026.'),
    ...scope.map(([code,qty,text])=>{
      const r=refs.get(code);
      assert.ok(r&&Number(r.price_not)>0);
      return baseLine(code,'SINAPI',code,r.description+' (provisão)',r.unit,qty,Number(r.price_not),info+text);
    }),
    title('nota','Renovação de ar — carga e critérios de provisão',note+' '+source),
    title('reforcos','Renovação de ar — revisão do quadro geral e do padrão de entrada',general+' '+standard),
  ];
}

function summary(budget,lines,baseline,mode){
  const after=calculateBudget(budget);
  const ids=new Set(lines.filter(x=>x.tipo==='item').map(x=>x.id));
  const active=after.items.filter(x=>ids.has(x.id));
  assert.equal(active.length,6);
  return {mode,baseline,total:after.total,bdi:budget.bdi,impact:sums(active,x=>x.totalCentavos)/100,direct:sums(active,x=>x.custoDiretoCentavos)/100,
    zeros:after.items.filter(x=>x.quantidade===0).length,lines:active.map(x=>({code:x.codigo,name:x.descricao,unit:x.unidade,quantity:x.quantidade,price:x.custoUnitario,total:x.total}))};
}

async function run(sql){
  const row=await read(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const budget=data.orcamentos.find(x=>x.id===budgetId);
  assert.equal(budget?.obraId,'da3v6mk9nhy5');
  assert.equal(budget.status,'rascunho');
  assert.ok(!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const modules=budget.itens.filter(item=>['FABEJA-AC-AR480','FABEJA-AC-AR1500'].includes(item.codigo));
  assert.equal(modules.find(x=>x.codigo==='FABEJA-AC-AR480')?.quantidade,13);
  assert.equal(modules.find(x=>x.codigo==='FABEJA-AC-AR1500')?.quantidade,24);
  assert.ok(budget.etapas.some(x=>x.id===electricalStage.parentId));
  const lines=await buildLines(sql,budget);
  const saved=budget.memoriaCalculo?.[memoryKey];
  if(saved){
    assert.deepEqual(saved.plan,plan);
    for(const item of lines) assert.deepEqual(budget.itens.find(x=>x.id===item.id),item);
    return summary(budget,lines,saved.baseline,mode);
  }
  assert.notEqual(mode,'--verify');
  assert.ok(!budget.etapas.some(x=>x.id===electricalStage.id));
  assert.ok(!budget.itens.some(x=>x.id.startsWith('fabeja-r01-renova-eletrica-')));
  const before=calculateBudget(budget);
  const amended={
    ...budget,updatedAt:new Date().toISOString(),etapas:[...budget.etapas,electricalStage],itens:[...budget.itens,...lines],
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:{date:'2026-11-24',baseline:before.total,plan,source,standard,note,general,lines}},
  };
  assertBudgetHierarchy(amended);
  const out=summary(amended,lines,before.total,mode);
  assert.equal(calculateBudget(amended).totalCentavos-before.totalCentavos,Math.round(out.impact*100));
  assert.equal(out.zeros,before.items.filter(x=>x.quantidade===0).length);
  if(mode==='--apply'){
    await writeFile(backupPath,JSON.stringify({company,key,before:budget,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(x=>x.id===budgetId?amended:x)};
    const result=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(result.length,1);
    assert.deepEqual(decodeAppData((await read(sql,false)).value),payload);
  }
  return out;
}
try{
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db),null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}

