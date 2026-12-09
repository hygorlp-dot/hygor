import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { custoComponentes } from '../../src/domains/orcamentos/composition-search.js';
import { itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, evidenceFolder] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply'].includes(mode) && evidenceFolder);
const readJson = async name => JSON.parse(await readFile(join(evidenceFolder, name), 'utf8'));
const [faeItem, faeResults, tjpa] = await Promise.all([
  readJson('cassete48-sp-item.json'), readJson('cassete48-sp-result.json'), readJson('cassete60-tjpa-item.json'),
]);
assert.equal(faeItem.numeroItem, 2);
assert.match(faeItem.descricao, /Cassete.*48\.000.*Inverter.*Frio.*220V.*SEM INSTALAÇÃO/i);
const awarded = faeResults.filter(i => i.numeroItem === 2 && !i.dataCancelamento && !i.reservaRemanescente?.indicador);
assert.equal(awarded.length, 1);
assert.equal(awarded[0].quantidadeHomologada, 20);
assert.equal(awarded[0].valorUnitarioHomologado, 8300);
assert.ok(tjpa.item === 12 && tjpa.quantity === 8 && tjpa.value === 10897.6875);

const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = '01629a6b3cec';
const memoryKey = 'composicoesOficiaisCassetes486020261125';
const pe = '0988a487-3678-4dd2-a607-917b97cf8e93';
const sinapi = 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
const attributedSp = new Map([['13348', 1.35], ['1570', 1.05]]);
const money = value => Math.round((value + Number.EPSILON) * 100) / 100;
const definitions = [
  { capacity: '48000', quantity: 5, sinapiCode: '103273', removed: '43199', equipment: awarded[0].valorUnitarioHomologado,
    equipmentSource: 'PNCP FAE SP', evidenceCode: 'FAE-026/2026-I02', competence: '2026-07', uf: 'SP',
    source: 'https://pncp.gov.br/app/editais/59766774000170/2026/26',
    sourceName: 'PNCP · FAE de São João da Boa Vista/SP · compra 26/2026 · item 2',
    measurement: [['Térreo / Auditório · 223,53 m²', 5]],
    origin: 'PNCP 59766774000170-1-000026/2026, Centro Universitário FAE de São João da Boa Vista/SP, item 2, resultado de 13/07/2026, 20 unidades, R$ 8.300,00 por aparelho sem instalação. A descrição oficial informa cassete inverter, ciclo frio e 220 V. A seleção definitiva deve comprovar as quatro vias, a capacidade e a eficiência requeridas.' },
  { capacity: '60000', quantity: 2, sinapiCode: '103275', removed: '43200', equipment: tjpa.value,
    equipmentSource: 'TJPA', evidenceCode: 'ARP022/26-I12', competence: '2026-08', uf: 'PA', source: tjpa.source,
    sourceName: 'TJPA · Ata 022/2026 · item 12',
    measurement: [['1º pavimento / Laboratório · 46,90 m²', 1], ['1º pavimento / Laboratório · 49,00 m²', 1]],
    origin: 'TJPA, Ata de Registro de Preços 022/2026, PE 021/TJPA/2026, item 12, p. 1, oito unidades, R$ 10.897,6875 por unidade. A ata especifica cassete inverter, 60.000 BTU/h, ciclo frio, 220 V e classe A. A seleção definitiva deve comprovar as quatro vias e a capacidade efetiva do modelo.' },
];

