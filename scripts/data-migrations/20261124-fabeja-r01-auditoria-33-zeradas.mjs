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
const memoryKey='auditoria33Zeradas20261124';
const base='0988a487-3678-4dd2-a607-917b97cf8e93';
const pavementId='onk9jz6sog6g';
const source='CFP27.rvt, Planta Baixa – Térreo (vista 32064657), Nível Calçada e vista Nível Auditório.';
const geometry={id:32323172,adjacentDoor:32278644,width:1.2,length:1.2,topArea:1.44,upperElevation:-0.0351,
  material:'AB_ACB_Intertravado de Concreto',siteFloorExcluded:32395536};
const note='A família Escadas 5, elemento 32323172, corresponde ao patamar externo junto à porta 32278644 do auditório e é um sólido atribuído a AB_ACB_Intertravado de Concreto. A face superior é horizontal e mede 1,20 × 1,20 = 1,44 m². Foram excluídos o fundo, as faces verticais e o piso geral de situação 32395536. O projeto confirma o material e a área. O SINAPI 92396, em blocos 20 × 10 × 6 cm, é a referência de custo. Formato, espessura e assentamento dependem de detalhe executivo. A metragem se limita ao patamar. Os passeios restantes aguardam delimitação. A escada estrutural existente é orçada em concreto moldado no local.';
const currentObservations={
  'Piscina':'Mantida sem quantidade. A busca textual em Máscaras.dwg e a inspeção dos elementos de obra do CFP27.rvt não trouxeram área, seção ou equipamento da piscina. O cadastro hidrossanitário contém referências de biblioteca e os dois IFC documentam estrutura do edifício. É preciso identificar prancha e escopo da piscina para medir cada serviço.',
  'Lastro de baldrames':'E20 tem nota de conferência do apoio. A nova busca no DWG 1-Locação e Fôrmas da R02 não encontrou texto de seção de lastro. Extensão aplicável e espessura estão em aberto. O lastro de sapatas tem linha própria.',
  'Piso sobre solo':'A busca no DWG de locação e fôrmas da R02 não localizou seção de piso sobre solo. As lajes de vigotas do IFC e o piso genérico arquitetônico carecem de detalhe de lastro granular, tela Q-92, lona e concreto para o térreo.',
  'Alvenaria':'A busca nos DWGs Máscaras e 1-Locação e Fôrmas da R02 não localizou contraverga nem encunhamento. O modelo confirma vãos e paredes, que precisam ser vinculados a detalhe de apoios, concretagem e juntas para lançamento.',
  'Acabamentos internos':'CFP27.rvt e tabela de forros. Os forros de gesso têm linha ativa. A nova busca no DWG Máscaras não localizou sanca. A pintura e o gesso acartonado modelados carecem de especificação de gesso sarrafeado em paredes para quantificar essa camada.',
  'Pintura externa complementar':'Reaplicado o teste de exposição externa às faces do CFP27.rvt com o material “massa corrida e pintura”. Nenhuma dessas faces integrou o recorte confirmado de 21 panos externos. A massa acrílica e a textura em duas cores precisam de quadro de acabamento e de conciliação com a pintura acrílica ativa.',
  'Climatização':'EL-11 confirma alimentação, enquanto os IFC conferidos são estruturais. A bitola 1/2 pol. precisa de identificação de equipamentos e comprimentos no projeto frigorígeno. O cenário já orçado usa outras bitolas.',
  'Implantação e paisagismo':'A medição do CFP27.rvt separou o intertravado do patamar de 1,44 m² da superfície geral do terreno. As linhas de demolição, guia, sarjeta e grama continuam dependentes de planta com trechos, seções e espécie. O modelo não usa a superfície geral da situação como quantitativo desses serviços.',
};
const linesInReview={
  n696v6soog6g:'O concreto magro com seixo continua sem elemento ou trecho de aplicação. O lastro de sapatas e o das duas bases de reservatório já têm composições distintas. A nota E20 não especifica esse agregado para as vigas de travamento.',
  j99thrayog6g:'O traçado das redes e as caixas no hidrossanitário permitem localizar a implantação. Ainda faltam perfil, seção da vala, condições do solo e interferências para aplicar a composição 102276 a um trecho adicional.',
};
const [mode,backup]=process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
assert.ok(mode==='--dry-run'||backup);
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});

async function read(sql,lock=false){
  const rows=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key}
    ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}
