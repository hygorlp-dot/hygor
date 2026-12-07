import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, qtoPath, backup] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode) && qtoPath);
assert.ok(mode === '--dry-run' || backup);
const qto = JSON.parse(await readFile(qtoPath, 'utf8'));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const sinapiId = '0988a487-3678-4dd2-a607-917b97cf8e93';
const auditKey = 'aplicacaoCriteriosZeradas20261125';
const source = 'CFP27.rvt, exportação de geometria por instância de 24/11/2026, conciliada por área e posição com os nomes de ambientes do DWG da versão cliente.';
const baseUrl = 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
const windowUrl = 'https://www.caixa.gov.br/Downloads/sinapi-cadernos-tecnicos/SINAPI-CT-VERGAS-CONTRAVERGAS-E-FIXACAO-DE-ALVENARIA.pdf';
const codes = ['96620', '96622', '97087', '97088', '107276', '105023', '105029', '99054', '87427', '96135', '88431'];
const excludedGroups = ['Climatização', 'Implantação e paisagismo', 'Serviços sem vinculação'];
const remainingZeros = ['30g7rbe5og6g', 'wcf1n26dog6g', 'jguzojr3og6g'];

const round = v => Math.round(v * 1e6) / 1e6;
const take = (rows, selector) => round(rows.reduce((sum, row) => sum + selector(row), 0));
const row = (id, local, values, operation = 'add') => ({ id: String(id), local, values, operation });
const getRoom = r => `${r.upper ? '1º pavimento' : 'Térreo'} · ${r.name} · Revit ${r.id}`;

