import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'medicaoHidrossanitarioOriginal20261123';
const tankStage = 'fh8fl0drog6f';
const tankVolume = 19.38792;
const pluvialIds = [25465463,25466315,25466329,25466343,25466355,25466495,25466511,25466525,25466539];
const floatIds = [25440411,25440470,25440550,25440626,25452998,25453016];
const trapIds = [25380026,25384494,25387922,25399992,25407166,25407667,25408037,25408816,25409347,25413101,25413145,25424724,25456625];
const references = { SINAPI: '0988a487-3678-4dd2-a607-917b97cf8e93', ORSE: 'a94158b3-9dd5-4f33-bb9a-a6636c929254' };
const boxPlan = [
  ['SINAPI','101616',0.64,'M2','preparo de fundo 0,80 × 0,80 m'],
  ['ORSE','155',0.7172,'M2','alvenaria maciça, volume modelado 0,07172 m³ ÷ 0,10 m de parede'],
  ['ORSE','126',0.04793,'M3','fundo de concreto moldado no local, 47,93 L'],
  ['ORSE','3318',0.36,'M2','argamassa impermeável da rampa, 0,60 × 0,60 m'],
  ['SINAPI','100475',0.0072,'M3','complemento de argamassa até 14,40 L, descontados os 7,20 L da ORSE 3318'],
  ['SINAPI','97734',0.025454,'M3','tampa pré-moldada, volume líquido de concreto modelado'],
  ['ORSE','1706',1,'UN','grelha de ferro fundido 30 × 30 cm, fornecida e instalada'],
];
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);
assert.ok(process.env.POSTGRES_URL_NON_POOLING);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