async function build(sql,budget){
  const items=new Map(budget.itens.map(item=>[item.id,item]));
  const old=items.get(pavementId);
  assert.ok(old?.codigo==='92396'&&old.quantidade===0);
  assert.ok(!budget.itens.some(i=>i.tipo==='item'&&i.id!==pavementId&&i.quantidade>0&&
    (i.codigo==='92396'||/intertravado/i.test(i.descricao||''))));
  const stair=items.get('ref-fabeja-FABEJA-ESCADA');
  assert.ok(stair?.codigo==='102074'&&stair.quantidade>0);
  const [reference]=await sql`select description,unit,price_not from public.budget_reference_items where company_id=${company}
    and base_id=${base} and source='SINAPI' and code='92396'`;
  assert.equal(reference?.unit,'M2');
  const rate=Number(reference.price_not);
  assert.ok(rate>0);
  assert.equal(Math.round(geometry.length*geometry.width*100)/100,geometry.topArea);
  const item={...old,unidade:'M2',fonte:'SINAPI',descricao:'Pavimento intertravado no patamar externo do auditório',
    quantidade:geometry.topArea,precoUnit:rate,precoRef:rate,baseData:'2026-07',baseUf:'PE',
    codigoNaoEncontrado:false,composicao:source+' '+note};
  const mem={version:1,model:'area',unit:'M2',signature:itemMemorySignature(item),active:true,source,note,origin:'manual',
    rows:[{id:'revit-'+geometry.id,local:'Patamar externo do auditório, junto à porta Revit '+geometry.adjacentDoor,
      operation:'add',values:{length:geometry.length,width:geometry.width,count:1}}]};
  const calc=calculateItemMemory(mem,'M2');
  assert.ok(calc.valid&&Math.abs(calc.total-geometry.topArea)<0.000001);
  const positive={...item,memorialMedicao:mem};
  const original=budget.memoriaCalculo.auditoria40Zeradas20261124.audited;
  const zeros=calculateBudget(budget).items.filter(i=>i.quantidade===0);
  assert.equal(zeros.length,33);
  const audited=zeros.map(i=>{
    const previous=original.find(a=>a.id===i.id&&a.status==='Pendente');
    assert.ok(previous,i.id);
    const evidence=i.id===pavementId?note:linesInReview[i.id]??currentObservations[previous.group];
    assert.ok(evidence,i.id);
    return {...previous,desc:items.get(i.id).descricao,status:i.id===pavementId?'Lançado':'Pendente',evidence};
  });
  const pending=audited.filter(i=>i.status==='Pendente').map(i=>{
    const old=items.get(i.id);
    return {...old,composicao:[old.composicao,'Conferência das 33 linhas, 24/11/2026. '+i.evidence].filter(Boolean).join(' ')};
  });
  return {positive,pending,audited,geometry};
}

function summary(budget,plan){
  const result=calculateBudget(budget);
  const row=result.items.find(i=>i.id===pavementId);
  assert.equal(row.quantidade,geometry.topArea);
  return {mode,before:plan.before,total:result.total,bdi:budget.bdi,
    zeros:result.items.filter(x=>x.quantidade===0).length,geometry:plan.geometry,
    line:{code:row.codigo,quantity:row.quantidade,unit:row.unidade,rate:row.custoUnitario,
      direct:row.custoDiretoCentavos/100,total:row.totalCentavos/100},audited:plan.audited};
}
async function run(sql){
  const record=await read(sql,mode==='--apply');
  const payload=decodeAppData(record.value);
  const budget=payload.orcamentos.find(b=>b.id===budgetId);
  assert.ok(budget?.obraId==='da3v6mk9nhy5'&&budget.status==='rascunho'&&!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const saved=budget.memoriaCalculo?.[memoryKey];
  if(saved){
    const expected=[saved.positive,...saved.pending];
    for(const i of expected)assert.deepEqual(budget.itens.find(x=>x.id===i.id),i);
    if(mode==='--verify'){
      const old=JSON.parse(await readFile(backup,'utf8')).before;
      const ids=new Set(expected.map(i=>i.id));
      assert.deepEqual(budget.itens.filter(i=>!ids.has(i.id)),old.itens.filter(i=>!ids.has(i.id)));
      assert.deepEqual(budget.etapas,old.etapas);
      assert.equal(budget.bdi,old.bdi);
    }
    return summary(budget,saved);
  }
  assert.notEqual(mode,'--verify');
  const before=calculateBudget(budget);
  const plan={...await build(sql,budget),before:before.total,date:'2026-11-24'};
  const changes=new Map([plan.positive,...plan.pending].map(i=>[i.id,i]));
  assert.equal(changes.size,33);
  const revised={...budget,updatedAt:new Date().toISOString(),itens:budget.itens.map(i=>changes.get(i.id)??i),
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:plan}};
  assertBudgetHierarchy(revised);
  const result=summary(revised,plan);
  assert.equal(result.zeros,32);
  assert.equal(calculateBudget(revised).totalCentavos-before.totalCentavos,Math.round(result.line.total*100));
  if(mode==='--apply'){
    await writeFile(backup,JSON.stringify({company,key,before:budget,rowTimestamp:record.updated_at}),{flag:'wx',mode:0o600});
    const next={...payload,orcamentos:payload.orcamentos.map(i=>i.id===budgetId?revised:i)};
    const stored=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(stored.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),next);
  }
  return result;
}
try{
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db),null,2));
}catch(e){
  console.error(e.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{
  await db.end();
}
