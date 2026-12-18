import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateBdi } from '../../src/domains/orcamentos/bdi.js';
import { custoComponentes } from '../../src/domains/orcamentos/composition-search.js';
import { itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, exportTo, exportBudgetId] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--export'].includes(mode));
assert.ok(mode !== '--export' || exportTo);
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = mode === '--export' && exportBudgetId ? exportBudgetId : 'dieurms4og6f';
const memKey = 'seisPrecosFontesOficiais20261125';
const PE = '0988a487-3678-4dd2-a607-917b97cf8e93';
const SE = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const source = { SINAPI: 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx', ORSE: 'https://orse.cehop.se.gov.br/' };
const definitions = [
  { id: 'fabeja-r01-el-cabo-1-5', reference: 'ORSE I-14940 + instalação SINAPI 91925',
    parts: [['I', SE, '14940', 1], ['C', PE, '88264', .023], ['C', PE, '88247', .023], ['I', PE, '21127', .0094]],
    note: 'EL11, cabo unipolar de 1,5 mm², 0,6/1 kV e 90 °C. ORSE 14940 é referência de custo da mesma seção, tensão e classe térmica. Confirmar a isolação requerida na especificação. A quantidade da EL11 já inclui 5% e a composição consome 1,00 m/m. Mão de obra e fita pelos coeficientes da SINAPI 91925.' },
  { id: 'fabeja-r01-el-caixa-moldada-180', reference: 'ORSE C-9067', parts: [['C', SE, '9067', 1]],
    note: 'A linha provisória existente de 180 A foi reprificada por analogia com disjuntor tripolar em caixa moldada ORSE 9067, 200 A e 10 kA, com instalação. A amperagem e a capacidade de interrupção do catálogo são parâmetros da analogia de preço. A definição das entradas permanece em revisão posterior, com a concessionária.' },
  { id: 'fabeja-r01-el-dps', reference: 'ORSE C-9041', parts: [['C', SE, '9041', 1]],
    note: 'EL11/11. Referência oficial com fornecimento e instalação para DPS de 275 V e 60 kA. A classe e a capacidade de descarga devem ser compatibilizadas com o projeto elétrico e o quadro de materiais.' },
  { id: 'fabeja-r01-el-aterramento-estrutural', reference: 'ORSE I-9720, I-9783 e C-11273 + SINAPI C-91934, C-88264, C-88247',
    parts: [['I', SE, '9720', 1], ['I', SE, '9783', 1], ['C', SE, '11273', 1], ['C', PE, '91934', 3], ['C', PE, '88264', 2], ['C', PE, '88247', 2]],
    note: 'Provisão de uma ligação ao BEP no detalhe EL11. ORSE 9720, conector cabo-haste TEL-580, é analogia de custo para o conector estrutural TEL-650. Barra zincada de 3/8 pol., 1 m, é analogia de custo para a barra de projeto. Inclui caixa de equipotencialização com instalação, 3 m de cabo instalado e mão de obra complementar para a conexão estrutural. O tipo de conector, a barra e o trajeto dependem do detalhe executivo.' },
  { id: 'fabeja-r01-pci-luminaria', reference: 'ORSE C-11867', parts: [['C', SE, '11867', 1]],
    note: 'Combate a incêndio, quadros 67DBF7 e 67DE6E. 19 unidades no térreo e 18 no primeiro pavimento. A ORSE 11867 é referência oficial de bloco autônomo de sobrepor com instalação. Confirmar fluxo luminoso, potência de 10 W e autonomia requerida em projeto.' },
  { id: 'fabeja-r01-bombas-recalque-inferior', reference: 'ORSE I-674 + SINAPI C-102112', parts: [['I', SE, '674', 1], ['C', PE, '102112', 1]],
    note: 'H04/09, quatro motobombas centrífugas monofásicas de ¾ CV. ORSE 674, BC-91 S/T da mesma potência, é referência de fornecimento por analogia ao modelo BC-92 S 1A. SINAPI 102112 de instalação sem fornecimento foi adotada por analogia. Confirmar ponto de operação, tensão e comando. Tubulações e válvulas têm rubricas próprias.' },
];
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const money = x => Math.round((x + Number.EPSILON) * 100) / 100;
const rowKey = (typ, base, code) => `${typ}:${base}:${code}`;

async function read(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data where company_id=${company}
    and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function compile(sql, before) {
  const parts = definitions.flatMap(d => d.parts);
  const codes = kind => [...new Set(parts.filter(p => p[0] === kind).map(p => p[2]))];
  const [services, inputs, cableAnalytic] = await Promise.all([
    sql`select base_id,code,description,unit,price_not from public.budget_reference_items where company_id=${company} and base_id in (${PE},${SE}) and code in ${sql(codes('C'))}`,
    sql`select base_id,code,description,unit,price_not from public.budget_reference_inputs where company_id=${company} and base_id in (${PE},${SE}) and code in ${sql(codes('I'))}`,
    sql`select item_code,coefficient from public.budget_reference_components where company_id=${company} and base_id=${PE} and composition_code='91925' and item_code in ('88264','88247','21127')`,
  ]);
  const costs = new Map([...services.map(r => [rowKey('C', r.base_id, r.code), r]), ...inputs.map(r => [rowKey('I', r.base_id, r.code), r])]);
  assert.equal(cableAnalytic.length, 3);
  for (const r of cableAnalytic) assert.equal(Number(r.coefficient), definitions[0].parts.find(p => p[2] === r.item_code)[3]);
  const prior = calculateBudget(before);
  const retail = prior.items.filter(i => /varejo/i.test(i.composicao ?? '')).map(i => i.id);
  assert.deepEqual(retail.sort(), definitions.map(x => x.id).sort());
  const original = before.itens.filter(i => definitions.some(d => d.id === i.id));
  const newLines = new Map();
  const comps = [];
  for (const d of definitions) {
    const old = original.find(i => i.id === d.id);
    const components = d.parts.map(([type, base, code, coefficient]) => {
      const r = costs.get(rowKey(type, base, code));
      assert.ok(r && Number(r.price_not) > 0, rowKey(type, base, code));
      const f = base === PE ? 'SINAPI' : 'ORSE';
      return { id: `${d.id}-${type}-${code}`, fonte: f, tipoItem: type === 'C' ? 'COMPOSICAO' : 'INSUMO', codigo: code,
        descricao: r.description, unidade: r.unit.toUpperCase(), coeficiente: coefficient, precoUnit: Number(r.price_not),
        dataBase: base === PE ? '2026-07' : '2026-06', uf: base === PE ? 'PE' : 'SE' };
    });
    const cost = money(custoComponentes(components));
    const note = `${d.note} Fontes oficiais ORSE SE 06/2026 e SINAPI PE 07/2026 sem desoneração, conforme os componentes aplicáveis. ${source.ORSE} ${source.SINAPI}`;
    const item = { ...old, fonte: 'PRÓPRIA', precoUnit: cost, precoRef: cost, composicao: JSON.stringify(components),
      baseData: '2026-07', baseUf: 'PE', detailUrl: source.ORSE };
    if (old.memorialMedicao?.rows?.length) item.memorialMedicao = { ...old.memorialMedicao, signature: itemMemorySignature(item), note };
    newLines.set(d.id, item);
    comps.push({ id: `cpu-${d.id}`, codigo: item.codigo, descricao: item.descricao, unidade: item.unidade, origemFonte: 'PRÓPRIA',
      origemCodigo: d.reference, origemDataBase: '2026-07', origemUf: 'PE', itens: components });
  }
  assert.ok(comps.every(c => !before.composicoesProprias.some(i => i.codigo === c.codigo)));
  const revised = { ...before, updatedAt: new Date().toISOString(), itens: before.itens.map(i => newLines.get(i.id) ?? i),
    composicoesProprias: [...before.composicoesProprias, ...comps] };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  const results = definitions.map(d => {
    const from = prior.items.find(i => i.id === d.id);
    const to = calc.items.find(i => i.id === d.id);
    assert.equal(from.quantidade, to.quantidade);
    assert.equal(from.bdiEfetivo, to.bdiEfetivo);
    return { id: d.id, code: to.codigo, name: to.descricao, quantity: to.quantidade, unit: to.unidade,
      previous: from.custoUnitario, current: to.custoUnitario, reference: d.reference, note: d.note, deltaCents: to.totalCentavos - from.totalCentavos };
  });
  assert.deepEqual(calc.items.filter(i => !newLines.has(i.id)), prior.items.filter(i => !newLines.has(i.id)));
  assert.equal(calc.totalCentavos - prior.totalCentavos, results.reduce((n, x) => n + x.deltaCents, 0));
  assert.ok(calc.items.every(i => i.quantidade > 0 && i.custoUnitario > 0));
  assert.equal(revised.memoriaCalculo.alimentacaoRenovacaoAr20261124, before.memoriaCalculo.alimentacaoRenovacaoAr20261124);
  revised.memoriaCalculo = { ...before.memoriaCalculo, [memKey]: { date: '2026-11-25', before: prior.total, total: calc.total,
    results, original, sources: source, additionalCommercial: ['pjknqk85og6g', 'fabeja-r01-frentes-recalque'] } };
  return revised;
}

async function run(sql) {
  const record = await read(sql, mode === '--apply');
  const dataset = decodeAppData(record.value);
  const b = dataset.orcamentos.find(i => i.id === budgetId);
  assert.ok(b?.obraId === 'da3v6mk9nhy5' && b.status === 'rascunho' && !budgetIsImmutable(b));
  if (b.memoriaCalculo[memKey]) return b;
  assert.notEqual(mode, '--export');
  const revised = await compile(sql, b);
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-seis-antes-${randomUUID()}.json`), JSON.stringify({ before: b, rowTimestamp: record.updated_at }), { flag: 'wx' });
    const next = { ...dataset, orcamentos: dataset.orcamentos.map(i => i.id === budgetId ? revised : i) };
    const changes = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(changes.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return revised;
}

async function exportBudget(b, calc, audit) {
  const bases = await db`select id,source,competence,uf,desonerado,file_name from public.budget_reference_bases where company_id=${company} and desonerado is distinct from true`;
  const nestedCodes = b.composicoesProprias.flatMap(c => c.itens.filter(i => i.tipoItem === 'COMPOSICAO').map(i => i.codigo));
  const codes = [...new Set([...calc.items.map(i => i.codigo), ...nestedCodes, '98556'].filter(Boolean))];
  const components = await db`select base_id,source,composition_code,item_type,item_code,description,unit,coefficient,situation
    from public.budget_reference_components where company_id=${company} and base_id in ${db(bases.map(x => x.id))} and composition_code in ${db(codes)}`;
  const officialCodes = [...new Set([...codes, ...components.map(x => x.item_code)])];
  const [services, inputs] = await Promise.all([
    db`select base_id,code,description,unit,price_not from public.budget_reference_items where company_id=${company} and base_id in ${db(bases.map(x => x.id))} and code in ${db(officialCodes)}`,
    db`select base_id,code,description,unit,price_not from public.budget_reference_inputs where company_id=${company} and base_id in ${db(bases.map(x => x.id))} and code in ${db(officialCodes)}`,
  ]);
  await writeFile(exportTo, JSON.stringify({ budget: b, calc, referenceBases: bases, components, services, inputs,
    audit, computedBdi: calculateBdi(b.bdiParams) }));
}

try {
  const b = mode === '--apply' ? await db.begin(run) : await run(db);
  if (mode === '--apply') {
    const latest = decodeAppData((await read(db)).value).orcamentos.find(i => i.id === budgetId);
    assert.deepEqual(latest, b);
  }
  const calc = calculateBudget(b);
  const { original, ...six } = b.memoriaCalculo[memKey];
  const extra = b.memoriaCalculo.reservatoriosPrecosOficiais20261125;
  const scope = b.memoriaCalculo.exclusaoEntradasEletricas20261125?.publico;
  const closure = b.memoriaCalculo.conferenciaCapaUnifilar20261125?.publico;
  const page4 = b.memoriaCalculo.validacaoPendenciasPagina420261125?.publico;
  const roofOrse = b.memoriaCalculo.conferenciaCoberturaCalhasOrse20261125?.publico;
  const latestReview = b.memoriaCalculo.conciliacaoProjetoExecucao20261125?.publico;
  const documentedScope = b.memoriaCalculo.conferenciaItensDocumentados20261125?.publico;
  const electricalNotes = b.memoriaCalculo.arquivoNotasCaixasEletricas20261125?.publico;
  const budgetNotes = b.memoriaCalculo.arquivoNotasOrcamento20261125?.publico;
  const cassette = b.memoriaCalculo.composicaoOficialCassete3600020261125?.publico;
  const additionalCassettes = b.memoriaCalculo.composicoesOficiaisCassetes486020261125?.publico;
  const allOwn = b.memoriaCalculo.auditoriaComposicoesPropriasR0220261125?.publico;
  const roofCurve = b.memoriaCalculo.auditoriaCurvaDN60FaceSuperiorR0220261125?.publico;
  const pages34 = b.memoriaCalculo.conferenciaDocumentalPaginas3e4R0220261125?.publico;
  const cpNumbers = b.memoriaCalculo.padronizacaoCodigosPropriosR0220261125;
  const cpSources = b.memoriaCalculo.montagemFontesPropriasR0220261126?.publico ??
    b.memoriaCalculo.auditoriaFontesPropriasR0220261126?.publico;
  const page4Review = b.memoriaCalculo.conferenciaPagina4R0220261126?.publico;
  const gutterReview = b.memoriaCalculo.conciliacaoCalhasR0220261126?.publico;
  const audit = mode === '--export' && extra ? { ...six, total: cpSources?.total ?? roofCurve?.total ?? allOwn?.total ?? additionalCassettes?.total ?? cassette?.total ?? closure?.total ?? scope?.total ?? extra.total, results: [...six.results, ...extra.results],
    sources: { ...six.sources, ...extra.sources }, additionalCommercial: [], latest: { before: extra.before, total: extra.total, results: extra.results },
    scope, closure, page4, roofOrse, latestReview, documentedScope, electricalNotes, budgetNotes, cassette, additionalCassettes, allOwn, roofCurve, pages34, cpNumbers, cpSources, page4Review, gutterReview } : six;
  if (mode === '--export') {
    assert.equal(calc.total, audit.total);
    await exportBudget(b, calc, audit);
  }
  console.log(JSON.stringify({ mode, services: calc.qtdItens, direct: calc.custoDireto, ...audit }, null, 2));
} finally {
  await db.end();
}
