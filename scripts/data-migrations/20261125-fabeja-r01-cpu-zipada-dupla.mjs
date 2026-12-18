import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { custoComponentes } from '../../src/domains/orcamentos/composition-search.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, backup] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode) && (mode==='--dry-run'||backup));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const budgetId = 'dieurms4og6f';
const roofId = 'rdz77eg5sgpa';
const code = 'FABEJA-COB-ZIP-DUPLA';
const journalKey = 'cpuZipadaDuplaFontesOficiais20261125';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const orse = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const sourceLinks = {
  paraiBudget:'https://www.parai.rs.gov.br/uploads/licitacao/32POassinado.pdf',
  paraiMemorial:'https://www.parai.rs.gov.br/uploads/licitacao/36MDassinado.pdf',
  paraiCoefficients:'https://www.parai.rs.gov.br/uploads/licitacao/29CMPassinado.pdf',
  caixa:'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx',
  orse:'https://orse.cehop.se.gov.br/',
  tcu:'https://licitacoesecontratos.tcu.gov.br/4-4-3-6-orcamento-detalhado-do-custo-global-da-obra/',
};
const detailedDescription = 'COBERTURA TERMOACÚSTICA ZIPADA DUPLA, CHAPA SUPERIOR CONTÍNUA, CHAPA INFERIOR PERFILADA E LÃ DE VIDRO DE REFERÊNCIA 50 MM — FORNECIMENTO E MONTAGEM';
const money = value => Math.round((value+Number.EPSILON)*100)/100;

