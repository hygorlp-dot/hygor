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
const memoryKey = 'auditoriaAbrigoHidrometro20261123';
const boxId = 'esr4g971og6g';
const plasterId = 'npm0p8ntog6g';
const greaseId = 'awsmq8g7og6g';
const source = 'Hidrossanitário CFP.pdf, H09/09, detalhe de ligação de ramal de água padrão COMPESA, vistas lateral, frontal e tampa, e relação de peças do hidrômetro 3/4″.';
const costSource = 'https://servicos.compesa.com.br/wp-content/uploads/2026/11/T.C.-2026.DB-09.2026_ANALITICA-SEM-DESONERACAO.pdf#page=38';
const boxNote = 'Uma caixa plástica de calçada. Custo direto só do insumo COMPESA 1000055U (R$ 95,90), planilha analítica sem desoneração, base 09/2026, p. 38. Instalação e eventual recomposição a conciliar com a concessionária e com a ligação provisória. A composição integral 50.01.13U inclui conexões, mão de obra e recomposição. Cavalete e hidrômetro provisórios já estão no ERP pelas SINAPI 95635 e 95675. Confirmar vazão, local, responsabilidade pelo fornecimento e eventual reaproveitamento com a concessionária antes da execução.';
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

function correctedItems(originals) {
  const [box, plaster, grease] = originals;
  assert.equal(box.codigo, '95676');
  assert.equal(box.etapaId, '28joftviog6f');
  assert.equal(box.quantidade, 0);
  assert.equal(plaster.codigo, '104207');
  assert.equal(plaster.quantidade, 0);
  assert.equal(plaster.etapaId, 'fh8fl0drog6f');
  assert.ok(!plaster.memorialMedicao?.active);
  assert.equal(grease.codigo, '98110');
  assert.equal(grease.quantidade, 1);
  const material = {
    ...box, fonte: 'EXTERNO', codigo: '1000055U',
    descricao: 'Caixa plástica de calçada para proteção de hidrômetro — fornecimento',
    precoUnit: 95.90, precoRef: 0, baseData: '', baseUf: '',
    detailUrl: costSource, composicao: source + ' ' + boxNote,
  };
  const memory = {
    version: 1, model: 'direct', unit: 'UN', signature: itemMemorySignature(material),
    active: true, source, note: boxNote, origin: 'manual',
    rows: [{ id: 'h09-abrigo-calçada', local: 'H09/09 · ramal predial · abrigo do hidrômetro', operation: 'add', values: { quantity: 1 } }],
  };
  const measured = calculateItemMemory(memory, material.unidade);
  assert.ok(measured.valid && measured.total === 1);
  const { memorialMedicao: _plasterMemory, ...plasterFields } = plaster;
  return [
    { ...material, quantidade: measured.total, memorialMedicao: memory },
    { ...plasterFields, tipo: 'titulo', descricao: 'Reservatórios inferiores — preparação de superfícies a detalhar',
      composicao: 'SINAPI 104207 é emboço de fachada com balancim. A H01 e o Hidrossanitário.rvt anterior (25435830 e 25453238) mostram dois reservatórios enterrados com base à cota −2,50 m. O preparo e a regularização das superfícies para impermeabilização serão medidos pelo detalhe executivo.' },
    { ...grease, composicao: [grease.composicao, 'Auditoria H02/09 e H09/09: há uma unidade. H02 identifica 21,6 L e AMANCO. No Hidrossanitário.rvt anterior, elemento 25432211, a família indica TIGRE 27801005. A SINAPI 98110 de 19 L permanece como provisão de custo até definir capacidade útil e modelo. Compatibilizar o prolongador DN 300 do elemento 25432212 com a caixa aprovada.'].filter(Boolean).join(' ') },
  ];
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
  assert.ok(!budgetIsImmutable(before));
  const items = new Map(before.itens.map(item => [item.id, item]));
  for (const [id, code] of [['pre-fabeja-24', '95635'], ['pre-fabeja-25', '95675']]) {
    assert.equal(items.get(id)?.codigo, code);
    assert.equal(items.get(id)?.quantidade, 1);
  }
  assert.equal(items.get('fabeja-r01-concreto-reservatorios-inferiores')?.quantidade, 19.38792);
  const existing = before.memoriaCalculo?.[memoryKey];
  if (mode === '--verify') assert.ok(existing);
  const originals = existing?.originals ?? [boxId, plasterId, greaseId].map(id => items.get(id));
  const nextItems = correctedItems(originals);
  const changes = new Map(nextItems.map(item => [item.id, item]));
  if (existing) {
    for (const next of nextItems) assert.deepEqual(items.get(next.id), next);
  } else {
    assert.equal(before.itens.filter(item => item.codigo === '1000055U').length, 0);
  }
  const after = existing ? before : {
    ...before, updatedAt: new Date().toISOString(),
    itens: before.itens.map(item => changes.get(item.id) ?? item),
    memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
      data: '2026-11-23', source, costSource, originals,
      impact: 'Somente previsão no rascunho de orçamento. Sem reconhecimento financeiro no DRE realizado.',
    } },
  };
  assertBudgetHierarchy(after);
  const previous = calculateBudget(before);
  const calc = calculateBudget(after);
  const audit = auditBudget(after, calc);
  const material = calc.items.find(item => item.id === boxId);
  if (!existing) {
    assert.equal(previous.items.filter(item => item.quantidade === 0).length - audit.zeros, 2);
    assert.equal(calc.totalCentavos - previous.totalCentavos, material.totalCentavos);
  }
  if (mode === '--apply' && !existing) {
    await writeFile(filePath, JSON.stringify({ company, key, before, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data set value = ${sql.json(encodeAppData(payload))},
      updated_at = greatest(clock_timestamp(), updated_at + interval '1 millisecond')
      where company_id = ${company} and key = ${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value), payload);
  }
  return { audit, materialTotal: material.total, delta: (calc.totalCentavos - previous.totalCentavos) / 100 };
}

try {
  const { audit, materialTotal, delta } = mode === '--apply' ? await db.begin(run) : await run(db);
  if (mode === '--verify' && filePath) await writeFile(filePath, JSON.stringify(audit));
  const { zeroIds, ...summary } = audit;
  console.log(JSON.stringify({ mode, materialTotal, delta, ...summary }, null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}
