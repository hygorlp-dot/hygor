import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { custoComponentes } from '../../src/domains/orcamentos/composition-search.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, evidenceDir] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply'].includes(mode) && evidenceDir);
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const auditKey = 'reservatoriosPrecosOficiais20261125';
const PE = '0988a487-3678-4dd2-a607-917b97cf8e93';
const SE = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const tankId = 'pjknqk85og6g';
const panelId = 'fabeja-r01-frentes-recalque';
const relayPublished = 223.21;
const relaySourceBdi = .2032;
const relayDirect = relayPublished / (1 + relaySourceBdi);
const sources = {
  SINAPI: 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx',
  ORSE: 'https://orse.cehop.se.gov.br/',
  PNCP: 'https://pncp.gov.br/app/editais/46710422000151/2026/1234',
  PNCPResult: 'https://pncp.gov.br/api/pncp/v1/orgaos/46710422000151/compras/2026/1234/itens/33/resultados',
  DPESP: 'https://www.defensoria.sp.def.br/documents/20122/0/CE-90002-2026-ANEXO%2B15.1.pdf/66837876-3fd0-d544-67d2-3642b41abf7a?download=true&t=1776018525680&version=1.0#page=3',
};
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const money = v => Math.round((v + Number.EPSILON) * 100) / 100;
const baseKey = (id, code) => `${id}:${code}`;

