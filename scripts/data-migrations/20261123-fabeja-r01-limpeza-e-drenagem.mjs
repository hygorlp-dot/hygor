import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const sinapiBase = '0988a487-3678-4dd2-a607-917b97cf8e93';
const cleaningStage = 'jxodj0jsog6f';
const pluvialId = '7wr8i70ck6lr';
const memoryKey = 'limpezaDrenagem20261123';
const floors = [
  { label: 'térreo', suffix: 'terreo', tileIds: ['i0pz5zm6og6g', 'zj25k813uqey', 'p1fmhr42v24c'], area: 1007.062875 },
  { label: '1º pavimento', suffix: 'pav1', tileIds: ['v8p34gc9og6g'], area: 837.624 },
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
  assert.equal(before.etapas.find(stage => stage.id === cleaningStage)?.nome, 'LIMPEZA E PAISAGISMO');
  assertBudgetHierarchy(before);
  const items = new Map(before.itens.map(item => [item.id, item]));
  const pluvial = items.get(pluvialId);
  const sewer = items.get('m3nhdbccog6g');
  assert.ok(pluvial?.codigo === '1532' && pluvial.fonte === 'ORSE' && pluvial.quantidade === 142.21 && pluvial.precoUnit === 40.08);
  assert.ok(sewer?.codigo === '89714' && sewer.quantidade === 238.02 && sewer.etapaId === pluvial.etapaId);
  const applied = Boolean(before.memoriaCalculo?.[memoryKey]);
  if (mode === '--verify') assert.ok(applied, 'A atualização ainda não foi gravada.');
  const referenceRows = await sql`select code,description,unit,price_not from public.budget_reference_items
    where company_id=${company} and base_id=${sinapiBase} and source='SINAPI' and code='99810'`;
  assert.equal(referenceRows.length, 1);
  const [ref] = referenceRows;
  assert.equal(ref.unit.toUpperCase(), 'M2');
  const unitPrice = Number(ref.price_not);
  assert.equal(unitPrice, 7.41);

  const added = floors.map(({ label, suffix, tileIds, area }) => {
    const takeoff = tileIds.map(id => items.get(id));
    assert.ok(takeoff.every(item => item?.fonte === 'SINAPI' && ['87261', '87262', '87263'].includes(item.codigo) && item.unidade === 'M2'));
    assert.ok(Math.abs(takeoff.reduce((sum, item) => sum + item.quantidade, 0) - area) < 0.000001);
    return {
      id: 'fabeja-r01-limpeza-porcelanato-' + suffix, etapaId: cleaningStage, tipo: 'item', fonte: 'SINAPI',
      codigo: ref.code, descricao: `Limpeza final de piso de porcelanato — ${label}`, unidade: 'M2', quantidade: area,
      precoUnit: unitPrice, precoRef: unitPrice, bdi: '', codigoNaoEncontrado: false, baseData: '2026-07', baseUf: 'PE',
      composicao: `CFP27.rvt e plantas de piso. Área líquida de porcelanato conferida pelas linhas ${takeoff.map(item => item.codigo).join(', ')} do ERP. ${ref.description} (SINAPI PE 07/2026, não desonerado). Aplica-se à limpeza final de entrega do porcelanato. Limpeza de carpete, demais superfícies e remoção de resíduos dependem de escopo e composição próprios.`,
    };
  });
  const updatedPluvial = {
    ...pluvial, descricao: 'Rede de águas pluviais — tubo PVC rígido Série Normal DN 100 mm com junta elástica',
    composicao: 'Hidrossanitário CFP.pdf, H09/09, quadro Tubos Rígidos: rede pluvial, PVC-N DN 100, 142,21 m. ORSE 1532 mantida como referência de custo para material e instalação. A rede de esgoto sanitário DN 100 tem linha própria com 238,02 m.',
  };
  let after = before;
  if (applied) {
    assert.deepEqual(pluvial, updatedPluvial);
    for (const item of added) assert.deepEqual(items.get(item.id), item);
  } else {
    assert.ok(pluvial.descricao.includes('ESGOTO PREDIAL'));
    assert.ok(!before.itens.some(item => item.tipo !== 'titulo' && (item.codigo === '99810' || /limpeza final de piso/i.test(item.descricao))));
    after = {
      ...before, updatedAt: new Date().toISOString(),
      itens: [...before.itens.map(item => item.id === pluvialId ? updatedPluvial : item), ...added],
      memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
        data: '2026-11-23', floors, pluvialOriginal: pluvial,
        criterio: 'Acrescentar somente a limpeza final do porcelanato medido e identificar a aplicação pluvial do DN 100 conforme H09.',
      } },
    };
    assertBudgetHierarchy(after);
  }
  const calc = calculateBudget(after);
  const oldCalc = calculateBudget(before);
  const cleaning = calc.items.filter(item => added.some(target => target.id === item.id));
  const cleaningTotalCents = cleaning.reduce((sum, item) => sum + item.totalCentavos, 0);
  if (!applied) assert.equal(calc.totalCentavos - oldCalc.totalCentavos, cleaningTotalCents);
  if (mode === '--apply' && !applied) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }
  return { mode, budgetStatus: after.status, bdi: after.bdi, previousTotal: oldCalc.total, total: calc.total,
    cleaningArea: added.reduce((sum, item) => sum + item.quantidade, 0), cleaningTotal: cleaningTotalCents / 100,
    byFloor: cleaning.map(item => ({ area: item.quantidade, total: item.total })), pluvialMeters: pluvial.quantidade,
    zeros: calc.items.filter(item => item.quantidade === 0).length };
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
