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
const drawing = 'FABEJA_31-PRANCHAS_EM_ESCALA_R02.pdf, E10/31, resumo do aço.';
const massSource = 'https://gsn.gerdau.com/sites/gsn_gerdau/files/downloadable_files/Gibi%20Autoconstrutor_0.pdf';
const steel = [
  { id: 'fu58qastog6g', code: '104916', cut: '92800', diameter: 5, length: 3748.3, kgPerM: 0.154, previous: 647 },
  { id: 'rfsguycdog6g', code: '104919', cut: '92803', diameter: 10, length: 3426.8, kgPerM: 0.617, previous: 2323 },
  { id: 'xd19owftafnd', code: '104920', cut: '92804', diameter: 12.5, length: 114.4, kgPerM: 0.963, previous: 121 },
  { id: 'yyy2okllaq26', code: '104921', cut: '92805', diameter: 16, length: 16.6, kgPerM: 1.578, previous: 29 },
];
const redundant = [
  { id: 'v1zmdggeog6g', code: '91936', active: 'fabeja-r01-el-caixa-octogonal', activeCode: '91936', qty: 436,
    name: 'Caixa octogonal 4 × 4 — 436 un já orçadas em SINAPI 91936',
    note: 'Mesma etapa e mesmo serviço SINAPI 91936. Quantidade ativa do Elétrico CFP2027, EL-11/11.' },
  { id: '4r2cfbgrog6g', code: '103674', active: 'ref-fabeja-FABEJA-LAJ20-RES', activeCode: '101953', qty: 68.94,
    name: 'Concretagem da laje da cobertura — incluída na SINAPI 101953',
    note: 'A camada de concreto está no analítico da SINAPI 101953 desta subetapa (0,068 m³ de SINAPI 103674 por m² de laje).' },
];
const memoryKey = 'correcoesTriagem20261123';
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

async function checkReferences(sql) {
  const codes = [...steel.flatMap(item => [item.code, item.cut]), '101953'];
  const rows = await sql`select composition_code,item_type,item_code,coefficient,unit
    from public.budget_reference_components where company_id=${company}
    and base_id=${sinapiBase} and composition_code=any(${codes})`;
  for (const { code, cut } of steel) {
    assert.ok(rows.some(row => row.composition_code === code && row.item_code === cut && Number(row.coefficient) === 1));
    assert.ok(rows.some(row => row.composition_code === cut && row.item_type === 'INSUMO' &&
      row.unit.toUpperCase() === 'KG' && Number(row.coefficient) > 1));
  }
  assert.ok(rows.some(row => row.composition_code === '101953' && row.item_code === '103674' && Number(row.coefficient) === 0.068));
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
  assertBudgetHierarchy(before);
  await checkReferences(sql);
  const alreadyApplied = Boolean(before.memoriaCalculo?.[memoryKey]);
  if (mode === '--verify') assert.ok(alreadyApplied, 'Correção ainda não gravada.');
  const items = new Map(before.itens.map(item => [item.id, item]));
  const edits = new Map();
  for (const { id, code, cut, diameter, length, kgPerM, previous } of steel) {
    const item = items.get(id);
    assert.ok(item && item.tipo === 'item' && item.codigo === code && item.fonte === 'SINAPI' && item.unidade === 'KG');
    assert.equal(before.etapas.find(stage => stage.id === item.etapaId)?.nome, 'VIGAS BALDRAME');
    const quantity = Number((length * kgPerM).toFixed(4));
    assert.equal(item.quantidade, alreadyApplied ? quantity : previous);
    const note = `${drawing} Ø${diameter} mm: ${length} m × ${kgPerM} kg/m = ${quantity} kg teóricos. A quantidade anterior, ${previous} kg, veio da coluna Peso+10%. Consumo adicional de aço já integra o corte e dobra SINAPI ${cut}. Massa nominal: ${massSource}`;
    if (alreadyApplied) assert.ok(item.composicao.endsWith(note));
    edits.set(id, { ...item, quantidade: quantity, composicao: [item.composicao, note].filter(Boolean).join(' ') });
  }
  for (const { id, code, active, activeCode, qty, name, note } of redundant) {
    const item = items.get(id);
    const replacement = items.get(active);
    assert.ok(item && item.codigo === code && !item.quantidade);
    assert.ok(replacement && replacement.tipo === 'item' && replacement.fonte === 'SINAPI' && replacement.codigo === activeCode &&
      replacement.quantidade === qty && replacement.etapaId === item.etapaId);
    assert.equal(item.tipo, alreadyApplied ? 'titulo' : 'item');
    if (alreadyApplied) assert.equal(item.descricao, name);
    edits.set(id, { ...item, tipo: 'titulo', descricao: name, composicao: `${note} Referência antiga zerada preservada na memória da correção.` });
  }
  const after = alreadyApplied ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: before.itens.map(item => edits.get(item.id) || item),
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', criterio: 'Peso teórico das vigas baldrame e baixa de linhas zeradas já cobertas.',
      source: drawing, massSource, steel,
      originais: [...edits.keys()].map(id => items.get(id)),
    } },
  };
  assertBudgetHierarchy(after);
  const oldCalc = calculateBudget(before);
  const calc = calculateBudget(after);
  if (!alreadyApplied) assert.ok(calc.totalCentavos < oldCalc.totalCentavos);
  if (mode === '--apply' && !alreadyApplied) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }
  return {
    mode, status: after.status, bdi: after.bdi, previousTotal: oldCalc.total, total: calc.total,
    reduction: (oldCalc.totalCentavos - calc.totalCentavos) / 100,
    zeroQuantity: calc.items.filter(item => item.quantidade === 0).length,
    steelKg: Number(steel.reduce((sum, {id}) => sum + edits.get(id).quantidade, 0).toFixed(4)),
    covered: redundant.map(item => item.code),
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
