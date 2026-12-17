import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBdi, classifyBdi, BDI_COMPONENTES_EDIF } from '../../src/domains/orcamentos/bdi.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const previousParams = { ac: 4, seguro: 0.8, risco: 1.27, garantia: 0, df: 1.23, lucro: 7.4, pis: 0.65, cofins: 3, iss: 5, cprb: 0 };
const params = { ...previousParams, ac: 3.5, df: 1, lucro: 7 };
const bdi = Number(calculateBdi(params).bdi.toFixed(2));
const classification = classifyBdi(bdi, 'edificios');
assert.equal(classification.st, 'dentro');
for (const [component, { q1, q3 }] of Object.entries(BDI_COMPONENTES_EDIF)) {
  assert.ok(params[component] >= q1 && params[component] <= q3);
}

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

async function run(sql) {
  const row = await getRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(budget => budget.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  assert.equal(before.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.obraId, 'da3v6mk9nhy5');
  assert.equal(before.versionNumber, 1);
  assert.equal(before.status, 'rascunho');
  assert.equal(before.bdiTipo, 'edificios');
  assert.equal(before.desonerado, false);
  assert.ok(!budgetIsImmutable(before));
  assert.ok(before.itens.every(item => item.tipo === 'titulo' || item.bdi == null || item.bdi === ''),
    'O orçamento passou a ter BDI individual. Conferir antes de alterar a taxa global.');

  let after = before;
  if (before.bdi === bdi) {
    assert.deepEqual(before.bdiParams, params);
    assert.equal(before.memoriaCalculo?.ajusteBdiTcu20261123?.bdi, bdi);
  } else {
    assert.notEqual(mode, '--verify', 'BDI ainda não gravado.');
    assert.equal(before.bdi, 26.24);
    assert.deepEqual(before.bdiParams, previousParams);
    after = {
      ...before, bdi, bdiParams: params, updatedAt: new Date().toISOString(),
      memoriaCalculo: {
        ...before.memoriaCalculo,
        ajusteBdiTcu20261123: {
          data: '2026-11-23', bdiAnterior: before.bdi, parametrosAnteriores: before.bdiParams,
          bdi, parametros: params, criterio: 'Acórdão 2622/2013-TCU-Plenário, itens 9.1 e 9.2.1, construção de edifícios.',
          faixa: [classification.faixa.q1, classification.faixa.q3],
          observacao: 'Alíquotas cadastradas preservadas. Administração central, despesas financeiras e lucro estimados dentro das respectivas faixas de referência. Revalidar os parâmetros à luz das condições contratuais e tributárias.',
        },
      },
    };
  }

  const oldCalc = calculateBudget(before);
  const calc = calculateBudget(after);
  assert.equal(oldCalc.custoDiretoCentavos, calc.custoDiretoCentavos);
  assert.ok(calc.items.every(item => item.bdiEfetivo === bdi));
  if (mode === '--apply' && before !== after) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(budget => budget.id === budgetId ? after : budget) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }

  const stage = name => calc.etapas.find(item => item.nome === name).total;
  return {
    mode, bdi, status: after.status, beforeTotal: oldCalc.total, total: calc.total,
    saving: (oldCalc.totalCentavos - calc.totalCentavos) / 100,
    direct: calc.custoDireto, admin: stage('ADMINISTRAÇÃO LOCAL'),
    fire: stage('COMBATE A INCÊNDIO'), electric: stage('SISTEMA ELÉTRICO'),
    items: calc.qtdItens, zeroQuantities: calc.items.filter(item => item.quantidade === 0).length,
  };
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