async function read(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function revise(sql) {
  const record = await read(sql, mode === '--apply');
  const data = decodeAppData(record.value);
  const budget = data.orcamentos.find(i => i.id === budgetId);
  assert.ok(budget?.obraId === 'da3v6mk9nhy5' && budget.versionNumber === 2 && budget.status === 'rascunho' && !budgetIsImmutable(budget));
  if (budget.memoriaCalculo[memoryKey]) return budget;
  const prior = calculateBudget(budget);
  assert.equal(prior.total, budget.memoriaCalculo.composicaoOficialCassete3600020261125.publico.total);
  const [base] = await sql`select source,competence,uf,desonerado from public.budget_reference_bases
    where company_id=${company} and id=${pe}`;
  assert.ok(base?.source === 'SINAPI' && base.competence === '2026-07' && base.uf === 'PE' && base.desonerado !== true);
  const parts = await sql`select c.composition_code,c.item_type,c.item_code,c.description,c.unit,c.coefficient,
    coalesce(i.price_not,s.price_not) as rate, full_cost.price_not as published
    from public.budget_reference_components c
    join public.budget_reference_items full_cost on full_cost.company_id=c.company_id and full_cost.base_id=c.base_id and full_cost.code=c.composition_code
    left join public.budget_reference_inputs i on c.item_type='INSUMO' and i.company_id=c.company_id and i.base_id=c.base_id and i.code=c.item_code
    left join public.budget_reference_items s on c.item_type='COMPOSICAO' and s.company_id=c.company_id and s.base_id=c.base_id and s.code=c.item_code
    where c.company_id=${company} and c.base_id=${pe} and c.composition_code in ${sql(definitions.map(d => d.sinapiCode))}
    order by c.item_type,c.item_code`;
  const edits = new Map();
  const own = [];
  const details = [];
  for (const d of definitions) {
    const code = `FABEJA-AC-CASS-${d.capacity}`;
    const old = budget.itens.find(i => i.codigo === code);
    assert.ok(old?.fonte === 'EXTERNO' && old.quantidade === d.quantity && old.etapaId === 'fabeja-r01-climatizacao');
    assert.ok(!budget.composicoesProprias.some(i => i.codigo === code));
    const rows = parts.filter(i => i.composition_code === d.sinapiCode);
    assert.equal(rows.length, 10);
    const replaced = rows.find(i => i.item_code === d.removed);
    assert.ok(replaced && Number(replaced.coefficient) === 1 && /ON\/OFF/.test(replaced.description));
    const installation = rows.filter(i => i !== replaced).map(i => {
      const rate = i.rate == null ? attributedSp.get(i.item_code) : Number(i.rate);
      assert.ok(Number(i.coefficient) > 0 && rate > 0, JSON.stringify(i));
      return { id: `${old.id}-sinapi-${i.item_code}`, fonte: 'SINAPI', tipoItem: i.item_type, codigo: i.item_code,
        descricao: i.description, unidade: i.unit, coeficiente: Number(i.coefficient), precoUnit: rate,
        dataBase: '2026-07', uf: i.rate == null ? 'SP' : 'PE' };
    });
    const installationUnit = money(custoComponentes(installation));
    const publishedResidual = money(Number(replaced.published) - Number(replaced.rate));
    assert.ok(Math.abs(Math.round((installationUnit - publishedResidual) * 100)) <= 1);
    const components = [{ id: `${old.id}-oficial`, fonte: d.equipmentSource, tipoItem: 'INSUMO', codigo: d.evidenceCode,
      descricao: `Split inverter cassete ${d.capacity} BTU/h, ciclo frio, 220 V · fornecimento`,
      unidade: 'UN', coeficiente: 1, precoUnit: d.equipment, dataBase: d.competence, uf: d.uf }, ...installation];
    const cost = money(custoComponentes(components));
    const note = `${d.origin} Preço público nominal de fornecimento em outra praça. Montagem e içamento pelos coeficientes da SINAPI ${d.sinapiCode}, PE 07/2026 sem desoneração, com retirada do insumo on/off ${d.removed}. Arruela 13348 e terminal 1570 pelo SINAPI SP da mesma competência, relatório ISD AE350 e AE4258, diante de preços de PE em branco. A montagem foi recalculada pelos coeficientes e preços unitários oficiais, com arredondamento do custo total da composição. As redes de cobre, dreno, renovação e adequações elétricas continuam nas linhas de infraestrutura. ${d.source} ${sinapi}`;
    const item = { ...old, fonte: 'PRÓPRIA', precoUnit: cost, precoRef: cost, composicao: JSON.stringify(components),
      baseData: '2026-07', baseUf: 'PE', detailUrl: d.source };
    assert.equal(d.measurement.reduce((sum, row) => sum + row[1], 0), old.quantidade);
    item.memorialMedicao = { version: 1, model: 'direct', unit: 'UN', active: true, origin: 'manual',
      signature: itemMemorySignature(item), source: 'Memória de climatização por ambiente da FABEJA R02.', note,
      rows: d.measurement.map(([local, quantity], i) => ({ id: `${old.id}-ambiente-${i + 1}`, local, operation: 'add', values: { quantity } })) };
    edits.set(old.id, item);
    own.push({ id: `cpu-${old.id}`, codigo: code, descricao: item.descricao, unidade: 'UN', origemFonte: 'PRÓPRIA',
      origemCodigo: `${d.evidenceCode} + SINAPI ${d.sinapiCode} (montagem)`, origemDataBase: '2026-07', origemUf: 'PE', itens: components });
    details.push({ id: old.id, code, capacity: d.capacity, source: d.source, sourceName: d.sourceName, sinapiCode: d.sinapiCode,
      equipment: d.equipment, installationUnit, previousUnit: old.precoUnit, currentUnit: cost, quantity: d.quantity, note, components });
  }
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens: budget.itens.map(i => edits.get(i.id) ?? i),
    composicoesProprias: [...budget.composicoesProprias, ...own] };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  assert.deepEqual(calc.items.filter(i => !edits.has(i.id)), prior.items.filter(i => !edits.has(i.id)));
  for (const row of details) {
    const from = prior.items.find(i => i.id === row.id);
    const to = calc.items.find(i => i.id === row.id);
    assert.equal(to.quantidade, from.quantidade);
    assert.equal(to.bdiEfetivo, from.bdiEfetivo);
    Object.assign(row, { direct: to.custoDireto, itemTotal: to.total, deltaCents: to.totalCentavos - from.totalCentavos });
  }
  assert.ok(!revised.itens.some(i => i.etapaId === 'fabeja-r01-climatizacao' && i.tipo === 'item' && i.fonte === 'EXTERNO'));
  const deltaCents = calc.totalCentavos - prior.totalCentavos;
  assert.equal(deltaCents, details.reduce((sum, i) => sum + i.deltaCents, 0));
  revised.memoriaCalculo = { ...budget.memoriaCalculo, [memoryKey]: {
    publico: { date: '2026-11-25', before: prior.total, total: calc.total, count: calc.qtdItens, deltaCents, details },
    originais: budget.itens.filter(i => edits.has(i.id)),
  } };
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-r02-cassetes-antes-${randomUUID()}.json`), JSON.stringify({ before: budget, rowTimestamp: record.updated_at }), { flag: 'wx' });
    const next = { ...data, orcamentos: data.orcamentos.map(i => i.id === budgetId ? revised : i) };
    const changes = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(changes.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return revised;
}

try {
  const budget = mode === '--apply' ? await db.begin(revise) : await revise(db);
  if (mode === '--apply') {
    const actual = decodeAppData((await read(db)).value).orcamentos.find(i => i.id === budgetId);
    assert.deepEqual(actual, budget);
  }
  const p = budget.memoriaCalculo[memoryKey].publico;
  console.log(JSON.stringify({ ...p, details: p.details.map(({note, components, ...row}) => row) }));
} finally {
  await db.end();
}
