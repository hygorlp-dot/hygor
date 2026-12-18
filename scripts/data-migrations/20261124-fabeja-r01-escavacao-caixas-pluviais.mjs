import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company='arcd';
const key='arced_ponto_v1__orcamentos';
const budgetId='dieurms4og6f';
const memoryKey='auditoriaEscavacaoCaixasPluviais20261124';
const base='0988a487-3678-4dd2-a607-917b97cf8e93';
const serviceId='fabeja-r01-escavacao-caixas-pluviais';
const undetermined='j99thrayog6g';
const source='Hidrossanitário.rvt anterior, tabela Pluvial – Dimensionamento caixas de passagem pluvial e condutores horizontais, cota de fundo dos elementos e Hidrossanitário CFP.pdf, H09/09.';
const pluvial=[{"id":25465463,"x":-30.31419,"y":22.795842,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35},{"id":25466315,"x":-30.314113,"y":30.938684,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35},{"id":25466329,"x":-30.314033,"y":39.425611,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35},{"id":25466343,"x":-30.313978,"y":45.225041,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35},{"id":25466355,"x":-30.313877,"y":55.955141,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35},{"id":25466495,"x":-30.313786,"y":65.575969,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35},{"id":25466511,"x":-30.31369,"y":75.730969,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35},{"id":25466525,"x":-30.313594,"y":85.880969,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35},{"id":25466539,"x":-30.313499,"y":95.974958,"top":0,"width":0.6,"length":0.6,"depth":0.3,"wall":0.1,"bottom":-0.35}];
const [mode,backup]=process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
assert.ok(mode==='--dry-run'||backup);
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const round=(x,digits=6)=>Number(x.toFixed(digits));
const roundSum=(xs,c)=>round(xs.reduce((sum,x)=>sum+c(x),0));

