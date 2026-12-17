import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'auditoriaInspecaoReservatorios20261123';
const stage = 'v3oms9vzog6f';
const tankStage = 'fh8fl0drog6f';
const references = { SINAPI: '0988a487-3678-4dd2-a607-917b97cf8e93', ORSE: 'a94158b3-9dd5-4f33-bb9a-a6636c929254' };
// ID Revit, profundidade, alvenaria m³, área de revestimento m², argamassa m³, tampa m³, fundo m³, rampa m³.
const measured = [
  [25409643,0.6,0.1521,1.08,0.01878,0.032,0.0512,0.0144],
  [25431995,0.3,0.07766,0.72,0.01138,0.032,0.0512,0.0144],
  [25432132,0.4,0.10248,0.84,0.01385,0.032,0.0512,0.0144],
  [25432255,0.45,0.11488,0.9,0.01508,0.032,0.0512,0.0144],
  [25432857,0.65,0.16451,1.14,0.02001,0.032,0.0512,0.0144],
  [25432877,0.85,0.21413,1.38,0.02494,0.032,0.0512,0.0144],
  [25432893,1.1,0.27616,1.68,0.0311,0.032,0.0512,0.0144],
  [25432911,1.25,0.31338,1.86,0.03479,0.032,0.0512,0.0144],
];
const referencesToClose = [
  ['6vhwp56zog6g','97101','Base do reservatório — concreto modelado já provisionado'],
  ['s5rpp29cog6g','89455','Paredes do reservatório — concreto moldado no local no modelo'],
  ['0ydc225bog6g','101963','Tampa do reservatório — concreto moldado no local no modelo'],
];
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);
assert.ok(process.env.POSTGRES_URL_NON_POOLING);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });
const cents = value => Math.round(value * 100);
const round = value => Number(value.toFixed(6));

