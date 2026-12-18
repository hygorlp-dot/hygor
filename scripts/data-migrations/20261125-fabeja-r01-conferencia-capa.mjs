import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply'].includes(mode));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'conferenciaCapaUnifilar20261125';
const source = 'Elétrico CFP2027.pdf · EL-09/11 (p. 9), EL-10/11 (p. 11) e EL-11/11 (p. 10).';
const law = 'https://sapl.belojardim.pe.leg.br/media/sapl/public/normajuridica/2025/5575/1764767620_d8db5cc060183a811a0f.pdf';
const orse = 'https://orse.cehop.se.gov.br/composicao.asp?font_sg_fonte=ORSE&peri_nr_ano=2026&peri_nr_mes=6&peri_nr_ordem=1&serv_nr_codigo=7916';
const feeders = [
  ['1,2,3', 'Adm e Pátio', 35, 16, 125],
  ['6,7,8', 'Salas Térreo 01', 35, 16, 125],
  ['11,12,13', '1º Pavimento', 35, 16, 125],
  ['14,15,16', 'Auditório', 35, 16, 80],
  ['17,18,19', 'Pavimento 1 B', 70, 35, 150],
  ['20,21,22', 'Salas Térreo 02', 35, 16, 100],
];
const addNote = (item, note) => ({ ...item, composicao: [item.composicao, note].filter(Boolean).join('\n\n') });
const boundary = 'As seções dos seis alimentadores a jusante do QDC Geral foram conferidas no unifilar da EL-10. O medidor e a proteção a montante aparecem com dados incompletos, incluindo 0 A e 0 kA, sem metragem de ramal de entrada identificável no quadro. A exclusão das entradas permanece registrada. Cabe ao projetista conferir os percursos individuais dos condutores internos e documentar o ponto de interface.';

