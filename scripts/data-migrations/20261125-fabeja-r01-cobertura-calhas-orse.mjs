import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const [mode, orsePath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply'].includes(mode) && orsePath);
const orse = JSON.parse(await readFile(orsePath, 'utf8'));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'conferenciaCoberturaCalhasOrse20261125';
const material = 'https://kingspan-isoeste.com.br/solucoes-kingspan/sistema-de-cobertura-telha-zipada-dupla/';
const idfSource = 'https://abrh.s3.sa-east-1.amazonaws.com/Sumarios/94/22b0c9de630faa6cf6dbda279ae59140_8e199ef8833e60f96655714e047e41b7.pdf';
const drainageSource = 'https://www.joinville.sc.gov.br/public/edital/anexo/3c721f6f63016714c84d66e70a5ad188.pdf';
const round = value => Math.round(value * 100) / 100;
const pt = (value, decimals = 2) => value.toFixed(decimals).replace('.', ',');

assert.deepEqual(orse.period, { ano: 2026, mes: 6, ordem: 1, fechamento: '2026-08-13', horista: 111.51, mensalista: 69.72 });
for (const [regime, count, total] of [['Horista', 30, orse.period.horista], ['Mensalista', 27, orse.period.mensalista]]) {
  const rows = orse.rows.filter(row => row.regime === regime);
  assert.equal(rows.length, count);
  assert.equal(new Set(rows.map(row => row.codigo)).size, count);
  assert.equal(round(rows.filter(row => /^[ABCD]$/.test(row.codigo)).reduce((sum, row) => sum + row.percentual, 0)), total);
  for (const group of ['A', 'B', 'C', 'D']) {
    assert.equal(round(rows.filter(row => row.codigo.startsWith(group) && row.codigo !== group).reduce((sum, row) => sum + row.percentual, 0)),
      rows.find(row => row.codigo === group).percentual);
  }
}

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
  assert.ok(budget?.obraId === 'da3v6mk9nhy5' && budget.status === 'rascunho' && !budgetIsImmutable(budget));
  if (budget.memoriaCalculo[memoryKey]) return budget;
  const prior = calculateBudget(budget);
  const page4 = budget.memoriaCalculo.validacaoPendenciasPagina420261125.publico;
  assert.equal(prior.total, page4.total);
  const { roof } = budget.memoriaCalculo.revisaoCoberturaEquipeEncunhamento20261125;
  assert.equal(roof.areas.length, 7);
  assert.equal(round(roof.areas.reduce((sum, row) => sum + row.projection, 0)), 1508.13);
  const duration = 5;
  const intensity = tr => 2178.87 * tr ** 0.123 / (duration + 22.834) ** 0.875;
  const scenario = { depth: 0.10, slope: 0.005, roughness: 0.011 };
  const drainage = roof.drainage.map(({ ids, length, gap, planArea }) => {
    const wetArea = gap * scenario.depth;
    const radius = wetArea / (gap + 2 * scenario.depth);
    return { ids, length, gap, planArea,
      q5: round(intensity(5) * planArea / 3600), q25: round(intensity(25) * planArea / 3600),
      indicativeCapacity: round(1000 * wetArea * radius ** (2 / 3) * Math.sqrt(scenario.slope) / scenario.roughness) };
  });
  assert.equal(round(drainage.reduce((sum, row) => sum + row.length, 0)), 69.6);
  const structure = 'CFP27, nível COBERTA: 7 águas, 1.508,13 m² de projeção, 3,579453% de inclinação e maior água de 8,305315 m. A referência de zipada dupla admite inclinação mínima de 2,5%. A tabela cita vão de 2,00 m em quatro apoios, carga de 120 kg/m² e flecha L/120. Esse limite é condicionado ao arranjo e à ação de vento. A trama de terças e as fixações da FABEJA ainda requerem planta, seções, espaçamentos e cálculo de cargas, sucção de vento e ligações. O encaixe pela inclinação não comprova a capacidade estrutural.';
  const hydraulic = `Silva et al. (2012), RBRH, tabela 2, estação Belo Jardim: i = 2.178,87 × TR^0,123 ÷ (t + 22,834)^0,875. Para 5 min, i = ${pt(intensity(5))} e ${pt(intensity(25))} mm/h para TR de 5 e 25 anos. Q = i × A ÷ 3.600. No cenário TR 25, encontro principal ${pt(drainage[0].q25)} L/s e secundário ${pt(drainage[1].q25)} L/s. Cenário de sensibilidade em Manning: seção retangular, aberturas geométricas tomadas apenas como larguras hipotéticas, lâmina 0,10 m, declividade 0,5% e n = 0,011. Capacidades ilustrativas de ${pt(drainage[0].indicativeCapacity)} e ${pt(drainage[1].indicativeCapacity)} L/s, sem considerar múltiplas saídas ou perdas nos bocais. O cenário principal não escoa a contribuição inteira com uma única saída nesse arranjo. A composição de chapa com 1,00 m de desenvolvimento não define seção ou capacidade. Validar declividade real, delimitação das áreas, saídas/aproveitamento das descidas H07, borda livre e extravasores no projeto.`;
  const orseNote = 'ORSE SE, junho/2026, ordem 1, fechamento de 13/08/2026. Extração analítica da base oficial instalada da CEHOP. A + B + C + D = 111,51% para horistas e 69,72% para mensalistas. A planilha anexa discrimina os 57 registros oficiais da competência, incluindo subtotais e incidências. Os encargos estão nas composições de origem.';
  const notes = new Map([
    ['rdz77eg5sgpa', structure],
    ['fabeja-r01-cob-tercas', structure],
    ['fabeja-r01-cob-calhas', hydraulic],
  ]);
  const originals = budget.itens.filter(item => notes.has(item.id));
  assert.equal(originals.length, notes.size);
  const items = budget.itens.map(item => {
    if (!notes.has(item.id)) return item;
    assert.ok(item.memorialMedicao);
    return { ...item, memorialMedicao: { ...item.memorialMedicao, note: [item.memorialMedicao.note, notes.get(item.id)].join('\n\n') } };
  });
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens: items, memoriaCalculo: {
    ...budget.memoriaCalculo, [memoryKey]: {
      publico: { date: '2026-11-25', total: prior.total, count: prior.qtdItens, structure, hydraulic, orseNote,
        duration, intensity5: round(intensity(5)), intensity25: round(intensity(25)), drainage, scenario, orse,
        sources: { material, idfSource, drainageSource, cehop: page4.sources.orse, sha256: page4.sources.orseSha256 },
        changedItems: [...notes.keys()] },
      originais: originals,
    },
  } };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  assert.equal(calc.totalCentavos, prior.totalCentavos);
  assert.deepEqual(calc.items.map(i => [i.id, i.quantidade, i.custoUnitario, i.totalCentavos]),
    prior.items.map(i => [i.id, i.quantidade, i.custoUnitario, i.totalCentavos]));
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-cobertura-orse-antes-${randomUUID()}.json`), JSON.stringify({ before: budget, rowTimestamp: record.updated_at }), { flag: 'wx' });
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
  const { orse: { period, rows }, ...summary } = budget.memoriaCalculo[memoryKey].publico;
  console.log(JSON.stringify({ ...summary, period, rows: rows.length }, null, 2));
} finally {
  await db.end();
}