async function readRow(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function loadPrice(sql, source, code, unit) {
  const rows = await sql`select price_not,unit from public.budget_reference_items
    where company_id=${company} and base_id=${references[source]} and source=${source} and code=${code}`;
  assert.equal(rows.length,1);
  assert.equal(rows[0].unit.toUpperCase(),unit);
  const price = Number(rows[0].price_not);
  assert.ok(price > 0);
  return price;
}

function quantities([,depth,wall,coating,mortar,lid,bottom,ramp]) {
  return [
    // Minimal geometric excavation, including 5 cm of lid and 8 cm of bottom.
    [ 'SINAPI','93358','M3', 0.64 * (depth + 0.13) ],
    [ 'SINAPI','101616','M2', 0.64 ],
    [ 'ORSE','155','M2', wall / 0.10 ],
    [ 'ORSE','126','M3', bottom ],
    [ 'SINAPI','97735','M3', lid ],
    [ 'ORSE','3318','M2', (mortar + ramp) / 0.02 ],
    [ 'SINAPI','98555','M2', coating ],
  ];
}

async function run(sql) {
  const row = await readRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(item => item.id === budgetId);
  assert.equal(matches.length,1);
  const [before] = matches;
  assert.equal(before.nome,'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.obraId,'da3v6mk9nhy5');
  assert.equal(before.status,'rascunho');
  assert.ok(!budgetIsImmutable(before) && Object.values(references).every(id => before.referencias.includes(id)));
  assertBudgetHierarchy(before);
  const audited = Boolean(before.memoriaCalculo?.[memoryKey]);
  if (mode === '--verify') assert.ok(audited,'A revisão ainda não foi gravada.');
  const items = new Map(before.itens.map(item => [item.id,item]));
  const originalInspection = items.get('ref-fabeja-FABEJA-CI');
  assert.ok(originalInspection?.tipo === 'item' && originalInspection.codigo === '97902'
    && originalInspection.etapaId === stage && originalInspection.precoUnit === 611.76
    && originalInspection.quantidade === (audited ? 2 : 10));
  const reservoir = items.get('fabeja-r01-concreto-reservatorios-inferiores');
  assert.ok(reservoir?.tipo === 'item' && reservoir.etapaId === tankStage && reservoir.quantidade === 19.38792
    && reservoir.precoUnit > 0);
  assert.equal(new Set(measured.map(item => item[0])).size, 8);

  const prices = new Map();
  for (const [source,code,unit] of quantities(measured[0])) prices.set(code,await loadPrice(sql,source,code,unit));
  const takeoff = measured.map(entry => ({
    id: entry[0], depth: entry[1],
    components: quantities(entry).map(([source,code,unit,quantity]) => ({
      source, code, unit, quantity: round(quantity), unitPrice: prices.get(code),
    })),
  }));
  for (const entry of takeoff) {
    entry.direct = cents(entry.components.reduce((sum,item) => sum + item.quantity * item.unitPrice,0)) / 100;
  }
  const unitPrice = cents(takeoff.reduce((sum,entry) => sum + entry.direct,0) / takeoff.length) / 100;
  const correction = {
    ...originalInspection, id: 'fabeja-r01-caixas-inspecao-conferidas', fonte: 'EXTERNO', codigo: 'FABEJA-HID-CI60-QTO',
    descricao: 'Caixa de inspeção de esgoto em alvenaria 60 × 60 cm, profundidade variável — medição de oito unidades',
    quantidade: takeoff.length, precoUnit: unitPrice, precoRef: 0, baseData: '', baseUf: '', detailUrl: '',
    composicao: `Hidrossanitário.rvt anterior, H01/09, H09/09 e tabela Materiais - Caixa(s) de Inspeção de Alvenaria. Parede 10 cm, planta externa 80 × 80 cm. Profundidades internas e IDs: ${takeoff.map(entry => entry.id+': '+entry.depth+' m').join('; ')}. Custo médio de oito memórias por unidade em auditoriaInspecaoReservatorios20261123. Referências SINAPI PE 07/2026 e ORSE 06/2026. Escavação geométrica mínima e preparo de fundo SINAPI 93358/101616. Alvenaria convertida por volume/0,10 (ORSE 155 por analogia), fundo ORSE 126, tampa SINAPI 97735, argamassa ORSE 3318 em área equivalente de 2 cm e revestimento semi-flexível SINAPI 98555 por analogia, pela área de material do modelo. Escoramento, folga de cava e reaterro a confirmar conforme condições de execução.`,
  };
  const unresolved = {
    ...originalInspection,
    descricao: 'Caixas de inspeção de esgoto — 2 unidades com dimensão a compatibilizar',
    quantidade: 2,
    composicao: 'Hidrossanitário.rvt anterior, H01/09 e H09/09. Elementos 25409856 (0,52 × 0,60 × 0,40 m) e 25430146 (0,55 × 0,62 × 0,45 m). As larguras do modelo são inferiores a 0,60 m indicada no detalhe H01. O preço SINAPI 97902 permanece provisório para estas duas unidades até conciliar detalhe e modelo. As outras oito foram medidas e precificadas em linha própria.',
  };
  const notes = new Map();
  for (const [id,code,description] of referencesToClose) {
    const item = items.get(id);
    assert.ok(item?.codigo === code && item.etapaId === tankStage && item.quantidade === 0 && !item.memorialMedicao?.active);
    assert.equal(item.tipo,audited ? 'titulo' : 'item');
    const { memorialMedicao: _oldMemorial, ...fields } = item;
    notes.set(id, {
      ...fields,tipo:'titulo',descricao:description,
      composicao: 'Hidrossanitário.rvt anterior, elementos 25435830 e 25453238. Base e tampa modeladas em concreto moldado no local com espessuras de 12 cm, paredes externas com 16 cm. O orçamento tem provisão de 19,38792 m³ de concreto para os dois reservatórios. Referência anterior zerada baixada por incompatibilidade com a solução modelada. Aço, fôrmas, preparo, escavação e impermeabilização dependem de detalhamento executivo.',
    });
  }

  let after = before;
  if (audited) {
    assert.deepEqual(originalInspection,unresolved);
    assert.deepEqual(items.get(correction.id),correction);
    for (const [id, note] of notes) assert.deepEqual(items.get(id),note);
  } else {
    assert.ok(!items.has(correction.id));
    after = {
      ...before, updatedAt: new Date().toISOString(),
      itens: [...before.itens.map(item => item.id === unresolved.id ? unresolved : notes.get(item.id) || item), correction],
      memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
        data: '2026-11-23', source: 'Hidrossanitário.rvt anterior e H01/H09', measured, takeoff,
        unresolved: [25409856,25430146], originals: [originalInspection,...[...notes.keys()].map(id => items.get(id))],
      } },
    };
    assertBudgetHierarchy(after);
  }
  const prev = calculateBudget(before);
  const calc = calculateBudget(after);
  const inspected = calc.items.filter(item => [correction.id,unresolved.id].includes(item.id));
  const inspectionTotal = inspected.reduce((sum,item) => sum+item.totalCentavos,0);
  const oldInspection = prev.items.filter(item => [correction.id,unresolved.id].includes(item.id))
    .reduce((sum,item) => sum+item.totalCentavos,0);
  assert.equal(inspected.reduce((sum,item) => sum+item.quantidade,0),10);
  if (!audited) assert.equal(calc.totalCentavos-prev.totalCentavos,inspectionTotal-oldInspection);
  if (mode === '--apply' && !audited) {
    await writeFile(backupPath,JSON.stringify({company,key,before,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value),payload);
  }
  return { mode, bdi: after.bdi, total: calc.total, previousTotal: prev.total,
    change: (calc.totalCentavos-prev.totalCentavos)/100, oldInspection: oldInspection/100,
    boxTotal: inspectionTotal/100, measuredUnitPrice: unitPrice, measuredTotal: inspected.find(item => item.id===correction.id).total,
    zeros: calc.items.filter(item => item.quantidade === 0).length, closed: notes.size };
}

try {
  const result = mode === '--apply' ? await db.begin(run) : await run(db);
  console.log(JSON.stringify(result,null,2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}

