import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'medicaoPinturaForros20261123';
const source = 'CFP27.rvt, faces inferiores dos forros com material AB_PNT_Pintura Branca.';
const ceilingFaces = [
  [32310662,"Térreo",45.646063803],
  [32316349,"Térreo",933.131276849],
  [32319449,"1º pavimento",37.651404153],
  [32319696,"1º pavimento",937.164264467],
];
const target = { id: '8jrayv48og6g', code: '88488', price: 16.74 };
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);
assert.ok(process.env.POSTGRES_URL_NON_POOLING);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function getRow(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

function withMeasurement(item) {
  const rows = [
    ...ceilingFaces.map(([id, level, quantity]) => ({
      id: 'ceiling-' + id, local: `${level} · face inferior de forro Revit ${id}`,
      operation: 'add', values: { quantity },
    })),
  ];
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
  const note = 'Áreas líquidas das faces horizontais inferiores medidas por elemento. Excluídas quatro faces com material aplicado de taco de madeira (557,1714 m²). A pintura branca está no modelo como membrana. SINAPI 88488 mantida como referência de custo. O tipo do forro se chama gesso e a camada estrutural modelada é poliestireno. Confirmar substrato, sistema de pintura e eventual acabamento de fábrica antes de fechar o orçamento.';
  const memory = { version: 1, model: 'direct', unit: 'M2', signature: itemMemorySignature(item),
    active: true, source, note, origin: 'manual', rows };
  const measured = calculateItemMemory(memory, item.unidade);
  assert.ok(measured.valid && measured.total > 0);
  return { ...item, quantidade: measured.total, memorialMedicao: memory, composicao: `${source} ${note}` };
}

async function run(sql) {
  const row = await getRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(item => item.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  assert.equal(before.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.obraId, 'da3v6mk9nhy5');
  assert.equal(before.status, 'rascunho');
  assert.ok(!budgetIsImmutable(before));
  const applied = Boolean(before.memoriaCalculo?.[memoryKey]);
  if (mode === '--verify') assert.ok(applied, 'Medição ainda não gravada.');
  const items = new Map(before.itens.map(item => [item.id, item]));
  const item = items.get(target.id);
  assert.ok(item?.tipo === 'item' && item.fonte === 'SINAPI' && item.codigo === target.code &&
    item.precoUnit === target.price && item.unidade === 'M2');
  assert.equal(before.etapas.find(stage => stage.id === item.etapaId)?.nome, 'PINTURA INTERNA');
  const next = withMeasurement(item);
  if (applied) assert.deepEqual(item, next);
  else assert.ok(item.quantidade === 0 && !item.memorialMedicao?.active);
  const after = applied ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: before.itens.map(entry => entry.id === target.id ? next : entry),
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', source, original: item, excludedWoodArea: 557.1714,
    } },
  };
  const oldCalc = calculateBudget(before);
  const calc = calculateBudget(after);
  const changes = calc.items.filter(item => item.id === target.id);
  const subtotal = changes.reduce((sum, item) => sum + item.totalCentavos, 0);
  if (!applied) assert.equal(calc.totalCentavos - oldCalc.totalCentavos, subtotal);
  if (mode === '--apply' && !applied) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }
  return { mode, bdi: after.bdi, previousTotal: oldCalc.total, total: calc.total,
    ceilingPaintingTotal: subtotal / 100, zeros: calc.items.filter(item => item.quantidade === 0).length,
    changes: changes.map(item => ({ code: item.codigo, area: item.quantidade, total: item.total })) };
}

try {
  const result = mode === '--apply' ? await db.begin(run) : await run(db);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}





