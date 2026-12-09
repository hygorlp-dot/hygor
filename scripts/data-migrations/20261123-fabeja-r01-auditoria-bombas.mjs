import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const stageId = 'fh8fl0drog6f';
const itemId = 'fabeja-r01-bombas-recalque-inferior';
const noteId = 'fabeja-r01-auditoria-reservatorios-inferiores';
const memoryKey = 'auditoriaBombasRecalque20261123';
const suppliers = [
  { name: 'Hidroviva', price: 1849.12, url: 'https://www.hidroviva.com.br/bomba-dagua-centrifuga-bc-92-s-1a-34-cv-monofasico-schneider/p' },
  { name: 'Ricardo Bombas', price: 1605.00, url: 'https://www.ricardobombas.com.br/bomba-de-gua-schneider-centrfuga-bc-92-s-1a-34-cv-monofasico/prod-2193211/' },
];
const manufacturer = 'https://schneider.ind.br/buscar-produto/?q=bc';
const groups = [[25449142, 25449151], [25453348, 25453349]];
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
  assert.equal(before.etapas.find(item => item.id === stageId)?.nome, 'RESERVATÓRIO INFERIOR');
  assertBudgetHierarchy(before);
  const [reference] = await sql`select price_not, unit from public.budget_reference_items
    where company_id=${company} and base_id='0988a487-3678-4dd2-a607-917b97cf8e93'
      and source='SINAPI' and code='102112'`;
  assert.equal(reference?.unit.toUpperCase(), 'UN');
  assert.equal(Number(reference.price_not), 216.61);
  const material = Number((suppliers.reduce((sum, item) => sum + item.price, 0) / suppliers.length).toFixed(2));
  const quantity = groups.flat().length;
  assert.equal(new Set(groups.flat()).size, 4);
  const line = {
    id: itemId, etapaId: stageId, tipo: 'item', fonte: 'EXTERNO', codigo: 'FABEJA-HID-BC92S-075',
    descricao: 'Motobomba de recalque monofásica ¾ CV — fornecimento e instalação',
    unidade: 'UN', quantidade: quantity, precoUnit: Number((material + Number(reference.price_not)).toFixed(2)),
    precoRef: 0, bdi: '', codigoNaoEncontrado: false,
    composicao: `Hidrossanitário CFP, H04/09, detalhes 4 a 9: duas bombas em cada um dos dois conjuntos. Hidrossanitário com calha e treliça.rvt, elementos ${groups.flat().join(', ')}, modelo BC-92 S 1A, 87100112-00, ¾ CV monofásico. Equipamento a R$ 1.727,06, média dos preços regulares sem frete de R$ 1.849,12 (Hidroviva) e R$ 1.605,00 (Ricardo Bombas), consultados em 23/11/2026. Instalação por analogia à SINAPI 102112, PE 07/2026 não desonerada (R$ 216,61). Tubos, conexões e válvulas constam em itens próprios. Validar ponto de operação, tensão, comando e alternância com os circuitos P3 e A4. ${suppliers.map(item => item.url).join(' ')} ${manufacturer}`,
  };
  const note = before.itens.find(item => item.id === noteId);
  assert.ok(note?.tipo === 'titulo' && note.etapaId === stageId);
  const updatedNote = { ...note,
    descricao: 'PENDÊNCIA DE PROJETO — 2 reservatórios inferiores de 32.000 L e comando do recalque',
    composicao: 'H01/09: dois reservatórios inferiores de 32.000 L, cotas em planta 4,00 × 4,00 m. H04/09: quatro motobombas previstas, duas por reservatório, orçadas em linha própria. Permanecem pendentes os detalhes construtivos dos reservatórios, dimensões úteis, impermeabilização para água potável, ponto de operação, comando e compatibilização elétrica das bombas.',
  };
  const saved = Boolean(before.memoriaCalculo?.[memoryKey]);
  let after = before;
  if (saved) {
    assert.deepEqual(before.itens.find(item => item.id === itemId), line);
    assert.deepEqual(note, updatedNote);
  } else {
    assert.notEqual(mode, '--verify', 'Lançamento ainda não gravado.');
    assert.ok(!before.itens.some(item => item.id === itemId || item.tipo !== 'titulo' && item.quantidade > 0 && /motobomba de recalque/i.test(item.descricao)));
    after = {
      ...before, updatedAt: new Date().toISOString(),
      itens: [...before.itens.map(item => item.id === noteId ? updatedNote : item), line],
      memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
        data: '2026-11-23', source: 'H04/09 e Hidrossanitário com calha e treliça.rvt', groups, suppliers, manufacturer, originalNote: note,
      } },
    };
    assertBudgetHierarchy(after);
  }
  const calc = calculateBudget(after);
  const item = calc.items.find(item => item.id === itemId);
  if (!saved) assert.equal(calc.totalCentavos - calculateBudget(before).totalCentavos, item.totalCentavos);
  if (mode === '--apply' && !saved) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }
  return { mode, quantity, price: line.precoUnit, itemTotal: item.total, total: calc.total,
    zeros: calc.items.filter(item => item.quantidade === 0).length, bdi: after.bdi };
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

