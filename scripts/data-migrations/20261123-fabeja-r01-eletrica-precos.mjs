import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const electrical = '5f917shvog6f';
const provisionalStage = 'fabeja-r01-itens-a-classificar';
const lightingStage = 'fabeja-r01-iluminacao';
const prefix = 'fabeja-r01-el-';
const referenceIds = { SINAPI: '0988a487-3678-4dd2-a607-917b97cf8e93', ORSE: 'a94158b3-9dd5-4f33-bb9a-a6636c929254' };
const referenceMonths = { SINAPI: '07/2026 PE não desonerado', ORSE: '06/2026' };
const finish = 'wf8mktw1og6f';
const labor = '3nujwe84og6f';
const panels = '1rn66gxmog6f';
const source = 'Projeto Elétrico CFP2027, prancha EL-11/11 (pág. 10).';
const cableShop = 'https://combinado.com.br/cabo-flexivel-hepr-1-5mm-1kv-cobre-inmetro/';
const breakerShop = 'https://loja.jmc.com.br/infraestrutura/dispositivos-de-protecao/disjuntores-caixa-moldada/sdjs180-disjuntor-caixa-moldada-tripolar-180a-steck';
const dpsShop = 'https://www.lojaclamper.com.br/dps-clamper-front-v-monopolar-275v-12-5-60ka-classe-i-ii---protetor-contra-surtos-para-quadros-eletricos/p';
const groundingShop = 'https://padilhapararaios.com.br/produto/conector-estrutural-aterrinsert-easy-tel-650-termotecnica/';
const rebarShop = 'https://www.a3eletro.com.br/www-a3eletro-com-br/termotecnica';
const cents = value => Math.round((value + Number.EPSILON) * 100) / 100;
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const stamp = 'Orçamento elétrico de 23/11/2026.';

