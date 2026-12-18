import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const sinapiBase = '0988a487-3678-4dd2-a607-917b97cf8e93';
const stage = { id: 'fabeja-r01-acessibilidade', nome: 'ACESSIBILIDADE', parentId: 'gq9mv8amog6f' };
const itemId = 'fabeja-r01-corrimao-perfil-superior';
const source = 'CFP27.rvt, categoria Corrimãos superiores, tipo AB_CRR_Elíptico 40 × 30 mm, aço galvanizado.';
const note = 'Foram medidos os eixos 3D de 13 perfis superiores dos guarda-corpos, com conferência pelo parâmetro Comprimento. A SINAPI 99855 é referência de custo de perfil instalado similar, circular de 1½ pol. e fixado em parede. O perfil do projeto é elíptico de 40 × 30 mm. Confirmar o sistema de fixação e a composição de fabricação. Painéis, montantes e demais componentes dos guarda-corpos dependem de medição e orçamento próprios. Evitar duplicar o perfil superior numa futura composição de guarda-corpo completo.';
const rails = [
  [32076192,20.454523,[7.849390765,3.34878153,1.449390765,7.806959799]],
  [32076205,14.21267,[6.405710604,7.806959799]],
  [32112635,30.198782,[3.424390765,26.774390765]],
  [32152851,14.560719,[1.399390765,2.89878153,1.399390765,8.863155511]],
  [32152863,16.524527,[7.661371713,8.863155511]],
  [32188939,12.46459,[2.144922946,1.400209235,1.400209235,2.573907535,1.400209235,1.400209235,2.144922946]],
  [32188956,6.634004,[2.087485645,2.459032933,2.087485645]],
  [32196115,7.661372,[7.661371713]],
  [32196795,1.699428,[1.399428455,0.3]],
  [32196807,1.699428,[1.399428455,0.3]],
  [32197438,1.5,[1.5]],
  [32197611,1.699428,[1.399428455,0.3]],
  [32197623,1.699428,[1.399428455,0.3]],
];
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
  assert.ok(!budgetIsImmutable(before) && before.referencias.includes(sinapiBase));
  assert.equal(before.etapas.find(item => item.id === stage.parentId)?.nome, 'SERVIÇOS COMPLEMENTARES E FINAIS');
  assertBudgetHierarchy(before);
  const rows = await sql`select price_not,unit from public.budget_reference_items where company_id=${company}
    and base_id=${sinapiBase} and source='SINAPI' and code='99855'`;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].unit.toUpperCase(), 'M');
  const unitPrice = Number(rows[0].price_not);
  assert.equal(unitPrice, 88.39);
  const line = {
    id: itemId, etapaId: stage.id, tipo: 'item', fonte: 'EXTERNO', codigo: 'FABEJA-ARQ-PERFIL-GALV',
    descricao: 'Perfil superior de guarda-corpo em aço galvanizado, elíptico 40 × 30 mm — fornecimento e instalação',
    unidade: 'M', precoUnit: unitPrice, precoRef: 0, bdi: '', codigoNaoEncontrado: false,
    composicao: `${source} ${note} Base SINAPI PE 07/2026, não desonerada.`,
  };
  const measured = rails.map(([id, length, curves]) => {
    assert.ok(Math.abs(length - curves.reduce((sum, n) => sum + n, 0)) < 0.00001);
    return { id: 'revit-' + id, local: 'Perfil superior Revit ' + id, operation: 'add', values: { length, count: 1 } };
  });
  assert.equal(new Set(measured.map(item => item.id)).size, 13);
  line.memorialMedicao = {
    version: 1, model: 'linear', unit: 'M', signature: itemMemorySignature(line),
    rows: measured, active: true, source, note, origin: 'manual',
  };
  const calculation = calculateItemMemory(line.memorialMedicao, line.unidade);
  assert.ok(calculation.valid && calculation.total === 131.008899);
  line.quantidade = calculation.total;

  const existing = before.itens.find(item => item.id === itemId);
  let after = before;
  if (existing) {
    assert.deepEqual(existing, line);
    assert.deepEqual(before.etapas.find(item => item.id === stage.id), stage);
  } else {
    assert.notEqual(mode, '--verify', 'Medição ainda não gravada.');
    assert.ok(!before.etapas.some(item => item.id === stage.id || item.nome === stage.nome));
    assert.ok(!before.itens.some(item => item.tipo !== 'titulo' && item.quantidade > 0 && /corrim[aã]o|guarda.corpo/.test(item.descricao.toLowerCase())));
    after = { ...before, updatedAt: new Date().toISOString(), etapas: [...before.etapas, stage], itens: [...before.itens, line] };
    assertBudgetHierarchy(after);
  }
  const old = calculateBudget(before);
  const calc = calculateBudget(after);
  const price = calc.items.find(item => item.id === itemId);
  if (!existing) assert.equal(calc.totalCentavos - old.totalCentavos, price.totalCentavos);
  if (mode === '--apply' && !existing) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }
  return { mode, bdi: after.bdi, previousTotal: old.total, total: calc.total, quantity: line.quantidade,
    direct: price.custoDireto, itemTotal: price.total, zeroQuantity: calc.items.filter(item => item.quantidade === 0).length };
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

