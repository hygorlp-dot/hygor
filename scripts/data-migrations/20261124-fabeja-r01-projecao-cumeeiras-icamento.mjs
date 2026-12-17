import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const stageId = 'stpzrxxcv4be';
const roofId = 'rdz77eg5sgpa';
const priorKey = 'estruturaMetalicaCobertura20261124';
const journalKey = 'projecaoCumeeirasIcamento20261124';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const orse = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const liftMethods = ['92255', '92256', '92257'];
const equipmentCodes = ['89272', '89273'];
const roofSource = 'CFP27.rvt, nível COBERTA. Faces superiores dos sete telhados metálicos FootPrintRoof, obtidas pelo Revit.';
const caderno = 'https://portal.ifrj.edu.br/sites/default/files/IFRJ/Pinheiral/apendice_2_cadernos_tecnicos.pdf';
const caixalink = 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
const [mode, backup] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
assert.ok(mode === '--dry-run' || backup);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, {ssl:'require', max:1, connect_timeout:12});
const sum = values => values.reduce((a,b) => a+b, 0);
const round6 = value => Number(value.toFixed(6));
const distance = (a,b) => Math.hypot(...a.map((v,i) => v-b[i]));
const samePoint = (a,b) => distance(a,b) < 1e-5;
const terminal = edge => edge.pts.at(-1);

