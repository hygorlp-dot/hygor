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
const memoryKey = 'exclusaoEntradasEletricas20261125';
const scopeTitleId = 'fabeja-r01-renova-eletrica-reforcos';
const definition = new Map([
  ['fabeja-r01-el-caixa-moldada-180', ['Definitiva', 'Disjuntor geral em caixa moldada de 180 A']],
  ['fabeja-r01-el-poste-7', ['Definitiva', 'Poste de medição de 7 m']],
  ['fabeja-r01-el-caixa-medidor', ['Definitiva', 'Caixa para medidor polifásico']],
  ['fabeja-r01-el-caixa-concreto', ['Definitiva', 'Caixas de passagem dedicadas à entrada']],
  ['fabeja-r01-el-haste', ['Definitiva', 'Haste e conector do aterramento da entrada']],
  ['pre-fabeja-17', ['Provisória', 'Fornecimento do poste de 9 m da entrada do canteiro']],
  ['pre-fabeja-18', ['Provisória', 'Entrada aérea trifásica do canteiro, SINAPI 101505']],
]);
const oldTitles = new Set(['qgq1kx7rog6g', '5apuu4bdog6g', '51d44q9tog6g', '8cqa91dqog6g']);
const removed = id => definition.has(id) || oldTitles.has(id);
const exclusion = 'As entradas de energia definitivas e a ligação provisória de energia do canteiro ficam fora desta contratação. A exclusão abrange os padrões de entrada, ramais de ligação e de entrada, postes, medição, caixas, proteção e aterramento exclusivos das entradas, além dos serviços de ligação à rede da distribuidora.';
const included = 'O orçamento inclui as instalações elétricas internas a jusante da interface de alimentação, com seus quadros, circuitos e aterramentos próprios, além da distribuição interna e do consumo de energia do canteiro.';
const interfaceText = 'Cabe à contratante providenciar, em instrumento próprio, as entradas e coordenar com a concessionária a quantidade, a tensão, os pontos de entrega e a interface com as instalações internas. A disponibilidade do suprimento provisório deve ser coordenada antes da mobilização e a energização definitiva antes dos ensaios que dependem dela.';
const limits = 'A EL-11 apresenta cabos agrupados por bitola. Os quantitativos agrupados foram mantidos para conferência com o unifilar no fechamento da interface. A separação de eventuais trechos exclusivos da entrada requer identificação do trecho e memória de medição.';
const note = [exclusion, included, interfaceText, limits].join('\n\n');

async function read(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function revise(sql) {
  const record = await read(sql, mode === '--apply');
  const data = decodeAppData(record.value);
  const before = data.orcamentos.find(i => i.id === budgetId);
  assert.ok(before?.obraId === 'da3v6mk9nhy5' && before.status === 'rascunho' && !budgetIsImmutable(before));
  if (before.memoriaCalculo[memoryKey]) return before;

  const prior = calculateBudget(before);
  assert.equal(prior.total, before.memoriaCalculo.reservatoriosPrecosOficiais20261125.total);
  const previousTitle = before.itens.find(i => i.id === scopeTitleId && i.tipo === 'titulo');
  assert.ok(previousTitle);
  const archived = before.itens.filter(i => removed(i.id));
  assert.equal(archived.length, definition.size + oldTitles.size);
  assert.ok(archived.filter(i => oldTitles.has(i.id)).every(i => i.tipo === 'titulo'));
  const archivedCpu = before.composicoesProprias.find(i => i.codigo === 'FABEJA-EL-CAIXA-MOLDADA-180');
  assert.ok(archivedCpu);
  const oldVentilation = before.memoriaCalculo.alimentacaoRenovacaoAr20261124;
  assert.ok(oldVentilation?.general);
  const revised = {
    ...before,
    updatedAt: new Date().toISOString(),
    itens: before.itens.filter(i => !removed(i.id)).map(i => i.id === scopeTitleId
      ? { ...i, descricao: 'Entradas elétricas excluídas da contratação', composicao: note } : i),
    composicoesProprias: before.composicoesProprias.filter(i => i !== archivedCpu),
    memoriaCalculo: { ...before.memoriaCalculo, alimentacaoRenovacaoAr20261124: { ...oldVentilation, general: note } },
  };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  const provisions = Array.from(definition, ([id, [group, description]]) => {
    const i = prior.items.find(item => item.id === id);
    assert.ok(i?.totalCentavos > 0, id);
    return { id, group, description, code: i.codigo, quantity: i.quantidade, unit: i.unidade,
      direct: i.custoDireto, total: i.total, cents: i.totalCentavos };
  });
  assert.deepEqual(calc.items, prior.items.filter(i => !definition.has(i.id)));
  assert.equal(prior.qtdItens - calc.qtdItens, provisions.length);
  assert.equal(prior.totalCentavos - calc.totalCentavos, provisions.reduce((n, i) => n + i.cents, 0));
  assert.ok(calc.items.every(i => i.quantidade > 0 && i.custoUnitario > 0));
  revised.memoriaCalculo[memoryKey] = {
    publico: { date: '2026-11-25', before: prior.total, total: calc.total, beforeCount: prior.qtdItens,
      count: calc.qtdItens, reduction: (prior.totalCentavos - calc.totalCentavos) / 100,
      provisions, exclusion, included, interfaceText, limits },
    decisao: 'Revisão de escopo autorizada na solicitação de 25/11/2026.',
    arquivo: { itens: archived, tituloAnterior: previousTitle, composicaoPropria: archivedCpu, notaAnteriorRenovacao: oldVentilation.general },
  };

  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-entradas-antes-${randomUUID()}.json`), JSON.stringify({ before, rowTimestamp: record.updated_at }), { flag: 'wx' });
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
    const live = decodeAppData((await read(db)).value).orcamentos.find(i => i.id === budgetId);
    assert.deepEqual(live, budget);
  }
  console.log(JSON.stringify(budget.memoriaCalculo[memoryKey].publico, null, 2));
} finally {
  await db.end();
}
