import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const orseBase = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const prefix = 'fabeja-r01-pci';
const root = { id: prefix, nome: 'COMBATE A INCÊNDIO', parentId: '' };
const stageNames = {
  placas: 'SINALIZAÇÃO DE EMERGÊNCIA',
  extintores: 'EXTINTORES',
  luminarias: 'ILUMINAÇÃO DE EMERGÊNCIA',
  alarme: 'DETECÇÃO E ALARME',
};
const stages = [root, ...Object.entries(stageNames).map(([id, nome]) => ({
  id: `${prefix}-${id}`, nome, parentId: prefix,
}))];
const drawing = 'Projeto de combate a incêndio CFP, DWG d582389_20261111172437639_cfp__vers_o_cliente. Quadros do térreo e 1º pavimento (67DBF7 e 67DE6E).';
const shop = 'https://www.lumienergy.com.br/luminaria-de-emergencia-bloco-autonomo-led-blumenau-2-farois-10w-bivolt-blu40012224/p';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function getReferences(sql) {
  const bases = await sql`select source,competence from public.budget_reference_bases
    where id=${orseBase} and company_id=${company}`;
  assert.deepEqual([...bases], [{ source: 'ORSE', competence: '2026-06' }]);
  const references = new Map();
  for (const [table, codes] of [
    ['items', ['11867', '12884', '13827', '1511', '11820', '11824', '12016', '12017', '12018', '11853']],
    ['inputs', ['12700', '13651']],
  ]) {
    const rows = await sql`select code,description,unit,price_not from ${sql('public.budget_reference_' + table)}
      where company_id=${company} and base_id=${orseBase} and source='ORSE' and code=any(${codes})`;
    assert.equal(rows.length, codes.length);
    for (const row of rows) {
      assert.ok(Number(row.price_not) > 0 && row.unit.toUpperCase() === 'UN', `Referência inválida: ${row.code}`);
      references.set(row.code, { description: row.description, price: Number(row.price_not) });
    }
  }
  return references;
}

function buildItems(refs) {
  const items = [];
  const price = code => refs.get(code).price;
  const add = (suffix, stage, description, ground, first, cost, note, code) => {
    items.push({
      id: `${prefix}-${suffix}`, etapaId: `${prefix}-${stage}`, tipo: 'item',
      codigo: code || `FABEJA-PCI-${suffix.toUpperCase()}`, fonte: code ? 'ORSE' : 'EXTERNO',
      descricao: code ? refs.get(code).description : description,
      unidade: 'UN', quantidade: ground + first, precoUnit: Math.round(cost * 100) / 100,
      precoRef: code ? cost : 0, baseData: code ? '2026-06' : '', baseUf: '', codigoNaoEncontrado: false,
      composicao: `${drawing} ${description}. Térreo: ${ground} un. 1º pavimento: ${first} un. ${note}`,
    });
  };
  const installSign = price('12884') - price('13651');
  const arrow = 'Referência de fornecimento e instalação ORSE 12884 (06/2026), por analogia. Confirmar dimensões do padrão adotado no projeto.';
  const stairs = 'Provisão por analogia: placa fotoluminescente ORSE 11853 mais instalação de ORSE 12884, deduzido o insumo 13651 (06/2026). Confirmar dimensões e pictograma.';
  add('seta-direita', 'placas', 'Placa fotoluminescente de rota de fuga, seta à direita, cód. 12 do projeto', 2, 2, price('12884'), arrow);
  add('seta-esquerda', 'placas', 'Placa fotoluminescente de rota de fuga, seta à esquerda, cód. 12 do projeto', 6, 2, price('12884'), arrow);
  add('escada-esquerda', 'placas', 'Placa fotoluminescente de escada descendo à esquerda, cód. 14 do projeto', 0, 1, price('11853') + installSign, stairs);
  add('escada-direita', 'placas', 'Placa fotoluminescente de escada descendo à direita, cód. 14 do projeto', 0, 1, price('11853') + installSign, stairs);
  add('saida', 'placas', 'Placa indicativa de saída, cód. 15 do projeto', 7, 1, price('13827') + installSign,
    'Fornecimento ORSE 13827 mais instalação de ORSE 12884, deduzido o insumo 13651 (06/2026). Confirmar dimensões e acabamento do padrão de projeto.');
  add('extintor', 'extintores', 'Extintor de pó químico seco 6 kg', 7, 7, price('1511'),
    'Base ORSE 1511 (06/2026), fornecimento e instalação. A classe ABC foi adotada para estimar o custo. O quadro do projeto indica PQS 6 kg sem classe.');
  add('luminaria', 'luminarias', 'Luminária de emergência autônoma LED 10 W, fornecimento e instalação', 19, 18,
    126.21 + price('11867') - price('12700'),
    `Preço de varejo do bloco Blumenau, R$ 126,21 em 23/11/2026, acrescido de R$ 21,91 da parcela de instalação da ORSE 11867 (06/2026), deduzido insumo 12700. Frete e características do modelo a confirmar. ${shop}`);
  add('alarme-acionador', 'alarme', 'Conjunto de alarme sonoro e acionador manual endereçável', 3, 2, price('11824') + price('12016'),
    'Composição adaptada de fornecimento e instalação. Cada conjunto inclui uma sirene endereçável ORSE 11824 e um acionador manual endereçável ORSE 12016 (06/2026). Compatibilidade com a central a confirmar.');
  const devices = 'Fornecimento e instalação na base ORSE 06/2026. Marca e modelo são referência de custo. Compatibilidade do sistema a confirmar.';
  add('detector-fumaca', 'alarme', 'Detector de fumaça endereçável', 17, 12, price('12018'), devices, '12018');
  add('detector-termico', 'alarme', 'Detector térmico endereçável', 1, 0, price('12017'), devices, '12017');
  add('central', 'alarme', 'Central de detecção endereçável', 1, 0, price('11820'), devices, '11820');
  items.push({
    id: `${prefix}-infra-pendente`, etapaId: `${prefix}-alarme`, tipo: 'titulo',
    descricao: 'PENDENTE DE LEVANTAMENTO — cabeamento, eletrodutos, caixas, alimentação e comissionamento do sistema',
    composicao: 'Os quadros consultados quantificam os dispositivos. A infraestrutura e o comissionamento ainda dependem de levantamento de projeto e não compõem o subtotal desta etapa.',
  });
  assert.equal(items.reduce((sum, item) => sum + (item.quantidade || 0), 0), 109);
  return items;
}

