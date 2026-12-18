import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply'].includes(mode));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'conferenciaItensDocumentados20261125';
const encId = '30g7rbe5og6g';
const tankId = 'pjknqk85og6g';
const pumpId = 'fabeja-r01-bombas-recalque-inferior';
const panelId = 'fabeja-r01-frentes-recalque';
const hydroSheets = 'Hidrossanitário CFP.pdf · H01/09 (implantação e chamadas) e H04/09 (detalhes 4 a 9).';
const encNote = 'CFP27.rvt, medição dos eixos em 95 instâncias de parede com topo compatível com a envoltória de lajes: 500,652 m no térreo + 367,855 m no 1º pavimento = 868,507 m de extensão candidata. Essa geometria não especifica a junta nem o material. No conjunto consultado (CFP27, IFCs e 31 pranchas estruturais R02), não foi identificado detalhe que prescreva espuma ou outro método de fixação no topo. SINAPI 93203 permanece como provisão orçamentária preexistente, sem validação de contratação nesta revisão.';
const tankNote = 'A H01/09 mostra dois reservatórios inferiores, cada um com 4,00 × 4,00 m em planta e capacidade nominal de 32.000 L. A chamada para revestimento semiflexível pertence ao detalhe de caixa de inspeção. O modelo sustenta a estimativa geométrica de 92,00 m² dos pisos e paredes internas pelo perímetro e pela altura inferida. O projeto consultado não especifica a impermeabilização dos reservatórios. A estimativa e a composição existentes permanecem sinalizadas como provisão, sem validação de sistema, dosagem, camadas, teto ou ensaio.';
const panelNote = 'H01/09 vincula os dois reservatórios às chamadas 4 e 7 da H04/09. A H04 e o modelo confirmam quatro motobombas em dois conjuntos. A EL-10 indica dois pontos denominados Bomba 1 (P3, 10 A) e Bomba 2 (A4, 20 A), ambos de 800 VA e 2,5 mm². Os documentos consultados não especificam dois quadros, relés, intertravamento ou lógica de alternância, nem o vínculo de cada ponto elétrico ao painel de um reservatório. A linha de quadros permanece provisão preexistente, sem validação de contratação nesta revisão.';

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
  const previous = budget.memoriaCalculo.conciliacaoProjetoExecucao20261125.publico;
  assert.equal(prior.total, previous.total);
  const byId = new Map(budget.itens.map(i => [i.id, i]));
  const walls = byId.get(encId).memorialMedicao.rows;
  assert.equal(walls.length, 95);
  assert.equal(Math.round(walls.reduce((sum, row) => sum + row.values.quantity, 0) * 1000), 868507);
  const item = byId.get(pumpId);
  const groups = budget.memoriaCalculo.auditoriaBombasRecalque20261123.groups;
  assert.deepEqual(groups, [[25449142, 25449151], [25453348, 25453349]]);
  assert.equal(item.quantidade, groups.flat().length);
  assert.equal(JSON.parse(item.composicao).length, 2);
  assert.equal(byId.get(tankId).quantidade, 92);
  assert.equal(byId.get(panelId).quantidade, 2);
  const pumpRows = groups.map((ids, index) => ({
    id: `h04-conjunto-${index + 1}`,
    local: `H04/09 · Reservatório 0${index + 1} · elementos ${ids.join(' e ')}`,
    operation: 'add', values: { quantity: ids.length },
  }));
  const pumpNote = 'H01/09 encaminha aos detalhes 4 e 7 da H04/09. Detalhes 4 a 6 representam o conjunto 01 e detalhes 7 a 9 representam o conjunto 02. O modelo Hidrossanitário com calha e treliça.rvt registra as quatro instâncias. Memória de quantidade: 2 + 2 = 4 motobombas na linha de fornecimento e instalação já orçada.';
  const edits = new Map([[pumpId, {
    ...item,
    memorialMedicao: { version: 1, model: 'direct', unit: 'UN', active: true, origin: 'manual',
      signature: itemMemorySignature(item), source: hydroSheets + ' Modelo Hidrossanitário com calha e treliça.rvt.',
      note: pumpNote, rows: pumpRows },
  }]]);
  for (const [id, note] of [[encId, encNote], [tankId, tankNote], [panelId, panelNote]]) {
    const old = byId.get(id);
    assert.ok(old?.memorialMedicao);
    edits.set(id, { ...old, memorialMedicao: { ...old.memorialMedicao,
      note: [old.memorialMedicao.note, note].join('\n\n') } });
  }
  const checkUpdates = new Map([
    ['Encunhamento', ['Geometria confirmada. Junta pendente', encNote]],
    ['Impermeabilização', ['Reservatórios confirmados. Sistema pendente', 'A H01 registra dois reservatórios de 32.000 L. A indicação semiflexível é do detalhe de caixa de inspeção. Os 92,00 m² dos reservatórios são estimativa de geometria, com sistema a documentar.']],
    ['Comando de bombas', ['Quatro bombas confirmadas. Comando pendente', 'A H04 documenta dois conjuntos e a EL-10 dois pontos de alimentação. A quantidade de quadros e a lógica de alternância aguardam diagrama.']],
  ]);
  const checks = previous.checks.map(([name, status, evidence]) => [name, ...(checkUpdates.get(name) ?? [status, evidence])]);
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens: budget.itens.map(i => edits.get(i.id) ?? i),
    memoriaCalculo: { ...budget.memoriaCalculo, [memoryKey]: {
      publico: { date: '2026-11-25', total: prior.total, count: prior.qtdItens, checks, hydroSheets,
        encNote, tankNote, panelNote, pumpNote, pumpRows, changedItems: [...edits.keys()] },
      originais: [...edits.keys()].map(id => byId.get(id)),
    } },
  };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  assert.equal(calc.totalCentavos, prior.totalCentavos);
  assert.deepEqual(calc.items.map(i => [i.id, i.quantidade, i.custoUnitario, i.totalCentavos]),
    prior.items.map(i => [i.id, i.quantidade, i.custoUnitario, i.totalCentavos]));
  assert.deepEqual(revised.itens.filter(i => !edits.has(i.id)), budget.itens.filter(i => !edits.has(i.id)));
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-itens-documentados-antes-${randomUUID()}.json`), JSON.stringify({ before: budget, rowTimestamp: record.updated_at }), { flag: 'wx' });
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
