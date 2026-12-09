import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { custoComponentes } from '../../src/domains/orcamentos/composition-search.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, backup] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode) && (mode === '--dry-run' || backup));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const stage = 'stpzrxxcv4be';
const floorId = '3n0pftjyog6g';
const journal = 'complementosCoberturaPisoC2020261125';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const orse = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const sources = {
  caixa: 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx',
  orse: 'https://orse.cehop.se.gov.br/',
  braces: 'https://www.joinville.sc.gov.br/public/edital/anexo/5091da15942a6a4004446bae01163861.pdf',
  floor: 'https://www.caixa.gov.br/Downloads/sinapi-cadernos-tecnicos/SINAPI-CT-DISSIPADORES-DE-ENERGIA.pdf',
};
const serviceCodes = ['92580', '100728', '100752', '94229', '94231', '90586', '90587', '88309', '88316', '88278', '107276'];
const inputCodes = ['1524', '1527', '11975', '1330', '10997', '40549'];
const parentCodes = ['92580', '104314', '100378', '107276', '92255', '92256', '92257'];
const roofSource = 'CFP27.rvt, sete águas metálicas da cobertura. Geometria da revisão de 24/11, memória validacaoCoberturaZipada20261124.';
const steelSource = 'Template - Estrutura Metálica 2023.rte, levantamento das 64 treliças e faixas de vão conferidos em 24/11.';
const money = n => Math.round((n + Number.EPSILON) * 100) / 100;
const sum = (rows, f) => rows.reduce((n, x) => n + f(x), 0);
const quantityRow = (id, local, quantity, operation = 'add') => ({ id: String(id), local, operation, values: { quantity } });

