import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

// Migração de dados pontual, executada manualmente e fora do fluxo de build.
const company = 'arcd';
const rowKey = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const electric = '5f917shvog6f';
const provisional = 'fabeja-r01-itens-a-classificar';
const trays = 'fabeja-r01-eletrocalhas';
const stages = {
  boxes: 'qc5fpd3yog6f', cables: 'pcwetns9og6f', panels: '1rn66gxmog6f',
  finishing: 'wf8mktw1og6f', trays,
};
const reviewedOrphans = [
  '8r435qrpog6g', '6dgrqsydog6g', 'ofe20g68og6g', 'v2m5ex5cog6g',
  'i9e9bj7oog6g', 'tnf7mxziog6g', 'n696v6soog6g', 'j99thrayog6g',
];
const measures = [
  ['9eqeqzizog6g', '93653', stages.panels, 8],
  ['98bcmzhbog6g', '93654', stages.panels, 13],
  ['xlrffcieog6g', '93655', stages.panels, 29],
  ['5oxy8ao7og6g', '93656', stages.panels, 8],
  ['qwd6c4zrog6g', '93657', stages.panels, 38],
  ['silkuh3oog6g', '93658', stages.panels, 3],
  ['mgj3nx0xog6g', '13602', stages.panels, 2],
  ['z1znnjzkog6g', '91953', stages.finishing, 35],
  ['cp5konjvog6g', '91955', stages.finishing, 2],
  ['pua8x7asog6g', '91959', stages.finishing, 2],
  ['eycwdlxoog6g', '91967', stages.finishing, 1],
];

