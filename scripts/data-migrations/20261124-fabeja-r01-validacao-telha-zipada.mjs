import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const target = 'dieurms4og6f';
const roofId = 'rdz77eg5sgpa';
const priorKey = 'projecaoCumeeirasIcamento20261124';
const journalKey = 'validacaoCoberturaZipada20261124';
const manual = 'https://downloads.kingspan-isoeste.com.br/Manuais/Kingspan-Isoeste-Zipada-Manual-de-Instala%C3%A7%C3%A3o-PT-BR.pdf';
const trapezoidal = 'https://kingspan-isoeste.com.br/solucoes-kingspan/isotelha-trapezoidal/';
const maua = 'https://dom.maua.sp.gov.br/public/docs/416222fdfa9ed2cf3758d6ff210679a1.pdf';
const senac = 'https://licitacao.sp.senac.br/wp-content/uploads/2024/01/CT-14216-PROPOSTA-COMERCIAL-DOFER-ENGENHARIA-E-CONSTRUCOES-LTDA_compressed.pdf';
const [mode, backup] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
assert.ok(mode==='--dry-run' || backup);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const sum = values => values.reduce((a,b) => a+b,0);
const rounded = (value,digits=6) => Number(value.toFixed(digits));

async function input(name) {
  return JSON.parse((await readFile(join(process.env.TEMP,name),'utf8')).replace(/^\uFEFF/,''));
}

