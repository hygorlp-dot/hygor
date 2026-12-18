import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, folder] = process.argv.slice(2);
assert.ok(folder && ['--dry-run', '--apply'].includes(mode));
const read = async name => JSON.parse(await readFile(join(folder, name), 'utf8'));
const [catalogue, sp] = await Promise.all([read('catalogo-todas.json'), read('cp-sinapi-sp.json')]);
const company = 'arcd', key = 'arced_ponto_v1__orcamentos', id = '01629a6b3cec';
const memoryKey = 'auditoriaFontesPropriasR0220261126';
const sinapi = 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
const orse = 'https://orse.cehop.se.gov.br/';
const referenceKey = (source, code, type) => [source, code, type].join('|');
const official = new Map();
for (const [type, rows] of [['COMPOSICAO', catalogue.items], ['INSUMO', catalogue.inputs]]) {
  for (const row of rows) official.set(referenceKey(row.source, row.code, type), row);
}
const notes = new Map([
  ['CP-001', 'Estágio com bolsa, transporte e seguro. As bases consultadas não contêm componentes específicos. Salário de cargo CLT tem regime distinto.'],
  ['CP-007', 'O SINAPI 135 cobre a camada semiflexível. Não foi identificado insumo equivalente à camada flexível com fibras de 4,50 kg/m², ainda sujeita à definição do sistema dos reservatórios.'],
  ['CP-011', 'ORSE 13818 é relé de nível. Não comprova a alternância automática de duas bombas prevista no orçamento.'],
  ['CP-051', 'A chapa ORSE 13482 tem mesma espessura nominal, mas perfil trapezoidal e outra fixação. Falta referência da face zipada contínua para a inclinação de 3,58%.'],
  ['CP-071', 'O SINAPI 43199 tem 48.000 BTU/h, ciclo frio e quatro vias, com compressor on/off. O orçamento especifica inverter.'],
  ['CP-072', 'O SINAPI 43198 tem 36.000 BTU/h, ciclo frio e quatro vias, com compressor on/off. O orçamento especifica inverter.'],
  ['CP-073', 'O SINAPI 43200 tem 60.000 BTU/h, ciclo frio e quatro vias, com compressor on/off. O orçamento especifica inverter.'],
  ['CP-077', 'Não foi encontrada caixa equivalente a 480 m³/h com filtragem G4+M5. ORSE 10766 tem 3.000 m³/h, 20 mmca e filtro F4.'],
  ['CP-078', 'ORSE 10313 tem 2.000 m³/h, 20 mmca e filtro G4. Não comprova a vazão, a pressão e a filtragem G4+M5 da caixa de 1.500 m³/h.'],
  ['CP-079', 'ORSE 11574 tem quatro vias e registro, tamanho 9. A referência anterior era tamanho 04. Falta comprovar as dimensões e a equivalência para os 48 pontos.'],
  ['CP-080', 'A tela consta no ORSE 9571. As grelhas ORSE 12178/12179 são saídas de 100/150 mm com caixa adaptadora, distintas da veneziana externa de 400 × 400 mm.'],
]);
const adaptations = new Map(Object.entries({
  'ORSE|8348': ['3817', 1.02],
  'ORSE|4005': ['3818', 1.02],
  'ORSE|9204': ['6548', 1.02],
  'ORSE|7916': ['4117', 1.02],
  'ORSE|8071': ['4119', 1.02],
  'ORSE|12884': ['13651', 1],
  'SINAPI|87775': ['87292', 0.0314, 'COMPOSICAO'],
  'SINAPI|87792': ['87292', 0.0293, 'COMPOSICAO'],
  'SINAPI|94213': ['11029', 4.15],
}));
const money = value => Math.round((value + Number.EPSILON) * 100) / 100;
function sourceUrl({ fonte, codigo, tipoItem }) {
  if (fonte === 'SINAPI') return sinapi;
  if (tipoItem === 'INSUMO') return orse;
  return `${orse}composicao.asp?font_sg_fonte=ORSE&peri_nr_ano=2026&peri_nr_mes=6&peri_nr_ordem=1&serv_nr_codigo=${codigo}`;
}
function verify(comp, item) {
  if (!['ORSE', 'SINAPI'].includes(item.fonte)) {
    assert.ok(notes.has(comp.codigo), `Fonte externa sem análise: ${comp.codigo}`);
    return { ...item, priceEvidenceStatus: 'Fora de ORSE/SINAPI', priceEvidence: notes.get(comp.codigo) };
  }
  const row = official.get(referenceKey(item.fonte, item.codigo, item.tipoItem));
  let evidence = 'Preço conferido na base publicada.';
  if (row?.price_not == null && item.fonte === 'SINAPI' && item.uf === 'SP') {
    assert.equal(item.precoUnit, sp[item.codigo].rate);
    evidence = `SINAPI_Referência_2026_07.xlsx, aba ISD, célula ${sp[item.codigo].cell}. Preço em SP, campo de PE sem preço.`;
  } else if (row?.price_not != null && Math.abs(Number(row.price_not) - item.precoUnit) <= 1e-6) {
    assert.ok(item.fonte !== 'SINAPI' || item.uf === 'PE');
  } else {
    const [deductCode, coefficient, type = 'INSUMO'] = adaptations.get(`${item.fonte}|${item.codigo}`);
    const deduction = official.get(referenceKey(item.fonte, deductCode, type));
    assert.ok(row?.price_not != null && deduction?.price_not != null);
    const balance = Number(row.price_not) - coefficient * Number(deduction.price_not);
    assert.ok(Math.min(Math.abs(balance - item.precoUnit), Math.abs(money(balance) - item.precoUnit)) <= 1e-6,
      `Saldo divergente: ${comp.codigo} ${item.codigo}`);
    evidence = `Saldo ${item.codigo} = ${Number(row.price_not)} − ${coefficient} × ${Number(deduction.price_not)} (código ${deductCode}).`;
  }
  const reference = { ...item, dataBase: item.fonte === 'SINAPI' ? '2026-07' : '2026-06',
    uf: item.fonte === 'SINAPI' ? item.uf : 'SE', priceEvidenceStatus: 'Conferido', priceEvidence: evidence };
  return { ...reference, detailUrl: sourceUrl(reference) };
}