async function read(sql, lock=false) {
  const rows=await sql`select value,updated_at from public.company_app_data where company_id='arcd'
    and key='arced_ponto_v1__orcamentos' ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}

function component({id,source,type='INSUMO',reference,description,unit,coefficient,rate,date,uf}) {
  assert.ok(coefficient>0 && rate>0);
  return {id:'fabeja-zip-'+id,fonte:source,tipoItem:type,codigo:reference,descricao:description,
    unidade:unit,coeficiente:coefficient,precoUnit:rate,dataBase:date,uf};
}

async function prepare(sql,budget) {
  const roof=budget.itens.find(i=>i.id===roofId);
  assert.deepEqual(roof,budget.memoriaCalculo.pesquisaPrecoCoberturaZipada20261125.entry);
  assert.equal(roof.quantidade,1508.13);
  assert.equal(roof.codigo,'94216');
  const surfaces=budget.memoriaCalculo.projecaoCumeeirasIcamento20261124.planes;
  const inclined=surfaces.reduce((n,p)=>n+p.area,0);
  assert.ok(Math.abs(inclined-1509.0958350250787)<0.000001);
  const factor=inclined/roof.quantidade;
  const [services,inputs,analytics]=await Promise.all([
    sql`select source,code,unit,price_not from public.budget_reference_items where company_id='arcd'
      and ((base_id=${sinapi} and code in ('94213','88323','88316')) or (base_id=${orse} and code='1979'))`,
    sql`select code,unit,price_not from public.budget_reference_inputs where company_id='arcd'
      and base_id=${sinapi} and code in ('11029','44286')`,
    sql`select item_code,coefficient from public.budget_reference_components where company_id='arcd'
      and base_id=${sinapi} and composition_code='94213' and item_code='11029'`,
  ]);
  assert.equal(services.length,4);
  assert.equal(inputs.length,2);
  assert.equal(analytics.length,1);
  const rates=new Map([...services,...inputs].map(x=>[x.code,Number(x.price_not)]));
  const [lowerTotal,hookCoefficient,hookRate]=[rates.get('94213'),Number(analytics[0].coefficient),rates.get('11029')];
  assert.deepEqual([lowerTotal,hookCoefficient,hookRate],[73.61,4.15,1.27]);
  const lowerWithoutHook=money(lowerTotal-hookCoefficient*hookRate);
  const items=[
    component({id:'perfil',source:'PARAÍ RS',type:'INSUMO',reference:'COTAÇÃO 17',unit:'M2',
      description:'Face superior ZF65 0,65 mm e perfilação em obra. Escopo do memorial § 3.2.2 de Paraí, com clipes, parafusos, grampos, cartolas e apoio à perfilação.',
      coefficient:factor,rate:112.50,date:'2026-04',uf:'RS'}),
    component({id:'telhadista',source:'SINAPI',type:'COMPOSICAO',reference:'88323',unit:'H',
      description:'Telhadista para montagem da face superior. Consumo de 0,091 h/m² na TELHA_02 de Paraí.',
      coefficient:0.091*factor,rate:rates.get('88323'),date:'2026-07',uf:'PE'}),
    component({id:'servente',source:'SINAPI',type:'COMPOSICAO',reference:'88316',unit:'H',
      description:'Servente para montagem da face superior. Consumo de 0,097 h/m² na TELHA_02 de Paraí.',
      coefficient:0.097*factor,rate:rates.get('88316'),date:'2026-07',uf:'PE'}),
    component({id:'face-inferior',source:'SINAPI',type:'COMPOSICAO',reference:'94213',unit:'M2',
      description:'Parcela adaptada da 94213 para chapa inferior perfilada em aço zincado 0,50 mm, inclui instalação e içamento. Deduzido o custo do insumo 11029.',
      coefficient:1,rate:lowerWithoutHook,date:'2026-07',uf:'PE'}),
    component({id:'fixacao-inferior',source:'SINAPI',reference:'44286',unit:'UN',
      description:'Parafuso autobrocante 12 × 7/8 com arruela EPDM para a chapa inferior, no lugar da haste 11029.',
      coefficient:hookCoefficient,rate:rates.get('44286'),date:'2026-07',uf:'PE'}),
    component({id:'isolamento',source:'ORSE',type:'COMPOSICAO',reference:'1979',unit:'M2',
      description:'Painel de lã de vidro de 50 mm aplicado. Referência para o núcleo e sua instalação.',
      coefficient:factor,rate:rates.get('1979'),date:'2026-06',uf:'SE'}),
  ];
  const rawRate=custoComponentes(items);
  assert.equal(money(rawRate),253.72);
  const comp={id:'fabeja-r01-cpu-zipada-dupla',codigo:code,descricao:detailedDescription,unidade:'M2',
    origemFonte:'PRÓPRIA',origemCodigo:'PARAÍ COT 17 E TELHA_02 / SINAPI 94213 / ORSE 1979',
    origemDataBase:'2026-07',origemUf:'PE',itens:items};
  const note='Composição própria de referência do rascunho, elaborada exclusivamente com publicações de órgãos públicos. Face superior pela planilha e pelo memorial de Paraí/RS, referência 04/2026, usada como analogia e sem transportar o BDI de origem. Custos de mão de obra e face inferior SINAPI PE 07/2026 sem desoneração, isolamento ORSE SE 06/2026. Manteve-se a projeção horizontal de 1.508,13 m². Para o pacote superior e o isolante, adotou-se uma unidade de superfície por unidade executada, convertida pelo fator 1.509,095835 ÷ 1.508,13. A referência de mão de obra da face superior foi normalizada pelo mesmo fator. A 94213 já é em área projetada, e a haste 11029 foi substituída pelo autobrocante 44286. A chapa inferior funciona como revestimento do sanduíche. O painel de lã de vidro de 50 mm é premissa de orçamento. Terças, calhas, rufos e cumeeiras ficam em itens próprios. Antes de usar para licitar, validar a transferência do pacote da face superior para Belo Jardim, incluindo logística, mobilização e custo da costura em obra, e compatibilizar apoios, encaixes e isolamento com o projeto.';
  const visible={...roof,fonte:'PRÓPRIA',codigo:code,descricao:detailedDescription,precoUnit:money(rawRate),precoRef:money(rawRate),
    baseData:'2026-07',baseUf:'PE',detailUrl:sourceLinks.paraiBudget,composicao:JSON.stringify(items)};
  const entry={...visible,memorialMedicao:{...roof.memorialMedicao,signature:itemMemorySignature(visible),
    note:[note,'Fontes analíticas registradas no memorial de composição do orçamento.'].join(' ')}};
  const check=calculateItemMemory(entry.memorialMedicao,entry.unidade);
  assert.ok(check.valid && check.total===entry.quantidade);
  return {entry,comp,note,sourceLinks,rawRate,scope:{inclined,projected:roof.quantidade,factor,insulationMm:50},
    lower:{reference:'SINAPI 94213 PE 07/2026',lowerTotal,hookCoefficient,hookRate,lowerWithoutHook},date:'2026-11-25'};
}

async function run(sql) {
  const state=await read(sql,mode==='--apply');
  const data=decodeAppData(state.value);
  const budget=data.orcamentos.find(x=>x.id===budgetId);
  assert.ok(budget?.obraId==='da3v6mk9nhy5'&&budget.status==='rascunho'&&!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const before=calculateBudget(budget);
  const saved=budget.memoriaCalculo[journalKey];
  let journal=saved;
  let revised=budget;
  if (saved) {
    assert.deepEqual(budget.itens.find(i=>i.id===roofId),saved.entry);
    assert.deepEqual(budget.composicoesProprias.find(i=>i.codigo===code),saved.comp);
    if (mode==='--verify') {
      const old=JSON.parse(await readFile(backup,'utf8')).before;
      assert.deepEqual(budget.itens.filter(i=>i.id!==roofId),old.itens.filter(i=>i.id!==roofId));
      assert.deepEqual(budget.composicoesProprias.filter(i=>i.codigo!==code),old.composicoesProprias);
      assert.equal(budget.bdi,old.bdi);
      assert.deepEqual(budget.etapas,old.etapas);
    }
  } else {
    assert.notEqual(mode,'--verify');
    assert.ok(!budget.composicoesProprias.some(c=>c.codigo===code) && !budget.itens.some(i=>i.codigo===code));
    journal={...await prepare(sql,budget),budgetBefore:before.total,
      roofBefore:before.items.find(i=>i.id===roofId).totalCentavos/100};
    revised={...budget,updatedAt:new Date().toISOString(),
      itens:budget.itens.map(i=>i.id===roofId?journal.entry:i),
      composicoesProprias:[...budget.composicoesProprias,journal.comp],
      memoriaCalculo:{...budget.memoriaCalculo,[journalKey]:journal}};
    assertBudgetHierarchy(revised);
    if (mode==='--apply'){
      await writeFile(backup,JSON.stringify({before:budget,rowTimestamp:state.updated_at}),{flag:'wx',mode:0o600});
      const next={...data,orcamentos:data.orcamentos.map(b=>b.id===budgetId?revised:b)};
      const rows=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
        updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
        where company_id='arcd' and key='arced_ponto_v1__orcamentos' returning key`;
      assert.equal(rows.length,1);
      assert.deepEqual(decodeAppData((await read(sql)).value),next);
    }
  }
  const calc=calculateBudget(revised);
  const line=calc.items.find(i=>i.id===roofId);
  const delta=money(line.totalCentavos/100-journal.roofBefore);
  assert.equal(money(calc.total-journal.budgetBefore),delta);
  assert.equal(calc.items.filter(i=>i.quantidade===0).length,before.items.filter(i=>i.quantidade===0).length);
  return {mode,code,quantity:line.quantidade,rate:line.custoUnitario,direct:line.custoDiretoCentavos/100,roof:line.totalCentavos/100,
    beforeRoof:journal.roofBefore,delta,bdi:revised.bdi,total:calc.total,composition:journal.comp.itens};
}

try {
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db)));
} catch (error) {
  console.error(error.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
} finally {
  await db.end();
}