async function read(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data where company_id=${company}
    and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function build(sql, b) {
  const [services, inputs, analytic] = await Promise.all([
    sql`select base_id,source,code,description,unit,price_not from public.budget_reference_items where company_id=${company}
      and ((base_id=${sinapi} and code in ${sql(serviceCodes)}) or (base_id=${orse} and code='10899'))`,
    sql`select base_id,code,description,unit,price_not from public.budget_reference_inputs where company_id=${company}
      and ((base_id=${sinapi} and code in ${sql(inputCodes)}) or (base_id=${orse} and code='8811'))`,
    sql`select composition_code,item_code,coefficient from public.budget_reference_components
      where company_id=${company} and base_id=${sinapi} and composition_code in ${sql(parentCodes)}`,
  ]);
  assert.equal(services.length, serviceCodes.length + 1);
  assert.equal(inputs.length, inputCodes.length + 1);
  const records = new Map([...services, ...inputs].map(x => [x.code, x]));
  const coefficients = new Map(analytic.map(x => [`${x.composition_code}:${x.item_code}`, Number(x.coefficient)]));
  const coefficient = (ref, code) => {
    const value = coefficients.get(`${ref}:${code}`);
    assert.ok(value > 0, `${ref}:${code}`);
    return value;
  };
  const component = (code, factor, description) => {
    const r = records.get(code);
    assert.ok(r && factor > 0 && Number(r.price_not) > 0, code);
    return { id: `fabeja-cpu-${code}`, fonte: r.base_id === sinapi ? 'SINAPI' : 'ORSE',
      tipoItem: r.source ? 'COMPOSICAO' : 'INSUMO', codigo: code, descricao: description || r.description,
      unidade: r.unit.toUpperCase(), coeficiente: factor, precoUnit: Number(r.price_not),
      dataBase: r.base_id === sinapi ? '2026-07' : '2026-06', uf: r.base_id === sinapi ? 'PE' : 'SE' };
  };
  const entries = [];
  const comps = [];
  function make({ id, code, description, unit, rows, evidence, note, model = 'direct', components, ref, link = sources.caixa, destination = stage }) {
    const rate = components ? money(custoComponentes(components)) : Number(records.get(ref).price_not);
    assert.ok(rate > 0 && (components || records.get(ref).unit === unit));
    const item = { id, etapaId: destination, tipo: 'item', codigo: code, fonte: components ? 'PRÓPRIA' : 'SINAPI',
      descricao: description, unidade: unit, quantidade: 0, precoUnit: rate, precoRef: rate, bdi: '',
      codigoNaoEncontrado: false, baseData: '2026-07', baseUf: 'PE', detailUrl: link,
      composicao: components ? JSON.stringify(components) : `${evidence} ${note} SINAPI PE 07/2026 sem desoneração.` };
    const memorialMedicao = { version: 1, model, unit, signature: itemMemorySignature(item), active: true,
      source: evidence, note, origin: 'manual', rows };
    const measurement = calculateItemMemory(memorialMedicao, unit);
    assert.ok(measurement.valid && measurement.total > 0, `${id} ${measurement.errors.join(' ')}`);
    const entry = { ...item, quantidade: measurement.total, memorialMedicao };
    if (components) comps.push({ id: `cpu-${id}`, codigo: code, descricao: description, unidade: unit,
      origemFonte: 'PRÓPRIA', origemCodigo: ref, origemDataBase: '2026-07', origemUf: 'PE', itens: components });
    entries.push(entry);
    return entry;
  }

  const roof = b.memoriaCalculo.validacaoCoberturaZipada20261124;
  const lift = b.memoriaCalculo.projecaoCumeeirasIcamento20261124;
  const originalFloor = b.itens.find(i => i.id === floorId);
  const avulso = b.itens.find(i => i.codigo === '104314' && i.etapaId === stage && i.quantidade > 0);
  assert.equal(avulso.quantidade, 28.083729);
  assert.equal(originalFloor.codigo, '107276');
  assert.equal(roof.waters.length, 7);
  assert.equal(money(sum(roof.waters, x => x.projection)), 1508.13);
  assert.deepEqual(roof.drainage.map(x => x.length), [50.6, 19]);
  assert.equal(roof.contacts.length, 25);

  const kgM2 = coefficient('92580', '43083');
  const paintAreaM2 = kgM2 / 9.94 * .78;
  make({ id: 'fabeja-r01-cob-tercas', code: 'FABEJA-COB-TERCAS', description: 'Terças metálicas da cobertura com proteção epóxi — provisão', unit: 'M2',
    rows: [...roof.waters.map(w => quantityRow(w.id, `Água ${w.id} · projeção horizontal`, w.projection)),
      quantityRow('perfil-existente', 'Crédito da massa equivalente do perfil U avulso já orçado', avulso.quantidade / kgM2, 'subtract')],
    evidence: roofSource,
    note: 'Estimativa pela trama SINAPI 92580, com 4,3329411 kg de aço por m² projetado e montagem e fixação corrente já incluídas. Dedução de 28,083729 kg equivalentes ao perfil U avulso para evitar reserva dupla pela função ainda indefinida. Pintura estimada pela massa de referência, 9,94 kg/m e superfície desenvolvida de 0,78 m²/m de perfil, com duas faces e enrijecedores de referência. Uma demão epóxi de fundo e duas de acabamento. Validar seções, espaçamentos, apoios, ações de vento e compatibilidade com a zipada antes da contratação.',
    components: [component('92580', 1), component('100728', paintAreaM2), component('100752', paintAreaM2)], ref: 'SINAPI 92580 + 100728 + 100752' });

  make({ id: 'fabeja-r01-cob-calhas', code: '94229', description: 'Calhas metálicas nos dois encontros baixos — provisão', unit: 'M',
    rows: roof.drainage.map((r, idx) => quantityRow(`calha-${idx + 1}`, `Encontro ${r.ids.join(' / ')} · vão geométrico ${r.gap} m`, r.length)),
    evidence: roofSource + ' Descidas AP na H07/09 do Hidrossanitário CFP.',
    note: 'Comprimentos medidos de 50,60 m e 19,00 m. Chapa galvanizada nº 24 com desenvolvimento de referência de 100 cm nos dois encontros. Desenvolver seção, apoios, bocais, extravasores e seção hidráulica no projeto. A composição padrão inclui transporte vertical e execução da calha; bocais e extravasores especiais dependem de detalhe.', ref: '94229' });
  const rufoRows = roof.contacts.map((r, idx) => quantityRow(`${r.roof}-${r.edge}-${idx}`, `Telhado ${r.roof} · aresta ${r.edge} · paredes ${r.walls.join(', ')}`, r.length));
  make({ id: 'fabeja-r01-cob-rufos', code: '94231', description: 'Rufos metálicos na interface entre telhado e alvenaria — provisão', unit: 'M',
    rows: rufoRows, evidence: roofSource,
    note: '232,175569 m de interface inclinada medida em 25 arestas, sem duplicidade de sobreposições. Orçado um rufo por interface como referência, chapa nº 24 com desenvolvimento de 25 cm. Confirmar a distinção entre rufo, contrarufo ou capeamento e os detalhes do sistema zipado.', ref: '94231' });

  const braceRows = roof.waters.map(w => quantityRow(w.id, `Água ${w.id} · dois X · quatro diagonais · vão longitudinal de referência 2,50 m`, 4 * Math.hypot(w.slopeRun, 2.5)));
  const braceLength = sum(braceRows, r => r.values.quantity);
  const diagonalCount = roof.waters.length * 4;
  const bracePlatesKgM = 2 * .08 * .10 * 49.79 * diagonalCount / braceLength;
  const bracePaintM2 = Math.PI * .0127 + 2 * .08 * .10 * 2 * diagonalCount / braceLength;
  const braceWeight = .99 + bracePlatesKgM;
  make({ id: 'fabeja-r01-cob-contravent', code: 'FABEJA-COB-CONTRAVENT', description: 'Contraventamentos metálicos em X no plano das águas — provisão', unit: 'M', rows: braceRows,
    evidence: `${roofSource} Tipologia de barra redonda por analogia com projeto público de Joinville, sem transpor a seção do projeto de referência. ${sources.braces}`,
    note: 'Reserva de dois X por água, um em cada extremidade, quatro diagonais por água. Cada diagonal é a hipotenusa do caimento inclinado com 2,50 m longitudinais estimados. Prevê barra de referência de 1/2 pol., duas chapas de extremidade de 8 × 10 cm, dois parafusos e um esticador por diagonal. Esticador de catálogo ORSE por analogia de custo. Tempos por kg da SINAPI 104314 e pintura epóxi. Detalhar a estabilidade global, conexões e travamentos verticais com o projetista.',
    ref: 'ORSE 8811 e 10899 + SINAPI 104314 e insumos PE', link: sources.braces,
    components: [component('8811', 1), component('10899', diagonalCount / braceLength),
      component('1330', bracePlatesKgM), component('40549', 2 * diagonalCount / braceLength / 100),
      component('88278', coefficient('104314', '88278') * braceWeight), component('88316', coefficient('104314', '88316') * braceWeight),
      component('100728', bracePaintM2), component('100752', bracePaintM2)] });

  const install = lift.groups.map(g => ({ code: g.code, count: g.trusses.length, label: `${g.min} m a menos de ${g.max} m` }));
  assert.equal(sum(install, g => g.count), 62);
  assert.equal(lift.excludedTrusses.length, 2);
  install.push({ code: '92255', count: lift.excludedTrusses.length, label: 'vão inferior a 3 m, referência por analogia' });
  const supportCount = 2 * sum(install, g => g.count);
  const plateKg = .20 * .15 * 49.79;
  const platePaint = 2 * .20 * .15 + 2 * (.20 + .15) * .00635;
  const laborFactor = code => sum(install, g => g.count * coefficient(g.code, code)) / supportCount;
  make({ id: 'fabeja-r01-cob-ligacoes', code: 'FABEJA-COB-LIGACOES', description: 'Ligações de apoio e montagem em campo das treliças — provisão', unit: 'UN',
    rows: install.map((g, idx) => quantityRow(`apoios-${idx}`, `${g.count} treliças, ${g.label} · dois apoios por unidade`, 2 * g.count)),
    evidence: steelSource,
    note: '128 apoios de orçamento, dois por treliça. Uma placa A36 de 20 × 15 cm e espessura de referência de 6,35 mm, com dois chumbadores de 5/8 pol. por apoio como premissa de custo. Mão de obra para posicionar e fixar pela ponderação dos coeficientes das faixas 92255, 92256 e 92257, usando 92255 por analogia para duas menores. Solda pelo consumo por kg da referência 100378 e pintura da placa por área. Exclui guindaste já apropriado e parafusos de terças e clipes da telha já cobertos nas respectivas composições. A chapa, ancoragem e emendas dependem do detalhe executivo.',
    ref: 'SINAPI 92255, 92256, 92257 e 100378 + insumos PE',
    components: [component('1330', plateKg), component('11975', 2), component('88278', laborFactor('88278')),
      component('88316', laborFactor('88316')), component('10997', coefficient('100378', '10997') * plateKg),
      component('100728', platePaint), component('100752', platePaint)] });

  const floorRows = originalFloor.memorialMedicao.rows.map(r => ({ ...r, values: { ...r.values, thickness: 7 } }));
  const concrete = ['90587', '90586', '88316', '88309'].map(code => component(code, coefficient('107276', code)));
  concrete.push(component('1524', coefficient('107276', '1527')));
  const reconstructedC25 = custoComponentes([...concrete.slice(0, -1), component('1527', coefficient('107276', '1527'))]);
  assert.ok(Math.abs(reconstructedC25 - Number(records.get('107276').price_not)) < .05);
  const updatedFloor = make({ id: floorId, code: 'FABEJA-PISO-C20-7CM', description: 'Concretagem de piso sobre solo no térreo, concreto usinado C20, 7 cm',
    unit: 'M3', rows: floorRows, model: 'layer', destination: originalFloor.etapaId,
    evidence: 'CFP27.rvt, área líquida dos 31 ambientes internos do térreo, 1.230,590375 m². Espessura de 7 cm e FCK 20 MPa informados pelo responsável em 25/11/2026.',
    note: 'Piso sobre solo. Volume líquido de 86,141326 m³. CPU recomposta com as tarifas de mão de obra e equipamento e os coeficientes SINAPI 107276, substituindo concreto bombeado C25, código 1527, por C20, código 1524, da mesma base. A brita, a lona, a tela e o contrapiso estão em outras linhas. Verificar método de adensamento, cobrimento e juntas no detalhe do piso de 7 cm. A classificação de fundação depende do projeto estrutural.',
    ref: 'SINAPI 107276 adaptada com substituição 1527 → 1524', components: concrete });
  assert.equal(updatedFloor.quantidade, 86.141326);

  const before = calculateBudget(b);
  const revised = { ...b, updatedAt: new Date().toISOString(), itens: [...b.itens.map(i => i.id === floorId ? updatedFloor : i), ...entries.filter(i => i.id !== floorId)],
    composicoesProprias: [...b.composicoesProprias, ...comps] };
  assertBudgetHierarchy(revised);
  const after = calculateBudget(revised);
  const added = after.items.filter(i => entries.some(x => x.id === i.id)).map(i => ({ id: i.id, code: i.codigo, description: i.descricao,
    quantity: i.quantidade, unit: i.unidade, rate: i.custoUnitario, direct: i.custoDireto, total: i.total }));
  const roofCost = money(sum(added.filter(i => i.id !== floorId), i => i.total));
  const floorBefore = before.items.find(i => i.id === floorId).total;
  const floorAfter = added.find(i => i.id === floorId).total;
  assert.equal(money(after.total - before.total), money(roofCost + floorAfter - floorBefore));
  assert.equal(after.items.filter(i => i.quantidade === 0).length, before.items.filter(i => i.quantidade === 0).length);
  assert.deepEqual(revised.itens.filter(i => i.id !== floorId && !entries.some(e => e.id === i.id)), b.itens.filter(i => i.id !== floorId));
  revised.memoriaCalculo = { ...b.memoriaCalculo, [journal]: { date: '2026-11-25', before: before.total, after: after.total, bdi: b.bdi,
    floorBefore, floorAfter, roofCost, sources, added, entries, compositions: comps, previousFloor: originalFloor,
    geometry: { projected: 1508.13, kgM2, uncreditedRoofArea: avulso.quantidade / kgM2, braceLength, diagonalCount, supportCount } } };
  return revised;
}

async function run(sql) {
  const record = await read(sql, mode === '--apply');
  const payload = decodeAppData(record.value);
  const b = payload.orcamentos.find(x => x.id === budgetId);
  assert.ok(b?.obraId === 'da3v6mk9nhy5' && b.status === 'rascunho' && !budgetIsImmutable(b));
  if (mode === '--verify') {
    const original = JSON.parse(await readFile(backup, 'utf8')).before;
    const expected = await build(sql, original);
    assert.deepEqual(b, { ...expected, updatedAt: b.updatedAt });
    return b.memoriaCalculo[journal];
  }
  if (b.memoriaCalculo[journal]) return b.memoriaCalculo[journal];
  const revised = await build(sql, b);
  if (mode === '--apply') {
    await writeFile(backup, JSON.stringify({ before: b, rowTimestamp: record.updated_at }), { flag: 'wx', mode: 0o600 });
    const next = { ...payload, orcamentos: payload.orcamentos.map(x => x.id === budgetId ? revised : x) };
    const saved = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(saved.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return revised.memoriaCalculo[journal];
}

try {
  console.log(JSON.stringify(mode === '--apply' ? await db.begin(run) : await run(db), null, 2));
} finally {
  await db.end();
}
