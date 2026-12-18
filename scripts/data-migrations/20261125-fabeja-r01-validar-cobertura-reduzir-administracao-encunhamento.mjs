import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { custoComponentes } from '../../src/domains/orcamentos/composition-search.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, evidencePath, backup] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode) && evidencePath && (mode === '--dry-run' || backup));
const evidence = JSON.parse(await readFile(evidencePath, 'utf8'));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const journal = 'revisaoCoberturaEquipeEncunhamento20261125';
const adminStage = 'us7lhhr8lewo';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const orse = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const encIds = ['30g7rbe5og6g', 'wcf1n26dog6g', 'jguzojr3og6g'];
const scope = [
  { label: 'Mobilização e fundações', months: 4 },
  { label: 'Estrutura e instalações principais', months: 12 },
  { label: 'Acabamentos e entrega', months: 8 },
];
const allocation = {
  '93565': { name: 'Engenheiro civil', fractions: [.5, .5, .25], note: 'Visitas, verificações técnicas e coordenação com maior carga nas frentes iniciais e estruturais. Validar o plano de assistência à execução e a cobertura da responsabilidade técnica.' },
  '94295': { name: 'Mestre de obras', fractions: [.5, 1, .25], note: 'Posto integral na fase de frentes simultâneas. Dedicação parcial na mobilização e nos serviços de encerramento.' },
  '100321': { name: 'Técnico de segurança', fractions: [1, 1, 1], note: 'Posto integral em todo o horizonte. Conferir o dimensionamento de segurança por canteiro e efetivo da NR-4.' },
  '93563': { name: 'Almoxarife', fractions: [0, .5, .25], note: 'Previsão local concentrada no recebimento e controle de insumos após mobilização. Conferir frequência, frentes e níveis de estoque.' },
  '93566': { name: 'Auxiliar de escritório', fractions: [0, .25, .125], note: 'Apoio local compartilhado para documentação nas frentes principais e no encerramento. Verificar atribuições e evitar duplicação com administração central.' },
  'FABEJA-ADM-ESTAGIO-ENG-CIVIL': { name: 'Estágio de engenharia', fractions: [0, 8/12, 0],
    note: 'Oito meses de estágio no período de maior demanda, com jornada de 30 h semanais durante cada mês de atividade.' },
};
const sources = {
  sinapi: 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx',
  enc: 'https://www.caixa.gov.br/Downloads/sinapi-cadernos-tecnicos/SINAPI-CT-VERGAS-CONTRAVERGAS-E-FIXACAO-DE-ALVENARIA.pdf',
  tcu: 'https://portal.tcu.gov.br/data/files/DD/67/11/18/73D0E410504D80E42A2818A8/036.076-2011-2%20processo%20administrativo%20BDI.pdf',
  nr4: 'https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/normas-regulamentadora/normas-regulamentadoras-vigentes/norma-regulamentadora-no-4-nr-4',
};
const money = v => Math.round(v * 100) / 100;
const round = v => Math.round(v * 1e6) / 1e6;
const sum = (items, f) => items.reduce((n, i) => n + f(i), 0);
const directRow = (id, local, quantity) => ({ id: String(id), local, operation: 'add', values: { quantity } });