const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
async function load(sql, lock = false) {
  const rows = await sql`select value from public.company_app_data where company_id=${company} and key=${key}
    ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return decodeAppData(rows[0].value);
}
async function run(sql) {
  const data = await load(sql, mode === '--apply');
  const budget = data.orcamentos.find(item => item.id === id);
  assert.ok(budget?.versionNumber === 2 && budget.obraId === 'da3v6mk9nhy5' &&
    budget.status === 'rascunho' && !budgetIsImmutable(budget));
  if (budget.memoriaCalculo[memoryKey]) return budget.memoriaCalculo[memoryKey].publico;
  const before = calculateBudget(budget);
  assert.equal(before.qtdItens, 410);
  assert.equal(before.total, 7092263.33);
  assert.equal(budget.composicoesProprias.length, 87);
  const old = new Map(budget.composicoesProprias.map(comp => [comp.codigo, comp]));
  const replacements = new Map();
  const compositions = budget.composicoesProprias.map(comp => {
    let next = comp;
    if (comp.codigo === 'CP-013') {
      const [previous] = comp.itens;
      assert.equal(comp.itens.length, 1);
      assert.equal(previous.codigo, '1000055U');
      const published = official.get(referenceKey('ORSE', '5207', 'INSUMO'));
      assert.equal(Number(published.price_not), 79.9);
      const item = { ...previous, fonte: 'ORSE', codigo: '5207', descricao: published.description,
        unidade: published.unit.toUpperCase(), precoUnit: Number(published.price_not), dataBase: '2026-06', uf: 'SE' };
      replacements.set(comp.codigo, { previous, item, note: 'Substituído o preço COMPESA pelo insumo ORSE 5207, caixa plástica de proteção de hidrômetro com tampa articulada, somente fornecimento. Quantidade de 1 unidade.' });
      next = { ...comp, origemCodigo: 'ORSE 5207', origemDataBase: '2026-06', origemUf: 'SE', itens: [item] };
    }
    return { ...next, itens: next.itens.map(item => verify(next, item)) };
  });
  const byCode = new Map(compositions.map(comp => [comp.codigo, comp]));
  const items = budget.itens.map(item => {
    if (item.tipo !== 'item' || item.fonte !== 'PRÓPRIA') return item;
    const components = byCode.get(item.codigo).itens;
    const serialized = JSON.parse(item.composicao);
    assert.deepEqual(serialized, old.get(item.codigo).itens, item.codigo);
    const replacement = replacements.get(item.codigo);
    const price = replacement ? money(components.reduce((sum, piece) => sum + piece.coeficiente * piece.precoUnit, 0)) : item.precoUnit;
    const next = { ...item, composicao: JSON.stringify(components), precoUnit: price };
    const note = replacement?.note ?? notes.get(item.codigo);
    if (note) {
      const prefix = replacement ? 'Auditoria ORSE/SINAPI de 26/11/2026.' :
        'PENDÊNCIA ORSE/SINAPI de 26/11/2026. Preço anterior mantido provisoriamente no total.';
      next.memorialMedicao = { ...item.memorialMedicao,
        note: [prefix, note, item.memorialMedicao?.note ? `Histórico: ${item.memorialMedicao.note}` : ''].filter(Boolean).join(' ') };
      if (replacement) {
        Object.assign(next, { baseData: components[0].dataBase, baseUf: components[0].uf,
          detailUrl: components[0].detailUrl, precoRef: price });
        next.memorialMedicao.source = 'ORSE SE 06/2026 · insumo 5207';
      }
      next.memorialMedicao.signature = itemMemorySignature(next);
    }
    return next;
  });
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens: items, composicoesProprias: compositions };
  const after = calculateBudget(revised);
  const metrics = line => [line.id, line.codigo, line.descricao, line.etapaId, line.quantidade, line.unidade, line.bdiEfetivo];
  assert.deepEqual(after.items.map(metrics), before.items.map(metrics));
  for (const [index, item] of after.items.entries()) {
    if (!replacements.has(item.codigo)) assert.equal(item.totalCentavos, before.items[index].totalCentavos);
  }
  const rows = compositions.flatMap(comp => comp.itens.map(item => ({
    cpu: comp.codigo, code: item.codigo, type: item.tipoItem, description: item.descricao, source: item.fonte,
    region: item.uf, date: item.dataBase, price: item.precoUnit, coefficient: item.coeficiente, unit: item.unidade,
    url: item.detailUrl || '', status: item.priceEvidenceStatus, evidence: item.priceEvidence,
  })));
  const pending = [...notes].map(([code, note]) => {
    const lines = after.items.filter(item => item.codigo === code && item.fonte === 'PRÓPRIA');
    return { code, description: byCode.get(code).descricao, note, quantity: lines.reduce((sum, line) => sum + line.quantidade, 0),
      unit: byCode.get(code).unidade, lineTotal: lines.reduce((sum, line) => sum + line.totalCentavos, 0) / 100 };
  });
  const changes = [...replacements].map(([code, replacement]) => {
    const prior = before.items.find(item => item.codigo === code && item.fonte === 'PRÓPRIA');
    const next = after.items.find(item => item.id === prior.id);
    return { code, id: next.id, before: prior.custoUnitario, after: next.custoUnitario,
      delta: (next.totalCentavos - prior.totalCentavos) / 100, note: replacement.note };
  });
  assert.equal(Math.round(changes.reduce((sum, change) => sum + change.delta, 0) * 100), after.totalCentavos - before.totalCentavos);
  assert.equal(rows.length, 257);
  assert.equal(rows.filter(row => row.status === 'Fora de ORSE/SINAPI').length, 15);
  const publico = { date: '2026-11-26', before: before.total, total: after.total, count: compositions.length,
    countAuditedComponents: rows.length, countApprovedComponents: rows.filter(row => row.status === 'Conferido').length,
    changes, pending, rows };
  revised.memoriaCalculo = { ...budget.memoriaCalculo, [memoryKey]: { publico } };
  if (mode === '--apply') {
    await writeFile(join(folder, `antes-fontes-cp-${randomUUID()}.json`), JSON.stringify(budget), { flag: 'wx' });
    const next = { ...data, orcamentos: data.orcamentos.map(item => item.id === id ? revised : item) };
    const affected = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(affected.length, 1);
    assert.deepEqual(await load(sql), next);
  }
  return publico;
}
try {
  const report = mode === '--apply' ? await db.begin(run) : await run(db);
  if (mode === '--apply') {
    const saved = (await load(db)).orcamentos.find(item => item.id === id);
    assert.deepEqual(saved.memoriaCalculo[memoryKey].publico, report);
    assert.equal(calculateBudget(saved).total, report.total);
  }
  await writeFile(join(folder, `auditoria-fontes-cp-${mode.slice(2)}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, rows: undefined }));
} finally {
  await db.end();
}