async function read(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function revise(sql) {
  const record = await read(sql, mode === '--apply');
  const data = decodeAppData(record.value);
  const before = data.orcamentos.find(i => i.id === budgetId);
  assert.ok(before?.obraId === 'da3v6mk9nhy5' && before.status === 'rascunho' && !budgetIsImmutable(before));
  if (before.memoriaCalculo[memoryKey]) return before;
  const prior = calculateBudget(before);
  const scopeHistory = before.memoriaCalculo.exclusaoEntradasEletricas20261125;
  const admin = before.memoriaCalculo.redimensionamentoAdministracaoLocal20261125;
  assert.equal(prior.total, scopeHistory.publico.total);
  assert.equal(before.bdiParams.iss, 5);
  assert.deepEqual(admin.lines.map(i => i.months), [7.5, 11, 24, 4.5, 0, 6]);
  const items = new Map(before.itens.map(item => [item.id, item]));
  const wire = new Map([[16, 81.13], [35, 716.96], [70, 309.28]].map(([size, expected]) => {
    const item = items.get(`fabeja-r01-el-cabo-${size}`);
    assert.equal(item?.quantidade, expected);
    return [size, item];
  }));
  const schedule35 = 159.91;
  const schedule70 = 77.32;
  const deltaM = Math.round((schedule35 - wire.get(16).quantidade) * 100) / 100;
  const measurement = 'O unifilar indica um PE de 16 mm² em cada um dos cinco ramais internos de 35 mm², junto às fases e ao neutro. A EL-11 totaliza 159,91 m por condutor ativo de 35 mm² e registra 81,13 m de PE de 16 mm². Para orçamento, adotado PE pelo mesmo percurso agregado dos condutores ativos, total de 159,91 m e complemento de 78,78 m. Os quantitativos da EL-11 já incluem 5% de perdas. Conferir no detalhamento os comprimentos individuais e eventual compartilhamento de trechos.';
  const edits = new Map([
    [wire.get(16).id, { ...addNote(wire.get(16), measurement), quantidade: schedule35,
      memorialMedicao: { version: 1, model: 'direct', unit: 'M', active: true, origin: 'manual',
        signature: itemMemorySignature(wire.get(16)), source, note: measurement,
        rows: [
          { id: 'el11-pe16-listado', local: 'EL-11 · PE de 16 mm² listado', operation: 'add', values: { quantity: wire.get(16).quantidade } },
          { id: 'el10-pe16-complemento', local: 'EL-10 · complemento dos cinco alimentadores internos', operation: 'add', values: { quantity: deltaM } },
        ] } }],
    [wire.get(35).id, addNote(wire.get(35), 'EL-10 e EL-11 conciliadas em agregado. Cinco saídas internas usam 4 × 35 mm², com 159,91 m por cor. A saída para Pavimento 1 B usa PE 35 mm², com 77,32 m. Total de 716,96 m.')],
    [wire.get(70).id, addNote(wire.get(70), 'EL-10 e EL-11 conciliadas em agregado. Saída interna para Pavimento 1 B, circuitos 17, 18 e 19. Três fases e um neutro com 77,32 m por cor. Total de 309,28 m.')],
  ]);
  for (const [id, note] of [
    ['fabeja-r01-renova-eletrica-reforcos', boundary],
    ['30g7rbe5og6g', 'Conferência da SINAPI 93203. O serviço de referência é fixação de alvenaria de vedação com espuma de poliuretano expansiva. Medição consolidada de 500,652 m no térreo e 367,855 m no 1º pavimento. O detalhe executivo deve confirmar a junta, o material e as exigências de desempenho de cada frente.'],
    ['pjknqk85og6g', 'Aceitação da impermeabilização interna condicionada à comprovação de compatibilidade do sistema completo para contato com água potável e ensaio de estanqueidade. O preço oficial de referência não comprova a aptidão do produto.'],
    ['fabeja-r01-frentes-recalque', 'A H04/09 confirma dois pares de motobombas. Para o aceite do comando, conferir diagrama de força e comando, correntes de placa, níveis, atuação das proteções, alternância e teste de falha. A composição orçada contempla dois painéis e teste funcional local.'],
  ]) {
    assert.ok(items.has(id), id);
    edits.set(id, addNote(items.get(id), note));
  }
  const revised = {
    ...before,
    updatedAt: new Date().toISOString(),
    itens: before.itens.map(item => edits.get(item.id) ?? item),
    memoriaCalculo: {
      ...before.memoriaCalculo,
      exclusaoEntradasEletricas20261125: { ...scopeHistory, publico: { ...scopeHistory.publico, limits: boundary } },
    },
  };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  const previousWire = prior.items.find(i => i.id === wire.get(16).id);
  const nextWire = calc.items.find(i => i.id === wire.get(16).id);
  assert.equal(nextWire.quantidade, schedule35);
  assert.equal(nextWire.custoUnitario, previousWire.custoUnitario);
  assert.equal(calc.qtdItens, prior.qtdItens);
  assert.equal(calc.totalCentavos - prior.totalCentavos, nextWire.totalCentavos - previousWire.totalCentavos);
  assert.ok(scopeHistory.publico.provisions.every(i => !revised.itens.some(item => item.id === i.id)));
  assert.ok(calc.items.every(i => i.quantidade > 0 && i.custoUnitario > 0));
  const adminShare = Number((admin.adminDirect / calc.custoDireto * 100).toFixed(2));
  const checks = [
    ['Elétrica', 'Quantitativo corrigido no ERP', measurement],
    ['ISS', 'Fundamentação confirmada', 'ISS de 5% para o item 7.02 do Anexo II da Lei Municipal 3.738/2025, art. 165. O BDI conserva a base integral do preço do serviço, sem dedução presumida de materiais. Eventual exclusão exige produção fora do local, venda separada com ICMS e comprovação fiscal. BDI de 24,89%.'],
    ['Encargos ORSE', 'Composição conferida. Demonstrativo integral pendente', 'A base ORSE 06/2026 está vinculada no ERP. Na CPU oficial 7916, o custo de R$ 52,42/m inclui R$ 3,99 de encargos sociais e R$ 0,28 de terceiros. R$ 52,42 − (0,02 × R$ 42,38) = R$ 51,57/m, devido à perda já medida. A conferência dessa CPU não substitui o demonstrativo horista e mensalista da competência.'],
    ['Encunhamento', 'Medição e composição conferidas', '868,507 m = 500,652 m no térreo + 367,855 m no 1º pavimento. SINAPI 93203 corresponde à fixação com espuma de poliuretano expansiva. A junta deve ser validada no detalhe executivo de cada frente.'],
    ['Administração local', 'Custo reconciliado. Dedicações a validar', `Custo direto de R$ 511.224,89 ou ${adminShare.toFixed(2).replace('.', ',')}% do custo direto da R01. Em 24 meses, são 7,5 meses-postos de engenheiro, 11 de mestre, 24 de técnico de segurança, 4,5 de almoxarife e 6 de estágio supervisionado. Validar cobertura das frentes e dimensionamento da segurança conforme efetivo e risco.`],
    ['Cobertura metálica', 'Medições rastreadas. Dimensionamento pendente', 'Projeção horizontal de 1.508,13 m², inclinação aproximada de 3,58%, 62 treliças, 69,60 m de calhas e 232,18 m de rufos. Faltam detalhes de terças, contraventamentos, ligações e apoios, e verificação hidráulica das calhas com chuva de projeto, seção, saídas e extravasamento.'],
    ['Impermeabilização', 'Custo e área rastreados. Sistema a aprovar', '92,00 m² internos nos dois reservatórios. SINAPI e PNCP sustentam o preço. Especificação e comprovação de aptidão do sistema para contato com água potável, além do critério de ensaio de estanqueidade, devem integrar o memorial executivo.'],
    ['Comando de bombas', 'Quantidade e preço conferidos. Diagrama pendente', 'H04/09, detalhes 4 a 9, confirma dois conjuntos, um painel por par de bombas. A CPU considera alternância e teste funcional. Faltam diagrama de força e comando e dados de placa, de sensores e de proteções para conferir as faixas e o intertravamento.'],
    ['Analogias de preços', 'Evidências oficiais anexadas. Equivalência a aprovar', 'Sete referências substituídas continuam ativas. A do disjuntor geral de 180 A figura somente no histórico. As analogias e as referências de outras praças exigem aceitação técnica expressa quanto à equivalência e às diferenças de especificação.'],
    ['Responsabilidade técnica', 'Registro e assinaturas pendentes', 'O conjunto consultado não contém comprovante da ART/RRT do orçamento. Vincular o registro à planilha, às composições, às memórias e ao memorial da revisão e colher as assinaturas do responsável e da contratante.'],
  ];
  revised.memoriaCalculo[memoryKey] = {
    publico: { date: '2026-11-25', source, before: prior.total, total: calc.total, count: calc.qtdItens,
      addedM: deltaM, previousM: previousWire.quantidade, totalM: nextWire.quantidade,
      directDelta: (calc.custoDiretoCentavos - prior.custoDiretoCentavos) / 100,
      change: (calc.totalCentavos - prior.totalCentavos) / 100, unitCost: nextWire.custoUnitario,
      feeders, checks, law, orse },
    originais: [...edits.keys()].map(id => items.get(id)),
    limiteAnterior: scopeHistory.publico.limits,
  };
  assert.ok(Number.isFinite(revised.memoriaCalculo[memoryKey].publico.directDelta));

  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-capa-antes-${randomUUID()}.json`), JSON.stringify({ before, rowTimestamp: record.updated_at }), { flag: 'wx' });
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
    const live = decodeAppData((await read(db)).value).orcamentos.find(i => i.id === budgetId);
    assert.deepEqual(live, budget);
  }
  console.log(JSON.stringify(budget.memoriaCalculo[memoryKey].publico, null, 2));
} finally {
  await db.end();
}
