import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const applianceStage = '0b75zvylog6f';
const hvacStage = { id: 'fabeja-r01-climatizacao', nome: 'CLIMATIZAÇÃO', parentId: '' };
const memoryKey = 'auditoriaAparelhosClimatizacao20261124';
const valveId = 'fabeja-r01-valvula-lavatorio';
const counterId = '2qt6ynexog6g';
const hvacNoteId = 'fabeja-r01-nota-climatizacao';
const copper = new Map([
  ['8r435qrpog6g', '103289'], ['6dgrqsydog6g', '103290'], ['ofe20g68og6g', '97328'],
  ['v2m5ex5cog6g', '97329'], ['i9e9bj7oog6g', '97330'],
]);
const applianceNotes = new Map([
  ['ref-fabeja-FABEJA-CUBA-LAV', ['86901', 19, 'H09/09: 19 cubas. Quadro indica retangular e detalhe típico mostra oval. Confirmar geometria, dimensões, montagem e ladrão com arquitetura. A válvula de escoamento tem provisão própria e deve ser deduzida se a cuba especificada a incluir.']],
  ['ref-fabeja-FABEJA-CHUVEIRO', ['100860', 1, 'H09/09: uma ducha. Elétrico CFP2027, página 1, nota 12: resistência blindada. A composição corrente usa chuveiro comum e fica provisória até validar tensão, potência e preço do modelo blindado compatível.']],
  ['ref-fabeja-FABEJA-SIFCOZ', ['86882', 1, 'H09/09 indica um sifão 1½″ × 1½″ com adaptador de 2″ e tubo de 300 mm. Compatibilizar conexão das duas cubas e substituir referência após identificar o conjunto. As duas cubas SINAPI 86900 incluem suas válvulas.']],
]);
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function readRow(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id = ${company} and key = ${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

function summary(budget) {
  const calc = calculateBudget(budget);
  return {
    total: calc.total, direct: calc.custoDireto, bdi: budget.bdi,
    zeros: calc.items.filter(item => item.quantidade === 0).length,
    positive: calc.items.filter(item => item.quantidade > 0).length,
    lines: [counterId, valveId].map(id => {
      const item = calc.items.find(i => i.id === id);
      return item && { id, quantity: item.quantidade, unitCost: item.custoUnitario, total: item.total };
    }),
  };
}

async function run(sql) {
  const row = await readRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const budget = data.orcamentos.find(item => item.id === budgetId);
  assert.equal(budget?.obraId, 'da3v6mk9nhy5');
  assert.equal(budget.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(budget.status, 'rascunho');
  assert.ok(!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);

  const [granite] = await sql`select price_not from public.budget_reference_items where company_id=${company}
    and base_id='a94158b3-9dd5-4f33-bb9a-a6636c929254' and code='11736' and source='ORSE'`;
  const [valveService] = await sql`select price_not from public.budget_reference_items where company_id=${company}
    and base_id='0988a487-3678-4dd2-a607-917b97cf8e93' and code='86879' and source='SINAPI'`;
  const inputs = await sql`select code, price_not from public.budget_reference_inputs where company_id=${company}
    and base_id='0988a487-3678-4dd2-a607-917b97cf8e93' and code in ('6153','38643') and source='SINAPI'`;
  const priceByCode = new Map(inputs.map(item => [item.code, Math.round(Number(item.price_not) * 100)]));
  const [plastic] = await sql`select coefficient from public.budget_reference_components where company_id=${company}
    and base_id='0988a487-3678-4dd2-a607-917b97cf8e93' and composition_code='86879' and item_code='6153'`;
  assert.equal(Number(plastic?.coefficient), 1);
  assert.equal(Number(granite?.price_not), 691.47);
  assert.equal(Number(valveService?.price_not), 9.54);
  assert.equal(priceByCode.get('6153'), 523);
  assert.equal(priceByCode.get('38643'), 7362);
  const valvePrice = (Math.round(Number(valveService.price_not)*100) - priceByCode.get('6153') + priceByCode.get('38643')) / 100;

  const byId = new Map(budget.itens.map(item => [item.id, item]));
  const saved = budget.memoriaCalculo?.[memoryKey];
  const originalRows = saved?.originalRows ?? [counterId, ...copper.keys(), ...applianceNotes.keys()].map(id => byId.get(id));
  assert.equal(originalRows.length, 9);
  assert.ok(originalRows.every(Boolean));
  const originals = new Map(originalRows.map(item => [item.id, item]));
  const oldCounter = originals.get(counterId);
  assert.ok(oldCounter?.tipo === 'item' && oldCounter.codigo === '1996' && oldCounter.quantidade === 0 && oldCounter.etapaId === applianceStage);
  assert.ok(!oldCounter.memorialMedicao?.active);

  const changes = new Map();
  changes.set(counterId, {
    ...oldCounter, fonte: 'EXTERNO', codigo: 'FABEJA-ARQ-GRANITO-ITAU',
    descricao: 'Bancada de granito branco Itaúnas — fornecimento e instalação (provisão)',
    quantidade: 5.36, precoUnit: Number(granite.price_not), precoRef: 0, baseData: '2026-06', baseUf: '', detailUrl: '',
    composicao: 'CFP27.rvt, faces superiores dos sólidos 32084813 e 32103554, total 5,36 m². H09/09 mostra bancadas nos detalhes. Preço provisório por analogia à ORSE 11736 de 06/2026, granito branco Fortaleza de 20 mm, R$ 691,47/m². Confirmar preço do Itaúnas, espessura de fabricação, recortes, bordas, rodabanca, apoios e cobertura por ambiente. O sólido de 50 mm fornece geometria, sem definir a espessura de fabricação.',
  });
  for (const [id, [code, quantity, note]] of applianceNotes) {
    const original = originals.get(id);
    assert.ok(original?.tipo === 'item' && original.codigo === code && original.quantidade === quantity);
    changes.set(id, { ...original, composicao: [original.composicao, note].filter(Boolean).join(' ') });
  }
  for (const [id, code] of copper) {
    const original = originals.get(id);
    assert.ok(original?.tipo === 'item' && original.codigo === code && original.quantidade === 0);
    const note = 'Projeto elétrico CFP2027, páginas 9 e 11, confirma 27 circuitos de alimentação. Medir bitola e extensão na planta frigorígena. Conciliar códigos 103290 e 97328 por trecho, pois ambos são de 3/8″.';
    changes.set(id, { ...original, etapaId: hvacStage.id, composicao: [original.composicao, note].filter(Boolean).join(' ') });
  }

  const valve = {
    id: valveId, etapaId: applianceStage, tipo: 'item', fonte: 'EXTERNO', codigo: 'FABEJA-HID-VALV-LAV',
    descricao: 'Válvula de escoamento 1″ para lavatório — fornecimento e instalação (provisão)',
    unidade: 'UN', quantidade: 19, precoUnit: valvePrice, precoRef: 0, bdi: '', codigoNaoEncontrado: false,
    baseData: '2026-07', baseUf: 'PE', detailUrl: '',
    composicao: 'H09/09: 19 cubas e válvula de escoamento no detalhe típico, uma por cuba. Sem cobertura nos analíticos das linhas 86901, ORSE 3686 e ORSE 4396. Composição provisória SINAPI PE 07/2026 sem desoneração: 86879 (R$ 9,54) menos insumo 6153 (R$ 5,23) mais insumo 38643 (R$ 73,62), com instalação, total R$ 77,93/un. Premissa provisória: metal cromado 1″ sem ladrão. Conferir compatibilidade com a cuba aprovada e retirar custo avulso quando o conjunto já incluir a válvula.',
  };
  const hvacNote = {
    id: hvacNoteId, etapaId: hvacStage.id, tipo: 'titulo', fonte: '', codigo: '', descricao: 'PENDÊNCIA DE PROJETO — equipamentos e montagem de climatização',
    unidade: '', quantidade: 0, precoUnit: 0, precoRef: 0, bdi: '', codigoNaoEncontrado: false,
    composicao: 'Elétrico CFP2027, páginas 9 e 11: 27 circuitos identificados, 18 do térreo e 9 do pavimento superior. Solicitar quadro de evaporadoras e condensadoras por ambiente, capacidades, bitolas, rotas de cobre e drenos, suportes, interligação, controle, testes e comissionamento. Conciliar com cabos e disjuntores da elétrica geral. Nenhum quantitativo de equipamento ou rota atribuído com base só nos circuitos.',
  };

  if (saved) {
    assert.deepEqual(budget.etapas.find(stage => stage.id === hvacStage.id), hvacStage);
    for (const item of [...changes.values(), valve, hvacNote]) assert.deepEqual(byId.get(item.id), item);
    return { mode, ...summary(budget), baseline: saved.baseline, impact: saved.impact };
  }
  assert.notEqual(mode, '--verify');
  assert.ok(![valveId, hvacNoteId].some(id => byId.has(id)));
  assert.ok(!budget.etapas.some(stage => stage.id === hvacStage.id || /climatiza/i.test(stage.nome)));
  assert.ok(!budget.itens.some(item => item.tipo === 'item' && item.quantidade > 0 && /v.lvula de escoamento.*lavat.rio/i.test(item.descricao)));

  const before = calculateBudget(budget);
  const amended = {
    ...budget, updatedAt: new Date().toISOString(), etapas: [...budget.etapas, hvacStage],
    itens: [...budget.itens.map(item => changes.get(item.id) ?? item), valve, hvacNote],
  };
  assertBudgetHierarchy(amended);
  const after = calculateBudget(amended);
  const difference = after.totalCentavos - before.totalCentavos;
  assert.equal(difference, after.items.filter(item => [counterId, valveId].includes(item.id)).reduce((sum, item) => sum + item.totalCentavos, 0));
  const base = summary(budget);
  const current = summary(amended);
  assert.equal(current.zeros, base.zeros - 1);
  assert.equal(current.positive, base.positive + 2);
  assert.equal(current.bdi, base.bdi);
  const metadata = { date: '2026-11-24', originalRows, baseline: base.total, impact: difference / 100 };
  amended.memoriaCalculo = { ...budget.memoriaCalculo, [memoryKey]: metadata };

  if (mode === '--apply') {
    await writeFile(backupPath, JSON.stringify({ company, key, before: budget, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? amended : item) };
    const updated = await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value), payload);
  }
  return { mode, ...current, baseline: metadata.baseline, impact: metadata.impact };
}

try {
  console.log(JSON.stringify(mode === '--apply' ? await db.begin(run) : await run(db), null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}