function createPlan(references) {
  const used = new Map();
  const lookup = (table, base, code) => {
    const key = `${table}/${base}/${code}`;
    const entry = references.get(key);
    assert.ok(entry && entry.price > 0, `Referência indisponível: ${key}`);
    used.set(key, entry);
    return entry;
  };
  const c = (base, code) => lookup('items', base, code).price;
  const i = (base, code) => lookup('inputs', base, code).price;
  const h = c('SINAPI', '88247') + c('SINAPI', '88264');
  const plan = new Map();

  const official = (suffix, base, code, note) => {
    const ref = lookup('items', base, code);
    plan.set(suffix, { price: ref.price, ref, note, kind: 'composição' });
  };
  const estimate = (suffix, price, note) => {
    assert.ok(price > 0);
    plan.set(suffix, { price: cents(price), note, kind: 'estimativa' });
  };
  const similar = (suffix, base, code, note) => {
    estimate(suffix, c(base, code), `Referência de custo ${base} ${code}. ${note}`);
  };
  const included = (suffix, note) => plan.set(suffix, { price: 0, note, kind: 'incluído' });

  const lengthNote = 'Comprimento da lista de projeto com 10% de perdas já incluídos.';
  for (const [suffix, code] of [['85', '359'], ['60', '357'], ['50', '356']]) {
    official(`eletroduto-rigido-${suffix}`, 'ORSE', code, lengthNote);
  }
  for (const [suffix, code] of [['25', '399'], ['32', '4278']]) {
    official(`eletroduto-corrugado-${suffix}`, 'ORSE', code, `${lengthNote} Referência sem separação por parede ou teto.`);
  }
  similar('eletroduto-preto-50', 'SINAPI', '97667', `${lengthNote} Estimativa com instalação enterrada em PEAD. O quadro cita também PVC e o diâmetro comercial precisa ser confirmado.`);
  estimate('eletroduto-reforcado-25', c('SINAPI', '91845') - 0.10 * i('SINAPI', '39244'),
    'SINAPI 91845, instalação estimada em laje. Retirada da parcela de 0,10 m do insumo SINAPI 39244 por metro para evitar repetir a perda de 10% do projeto.');

  estimate('cabo-1-5', 145.45 / 100 + 0.023 * h + 0.0094 * i('SINAPI', '21127'),
    `R$ 145,45 por rolo de 100 m de HEPR unipolar 90 °C em consulta de varejo de 23/11/2026, frete a confirmar. Instalação adaptada SINAPI 91925: 0,023 h de eletricista + 0,023 h de auxiliar e 0,0094 rolo de fita por metro. Consumo de cabo 1,00 m/m pois o quadro já inclui 5%. ${cableShop}`);
  estimate('cabo-2-5', i('ORSE', '3816') + 0.029 * h + 0.0094 * i('SINAPI', '21127'),
    'Insumo ORSE 3816 HEPR/XLPE. Instalação adaptada SINAPI 91927: 0,029 h de eletricista + 0,029 h de auxiliar e 0,0094 rolo de fita por metro. Consumo de cabo 1,00 m/m, pois o quadro já inclui 5%.');
  for (const [section, comp, material] of [['4','8348','3817'], ['6','4005','3818'], ['16','9204','6548'], ['35','7916','4117'], ['70','8071','4119']]) {
    estimate(`cabo-${section}`, c('ORSE', comp) - 0.02 * i('ORSE', material),
      `ORSE ${comp} adaptada, com insumo ${material} EPR/XLPE. Retirada de 0,02 m de cabo por metro no custo unitário, pois os comprimentos do quadro já incluem 5% de perdas. Mantida a parcela de instalação.`);
  }

  official('eletrocalha-100x50', 'SINAPI', '97238', 'Inclui emendas e fixações do trecho reto.');
  official('eletrocalha-200x50', 'SINAPI', '97241', 'Inclui emendas e fixações do trecho reto.');
  official('caixa-octogonal', 'SINAPI', '91936', 'Caixa de fundo móvel para teto. Quantidade do quadro de materiais.');
  similar('caixa-pvc-4x2', 'SINAPI', '91940', 'Altura média adotada apenas para orçamento. Distribuição por altura a conferir.');
  official('caixa-piso', 'ORSE', '11415', 'Caixa de alumínio contabilizada separadamente do acabamento da tomada.');
  similar('curva-50', 'ORSE', '365', 'Preço por diâmetro nominal. Confirmar a rosca BSP indicada no quadro e no eletroduto correspondente.');
  similar('curva-60', 'ORSE', '366', 'Provisão para conexão de PVC Ø60. O projeto marca produto inexistente e a solução de montagem depende de confirmação.');
  similar('luva-50', 'ORSE', '374', 'Preço por diâmetro nominal. Confirmar rosca BSP da conexão.');

  similar('caixa-moldada-100', 'ORSE', '8911', 'Preço da referência de 20 kA. Conferir capacidade de interrupção e coordenação no unifilar antes de especificar.');
  official('caixa-moldada-125', 'ORSE', '9688', 'Tripolar, 10 kA.');
  official('caixa-moldada-150', 'ORSE', '9034', 'Tripolar, 10 kA.');
  estimate('caixa-moldada-180', 400.34 + c('ORSE', '8911') - i('ORSE', '9191'),
    `Fornecimento Steck SDJS180 cotado em R$ 400,34 em 23/11/2026, sem frete, mais a parcela de instalação de ORSE 8911 (deduzido o material 9191). Capacidade de interrupção a conferir. ${breakerShop}`);
  official('disjuntor-50', 'SINAPI', '93659', 'Monopolar DIN.');
  official('disjuntor-tripolar-80', 'ORSE', '13457', 'Tripolar DIN, curva C, 10 kA.');
  similar('idr-25', 'ORSE', '7996', 'Preço para dispositivo diferencial bipolar 25 A/30 mA, tipo AC como referência de custo. Confirmar o tipo e a função do componente cotado.');
  official('idr-40', 'ORSE', '13782', 'IDR bipolar, 40 A, 30 mA.');
  estimate('dps', 126.99 + c('ORSE', '9041') - i('ORSE', '9225'),
    `Provisão por peça para 275 V classe I+II. Material CLAMPER 026648 (12,5/60 kA), R$ 126,99 na consulta de 23/11/2026, mais a parcela de instalação ORSE 9041 (deduzido insumo 9225). O quadro de materiais e o diagrama divergem quanto à corrente. ${dpsShop}`);

  const installPanel = c('SINAPI', '101880') - i('SINAPI', '12041');
  estimate('qd-27-36', i('SINAPI', '39807') + installPanel,
    'Quadro PVC com barramentos de terra/neutro SINAPI 39807. Montagem referenciada pela parcela de instalação SINAPI 101880, sem o quadro metálico daquela referência.');
  estimate('qd-48', i('SINAPI', '43100') + installPanel,
    'Quadro de embutir PVC 48 DIN com terra/neutro SINAPI 43100. Montagem pela parcela de instalação SINAPI 101880, sem o quadro metálico da referência.');
  similar('qd-150', 'SINAPI', '101880', 'Provisão para quadro trifásico de 150 A, tomando a referência de 30 DIN para o quadro de 24 DIN do projeto. Conferir também em qual dos sete quadros do unifilar ele se aplica.');
  estimate('barramento-80', i('ORSE', '13158') + 0.2 * h,
    'Referência ORSE 13158 para pente de 12 ligações. Adotado um conjunto de material por peça e 0,20 h de eletricista + 0,20 h de auxiliar. Trata de barramento de fase, adicional aos de terra/neutro em PVC.');
  similar('poste-7', 'ORSE', '10794', 'Orçado com poste 7 m/150 da composição existente. Confirmar carga nominal, padrão da concessionária e adequação ao ramal.');
  estimate('caixa-medidor', i('SINAPI', '39809') + h,
    'Caixa polifásica em policarbonato SINAPI 39809 e provisão de 1 h de eletricista + 1 h de auxiliar. A composição ORSE 4527 completa incluiria haste e outros materiais lançados em separado. Validar dimensões, visor e medição.');
  similar('caixa-concreto', 'SINAPI', '97882', 'Preço de caixa pré-moldada 40 × 40 × 40 cm como referência para caixa de 30 × 30 × 40 cm. Confirmar padrão da concessionária.');
  estimate('haste', c('ORSE', '9379') + c('ORSE', '10907'),
    'Haste 5/8 pol. × 2,40 m instalada (ORSE 9379) mais conector U instalado (10907). Aterramento da entrada, separado do aterramento estrutural.');

  for (const [suffix, code] of [['10','91996'], ['20','91997'], ['dupla','92004']]) {
    similar(`tomada-${suffix}`, 'SINAPI', code, 'Adotada a referência de altura média para o quantitativo agregado. Inclui suporte e placa. Caixa enterrada ou de embutir não incluída nesta composição.');
  }
  similar('tomada-piso', 'ORSE', '780', 'Referência de acabamento de piso com placa metálica. O analítico ORSE 780 contém a tomada com placa e mão de obra, sem caixa como insumo separado. Caixa de alumínio lançada em linha própria. Conferir a tampa tipo unha na aquisição.');
  estimate('saida-fio', i('ORSE', '14369') + i('SINAPI', '38099') + 0.128 * h,
    'Placa para uma saída ORSE 14369, suporte SINAPI 38099 e 0,128 h da dupla de instalação obtidas da SINAPI 91946.');
  estimate('placa-cega', c('ORSE', '12984') + 0.128 * h,
    'Material ORSE 12984, acrescido de 0,128 h de eletricista + 0,128 h de auxiliar da referência SINAPI 91946 (inclui a mão de obra de instalação da placa).');
  similar('sensor-presenca', 'SINAPI', '97596', 'Referência de custo de sensor de parede sem fotocélula. Confirmar acabamento de embutir 180°. A composição de ponto completo duplicaria eletrodutos e fiação.');

  for (const suffix of ['emenda-100','emenda-200','parafuso-3-8','parafuso-5-16','porca-3-8','porca-5-16','arruela-3-8','arruela-5-16']) {
    included(suffix, 'Quantitativo mantido para conferência. Custo coberto pelas composições de eletrocalha com emenda/fixação SINAPI 97238/97241 e conexões instaladas.');
  }
  similar('cruzeta-200', 'ORSE', '12679', 'Referência de cruzeta de mesma seção em aço liso zincado. Conferir compatibilidade com eletrocalha perfurada.');
  official('te-200', 'SINAPI', '97318', 'Conexão instalada com elementos de fixação.');
  official('reducao-200-100', 'ORSE', '8224', 'Redução concêntrica de 200 × 50 para 100 × 50.');
  official('curva-horizontal-100', 'SINAPI', '97278', 'Conexão instalada com elementos de fixação.');
  official('curva-horizontal-200', 'SINAPI', '97289', 'Conexão instalada com elementos de fixação.');
  similar('curva-vertical-200', 'ORSE', '10849', 'Referência metálica de 90° 200 × 50, orientação externa a confirmar.');

  similar('luminaria-terreo', 'ORSE', '12021', 'Provisão de luminária LED de embutir, fornecida e instalada, para 224 pontos circulares de teto da planta geral EL-01/11. Modelo, potência e distribuição luminosa a confirmar.');
  similar('luminaria-pav1', 'ORSE', '12021', 'Provisão de luminária LED de embutir, fornecida e instalada, para 206 pontos circulares de teto da planta geral EL-04/11. Modelo, potência e distribuição luminosa a confirmar.');
  estimate('testes-funcionais', 24 * h, 'Provisão de mão de obra para 24 h de eletricista e 24 h de auxiliar (SINAPI 88264/88247). Abrange inspeção funcional inicial e verificação dos circuitos. Escopo de ensaios instrumentados e laudos a confirmar.');
  estimate('aterramento-estrutural', 95.50 + 38.44 + c('ORSE', '11273') + 3 * c('SINAPI', '91934') + 2 * h,
    `Provisão de uma ligação ao BEP do quadro geral, conforme detalhe EL-11/11. Conector estrutural TEL-650 R$ 95,50, referência de custo de uma barra zincada a fogo R$ 38,44, uma caixa BEP ORSE 11273, 3 m provisórios de cabo de 16 mm² SINAPI 91934 e 2 h de eletricista + 2 h de auxiliar. Quantidade de ligações, trajeto, proteção anticorrosiva, terminais e barra Ø10 mm a confirmar. A referência de barra 3/8 pol. é somente para custo. ${groundingShop} ${rebarShop}`);

  return { plan, used };
}