async function read(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data where company_id=${company}
    and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

function setMeasurement(item, rows, source, note) {
  const memorialMedicao = { version: 1, model: 'direct', unit: item.unidade, active: true, origin: 'manual',
    signature: itemMemorySignature(item), source, note, rows };
  const result = calculateItemMemory(memorialMedicao, item.unidade);
  assert.ok(result.valid && result.total > 0);
  return { ...item, quantidade: result.total, memorialMedicao, composicao: `${source} ${note}` };
}

async function verifyRoof(sql, b, calc) {
  const previous = b.memoriaCalculo.complementosCoberturaPisoC2020261125;
  const roof = previous.entries.filter(i => i.etapaId === 'stpzrxxcv4be');
  assert.equal(roof.length, 5);
  const components = previous.compositions.filter(i => i.codigo.startsWith('FABEJA-COB')).flatMap(i => i.itens);
  const [references, inputs] = await Promise.all([
    sql`select base_id,code,price_not from public.budget_reference_items where company_id=${company}
      and base_id in (${sinapi},${orse}) and code in ${sql([...new Set(['94229', '94231', ...components.filter(i => i.tipoItem === 'COMPOSICAO').map(i => i.codigo)])])}`,
    sql`select base_id,code,price_not from public.budget_reference_inputs where company_id=${company}
      and base_id in (${sinapi},${orse}) and code in ${sql([...new Set(components.filter(i => i.tipoItem === 'INSUMO').map(i => i.codigo))])}`,
  ]);
  for (const c of components) {
    const catalog = c.tipoItem === 'INSUMO' ? inputs : references;
    const rate = catalog.find(r => r.code === c.codigo && r.base_id === (c.fonte === 'SINAPI' ? sinapi : orse));
    assert.equal(Number(rate?.price_not), c.precoUnit, c.codigo);
  }
  for (const i of roof) {
    const current = b.itens.find(j => j.id === i.id);
    assert.deepEqual(current, i);
    const price = i.fonte === 'PRÓPRIA'
      ? money(custoComponentes(b.composicoesProprias.find(j => j.codigo === i.codigo).itens))
      : Number(references.find(j => j.base_id === sinapi && j.code === i.codigo)?.price_not);
    assert.equal(price, i.precoUnit);
  }
  const measured = evidence.roof;
  assert.equal(measured.roofArea, previous.geometry.projected);
  assert.equal(round(sum(measured.drainage, r => r.length)), roof.find(i => i.codigo === '94229').quantidade);
  assert.equal(measured.contactLength, roof.find(i => i.codigo === '94231').quantidade);
  assert.equal(previous.geometry.supportCount, 128);
  assert.equal(previous.geometry.diagonalCount, 28);
  const total = money(sum(calc.items.filter(i => roof.some(j => j.id === i.id)), i => i.total));
  assert.equal(total, previous.roofCost);
  return { ...measured, total, supportedTrusses: previous.geometry.supportCount / 2,
    reserveBraces: previous.geometry.diagonalCount, referenceComponents: components.length,
    scope: 'Custos das cinco linhas reconciliados com as bases oficiais do ERP e com as memórias. Áreas e extensões conferidas geometricamente. Quantidades de terças, contraventamentos e ligações são provisões por analogia. Permanecem exigíveis a verificação estrutural e de vento, a seção de calhas com chuva de projeto e dimensionamento de bocais, extravasores e a compatibilização dos arremates e suportes com o sistema zipado.' };
}

async function build(sql, b) {
  assertBudgetHierarchy(b);
  const before = calculateBudget(b);
  const oldAdmin = before.etapas.find(e => e.id === adminStage);
  assert.deepEqual(before.items.filter(i => i.quantidade === 0).map(i => i.id).sort(), [...encIds].sort());
  const roof = await verifyRoof(sql, b, before);
  const staffRows = b.itens.filter(i => i.etapaId === adminStage && i.tipo === 'item');
  assert.deepEqual(staffRows.map(i => i.codigo).sort(), Object.keys(allocation).sort());
  assert.equal(sum(scope, x => x.months), 24);
  const [encRef] = await sql`select unit,price_not from public.budget_reference_items where company_id=${company} and base_id=${sinapi} and code='93203'`;
  assert.equal(encRef.unit, 'M');
  assert.ok(Number(encRef.price_not) > 0);
  const changed = new Map();
  const staff = staffRows.map(i => {
    const a = allocation[i.codigo];
    assert.equal(i.quantidade, 24);
    const rows = scope.flatMap((p, idx) => {
      const fraction = a.fractions[idx];
      return fraction ? [directRow(`fase-${idx + 1}`, `${p.label} · ${p.months} meses × ${round(fraction * 100)}%`, round(p.months * fraction))] : [];
    });
    const adminSource = 'Premissas orçamentárias de dedicação por fase para obra de 24 meses, em revisão pela redução solicitada em 25/11/2026.';
    const stageNote = 'Os meses-postos equivalentes representam previsão de custo. A dedicação reduzida deve ser validada pelas atribuições, pelo método de contratação e pelas exigências técnicas. A redução preserva o horizonte total da obra. Administração local discriminada no custo direto. ';
    const revised = setMeasurement(i, rows, adminSource, `${stageNote}${a.note} ${i.memorialMedicao?.source ?? ''}`);
    const oldCost = i.composicao;
    if (i.codigo === 'FABEJA-ADM-ESTAGIO-ENG-CIVIL') revised.composicao += ` Referências do preço e requisitos de estágio: ${oldCost}`;
    changed.set(i.id, revised);
    return { code: i.codigo, name: a.name, previousMonths: i.quantidade, months: revised.quantidade, rate: i.precoUnit,
      direct: money(revised.quantidade * i.precoUnit), phases: rows.map(r => ({ label: r.local, equivalentMonths: r.values.quantity })), note: a.note };
  });

  const originalEnc = b.itens.filter(i => encIds.includes(i.id));
  assert.equal(originalEnc.length, 3);
  assert.ok(originalEnc.every(i => i.codigo === '93203' && !i.quantidade && i.precoUnit === Number(encRef.price_not)));
  const mast = originalEnc.find(i => i.id === encIds[0]);
  assert.equal(evidence.wall.length, 141);
  assert.equal(round(sum(evidence.wall, w => w.gross)), 1364.975);
  const wallRows = evidence.wall.filter(w => w.included > 0).map(w => directRow(`parede-${w.id}`,
    `${w.level} · parede ${w.id} · laje de referência ${w.slab}`, w.included));
  const encSource = 'CFP27.rvt, exportação geométrica da arquitetura de 24/11/2026. Eixo de paredes de alvenaria de 15 cm usado na medição por instância.';
  const encNote = 'Metragem por eixo. Para provisão de encunhamento, consideraram-se os trechos com cota superior alinhada à face inferior de laje e dentro da sua envoltória em planta, admitida tolerância de meia espessura nas bordas. O critério é geométrico e não confirma a configuração das juntas. Platibandas, paredes baixas e demais panos sem contato compatível ficaram fora. A composição de espuma PU já cadastrada permanece como referência. Conferir trechos, material e contato em detalhe executivo. Inclui o térreo e o 1º pavimento em uma única linha com memória por instância. ' + sources.enc;
  const enc = setMeasurement({ ...mast, descricao: 'Encunhamento de alvenaria de vedação — medição consolidada, provisão', detailUrl: sources.enc }, wallRows, encSource, encNote);
  assert.equal(enc.quantidade, 868.507);
  changed.set(mast.id, enc);
  const removed = new Set(encIds.slice(1));
  const revised = { ...b, updatedAt: new Date().toISOString(), itens: b.itens.filter(i => !removed.has(i.id)).map(i => changed.get(i.id) ?? i) };
  assertBudgetHierarchy(revised);
  assert.deepEqual(revised.itens.filter(i => !changed.has(i.id)), b.itens.filter(i => !changed.has(i.id) && !removed.has(i.id)));
  assert.deepEqual(revised.etapas, b.etapas);
  assert.deepEqual(revised.composicoesProprias, b.composicoesProprias);
  const after = calculateBudget(revised);
  const newAdmin = after.etapas.find(e => e.id === adminStage);
  const finalEnc = after.items.find(i => i.id === enc.id);
  assert.equal(after.items.filter(i => i.quantidade === 0).length, 0);
  assert.equal(after.items.filter(i => i.codigo === '93203').length, 1);
  assert.equal(after.totalCentavos - before.totalCentavos, newAdmin.totalCentavos - oldAdmin.totalCentavos + finalEnc.totalCentavos);
  assert.ok(after.items.every(i => i.quantidade > 0 && i.custoUnitario > 0));
  revised.memoriaCalculo = { ...b.memoriaCalculo, [journal]: { date: '2026-11-25', before: before.total, after: after.total, direct: after.custoDireto,
    bdi: b.bdi, zeros: 0, sources, roof, admin: { horizon: 24, previous: oldAdmin.custoDireto, direct: newAdmin.custoDireto,
      total: newAdmin.total, previousTotal: oldAdmin.total, share: 100 * newAdmin.custoDiretoCentavos / after.custoDiretoCentavos, staff, scope, originalStaff: staffRows },
    enc: { original: originalEnc, walls: evidence.wall, groups: evidence.wallSummary, gross: 1364.975, quantity: enc.quantidade,
      rate: finalEnc.custoUnitario, total: finalEnc.total, note: encNote } } };
  return revised;
}

async function run(sql) {
  const r = await read(sql, mode === '--apply');
  const data = decodeAppData(r.value);
  const b = data.orcamentos.find(i => i.id === budgetId);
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
    await writeFile(backup, JSON.stringify({ before: b, rowTimestamp: r.updated_at }), { flag: 'wx', mode: 0o600 });
    const next = { ...data, orcamentos: data.orcamentos.map(i => i.id === budgetId ? revised : i) };
    const rows = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at + interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(rows.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return revised.memoriaCalculo[journal];
}

try {
  console.log(JSON.stringify(mode === '--apply' ? await db.begin(run) : await run(db), null, 2));
} finally {
  await db.end();
}
