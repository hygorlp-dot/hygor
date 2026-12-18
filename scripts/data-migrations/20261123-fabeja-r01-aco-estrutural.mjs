import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const sinapiBase = '0988a487-3678-4dd2-a607-917b97cf8e93';
const drawing = 'FABEJA_31-PRANCHAS_EM_ESCALA_R02.pdf';
const massSource = 'https://gsn.gerdau.com/sites/gsn_gerdau/files/downloadable_files/Gibi%20Autoconstrutor_0.pdf';
const memoryKey = 'pesoTeoricoAcoEstrutural20261123';
const nominalMass = { 5: 0.154, 10: 0.617, 12.5: 0.963, 16: 1.578 };
const groups = [
  { path: 'INFRAESTRUTURA/FUNDAÇÕES › SAPATAS', sheets: 'E02–E04/31 (quadro geral repetido)', rows: [
    ['ai9uow8zog6g', '104919', 10, 1542.0, 1045],
    ['viijg6doog6g', '104920', 12.5, 290.0, 307],
  ] },
  { path: 'INFRAESTRUTURA/FUNDAÇÕES › PILARES DA FUNDAÇÃO', sheets: 'E06/31', rows: [
    ['buzv7xzeog6g', '92759', 5, 2872.6, 496],
    ['xeq9shxtog6g', '92762', 10, 1679.1, 1138],
    ['lsb42yliog6g', '92763', 12.5, 955.8, 1013],
  ] },
  { path: 'SUPRAESTRUTURA (TÉRREO) › PILARES (TÉRREO)', sheets: 'E12/31', rows: [
    ['o36xe928og6g', '92759', 5, 4039.1, 698],
    ['g3jqd018og6g', '92762', 10, 2099.6, 1423],
    ['2k79t72pog6g', '92763', 12.5, 1148.0, 1216],
  ] },
  { path: 'SUPRAESTRUTURA (TÉRREO) › VIGAS (TÉRREO)', sheets: 'E18/31', rows: [
    ['g1h9w4yaog6g', '92759', 5, 5182.7, 895],
    ['5oyvubeaog6g', '92762', 10, 4448.5, 3015],
    ['l96tetwwog6g', '92763', 12.5, 950.1, 1007],
    ['kw2zxsneog6g', '92764', 16, 972.6, 1689],
  ] },
  { path: 'SUPRAESTRUTURA (1º PAVIMENTO) › PILARES', sheets: 'E22/31', rows: [
    ['5exhu0w8og6g', '92759', 5, 3836.7, 663],
    ['i5iv7loxog6g', '92762', 10, 2133.8, 1446],
    ['7f811zliog6g', '92763', 12.5, 503.5, 533],
  ] },
  { path: 'SUPRAESTRUTURA (1º PAVIMENTO) › VIGAS', sheets: 'E27/31', rows: [
    ['ppt6vw8xog6g', '92759', 5, 4324.1, 747],
    ['2wginzboog6g', '92762', 10, 4061.2, 2753],
    ['nmknqqq9og6g', '92763', 12.5, 181.3, 192],
  ] },
  { path: '(SUPRAESTRUTURA) COBERTURA › PILARES', sheets: 'E28/31', rows: [
    ['3d8nq5ojog6g', '92759', 5, 216.3, 37],
    ['fu5tw3jqog6g', '92762', 10, 49.6, 34],
    ['whdqo49mog6g', '92763', 12.5, 94.1, 100],
  ] },
  { path: '(SUPRAESTRUTURA) COBERTURA › VIGAS', sheets: 'E30/31', rows: [
    ['x4lmr7muog6g', '92759', 5, 417.7, 72],
    ['vsnp3rpcog6g', '92762', 10, 245.1, 166],
    ['6gz88ek8og6g', '92763', 12.5, 84.1, 89],
    ['770woqholupo', '92764', 16, 140.5, 244],
  ] },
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

async function checkReferences(sql) {
  const codes = [...new Set(groups.flatMap(group => group.rows.map(row => row[1])))];
  const rows = await sql`select p.composition_code, p.item_code, c.coefficient
    from public.budget_reference_components p join public.budget_reference_components c
      on c.base_id=p.base_id and c.company_id=p.company_id and c.composition_code=p.item_code
    where p.company_id=${company} and p.base_id=${sinapiBase} and p.composition_code=any(${codes})
      and p.item_type='COMPOSICAO' and p.coefficient=1 and p.description ilike 'CORTE E DOBRA%'
      and c.item_type='INSUMO' and upper(c.unit)='KG' and c.coefficient>1`;
  const references = new Map(rows.map(row => [row.composition_code, row.item_code]));
  assert.equal(references.size, codes.length);
  return references;
}

async function run(sql) {
  const row = await getRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(item => item.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  assert.equal(before.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.obraId, 'da3v6mk9nhy5');
  assert.equal(before.versionNumber, 1);
  assert.equal(before.status, 'rascunho');
  assert.ok(!budgetIsImmutable(before) && before.referencias.includes(sinapiBase));
  assert.ok(before.memoriaCalculo?.correcoesTriagem20261123, 'Confirmar a revisão anterior dos baldrames.');
  const references = await checkReferences(sql);
  const applied = Boolean(before.memoriaCalculo[memoryKey]);
  if (mode === '--verify') assert.ok(applied, 'Revisão ainda não gravada.');
  const stages = new Map(before.etapas.map(stage => [stage.id, stage]));
  const stagePath = id => {
    const stage = stages.get(id);
    assert.ok(stage);
    return stage.parentId ? `${stagePath(stage.parentId)} › ${stage.nome}` : stage.nome;
  };
  const items = new Map(before.itens.map(item => [item.id, item]));
  const edits = new Map();
  for (const { path, sheets, rows } of groups) {
    for (const [id, code, diameter, length, gross] of rows) {
      const item = items.get(id);
      assert.ok(item && item.tipo === 'item' && item.codigo === code && item.fonte === 'SINAPI' && item.unidade === 'KG');
      assert.equal(stagePath(item.etapaId), path);
      const mass = nominalMass[diameter];
      const quantity = Number((length * mass).toFixed(4));
      assert.ok(quantity > 0 && quantity < gross);
      assert.equal(item.quantidade, applied ? quantity : gross);
      const note = `${drawing}, ${sheets}, quadro Resumo Aço. Ø${diameter} mm: ${length} m × ${mass} kg/m = ${quantity} kg teóricos. A quantidade anterior (${gross} kg) veio da coluna Peso+10%. A perda de material integra o corte e dobra SINAPI ${references.get(code)}. Massa nominal: ${massSource}`;
      if (applied) assert.ok(item.composicao.endsWith(note));
      edits.set(id, { ...item, quantidade: quantity, composicao: [item.composicao, note].filter(Boolean).join(' ') });
    }
  }
  assert.equal(edits.size, groups.reduce((count, group) => count + group.rows.length, 0));
  const after = applied ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: before.itens.map(item => edits.get(item.id) || item),
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', drawing, massSource, groups,
      criterio: 'Medir massa nominal por comprimento e bitola quando a margem do quadro já estiver contemplada na composição.',
      originais: [...edits.keys()].map(id => items.get(id)),
    } },
  };
  const oldCalc = calculateBudget(before);
  const calc = calculateBudget(after);
  if (!applied) assert.ok(calc.totalCentavos < oldCalc.totalCentavos);
  if (mode === '--apply' && !applied) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }
  return {
    mode, bdi: after.bdi, previousTotal: oldCalc.total, total: calc.total,
    reduction: (oldCalc.totalCentavos - calc.totalCentavos) / 100,
    lines: edits.size,
    groups: groups.map(({ path, rows }) => ({
      path,
      previousKg: rows.reduce((sum, row) => sum + row[4], 0),
      theoreticalKg: Number(rows.reduce((sum, row) => sum + edits.get(row[0]).quantidade, 0).toFixed(4)),
    })),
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