async function loadReferences(db) {
  const ids = Object.values(referenceIds);
  const bases = await db`select id,source,competence,uf,desonerado from public.budget_reference_bases
    where company_id=${company} and id=any(${ids})`;
  assert.equal(bases.length, ids.length);
  for (const base of bases) {
    assert.equal(base.id, referenceIds[base.source]);
    assert.equal(base.competence, base.source === 'SINAPI' ? '2026-07' : '2026-06');
    if (base.source === 'SINAPI') assert.ok(base.uf === 'PE' && base.desonerado === false);
  }
  const references = new Map();
  for (const table of ['items', 'inputs']) {
    const rows = await db`select source,code,description,unit,price_not from ${db(`public.budget_reference_${table}`)}
      where company_id=${company} and base_id=any(${ids}) and price_not>0`;
    for (const { source, code, description, unit, price_not } of rows) {
      references.set(`${table}/${source}/${code}`, { source, code, description, unit, price: Number(price_not) });
    }
  }
  return references;
}

const newLines = [
  ['luminaria-terreo', lightingStage, 'Luminária LED de embutir — térreo — estimativa', 'UN', 224],
  ['luminaria-pav1', lightingStage, 'Luminária LED de embutir — 1º pavimento — estimativa', 'UN', 206],
  ['testes-funcionais', labor, 'Verificação funcional das instalações elétricas — estimativa de mão de obra', 'UN', 1],
  ['aterramento-estrutural', panels, 'Ligação do aterramento estrutural ao BEP do quadro geral — estimativa', 'UN', 1],
];

