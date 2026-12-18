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
const catalogue = JSON.parse(await readFile(join(folder, 'catalogo-todas.json'), 'utf8'));
const company = 'arcd', key = 'arced_ponto_v1__orcamentos', id = '01629a6b3cec';
const auditKey = 'auditoriaFontesPropriasR0220261126';
const rebuildKey = 'montagemFontesPropriasR0220261126';
const sinapi = 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
const orse = 'https://orse.cehop.se.gov.br/';
const sources = new Map();
for (const [type, rows] of [['INSUMO', catalogue.inputs], ['COMPOSICAO', catalogue.items]]) {
  for (const row of rows) sources.set([row.source, row.code, type].join('/'), row);
}
const lookup = (source, code, type = 'INSUMO') => {
  const row = sources.get([source, code, type].join('/'));
  assert.ok(row?.price_not != null && +row.price_not > 0, [source, code, type].join('/'));
  return row;
};
const rate = (source, code, type) => +lookup(source, code, type).price_not;
const round = number => Math.round((number + Number.EPSILON) * 100) / 100;
const ref = (source, code, quantity, evidence, type = 'INSUMO', balance = null) =>
  ({ source, code, quantity, evidence, type, balance });
const s = (code, quantity, evidence, type) => ref('SINAPI', code, quantity, evidence, type);
const o = (code, quantity, evidence, type) => ref('ORSE', code, quantity, evidence, type);
const spec = (reference, note, newParts) => ({ reference, note, newParts });
function cassette(cassetteCode, inverterCode, fixedCode, capacity, differentialCapacity = capacity) {
  const fixed = rate('SINAPI', fixedCode), inverter = rate('SINAPI', inverterCode);
  const base = rate('SINAPI', cassetteCode);
  const differential = round(inverter - fixed);
  assert.ok(differential > 0);
  const adjustment = differentialCapacity === capacity ? 'mesma capacidade' : 'capacidade de 48.000 BTU/h, a mais próxima com par de preços';
  const evidence = `Adicional inverter de ${differential.toFixed(2)} = ${inverter.toFixed(2)} (SINAPI ${inverterCode}) − ${fixed.toFixed(2)} (SINAPI ${fixedCode}), piso-teto frio, ${adjustment}. Coeficiente econômico = 1 + adicional / ${base.toFixed(2)}.`;
  return spec(
    `SINAPI ${cassetteCode} + diferencial ${inverterCode}/${fixedCode}`,
    `Preço-base de cassete frio de quatro vias ${capacity} BTU/h, acrescido do diferencial inverter observado no par piso-teto. ${evidence} A montagem, os suportes e o içamento previstos mantêm os coeficientes vigentes. Confirmar o preço final de cassete inverter dessa capacidade. O fator multiplica o preço, e a quantidade física segue em uma máquina por unidade orçamentária.`,
    [s(cassetteCode, 1 + differential / base, evidence)]);
}
function fan(fanCode, capacity, fanCapacity) {
  const packagePrice = rate('ORSE', '10766', 'COMPOSICAO'), equipment = rate('ORSE', '11577');
  const balance = round(packagePrice - equipment);
  assert.equal(balance, 23.54);
  return spec(`ORSE ${fanCode} + 7222 + saldo 10766`,
    `Caixa de ${capacity} m³/h. Preço montado com um ventilador de referência de ${fanCapacity} m³/h, dois módulos de caixa de filtro (um coeficiente para cada estágio de filtragem do orçamento) e saldo de instalação do ORSE 10766 descontado seu equipamento. Vazão, pressão e classes G4+M5 do orçamento permanecem. O ORSE 7222 precifica a ordem de grandeza de cada estágio e publica filtro F3; a classe de desempenho e o esforço de montagem ficam sujeitos a aceite técnico.`,
    [o(fanCode, 1, 'Referência de custo do ventilador centrífugo de capacidade próxima.'),
      o('7222', 1, 'Analogia de custo da caixa do primeiro estágio G4, usando módulo F3 de referência.'),
      o('7222', 1, 'Analogia de custo da caixa do segundo estágio M5, usando módulo F3 de referência.'),
      ref('ORSE', '10766', 1, `Saldo de montagem: ${packagePrice} − ${equipment} do insumo ORSE 11577.`, 'COMPOSICAO', balance)]);
}
const difusorLabor = round(rate('ORSE', '9845', 'COMPOSICAO') - rate('ORSE', '10269'));
assert.equal(difusorLabor, 3.14);
const definitions = new Map([
  ['CP-001', spec('SINAPI 532 + ORSE 2378 e 10362',
    'Provisão de custo do posto de estágio supervisionado: 30 h/semana × 52/12 = 130 h/mês, referenciadas pela hora de assistente de engenharia. Transporte de 2 viagens/dia × 5 dias/semana × 52/12 = 43,333 viagens/mês; seguro de grupo por pessoa-mês. A hora de assistente é referência de preço e requer validação da bolsa efetiva do estágio.',
    [s('532', 130, '30 h/semana × 52/12. Hora publicada de apoio técnico como referência de custo da bolsa.'),
      o('2378', 2 * 5 * 52 / 12, 'Duas viagens × cinco dias × 52/12 por mês.'),
      o('10362', 1, 'Provisão de uma cobertura individual por mês pelo referencial de seguro de grupo.')])],
  ['CP-007', spec('SINAPI 98556 e insumo 135',
    'Preservados 92 m², consumos de 2,00 e 4,50 kg/m², véu e equipe. A camada flexível com fibras recebe referência de preço por kg da argamassa polimérica bicomponente SINAPI 135. A definição do sistema para água potável, a camada flexível e o ensaio de estanqueidade permanecem sujeitos à validação do projeto.',
    [s('135', 4.5, 'Preço por kg por analogia para a camada flexível com fibras; a descrição publicada do insumo é semiflexível.')])],
  ['CP-011', spec('ORSE 12786 + parcelas do painel vigente',
    'Um controlador lógico programável ORSE 12786 como referência de custo da função de alternância por par de bombas. Gabinete, contatores, proteção, cabos e montagem mantêm os coeficientes da revisão anterior. Confirmar o diagrama do painel, a implementação e a necessidade de fonte e interfaces conforme dispositivo especificado.',
    [o('12786', 1, 'Controlador programável como referência de custo para a função de alternância; preserva o escopo funcional do painel.')])],
  ['CP-051', spec('ORSE 13482 + parcelas vigentes de montagem',
    'Face superior zipada contínua de 0,65 mm. Adotado o preço por m² de chapa galvalume conformada ORSE 13482 pela espessura e família do material, com o coeficiente orçado de 1,160742885977397 m² de insumo por m² de projeção. Perfil TP40 e fixação diferem do sistema zipado. As parcelas existentes de montagem, face inferior, lã e separadores foram preservadas. Confirmar a representatividade do preço da conformação, dos clipes e das juntas zipadas.',
    [o('13482', 1.160742885977397, 'Chapa galvalume conformada 0,65 mm como referência de preço da face superior. Inclinação de 3,58%, geometria e fixação do projeto preservadas.')])],
  ['CP-071', cassette('43199', '42420', '43188', 48000)],
  ['CP-072', cassette('43198', '42419', '43187', 36000)],
  ['CP-073', cassette('43200', '42420', '43188', 60000, 48000)],
  ['CP-077', fan('9042', '480', '560')],
  ['CP-078', fan('8539', '1.500', '1.500')],
  ['CP-079', spec('ORSE 11574 + saldo 9845',
    'Um difusor de quatro vias com registro ORSE 11574, tamanho 9, como referência do fornecimento, mais o saldo de montagem da grelha com registro ORSE 9845. Permanecem os 48 difusores do projeto. Confirmar dimensões, vazão e equivalência de custo com o tamanho previsto.',
    [o('11574', 1, 'Preço do difusor quadrado de quatro vias com registro. Diferença de tamanho por validar.'),
      ref('ORSE', '9845', 1, 'Saldo para instalação de grelha com registro: 85,53 − 82,39 do insumo ORSE 10269.', 'COMPOSICAO', difusorLabor)])],
  ['CP-080', spec('ORSE 9360 e 9571 + SINAPI 88315/88251',
    'Veneziana externa de 400 × 400 mm: 0,40 × 0,40 = 0,16 m² de referência de aletas em alumínio dobrado ORSE 9360, 0,16 m² de tela já prevista, e 0,25 h de serralheiro mais 0,25 h de ajudante por unidade para fixação, como premissa orçamentária. Confirmar perfis, acabamento e produtividade da peça especificada.',
    [o('9360', .16, 'Referência de custo das aletas em alumínio dobrado. Área nominal de 0,16 m².'),
      s('88315', .25, 'Premissa de fixação de 15 minutos por unidade.', 'COMPOSICAO'),
      s('88251', .25, 'Premissa de apoio de 15 minutos por unidade.', 'COMPOSICAO')])],
]);

