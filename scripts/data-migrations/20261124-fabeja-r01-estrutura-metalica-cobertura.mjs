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
const budgetId = 'dieurms4og6f';
const stage = 'stpzrxxcv4be';
const roofId = 'rdz77eg5sgpa';
const trussId = 'fabeja-r01-cobertura-trelicas-pratt';
const profileId = 'fabeja-r01-cobertura-perfil-avulso';
const journalKey = 'estruturaMetalicaCobertura20261124';
const metalSource = 'Template - Estrutura Metálica 2023.rte, modelo da FABEJA vinculado ao FABEJA.ifc. Elementos nativos do Revit.';
const orse = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const round6 = value => Number(value.toFixed(6));
const sum = values => values.reduce((total, value) => total + value, 0);
const [mode, backup] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
assert.ok(mode === '--dry-run' || backup);

const db = postgres(process.env.POSTGRES_URL_NON_POOLING, {ssl:'require', max:1, connect_timeout:12});

async function read(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function evidence(filename) {
  return JSON.parse((await readFile(join(process.env.TEMP, filename), 'utf8')).replace(/^\uFEFF/, ''));
}

function measure(item, source, note, rows) {
  const memorialMedicao = {
    version:1, model:'direct', unit:item.unidade, signature:itemMemorySignature(item),
    active:true, origin:'manual', source, note, rows,
  };
  const check = calculateItemMemory(memorialMedicao, item.unidade);
  assert.ok(check.valid && Math.abs(check.total - item.quantidade) < 0.000001, check.errors.join(' '));
  return {...item, memorialMedicao};
}

const row = (id, local, quantity) => ({id, local, operation:'add', values:{quantity}});

function item(id, ref, description, quantity, note, date, uf, detailUrl) {
  const rate = Number(ref.price_not);
  assert.ok(rate > 0);
  return {id, etapaId:stage, tipo:'item', fonte:ref.source, codigo:ref.code, descricao:description,
    unidade:ref.unit.toUpperCase(), quantidade:quantity, precoUnit:rate, precoRef:rate,
    bdi:'', baseData:date, baseUf:uf, detailUrl, codigoNaoEncontrado:false, composicao:metalSource+' '+note};
}

async function build(sql, budget) {
  const [massExport, memberships, geometry, refs] = await Promise.all([
    evidence('fabeja-cob-met-massa.json'),
    evidence('fabeja-cob-met-truss-members.json'),
    evidence('fabeja-cob-met-template.json'),
    sql`select source, code, unit, price_not, description from public.budget_reference_items
      where company_id=${company} and ((base_id=${orse} and source='ORSE' and code='12407')
      or (base_id=${sinapi} and source='SINAPI' and code in ('104314','94216')))`,
  ]);
  assert.equal(refs.length, 3);
  const byCode = new Map(refs.map(ref => [ref.code, ref]));
  const roof = budget.itens.find(line => line.id === roofId);
  assert.ok(roof?.etapaId === stage && roof.codigo === '94216' && roof.quantidade === 1509.0958350250787);
  assert.equal(roof.precoUnit, Number(byCode.get('94216').price_not));
  assert.ok(!roof.memorialMedicao);
  assert.deepEqual(budget.itens.filter(line => line.etapaId === stage && line.quantidade > 0).map(line => line.id), [roofId]);
  assert.ok(!budget.itens.some(line => line.quantidade > 0 && (['12384','12407','12408','104314','92580'].includes(line.codigo)
    || /treliça metálica|estrutura metálica de cobertura|terça metálica/i.test(line.descricao || ''))));

  const beams = new Map(massExport.beams.map(([id, mass, , use]) => [id, {id, mass, use}]));
  const parents = new Map(geometry.elements.OST_StructuralTruss.map(truss => [truss.id, truss]));
  assert.equal(beams.size, 621);
  assert.equal(parents.size, 64);
  assert.equal(memberships.length, parents.size);
  assert.equal(new Set(memberships.map(([id]) => id)).size, 64);
  assert.equal(new Set(memberships.flatMap(([, members]) => members)).size, 620);
  assert.equal(memberships.flatMap(([, members]) => members).length, 620);
  const trusses = memberships.map(([id, members]) => {
    assert.ok(parents.has(id));
    assert.ok(members.every(member => beams.get(member)?.mass > 0));
    const parts = members.map(member => beams.get(member));
    const chords = parts.filter(part => part.use === 'TrussChord');
    const webs = parts.filter(part => part.use === 'TrussWeb');
    assert.equal(chords.length, 2);
    assert.equal(chords.length + webs.length, parts.length);
    return {id, span:parents.get(id).curve[2], chords, webs, mass:sum(parts.map(part => part.mass))};
  });
  const members = new Set(memberships.flatMap(([, ids]) => ids));
  const loose = [...beams.values()].filter(beam => !members.has(beam.id));
  assert.equal(loose.length, 1);
  assert.equal(loose[0].id, 856977);
  assert.equal(loose[0].use, 'Other');
  const chordMass = round6(sum(trusses.flatMap(truss => truss.chords).map(part => part.mass)));
  const webMass = round6(sum(trusses.flatMap(truss => truss.webs).map(part => part.mass)));
  const trussMass = round6(sum(trusses.map(truss => truss.mass)));
  assert.equal(trussMass, 8632.748204);
  assert.equal(round6(loose[0].mass), 28.083729);
  for (const category of ['OST_BeamSystem', 'OST_StructConnections', 'OST_StructuralColumns', 'OST_Gutter']) {
    assert.equal(geometry.elements[category].length, 0);
  }

  const orseUrl = 'https://orse.cehop.se.gov.br/composicao.asp?font_sg_fonte=ORSE&peri_nr_ano=2026&peri_nr_mes=6&peri_nr_ordem=1&serv_nr_codigo=12407';
  const sinapiUrl = 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
  const trussNote = 'Peso exato dos perfis filhos de 64 treliças Pratt. 128 banzos U127 × 50 × 5 mm, 6.972,857200 kg, e 492 diagonais e montantes em dupla L38 × 38 × 4,8 mm, 1.659,891004 kg. Total 8.632,748204 kg sem duplicação dos elementos-pai. ORSE SE 06/2026, código 12407, R$ 21,36/kg, adotado provisoriamente por analogia para fabricação, soldagem e pintura epóxi. A composição usa outra seção e vãos de 6 a 10 m. Substituir por composição específica ou cotação local para os perfis e vãos reais. Confirmar o içamento e a montagem em obra, as ligações, os chumbadores e o contraventamento em projeto executivo.';
  const profileNote = 'Perfil U127 × 50 × 5 mm, ID Revit 856977, 3,40 m, peso exato de 28,083729 kg. Elemento avulso sem vínculo com as treliças e função a confirmar. SINAPI 104314 PE 07/2026 por analogia para preço unitário de perfil leve, com montagem e transporte vertical, sem pintura. A composição de referência usa outra seção. Este lançamento mede somente o perfil identificado.';
  const roofNote = 'Conferência de 24/11/2026. Mantida uma única linha de telhamento sanduíche. Área registrada de 1.509,095835 m² é a superfície dos sete telhados metálicos do nível COBERTA em CFP27.rvt. Conciliar com a projeção horizontal por água pelo critério SINAPI antes da entrega do orçamento. A referência 94216 inclui telha termoacústica de 30 mm, fixadores, mão de obra e içamento da telha. Confirmar especificação do painel e medir terças, calhas, rufos, cumeeiras e arremates em separado, onde o projeto os indicar.';
  const entries = [
    measure(item(trussId, byCode.get('12407'), 'Treliças metálicas Pratt da cobertura — perfis, fabricação e pintura de referência', trussMass, trussNote, '2026-06', 'SE', orseUrl),
      metalSource, trussNote, trusses.map(truss => row('revit-'+truss.id, 'Treliça '+truss.id+' · '+(truss.chords.length+truss.webs.length)+' perfis', truss.mass))),
    measure(item(profileId, byCode.get('104314'), 'Perfil U127 × 50 × 5 mm avulso da estrutura da cobertura', round6(loose[0].mass), profileNote, '2026-07', 'PE', sinapiUrl),
      metalSource, profileNote, [row('revit-'+loose[0].id, 'Perfil U 856977 · 3,40 m', loose[0].mass)]),
    measure({...roof, composicao:roof.composicao+' '+roofNote}, 'CFP27.rvt, nível COBERTA, soma das superfícies dos sete telhados metálicos registrada no orçamento R01.',
      roofNote, [row('cfp27-coberta', 'Sete telhados metálicos · superfície inclinada registrada', roof.quantidade)]),
  ];
  return {entries, trusses, loose, chordMass, webMass, trussMass, roofRate:Number(byCode.get('94216').price_not), density:massExport.density};
}

function result(budget, journal) {
  const computed = calculateBudget(budget);
  const {before, trusses, loose, chordMass, webMass, trussMass, density} = journal;
  const lines = computed.items.filter(line => [roofId, trussId, profileId].includes(line.id)).map(line => ({
    id:line.id, code:line.codigo, quantity:line.quantidade, unit:line.unidade, rate:line.custoUnitario,
    direct:line.custoDiretoCentavos/100, total:line.totalCentavos/100,
  }));
  const addedCentavos = computed.items.filter(line => [trussId, profileId].includes(line.id))
    .reduce((total, line) => total + line.totalCentavos, 0);
  assert.equal(computed.totalCentavos - Math.round(before*100), addedCentavos);
  return {mode, before, total:computed.total, added:addedCentavos/100, bdi:budget.bdi,
    zeros:computed.items.filter(line => line.quantidade === 0).length, lines, chordMass, webMass, trussMass, density,
    trusses:trusses.map(truss => ({id:truss.id, span:truss.span, members:truss.chords.length+truss.webs.length, mass:truss.mass})), loose};
}

async function run(sql) {
  const current = await read(sql, mode === '--apply');
  const data = decodeAppData(current.value);
  const budget = data.orcamentos.find(candidate => candidate.id === budgetId);
  assert.ok(budget?.obraId === 'da3v6mk9nhy5' && budget.status === 'rascunho' && !budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const previous = budget.memoriaCalculo?.[journalKey];
  if (previous) {
    for (const entry of previous.entries) assert.deepEqual(budget.itens.find(line => line.id === entry.id), entry);
    if (mode === '--verify') {
      const old = JSON.parse(await readFile(backup, 'utf8')).before;
      const touched = new Set([trussId, profileId, roofId]);
      assert.deepEqual(budget.itens.filter(line => !touched.has(line.id)), old.itens.filter(line => !touched.has(line.id)));
      assert.deepEqual(budget.etapas, old.etapas);
      assert.equal(budget.bdi, old.bdi);
      const roof = budget.itens.find(line => line.id === roofId);
      const oldRoof = old.itens.find(line => line.id === roofId);
      assert.equal(roof.quantidade, oldRoof.quantidade);
      assert.equal(roof.precoUnit, oldRoof.precoUnit);
    }
    return result(budget, previous);
  }
  assert.notEqual(mode, '--verify');
  const before = calculateBudget(budget);
  const journal = {...await build(sql, budget), before:before.total, date:'2026-11-24'};
  const [truss, profile, roof] = journal.entries;
  const revised = {...budget, updatedAt:new Date().toISOString(),
    itens:[...budget.itens.map(line => line.id === roofId ? roof : line), truss, profile],
    memoriaCalculo:{...budget.memoriaCalculo, [journalKey]:journal}};
  assertBudgetHierarchy(revised);
  const summary = result(revised, journal);
  assert.equal(summary.zeros, before.items.filter(line => line.quantidade === 0).length);
  if (mode === '--apply') {
    await writeFile(backup, JSON.stringify({company, key, before:budget, rowTimestamp:current.updated_at}), {flag:'wx', mode:0o600});
    const next = {...data, orcamentos:data.orcamentos.map(candidate => candidate.id === budgetId ? revised : candidate)};
    const written = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(written.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return summary;
}

try {
  console.log(JSON.stringify(mode === '--apply' ? await db.begin(run) : await run(db)));
} catch (error) {
  console.error(error.stack.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}