function applyPrice(item, entry, suffix) {
  const origin = item.composicao?.replace('Preço pendente. ', '').replace('Preço pendente.', '') || source;
  const memo = [origin.trim(), stamp, entry.note].join(' ');
  if (entry.kind === 'incluído') {
    return { ...item, tipo: 'titulo', descricao: `${item.descricao} — ${item.quantidade} ${item.unidade} incluídas no custo da instalação`,
      composicao: memo, codigoNaoEncontrado: false };
  }
  if (entry.ref) {
    const ref = entry.ref;
    assert.equal(ref.unit.toUpperCase(), item.unidade);
    return { ...item, codigo: ref.code, fonte: ref.source, precoUnit: ref.price, precoRef: ref.price,
      baseData: ref.source === 'SINAPI' ? '2026-07' : '2026-06', baseUf: ref.source === 'SINAPI' ? 'PE' : '',
      descricao: ref.description, codigoNaoEncontrado: false,
      composicao: `${memo} Item do projeto: ${item.descricao}. Base ${ref.source} ${referenceMonths[ref.source]}.` };
  }
  return { ...item, codigo: `FABEJA-EL-${suffix.toUpperCase()}`, fonte: 'EXTERNO',
    precoUnit: entry.price, precoRef: 0, codigoNaoEncontrado: false, composicao: memo };
}