const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);
assert.ok(process.env.POSTGRES_URL_NON_POOLING);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function getRow(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key}
    ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function run(sql) {
  const row = await getRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(budget => budget.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  assert.equal(before.obraId, 'da3v6mk9nhy5');
  assert.equal(before.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.versionNumber, 1);
  assert.equal(before.status, 'rascunho');
  assert.ok(!budgetIsImmutable(before) && before.referencias.includes(orseBase));
  assertBudgetHierarchy(before);
  const plannedItems = buildItems(await getReferences(sql));
  const existingStages = before.etapas.filter(stage => stage.id.startsWith(prefix));
  const existingItems = before.itens.filter(item => item.id.startsWith(prefix));
  let after = before;
  if (existingStages.length || existingItems.length) {
    assert.deepEqual(existingStages, stages);
    assert.deepEqual(existingItems, plannedItems);
  } else {
    assert.notEqual(mode, '--verify', 'Etapa ainda não publicada no orçamento.');
    const overlap = /combate a inc[eê]ndio|extintor|alarme de inc[eê]ndio|ilumina[çc][ãa]o de emerg[eê]ncia|detector de fuma[çc]a/i;
    assert.ok(!before.etapas.some(stage => overlap.test(stage.nome)) && !before.itens.some(item => overlap.test(item.descricao)),
      'Há escopo de combate a incêndio existente. Conferir antes de incluir.');
    after = {
      ...before, etapas: [...before.etapas, ...stages], itens: [...before.itens, ...plannedItems],
      updatedAt: new Date().toISOString(),
    };
    assertBudgetHierarchy(after);
  }

  const calc = calculateBudget(after);
  const stage = calc.etapas.find(item => item.id === prefix);
  const beforeTotal = calculateBudget(before);
  if (before !== after) assert.equal(calc.totalCentavos - beforeTotal.totalCentavos, stage.totalCentavos);
  if (mode === '--apply' && before !== after) {
    await writeFile(backupPath, JSON.stringify({ company, key, before, afterHash: hash(after), rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(budget => budget.id === budgetId ? after : budget) };
    const rows = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(rows.length, 1);
    assert.equal(hash(decodeAppData((await getRow(sql)).value)), hash(payload), 'Divergência no orçamento gravado.');
  }
  return {
    mode, status: after.status, inserted: mode === '--apply' && before !== after,
    budget: after.nome, stageNumber: calc.etapas.filter(item => !item.parentId).findIndex(item => item.id === prefix) + 1,
    bdi: after.bdi, previousTotal: beforeTotal.total, budgetTotal: calc.total,
    direct: stage.custoDireto, markup: stage.valorBDI, stageTotal: stage.total,
    groups: calc.etapas.filter(item => item.parentId === prefix).map(item => ({ name: item.nome, total: item.total })),
    items: calc.items.filter(item => item.id.startsWith(prefix)).length,
  };
}

try {
  const result = mode === '--apply' ? await db.begin(run) : await run(db);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}
