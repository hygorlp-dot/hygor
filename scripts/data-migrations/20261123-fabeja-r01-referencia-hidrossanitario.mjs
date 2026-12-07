import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const itemId = 'fabeja-r01-bombas-recalque-inferior';
const memoryKey = 'referenciaHidrossanitarioOriginal20261123';
const source = 'Hidrossanitário.rvt';
const elements = [25449142, 25449151, 25453348, 25453349];
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--apply','--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);
assert.ok(process.env.POSTGRES_URL_NON_POOLING);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function read(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function run(sql) {
  const row = await read(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(item => item.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  assert.equal(before.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.obraId, 'da3v6mk9nhy5');
  assert.equal(before.status, 'rascunho');
  assert.ok(!budgetIsImmutable(before));
  const pump = before.itens.find(item => item.id === itemId);
  assert.ok(pump?.codigo === 'FABEJA-HID-BC92S-075' && pump.quantidade === elements.length && pump.precoUnit === 1943.67);
  assert.ok(pump.composicao.includes(elements.join(', ')) && pump.composicao.includes('87100112-00'));
  const memo = { data: '2026-11-23', source, complementarySource: 'Hidrossanitário CFP.pdf, H04/09',
    model: 'Schneider BC-92 S 1A, 87100112-00', elements };
  const oldName = 'Hidrossanitário com calha e treliça.rvt';
  const saved = before.memoriaCalculo?.[memoryKey];
  let after = before;
  if (saved) {
    assert.deepEqual(saved, memo);
    assert.ok(pump.composicao.includes(source) && !pump.composicao.includes(oldName));
  } else {
    assert.equal(mode, '--apply');
    assert.ok(pump.composicao.includes(oldName));
    after = { ...before, updatedAt: new Date().toISOString(),
      itens: before.itens.map(item => item.id === itemId ? { ...item, composicao: item.composicao.replace(oldName, source) } : item),
      memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: memo },
    };
  }
  const calc = calculateBudget(after);
  assert.equal(calc.totalCentavos, calculateBudget(before).totalCentavos);
  if (!saved) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), payload);
  }
  return { mode, source, quantity: pump.quantidade, sumpTotal: calc.items.find(item => item.id === itemId).total, budgetTotal: calc.total };
}

try {
  const result = mode === '--apply' ? await db.begin(run) : await run(db);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally { await db.end(); }