async function read(sql,lock=false) {
  const rows = await sql`select value,updated_at from public.company_app_data where company_id=${company}
    and key=${key} ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}

function lowEdge(roof) {
  const edges = roof.faces[0].loops[0];
  const lowest = Math.min(...edges.flatMap(e=>e.pts.map(p=>p[2])));
  const hits = edges.filter(e=>e.pts.every(p=>Math.abs(p[2]-lowest)<0.00001));
  assert.equal(hits.length,1);
  return hits[0].pts;
}

function valley(roofs, ids) {
  const [a,b] = ids.map(id=>roofs.find(r=>r.id===id));
  const [edgeA,edgeB] = [a,b].map(lowEdge);
  const [x1,x2] = [edgeA[0][0],edgeB[0][0]];
  assert.ok(edgeA.every(p=>p[0]===x1) && edgeB.every(p=>p[0]===x2));
  assert.ok(a.faces[0].normal[0]*(x2-x1)>0 && b.faces[0].normal[0]*(x1-x2)>0);
  const intervals = [edgeA,edgeB].map(edge=>edge.map(p=>p[1]).sort((x,y)=>x-y));
  const length = Math.min(intervals[0][1],intervals[1][1])-Math.max(intervals[0][0],intervals[1][0]);
  return {ids,length:rounded(length),gap:rounded(Math.abs(x2-x1)),lowerEdges:[edgeA,edgeB],
    entireSurfacesDrainHere:intervals[0].every((v,i)=>Math.abs(v-intervals[1][i])<0.00001)};
}

async function prepare(budget) {
  const prior = budget.memoriaCalculo[priorKey];
  const initial = budget.itens.find(i=>i.id===roofId);
  assert.deepEqual(initial,prior.entries.find(e=>e.id===roofId));
  assert.equal(initial.quantidade,1508.13);
  const [geometry,contacts] = await Promise.all([
    input('fabeja-topfaces-20261124.json'),input('fabeja-zip-interfaces.json'),
  ]);
  assert.match(geometry.doc,/[\\/]FABEJA[\\/]CFP27\.rvt$/i);
  const roofs = geometry.roofs.filter(r=>prior.planes.some(p=>p.id===r.id));
  const waters = roofs.map(r=>{
    const f = r.faces[0];
    const length = Math.hypot(f.normal[0],f.normal[1]);
    const along = f.loops[0].flatMap(e=>e.pts.map(p=>(p[0]*f.normal[0]+p[1]*f.normal[1])/length));
    const run = Math.max(...along)-Math.min(...along);
    return {id:r.id,projection:rounded(f.projected),planRun:rounded(run),slopeRun:rounded(run/Math.abs(f.normal[2])),
      slopePercent:rounded(100*length/Math.abs(f.normal[2]))};
  });
  assert.equal(waters.length,7);
  assert.equal(Math.max(...waters.map(w=>w.slopeRun)),8.305315);
  assert.ok(waters.every(w=>w.slopePercent===3.579453));
  const drainage = [valley(roofs,[32355306,32355471]),valley(roofs,[32356298,32362859])];
  assert.deepEqual(drainage.map(d=>[d.length,d.gap]),[[50.6,0.2],[19,0.55]]);
  assert.ok(drainage[0].entireSurfacesDrainHere&&!drainage[1].entireSurfacesDrainHere);
  drainage[0].contributingPlanArea = rounded(sum(waters.filter(w=>drainage[0].ids.includes(w.id)).map(w=>w.projection)));
  assert.equal(drainage[0].contributingPlanArea,766.315);
  assert.equal(contacts.length,25);
  assert.equal(new Set(contacts.map(c=>c.roof+'-'+c.edge)).size,25);
  assert.ok(contacts.every(c=>c.length>0&&c.walls.length>0&&waters.some(w=>w.id===c.roof)));
  const contactLength = rounded(sum(contacts.map(c=>c.length)));
  assert.equal(contactLength,232.175569);
  const drainageNote = 'Calhas: dois encontros baixos medidos no CFP27. Principal 50,60 m, abertura geométrica 0,20 m e área contribuinte dos dois panos de 766,315 m². Segundo encontro baixo 19,00 m com abertura de 0,55 m, sobreposto a parte da água 32356298. A H07/09 mostra descidas AP. Faltam seção hidráulica, material, cotas, bocais e extravasamento. A abertura do modelo não é o desenvolvimento da chapa. Não precificados.';
  const flashingNote = 'Rufos e arremates: 232,175569 m de interface geométrica, em 25 arestas, obtidos por interseção das arestas superiores dos telhados com as faces verticais das paredes. União das interseções por aresta para evitar duplicidade. Faltam tipologia, desenvolvimento, fixação, sobreposições e compatibilização com a zipada. Metragem de interface, não de fornecimento. Não precificada.';
  const purlinNote = 'Terças: nenhuma trama identificada no CFP27, no modelo metálico, na revisão estrutural R02 ou nas pranchas pluviais. O U avulso 856977 permanece sem classificação como terça. A malha e a seção dependem da verificação de cargas e sucção do vento e do sistema de clipes do painel.';
  const productNote = 'Validação para a geometria de 3,579453% e águas de até 8,305315 m medidos na face. Sistema compatível quanto à inclinação: cobertura termoacústica metálica zipada dupla de baixa inclinação, mínimo documentado de 2,50%, com chapa superior contínua, chapa inferior perfilada, isolamento dimensionado e fixação por clipes conforme fabricante. Exemplo técnico Kingspan Isoeste ou equivalente. A trapezoidal de referência exige 6% na ficha usada como comparação. Definir núcleo e espessura a partir do desempenho e compatibilizar ação de vento, apoios, drenagem e arremates.';
  const priceNote = 'Preço provisório anterior do SINAPI 94216, R$ 221,15/m², mantido apenas como reserva no rascunho. A composição é de telhamento trapezoidal de 30 mm. Não é o preço da solução zipada dupla. Não foi encontrada composição equivalente nas bases vinculadas nem referência local comparável de fornecimento e instalação. Substituir o preço por composição específica para o sistema zipado de baixa inclinação antes da entrega.';
  const visible = {...initial,descricao:'PROVISÓRIO — Telhamento termoacústico, previsão de custo a substituir pela cobertura zipada dupla',
    composicao:[initial.composicao,productNote,priceNote,drainageNote,flashingNote,purlinNote,manual].join(' ')};
  const entry = {...visible,memorialMedicao:{...initial.memorialMedicao,signature:itemMemorySignature(visible),
    note:[initial.memorialMedicao.note,productNote,priceNote,drainageNote,flashingNote,purlinNote].join(' ')}};
  const check = calculateItemMemory(entry.memorialMedicao,entry.unidade);
  assert.ok(check.valid);
  assert.equal(check.total,entry.quantidade);
  return {entry,date:'2026-11-24',waters,drainage,contacts,contactLength,manual,trapezoidal,
    comparisons:[{url:maua,rate:159.69,scope:'CPU 28, outra praça. Bases, insumos e escopo completo da instalação não reconciliados.'},
      {url:senac,rate:541.25,scope:'Santos SP, 06/02/2024, CPU 3.1.1 sem BDI. A parcela de serviço inclui retirada e instalação.'}],
    findings:{telhamento:productNote,preco:priceNote,calhas:drainageNote,rufos:flashingNote,tercas:purlinNote}};
}

function result(budget,journal) {
  const calculated = calculateBudget(budget);
  const roof = calculated.items.find(i=>i.id===roofId);
  assert.equal(calculated.totalCentavos,journal.baseline);
  return {mode,total:calculated.total,bdi:budget.bdi,zeros:calculated.items.filter(i=>i.quantidade===0).length,
    roof:{quantity:roof.quantidade,rate:roof.custoUnitario,total:roof.totalCentavos/100,description:roof.descricao},
    findings:journal.findings,waters:journal.waters,drainage:journal.drainage,contacts:journal.contacts,contactLength:journal.contactLength};
}

async function run(sql) {
  const state = await read(sql, mode==='--apply');
  const data = decodeAppData(state.value);
  const budget = data.orcamentos.find(b=>b.id===target);
  assert.ok(budget?.obraId==='da3v6mk9nhy5'&&budget.status==='rascunho'&&!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const saved = budget.memoriaCalculo[journalKey];
  if (saved) {
    assert.deepEqual(budget.itens.find(i=>i.id===roofId),saved.entry);
    if (mode==='--verify') {
      const old = JSON.parse(await readFile(backup,'utf8')).before;
      const prior = old.itens.find(i=>i.id===roofId);
      for (const field of ['quantidade','precoUnit','codigo','fonte','bdi']) assert.equal(saved.entry[field],prior[field]);
      assert.deepEqual(budget.itens.filter(i=>i.id!==roofId),old.itens.filter(i=>i.id!==roofId));
      assert.deepEqual(budget.etapas,old.etapas);
      assert.equal(budget.bdi,old.bdi);
    }
    return result(budget,saved);
  }
  assert.notEqual(mode,'--verify');
  const journal = {...await prepare(budget),baseline:calculateBudget(budget).totalCentavos};
  const revised = {...budget,updatedAt:new Date().toISOString(),
    itens:budget.itens.map(i=>i.id===roofId?journal.entry:i),
    memoriaCalculo:{...budget.memoriaCalculo,[journalKey]:journal}};
  assertBudgetHierarchy(revised);
  const out = result(revised,journal);
  if (mode==='--apply') {
    await writeFile(backup,JSON.stringify({before:budget,rowTimestamp:state.updated_at}),{flag:'wx',mode:0o600});
    const next = {...data,orcamentos:data.orcamentos.map(b=>b.id===target?revised:b)};
    const rows = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(rows.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),next);
  }
  return out;
}

try {
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db)));
} catch (error) {
  console.error(error.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
} finally {
  await db.end();
}
