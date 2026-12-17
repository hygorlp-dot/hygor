import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'auditoriaCaixasHidrossanitarias20261123';
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);
assert.ok(process.env.POSTGRES_URL_NON_POOLING);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function getRow(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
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
  assertBudgetHierarchy(before);
  const items = new Map(before.itens.map(item => [item.id, item]));
  const oldInspection = items.get('m9lge0liog6g');
  const inspection = items.get('ref-fabeja-FABEJA-CI');
  const storm = items.get('ref-fabeja-FABEJA-CP');
  assert.ok(oldInspection?.codigo === '97902' && oldInspection.etapaId === 'jxodj0jsog6f' && oldInspection.quantidade === 0 && !oldInspection.memorialMedicao?.active);
  assert.ok(inspection?.codigo === '97902' && inspection.etapaId === 'v3oms9vzog6f' && inspection.quantidade === 10);
  assert.ok(storm?.codigo === '103005' && storm.etapaId === inspection.etapaId && storm.quantidade === 9);
  const saved = Boolean(before.memoriaCalculo?.[memoryKey]);
  if (mode === '--verify') assert.ok(saved, 'Conciliação ainda não gravada.');
  assert.equal(oldInspection.tipo, saved ? 'titulo' : 'item');
  const {memorialMedicao, ...original} = oldInspection;
  const note = {
    ...original, tipo: 'titulo', descricao: 'Caixa de inspeção de esgoto — 10 un já orçadas no hidrossanitário',
    composicao: 'H09/09, quadro Caixas e Complementos: 10 caixas de inspeção de alvenaria. SINAPI 97902 ativa em Sanitário/Drenagem. A referência zerada em Limpeza e Paisagismo foi baixada por duplicidade.',
  };
  const stormNote = 'Auditoria 23/11/2026: nove caixas de passagem pluvial da H09/09, contadas uma vez. H01/09, detalhe Planta Baixa - Caixa de Passagem Pluvial, indica largura interna mínima de 0,60 m, fundo de concreto e grelha de ferro fundido. SINAPI 103005 orçada tem largura de 0,15 m e é provisória. Verificar cotas de fundo, profundidade e grelha por caixa para selecionar a composição definitiva.';
  const correctedStorm = saved ? storm : { ...storm, composicao: [storm.composicao, stormNote].filter(Boolean).join(' ') };
  if (saved) {
    assert.deepEqual(oldInspection, note);
    assert.ok(storm.composicao.endsWith(stormNote));
  }
  const edits = new Map([[note.id, note], [correctedStorm.id, correctedStorm]]);
  const after = saved ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: before.itens.map(item => edits.get(item.id) || item),
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', source: 'Hidrossanitário CFP.pdf, H01/09 e H09/09', originais: [oldInspection, storm],
    } },
  };
  assertBudgetHierarchy(after);
  const latest = calculateBudget(after);
  assert.equal(latest.totalCentavos, calculateBudget(before).totalCentavos);
  if (mode === '--apply' && !saved) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }
  return { mode, bdi: after.bdi, total: latest.total,
    inspection: inspection.quantidade, storm: storm.quantidade, zeros: latest.items.filter(item => item.quantidade === 0).length };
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

