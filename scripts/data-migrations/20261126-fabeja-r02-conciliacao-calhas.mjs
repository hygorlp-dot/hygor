import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, folder] = process.argv.slice(2);
assert.ok(folder && ['--dry-run', '--apply'].includes(mode));
const evidence = JSON.parse(await readFile(join(folder, 'evidencia-conciliacao-calhas.json'), 'utf8'));
const company = 'arcd', id = '01629a6b3cec', key = 'arced_ponto_v1__orcamentos';
const memoryKey = 'conciliacaoCalhasR0220261126';
const round = n => Number(n.toFixed(2));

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
  if (budget.memoriaCalculo[memoryKey]) return budget.memoriaCalculo[memoryKey].publico;
  assert.ok(budget.memoriaCalculo.conferenciaPagina4R0220261126?.publico);
  const prior = Object.values(budget.memoriaCalculo).find(record => record?.publico?.hydraulic?.viewId === 12075836)?.publico;
  assert.equal(evidence.pdfHash, prior.documents['19-FABEJA-H04-H07-H09-recalque-e-pluvial.pdf'].sha256);
  assert.equal(evidence.scheduleHash, prior.documents['21-FABEJA-Revit-tabela-original-calhas.csv'].sha256);
  assert.deepEqual(evidence.schedule, prior.hydraulic);
  const gutter = budget.itens.find(i => i.id === 'fabeja-r01-cob-calhas');
  const pipe = budget.itens.find(i => i.id === '7wr8i70ck6lr');
  const box = budget.itens.find(i => i.id === 'ref-fabeja-FABEJA-CP');
  assert.deepEqual([gutter.codigo, gutter.quantidade, gutter.precoUnit, pipe.quantidade, box.quantidade],
    ['94229', 69.6, 152.99, 142.21, 9]);
  const measure = gutter.memorialMedicao.rows.map(r => r.values.quantity);
  assert.deepEqual(measure, [50.6, 19]);
  const measured = round(measure.reduce((sum, length) => sum + length, 0));
  const model = round(evidence.schedule.rows.reduce((sum, segment) => sum + segment.length, 0));
  const difference = round(model - measured);
  assert.deepEqual([model, measured, difference], [115.94, 69.6, 46.34]);
  const width = evidence.schedule.width + 2 * evidence.schedule.height;
  const modelOutlets = evidence.schedule.rows.flatMap(segment => Array(segment.outlets).fill(segment.diameter));
  assert.deepEqual([width, modelOutlets.filter(dn => dn === 100).length,
    modelOutlets.filter(dn => dn === 75).length], [35, 5, 2]);
  assert.equal(evidence.points.filter(p => p.dn === 100).length, 9);
  const calc = calculateBudget(budget);
  const pageText = 'O ERP mantém os 69,60 m dos dois encontros. O anexo 22 demonstra 115,94 m em seis trechos distintos do modelo hidrossanitário, sem vínculo comprovado com os encontros. A H07 marca nove chamadas DN100, enquanto a tabela calcula sete saídas. Pendentes a identificação trecho a trecho, os bocais, o desenvolvimento de chapa e o detalhe executivo.';
  const notes = [
    'Quantidade no ERP: 50,60 + 19,00 = 69,60 m. Exportação da tabela Revit 12075836: 22,77 + 12,16 + 6,75 + 9,91 + 23,90 + 40,45 = 115,94 m. Diferença: 46,34 m. Nenhuma das 63 combinações de trechos completos reproduz 69,60 m; a mais próxima é 69,27 m, sem equivalência comprovada. A tabela indica chapa galvanizada nº 24, 15 × 10 cm e caimento de 0,5%. Desenvolvimento geométrico mínimo de 15 + 2 × 10 = 35 cm, antes de abas e dobras. A CPU SINAPI 94229 (100 cm) segue provisória. Confirmar correspondência dos trechos, desenvolvimento, bocais e extravasores antes de alterar a rubrica. Ver anexo 22 do pacote.',
    'H09/09 confirma os 142,21 m de PVC pluvial Série Normal DN100 já lançados. A H07/09 contém nove chamadas DN100, com AP-08 em duas posições. Na tabela Revit 12075836 constam cinco saídas com DN100 mínimo e duas com DN75 mínimo calculado no trecho 25475028. O exportado não identifica a descida AP de cada trecho. A contagem de chamadas não demonstra novos comprimentos ou bocais. Ver anexo 22 do pacote.',
    'H09/09 confirma nove caixas de passagem pluvial já lançadas. Esta quantidade é a contagem de caixas da lista de materiais da prancha. Sua correspondência aos bocais e às descidas deve ser demonstrada em planta; ver anexo 22 do pacote.',
  ];
  const status = [
    ['Extensão', '50,60 + 19,00 = 69,60 m no ERP. A tabela Revit registra 115,94 m. O saldo de 46,34 m permanece apenas na memória de conciliação, pois não foi demonstrado como trecho adicional.'],
    ['Localização', 'Os dois encontros vêm da geometria exportada do CFP27. A tabela hidrossanitária fornece seis IDs próprios. O conjunto disponível não traz o vínculo entre esses IDs, os encontros do CFP27 e as chamadas AP da H07. As comparações de extensões não vincularam os trechos.'],
    ['Saídas', 'Na H07 há nove chamadas DN100 e oito rótulos distintos. No Revit, o cálculo sugere cinco DN100 e duas DN75 no trecho 25475028. A posição das duas marcações AP-08 está discriminada neste anexo. Não foi quantificado bocal adicional.'],
    ['Rede pluvial no ERP', 'A H09 discrimina 142,21 m de tubo PVC Série Normal DN100 e nove caixas de passagem pluvial de alvenaria, ambos já orçados. A metragem é da rede pluvial indicada na lista de materiais e a contagem é de caixas.'],
    ['Seção e chapa', 'Tabela Revit: fundo de 15 cm, laterais de 10 cm, aço galvanizado nº 24 e caimento 0,5%. Desenvolvimento geométrico mínimo 35 cm. Faltam abas, dobras e detalhe de fixação. SINAPI 94229 tem desenvolvimento de 100 cm e permanece como preço provisório. As referências SINAPI 94227 (33 cm), 94228 (50 cm) e ORSE 9965 (40 cm, seção 12/12/12 cm) não comprovam o desenvolvimento da calha de projeto.'],
    ['Condição de liberação', 'Vincular cada trecho ao encontro e à saída da H07, resolver a repetição de AP-08, verificar a área contribuinte de cada trecho e anexar detalhe de seção, bocais, apoios e extravasores para consolidar o quantitativo e a composição.'],
  ];
  const ids = [gutter.id, pipe.id, box.id];
  const itens = budget.itens.map(i => {
    const position = ids.indexOf(i.id);
    if (position < 0) return i;
    const existing = i.memorialMedicao ?? {
      version: 1, model: 'direct', unit: i.unidade, signature: itemMemorySignature(i),
      active: true, origin: 'manual', source: 'Hidrossanitário CFP · H09/09 · anexo 19',
      rows: [{ id: 'h09-lista-pluvial', local: position === 1 ? 'H09/09 · Tubos rígidos pluviais' :
        'H09/09 · Caixas de passagem pluvial', operation: 'add', values: { quantity: i.quantidade } }],
    };
    const memorialMedicao = { ...existing, note: [existing.note,
      'Conciliação documental das calhas · 26/11/2026. ' + notes[position]].filter(Boolean).join('\n\n') };
    const quantity = calculateItemMemory(memorialMedicao, i.unidade);
    assert.ok(quantity.valid && quantity.total === i.quantidade, i.id);
    return { ...i, memorialMedicao };
  });
  const publico = { date: '2026-11-26', total: calc.total, model, measured, difference, width, pageText, status,
    points: evidence.points, segments: evidence.schedule.rows, matches: evidence.matches, annotated: ids,
    hashes: { h07h09: evidence.pdfHash, schedule: evidence.scheduleHash } };
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens,
    memoriaCalculo: { ...budget.memoriaCalculo, [memoryKey]: { publico } } };
  const after = calculateBudget(revised);
  assert.deepEqual(after.etapas, calc.etapas);
  assert.equal(after.totalCentavos, calc.totalCentavos);
  assert.deepEqual(after.items.map(i => [i.id, i.quantidade, i.totalCentavos]),
    calc.items.map(i => [i.id, i.quantidade, i.totalCentavos]));
  if (mode === '--apply') {
    await writeFile(join(folder, `antes-conciliar-calhas-${randomUUID()}.json`), JSON.stringify(budget), { flag: 'wx' });
    const next = { ...data, orcamentos: data.orcamentos.map(row => row.id === id ? revised : row) };
    const updated = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(await load(sql), next);
  }
  return publico;
}
try {
  const report = mode === '--apply' ? await db.begin(run) : await run(db);
  if (mode === '--apply') {
    const updated = (await load(db)).orcamentos.find(row => row.id === id);
    assert.deepEqual(updated.memoriaCalculo[memoryKey].publico, report);
    assert.equal(calculateBudget(updated).total, report.total);
  }
  console.log(JSON.stringify({ total: report.total, model: report.model, measured: report.measured,
    difference: report.difference, width: report.width, annotated: report.annotated }));
} finally {
  await db.end();
}
