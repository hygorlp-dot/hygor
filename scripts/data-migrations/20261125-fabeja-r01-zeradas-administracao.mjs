import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, backup] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
assert.ok(mode === '--dry-run' || backup);

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const auditKey = 'revisaoZeradasAdministracao20261125';
const stage = 'us7lhhr8lewo';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const staff = ['93565', '94295', '100321', '93563', '93566'];
const internId = 'fabeja-r01-admin-estagiario-engenharia';
const entryNoteId = 'fabeja-r01-renova-eletrica-reforcos';
const entryItems = ['fabeja-r01-el-caixa-moldada-180', 'fabeja-r01-el-caixa-medidor'];
const source = {
  bolsa: 'https://selecoes.caruaru.pe.gov.br/faq',
  transporte: 'https://belojardim.pe.gov.br/prefeitura-de-belo-jardim-oferece-oportunidades-de-estagio-em-setores-administrativos/',
  seguro: 'https://transparencia.mpal.mp.br/principal/downloadHtml/16497',
  lei: 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2008/lei/l11788.htm',
  tcu: 'https://portal.tcu.gov.br/data/files/DD/67/11/18/73D0E410504D80E42A2818A8/036.076-2011-2%20processo%20administrativo%20BDI.pdf',
  neoenergia: 'https://www.neoenergia.com/web/pernambuco/normas-tecnicas',
};

const dispositions = {
  'Piscina': 'Confirmar formalmente se a piscina integra o escopo. Se integrar, anexar planta, cortes, detalhes e instalações para medir. Se estiver fora, registrar a exclusão das 12 linhas.',
  'Lastro de baldrames': 'Identificar nas pranchas os trechos de vigas apoiados no solo e detalhar largura, extensão e espessura do lastro.',
  'Piso sobre solo': 'Obter seção cotada e áreas por tipo do piso térreo. Verificar brita, tela, lona e concreto e conciliar com as camadas já orçadas.',
  'Alvenaria': 'Obter seção, apoios e vãos das contravergas. Confirmar o sistema e os trechos de encunhamento por pavimento.',
  'Acabamentos internos': 'Solicitar indicação de sanca no projeto de forro e áreas de gesso sarrafeado no quadro de acabamentos.',
  'Pintura externa complementar': 'Confirmar quadro de acabamento de fachadas e áreas por sistema. Conciliar cada área com a pintura já orçada.',
  'Climatização': 'Conferir os modelos aprovados e o projeto frigorígeno por aparelho. Apropriar 1/2 pol. somente para os ramais que exigirem esta bitola.',
  'Implantação e paisagismo': 'Obter planta com trechos de demolição, seção de guia e sarjeta e áreas de grama por espécie.',
  'Serviços sem vinculação': 'Localizar o lastro de seixo ou as valas mecanizadas em detalhe de projeto, conforme o código. Exigir justificativa do método e conferir sobreposição com os itens ativos.',
};

const entryNote = 'Premissa informada pelo responsável em 25/11/2026: serão várias entradas de energia. A Neoenergia Pernambuco definirá com o projeto a quantidade, a distribuição de cargas, a tensão de atendimento, as medições e as proteções de cada entrada. Dimensionar alimentadores, barramentos e demais componentes após essa definição. A comparação anterior com uma proteção geral única de 180 A serve apenas como registro histórico da triagem da EL11. As linhas atuais de entrada representam provisões e devem ser conciliadas por entrada após a definição. ' + source.neoenergia;
const internSource = 'Bolsa de nível superior de 6 h/dia do Município de Caruaru, Decreto 005/2023, R$ 1.320,00. Auxílio-transporte de referência na Prefeitura de Belo Jardim, R$ 220,00/mês. Seguro coletivo do MPAL, Contrato 15/2022, 3º termo aditivo, R$ 0,77 por vida-mês.';
const internNote = 'Composição referencial de R$ 1.540,77/mês: R$ 1.320,00 de bolsa + R$ 220,00 de transporte + R$ 0,77 de seguro. Um posto de apoio supervisionado de 6 h/dia e 30 h/semana por 24 meses. A bolsa do recesso remunerado está contida nas 24 competências. Confirmar o transporte aplicável, o prêmio da apólice na escala da obra e o termo de compromisso. Lei 11.788/2008, arts. 9 a 13.';
const staffNotes = {
  '93565': 'Condução técnica e coordenação de frentes. Demonstrar a necessidade de dedicação exclusiva e a carga de trabalho prevista por fase.',
  '94295': 'Coordenação de campo das equipes. Demonstrar o período de frentes simultâneas e a atribuição em cada fase.',
  '100321': 'Gestão da segurança do canteiro. Verificar o dimensionamento conforme a NR-4, o grau de risco e o efetivo previsto do canteiro e detalhar sua cobertura por fase.',
  '93563': 'Recebimento, guarda e controle de materiais. Demonstrar volume e frequência das atividades ao longo da obra.',
  '93566': 'Apoio documental e administrativo do canteiro. Verificar demanda por fase e interface com a administração central e o almoxarifado.',
};

