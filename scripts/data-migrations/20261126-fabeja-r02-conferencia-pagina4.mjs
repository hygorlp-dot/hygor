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
const dataFile = JSON.parse(await readFile(join(folder, 'catalogo-todas.json'), 'utf8'));
const inputs = new Map(dataFile.inputs.map(item => [item.source + '/' + item.code, item]));
const publishedRate = (source, code) => {
  const row = inputs.get(source + '/' + code);
  assert.ok(row?.price_not != null && Number(row.price_not) > 0);
  return Number(row.price_not);
};
const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
const br = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const company = 'arcd', id = '01629a6b3cec', key = 'arced_ponto_v1__orcamentos';
const memoryKey = 'conferenciaPagina4R0220261126';
const links = {
  sinapi: 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/paginas/default.aspx',
  orse: 'https://orse.cehop.se.gov.br/downloads/20260601-00.ORSE',
  tcu: 'https://licitacoesecontratos.tcu.gov.br/4-4-3-6-orcamento-detalhado-do-custo-global-da-obra/',
  technicalRoof: 'https://kingspan-isoeste.com.br/solucoes-kingspan/sistema-de-cobertura-telha-zipada-dupla/',
};
const doubts = new Map([
  ['CP-001', 'A hora SINAPI 532 é remuneração do assistente técnico. Seu emprego como referência de custo de estágio não comprova a bolsa nem o regime de encargos. Validar a base da bolsa de 30 h/semana, o transporte e o seguro.'],
  ['CP-007', 'O SINAPI 135 é semiflexível. O preço de 4,50 kg/m² por analogia não demonstra a previsão da camada flexível com fibras, a dosagem ou a potabilidade. A especificação do reservatório é necessária para validar o preço.'],
  ['CP-011', 'O ORSE 12786 precifica um CLP com expansão. O projeto não indica se a alternância será por CLP, relé dedicado ou outro arranjo. O diagrama deve discriminar a solução e eliminar sobreposição de fonte, interfaces e proteção.'],
  ['CP-051', 'O insumo ORSE 13482 é TP40 trapezoidal. Conferir, na solução zipada de 3,58%, a conformação, os clipes, a fixação e a execução das juntas. O preço do insumo não comprova cobertura dessas operações.'],
  ['CP-071', 'A diferença entre dois conjuntos piso-teto de 48.000 BTU/h é transferida ao cassete. O par também muda a classificação energética publicada. O diferencial não isola o custo do inverter.'],
  ['CP-072', 'A diferença entre dois conjuntos piso-teto de 36.000 BTU/h é transferida ao cassete. O par também muda a classificação energética publicada. O diferencial não isola o custo do inverter.'],
  ['CP-073', 'Aplica-se o adicional absoluto de 48.000 BTU/h ao cassete de 60.000 BTU/h. É extrapolação entre capacidades e formatos, além da diferença energética do par.'],
  ['CP-077', 'ORSE 9042 tem 560 m³/h e 15 mmca. ORSE 7222 é caixa de filtro F3. Validar o ponto de operação de 480 m³/h, o conjunto G4+M5 e a produtividade do saldo de instalação.'],
  ['CP-078', 'ORSE 8539 tem a vazão nominal de 1.500 m³/h, mas a pressão publicada é de 20 mmca. ORSE 7222 é caixa F3. Validar pressão, filtragem G4+M5 e montagem.'],
  ['CP-079', 'O ORSE 11574 traz difusor tamanho 9. Validar dimensões, vazão e perda de carga dos 48 pontos, além da transferência da montagem de uma grelha de insuflamento.'],
  ['CP-080', 'A analogia de aletas usa brise ORSE 9360. Validar o perfil da veneziana 400 × 400 mm, a tela e a produtividade de 0,25 h por profissional e unidade.'],
]);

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
  const pricing = budget.memoriaCalculo.montagemFontesPropriasR0220261126.publico;
  const oldPage = budget.memoriaCalculo.auditoriaDocumentalPaginas34R0220261125?.publico ??
    Object.values(budget.memoriaCalculo).find(record => record?.publico?.hydraulic?.viewId === 12075836)?.publico;
  assert.ok(oldPage && oldPage.roofQuantity === 1508.13 && oldPage.gutterQuantity === 69.6);
  const calc = calculateBudget(budget);
  assert.equal(calc.total, pricing.total);
  assert.equal(calc.qtdItens, 410);
  const comps = new Map(budget.composicoesProprias.map(comp => [comp.codigo, comp]));
  const lines = new Map(calc.items.map(line => [line.codigo, line]));
  const noteById = new Map();
  const review = pricing.changes.map(change => {
    const comp = comps.get(change.code);
    assert.equal(comp.itens.length > 0, true);
    assert.ok(comp.itens.every(part => ['ORSE', 'SINAPI'].includes(part.fonte)));
    const amount = round(comp.itens.reduce((sum, part) => sum + part.coeficiente * part.precoUnit, 0));
    const line = lines.get(change.code);
    assert.equal(amount, line.custoUnitario);
    assert.equal(line.total, change.lineTotal);
    assert.equal(line.quantidade, change.quantity);
    const note = doubts.get(change.code);
    assert.ok(note);
    noteById.set(line.id, note);
    return { code: change.code, description: line.descricao, quantity: line.quantidade, unit: line.unidade,
      amount, total: line.total, note };
  });
  assert.equal(review.length, 11);
  const cassetteTests = [
    ['CP-072', 36000, '43198', '42419', '43187', 36000],
    ['CP-071', 48000, '43199', '42420', '43188', 48000],
    ['CP-073', 60000, '43200', '42420', '43188', 48000],
  ].map(([code, capacity, cassetteCode, inverterCode, fixedCode, comparisonCapacity]) => {
    const line = lines.get(code);
    const [equipment, ...assembly] = comps.get(code).itens;
    const cassette = publishedRate('SINAPI', cassetteCode);
    const inverter = publishedRate('SINAPI', inverterCode);
    const fixed = publishedRate('SINAPI', fixedCode);
    const increment = round(inverter - fixed);
    const labor = round(assembly.reduce((sum, part) => sum + part.coeficiente * part.precoUnit, 0));
    assert.equal(cassette, equipment.precoUnit);
    assert.equal(round(increment + cassette), round(equipment.coeficiente * equipment.precoUnit));
    assert.equal(round(cassette + increment + labor), line.custoUnitario);
    const directOnOff = round(cassette + labor);
    const deltaInverter = round(line.total - round(round(line.quantidade * directOnOff) * (1 + line.bdiEfetivo / 100)));
    return { code, capacity, quantity: line.quantidade, cassetteCode, inverterCode, fixedCode, comparisonCapacity, cassette,
      inverter, fixed, increment, labor, amount: line.custoUnitario, total: line.total, deltaInverter, directOnOff };
  });
  const cassetteImpact = round(pricing.changes.filter(x => ['CP-071', 'CP-072', 'CP-073'].includes(x.code))
    .reduce((total, line) => total + line.delta, 0));
  const roofLine = lines.get('CP-051');
  assert.equal(roofLine.quantidade, 1508.13);
  const [upper, ...roofParts] = comps.get('CP-051').itens;
  assert.equal(upper.codigo, '13482');
  assert.equal(upper.tipoItem, 'INSUMO');
  const formed = publishedRate('ORSE', '13482');
  const raw = publishedRate('ORSE', '580');
  const rest = round(roofParts.reduce((sum, part) => sum + part.coeficiente * part.precoUnit, 0));
  assert.equal(round(upper.coeficiente * formed + rest), roofLine.custoUnitario);
  const roof = { code: 'CP-051', formed, raw, coefficient: upper.coeficiente, quantity: roofLine.quantidade,
    analogUpper: round(formed * upper.coeficiente), rawUpper: round(raw * upper.coeficiente), rest,
    amount: roofLine.custoUnitario, total: roofLine.total, impact: pricing.changes.find(item => item.code === 'CP-051').delta };
  const gutterIds = oldPage.hydraulic.rows;
  const gutterLength = round(gutterIds.reduce((sum, row) => sum + row.length, 0));
  const gutterLine = lines.get('94229');
  assert.equal(gutterLength, 115.94);
  assert.equal(gutterLine.quantidade, 69.6);
  assert.ok(gutterIds.every(row => row.area * row.rain / 60 === row.flow));
  const difference = round(gutterLength - gutterLine.quantidade);
  const outlets = gutterIds.reduce((sum, row) => sum + row.outlets, 0);
  assert.equal(outlets, 7);
  const admin = calc.etapas.find(stage => stage.id === 'us7lhhr8lewo');
  assert.equal(admin.custoDireto, 527343.11);
  const adminShare = round(100 * admin.custoDireto / calc.custoDireto);
  const rows = [
    ['Elétrica', 'Reconciliação registrada', 'EL-11 e unifilar conciliados no orçamento. Cinco curvas DN60 e PE de 16 mm² documentados. Entradas elétricas excluídas conforme memorial.'],
    ['ISS', 'Fundamentação confirmada', 'ISS de 5% conforme Lei Municipal 3.738/2025, com BDI do orçamento de 24,89%.'],
    ['Encargos ORSE', 'Demonstrativo no anexo 07', 'Base de junho/2026, com demonstrativo oficial de horistas e mensalistas.'],
    ['Cobertura e calhas', 'Tabela e pranchas anexadas', `Calhas: ${br(gutterLength)} m no Revit e ${br(gutterLine.quantidade)} m no ERP. Conciliar os ${br(difference)} m e as saídas da H07. Vincular detalhes metálicos, apoios, bocais e extravasores, e a movimentação das duas treliças menores.`],
    ['Encunhamento', 'Junta a especificar', '868,507 m candidatos em 95 paredes. Vincular o detalhe de junta e material antes de aprovar SINAPI 93203, que prevê espuma de poliuretano.'],
    ['Impermeabilização', 'Sistema a especificar', '92,00 m² estimados em dois reservatórios de 32.000 L. Aprovar o sistema para água potável, arremates, passagens e ensaio. A indicação da H01 para caixa de inspeção tem outro escopo.'],
    ['Comando de bombas', 'Diagrama a vincular', 'H04 e EL-10 sustentam quatro bombas e dois pontos de alimentação. Vincular esquema de comando, proteções e lógica de alternância aos dois quadros.'],
    ['Administração local', 'Efetivo a validar', `R$ ${br(admin.custoDireto)} de custo direto em 24 meses, ou ${br(adminShare)}% de R$ ${br(calc.custoDireto)}. Validar dedicações, frentes, segurança e a base do estágio.`],
    ['Analogias de preços', 'Aceite técnico pendente', 'Foram reexecutadas as contas das 11 CPUs. Cassetes e telha zipada concentram R$ 568.941,06 de aumento. Falta comprovar a representatividade dos preços e aceitar as demais analogias.'],
    ['Responsabilidade técnica', 'Registro e assinaturas pendentes', 'Anexar o registro de responsabilidade técnica aplicável ao orçamento da R02. Colher as assinaturas previstas no termo após resolver as condições técnicas.'],
  ];
  const details = [
    ['Calhas e saídas', 'A tabela 12075836 tem seis trechos, 115,94 m e sete saídas sugeridas. A H07 mostra nove chamadas DN100, duas com o rótulo AP-08. A diferença de 46,34 m não identifica itens adicionais sem a correspondência trecho a trecho.'],
    ['Seção de calha', 'Seção do modelo de 15 × 10 cm, com fundo e laterais somando 35 cm de largura desenvolvida antes de abas e dobras. A SINAPI 94229 usada no ERP considera 100 cm. Confirmar a seção e o desenvolvimento antes de recompor o preço. Os 225 L/min de cada linha correspondem a 90 × 150 ÷ 60, e a repetição requer conferir as áreas contribuintes.'],
    ['Treliças', '64 peças modeladas e 62 com içamento por guindaste no ERP. Vincular o plano de movimentação para as peças menores 848896 e 850313 e conferir apoios e ligações executivos.'],
    ['Encunhamento', '500,652 + 367,855 = 868,507 m geográficos. A medição por eixo permanece como provisão até o detalhe definir juntas e material por ambiente.'],
    ['Reservatórios', '2 × (3,68² + 4 × 3,68 × 2,205) = 92,00 m². A altura é inferida do modelo. O detalhamento e a estanqueidade ainda exigem validação.'],
    ['Comando', 'Dois conjuntos de duas bombas, com os pontos de alimentação na EL-10. O CLP do ORSE é referência de preço, e o diagrama da solução é necessário para identificar cada componente.'],
    ['Administração', rows[7][2]],
    ['Formação do preço', 'A conferência distingue soma aritmética, comparabilidade técnica e aceite. A fonte oficial permite rastrear o insumo, mas a sua descrição e seus coeficientes devem representar o serviço previsto.'],
  ];
  // Reexecute the geometric calculation without changing the project quantity.
  assert.equal(round(2 * (3.68 ** 2 + 4 * 3.68 * 2.205)), 92);
  assert.equal(round(cassetteImpact + roof.impact), 568941.06);
  noteById.set(gutterLine.id, details[0][1] + ' ' + details[1][1]);
  noteById.set(lines.get('93203').id, details[3][1]);
  const itens = budget.itens.map(item => {
    const note = noteById.get(item.id);
    if (!note) return item;
    const next = { ...item, memorialMedicao: { ...item.memorialMedicao,
      note: [item.memorialMedicao?.note, 'Conferência da página 4 · 26/11/2026. ' + note].filter(Boolean).join('\n\n') } };
    next.memorialMedicao.signature = itemMemorySignature(next);
    return next;
  });
  const publico = { date: '2026-11-26', total: calc.total, direct: calc.custoDireto, admin: admin.custoDireto, adminShare,
    count: calc.qtdItens, rows, details, review, cassetteTests, cassetteImpact, roof, links };
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens,
    memoriaCalculo: { ...budget.memoriaCalculo, [memoryKey]: { publico } } };
  const after = calculateBudget(revised);
  assert.deepEqual(after.etapas, calc.etapas);
  assert.equal(after.totalCentavos, calc.totalCentavos);
  assert.deepEqual(after.items.map(line => [line.id, line.quantidade, line.totalCentavos]),
    calc.items.map(line => [line.id, line.quantidade, line.totalCentavos]));
  if (mode === '--apply') {
    await writeFile(join(folder, `antes-conferencia-page4-${randomUUID()}.json`), JSON.stringify(budget), { flag: 'wx' });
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
  await writeFile(join(folder, `conferencia-page4-${mode.slice(2)}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ total: report.total, adminShare: report.adminShare, cassetteImpact: report.cassetteImpact,
    cassetteTests: report.cassetteTests, roof: report.roof, checks: report.rows.length }));
} finally {
  await db.end();
}
