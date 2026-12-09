import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const stageId = 'fabeja-r01-climatizacao';
const noteId = 'fabeja-r01-nota-climatizacao';
const memoryKey = 'provisaoClimatizacaoPorAmbiente20261124';
const baseId = '0988a487-3678-4dd2-a607-917b97cf8e93';
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);

const rooms = [
  {"name":"Administração","floor":"Térreo","area":7.4,"handles":["D2F7","D2F6"],"people":3,"equipmentW":300,"airLps":19.44,"loadW":1823,"loadBtu":6220,"type":"hi-wall","capacity":9000,"quantity":1},
  {"name":"Administração","floor":"Térreo","area":7.83,"handles":["D2F9","D2F8"],"people":3,"equipmentW":300,"airLps":19.7,"loadW":1866,"loadBtu":6367,"type":"hi-wall","capacity":9000,"quantity":1},
  {"name":"Antessala","floor":"Térreo","area":30.26,"handles":["D317","D316"],"people":12,"equipmentW":150,"airLps":78.16,"loadW":6202,"loadBtu":21163,"type":"hi-wall","capacity":24000,"quantity":1},
  {"name":"Atendimento","floor":"Térreo","area":14.9,"handles":["D30D","D30C"],"people":5,"equipmentW":450,"airLps":33.94,"loadW":3240,"loadBtu":11055,"type":"hi-wall","capacity":12000,"quantity":1},
  {"name":"Auditório","floor":"Térreo","area":223.53,"handles":["D31B","D31A"],"people":120,"equipmentW":2000,"airLps":934.82,"loadW":59430,"loadBtu":202785,"type":"cassete","capacity":48000,"quantity":5},
  {"name":"BWC","floor":"Térreo","area":2.56,"handles":["D2FB","D2FA"],"excluded":true},
  {"name":"Caixa","floor":"Térreo","area":5.28,"handles":["D311","D310"],"people":2,"equipmentW":250,"airLps":13.17,"loadW":1305,"loadBtu":4452,"type":"hi-wall","capacity":9000,"quantity":1},
  {"name":"Circulação","floor":"Térreo","area":12.06,"handles":["D315","D314"],"excluded":true},
  {"name":"Circulação","floor":"Térreo","area":12.6,"handles":["D313","D312"],"excluded":true},
  {"name":"Circulação","floor":"Térreo","area":127.31,"handles":["D32F","D32E"],"excluded":true},
  {"name":"Coordenação","floor":"Térreo","area":13.34,"handles":["D301","D300"],"people":4,"equipmentW":350,"airLps":28,"loadW":2723,"loadBtu":9291,"type":"hi-wall","capacity":12000,"quantity":1},
  {"name":"Diploma","floor":"Térreo","area":8.41,"handles":["D305","D304"],"people":2,"equipmentW":250,"airLps":15.05,"loadW":1618,"loadBtu":5521,"type":"hi-wall","capacity":9000,"quantity":1},
  {"name":"Escritório","floor":"Térreo","area":7.4,"handles":["D307","D306"],"people":2,"equipmentW":300,"airLps":14.44,"loadW":1572,"loadBtu":5364,"type":"hi-wall","capacity":9000,"quantity":1},
  {"name":"Espera","floor":"Térreo","area":14.9,"handles":["D30F","D30E"],"people":7,"equipmentW":100,"airLps":43.94,"loadW":3356,"loadBtu":11453,"type":"hi-wall","capacity":12000,"quantity":1},
  {"name":"Financeiro","floor":"Térreo","area":7.78,"handles":["D309","D308"],"people":2,"equipmentW":350,"airLps":14.67,"loadW":1665,"loadBtu":5681,"type":"hi-wall","capacity":9000,"quantity":1},
  {"name":"Presidência / Reunião","floor":"Térreo","area":15.71,"handles":["D2FD","D2FC"],"people":6,"equipmentW":400,"airLps":39.43,"loadW":3517,"loadBtu":11999,"type":"hi-wall","capacity":12000,"quantity":1},
  {"name":"Projeção","floor":"Térreo","area":10.2,"handles":["D319","D318"],"people":2,"equipmentW":1100,"airLps":16.12,"loadW":2732,"loadBtu":9323,"type":"hi-wall","capacity":12000,"quantity":1},
  {"name":"Refeitório","floor":"Térreo","area":11.02,"handles":["D30B","D30A"],"people":6,"equipmentW":400,"airLps":36.61,"loadW":3047,"loadBtu":10398,"type":"hi-wall","capacity":12000,"quantity":1},
  {"name":"Sala 01","floor":"Térreo","area":70,"handles":["D31D","D31C"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 02","floor":"Térreo","area":70,"handles":["D31F","D31E"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 03","floor":"Térreo","area":70,"handles":["D321","D320"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 04","floor":"Térreo","area":70,"handles":["D325","D324"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 05","floor":"Térreo","area":70,"handles":["D323","D322"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 06","floor":"Térreo","area":70,"handles":["D329","D328"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 07","floor":"Térreo","area":70,"handles":["D327","D326"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 08","floor":"Térreo","area":70,"handles":["D32B","D32A"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 09","floor":"Térreo","area":70,"handles":["D32D","D32C"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":18309,"loadBtu":62473,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"WC Feminino","floor":"Térreo","area":12.67,"handles":["D303","D302"],"excluded":true},
  {"name":"WC Feminino","floor":"Térreo","area":20.86,"handles":["C7DE","C7DC"],"excluded":true},
  {"name":"WC Masculino","floor":"Térreo","area":13.74,"handles":["D2FF","D2FE"],"excluded":true},
  {"name":"WC Masculino","floor":"Térreo","area":20.86,"handles":["C7E0","C7DF"],"excluded":true},
  {"name":"Auditório","floor":"1º pavimento","area":70,"handles":["132B0","132AF"],"people":35,"equipmentW":750,"airLps":276.5,"loadW":19176,"loadBtu":65430,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Laboratório","floor":"1º pavimento","area":46.9,"handles":["132B4","132B3"],"people":25,"equipmentW":2000,"airLps":195.02,"loadW":14932,"loadBtu":50949,"type":"cassete","capacity":60000,"quantity":1},
  {"name":"Laboratório","floor":"1º pavimento","area":49,"handles":["132B2","132B1"],"people":25,"equipmentW":2000,"airLps":196.7,"loadW":15186,"loadBtu":51818,"type":"cassete","capacity":60000,"quantity":1},
  {"name":"Sala 10","floor":"1º pavimento","area":70,"handles":["132B8","132B7"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 11","floor":"1º pavimento","area":70,"handles":["132B6","132B5"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 12","floor":"1º pavimento","area":70,"handles":["132BA","132B9"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 13","floor":"1º pavimento","area":70,"handles":["132BE","132BD"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 14","floor":"1º pavimento","area":70,"handles":["132BC","132BB"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 15","floor":"1º pavimento","area":70,"handles":["132C0","132BF"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 16","floor":"1º pavimento","area":70,"handles":["132C2","132C1"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 17","floor":"1º pavimento","area":70,"handles":["132C6","132C5"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"Sala 18","floor":"1º pavimento","area":70,"handles":["132C4","132C3"],"people":37,"equipmentW":500,"airLps":289.1,"loadW":19464,"loadBtu":66414,"type":"cassete","capacity":36000,"quantity":2},
  {"name":"WC Feminino","floor":"1º pavimento","area":20.86,"handles":["132CA","132C9"],"excluded":true},
  {"name":"WC Masculino","floor":"1º pavimento","area":20.86,"handles":["132C8","132C7"],"excluded":true},
];
const hiWall = { 9000: '103244', 12000: '103247', 24000: '103253' };
const cassette = {
  "36000": {
    "base": "103271",
    "input": "43198",
    "offers": [
      {
        "label": "CentralAr Midea",
        "value": 10089,
        "url": "https://www.centralar.com.br/p/ar-condicionado-split-cassete-4-vias-inverter-r-32-midea-36000-btus-frio-220v-monofasico-40kvqf36m5b"
      },
      {
        "label": "CentralAr LG",
        "value": 12369,
        "url": "https://www.centralar.com.br/p/ar-condicionado-split-cassete-4-vias-inverter-r-32-lg-36000-btus-frio-220v-monofasico-ztnq36gnlaaanwzbr1"
      }
    ]
  },
  "48000": {
    "base": "103273",
    "input": "43199",
    "offers": [
      {
        "label": "Dufrio Hisense",
        "value": 8887.78,
        "url": "https://www.dufrio.com.br/ar-condicionado-split-cassete-4-vias-inverter-48000-btus-hisense-frio-auc-48tr2rkc3e-220v.html"
      },
      {
        "label": "CentralAr Carrier",
        "value": 12529,
        "url": "https://www.centralar.com.br/p/ar-condicionado-split-cassete-4-vias-inverter-r-32-carrier-48000-btus-frio-220v-monofasico-40kvqf48c5amca"
      }
    ]
  },
  "60000": {
    "base": "103275",
    "input": "43200",
    "offers": [
      {
        "label": "Dufrio Midea",
        "value": 10187.78,
        "url": "https://www.dufrio.com.br/ar-condicionado-split-cassete-4-vias-inverter-60000-btus-midea-frio-42zqvf60m5c-220v.html"
      },
      {
        "label": "CentralAr Midea",
        "value": 12869,
        "url": "https://www.centralar.com.br/p/ar-condicionado-split-cassete-4-vias-inverter-r-32-midea-60000-btus-frio-220v-monofasico-40kvqf60m5b"
      }
    ]
  }
};
const method = 'Estimativa paramétrica de orçamento. Envoltória 70 W/m² térreo e 85 W/m² superior, iluminação 8 W/m², pessoas 120 W/pessoa, equipamentos e renovação por uso, 1,2 kg/m³, diferença de entalpia de 18 kJ/kg e reserva de 10%. Salas de aula com 36 carteiras típicas e um professor. Demais lotações estimadas. Caudais de ar exterior em estudos preliminares. Revisar carga dinâmica, ocupação, distribuição de ar e seleção pelo IDRS no projeto executivo.';
const pending = 'Provisão de equipamentos por ambiente. Projeto elétrico indica 27 circuitos para ar-condicionado. Compatibilizar alimentações, potência nominal, proteções, quadros e demanda com o arranjo de 58 equipamentos. Medir cobre, drenos, renovação de ar e eventuais serviços complementares no projeto executivo. O custo incluiu montagem-base dos aparelhos e não inclui as redes complementares ou adequação elétrica.';
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });
const cents = value => Math.round(Number(value) * 100);

async function readRow(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function loadCosts(sql) {
  const referenceCodes = [...Object.values(hiWall), ...Object.values(cassette).map(x => x.base)];
  const inputCodes = Object.values(cassette).map(x => x.input);
  const compositions = await sql`select code, price_not, description, unit from public.budget_reference_items
    where company_id=${company} and base_id=${baseId} and code in ${sql(referenceCodes)}`;
  const inputs = await sql`select code, price_not from public.budget_reference_inputs
    where company_id=${company} and base_id=${baseId} and code in ${sql(inputCodes)}`;
  const analytic = await sql`select composition_code, item_code, coefficient from public.budget_reference_components
    where company_id=${company} and base_id=${baseId} and composition_code in ${sql(referenceCodes)}
      and item_type='INSUMO' and item_code in ${sql(inputCodes)}`;
  assert.equal(compositions.length, referenceCodes.length);
  assert.equal(inputs.length, inputCodes.length);
  assert.equal(analytic.length, inputCodes.length);
  const byCode = new Map(compositions.map(x => [x.code, x]));
  const inputPrice = new Map(inputs.map(x => [x.code, cents(x.price_not)]));
  return { byCode, inputPrice, analytic };
}

function groupRooms() {
  const selected = rooms.filter(room => !room.excluded);
  const classrooms = selected.filter(room => /^Sala \d+$/.test(room.name));
  assert.equal(classrooms.length, 18);
  assert.equal(new Set(classrooms.map(room => room.name)).size, 18);
  assert.ok(classrooms.every(room => room.area === 70 && room.quantity === 2 && room.capacity === 36000));
  assert.equal(selected.length, 35);
  assert.equal(selected.reduce((sum, room) => sum + room.quantity, 0), 58);
  assert.ok(selected.every(room => room.quantity * room.capacity >= room.loadBtu));
  return Object.groupBy(selected, room => `${room.type}-${room.capacity}`);
}

function buildLines(costs) {
  const { byCode, inputPrice, analytic } = costs;
  return Object.entries(groupRooms()).map(([group, roomList]) => {
    const [{ type, capacity }] = roomList;
    const commercial = type === 'cassete';
    const market = cassette[capacity];
    const refCode = commercial ? market.base : hiWall[capacity];
    const ref = byCode.get(refCode);
    assert.equal(ref.unit.toUpperCase(), 'UN');
    const roomText = roomList.map(room => `${room.floor} / ${room.name} (${room.area} m² × ${room.quantity} un)`).join(', ');
    let price = cents(ref.price_not);
    let source = `SINAPI PE 07/2026, composição ${refCode}.`;
    if (commercial) {
      const component = analytic.find(x => x.composition_code === refCode && x.item_code === market.input);
      assert.equal(Number(component?.coefficient), 1);
      const install = price - inputPrice.get(market.input);
      assert.ok(install > 0);
      const equipment = Math.round(market.offers.reduce((sum, offer) => sum + cents(offer.value), 0) / market.offers.length);
      const samples = market.offers.map(offer => `${offer.label} R$ ${offer.value.toFixed(2)} ${offer.url}`).join(' | ');
      source = `Adaptação ${refCode}: parcela de instalação preservada R$ ${(install / 100).toFixed(2)} e equipamento de velocidade variável R$ ${(equipment / 100).toFixed(2)} pela média das ofertas consultadas em 24/11/2026, sem frete. ${samples}.`;
      price = equipment + install;
    }
    assert.ok(price > 0);
    return {
      id: `fabeja-r01-ac-${group}`, etapaId: stageId, tipo: 'item', fonte: commercial ? 'EXTERNO' : 'SINAPI',
      codigo: commercial ? `FABEJA-AC-CASS-${capacity}` : refCode,
      descricao: `Split inverter ${commercial ? 'cassete de teto 4 vias' : 'hi-wall'}, ${capacity.toLocaleString('pt-BR')} BTU/h, ciclo frio — fornecimento e montagem (provisão)`,
      unidade: 'UN', quantidade: roomList.reduce((sum, room) => sum + room.quantity, 0), precoUnit: price / 100,
      precoRef: commercial ? 0 : price / 100, bdi: '', codigoNaoEncontrado: false, baseData: commercial ? '2026-11' : '2026-07',
      baseUf: commercial ? '' : 'PE', detailUrl: '',
      composicao: `${source} Memória por ambiente: ${roomText}. Seleção executiva por capacidade efetiva, modulação e IDRS/ENCE vigente. Cobre, rede de dreno, renovação de ar e adequação elétrica dependem de medição própria.`,
    };
  });
}

function result(budget, baseline, mode) {
  const calc = calculateBudget(budget);
  const lines = calc.items.filter(x => x.id.startsWith('fabeja-r01-ac-'));
  assert.equal(lines.length, 6);
  assert.equal(lines.reduce((sum, item) => sum + item.quantidade, 0), 58);
  return {
    mode, baseline, total: calc.total, direct: calc.custoDireto, bdi: budget.bdi,
    impact: lines.reduce((sum, item) => sum + item.totalCentavos, 0) / 100,
    zeros: calc.items.filter(item => item.quantidade === 0).length,
    lines: lines.map(item => ({ code: item.codigo, quantity: item.quantidade, unit: item.custoUnitario, total: item.total })),
  };
}

async function run(sql) {
  const row = await readRow(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const budget = data.orcamentos.find(item => item.id === budgetId);
  assert.equal(budget?.obraId, 'da3v6mk9nhy5');
  assert.equal(budget.status, 'rascunho');
  assert.ok(!budgetIsImmutable(budget));
  assert.ok(budget.etapas.some(stage => stage.id === stageId && stage.nome === 'CLIMATIZAÇÃO'));
  assertBudgetHierarchy(budget);
  const prices = await loadCosts(sql);
  const lines = buildLines(prices);
  const saved = budget.memoriaCalculo?.[memoryKey];
  const note = budget.itens.find(item => item.id === noteId);
  assert.ok(note?.tipo === 'titulo' && note.etapaId === stageId);
  const updatedNote = { ...note, descricao: 'Climatização — provisão dos aparelhos e pendências de infraestrutura', composicao: pending };
  if (saved) {
    assert.deepEqual(saved.rooms, rooms);
    assert.deepEqual(note, updatedNote);
    for (const item of lines) assert.deepEqual(budget.itens.find(i => i.id === item.id), item);
    return result(budget, saved.baseline, mode);
  }
  assert.notEqual(mode, '--verify');
  assert.ok(!budget.itens.some(item => item.etapaId === stageId && item.tipo === 'item' && item.quantidade > 0));
  const prior = calculateBudget(budget);
  const amended = {
    ...budget, updatedAt: new Date().toISOString(),
    itens: [...budget.itens.map(item => item.id === noteId ? updatedNote : item), ...lines],
    memoriaCalculo: { ...budget.memoriaCalculo, [memoryKey]: {
      date: '2026-11-24', baseline: prior.total, originalNote: note, rooms, method, cassette, pending,
    } },
  };
  assertBudgetHierarchy(amended);
  const after = calculateBudget(amended);
  const out = result(amended, prior.total, mode);
  assert.equal(after.totalCentavos - prior.totalCentavos, cents(out.impact));
  assert.equal(out.zeros, prior.items.filter(item => item.quantidade === 0).length);
  if (mode === '--apply') {
    await writeFile(backupPath, JSON.stringify({ company, key, before: budget, rowTimestamp: row.updated_at }), { flag: 'wx', mode: 0o600 });
    const payload = { ...data, orcamentos: data.orcamentos.map(item => item.id === budgetId ? amended : item) };
    const updated = await sql`update public.company_app_data
      set value=${sql.json(encodeAppData(payload))}, updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length, 1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value), payload);
  }
  return out;
}

try {
  console.log(JSON.stringify(mode === '--apply' ? await db.begin(run) : await run(db), null, 2));
} catch (error) {
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g, '[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}