const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const append = (s, n) => [s, n].filter(Boolean).join('\n\n');

async function read(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function build(sql, budget) {
  const calc = calculateBudget(budget);
  const prior = budget.memoriaCalculo.auditoria32Zeradas20261124.audited;
  const zeroIds = calc.items.filter(i => i.quantidade === 0).map(i => i.id);
  assert.equal(zeroIds.length, 32);
  assert.deepEqual(zeroIds.sort(), prior.map(i => i.id).sort());
  const zeros = prior.map(i => ({ ...i, status: i.group === 'Piscina' ? 'Escopo a confirmar' : 'Detalhamento a confirmar',
    disposition: dispositions[i.group] }));
  assert.ok(zeros.every(i => i.disposition));
  const zeroMap = new Map(zeros.map(i => [i.id, i]));

  const prices = await sql`select code,unit,price_not from public.budget_reference_items where company_id=${company}
    and base_id=${sinapi} and source='SINAPI' and code in ${sql(staff)}`;
  assert.equal(prices.length, 5);
  const register = new Map(prices.map(i => [i.code, i]));
  const activeStaff = budget.itens.filter(i => i.etapaId === stage && i.tipo === 'item');
  assert.deepEqual(activeStaff.map(i => i.codigo).sort(), [...staff, 'FABEJA-ADM-ESTAGIO-ENG-CIVIL'].sort());
  assert.ok(activeStaff.every(i => i.quantidade === 24 && i.unidade === 'MES'));
  assert.equal(budget.itens.find(i => i.etapaId === stage && i.codigo === '100534')?.tipo, 'titulo');
  for (const i of activeStaff.filter(i => register.has(i.codigo))) {
    const r = register.get(i.codigo);
    assert.ok(r.unit === i.unidade && Number(r.price_not) === i.precoUnit && i.baseUf === 'PE' && i.baseData === '2026-07');
  }
  const internalStudy = 'Composição de um posto integral por 24 meses, conforme premissa do responsável. Custo mensal conferido na base oficial SINAPI PE 07/2026, sem desoneração. ';
  const changes = new Set();
  const items = budget.itens.map(i => {
    let revised;
    if (zeroMap.has(i.id)) {
      const z = zeroMap.get(i.id);
      revised = { ...i, composicao: append(i.composicao, `Revisão de 25/11/2026. ${z.status}. ${z.disposition}`) };
    } else if (i.id === entryNoteId) {
      revised = { ...i, descricao: 'Entrada elétrica — várias entradas a definir com a concessionária', composicao: entryNote };
    } else if (entryItems.includes(i.id)) {
      revised = { ...i, composicao: append(i.composicao, 'Provisão de 1 unidade no orçamento atual. Compatibilizar o quantitativo e a especificação com as várias entradas após a definição com a concessionária. ' + source.neoenergia) };
    } else if (i.id === internId) {
      assert.equal(i.precoUnit, 1520.77);
      revised = { ...i, precoUnit: 1540.77, detailUrl: source.bolsa,
        composicao: [internSource, internNote, source.bolsa, source.transporte, source.seguro, source.lei].join(' ') };
      revised.memorialMedicao = { ...i.memorialMedicao, source: internSource, note: internNote, signature: itemMemorySignature(revised) };
      const measurement = calculateItemMemory(revised.memorialMedicao, revised.unidade);
      assert.ok(measurement.valid && measurement.total === 24);
    } else if (i.etapaId === stage && register.has(i.codigo)) {
      revised = { ...i, composicao: append(i.composicao, internalStudy + staffNotes[i.codigo]) };
    }
    if (revised) changes.add(i.id);
    return revised ?? i;
  });
  assert.equal(changes.size, 41);
  const previousEntry = budget.memoriaCalculo.alimentacaoRenovacaoAr20261124;
  assert.match(previousEntry.general, /180 A/);
  const revised = { ...budget, itens: items, updatedAt: new Date().toISOString(), memoriaCalculo: {
    ...budget.memoriaCalculo,
    alimentacaoRenovacaoAr20261124: { ...previousEntry, general: entryNote },
  } };
  assertBudgetHierarchy(revised);
  const next = calculateBudget(revised);
  assert.equal(next.custoDiretoCentavos - calc.custoDiretoCentavos, 48000);
  assert.equal(next.totalCentavos - calc.totalCentavos, 59947);
  assert.deepEqual(next.items.filter(i => i.quantidade === 0).map(i => i.id).sort(), zeroIds);
  const admin = next.etapas.find(s => s.id === stage);
  revised.memoriaCalculo[auditKey] = {
    date: '2026-11-25',
    files: ['CFP27.rvt e estrutural R02, evidências registradas na auditoria de 24/11',
      'DWG da versão cliente, 25/11, busca textual nas folhas e no modelo', 'FABEJA.ifc e Sem nome.ifc, busca textual complementar'],
    zeros, previousEntry: previousEntry.general, entryNote, sources: source, changedIds: [...changes],
    before: calc.total, after: next.total,
    admin: { direct: admin.custoDireto, total: admin.total, monthly: admin.custoDireto / 24,
      shareDirect: 100 * admin.custoDiretoCentavos / next.custoDiretoCentavos,
      thirdQuartile: 8.87, basis: 'SINAPI PE 07/2026 sem desoneração para cinco funções. Estágio por composição de fontes oficiais.',
      pending: 'Justificar a dedicação integral por fase e a necessidade de cada posto. A participação acima do terceiro quartil do TCU exige justificativa analítica. Administração local integra o custo direto. Medição contratual vinculada ao avanço financeiro da obra, com critério objetivo no edital.' },
  };
  return revised;
}

function report(budget) {
  const audit = budget.memoriaCalculo[auditKey];
  const calc = calculateBudget(budget);
  assert.ok(audit && calc.total === audit.after && budget.bdi === 24.89);
  assert.equal(calc.items.filter(i => i.quantidade === 0).length, 32);
  assert.equal(calc.items.find(i => i.id === internId).custoUnitario, 1540.77);
  const admin = calc.etapas.find(s => s.id === stage);
  assert.equal(admin.custoDireto, audit.admin.direct);
  return { ...audit, status: budget.status, direct: calc.custoDireto,
    adminLines: calc.items.filter(i => i.etapaId === stage).map(i => ({ code: i.codigo, quantity: i.quantidade, rate: i.custoUnitario, direct: i.custoDireto })) };
}

async function run(sql) {
  const row = await read(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const budget = data.orcamentos.find(i => i.id === budgetId);
  assert.ok(budget?.obraId === 'da3v6mk9nhy5' && budget.status === 'rascunho' && !budgetIsImmutable(budget));
  if (mode === '--verify') {
    const old = JSON.parse(await readFile(backup, 'utf8')).before;
    const expected = await build(sql, old);
    assert.deepEqual(budget, { ...expected, updatedAt: budget.updatedAt });
    return report(budget);
  }
  if (budget.memoriaCalculo[auditKey]) return report(budget);
  const revised = await build(sql, budget);
  const result = report(revised);
  if (mode === '--apply') {
    await writeFile(backup, JSON.stringify({ before: budget, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const next = { ...data, orcamentos: data.orcamentos.map(i => i.id === budgetId ? revised : i) };
    const updated = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at + interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return result;
}

try {
  console.log(JSON.stringify(mode === '--apply' ? await db.begin(run) : await run(db), null, 2));
} finally {
  await db.end();
}
