import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import postgres from 'postgres';
import {decodeAppData,encodeAppData} from '../../server/data-codec.js';
import {calculateBudget,budgetIsImmutable} from '../../src/domains/orcamentos/calculations.js';
import {custoComponentes} from '../../src/domains/orcamentos/composition-search.js';
import {itemMemorySignature} from '../../src/domains/orcamentos/item-memory-models.js';

const [mode,folder]=process.argv.slice(2);
assert.ok(folder&&['--dry-run','--apply'].includes(mode));
const load=async name=>JSON.parse(await readFile(join(folder,name),'utf8'));
const catalog=await load('catalogo-todas.json');
const series=await load('ipp-zipada-metalurgia.json');
const indices=new Map(series.filter(r=>r.D4C==='46641'&&r.D2C==='10008').map(r=>[r.D3C,Number(r.V)]));
assert.deepEqual([...indices],[['201707',82.18697],['202607',182.48723]]);
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const company='arcd',key='arced_ponto_v1__orcamentos',budgetId='01629a6b3cec';
const memoryKey='auditoriaCurvaDN60FaceSuperiorR0220261125';
const pe='0988a487-3678-4dd2-a607-917b97cf8e93',orse='a94158b3-9dd5-4f33-bb9a-a6636c929254';
const sinapi='https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
const ceasa='https://minas2.ceasa.mg.gov.br/licitacao/_lib/file/doclicitacao/2004/EditalConc012018.pdf#page=50';
const ibge='https://apisidra.ibge.gov.br/values/t/6903/n1/all/v/10008/p/201707,202607/c842/46641';
const camera='https://www.camara.leg.br/Internet/Diretoria/Demap/Licitacoes/SECPL/Editais/2021/PE73_21.pdf';
const tigre='https://www.tigre.com.br/produto/curva-90-longa';
const ct='https://www.caixa.gov.br/Downloads/sinapi-cadernos-tecnicos/SINAPI-CT-REDES-ENTERRADAS-DE-DISTRIBUICAO-ELETRICA.pdf';
const money=n=>Math.round((n+Number.EPSILON)*100)/100;
function component(code,qty,type='COMPOSICAO',description,base=pe) {
  const r=catalog[type==='INSUMO'?'inputs':'items'].find(x=>x.base_id===base&&x.code===code);
  assert.ok(r&&qty>0&&Number(r.price_not)>0);
  return {id:'c-'+r.source.toLowerCase()+'-'+code,fonte:r.source,tipoItem:type,codigo:code,descricao:description||r.description,
    unidade:r.unit.toUpperCase(),coeficiente:qty,precoUnit:Number(r.price_not),dataBase:base===pe?'2026-07':'2026-06',
    uf:base===pe?'PE':'SE',detailUrl:base===pe?sinapi:'https://orse.cehop.se.gov.br/'};
}
const coefficients=code=>Object.fromEntries(catalog.components.filter(r=>r.base_id===pe&&r.composition_code===code)
  .map(r=>[r.item_code,Number(r.coefficient)]));
async function read(sql,lock=false) {
  const rows=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key} ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}