function build(budget, references, now) {
  assert.ok(budget?.id === budgetId && budget.status === 'rascunho' && budget.versionNumber === 1 && budget.obraId === 'da3v6mk9nhy5');
  assert.equal(budget.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.deepEqual([...budget.referencias].sort(), Object.values(referenceIds).sort());
  assert.equal(budget.etapas.find(stage => stage.id === electrical)?.nome, 'SISTEMA ELÉTRICO');
  assert.equal(budget.itens.filter(item => item.etapaId === provisionalStage).length, 8);
  assertBudgetHierarchy(budget);
  const { plan, used } = createPlan(references);
  const alreadyPriced = budget.etapas.some(stage => stage.id === lightingStage);
  const expectedItems = budget.itens.filter(item => item.id.startsWith(prefix));
  assert.equal(expectedItems.length, 60 + (alreadyPriced ? newLines.length : 0));
  const ids = new Set(expectedItems.map(item => item.id));
  for (const suffix of plan.keys()) {
    assert.ok(ids.has(prefix + suffix) || newLines.some(([id]) => id === suffix), `Item ${suffix} ausente.`);
  }
  if (alreadyPriced) {
    for (const item of expectedItems) {
      const entry = plan.get(item.id.slice(prefix.length));
      assert.ok(entry && item.precoUnit === entry.price && item.composicao.includes(stamp), `Preço divergente: ${item.id}.`);
    }
    return { next: budget, plan, used };
  }
  for (const item of expectedItems) {
    assert.ok(item.tipo === 'item' && item.quantidade > 0 && item.precoUnit === 0 && item.codigo === '', `Linha editada: ${item.id}.`);
  }

  const itens = budget.itens.map(item => {
    if (!ids.has(item.id)) return item;
    const suffix = item.id.slice(prefix.length);
    return applyPrice(item, plan.get(suffix), suffix);
  });
  for (const [suffix, etapaId, descricao, unidade, quantidade] of newLines) {
    const origin = suffix.startsWith('luminaria') ? 'Medição nas plantas gerais, sem repetir as chamadas de detalhe.' :
      suffix === 'aterramento-estrutural' ? 'Detalhe de aterramento estrutural da prancha EL-11/11.' : 'Notas gerais de verificação funcional nas pranchas.';
    const detail = { id: prefix + suffix, etapaId, tipo: 'item', descricao, unidade, quantidade,
      composicao: `Projeto Elétrico CFP2027. ${origin}` };
    itens.push(applyPrice(detail, plan.get(suffix), suffix));
  }
  const next = { ...budget, itens, etapas: [...budget.etapas,
    { id: lightingStage, nome: 'ILUMINAÇÃO', parentId: electrical }], updatedAt: now };
  assertBudgetHierarchy(next);
  assert.equal(itens.filter(item => item.id.startsWith(prefix) && item.tipo === 'titulo').length, 8);
  assert.ok(itens.filter(item => item.id.startsWith(prefix) && item.tipo !== 'titulo').every(item => item.precoUnit > 0));
  return { next, plan, used };
}

function report(before, after, plan, used) {
  const calculation = calculateBudget(after);
  const stage = calculation.etapas.find(stage => stage.id === electrical);
  const changes = [...plan.keys()].map(suffix => {
    const item = after.itens.find(item => item.id === prefix + suffix);
    const entry = plan.get(suffix);
    return { id: item.id, stage: item.etapaId, description: item.descricao, unit: item.unidade, quantity: item.quantidade,
      unitCost: item.precoUnit, direct: cents(item.quantidade * item.precoUnit), kind: entry.kind,
      code: item.codigo || '', source: item.fonte, notes: item.composicao };
  });
  return { previousTotal: calculateBudget(before).total, total: calculation.total, electricDirect: stage.custoDireto,
    electricBDI: stage.valorBDI, electricTotal: stage.total, electricalStages: calculation.etapas.filter(e => e.parentId === electrical)
      .map(e => ({ id: e.id, name: e.nome, direct: e.custoDireto, total: e.total })),
    changes, usedReferences: [...used.entries()] };
}

const [mode, backupPath, reportPath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);
assert.ok(process.env.POSTGRES_URL_NON_POOLING);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function getRow(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function run(sql) {
  const row = await getRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(budget => budget.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  const references = await loadReferences(sql);
  const now = new Date().toISOString();
  const { next, plan, used } = build(before, references, now);
  if (mode === '--verify') assert.equal(before, next, 'A atualização ainda não foi gravada.');
  if (mode === '--apply' && before !== next) {
    assert.equal(build(next, references, now).next, next);
    await writeFile(backupPath, JSON.stringify({ company, key, before, afterHash: hash(next), rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(b => b.id === budgetId ? next : b) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.equal(hash(decodeAppData((await getRow(sql)).value)), hash(payload), 'Dados diferentes depois da gravação.');
  }
  return report(before, next, plan, used);
}

try {
  const result = mode === '--apply' ? await db.begin(run) : await run(db);
  if (reportPath) await writeFile(reportPath, JSON.stringify(result, null, 2));
  const { changes, usedReferences, ...summary } = result;
  console.log(JSON.stringify({ mode, ...summary,
    official: changes.filter(item => item.kind === 'composição').length,
    estimates: changes.filter(item => item.kind === 'estimativa').length,
    included: changes.filter(item => item.kind === 'incluído').length }, null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}
