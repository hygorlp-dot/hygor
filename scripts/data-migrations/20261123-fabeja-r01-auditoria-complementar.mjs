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
const memoryKey = 'auditoriaComplementar20261123';
const electrical = [
  ["k2kd5em2og6g","91940","caixa-pvc-4x2",507,"Caixa de embutir PVC 4 × 2, 507 un"],
  ["wblhop41og6g","91854","eletroduto-corrugado-25",1977.27,"Eletroduto corrugado Ø25, 1.977,27 m"],
  ["no2zkcrsog6g","91856","eletroduto-corrugado-32",626.84,"Eletroduto corrugado Ø32, 626,84 m"],
  ["ff0gdxisog6g","12229","qd-27-36",5,"Quadro embutido em PVC para 27/36 disjuntores, 5 un"],
  ["jqdpzy13og6g","9041","dps",4,"DPS 275 V, 4 un"],
  ["5apuu4bdog6g","339","caixa-medidor",1,"Caixa polifásica para medidor, 1 un"],
  ["51d44q9tog6g","97882","caixa-concreto",2,"Caixa da entrada 30 × 30 × 40 cm, 2 un"],
  ["8cqa91dqog6g","96985","haste",1,"Haste da entrada 5/8 pol. × 2,40 m, 1 un"],
  ["x4yfx9o0og6g","92000","tomada-10",378,"Tomada simples 10 A, 378 un"],
  ["n8cyqxozog6g","92008","tomada-dupla",2,"Tomada dupla 10 A, 2 un"],
];
const footingsStage = 'fh8fl0drog6f';
const reservoirNote = {
  id: 'fabeja-r01-auditoria-reservatorios-inferiores', etapaId: footingsStage, tipo: 'titulo',
  descricao: 'PENDÊNCIA DE PROJETO — 2 reservatórios inferiores de 32.000 L e 2 bombas de recalque',
  composicao: 'Hidrossanitário CFP, H01/09: dois reservatórios inferiores de 32.000 L com cotas em planta de 4,00 × 4,00 m. H04/09, detalhes 4 a 9: duas bombas. Elétrico CFP2027, páginas 9 e 11 do PDF: circuitos P3 e A4 de 800 VA. Para orçar, faltam seção, solução estrutural, dimensões úteis, profundidade, impermeabilização para água potável e especificação hidráulica das bombas (vazão, altura manométrica e modelo).',
};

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
  const steelZeroline = items.get('g3ogkmfzog6g');
  assert.equal(steelZeroline?.etapaId, '69gnk5k6og6f');
  for (const [id, quantity] of [
    ['ppt6vw8xog6g',665.9114], ['2wginzboog6g',2505.7604], ['nmknqqq9og6g',174.5919],
  ]) {
    const item = items.get(id);
    assert.equal(item?.etapaId, steelZeroline.etapaId);
    assert.equal(item.quantidade, quantity);
  }
  classify(steelZeroline.id, '92764', 'Aço Ø16 das vigas deste grupo — bitola ausente no quadro E27/31',
    'Estrutural R02, E23 a E27, vigas da cobertura. A E27 lista somente Ø5, Ø10 e Ø12,5, que têm medições ativas no ERP. Lançamentos de Ø16 de outros pavimentos ou do reservatório foram mantidos.');
  assert.equal(before.etapas.find(item => item.id === footingsStage)?.nome, 'RESERVATÓRIO INFERIOR');
  if (saved) assert.deepEqual(items.get(reservoirNote.id), reservoirNote);
  else assert.ok(!items.has(reservoirNote.id));
  const after = saved ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: [...before.itens.map(item => edits.get(item.id) || item), reservoirNote],
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', criterio: 'Conferência de referências sobrepostas da elétrica, quadro de aço E27 e levantamento dos reservatórios inferiores e bombas.',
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
    electrical: electrical.length, structures: 1, reservoirCount: 2, pumpCount: 2, zeros: latest.items.filter(item => item.quantidade === 0).length };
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


