import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const prefix = 'fabeja-r01-el-';
const memoryKey = 'conciliacaoLajesEletrica20261123';
const electrical = [
  ['ur5ysi6log6g','91924','cabo-1-5',3036.92,'Cabo EPR/XLPE 1,5 mm², 3.036,92 m'],
  ['5itk0eakog6g','91926','cabo-2-5',6748.92,'Cabo EPR/XLPE 2,5 mm², 6.748,92 m'],
  ['cf6doeonog6g','91928','cabo-4',4164.52,'Cabo EPR/XLPE 4 mm², 4.164,52 m'],
  ['hy5umo3qog6g','91930','cabo-6',1311.49,'Cabo EPR/XLPE 6 mm², 1.311,49 m'],
  ['x3hcj33oog6g','91845','eletroduto-reforcado-25',68.01,'Eletroduto reforçado Ø25, 68,01 m'],
  ['9rxafgppog6g','7996','idr-25',6,'IDR bipolar 25 A / 30 mA, 6 un'],
  ['qgq1kx7rog6g','10794','poste-7',1,'Poste de medição de 7 m, 1 un'],
];
const structures = [
  ['0j03wrgzog6g','103682','snnsf4y8og6f','Concretagem da laje de vigotas — conferida na SINAPI 101953',
    'Estrutural R02, E13/31 e E19/31. A área de 1.159,46 m² da laje do 1º pavimento está orçada na subetapa LAJES (TÉRREO). A composição ativa inclui concretagem SINAPI 103674. A referência zerada de concretagem por baldes não representa um novo serviço. O volume de 102,030 m³ do quadro estrutural exige conciliação com a composição antes de qualquer ajuste de consumo.'],
  ['czuh6akhog6g','101959','9ax92l2oog6f','Referência de laje EPS de 12 cm — sem laje adicional no quadro da cobertura',
    'Estrutural R02, E23/31. Formas da Cobertura: o quadro contém 72,200 m³ de vigas e 19,030 m³ de pilares, sem laje. A laje de vigotas do 1º pavimento indicada nas E13 e E19 já está orçada com 1.159,46 m². A laje do reservatório da E29 tem linha própria de 68,94 m².'],
  ['kjw4eiorog6g','103674','9ax92l2oog6f','Referência de concretagem — sem laje adicional no quadro da cobertura',
    'Estrutural R02, E23/31. O quadro de formas da cobertura contém somente vigas e pilares. As duas lajes de vigotas identificadas em E13 e E29 têm composições instaladas próprias com concretagem.'],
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
  assert.ok(!budgetIsImmutable(before));
  assertBudgetHierarchy(before);
  const saved = Boolean(before.memoriaCalculo?.[memoryKey]);
  if (mode === '--verify') assert.ok(saved, 'Conciliação ainda não gravada.');
  const items = new Map(before.itens.map(item => [item.id, item]));
  const edits = new Map();
  function classify(id, code, name, note) {
    const item = items.get(id);
    assert.ok(item?.codigo === code && item.quantidade === 0 && !item.memorialMedicao?.active);
    assert.equal(item.tipo, saved ? 'titulo' : 'item');
    const {memorialMedicao, ...rest} = item;
    const next = { ...rest, tipo: 'titulo', descricao: name, composicao: note };
    if (saved) assert.deepEqual(item, next);
    edits.set(id, next);
  }
  for (const [id,code,suffix,quantity,description] of electrical) {
    const active = items.get(prefix + suffix);
    assert.ok(active?.tipo === 'item' && active.quantidade === quantity && active.precoUnit > 0 &&
      active.etapaId === items.get(id)?.etapaId && active.composicao.includes('EL-11/11'));
    const note = `Elétrico CFP2027, EL-11/11. ${description} já lançado em ${active.codigo} nesta subetapa. A referência antiga ${code} não é lançamento adicional. Consulte a memória do item ativo para as ressalvas de especificação.`;
    classify(id,code,`${description} já orçado — referência anterior ${code}`,note);
  }
  for (const [id,qty] of [['ref-fabeja-FABEJA-LAJ20',1159.46],['ref-fabeja-FABEJA-LAJ20-RES',68.94]]) {
    const active = items.get(id);
    assert.ok(active?.tipo === 'item' && active.codigo === '101953' && active.quantidade === qty && active.precoUnit > 0);
  }
  const included = await sql`select 1 from public.budget_reference_components where company_id=${company}
    and base_id='0988a487-3678-4dd2-a607-917b97cf8e93' and composition_code='101953' and item_code='103674' and coefficient>0`;
  assert.equal(included.length, 1);
  for (const [id,code,stage,name,note] of structures) {
    assert.equal(items.get(id)?.etapaId, stage);
    if (stage === '9ax92l2oog6f') {
      assert.ok(!before.itens.some(item => item.etapaId === stage && item.tipo !== 'titulo' && item.quantidade > 0));
    }
    classify(id,code,name,note);
  }
  const after = saved ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: before.itens.map(item => edits.get(item.id) || item),
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', criterio: 'Conferência de referências zeradas com o escopo medido das lajes e da elétrica definitiva.',
      originais: [...edits.keys()].map(id => items.get(id)),
    } },
  };
  assertBudgetHierarchy(after);
  const latest = calculateBudget(after);
  assert.equal(latest.totalCentavos, calculateBudget(before).totalCentavos);
  if (mode === '--apply' && !saved) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value), payload);
  }
  return { mode, bdi: after.bdi, total: latest.total,
    electrical: electrical.length, structures: structures.length, zeros: latest.items.filter(item => item.quantidade === 0).length };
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
