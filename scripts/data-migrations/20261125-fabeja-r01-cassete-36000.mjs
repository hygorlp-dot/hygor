import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable, createBudgetRevision } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { custoComponentes } from '../../src/domains/orcamentos/composition-search.js';
import { itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply'].includes(mode));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const itemId = 'fabeja-r01-ac-cassete-36000';
const memoryKey = 'composicaoOficialCassete3600020261125';
const pe = '0988a487-3678-4dd2-a607-917b97cf8e93';
const source = 'https://www.lagoasanta.mg.gov.br/attachments/article/12353/CONTRATO%20098-2026.pdf';
const federal = 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
const money = n => Math.round((n + Number.EPSILON) * 100) / 100;
// SINAPI_Referência_2026_07.xlsx, folha ISD. PE em branco e preço na coluna AE (SP).
const attributedSp = new Map([['13348', 1.35], ['1570', 1.05], ['37591', 20.27]]);

async function read(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function revise(sql) {
  const record = await read(sql, mode === '--apply');
  const data = decodeAppData(record.value);
  const approved = data.orcamentos.find(i => i.id === budgetId);
  assert.ok(approved?.obraId === 'da3v6mk9nhy5' && approved.status === 'aprovado' && budgetIsImmutable(approved));
  const existing = data.orcamentos.find(i => i.obraId === approved.obraId && i.memoriaCalculo?.[memoryKey]);
  if (existing) return existing;
  assert.ok(!data.orcamentos.some(i => i.revisionOf === approved.versionId || i.revisionOf === approved.id));
  const id = randomUUID().replaceAll('-', '').slice(0, 12);
  const budget = createBudgetRevision(approved, { id, versionId: id, now: new Date().toISOString(), actorName: 'Codex' });
  assert.equal(budget.versionNumber, 2);
  budget.nome = approved.nome.replace(/R01$/, 'R02');
  assert.ok(budget.nome.endsWith('R02'));
  const prior = calculateBudget(budget);
  assert.equal(prior.total, budget.memoriaCalculo.arquivoNotasOrcamento20261125.publico.total);
  const original = budget.itens.find(i => i.id === itemId);
  assert.ok(original?.fonte === 'EXTERNO' && original?.codigo === 'FABEJA-AC-CASS-36000');
  assert.equal(original.quantidade, 38);
  assert.ok(!budget.composicoesProprias.some(i => i.codigo === original.codigo));
  const [base] = await sql`select source,competence,uf,desonerado from public.budget_reference_bases where company_id=${company} and id=${pe}`;
  assert.equal(base?.source, 'SINAPI');
  assert.equal(base?.competence, '2026-07');
  assert.equal(base?.uf, 'PE');
  assert.notEqual(base?.desonerado, true);
  const parts = await sql`
    select c.item_type,c.item_code,c.description,c.unit,c.coefficient,coalesce(i.price_not,s.price_not) as rate
    from public.budget_reference_components c
    left join public.budget_reference_inputs i on c.item_type='INSUMO' and i.company_id=c.company_id and i.base_id=c.base_id and i.code=c.item_code
    left join public.budget_reference_items s on c.item_type='COMPOSICAO' and s.company_id=c.company_id and s.base_id=c.base_id and s.code=c.item_code
    where c.company_id=${company} and c.base_id=${pe} and c.composition_code='103271'
    order by c.item_type,c.item_code`;
  assert.equal(parts.length, 10);
  const equipment = parts.find(i => i.item_type === 'INSUMO' && i.item_code === '43198');
  assert.ok(equipment && Number(equipment.coefficient) === 1 && /ON\/OFF/.test(equipment.description));
  const installation = parts.filter(i => i !== equipment).map(i => {
    const rate = i.rate == null ? attributedSp.get(i.item_code) : Number(i.rate);
    assert.ok(Number(i.coefficient) > 0 && rate > 0, JSON.stringify(i));
    return { id: `${itemId}-sinapi-${i.item_code}`, fonte: 'SINAPI', tipoItem: i.item_type, codigo: i.item_code,
      descricao: i.description, unidade: i.unit, coeficiente: Number(i.coefficient), precoUnit: rate,
      dataBase: '2026-07', uf: i.rate == null ? 'SP' : 'PE' };
  });
  const equipmentPart = { id: `${itemId}-contrato098`, fonte: 'LAGOA SANTA MG', tipoItem: 'INSUMO', codigo: 'CT098/26-L08-I01',
    descricao: 'Split inverter cassete 4 vias, 36.000 BTU/h, ciclo frio, 220 V · fornecimento',
    unidade: 'UN', coeficiente: 1, precoUnit: 8500, dataBase: '2026-06', uf: 'MG' };
  const components = [equipmentPart, ...installation];
  const installationUnit = money(custoComponentes(installation));
  const cost = money(custoComponentes(components));
  assert.ok(Math.abs(cost - equipmentPart.precoUnit - installationUnit) < .001);
  const [published] = await sql`select price_not from public.budget_reference_items
    where company_id=${company} and base_id=${pe} and code='103271'`;
  assert.equal(installationUnit, money(Number(published.price_not) - Number(equipment.rate)));
  const note = 'Composição própria baseada em contratação pública e SINAPI. Equipamento de 36.000 BTU/h, inverter, cassete 4 vias, ciclo frio, 220 V: Contrato 098/2026 da Prefeitura de Lagoa Santa/MG, lote 08, item 01, p. 15, seis unidades contratadas a R$ 8.500,00 por unidade em junho de 2026. Valor nominal adotado como referência de outra praça. Montagem: coeficientes da SINAPI 103271, PE 07/2026, sem desoneração, com substituição do aparelho on/off 43198 pelo fornecimento inverter do contrato. Nos insumos 13348, 1570 e 37591, preços atribuídos de SP conforme relatório ISD, coluna AE, células AE350, AE4258 e AE3900, diante da ausência de preço na coluna PE. Cobre, drenos, renovação e adequações elétricas permanecem nos serviços próprios. Confirmar suportes, alimentação e especificação executiva conforme o aparelho selecionado. ' + source + ' ' + federal;
  const item = { ...original, fonte: 'PRÓPRIA', precoUnit: cost, precoRef: cost, composicao: JSON.stringify(components),
    baseData: '2026-07', baseUf: 'PE', detailUrl: source };
  const roomMatches = [...original.composicao.matchAll(/((?:Térreo|1º pavimento) \/ (?:Sala \d{2}|Auditório)) \(70 m² × 2 un\)/g)];
  assert.equal(roomMatches.length, 19);
  assert.equal(roomMatches.length * 2, original.quantidade);
  item.memorialMedicao = { version: 1, model: 'direct', unit: 'UN', active: true, origin: 'manual',
    signature: itemMemorySignature(item), source: 'Memória de climatização por ambiente da FABEJA R01.',
    note, rows: roomMatches.map((m, i) => ({ id: `cassete-ambiente-${i + 1}`, local: m[1], operation: 'add', values: { quantity: 2 } })) };
  const composition = { id: `cpu-${itemId}`, codigo: item.codigo, descricao: item.descricao, unidade: item.unidade,
    origemFonte: 'PRÓPRIA', origemCodigo: 'Lagoa Santa CT 098/2026 L08 I01 + SINAPI 103271 (montagem)',
    origemDataBase: '2026-07', origemUf: 'PE', itens: components };
  const revised = { ...budget, itens: budget.itens.map(i => i.id === itemId ? item : i), updatedAt: new Date().toISOString(),
    composicoesProprias: [...budget.composicoesProprias, composition] };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  const before = prior.items.find(i => i.id === itemId);
  const after = calc.items.find(i => i.id === itemId);
  assert.equal(after.quantidade, before.quantidade);
  assert.equal(after.bdiEfetivo, before.bdiEfetivo);
  assert.deepEqual(calc.items.filter(i => i.id !== itemId), prior.items.filter(i => i.id !== itemId));
  const deltaCents = after.totalCentavos - before.totalCentavos;
  assert.equal(calc.totalCentavos - prior.totalCentavos, deltaCents);
  revised.memoriaCalculo = { ...budget.memoriaCalculo, [memoryKey]: {
    publico: { id: itemId, code: item.codigo, date: '2026-11-25', before: prior.total, total: calc.total, count: calc.qtdItens,
      equipment: equipmentPart.precoUnit, installationUnit, previousUnit: before.custoUnitario, currentUnit: cost,
      direct: after.custoDireto, itemTotal: after.total, deltaCents, quantity: after.quantidade, source, federal, note, components },
    original,
  } };
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-cassete-antes-${randomUUID()}.json`), JSON.stringify({ before: approved, rowTimestamp: record.updated_at }), { flag: 'wx' });
    const next = { ...data, orcamentos: [...data.orcamentos, revised] };
    const changes = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(changes.length, 1);
    const persisted = decodeAppData((await read(sql)).value);
    assert.deepEqual(persisted, next);
    assert.deepEqual(persisted.orcamentos.find(i => i.id === approved.id), approved);
  }
  return revised;
}

try {
  const budget = mode === '--apply' ? await db.begin(revise) : await revise(db);
  if (mode === '--apply') {
    const actual = decodeAppData((await read(db)).value).orcamentos.find(i => i.id === budget.id);
    assert.deepEqual(actual, budget);
  }
  const { note, components, ...report } = budget.memoriaCalculo[memoryKey].publico;
  console.log(JSON.stringify({ ...report, budgetId: budget.id, revision: budget.versionNumber, components: components.length }));
} finally {
  await db.end();
}