async function read(sql, lock = false) {
  const records = await sql`select value,updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(records.length, 1);
  return records[0];
}

async function build(sql, budget) {
  assertBudgetHierarchy(budget);
  const before = calculateBudget(budget);
  const oldItems = new Map(budget.itens.map(i => [i.id, i]));
  const previous = budget.memoriaCalculo.exclusaoPiscina20261125.remaining;
  assert.deepEqual(before.items.filter(i => i.quantidade === 0).map(i => i.id).sort(), previous.map(i => i.id).sort());
  const excluded = previous.filter(i => excludedGroups.includes(i.group));
  assert.equal(excluded.length, 6);
  const remove = new Set(excluded.map(i => i.id));
  const reference = await sql`select code,description,unit,price_not from public.budget_reference_items
    where company_id=${company} and base_id=${sinapiId} and source='SINAPI' and code in ${sql(codes)}`;
  assert.equal(reference.length, codes.length);
  const references = new Map(reference.map(i => [i.code, i]));
  const [meshInput] = await sql`select description from public.budget_reference_components where company_id=${company}
    and base_id=${sinapiId} and composition_code='97088' and item_code='21141'`;
  assert.match(meshInput.description, /1[,.]48\s*KG\/M2/i);
  const changes = new Map();
  const newItems = [];
  function record(item, model, rows, evidence, note) {
    const memory = { version: 1, active: true, origin: 'manual', model, rows, source: evidence,
      note, unit: item.unidade, signature: itemMemorySignature(item) };
    const c = calculateItemMemory(memory, item.unidade);
    assert.ok(c.valid && c.total > 0, `${item.id} ${c.errors.join(' ')}`);
    const revision = { ...item, quantidade: c.total, memorialMedicao: memory, composicao: `${evidence} ${note}` };
    if (oldItems.has(item.id)) changes.set(item.id, revision);
    else newItems.push(revision);
    return revision;
  }
  function service(id, code, description, model, rows, evidence, note, from = id, detailUrl = baseUrl) {
    const original = oldItems.get(from);
    const ref = references.get(code);
    assert.ok(original?.quantidade === 0 && original.tipo === 'item' && ref && Number(ref.price_not) > 0);
    const item = { ...original, id, codigo: code, fonte: 'SINAPI', descricao: description,
      unidade: ref.unit, precoUnit: Number(ref.price_not), precoRef: Number(ref.price_not),
      codigoNaoEncontrado: false, baseData: '2026-07', baseUf: 'PE', detailUrl };
    return record(item, model, rows, evidence, `${note} ${ref.description}. SINAPI PE 07/2026 sem desoneração.`);
  }

  const projection = budget.memoriaCalculo.baldramesTerrenoNivelado20261103.baldrames.projeto.superficiePlantaM2;
  assert.equal(projection, 110.28);
  service('zxd433wtog6g', '96620', 'Lastro de concreto magro sob baldrames — provisão de 5 cm', 'layer',
    [row('r02-baldrames', '54 vigas baldrame · projeção total', { length: projection, width: 1, thickness: 5, count: 1 })],
    'Estrutural FABEJA R02, E01/31 e E07–E10/31, 54 vigas e 110,28 m² de projeção no levantamento estrutural.',
    'Provisão de 5 cm sob a projeção das vigas, equivalente a 5,514 m³. Confirmar espessura, trechos de contato e interferências com sapatas. Custo de execução do lastro por analogia; substitui a referência de preparo de concreto 94962. O lastro de sapatas tem item independente.');

  const ground = qto.rooms.filter(r => !r.upper);
  const groundArea = take(ground, r => r.floor);
  const floorLines = ['i0pz5zm6og6g', 'zj25k813uqey', 'p1fmhr42v24c', 'on5hahlubngb'];
  assert.equal(ground.length, 31);
  assert.equal(groundArea, take(floorLines, id => oldItems.get(id).quantidade));
  const floorScope = 'Toda a área líquida dos 31 ambientes internos medidos do térreo, inclusive o auditório e as áreas molhadas. A conferência soma porcelanato e carpete já medidos. Áreas externas e projeções sobrepostas do modelo foram excluídas.';
  const floorRows = factor => ground.map(r => row(r.id, getRoom(r), { quantity: round(r.floor * factor) }));
  const layerRows = thickness => ground.map(r => row(r.id, getRoom(r), { length: r.floor, width: 1, thickness, count: 1 }));
  service('nh7scpn2og6g', '96622', 'Brita drenante nº 2 sob o piso interno do térreo — 5 cm', 'layer', layerRows(5), source,
    `${floorScope} Camada de 5 cm informada pelo responsável. O consumo de brita nº 2 já consta na composição.`);
  service('lg305exsog6g', '97088', 'Tela Q-92 sob o piso interno do térreo', 'direct', floorRows(1.48), source,
    `${floorScope} Uma camada de Q-92, referência de 1,48 kg/m², insumo SINAPI 21141. Perdas e montagem integram o custo unitário.`);
  service('k2n3f9saog6g', '97087', 'Lona separadora sob o piso interno do térreo', 'direct', floorRows(1), source,
    `${floorScope} Medição da área executada. Sobreposições contempladas no consumo da composição.`);
  service('3n0pftjyog6g', '107276', 'Concretagem do piso interno do térreo — provisão de 10 cm, FCK 25 MPa', 'layer', layerRows(10), source,
    `${floorScope} Espessura de 10 cm para orçamento, sujeita à seção executiva. Custo de lançamento, adensamento e acabamento da camada de concreto, com contrapiso e tela em linhas próprias.`);

  const windowNote = 'Janela principal com hospedeiro de alvenaria de 15 cm. Medição por instância, largura do vão no modelo acrescida de 0,30 m em cada extremidade, conforme orientação. Portas e famílias aninhadas foram excluídas. Conferir o detalhe de apoio quando a abertura estiver junto a pilar ou encontro de paredes.';
  for (const [upper, id, tag, level, count, expected] of [[false, 'lnew2kozog6g', 'terreo', 'térreo', 46, 112.01], [true, '3a0orqzyog6g', 'pav1', '1º pavimento', 36, 92.56]]) {
    const windows = qto.windows.filter(w => w.upper === upper);
    assert.equal(windows.length, count);
    assert.equal(take(windows, w => w.width + .6), expected);
    const rows = windows.map(w => row(w.id, `${level} · ${w.type} · janela ${w.id} · parede ${w.host}`,
      { length: w.width, bearing: .3, count: 1 }));
    service(id, '105029', `Contravergas de concreto das janelas — ${level}`, 'lintel', rows, source, windowNote, id, windowUrl);
    service(`fabeja-r01-verga-janelas-${tag}`, '105023', `Vergas de concreto das janelas — ${level}`, 'lintel', rows, source, windowNote, id, windowUrl);
  }

  const dry = qto.rooms.filter(r => !r.wet);
  assert.equal(dry.length, 37);
  assert.equal(qto.rooms.filter(r => r.wet).length, 8);
  const wetNote = 'Sete WC/BWC excluídos. O refeitório também foi excluído por ter ponto de pia no hidrossanitário H03/H09, tratado como área de preparo. A arquitetura consultada não nomeia cozinha ou área de serviço como ambiente separado.';
  const sanca = service('2k0fnx5eog6g', '99054', 'Sanca perimetral em gesso nos ambientes secos — faixa de referência de 30 cm', 'direct',
    dry.map(r => row(r.id, getRoom(r), { quantity: r.sanca })), source,
    `${wetNote} Provisão com faixa horizontal de 30 cm e altura referencial de 15 cm. Por ambiente, subtraiu-se do polígono do piso o polígono recuado 0,30 m, descontando os encontros nos cantos. Confirmar o perfil executivo e a compatibilidade com o forro.`);
  service('e0iox7dzog6g', '87427', 'Gesso sarrafeado de 1,5 cm nas paredes dos ambientes secos', 'direct',
    dry.filter(r => r.gesso > 0).map(r => row(r.id, getRoom(r), { quantity: r.gesso })), source,
    `${wetNote} Uma face por ambiente delimitada por alvenaria. Cada trecho foi multiplicado pela altura útil de interseção da parede e do ambiente, com desconto de janelas e portas principais. Cinco ambientes contêm segmentos sem face de alvenaria caracterizada, mantidos fora da medição. As áreas de faces especiais ou fora de ambientes cadastrados dependem de conferência.`);
  const flat = oldItems.get('ref-fabeja-FABEJA-FORRO');
  assert.equal(flat.codigo, '96113');
  record(flat, 'direct', [row('forro-original', 'Medição anterior de forro plano nas oito instâncias', { quantity: round(flat.quantidade) }),
    row('faixa-sanca', 'Desconto da projeção da faixa de sanca em ambientes secos', { quantity: sanca.quantidade }, 'subtract')], source,
  'A provisão pressupõe que a faixa horizontal da sanca substitui a área equivalente de forro plano. Validar o encontro no detalhe executivo. Forros fora das faixas permanecem no item original.');

  const facade = budget.memoriaCalculo.auditoria47Zeradas20261124.faces;
  assert.equal(facade.length, 21);
  const previousPaint = oldItems.get('ajqtn3dvog6g');
  assert.equal(take(facade, p => p.area), previousPaint.quantidade);
  const facadeRows = facade.map((p, idx) => row(`${p.id}-${idx}`, `${p.level} · face exterior ${p.id}`, { quantity: p.area }));
  const facadeEvidence = 'CFP27.rvt, fachadas frontal, posterior e laterais. Vinte e uma faces líquidas de alvenaria compatíveis com pintura. Vãos foram deduzidos no modelo.';
  const facadeNote = 'Aplicação em todas as faces de alvenaria destinadas à pintura já comprovadas. Cobogó, granito, ripado e faces sem medição comprovada ficam fora da quantidade. O selador tem linha separada e não consta dos insumos de massa e textura da base selecionada.';
  service('uyhad4g5og6g', '96135', 'Massa acrílica em todas as fachadas de alvenaria pintável medidas', 'direct', facadeRows, facadeEvidence, facadeNote);
  service('f2hrp5tlog6g', '88431', 'Pintura texturizada em todas as fachadas de alvenaria pintável medidas', 'direct', facadeRows, facadeEvidence, facadeNote);
  const { memorialMedicao: previousPaintMemory, ...paintRecord } = previousPaint;
  assert.ok(previousPaintMemory);
  changes.set(previousPaint.id, { ...paintRecord, tipo: 'titulo', quantidade: 0,
    descricao: 'Pintura lisa externa — substituída por pintura texturizada nas fachadas medidas',
    composicao: 'Os 796,85175 m² da pintura lisa foram substituídos pela pintura texturizada SINAPI 88431 nas mesmas faces. A pintura lisa foi retirada do custo.' });

  for (const id of remainingZeros) {
    const item = oldItems.get(id);
    assert.equal(item.codigo, '93203');
    changes.set(id, { ...item, composicao: `${item.composicao}\n\nO critério de 25/11/2026 autorizou verga e contraverga das janelas. O encunhamento precisa de critério próprio de ligação no topo, material e trechos de contato por pavimento.` });
  }
  const revised = { ...budget, updatedAt: new Date().toISOString(),
    itens: [...budget.itens.filter(i => !remove.has(i.id)).map(i => changes.get(i.id) ?? i), ...newItems] };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  assert.deepEqual(calc.items.filter(i => i.quantidade === 0).map(i => i.id).sort(), [...remainingZeros].sort());
  assert.ok(calc.items.every(i => i.quantidade === 0 || i.custoUnitario > 0));
  const touched = new Set([...changes.keys(), ...newItems.map(i => i.id)]);
  const entries = calc.items.filter(i => touched.has(i.id)).map(i => ({ id: i.id, code: i.codigo,
    description: i.descricao, quantity: i.quantidade, unit: i.unidade, rate: i.custoUnitario, direct: i.custoDireto, total: i.total }));
  revised.memoriaCalculo = { ...budget.memoriaCalculo, [auditKey]: {
    date: '2026-11-25', source, before: before.total, total: calc.total, direct: calc.custoDireto, bdi: budget.bdi,
    excluded: excluded.map(i => ({ ...i, original: oldItems.get(i.id) })), entries,
    previousPaint, previousFlat: flat, groundArea, rooms: qto.rooms, windows: qto.windows,
  } };
  return revised;
}

function report(budget) {
  const a = budget.memoriaCalculo[auditKey];
  const calc = calculateBudget(budget);
  assert.equal(calc.total, a.total);
  assert.ok(a.excluded.every(x => budget.itens.every(i => i.id !== x.id)));
  assert.deepEqual(calc.items.filter(i => i.quantidade === 0).map(i => i.id).sort(), [...remainingZeros].sort());
  return { ...a, status: budget.status, remaining: remainingZeros.length };
}

async function run(sql) {
  const record = await read(sql, mode === '--apply');
  const data = decodeAppData(record.value);
  const budget = data.orcamentos.find(i => i.id === budgetId);
  assert.ok(budget?.obraId === 'da3v6mk9nhy5' && budget.status === 'rascunho' && !budgetIsImmutable(budget));
  if (mode === '--verify') {
    const old = JSON.parse(await readFile(backup, 'utf8')).before;
    const expected = await build(sql, old);
    assert.deepEqual(budget, { ...expected, updatedAt: budget.updatedAt });
    return report(budget);
  }
  if (budget.memoriaCalculo[auditKey]) return report(budget);
  const revised = await build(sql, budget);
  if (mode === '--apply') {
    await writeFile(backup, JSON.stringify({ before: budget, rowTimestamp: record.updated_at }), { flag: 'wx', mode: 0o600 });
    const next = { ...data, orcamentos: data.orcamentos.map(i => i.id === budgetId ? revised : i) };
    const updated = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at + interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return report(revised);
}

try {
  console.log(JSON.stringify(mode === '--apply' ? await db.begin(run) : await run(db), null, 2));
} finally {
  await db.end();
}