const routeNote = 'Conferir a distribuição por parede, laje e forro antes de selecionar as composições de instalação.';
const trayNote = 'Na cotação, separar acessórios apenas se o preço da eletrocalha não os incluir.';
const lengths = [
  ['boxes', 'eletroduto-rigido-85', 'Eletroduto rígido roscável de PVC antichama, Ø85', 57.03],
  ['boxes', 'eletroduto-rigido-60', 'Eletroduto rígido roscável de PVC antichama, Ø60', 24.16],
  ['boxes', 'eletroduto-rigido-50', 'Eletroduto rígido roscável de PVC antichama, Ø50', 21.47],
  ['boxes', 'eletroduto-preto-50', 'Eletroduto flexível corrugado preto, Ø50', 29.58, 'A descrição da prancha menciona PEAD e PVC. Confirmar o material.'],
  ['boxes', 'eletroduto-reforcado-25', 'Eletroduto flexível corrugado reforçado de PVC antichama, Ø25', 68.01, routeNote],
  ['boxes', 'eletroduto-corrugado-32', 'Eletroduto flexível corrugado de PVC antichama, Ø32', 626.84, routeNote],
  ['boxes', 'eletroduto-corrugado-25', 'Eletroduto flexível corrugado de PVC antichama, Ø25', 1977.27, routeNote],
  ...[[1.5, 3036.92], [2.5, 6748.92], [4, 4164.52], [6, 1311.49], [16, 81.13], [35, 716.96], [70, 309.28]]
    .map(([section, quantity]) => ['cables', `cabo-${String(section).replace('.', '-')}`,
      `Cabo de cobre EPR/XLPE, 0,6/1 kV, 90 °C, ${String(section).replace('.', ',')} mm²`, quantity,
      'Comprimento somado por bitola e por cor, com 5% de perdas já informados no quadro. Conferir os alimentadores com o unifilar.']),
  ['trays', 'eletrocalha-100x50', 'Eletrocalha perfurada 100 × 50 mm', 39.59, trayNote],
  ['trays', 'eletrocalha-200x50', 'Eletrocalha perfurada 200 × 50 mm', 132.02, trayNote],
];
const pieces = [
  ['boxes', 'caixa-pvc-4x2', 'Caixa de passagem elétrica de embutir em PVC para eletroduto corrugado, 4 × 2 pol.', 507, 'O quadro agrega alturas. Conferir a aplicação antes de usar referência por altura.'],
  ['boxes', 'caixa-octogonal', 'Caixa octogonal de PVC, 4 × 4 pol., com fundo móvel para eletroduto corrugado', 436, routeNote],
  ['boxes', 'caixa-piso', 'Caixa de piso baixa em alumínio, 4 × 2 pol., entrada 3/4 pol.', 14, 'Conferir se a caixa está incluída no preço do conjunto da tomada de piso.'],
  ['boxes', 'curva-50', 'Curva 90° para eletroduto rígido de PVC DN50, rosca 2 pol. BSP', 1],
  ['boxes', 'curva-60', 'Curva 90° para eletroduto rígido de PVC DN60', 5, 'A prancha registra produto inexistente. Confirmar solução e compatibilidade da conexão.'],
  ['boxes', 'luva-50', 'Luva para eletroduto rígido de PVC DN50, rosca 2 pol. BSP', 2],
  ...[[100, 3], [125, 6], [150, 2], [180, 1]].map(([current, quantity]) => ['panels', `caixa-moldada-${current}`,
    `Disjuntor tripolar em caixa moldada, ${current} A`, quantity, 'Conferir capacidade de interrupção e coordenação com o unifilar.']),
  ['panels', 'disjuntor-50', 'Minidisjuntor monopolar DIN, curva C, 50 A', 4],
  ['panels', 'disjuntor-tripolar-80', 'Minidisjuntor tripolar DIN, curva C, 80 A', 1],
  ['panels', 'idr-25', 'Interruptor diferencial residual bipolar, 25 A, 30 mA', 6, 'Soma de 4 e 2 unidades em dois quadros da prancha.'],
  ['panels', 'idr-40', 'Interruptor diferencial residual bipolar, 40 A, 30 mA', 6],
  ['panels', 'dps', 'Dispositivo de proteção contra surtos 275 V', 4, 'Confirmar classe e corrente de descarga. A prancha informa 25 mA.'],
  ['panels', 'qd-27-36', 'Quadro de distribuição de embutir em PVC, para 27/36 disjuntores, com barramentos de terra e neutro', 5, 'Soma de 4 e 1 unidades em dois quadros da prancha.'],
  ['panels', 'qd-48', 'Quadro de distribuição slim de embutir em PVC, 48 disjuntores, com barramentos de terra e neutro', 1],
  ['panels', 'qd-150', 'Quadro de distribuição trifásico de embutir, 150 A, 24 disjuntores DIN, com barramentos', 1],
  ['panels', 'barramento-80', 'Barramento de fase trifásico, 12 ligações, 80 A', 3, 'Conferir se já está incluído nas composições dos quadros de distribuição.'],
  ['panels', 'poste-7', 'Poste de medição de 7 m', 1, 'Carga nominal a confirmar.'],
  ['panels', 'caixa-medidor', 'Caixa para medidor polifásico com visor, 259 × 315 mm', 1],
  ['panels', 'caixa-concreto', 'Caixa de concreto para entrada elétrica, 30 × 30 × 40 cm', 2],
  ['panels', 'haste', 'Haste de aterramento 16 × 2.400 mm com conector U', 1, 'Item da entrada. O aterramento estrutural requer composição própria conforme detalhe.'],
  ['finishing', 'tomada-10', 'Tomada simples 2P+T, 10 A, horizontal, 4 × 2 pol.', 378, 'Quantitativo agregado, com alturas a conferir nas plantas.'],
  ['finishing', 'tomada-20', 'Tomada simples 2P+T, 20 A, horizontal, 4 × 2 pol.', 18, 'Quantitativo agregado, com alturas a conferir nas plantas.'],
  ['finishing', 'tomada-dupla', 'Tomada dupla 2P+T, 10 A, horizontal, 4 × 2 pol.', 2],
  ['finishing', 'tomada-piso', 'Tomada de piso 2P+T, 10 A, com tampa tipo unha, 4 × 2 pol.', 14, 'Conferir se o preço do conjunto inclui a caixa de piso.'],
  ['finishing', 'saida-fio', 'Placa de saída de fio Ø11 mm, 4 × 2 pol.', 54],
  ['finishing', 'placa-cega', 'Placa cega 4 × 2 pol.', 8],
  ['finishing', 'sensor-presenca', 'Sensor de presença de parede, 180°, de embutir', 7],
  ...[
    ['emenda-100', 'Emenda para eletrocalha 100 × 50 mm', 4],
    ['emenda-200', 'Emenda para eletrocalha 200 × 50 mm', 26],
    ['cruzeta-200', 'Cruzeta horizontal para eletrocalha 200 × 50 mm', 1],
    ['te-200', 'Tê horizontal 90° para eletrocalha 200 × 50 mm', 4],
    ['reducao-200-100', 'Redução concêntrica de eletrocalha 200 × 50 para 100 × 50 mm', 2],
    ['curva-horizontal-100', 'Curva horizontal 90° para eletrocalha 100 × 50 mm', 1],
    ['curva-horizontal-200', 'Curva horizontal 90° para eletrocalha 200 × 50 mm', 3],
    ['curva-vertical-200', 'Curva vertical externa 90° para eletrocalha 200 × 50 mm', 1],
    ['parafuso-3-8', 'Parafuso cabeça lentilha autotravante 3/8 × 1/2 pol.', 168],
    ['parafuso-5-16', 'Parafuso cabeça lentilha autotravante 5/16 × 1/2 pol.', 224],
    ['porca-3-8', 'Porca sextavada 3/8 pol.', 168],
    ['porca-5-16', 'Porca sextavada 5/16 pol.', 224],
    ['arruela-3-8', 'Arruela lisa 3/8 pol.', 168],
    ['arruela-5-16', 'Arruela lisa 5/16 pol.', 224],
  ].map(row => ['trays', ...row, trayNote]),
];

