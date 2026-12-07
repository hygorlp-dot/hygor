import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateBdi, classifyBdi } from '../../src/domains/orcamentos/bdi.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'ajustesAuditoriaTcu20261124';
const slabId = 'ref-fabeja-FABEJA-LAJ20';
const residualId = 'fabeja-r01-laj20-concreto-complementar';
const adminStage = 'us7lhhr8lewo';
const staffCodes = ['93565','94295','100534','100321','93563','93566'];
const source = 'Estrutural R02 E13/31: Lajes de vigotas, 1º pavimento, 1.159,46 m² e 102,030 m³. E19/31: Grupo 2, bloco EPS de 16 cm, capa de 4 cm, concreto C25 e consumo de 0,088 m³/m².';
const [mode, filePath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(filePath);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function readRow(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id = ${company} and key = ${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function verifiedUnitCost(sql) {
  const baseId = '0988a487-3678-4dd2-a607-917b97cf8e93';
  const [coefficients, prices] = await Promise.all([
    sql`select coefficient from public.budget_reference_components where company_id=${company} and base_id=${baseId}
      and composition_code='101953' and item_code='103674'`,
    sql`select price_not,unit from public.budget_reference_items where company_id=${company} and base_id=${baseId}
      and source='SINAPI' and code='103674'`,
  ]);
  assert.equal(coefficients.length, 1);
  assert.equal(Number(coefficients[0].coefficient), 0.068);
  assert.equal(prices.length, 1);
  assert.equal(prices[0].unit.toUpperCase(), 'M3');
  const price = Number(prices[0].price_not);
  assert.equal(price, 733.87);
  return price;
}

function correctedItems(originals, unitPrice) {
  const [slab, ...staff] = originals;
  assert.equal(slab.id, slabId);
  assert.equal(slab.codigo, '101953');
  assert.equal(slab.quantidade, 1159.46);
  assert.equal(slab.etapaId, 'snnsf4y8og6f');
  const benchmark = 102.03;
  const included = Number((slab.quantidade * 0.068).toFixed(5));
  const residual = Number((benchmark - included).toFixed(5));
  assert.equal(residual, 23.18672);
  const note = 'SINAPI 101953 inclui SINAPI 103674 a 0,068 m³/m², equivalente a 78,84328 m³ já orçados. Complemento da concretagem C25 bombeada: 102,03000 − 78,84328 = 23,18672 m³. Preço SINAPI PE 07/2026 sem desoneração. Aplica-se apenas ao 1º pavimento. A prancha E19 também contém nota genérica de lajes inferiores a 20 cm. Adotou-se a tabela específica do Grupo 2 e o volume expresso na E13.';
  const service = {
    id: residualId, tipo: 'item', etapaId: slab.etapaId, fonte: 'SINAPI', codigo: '103674', unidade: 'M3',
    descricao: 'Complemento de concretagem C25 bombeada — laje de vigotas do 1º pavimento',
    precoUnit: unitPrice, precoRef: unitPrice, baseData: '2026-07', baseUf: 'PE', bdi: slab.bdi ?? '',
    codigoNaoEncontrado: false, detailUrl: '', composicao: source + ' ' + note,
  };
  const memory = {
    version: 1, model: 'direct', unit: 'M3', signature: itemMemorySignature(service),
    active: true, source, note, origin: 'manual',
    rows: [
      { id: 'e13-projeto', local: 'E13/31 · volume de projeto', operation: 'add', values: { quantity: benchmark } },
      { id: 'sinapi-incluido', local: 'SINAPI 101953 · consumo de concreto já no orçamento', operation: 'subtract', values: { quantity: included } },
    ],
  };
  const measured = calculateItemMemory(memory, service.unidade);
  assert.ok(measured.valid && Math.abs(measured.total - residual) < 0.000001);
  const revisedStaff = staff.map(item => {
    assert.equal(item.etapaId, adminStage);
    assert.equal(item.quantidade, 36);
    assert.equal(item.unidade, 'MES');
    const finding = 'Auditoria TCU 24/11/2026. Preço mensal e unidade conferidos com SINAPI PE 07/2026 sem desoneração. Os 36 meses deste posto estão pendentes de dimensionamento por fase, com efetivo, dedicação e vinculação ao cronograma físico-financeiro. Validar a rubrica de administração local, que soma 39,18% do custo direto no rascunho auditado antes do complemento de concreto. Para contratação com o critério TCU, vincular medição e pagamento ao avanço financeiro da obra (Acórdão 2.622/2013, itens 9.2.2 e 9.3.2.2).';
    return { ...item, composicao: [item.composicao, finding].filter(Boolean).join(' ') };
  });
  return {
    revised: [{ ...slab, composicao: [slab.composicao, source, note, 'Ver complemento na linha SINAPI 103674 desta etapa.'].filter(Boolean).join(' ') }, ...revisedStaff],
    additional: { ...service, quantidade: residual, memorialMedicao: memory },
  };
}

function auditBudget(budget, calc) {
  const positive = calc.items.filter(item => item.quantidade > 0);
  const zeros = calc.items.filter(item => item.quantidade === 0);
  const stages = new Map(budget.etapas.map(stage => [stage.id, stage]));
  const root = id => stages.get(id).parentId ? root(stages.get(id).parentId) : stages.get(id).nome;
  const totals = positive.reduce((sum, item) => {
    const direct = Math.round(item.quantidade * item.custoUnitario * 100);
    sum.direct += direct;
    sum.bdi += Math.round(direct * item.bdiEfetivo / 100);
    return sum;
  }, { direct: 0, bdi: 0 });
  const rootTotal = calc.etapas.filter(stage => !stage.parentId).reduce((sum, stage) => sum + stage.totalCentavos, 0);
  const audit = {
    status: budget.status, total: calc.total, direct: calc.custoDireto, bdiValor: calc.valorBDI, bdi: budget.bdi,
    calcBdi: calculateBdi(budget.bdiParams).bdi, faixa: classifyBdi(budget.bdi, budget.bdiTipo).st,
    quantityPositive: positive.length, zeros: zeros.length, unpriced: positive.filter(item => item.custoUnitario <= 0).length,
    reconcilia: totals.direct === calc.custoDiretoCentavos && totals.bdi === calc.valorBDICentavos && rootTotal === calc.totalCentavos,
    zeroGroups: Object.fromEntries(Object.entries(Object.groupBy(zeros, item => root(item.etapaId))).map(([name, items]) => [name, items.length])),
    zeroIds: zeros.map(item => item.id),
  };
  assert.ok(audit.reconcilia && audit.unpriced === 0 && audit.faixa === 'dentro');
  return audit;
}

async function run(sql) {
  const row = await readRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(item => item.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  assert.equal(before.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.obraId, 'da3v6mk9nhy5');
  assert.equal(before.status, 'rascunho');
  assert.equal(before.bdi, 24.89);
  assert.ok(!budgetIsImmutable(before));
  assert.equal(before.etapas.find(stage => stage.id === adminStage)?.nome, 'ADMINISTRAÇÃO LOCAL');
  const items = new Map(before.itens.map(item => [item.id, item]));
  const staff = before.itens.filter(item => item.etapaId === adminStage && item.tipo === 'item' && item.quantidade > 0);
  assert.deepEqual(staff.map(item => item.codigo).sort(), [...staffCodes].sort());
  const saved = before.memoriaCalculo?.[memoryKey];
  if (mode === '--verify') assert.ok(saved);
  const originals = saved?.originals ?? [items.get(slabId), ...staff];
  const { revised, additional } = correctedItems(originals, await verifiedUnitCost(sql));
  if (saved) {
    for (const item of [...revised, additional]) assert.deepEqual(items.get(item.id), item);
  } else {
    const pricedSlabRows = before.itens.filter(item => item.etapaId === additional.etapaId && item.tipo === 'item' && item.quantidade > 0);
    assert.deepEqual(pricedSlabRows.map(item => item.id), [slabId]);
    assert.ok(!items.has(residualId));
  }
  const changes = new Map(revised.map(item => [item.id, item]));
  const after = saved ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: [...before.itens.map(item => changes.get(item.id) ?? item), additional],
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-24', source, originals,
      impact: 'Ajuste na previsão do rascunho. Sem reconhecimento no DRE realizado.',
    } },
  };
  assertBudgetHierarchy(after);
  const previous = calculateBudget(before);
  const calc = calculateBudget(after);
  const audit = auditBudget(after, calc);
  const added = calc.items.find(item => item.id === residualId);
  const delta = calc.totalCentavos - previous.totalCentavos;
  assert.equal(audit.zeros, previous.items.filter(item => item.quantidade === 0).length);
  if (!saved) assert.equal(delta, added.totalCentavos);
  if (mode === '--apply' && !saved) {
    await writeFile(filePath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data set value = ${sql.json(encodeAppData(payload))},
      updated_at = greatest(clock_timestamp(), updated_at + interval '1 millisecond')
      where company_id = ${company} and key = ${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value), payload);
  }
  return { audit, slabComplementTotal: added.total, delta: delta / 100 };
}

try {
  const { audit, slabComplementTotal, delta } = mode === '--apply' ? await db.begin(run) : await run(db);
  if (mode === '--verify' && filePath) await writeFile(filePath, JSON.stringify(audit));
  const { zeroIds, ...summary } = audit;
  console.log(JSON.stringify({ mode, slabComplementTotal, delta, ...summary }, null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}