async function run(sql) {
  const row=await read(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const b=data.orcamentos.find(x=>x.id===budgetId);
  assert.ok(b?.obraId==='da3v6mk9nhy5'&&b.versionNumber===2&&b.status==='rascunho'&&!budgetIsImmutable(b));
  if(b.memoriaCalculo[memoryKey])return b.memoriaCalculo[memoryKey].publico;
  const before=calculateBudget(b);
  assert.equal(before.total,7052355.39);
  const roof=b.itens.find(i=>i.codigo==='FABEJA-COB-ZIP-DUPLA');
  const curve=b.itens.find(i=>i.codigo==='FABEJA-EL-CURVA-60');
  const cpu=b.composicoesProprias.find(c=>c.codigo===roof.codigo);
  assert.deepEqual([roof.quantidade,roof.precoUnit,curve.quantidade,curve.precoUnit,curve.fonte],[1508.13,253.72,5,25.83,'EXTERNO']);
  assert.equal(cpu.itens[0].codigo,'COTAÇÃO 17');
  assert.deepEqual(JSON.parse(roof.composicao),cpu.itens);
  const factor=cpu.itens[0].coeficiente;
  const oldUpper=money(custoComponentes(cpu.itens.slice(0,3)));
  const indexed=38.27*indices.get('202607')/indices.get('201707');
  const upper=[
    {id:'zip-ceasa-150',fonte:'CeasaMinas / IBGE',tipoItem:'INSUMO',codigo:'150 / IPP 6903',unidade:'M2',
      descricao:'Telha zipada galvalume 0,65 mm conformada, com clipes e parafusos. Insumo CeasaMinas 150 atualizado pelo IPP Metalurgia.',
      coeficiente:3619.2/3120*factor,precoUnit:indexed,dataBase:'2026-07',uf:'MG',detailUrl:ceasa},
    component('88323',624/3120*factor),component('88316',624/3120*factor),
    component('93287',156/3120*factor),component('93288',3.12/3120*factor),
  ];
  const cartolaLength=.5,cartolaDeveloped=.05+2*.05+2*.025;
  const cartolaMass=cartolaLength*cartolaDeveloped*5.2;
  const labor=coefficients('104314');
  upper.push(
    {...component('580',cartolaLength*cartolaDeveloped*factor,'INSUMO','Chapa 0,65 mm para perfil separador, com preço da chapa galvanizada como referência.',orse),id:'zip-cartola-580'},
    {...component('88278',cartolaMass*labor['88278']*factor,'COMPOSICAO','Montagem dos separadores, coeficiente por kg de SINAPI 104314.'),id:'zip-cartola-88278'},
    {...component('88316',cartolaMass*labor['88316']*factor,'COMPOSICAO','Servente para separadores, coeficiente por kg de SINAPI 104314.'),id:'zip-cartola-88316'},
  );
  const roofParts=[...upper,...cpu.itens.slice(3)];
  assert.deepEqual(coefficients('93020'),{'1876':1,'88247':.3869,'88264':.3869});
  const curveParts=[component('1876',1,'INSUMO'),component('88247',.3869),component('88264',.3869)];
  assert.equal(money(custoComponentes(curveParts)),34.32);
  assert.equal(component('93020',1).precoUnit,34.31);
  const roofNote='Revisão exclusivamente de preço. Sistema zipado contínuo de 0,65 mm, 1.508,13 m² em projeção, 1.509,095835 m² inclinados, 3,58% e sete águas. Mantidas a face inferior, sua fixação e a lã de vidro. A CeasaMinas publicou no Anexo II da Concorrência 01/2018, item 6.1/CPU 156, p. 50, o insumo 150 (telha galvalume de 0,65 mm com clipes e parafusos) a R$ 38,27/m². Adotado julho/2017, mês das bases mineiras indicado no cabeçalho, pois o insumo próprio não informa data individual. Atualização até julho/2026 pelo IPP nacional de Metalurgia do IBGE, SIDRA 6903 (182,48723 ÷ 82,18697). No material, a perfilação está incorporada à telha conformada de referência. A mão de obra e o içamento da face superior usam SINAPI PE 07/2026, sem desoneração, com os coeficientes CeasaMinas: 0,20 h/m² por profissional, 0,050 CHP/m² e 0,001 CHI/m². Fator de superfície de 1.509,095835 ÷ 1.508,13. Para os perfis separadores previamente considerados no custo da face superior, adotados 0,50 m/m² como premissa de preço, baseada na faixa referencial de 2 m da memória anterior, e 0,20 m de desenvolvimento por metro do perfil análogo 50 × 50 × 25 mm do memorial público de Paraí. A chapa ORSE 580 de 0,65 mm é referência de custo e a mão de obra por kg vem da SINAPI 104314. Esses coeficientes não especificam a fabricação nem alteram a cobertura. Validar a logística e a transferência da referência histórica indexada, inclusive perfilação e zipagem de campo, junto ao responsável técnico.';
  const curveNote='Elétrico CFP2027.pdf, EL-11/11, p. 10, Lista de Materiais - Complemento. Cinco curvas 90° em PVC rígido DN60, rosca 2″ BSP, NBR 15465. A anotação Produto Inexistente consta da lista original. A curva longa de 2″ consta em linha no catálogo da Tigre (33051964), e a especificação DN60/2″ consta do PE 73/2021 da Câmara, B.04.14.012. Custo com insumo SINAPI 1876 e coeficientes de eletricista e auxiliar da SINAPI 93020 (0,3869 h por profissional). R$ 34,32/un pela soma das parcelas sem arredondamento intermediário. O valor sintético publicado é R$ 34,31/un. Conferir rosca BSP, raio e interface com o eletroduto na aprovação do material. A curva DN50 fica em linha própria.';
  function revised(i,parts,href,note) {
    const cost=money(custoComponentes(parts));
    const x={...i,fonte:'PRÓPRIA',precoUnit:cost,precoRef:cost,baseData:'2026-07',baseUf:'PE',detailUrl:href,composicao:JSON.stringify(parts)};
    const mem=i.memorialMedicao??{version:1,model:'direct',unit:'UN',active:true,origin:'manual',
      source:'Elétrico CFP2027.pdf, EL-11/11, página 10.',
      rows:[{id:i.id+'-el-11',local:'Lista de Materiais - Complemento',operation:'add',values:{quantity:5}}]};
    x.memorialMedicao={...mem,signature:itemMemorySignature(x),note};
    return x;
  }
  const newRoof=revised(roof,roofParts,ceasa,roofNote);
  const newCurve=revised(curve,curveParts,ct,curveNote);
  assert.deepEqual(newRoof.memorialMedicao.rows,roof.memorialMedicao.rows);
  const edits=new Map([[roof.id,newRoof],[curve.id,newCurve]]);
  const newer={...b,updatedAt:new Date().toISOString(),itens:b.itens.map(i=>edits.get(i.id)||i),
    composicoesProprias:[...b.composicoesProprias.map(c=>c.id!==cpu.id?c:
      {...c,origemCodigo:'CeasaMinas 156/150 · IBGE IPP 6903 · SINAPI e ORSE',itens:roofParts}),
      {id:'cpu-'+curve.codigo.toLowerCase(),codigo:curve.codigo,descricao:curve.descricao,unidade:curve.unidade,
        origemFonte:'PRÓPRIA',origemCodigo:'SINAPI 93020 · insumo 1876',origemDataBase:'2026-07',origemUf:'PE',itens:curveParts}]};
  const calc=calculateBudget(newer);
  assert.deepEqual(before.items.filter(i=>!edits.has(i.id)),calc.items.filter(i=>!edits.has(i.id)));
  assert.equal(calc.qtdItens,410);
  assert.ok(!newer.itens.some(i=>i.tipo==='item'&&i.fonte==='EXTERNO'));
  const report=item=>{
    const old=before.items.find(i=>i.id===item.id), next=calc.items.find(i=>i.id===item.id);
    assert.equal(old.quantidade,next.quantidade);
    assert.equal(old.bdiEfetivo,next.bdiEfetivo);
    return {id:item.id,code:item.codigo,quantity:item.quantidade,oldUnit:old.custoUnitario,newUnit:next.custoUnitario,
      lineTotal:next.total,deltaCents:next.totalCentavos-old.totalCentavos,note:item.memorialMedicao.note,parts:JSON.parse(item.composicao)};
  };
  const result={before:before.total,total:calc.total,count:calc.qtdItens,date:'2026-11-25',
    roof:{...report(newRoof),upperBefore:oldUpper,upperAfter:money(custoComponentes(upper)),upperCount:upper.length,
      factor,originalRate:38.27,indexFrom:indices.get('201707'),indexTo:indices.get('202607'),indexed,ceasa,ibge},
    curve:{...report(newCurve),camera,tigre,ct}};
  assert.equal(calc.totalCentavos-before.totalCentavos,result.roof.deltaCents+result.curve.deltaCents);
  newer.memoriaCalculo={...b.memoriaCalculo,[memoryKey]:{publico:result,originais:[curve,roof,cpu]}};
  if(mode==='--apply') {
    await writeFile(join(folder,'antes-curva-zipada-'+randomUUID()+'.json'),JSON.stringify(b),{flag:'wx'});
    const next={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?newer:i)};
    const saved=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(saved.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),next);
  }
  return result;
}
try {
  const r=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--apply')assert.deepEqual(decodeAppData((await read(db)).value).orcamentos.find(i=>i.id===budgetId).memoriaCalculo[memoryKey].publico,r);
  await writeFile(join(folder,'curva-zipada-'+mode.slice(2)+'.json'),JSON.stringify(r,null,2));
  console.log(JSON.stringify({...r,roof:{...r.roof,parts:undefined,note:undefined},curve:{...r.curve,parts:undefined,note:undefined}}));
} finally {await db.end();}