async function read(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

function membrane(roof) {
  assert.equal(roof.faces.length, 1);
  const face = roof.faces[0];
  assert.equal(face.kind, 'plane');
  assert.equal(face.loops.length, 1);
  const edges = face.loops[0];
  assert.ok(edges.every(e => e.kind === 'Line' && e.pts.length === 2));
  assert.ok(edges.every((e,i) => samePoint(terminal(e), edges[(i+1)%edges.length].pts[0])));
  const points = edges.map(e => e.pts[0]);
  const [x0,y0] = points[0];
  const ring = points.map(([x,y]) => [x-x0,y-y0]);
  const xyArea = Math.abs(sum(ring.map(([x,y],i) => {
    const [nx,ny] = ring[(i+1)%ring.length];
    return x*ny-y*nx;
  })))/2;
  const area = face.area*Math.abs(face.normal[2]);
  const slope = 100*Math.hypot(...face.normal.slice(0,2))/Math.abs(face.normal[2]);
  assert.ok(Math.abs(xyArea-area)<0.00001);
  assert.ok(Math.abs(face.area-roof.area)<0.000001);
  const highest = Math.max(...points.map(p => p[2]));
  return {id:roof.id, area:face.area, projection:area, slope, normal:face.normal.map(value=>value || 0),
    highEdges:edges.filter(e => [e.pts[0],terminal(e)].every(p => Math.abs(p[2]-highest)<1e-5))};
}

function measure(item, model, source, note, rows) {
  const memorialMedicao = {version:1, model, unit:item.unidade, signature:itemMemorySignature(item),
    active:true, origin:'manual', source, note, rows};
  const check = calculateItemMemory(memorialMedicao, item.unidade);
  assert.ok(check.valid, check.errors.join(' '));
  assert.equal(check.total, item.quantidade);
  return {...item, memorialMedicao};
}

const memoryRow = (id, local, values) => ({id, local, operation:'add', values});

function item(ref, id, descricao, quantidade, composicao) {
  const precoUnit = Number(ref.price_not);
  assert.ok(precoUnit > 0);
  const isOrse = ref.source === 'ORSE';
  return {id, etapaId:stageId, tipo:'item', fonte:ref.source, codigo:ref.code, descricao,
    unidade:ref.unit.toUpperCase(), quantidade, precoUnit, precoRef:precoUnit, bdi:'',
    baseData:isOrse?'2026-06':'2026-07', baseUf:isOrse?'SE':'PE',
    detailUrl:isOrse?'https://orse.cehop.se.gov.br/':caixalink, codigoNaoEncontrado:false, composicao};
}

async function build(sql, budget) {
  const prior = budget.memoriaCalculo[priorKey];
  assert.equal(prior.trusses.length, 64);
  const oldRoof = budget.itens.find(i => i.id === roofId);
  assert.deepEqual(oldRoof, prior.entries.find(i => i.id === roofId));
  assert.equal(oldRoof.etapaId, stageId);
  const source = JSON.parse((await readFile(join(process.env.TEMP,'fabeja-topfaces-20261124.json'),'utf8')).replace(/^\uFEFF/,''));
  assert.match(source.doc, /[\\/]FABEJA[\\/]CFP27\.rvt$/i);
  const planes = source.roofs.filter(r => r.level==='COBERTA' && r.class==='FootPrintRoof').map(membrane);
  assert.equal(planes.length, 7);
  assert.ok(Math.abs(sum(planes.map(p => p.area))-oldRoof.quantidade)<0.000001);
  const projected = round6(sum(planes.map(p => p.projection)));
  assert.equal(projected, 1508.13);
  const ridges = [];
  for (const [index, a] of planes.entries()) {
    for (const b of planes.slice(index+1)) {
      if (a.normal[0]*b.normal[0]+a.normal[1]*b.normal[1]>=0) continue;
      for (const ea of a.highEdges) {
        const eb = b.highEdges.find(edge =>
          (samePoint(edge.pts[0],ea.pts[0]) && samePoint(terminal(edge),terminal(ea)))
          || (samePoint(edge.pts[0],terminal(ea)) && samePoint(terminal(edge),ea.pts[0])));
        if (!eb) continue;
        assert.ok(Math.abs(eb.len-ea.len)<1e-5);
        ridges.push({roofs:[a.id,b.id], length:round6(ea.len), points:ea.pts});
      }
    }
  }
  assert.deepEqual(ridges.map(r => r.length), [17.4,22.1]);
  const excludedRoofs = source.roofs.filter(r => !planes.some(p => p.id === r.id))
    .map(({id,area,name}) => ({id,area,name}));
  assert.deepEqual(excludedRoofs.map(r => r.id), [32277520,32355291]);
  for (const category of ['OST_Gutter','OST_Fascia','OST_StructuralFraming']) {
    assert.equal(source.other[category].count,0);
  }
  assert.equal(source.systems,0);

  const bins = [[3,6],[6,8],[8,10]];
  const groups = bins.map(([min,max],i) => ({code:liftMethods[i],min,max,
    trusses:prior.trusses.filter(t => t.span>=min && t.span<max).map(({id,span,mass}) => ({id,span,mass}))}));
  assert.deepEqual(groups.map(g => g.trusses.length), [12,34,16]);
  const excludedTrusses = prior.trusses.filter(t => t.span<3).map(({id,span,mass}) => ({id,span,mass}));
  assert.equal(excludedTrusses.length, 2);
  const [refs, coefficients, fabrication] = await Promise.all([
    sql`select source,code,unit,price_not,description from public.budget_reference_items
      where company_id=${company} and ((base_id=${sinapi} and code in ('94216','89272','89273'))
      or (base_id=${orse} and code='9077'))`,
    sql`select composition_code,item_code,coefficient,description from public.budget_reference_components
      where company_id=${company} and base_id=${sinapi}
      and composition_code in ${sql(liftMethods)} and item_code in ${sql(equipmentCodes)}`,
    sql`select item_code,description from public.budget_reference_components
      where company_id=${company} and base_id=${orse} and composition_code='12384'`,
  ]);
  assert.equal(refs.length,4);
  assert.equal(coefficients.length,6);
  assert.ok(fabrication.length>0 && fabrication.every(c=>!/guindaste|içamento|munck/i.test(c.description)));
  const byCode = new Map(refs.map(ref => [ref.code,ref]));
  assert.equal(oldRoof.precoUnit, Number(byCode.get('94216').price_not));
  assert.ok(!budget.itens.some(i => i.quantidade>0 && (['9077',...equipmentCodes,...liftMethods].includes(i.codigo)
     || (i.etapaId===stageId && /cumeeira|guindaste/i.test(i.descricao || '')))));
  const roofNote = 'Área horizontal medida por face superior. A projeção A = área inclinada × |nZ| foi conferida pelo polígono em planta de cada uma das sete águas. Superfície anterior 1.509,095835 m². Projeção total 1.508,130000 m². Inclinação medida de 3,579453% nas sete águas. A composição 94216 e o painel de 30 mm permanecem como referência de preço, sujeitos à confirmação do painel, da estanqueidade, do recobrimento e da fixação para a inclinação real.';
  const roof = measure({...oldRoof,quantidade:projected,composicao:roofSource+' '+roofNote+' '+caderno},
    'direct', roofSource,roofNote,planes.map(p=>memoryRow('revit-'+p.id,'Água '+p.id+' · projeção horizontal',{quantity:p.projection})));
  const ridgeNote = 'Comprimento do encontro alto entre duas faces inclinadas que descem em sentidos opostos. 17,40 m entre as águas 32362859 e 32363250, mais 22,10 m entre as águas 32380448 e 32380622. Medição sem duplicação da aresta comum. ORSE 9077 SE 06/2026 para cumeeira termoacústica. A peça e a fixação serão compatibilizadas com o painel selecionado para a inclinação medida.';
  const ridge = measure(item(byCode.get('9077'),'fabeja-r01-cobertura-cumeeira-termoacustica','Cumeeira termoacústica nos dois encontros altos da cobertura',39.5,ridgeNote),
    'linear',roofSource,ridgeNote,ridges.map(r=>memoryRow(r.roofs.join('-'),'Encontro alto '+r.roofs.join(' / '),{length:r.length,count:1})));
  const liftNote = 'Parcela de guindaste para 62 treliças metálicas medidas no modelo da FABEJA. Faixas SINAPI 92255, 92256 e 92257 por vão. O coeficiente da fase do guindaste é multiplicado pela quantidade por faixa. A fabricação e a pintura constam da referência ORSE 12407, cuja analítica auxiliar 12384 não traz guindaste. Para evitar superposição de escopos, a composição completa de instalação foi consultada para os coeficientes e o lançamento cobre as horas de equipamento. Validar acesso, raio, capacidade e método executivo, além da montagem e fixação em campo. As duas treliças com vão inferior a 3 m não integram este levantamento.';
  const liftLines = equipmentCodes.map(code => {
    const ref = byCode.get(code);
    const allocations = groups.map(g => {
      const matching = coefficients.find(c => c.composition_code===g.code && c.item_code===code);
      assert.ok(matching);
      const coefficient = Number(matching.coefficient);
      return {code:g.code, coefficient, count:g.trusses.length, hours:coefficient*g.trusses.length};
    });
    const quantity = round6(sum(allocations.map(a => a.hours)));
    const phase = code==='89272' ? 'produtiva' : 'improdutiva';
    const line = item(ref,'fabeja-r01-cobertura-guindaste-'+code,
      'Guindaste para içamento das treliças — hora '+phase,quantity,liftNote);
    return measure(line,'direct','Template - Estrutura Metálica 2023.rte e composições SINAPI PE 07/2026.',liftNote,
      allocations.map(a => memoryRow(a.code,'SINAPI '+a.code+' · '+a.count+' treliças × '+a.coefficient+' h',{quantity:a.hours})));
  });
  const pending = {
    tercas:'Nenhuma trama ou terça identificada no CFP27 nem no modelo metálico. O perfil avulso já orçado não tem função definida. Para medir, faltam eixos, vãos, espaçamento, seção e extensão das peças.',
    calhas:'CFP27 sem calha modelada. As águas 32355306 e 32355471 convergem para uma abertura de 0,20 m ao longo de 50,60 m, candidata a calha interna. A H07/09 mostra os pontos de descida AP, mas não discrimina seção, desenvolvimento ou material de calha. Quantidade de serviço não consolidada.',
    rufos:'CFP27 sem rufo modelado. As referências de texto na legenda e no checklist não especificam trechos, seção ou material. Confirmar os encontros executivos com platibandas e paredes antes da medição.',
  };
  return {entries:[roof,ridge,...liftLines], planes:planes.map(({highEdges,...plane})=>plane), ridges,
    groups, excludedTrusses, excludedRoofs, pending, coefficients:[...coefficients]};
}

function summary(budget,journal) {
  const calculated = calculateBudget(budget);
  const ids = new Set(journal.entries.map(e=>e.id));
  const relevant = calculated.items.filter(i=>ids.has(i.id));
  assert.equal(relevant.length,4);
  const lines = relevant.map(i=>({id:i.id,source:i.fonte,code:i.codigo,quantity:i.quantidade,unit:i.unidade,
    rate:i.custoUnitario,direct:i.custoDiretoCentavos/100,total:i.totalCentavos/100}));
  const delta = calculated.totalCentavos-Math.round(journal.before*100);
  assert.equal(delta,sum(relevant.map(i=>i.totalCentavos))-journal.oldRoofCentavos);
  return {mode,before:journal.before,total:calculated.total,delta:delta/100,bdi:budget.bdi,
    zeros:calculated.items.filter(i=>i.quantidade===0).length,lines,
    planes:journal.planes,ridges:journal.ridges,groups:journal.groups,excludedRoofs:journal.excludedRoofs,
    excludedTrusses:journal.excludedTrusses,pending:journal.pending,coefficients:journal.coefficients};
}

async function run(sql) {
  const current = await read(sql, mode==='--apply');
  const data = decodeAppData(current.value);
  const budget = data.orcamentos.find(candidate=>candidate.id===budgetId);
  assert.ok(budget?.obraId==='da3v6mk9nhy5' && budget.status==='rascunho' && !budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const saved = budget.memoriaCalculo[journalKey];
  if (saved) {
    for (const e of saved.entries) assert.deepEqual(budget.itens.find(i=>i.id===e.id),e);
    if (mode==='--verify') {
      const old = JSON.parse(await readFile(backup,'utf8')).before;
      const ids = new Set(saved.entries.map(e=>e.id));
      assert.deepEqual(budget.itens.filter(i=>!ids.has(i.id)),old.itens.filter(i=>!ids.has(i.id)));
      assert.deepEqual(budget.etapas,old.etapas);
      assert.equal(budget.bdi,old.bdi);
      assert.equal(budget.itens.find(i=>i.id===roofId).precoUnit,old.itens.find(i=>i.id===roofId).precoUnit);
    }
    return summary(budget,saved);
  }
  assert.notEqual(mode,'--verify');
  const before = calculateBudget(budget);
  const journal = {...await build(sql,budget),date:'2026-11-24',before:before.total,
    oldRoofCentavos:before.items.find(i=>i.id===roofId).totalCentavos};
  const [roof,...additions] = journal.entries;
  const revised = {...budget,updatedAt:new Date().toISOString(),
    itens:[...budget.itens.map(i=>i.id===roofId?roof:i),...additions],
    memoriaCalculo:{...budget.memoriaCalculo,[journalKey]:journal}};
  assertBudgetHierarchy(revised);
  const output = summary(revised,journal);
  assert.equal(output.zeros,before.items.filter(i=>i.quantidade===0).length);
  if (mode==='--apply') {
    await writeFile(backup,JSON.stringify({company,key,before:budget,rowTimestamp:current.updated_at}),{flag:'wx',mode:0o600});
    const next = {...data,orcamentos:data.orcamentos.map(b=>b.id===budgetId?revised:b)};
    const changed = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(changed.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),next);
  }
  return output;
}

try {
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db)));
} catch (error) {
  console.error(error.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode = 1;
} finally {
  await db.end();
}
