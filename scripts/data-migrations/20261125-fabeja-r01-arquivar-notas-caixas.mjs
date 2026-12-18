import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const [mode] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply'].includes(mode));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'arquivoNotasCaixasEletricas20261125';
const definitions = [
  ['k2kd5em2og6g', '91940', 'FABEJA-EL-CAIXA-PVC-4X2', 507],
  ['ohxfeqqoog6g', '91943', '', null],
  ['v1zmdggeog6g', '91936', '91936', 436],
  ['wblhop41og6g', '91854', '399', 1977.27],
  ['x3hcj33oog6g', '91845', 'FABEJA-EL-ELETRODUTO-REFORCADO-25', 68.01],
  ['no2zkcrsog6g', '91856', '4278', 626.84],
  ['9lpqogtrog6g', '91850', 'FABEJA-EL-ELETRODUTO-PRETO-50', 29.58],
];

async function read(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function revise(sql) {
  const record = await read(sql, mode === '--apply');
  const data = decodeAppData(record.value);
  const budget = data.orcamentos.find(i => i.id === budgetId);
  assert.ok(budget?.obraId === 'da3v6mk9nhy5' && budget.status === 'rascunho' && !budgetIsImmutable(budget));
  if (budget.memoriaCalculo[memoryKey]) return budget;
  const prior = calculateBudget(budget);
  assert.equal(prior.total, budget.memoriaCalculo.conferenciaItensDocumentados20261125.publico.total);
  const stage = budget.etapas.find(i => i.nome === 'INSTALAÇÃO DE CAIXAS ELÉTRICAS');
  assert.ok(stage);
  const originals = [];
  const notes = definitions.map(([id, code, linkedCode, qty], index) => {
    const line = budget.itens.find(item => item.id === id);
    assert.ok(line?.tipo === 'titulo' && line?.codigo === code && line?.etapaId === stage.id && line.quantidade === 0);
    assert.ok(line.composicao);
    originals.push(line);
    const active = linkedCode ? prior.items.find(item => item.etapaId === stage.id && item.codigo === linkedCode) : null;
    if (linkedCode) {
      assert.equal(active?.quantidade, qty);
      assert.ok(active?.totalCentavos > 0);
    }
    return {
      previousPosition: `11.1.${index + 1}`, code, description: line.descricao, note: line.composicao,
      activeCode: active?.codigo ?? '', activeId: active?.id ?? '', quantity: active?.quantidade ?? null,
      unit: active?.unidade ?? '', status: active ? 'Ver rubrica ativa' : 'Sem rubrica adicional na EL-11',
    };
  });
  const removed = new Set(originals.map(i => i.id));
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens: budget.itens.filter(i => !removed.has(i.id)),
    memoriaCalculo: { ...budget.memoriaCalculo, [memoryKey]: {
      publico: { date: '2026-11-25', stage: '11.1 · Instalação de caixas elétricas', count: notes.length,
        total: prior.total, serviceCount: prior.qtdItens, source: 'Elétrico CFP2027.pdf · prancha EL-11/11, página 10.', notes },
      originais: originals,
    } },
  };
  assertBudgetHierarchy(revised);
  assert.equal(budget.itens.length - revised.itens.length, 7);
  const calc = calculateBudget(revised);
  assert.deepEqual(calc, prior);
  assert.deepEqual(revised.itens.filter(i => i.tipo !== 'titulo'), budget.itens.filter(i => i.tipo !== 'titulo'));
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-notas-caixas-antes-${randomUUID()}.json`), JSON.stringify({ before: budget, rowTimestamp: record.updated_at }), { flag: 'wx' });
    const next = { ...data, orcamentos: data.orcamentos.map(i => i.id === budgetId ? revised : i) };
    const changes = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(changes.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return revised;
}

try {
  const budget = mode === '--apply' ? await db.begin(revise) : await revise(db);
  if (mode === '--apply') {
    const actual = decodeAppData((await read(db)).value).orcamentos.find(i => i.id === budgetId);
    assert.deepEqual(actual, budget);
  }
  const { count, total, serviceCount } = budget.memoriaCalculo[memoryKey].publico;
  console.log(JSON.stringify({ count, total, serviceCount }));
} finally {
  await db.end();
}