async function read(sql,lock=false){
  const rows=await sql`select value,updated_at from public.company_app_data where company_id=${company}
    and key=${key} ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}
async function build(sql,budget){
  const items=new Map(budget.itens.map(x=>[x.id,x]));
  const boxes=items.get('ref-fabeja-FABEJA-CP');
  const prior=budget.memoriaCalculo.medicaoHidrossanitarioOriginal20261123;
  assert.ok(boxes?.codigo==='FABEJA-HID-CP60'&&boxes.quantidade===9&&boxes.etapaId==='v3oms9vzog6f');
  assert.deepEqual(pluvial.map(b=>b.id),prior.pluvialIds);
  assert.ok(prior.componentCosts.some(x=>x.code==='101616'&&x.quantity===0.64));
  assert.ok(!prior.componentCosts.some(x=>['93358','102276'].includes(x.code)));
  assert.ok(!budget.itens.some(x=>x.id===serviceId||
    x.etapaId===boxes.etapaId&&x.quantidade>0&&/escava[cç][aã]o.*(pluv|caixa)/i.test(x.descricao||'')));
  assert.ok(items.get('fabeja-r01-brita-caixas-inspecao')?.quantidade>0);
  const oldLine=items.get(undetermined);
  assert.ok(oldLine?.codigo==='102276'&&oldLine.quantidade===0);
  const [ref]=await sql`select price_not,unit from public.budget_reference_items where company_id=${company}
    and base_id=${base} and source='SINAPI' and code='93358'`;
  assert.equal(ref?.unit,'M3');
  const rate=Number(ref.price_not);
  assert.ok(rate>0);
  const measured=pluvial.map(b=>{
    assert.deepEqual([b.top,b.bottom,b.width,b.length,b.wall,b.depth],[0,-0.35,0.6,0.6,0.1,0.3]);
    return {...b,widthOutside:round(b.width+2*b.wall),lengthOutside:round(b.length+2*b.wall),
      cut:round(b.top-b.bottom),volume:round((b.width+2*b.wall)*(b.length+2*b.wall)*(b.top-b.bottom))};
  });
  const quantity=roundSum(measured,b=>b.volume);
  assert.equal(quantity,2.016);
  assert.ok(measured.every((b,index)=>!index||b.y-measured[index-1].y>5));
  const note='Escavação localizada mínima de nove caixas pluviais, por prisma de projeto. Dimensões externas de 0,80 m × 0,80 m e corte de 0,35 m entre o nível de implantação 0,00 m e a Cota de fundo (CF) −0,35 m do modelo. A profundidade interna de 0,30 m é um parâmetro distinto. 9 × 0,80 × 0,80 × 0,35 = 2,016 m³ geométricos. A H09 representa caixas enterradas a partir do piso acabado. Confirmar a cota de terreno em campo. Folgas, escavação abaixo da CF para lastro ou apoios, reaterro, escoramento, transporte e extensão da rede ficam fora da medição. A composição FABEJA-HID-CP60 já inclui o acerto de fundo (101616) e a brita está em linha própria. Preço de referência para escavação manual localizada, SINAPI 93358, PE 07/2026 não desonerado. Método executivo a validar.';
  const entry={id:serviceId,etapaId:boxes.etapaId,tipo:'item',fonte:'SINAPI',codigo:'93358',
    descricao:'Escavação localizada mínima das nove caixas pluviais até a cota de fundo',
    unidade:'M3',quantidade:quantity,precoUnit:rate,precoRef:rate,baseData:'2026-07',baseUf:'PE',
    detailUrl:'',codigoNaoEncontrado:false,bdi:'',composicao:source+' '+note};
  const memorialMedicao={version:1,model:'volume',unit:'M3',signature:itemMemorySignature(entry),active:true,source,note,origin:'manual',
    rows:measured.map(b=>({id:'revit-'+b.id,local:'Caixa pluvial '+b.id+' · CF −0,35 m',
      operation:'add',values:{length:b.lengthOutside,width:b.widthOutside,height:b.cut,count:1}}))};
  const mem=calculateItemMemory(memorialMedicao,'M3');
  assert.ok(mem.valid&&Math.abs(mem.total-quantity)<0.000001);
  const nextLine={...oldLine,composicao:[oldLine.composicao,
    'Conferência complementar de 24/11/2026. Medidos 2,016 m³ de escavação localizada nas nove caixas pluviais. Lançamento separado em Sanitário/Drenagem com 93358. O código 102276 de vala mecanizada com alta interferência ainda requer perfil longitudinal, seção, classificação de solo e interferências da rede.',
  ].filter(Boolean).join(' ')};
  const zero=calculateBudget(budget).items.filter(i=>i.quantidade===0);
  const priorAudit=budget.memoriaCalculo.auditoria32Zeradas20261124.audited;
  assert.equal(zero.length,32);
  assert.deepEqual(zero.map(i=>i.id).sort(),priorAudit.map(i=>i.id).sort());
  const fieldEvidence={
    hatches:362,plantBlocks:['73BF','A4A','7DB'],
    layersWithoutEntities:['veredas y caminos','vegetacion 2','A-FLOR-PATT','Muro bajo'],
    patterns:{SOLID:359,FP_2:1,FP_3:1,FP_4:1},
    note:'Plantadepiso-PLANTADELOCAÇÃO.dwg, Model e layouts. As três referências L-PLNT são blocos de vegetação. As hachuras estão concentradas em A-WALL-PATT e A-GENM, sem delimitação identificada de grama, demolição de guias ou seção de sarjeta.',
  };
  return {line:{...entry,memorialMedicao},nextLine,measured,fieldEvidence,priorAudit};
}

function summary(budget,saved){
  const res=calculateBudget(budget);
  const row=res.items.find(x=>x.id===serviceId);
  assert.equal(row.quantidade,2.016);
  return {mode,before:saved.before,total:res.total,bdi:budget.bdi,zeros:res.items.filter(x=>x.quantidade===0).length,
    line:{code:row.codigo,quantity:row.quantidade,unit:row.unidade,rate:row.custoUnitario,
      direct:row.custoDiretoCentavos/100,total:row.totalCentavos/100},
    measured:saved.measured,fieldEvidence:saved.fieldEvidence,priorAudit:saved.priorAudit};
}
async function run(sql){
  const current=await read(sql,mode==='--apply');
  const data=decodeAppData(current.value);
  const budget=data.orcamentos.find(i=>i.id===budgetId);
  assert.ok(budget?.obraId==='da3v6mk9nhy5'&&budget.status==='rascunho'&&!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const existing=budget.memoriaCalculo?.[memoryKey];
  if(existing){
    assert.deepEqual(budget.itens.find(i=>i.id===serviceId),existing.line);
    assert.deepEqual(budget.itens.find(i=>i.id===undetermined),existing.nextLine);
    if(mode==='--verify'){
      const old=JSON.parse(await readFile(backup,'utf8')).before;
      const ids=new Set([serviceId,undetermined]);
      assert.deepEqual(budget.itens.filter(i=>!ids.has(i.id)),old.itens.filter(i=>!ids.has(i.id)));
      assert.deepEqual(budget.etapas,old.etapas);
      assert.equal(budget.bdi,old.bdi);
    }
    return summary(budget,existing);
  }
  assert.notEqual(mode,'--verify');
  const before=calculateBudget(budget);
  const work={...await build(sql,budget),before:before.total,date:'2026-11-24'};
  const revised={...budget,updatedAt:new Date().toISOString(),
    itens:[...budget.itens.map(i=>i.id===undetermined?work.nextLine:i),work.line],
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:work}};
  assertBudgetHierarchy(revised);
  const out=summary(revised,work);
  assert.equal(out.zeros,32);
  assert.equal(calculateBudget(revised).totalCentavos-before.totalCentavos,Math.round(out.line.total*100));
  if(mode==='--apply'){
    await writeFile(backup,JSON.stringify({company,key,before:budget,rowTimestamp:current.updated_at}),{flag:'wx',mode:0o600});
    const next={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?revised:i)};
    const written=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(written.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),next);
  }
  return out;
}
try{
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db),null,2));
}catch(e){
  console.error(e.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{
  await db.end();
}
