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
const memoryKey = 'conciliacaoProjetoExecucao20261125';
const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
const roofStatus = 'Preservado o dimensionamento existente informado. O CFP27 registra sete águas, 1.508,13 m², inclinação de 3,58% e dois encontros de 50,60 m e 19,00 m. A H07/09 indica as descidas DN 100. Falta identificar a peça executiva que documenta as seções, os apoios e as saídas para anexação ao processo. As simulações anteriores ficam como memória auxiliar.';
const pumpSource = 'Elétrico CFP2027.pdf, EL-09/11 (p. 9) e quadro de circuitos da EL-10/11 (p. 11); Hidrossanitário CFP.pdf, H04/09, detalhes 4 a 9.';
const pumpCircuits = [
  ['P3', 'QDC Adm e Pátio', 'Bomba 1 · ponto 10479102', 2.5, 10, 800, 'C'],
  ['A4', 'QDC Auditório', 'Bomba 2', 2.5, 20, 800, 'A'],
];
const pumpNote = 'Na EL-10, o circuito P3 do QDC Adm e Pátio alimenta o ponto Bomba 1 (10479102), com 2,5 mm², proteção de 10 A e 800 VA. O circuito A4 do QDC Auditório alimenta o ponto Bomba 2, com 2,5 mm², proteção de 20 A e 800 VA. A EL-09 confirma os condutores, as fases C e A e as cargas. Os dois pontos somam 1.600 VA listados. A H04 confirma dois conjuntos de recalque com duas motobombas por conjunto. A correspondência de cada ponto ao painel, os dados de placa e a lógica de alternância dependem do detalhe de força e comando. A proteção do circuito na EL-10 é distinta da proteção individual dos motores no painel.';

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
  const priorAudit = budget.memoriaCalculo.conferenciaCoberturaCalhasOrse20261125.publico;
  const page4 = budget.memoriaCalculo.validacaoPendenciasPagina420261125.publico;
  assert.equal(prior.total, priorAudit.total);
  const idPanel = 'fabeja-r01-frentes-recalque';
  const byId = new Map(budget.itens.map(i => [i.id, i]));
  const panel = byId.get(idPanel);
  const pumps = byId.get('fabeja-r01-bombas-recalque-inferior');
  assert.equal(panel?.quantidade, 2);
  assert.equal(pumps?.quantidade, 4);
  assert.equal(JSON.parse(panel.composicao).find(row => row.codigo === '417023').coeficiente, 1);
  const team = budget.memoriaCalculo.redimensionamentoAdministracaoLocal20261125;
  const admin = team.lines.filter(row => row.months > 0).map(row => ({
    role: row.name, allocation: row.allocation, months: row.months, rate: row.rate, direct: round(row.rate * row.months),
  }));
  assert.ok(admin.every(row => row.months === row.allocation.reduce((sum, amount) => sum + amount, 0)));
  assert.equal(round(admin.reduce((sum, row) => sum + row.direct, 0)), 511224.89);
  const priceNotes = ['seisPrecosFontesOficiais20261125', 'reservatoriosPrecosOficiais20261125']
    .flatMap(name => budget.memoriaCalculo[name].results)
    .filter(result => prior.items.some(i => i.id === result.id))
    .map(({ code, name, reference, note }) => ({ code, name, reference, note }));
  assert.equal(priceNotes.length, 7);

  const updates = new Map([
    ['rdz77eg5sgpa', roofStatus],
    ['fabeja-r01-cob-tercas', roofStatus],
    ['fabeja-r01-cob-calhas', roofStatus],
    [idPanel, `${pumpSource}\n${pumpNote}`],
  ]);
  const originals = budget.itens.filter(item => updates.has(item.id));
  assert.equal(originals.length, updates.size);
  const items = budget.itens.map(item => {
    if (!updates.has(item.id)) return item;
    assert.ok(item.memorialMedicao);
    return { ...item, memorialMedicao: { ...item.memorialMedicao,
      note: [item.memorialMedicao.note, updates.get(item.id)].join('\n\n') } };
  });
  const statuses = new Map([
    ['Encargos ORSE', ['Demonstrativo integral anexado', priorAudit.orseNote]],
    ['Cobertura metálica', ['Dimensionamento existente informado', roofStatus]],
    ['Comando de bombas', ['Dois circuitos rastreados na EL-10', 'P3 (10 A) e A4 (20 A), ambos de 2,5 mm² e 800 VA. H04 confirma os dois conjuntos de recalque. Vincular os pontos aos painéis e anexar o diagrama de comando e os dados dos motores.']],
    ['Administração local', ['Dedicações e valores recalculados', 'R$ 511.224,89 de custo direto em 24 meses (8,83% do custo direto global). O quadro de dedicação por fase foi reconciliado. Validar o efetivo por canteiro e a cobertura das frentes.']],
    ['Analogias de preços', ['Sete referências ativas rastreadas', 'Os códigos, fontes e condições de equivalência das sete referências ativas constam da planilha. Formalizar o aceite técnico. A proteção geral excluída consta do histórico de preços.']],
  ]);
  const checks = page4.checks.map(([name, status, evidence]) => [name, ...(statuses.get(name) ?? [status, evidence])]);
  const revised = { ...budget, itens: items, updatedAt: new Date().toISOString(), memoriaCalculo: {
    ...budget.memoriaCalculo, [memoryKey]: {
      publico: { date: '2026-11-25', total: prior.total, count: prior.qtdItens, checks, roofStatus, pumpSource,
        pumpNote, pumpCircuits, admin, phases: team.phases, priceNotes, changedItems: [...updates.keys()] },
      originais: originals,
    },
  } };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  assert.equal(calc.totalCentavos, prior.totalCentavos);
  assert.deepEqual(calc.items.map(i => [i.id, i.quantidade, i.custoUnitario, i.totalCentavos]),
    prior.items.map(i => [i.id, i.quantidade, i.custoUnitario, i.totalCentavos]));
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-projeto-execucao-antes-${randomUUID()}.json`), JSON.stringify({ before: budget, rowTimestamp: record.updated_at }), { flag: 'wx' });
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
  const { total, count, changedItems } = budget.memoriaCalculo[memoryKey].publico;
  console.log(JSON.stringify({ total, count, changedItems }));
} finally {
  await db.end();
}