function pendingItem(unit, [group, suffix, descricao, quantidade, note]) {
  return {
    id: `fabeja-r01-el-${suffix}`, etapaId: stages[group], tipo: 'item', codigo: '',
    fonte: 'EXTERNO', descricao, unidade: unit, quantidade, precoUnit: 0, precoRef: 0,
    codigoNaoEncontrado: true,
    composicao: ['Origem: Elétrico CFP2027, prancha EL-11/11 (página 10). Preço pendente.',
      unit === 'M' && group === 'boxes' ? 'O quadro de eletrodutos já considera 10% de perdas.' : '', note].filter(Boolean).join(' '),
  };
}

const pending = [...lengths.map(row => pendingItem('M', row)), ...pieces.map(row => pendingItem('UN', row))];
const watchedIds = new Set(reviewedOrphans);
const quantities = new Map(measures.map(([id, , , quantity]) => [id, quantity]));
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function migrate(budget, changedAt) {
  assert.equal(budget?.id, budgetId);
  assert.equal(budget.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(budget.obraId, 'da3v6mk9nhy5');
  assert.equal(budget.status, 'rascunho');
  assert.equal(budget.versionNumber, 1);

  const indexedStages = new Map(budget.etapas.map(stage => [stage.id, stage]));
  const indexedItems = new Map(budget.itens.map(item => [item.id, item]));
  assert.equal(indexedStages.get(electric)?.nome, 'SISTEMA ELÉTRICO');
  for (const id of Object.values(stages).filter(id => id !== trays)) {
    assert.equal(indexedStages.get(id)?.parentId, electric);
  }

  if (indexedStages.has(provisional)) {
    assertBudgetHierarchy(budget);
    assert.equal(indexedStages.get(provisional).nome, 'ITENS A CLASSIFICAR');
    assert.equal(indexedStages.get(trays)?.parentId, electric);
    for (const id of reviewedOrphans) assert.equal(indexedItems.get(id)?.etapaId, provisional);
    for (const [id, code, stage, quantity] of measures) {
      const item = indexedItems.get(id);
      assert.equal(item?.codigo, code);
      assert.equal(item.etapaId, stage);
      assert.equal(item.quantidade, quantity);
    }
    for (const item of pending) assert.deepEqual(indexedItems.get(item.id), item);
    return budget;
  }

  const orphaned = budget.itens.filter(item => !indexedStages.has(item.etapaId));
  assert.deepEqual(orphaned.map(item => item.id).sort(), [...reviewedOrphans].sort());
  for (const item of orphaned) {
    assert.equal(item.etapaId, '');
    assert.equal(item.quantidade, 0);
  }
  for (const [id, code, stage] of measures) {
    const item = indexedItems.get(id);
    assert.equal(item?.codigo, code);
    assert.equal(item.etapaId, stage);
    assert.equal(item.unidade, 'UN');
    assert.equal(item.quantidade, 0);
    assert.ok(item.precoUnit > 0);
  }
  assert.ok(!indexedStages.has(trays));
  for (const item of pending) {
    assert.ok(!indexedItems.has(item.id));
    assert.ok(item.quantidade > 0);
  }

  const itens = budget.itens.map(item => {
    if (watchedIds.has(item.id)) return { ...item, etapaId: provisional };
    if (quantities.has(item.id)) return { ...item, quantidade: quantities.get(item.id) };
    return item;
  });
  const next = {
    ...budget,
    etapas: [...budget.etapas, { id: trays, nome: 'ELETROCALHAS E ACESSÓRIOS', parentId: electric },
      { id: provisional, nome: 'ITENS A CLASSIFICAR', parentId: '' }],
    itens: [...itens, ...pending],
    updatedAt: changedAt,
  };
  assertBudgetHierarchy(next);
  const calculation = calculateBudget(next);
  const delta = calculation.totalCentavos - calculateBudget(budget).totalCentavos;
  assert.equal(delta, 396819);
  assert.equal(calculation.etapas.find(stage => stage.id === electric).totalCentavos, delta);
  return next;
}

const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify', '--rollback'].includes(mode), 'Informe o modo da migração.');
if (mode === '--apply' || mode === '--rollback') assert.ok(backupPath, 'Informe o caminho privado do backup.');
assert.ok(process.env.POSTGRES_URL_NON_POOLING, 'Conexão Postgres indisponível.');
const sql = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function readBudget(db, lock) {
  const rows = await db`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${rowKey} ${lock ? db`for update` : db``}`;
  assert.equal(rows.length, 1);
  const row = rows[0];
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(budget => budget.id === budgetId);
  assert.equal(matches.length, 1);
  return { row, data, budget: matches[0] };
}

async function run(db) {
  const writing = mode === '--apply' || mode === '--rollback';
  const { row, data, budget } = await readBudget(db, writing);
  const now = new Date().toISOString();
  let next = migrate(budget, now);
  if (mode === '--verify') assert.equal(next, budget, 'A migração não está publicada no orçamento.');

  if (mode === '--rollback') {
    const backup = JSON.parse(await readFile(backupPath, 'utf8'));
    assert.equal(backup.company, company);
    assert.equal(backup.key, rowKey);
    assert.equal(backup.before.id, budgetId);
    assert.equal(digest(budget), backup.afterDigest, 'O rascunho mudou depois da migração.');
    next = backup.before;
  }

  if (writing && next !== budget) {
    if (mode === '--apply') {
      assert.equal(migrate(next, now), next, 'A migração não é idempotente.');
      assert.throws(() => migrate({ ...budget, itens: [...budget.itens, { id: 'extra', etapaId: '' }] }, now));
      await writeFile(backupPath, JSON.stringify({ company, key: rowKey, before: budget,
        rowUpdatedAt: row.updated_at, afterDigest: digest(next) }), { flag: 'wx', mode: 0o600 });
    }
    const nextData = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? next : item) };
    const encoded = encodeAppData(nextData);
    assert.deepEqual(decodeAppData(encoded), nextData);
    const result = await db`update public.company_app_data set value=${db.json(encoded)},
      updated_at=greatest(clock_timestamp(), updated_at + interval '1 millisecond')
      where company_id=${company} and key=${rowKey} returning key`;
    assert.equal(result.length, 1);
    const persisted = await readBudget(db, false);
    assert.deepEqual(persisted.data, nextData);
  }

  const beforeCalc = calculateBudget(budget);
  const afterCalc = calculateBudget(next);
  return {
    mode, company, budget: next.nome, status: next.status,
    reassigned: next.itens.filter(item => item.etapaId === provisional).length,
    priced: measures.length,
    pricePending: next.itens.filter(item => item.id.startsWith('fabeja-r01-el-') && item.precoUnit === 0).length,
    initialTotal: beforeCalc.total, resultingTotal: afterCalc.total,
    electricTotal: afterCalc.etapas.find(stage => stage.id === electric).total,
    otherBudgetsPreserved: true,
  };
}

try {
  const result = mode === '--apply' || mode === '--rollback' ? await sql.begin(run) : await run(sql);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await sql.end();
}