async function read(sql, lock = false) {
  const r = await sql`select value,updated_at from public.company_app_data where company_id=${company}
    and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(r.length, 1);
  return r[0];
}

async function officialItem(file) {
  return JSON.parse(await readFile(join(evidenceDir, file), 'utf8'));
}

async function build(sql, b) {
  const [item, result] = await Promise.all([officialItem('pncp-argamassa-item-33.json'), officialItem('pncp-argamassa-resultado-33.json')]);
  assert.equal(item.numeroItem, 33);
  assert.match(item.descricao, /18 KG.*VIAPLUS 7000/i);
  const winner = result.find(x => x.numeroItem === 33 && x.ordemClassificacaoSrp === 1);
  assert.equal(winner.numeroControlePNCPCompra, '46710422000151-1-001234/2026');
  assert.equal(winner.valorUnitarioHomologado, 171.71);
  assert.equal(winner.dataResultado, '2026-10-13');
  const [services, inputs, analytic] = await Promise.all([
    sql`select base_id,code,description,unit,price_not from public.budget_reference_items where company_id=${company}
      and base_id=${PE} and code in ('88270','88243','88264','88247')`,
    sql`select base_id,code,description,unit,price_not from public.budget_reference_inputs where company_id=${company}
      and ((base_id=${PE} and code in ('135','4030','1612','7588','1014')) or
        (base_id=${SE} and code in ('14928','11936','13864','12405','4863','11432','3006')))`,
    sql`select item_code,coefficient from public.budget_reference_components where company_id=${company}
      and base_id=${PE} and composition_code='98556'`,
  ]);
  assert.equal(services.length, 4);
  assert.equal(inputs.length, 12);
  const coefficients = Object.fromEntries(analytic.map(r => [r.item_code, Number(r.coefficient)]));
  assert.deepEqual(['88270', '88243', '4030', '135'].map(k => coefficients[k]), [.9881, .2228, 1.3513, 4.6154]);
  const cost = new Map([...services.map(x => [baseKey(x.base_id, x.code), { ...x, type: 'COMPOSICAO' }]),
    ...inputs.map(x => [baseKey(x.base_id, x.code), { ...x, type: 'INSUMO' }])]);
  const part = (base, ref, qty) => {
    const v = cost.get(baseKey(base, ref));
    assert.ok(v && Number(v.price_not) > 0);
    return { id: `res-${base === PE ? 'pe' : 'se'}-${ref}`, fonte: base === PE ? 'SINAPI' : 'ORSE', tipoItem: v.type,
      codigo: ref, descricao: v.description, unidade: v.unit.toUpperCase(), coeficiente: qty, precoUnit: Number(v.price_not),
      dataBase: base === PE ? '2026-07' : '2026-06', uf: base === PE ? 'PE' : 'SE' };
  };
  const external = (id, origin, ref, description, unit, coef, price, date, link) => ({ id, fonte: origin, tipoItem: 'INSUMO',
    codigo: ref, descricao: description, unidade: unit, coeficiente: coef, precoUnit: price, dataBase: date, uf: 'SP', detailUrl: link });
  const plans = [
    { id: tankId, expected: [92, 123.69], url: sources.PNCP, reference: 'SINAPI 98556 e I-135 + PNCP Ituverava 046/2026, item 33',
      note: 'H01/09 e Hidrossanitário.rvt, reservatórios 25435830 e 25453238. Área de pisos e paredes internos mantida em 92,00 m². Adotados os coeficientes da SINAPI 98556 para mão de obra e véu. Mantidos os consumos de referência de 2,00 kg/m² de argamassa semiflexível na base e 4,50 kg/m² de argamassa flexível com fibras na camada superior. Material flexível convertido de R$ 171,71 por embalagem de 18 kg, resultado homologado em 13/10/2026, item 33, Ituverava/SP. A compra de outra praça serve de referência nominal de preço. O preparo de superfícies consta em rubrica própria. Validar a aptidão dos produtos para contato com água potável e o sistema completo de impermeabilização.',
      parts: [part(PE, '88270', coefficients['88270']), part(PE, '88243', coefficients['88243']), part(PE, '4030', coefficients['4030']),
        part(PE, '135', 2), external('res-pncp-33', 'PNCP · Ituverava/SP', '046/2026 · 33', 'Argamassa flexível com fibras, embalagem de 18 kg',
          'KG', 4.5, winner.valorUnitarioHomologado / 18, '2026-10', sources.PNCPResult)] },
    { id: panelId, expected: [2, 1365.24], url: sources.DPESP, reference: 'SINAPI PE + ORSE SE + DPE-SP CE 90002/2026 Anexo 15.1, CPU 417023',
      note: 'H04/09, detalhes 4 a 9. Dois painéis, um por par de motobombas de ¾ CV monofásicas. CPU de fornecimento, montagem e teste, com caixa, dois dispositivos de proteção de motor, dois contatores, um relé de alternância, dois sensores de nível de referência, seletora, sinalização, bornes, trilho, canaleta, cablagem interna e 2 h por profissional. O relé de alternância 220 V/5 A usa a DPE-SP, CE 90002/2026, anexo 15.1, p. 3, código 417023. O valor publicado de R$ 223,21 inclui BDI de 20,32%. O custo de referência foi calculado por 223,21 ÷ 1,2032, com cálculo interno sem arredondamento prévio. Confirmar correntes, faixas de proteção, alimentação, sensores e intertravamento no diagrama executivo do recalque. A composição cobre somente o comando local das bombas.',
      parts: [part(SE, '14928', 1), part(SE, '11936', 2), part(PE, '1612', 2),
        external('res-dpesp-417023', 'DPE-SP', '417023', 'Relé de alternância para duas bombas, referência 220 V/5 A. R$ 223,21 publicado ÷ 1,2032.', 'UN', 1, relayDirect, '2026-04', sources.DPESP),
        part(PE, '7588', 2), part(SE, '13864', 1), part(SE, '12405', 2), part(SE, '4863', 8), part(SE, '11432', 1),
        part(SE, '3006', .5), part(PE, '1014', 6), part(PE, '88264', 2), part(PE, '88247', 2)] },
  ];
  const replacements = new Map();
  const newComps = [];
  const previous = calculateBudget(b);
  for (const p of plans) {
    const old = b.itens.find(i => i.id === p.id);
    assert.deepEqual([old.quantidade, old.precoUnit], p.expected);
    assert.ok(!b.composicoesProprias.some(c => c.codigo === old.codigo));
    const rate = money(custoComponentes(p.parts));
    const entry = { ...old, fonte: 'PRÓPRIA', precoUnit: rate, precoRef: rate, composicao: JSON.stringify(p.parts),
      baseData: '2026-07', baseUf: 'PE', detailUrl: p.url };
    const memory = { ...old.memorialMedicao, signature: itemMemorySignature(entry), note: `${p.note} ${p.url}`,
      source: p.id === tankId ? 'H01/09 e Hidrossanitário.rvt · áreas internas dos reservatórios inferiores' : 'H04/09, detalhes 4 a 9 · dois conjuntos de recalque' };
    const measure = calculateItemMemory(memory, entry.unidade);
    assert.ok(measure.valid && Math.abs(measure.total - entry.quantidade) < .001);
    replacements.set(old.id, { ...entry, memorialMedicao: memory });
    newComps.push({ id: `cpu-${old.id}`, codigo: old.codigo, descricao: old.descricao, unidade: old.unidade, origemFonte: 'PRÓPRIA',
      origemCodigo: p.reference, origemDataBase: '2026-07', origemUf: 'PE', itens: p.parts });
  }
  const revised = { ...b, updatedAt: new Date().toISOString(), itens: b.itens.map(i => replacements.get(i.id) ?? i),
    composicoesProprias: [...b.composicoesProprias, ...newComps] };
  assertBudgetHierarchy(revised);
  const after = calculateBudget(revised);
  assert.deepEqual(after.items.filter(i => !replacements.has(i.id)), previous.items.filter(i => !replacements.has(i.id)));
  assert.equal(after.qtdItens, previous.qtdItens);
  assert.ok(after.items.every(i => i.quantidade > 0 && i.custoUnitario > 0));
  const results = plans.map(p => {
    const was = previous.items.find(i => i.id === p.id);
    const now = after.items.find(i => i.id === p.id);
    return { id: p.id, code: now.codigo, name: now.descricao, quantity: now.quantidade, unit: now.unidade,
      previous: was.custoUnitario, current: now.custoUnitario, direct: now.custoDireto, total: now.total,
      reference: p.reference, note: p.note, deltaCents: now.totalCentavos - was.totalCentavos };
  });
  assert.equal(after.totalCentavos - previous.totalCentavos, results.reduce((n, r) => n + r.deltaCents, 0));
  revised.memoriaCalculo = { ...b.memoriaCalculo, [auditKey]: { date: '2026-11-25', before: previous.total, total: after.total,
    results, sources, relayWithoutSourceBdi: { published: relayPublished, bdi: relaySourceBdi, direct: relayDirect },
    original: b.itens.filter(i => replacements.has(i.id)) } };
  return revised;
}

async function run(sql) {
  const record = await read(sql, mode === '--apply');
  const payload = decodeAppData(record.value);
  const b = payload.orcamentos.find(i => i.id === budgetId);
  assert.ok(b?.obraId === 'da3v6mk9nhy5' && b.status === 'rascunho' && !budgetIsImmutable(b));
  const saved = b.memoriaCalculo[auditKey];
  if (saved?.relayWithoutSourceBdi) return b;
  assert.equal(b.memoriaCalculo.seisPrecosFontesOficiais20261125.results.length, 6);
  let original = b;
  if (saved) {
    const priorItems = new Map(saved.original.map(x => [x.id, x]));
    const priorCodes = new Set(saved.original.map(x => x.codigo));
    assert.deepEqual([...priorItems.keys()].sort(), [tankId, panelId].sort());
    original = { ...b, itens: b.itens.map(i => priorItems.get(i.id) ?? i), composicoesProprias: b.composicoesProprias.filter(c => !priorCodes.has(c.codigo)) };
    assert.equal(calculateBudget(original).total, saved.before);
  }
  const revised = await build(sql, original);
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-reservatorios-precos-antes-${randomUUID()}.json`), JSON.stringify({ before: b, rowTimestamp: record.updated_at }), { flag: 'wx' });
    const next = { ...payload, orcamentos: payload.orcamentos.map(i => i.id === budgetId ? revised : i) };
    const result = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(result.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return revised;
}

try {
  const b = mode === '--apply' ? await db.begin(run) : await run(db);
  if (mode === '--apply') assert.deepEqual(decodeAppData((await read(db)).value).orcamentos.find(i => i.id === budgetId), b);
  const { original, ...audit } = b.memoriaCalculo[auditKey];
  console.log(JSON.stringify({ mode, ...audit }, null, 2));
} finally {
  await db.end();
}