function makePart(part, code, index) {
  const published = lookup(part.source, part.code, part.type);
  const isOrse = part.source === 'ORSE';
  return { id: `${code.toLowerCase()}-orse-sinapi-${index + 1}`, fonte: part.source, tipoItem: part.type,
    codigo: part.code, descricao: published.description, unidade: published.unit, coeficiente: part.quantity,
    precoUnit: part.balance ?? +published.price_not, dataBase: isOrse ? '2026-06' : '2026-07',
    uf: isOrse ? 'SE' : 'PE',
    detailUrl: isOrse && part.type === 'COMPOSICAO' ?
      `${orse}composicao.asp?font_sg_fonte=ORSE&peri_nr_ano=2026&peri_nr_mes=6&peri_nr_ordem=1&serv_nr_codigo=${part.code}` : isOrse ? orse : sinapi,
    priceEvidenceStatus: 'Preço por analogia', priceEvidence: part.evidence };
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
  const budget = data.orcamentos.find(row => row.id === id);
  assert.ok(budget?.versionNumber === 2 && budget.obraId === 'da3v6mk9nhy5' &&
    budget.status === 'rascunho' && !budgetIsImmutable(budget));
  if (budget.memoriaCalculo[rebuildKey]) return budget.memoriaCalculo[rebuildKey].publico;
  const prior = budget.memoriaCalculo[auditKey].publico;
  const before = calculateBudget(budget);
  assert.equal(before.total, prior.total);
  assert.equal(before.qtdItens, 410);
  assert.deepEqual([...definitions.keys()], prior.pending.map(row => row.code));
  const usable = piece => ['ORSE', 'SINAPI'].includes(piece.fonte);
  const compositions = budget.composicoesProprias.map(comp => {
    const definition = definitions.get(comp.codigo);
    if (!definition) return comp;
    const substitutions = definition.newParts.map((part, index) => makePart(part, comp.codigo, index));
    const pieces = [];
    for (const piece of comp.itens) {
      if (usable(piece)) pieces.push(piece);
      else if (substitutions.length) pieces.push(...substitutions.splice(0));
    }
    assert.equal(substitutions.length, 0);
    assert.ok(pieces.every(usable));
    return { ...comp, origemCodigo: definition.reference, origemDataBase: '2026-07', origemUf: 'PE/SE', itens: pieces };
  });
  assert.ok(compositions.flatMap(comp => comp.itens).every(usable));
  const byCode = new Map(compositions.map(comp => [comp.codigo, comp]));
  const items = budget.itens.map(item => {
    const definition = definitions.get(item.codigo);
    if (!definition || item.fonte !== 'PRÓPRIA' || item.tipo !== 'item') return item;
    const pieces = byCode.get(item.codigo).itens;
    const price = round(pieces.reduce((sum, piece) => sum + piece.coeficiente * piece.precoUnit, 0));
    assert.ok(price > 0);
    const next = { ...item, precoUnit: price, precoRef: price, composicao: JSON.stringify(pieces),
      detailUrl: pieces.find(piece => piece.priceEvidenceStatus === 'Preço por analogia').detailUrl,
      memorialMedicao: { ...item.memorialMedicao, source: definition.reference,
        note: `Memória de preço ORSE/SINAPI · 26/11/2026. ${definition.note} A composição usa exclusivamente ORSE e SINAPI e permanece sujeita a aceite técnico das analogias.` } };
    next.memorialMedicao.signature = itemMemorySignature(next);
    return next;
  });
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens: items, composicoesProprias: compositions };
  const after = calculateBudget(revised);
  const design = i => [i.id, i.etapaId, i.codigo, i.descricao, i.quantidade, i.unidade, i.bdiEfetivo];
  assert.deepEqual(after.items.map(design), before.items.map(design));
  const changes = [];
  for (const [index, item] of after.items.entries()) {
    const previous = before.items[index];
    const definition = item.fonte === 'PRÓPRIA' && definitions.get(item.codigo);
    if (definition) {
      changes.push({ code: item.codigo, id: item.id, description: item.descricao, quantity: item.quantidade, unit: item.unidade,
        before: previous.custoUnitario, after: item.custoUnitario, delta: (item.totalCentavos - previous.totalCentavos) / 100,
        lineTotal: item.total, reference: definition.reference, note: definition.note });
    } else assert.equal(item.totalCentavos, previous.totalCentavos);
  }
  assert.equal(changes.length, definitions.size);
  assert.equal(Math.round(changes.reduce((sum, item) => sum + item.delta, 0) * 100), after.totalCentavos - before.totalCentavos);
  const rows = compositions.flatMap(comp => comp.itens.map(item => ({
    cpu: comp.codigo, code: item.codigo, type: item.tipoItem, description: item.descricao, source: item.fonte,
    region: item.uf, date: item.dataBase, price: item.precoUnit, coefficient: item.coeficiente, unit: item.unidade,
    url: item.detailUrl || '', status: item.priceEvidenceStatus, evidence: item.priceEvidence,
  })));
  const publico = { date: '2026-11-26', before: prior.before, prior: prior.total, total: after.total,
    count: compositions.length, countAuditedComponents: rows.length, countApprovedComponents: rows.length,
    countAnalogies: rows.filter(row => row.status === 'Preço por analogia').length, earlierChange: prior.changes[0],
    changes, pending: [], rows };
  revised.memoriaCalculo = { ...budget.memoriaCalculo, [rebuildKey]: { publico } };
  if (mode === '--apply') {
    await writeFile(join(folder, `antes-montar-cp-${randomUUID()}.json`), JSON.stringify(budget), { flag: 'wx' });
    const next = { ...data, orcamentos: data.orcamentos.map(row => row.id === id ? revised : row) };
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
    const saved = (await load(db)).orcamentos.find(row => row.id === id);
    assert.deepEqual(saved.memoriaCalculo[rebuildKey].publico, report);
    assert.equal(calculateBudget(saved).total, report.total);
  }
  await writeFile(join(folder, `montagem-fontes-cp-${mode.slice(2)}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, rows: undefined, changes: report.changes.map(({code,before,after,delta}) => ({code,before,after,delta})) }));
} finally {
  await db.end();
}
