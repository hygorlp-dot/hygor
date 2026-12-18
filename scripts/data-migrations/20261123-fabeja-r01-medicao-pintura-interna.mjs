import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'medicaoPinturaInterna20261123';
const source = 'CFP27.rvt, área líquida de paredes interiores de acabamento e faces com pintura aplicada no modelo.';
const wallFinish = [
  [32083025,"Térreo",3.9728],
  [32083128,"Térreo",2.831],
  [32083192,"Térreo",2.831],
  [32083253,"Térreo",2.831],
  [32084194,"Térreo",3.9728],
  [32084195,"Térreo",2.90546608],
  [32084196,"Térreo",2.90546608],
  [32084197,"Térreo",2.90546608],
  [32103517,"1º pavimento",3.9728],
  [32103518,"1º pavimento",2.831],
  [32103519,"1º pavimento",2.831],
  [32103520,"1º pavimento",2.831],
  [32103528,"1º pavimento",3.9728],
  [32103529,"1º pavimento",2.90546608],
  [32103530,"1º pavimento",2.90546608],
  [32103531,"1º pavimento",2.90546608],
  [32259861,"Térreo",1.14],
  [32259991,"Térreo",2.1736],
  [32260347,"Térreo",2.907],
  [32260400,"Térreo",2.907],
  [32264362,"Térreo",1.14],
  [32264363,"Térreo",2.7494],
  [32264364,"Térreo",1.5902],
  [32264365,"Térreo",2.907],
];
const paintedFaces = [
  [32103456,"Interior",31229923,".pintura branca_growarq",2.76,42,[32332631]],
  [32103460,"Interior",31297663,".massa corrida e pintura_growarq",83.4375,34,[32332619,32332621,32332627]],
  [32236531,"Interior",32138080,"inverno cinzento - sw",11.919937239,36,[32285052]],
  [32236531,"Exterior",32138080,"inverno cinzento - sw",11.919937239,36,[32285049]],
];
const targets = [
  { id: 'vqsqho0xog6g', base: 'SINAPI', code: '88489', price: 14.13, faces: paintedFaces,
    criterion: 'Inclui paredes de acabamento com camada de massa e pintura e faces pintadas voltadas para ambientes internos. A tinta e as demãos seguem a referência de custo cadastrada.' },
  { id: 'jpk6hk8mog6g', base: 'ORSE', code: '2278', price: 11.88, faces: paintedFaces.filter(face => face[3].includes('massa corrida')),
    criterion: 'Inclui somente superfícies com massa corrida identificada no tipo ou no acabamento aplicado.' },
];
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

function withMeasurement(item, target) {
  const rows = [
    ...wallFinish.map(([id, level, quantity]) => ({
      id: 'wall-' + id, local: `${level} · parede interna de acabamento Revit ${id}`,
      operation: 'add', values: { quantity },
    })),
    ...target.faces.map(([id, side, materialId, material, quantity, samples, roomIds]) => ({
      id: `face-${id}-${side}`, local: `Parede ${id}, lado ${side} do elemento, material ${material} (${materialId}), ambientes ${roomIds.join(', ')}. ${samples} pontos de conferência internos.`,
      operation: 'add', values: { quantity },
    })),
  ];
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
  const note = `${target.criterion} Medição parcial por elemento e face. Sem multiplicação por demão ou extrapolação para faces mistas, forros ou fachadas.`;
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
  const edits = new Map();
  for (const target of targets) {
    const item = items.get(target.id);
    assert.ok(item?.tipo === 'item' && item.fonte === target.base && item.codigo === target.code && item.precoUnit === target.price && item.unidade === 'M2');
    assert.equal(before.etapas.find(stage => stage.id === item.etapaId)?.nome, 'PINTURA INTERNA');
    const next = withMeasurement(item, target);
    if (applied) assert.deepEqual(item, next);
    else assert.ok(item.quantidade === 0 && !item.memorialMedicao?.active);
    edits.set(item.id, next);
  }
  const after = applied ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: before.itens.map(item => edits.get(item.id) || item),
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', source, originais: targets.map(target => items.get(target.id)),
    } },
  };
  const oldCalc = calculateBudget(before);
  const calc = calculateBudget(after);
  const changes = calc.items.filter(item => edits.has(item.id));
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
    partialPaintingTotal: subtotal / 100, zeros: calc.items.filter(item => item.quantidade === 0).length,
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