const cents = value => Math.round(value * 100);
const money = value => value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
async function getRow(sql, lock = false) {
  const rows = await sql`select value,updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}
async function price(sql, source, code, unit) {
  const rows = await sql`select price_not,unit from public.budget_reference_items
    where company_id=${company} and base_id=${references[source]} and source=${source} and code=${code}`;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].unit.toUpperCase(), unit);
  assert.ok(Number(rows[0].price_not) > 0);
  return Number(rows[0].price_not);
}

async function run(sql) {
  const row = await getRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const matches = data.orcamentos.filter(item => item.id === budgetId);
  assert.equal(matches.length, 1);
  const [before] = matches;
  assert.equal(before.nome, 'FABEJA — Orçamento por projetos — R01');
  assert.equal(before.obraId, 'da3v6mk9nhy5');
  assert.equal(before.status, 'rascunho');
  assert.ok(!budgetIsImmutable(before) && Object.values(references).every(id => before.referencias.includes(id)));
  assertBudgetHierarchy(before);
  assert.equal(before.etapas.find(stage => stage.id === tankStage)?.nome, 'RESERVATÓRIO INFERIOR');
  const items = new Map(before.itens.map(item => [item.id, item]));
  const oldBox = items.get('ref-fabeja-FABEJA-CP');
  const oldFloat = items.get('hcjofsaxog6g');
  const oldTrap = items.get('ref-fabeja-FABEJA-CS');
  const oldInspection = items.get('ref-fabeja-FABEJA-CI');
  assert.ok(oldBox?.quantidade === pluvialIds.length && oldBox.etapaId === 'v3oms9vzog6f');
  assert.ok(oldTrap?.quantidade === trapIds.length && oldTrap.etapaId === oldBox.etapaId);
  assert.ok(oldInspection?.codigo === '97902' && oldInspection.quantidade === 10 && oldInspection.etapaId === oldBox.etapaId);
  assert.ok(oldFloat?.codigo === '94796' && oldFloat.etapaId === tankStage && oldFloat.quantidade === 0
    && !oldFloat.memorialMedicao?.active);
  assert.equal(items.get('ref-fabeja-FABEJA-BOIA')?.quantidade, floatIds.length);
  assert.equal(items.get('a3urcoo0og6g')?.quantidade, trapIds.length);
  const audited = Boolean(before.memoriaCalculo?.[memoryKey]);
  if (mode === '--verify') assert.ok(audited, 'A atualização ainda não foi gravada.');
  const componentCosts = [];
  for (const [source,code,quantity,unit,detail] of boxPlan) {
    componentCosts.push({ source, code, quantity, unit, detail, unitPrice: await price(sql,source,code,unit) });
  }
  const boxCost = cents(componentCosts.reduce((sum, entry) => sum + entry.quantity * entry.unitPrice, 0)) / 100;
  const box = {
    ...oldBox, fonte: 'EXTERNO', codigo: 'FABEJA-HID-CP60',
    descricao: 'Caixa de passagem pluvial em alvenaria, 60 × 60 × 30 cm, com grelha de ferro fundido 30 × 30 cm',
    precoUnit: boxCost, precoRef: 0, baseData: '', baseUf: '',
    composicao: `Hidrossanitário.rvt, tabela Pluvial - Dimensionamento caixas de passagem pluvial e condutores horizontais, tabela Materiais - Caixa(s) de Passagem Pluvial de Alvenaria e elementos ${pluvialIds.join(', ')}. H01/09 confirma o detalhe e H09/09 confirma 9 un. Custo composto com SINAPI PE 07/2026 não desonerado e ORSE 06/2026: ${componentCosts.map(i => i.source+' '+i.code+' × '+i.quantity+' '+i.unit+' ('+i.detail+', '+money(i.unitPrice)+'/'+i.unit+')').join('; ')}. ORSE 155 e 3318 são analogias de custo. A tampa foi medida sem a abertura da grelha. Escavação e reaterro da instalação das caixas a medir separadamente.`,
  };
  const trapCost = await price(sql,'ORSE','4280','UN');
  const trap = {
    ...oldTrap, fonte: 'ORSE', codigo: '4280',
    descricao: 'Caixa sifonada em PVC 100 × 150 × 50 mm, com grelha e porta-grelha',
    precoUnit: trapCost, precoRef: trapCost, baseData: '2026-06', baseUf: '',
    composicao: `Hidrossanitário.rvt: ${trapIds.length} instâncias 100 × 150 × 50 mm, IDs ${trapIds.join(', ')}. Conferência com H09/09 e tabela Caixas - Ralos - Complementos. ORSE 4280 (06/2026), fornecimento e instalação da caixa com grelha. Os 13 prolongadores modelados constam em linha própria, ORSE 13557.`,
  };

  const { memorialMedicao: _oldMeasurement, ...floatFields } = oldFloat;
  const float = {
    ...floatFields, tipo: 'titulo', descricao: 'Torneiras de boia — seis unidades dos reservatórios da cobertura já orçadas',
    composicao: `Hidrossanitário.rvt e H08/H09. Elementos ${floatIds.join(', ')} em cota aproximada de +8,80 m. Linha ativa do sistema hidráulico, SINAPI 94796, tem as seis unidades. Os reservatórios inferiores 25435830 e 25453238 estão em cota de inserção -2,50 m e não têm outra torneira de boia indicada. Confirmar os dispositivos de comando junto ao projeto de recalque.`,
  };

  const tank = {
    id: 'fabeja-r01-concreto-reservatorios-inferiores', etapaId: tankStage, tipo: 'item', fonte: 'EXTERNO',
    codigo: 'FABEJA-HID-CONCRETO-RES-INF', descricao: 'Concreto moldado no local — reservatórios inferiores, provisão de custo',
    unidade: 'M3', quantidade: tankVolume, precoUnit: await price(sql,'SINAPI','103675','M3'), precoRef: 0,
    bdi: '', codigoNaoEncontrado: false,
    composicao: 'Hidrossanitário.rvt, reservatórios 25435830 e 25453238, H01/09. Ambos têm 4,00 × 4,00 m em planta. Família de concreto moldado no local. Volume líquido dos quatro sólidos por reservatório: 5,419008 + 0,565221 + 2,098033 + 1,611698 = 9,693960 m³. Dois reservatórios: 19,387920 m³. O volume é do material concreto, distinto da capacidade de água de 32.000 L indicada em planta. SINAPI 103675, PE 07/2026 não desonerado, usada como referência para fornecimento, lançamento e adensamento. O fck da composição é parâmetro de custo. Estrutural executivo, capacidade útil, impermeabilização, aço, fôrmas e escavação continuam a confirmar. Evitar nova cobrança do concreto ao fechar as composições da base, paredes e tampa.',
  };
  const pending = {
    id: 'fabeja-r01-auditoria-reservatorios-inferiores', etapaId: tankStage, tipo: 'titulo',
    descricao: 'PENDÊNCIA DE PROJETO — capacidade útil, detalhamento dos reservatórios e comando do recalque',
    composicao: 'H01/09 indica 32.000 L em cada reservatório. A família Hidrossanitário.rvt usa um nome de tipo de 15.000 L com dimensões de instância alteradas. Confirmar capacidade útil e detalhamento estrutural. O volume de concreto modelado e quatro bombas da H04 já constam em linhas próprias. Permanecem pendentes o sistema de impermeabilização, fôrmas, aço, escavação, comando e compatibilização elétrica.',
  };
  const previousNote = items.get(pending.id);
  assert.ok(previousNote?.tipo === 'titulo' && previousNote.etapaId === tankStage);
  const inspectionNote = 'Hidrossanitário.rvt e H09/09: 10 caixas de inspeção. As profundidades modeladas são 0,30; 0,40; 0,40; 0,45; 0,45; 0,60; 0,65; 0,85; 1,10 e 1,25 m. Duas instâncias têm largura de 0,52 m (25409856) e 0,55 m (25430146), abaixo dos 0,60 m do detalhe H01/09. SINAPI 97902 mantida como referência provisória até compatibilizar as dimensões por caixa.';
  const inspection = audited ? oldInspection : {
    ...oldInspection, composicao: [oldInspection.composicao, inspectionNote].filter(Boolean).join(' '),
  };
  if (audited) assert.ok(inspection.composicao.endsWith(inspectionNote));
  const edits = new Map([[box.id,box],[trap.id,trap],[float.id,float],[pending.id,pending],[inspection.id,inspection]]);
  let after = before;
  if (audited) {
    for (const [id,item] of edits) assert.deepEqual(items.get(id),item);
    assert.deepEqual(items.get(tank.id),tank);
  } else {
    assert.equal(oldBox.codigo,'103005');
    assert.equal(oldBox.precoUnit,644.68);
    assert.equal(oldTrap.codigo,'89707');
    assert.equal(oldTrap.precoUnit,53.69);
    assert.equal(oldFloat.tipo,'item');
    assert.ok(!items.has(tank.id));
    assert.ok(!before.itens.some(item => item.tipo === 'item' && item.etapaId === tankStage &&
      item.quantidade > 0 && /concreto|lastro|radier/i.test(item.descricao)));
    after = {
      ...before, updatedAt: new Date().toISOString(),
      itens: [...before.itens.map(item => edits.get(item.id) || item),tank],
      memoriaCalculo: { ...before.memoriaCalculo, [memoryKey]: {
        data: '2026-11-23', source: 'Hidrossanitário.rvt, H01, H08 e H09', componentCosts, pluvialIds, floatIds, trapIds,
        concreteElements: [25435830,25453238], concretePerElementM3: 9.69396,
        originais: [oldBox,oldTrap,oldFloat,previousNote,oldInspection],
      } },
    };
    assertBudgetHierarchy(after);
  }
  const oldCalc = calculateBudget(before);
  const calc = calculateBudget(after);
  const boxCalc = calc.items.find(item => item.id === box.id);
  const tankCalc = calc.items.find(item => item.id === tank.id);
  const trapCalc = calc.items.find(item => item.id === trap.id);
  const trapBefore = oldCalc.items.find(item => item.id === trap.id);
  const boxBefore = oldCalc.items.find(item => item.id === box.id);
  if (!audited) assert.equal(calc.totalCentavos - oldCalc.totalCentavos,
    boxCalc.totalCentavos - boxBefore.totalCentavos + trapCalc.totalCentavos - trapBefore.totalCentavos + tankCalc.totalCentavos);
  if (mode === '--apply' && !audited) {
    await writeFile(backupPath, JSON.stringify({company,key,before,rowTimestamp: row.updated_at}), {flag:'wx',mode:0o600});
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? after : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await getRow(sql)).value),payload);
  }
  return { mode, bdi: after.bdi, previous: oldCalc.total, total: calc.total, direct: calc.custoDireto, bdiValue: calc.valorBDI,
    boxQuantity: box.quantidade, boxUnit: boxCost, boxOldTotal: boxBefore.total, boxTotal: boxCalc.total,
    trapQuantity: trap.quantidade, trapOldTotal: trapBefore.total, trapTotal: trapCalc.total,
    tankVolume, tankTotal: tankCalc.total, zeros: calc.items.filter(item => item.quantidade === 0).length };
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

