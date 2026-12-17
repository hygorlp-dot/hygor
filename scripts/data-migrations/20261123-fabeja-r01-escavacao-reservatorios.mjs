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
const memoryKey = 'auditoriaEscavacaoReservatorios20261123';
const excavationId = '550oy988og6g';
const tankStage = 'fh8fl0drog6f';
const drainGroups = [
  { id: 'i24eoakqog6g', level: 'Térreo', z: 0, elements: [25380026,25384494,25387922,25399992,25407166,25407667,25408037,25408816,25409347,25456625] },
  { id: 'hfdf89z3og6g', level: '1º pavimento', z: 3.5, elements: [25413101,25413145,25424724] },
];
const tankIds = [25435830, 25453238];
const source = 'Hidrossanitário.rvt anterior e prancha H01/09. Dois reservatórios inferiores, elementos 25435830 e 25453238. Medição da projeção dos sólidos: 4,00 × 4,00 m, de −2,50 m até o nível de referência 0,00 m.';
const excavationNote = 'Volume de referência de 40,00 m³ por reservatório, 80,00 m³ no total. Premissa: a cota de partida é 0,00 m, pois não há superfície de terreno confirmada na posição. Provisão pela ORSE 2504 (06/2026) como analogia de escavação mecanizada e faixa de profundidade de 1,50 a 3,00 m, em solo de 1ª categoria. A sondagem, a cota do terreno, as folgas de trabalho, o taludamento ou escoramento, o rebaixamento, o transporte e o reaterro exigem definição. Somente os prismas dos dois reservatórios. A escavação existente SINAPI 96521 refere-se às sapatas e tem memória própria.';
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

function correctedItems(originals, unitPrice) {
  const [excavation, ...drains] = originals;
  assert.equal(excavation.id, excavationId);
  assert.equal(excavation.codigo, '2504');
  assert.equal(excavation.quantidade, 0);
  assert.equal(excavation.etapaId, 'cls25os5og6f');
  assert.equal(excavation.precoUnit, unitPrice);
  const service = {
    ...excavation, etapaId: tankStage, fonte: 'EXTERNO', codigo: 'FABEJA-HID-ESC-RES-INF',
    descricao: 'Escavação dos dois reservatórios inferiores — provisão pelo volume geométrico',
    precoUnit: unitPrice, precoRef: 0, baseData: '', baseUf: '', detailUrl: '',
    composicao: source + ' ' + excavationNote,
  };
  const memory = {
    version: 1, model: 'direct', unit: 'M3', signature: itemMemorySignature(service),
    active: true, source, note: excavationNote, origin: 'manual',
    rows: tankIds.map(id => ({
      id: 'reservatorio-' + id, local: 'H01/09 · elemento Revit ' + id + ' · 4,00 × 4,00 × 2,50 m',
      operation: 'add', values: { quantity: 4 * 4 * 2.5 },
    })),
  };
  const measured = calculateItemMemory(memory, service.unidade);
  assert.ok(measured.valid && measured.total === 80);
  const drainNotes = drains.map((item, i) => {
    const group = drainGroups[i];
    assert.equal(item.id, group.id);
    assert.equal(item.codigo, '98558');
    assert.equal(item.quantidade, 0);
    assert.ok(!item.memorialMedicao?.active);
    const z = group.z.toFixed(2).replace('.', ',');
    const note = 'Hidrossanitário.rvt anterior / H09/09: ' + group.elements.length + ' caixas sifonadas 100 × 150 × 50 mm, ' +
      group.level + ', cota aproximada ' + z + ' m. IDs Revit: ' + group.elements.join(', ') +
      '. A contagem localiza pontos candidatos. A SINAPI 98558 é tratamento de impermeabilização com véu, distinto do fornecimento e instalação das caixas já orçadas. Aguardar o mapa de áreas impermeabilizadas e o detalhe da interface ralo/piso para definir quais pontos recebem o tratamento e qual composição aplicar.';
    return { ...item, composicao: [item.composicao, note].filter(Boolean).join(' ') };
  });
  return [{ ...service, quantidade: measured.total, memorialMedicao: memory }, ...drainNotes];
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
  const row = await readRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(item => item.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  assert.equal(before.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.obraId, 'da3v6mk9nhy5');
  assert.equal(before.status, 'rascunho');
  assert.ok(!budgetIsImmutable(before));
  const items = new Map(before.itens.map(item => [item.id, item]));
  assert.equal(items.get('3xzy9xzyog6g')?.quantidade, 566.82);
  assert.equal(items.get('3xzy9xzyog6g')?.codigo, '96521');
  assert.equal(before.etapas.find(stage => stage.id === tankStage)?.nome, 'RESERVATÓRIO INFERIOR');
  const references = await sql`select price_not, unit from public.budget_reference_items
    where company_id = ${company} and base_id = 'a94158b3-9dd5-4f33-bb9a-a6636c929254' and source = 'ORSE' and code = '2504'`;
  assert.equal(references.length, 1);
  assert.equal(references[0].unit.toUpperCase(), 'M3');
  const unitPrice = Number(references[0].price_not);
  assert.ok(unitPrice > 0);
  assert.equal(items.get('fabeja-r01-concreto-reservatorios-inferiores')?.quantidade, 19.38792);
  const existing = before.memoriaCalculo?.[memoryKey];
  if (mode === '--verify') assert.ok(existing);
  const originals = existing?.originals ?? [excavationId, ...drainGroups.map(group => group.id)].map(id => items.get(id));
  const nextItems = correctedItems(originals, unitPrice);
  const changes = new Map(nextItems.map(item => [item.id, item]));
  if (existing) {
    for (const next of nextItems) assert.deepEqual(items.get(next.id), next);
  } else {
    assert.equal(before.itens.filter(item => item.codigo === 'FABEJA-HID-ESC-RES-INF').length, 0);
  }
  const after = existing ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: before.itens.map(item => changes.get(item.id) ?? item),
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', source, tankIds, drainGroups, unitPrice, originals,
      impact: 'Somente previsão no rascunho de orçamento. Sem reconhecimento financeiro no DRE realizado.',
    } },
  };
  assertBudgetHierarchy(after);
  const previous = calculateBudget(before);
  const calc = calculateBudget(after);
  const audit = auditBudget(after, calc);
  const material = calc.items.find(item => item.id === excavationId);
  if (!existing) {
    assert.equal(previous.items.filter(item => item.quantidade === 0).length - audit.zeros, 1);
    assert.equal(calc.totalCentavos - previous.totalCentavos, material.totalCentavos);
  }
  if (mode === '--apply' && !existing) {
    await writeFile(filePath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data set value = ${sql.json(encodeAppData(payload))},
      updated_at = greatest(clock_timestamp(), updated_at + interval '1 millisecond')
      where company_id = ${company} and key = ${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value), payload);
  }
  return { audit, excavationTotal: material.total, delta: (calc.totalCentavos - previous.totalCentavos) / 100 };
}

try {
  const { audit, excavationTotal, delta } = mode === '--apply' ? await db.begin(run) : await run(db);
  if (mode === '--verify' && filePath) await writeFile(filePath, JSON.stringify(audit));
  const { zeroIds, ...summary } = audit;
  console.log(JSON.stringify({ mode, excavationTotal, delta, ...summary }, null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}
