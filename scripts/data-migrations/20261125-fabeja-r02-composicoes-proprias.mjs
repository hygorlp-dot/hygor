import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { custoComponentes } from '../../src/domains/orcamentos/composition-search.js';
import { itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, folder] = process.argv.slice(2);
assert.ok(folder && ['--dry-run','--apply'].includes(mode));
const catalog = JSON.parse(await readFile(join(folder, 'catalogo-todas.json'), 'utf8'));
const company = 'arcd', key = 'arced_ponto_v1__orcamentos', budgetId = '01629a6b3cec';
const memoryKey = 'auditoriaComposicoesPropriasR0220261125';
const sinapi = 'https://www.caixa.gov.br/poder-publico/modernizacao-gestao/sinapi/Paginas/default.aspx';
const orse = 'https://orse.cehop.se.gov.br/';
const goinfra = 'https://sgl.goinfra.go.gov.br/portal_licitacao/arquivo.php?idDocumento=17082';
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, {ssl:'require', max:1, connect_timeout:12});
const money = value => Math.round((value + Number.EPSILON)*100)/100;
const registry = new Map();
for (const [rows, kind] of [[catalog.items,'COMPOSICAO'],[catalog.inputs,'INSUMO']]) {
  for (const r of rows) registry.set(r.source+':'+kind+':'+r.code,r);
}
const analytical = new Map();
for (const r of catalog.components) {
  const basis = catalog.bases.find(b=>b.id===r.base_id).source;
  const k = basis+':'+r.composition_code;
  if (!analytical.has(k)) analytical.set(k,[]);
  analytical.get(k).push(r);
}
function own(source, codigo, descricao, unidade, coeficiente, precoUnit, dataBase, uf, detailUrl, tipoItem='INSUMO') {
  assert.ok(Number.isFinite(precoUnit) && precoUnit>0 && coeficiente>0);
  return {fonte:source,codigo,descricao,unidade,coeficiente,precoUnit,dataBase,uf,detailUrl,tipoItem};
}
function component(source,type,code,coefficient=1) {
  const r=registry.get(source+':'+type+':'+code);
  assert.ok(r && Number(r.price_not)>0, 'Preço oficial indisponível: '+[source,type,code].join('/'));
  return own(source,code,r.description,r.unit.toUpperCase(),coefficient,Number(r.price_not),
    source==='SINAPI'?'2026-07':'2026-06',source==='SINAPI'?'PE':'SE',source==='SINAPI'?sinapi:orse,type);
}
const S=(k,n)=>component('SINAPI','COMPOSICAO',k,n);
const O=(k,n)=>component('ORSE','COMPOSICAO',k,n);
const SI=(k,n)=>component('SINAPI','INSUMO',k,n);
const OI=(k,n)=>component('ORSE','INSUMO',k,n);
const elec=n=>[S('88264',n),S('88247',n)];
function adapt(source,code,modify) {
  const rows=analytical.get(source+':'+code);
  assert.ok(rows?.length,'Sem analítica '+source+' '+code);
  return rows.flatMap(r=>{
    const result=modify(r);
    if(result!==undefined) return result;
    const material=component(source,r.item_type,r.item_code,Number(r.coefficient));
    return [material];
  });
}
function skipReplace(source,code,input,replacement) {
  const rows=analytical.get(source+':'+code);
  assert.ok(rows?.some(r=>r.item_type==='INSUMO'&&r.item_code===input),'Insumo ausente na analítica '+[source,code,input]);
  return adapt(source, code, r=>r.item_type==='INSUMO'&&r.item_code===input?[replacement(Number(r.coefficient))]:undefined);
}
const c25=()=>skipReplace('SINAPI','96558','1525',n=>SI('1527',n));
const cable25=()=>[OI('3816'),...elec(.029),SI('21127',.0094)];
function publishedBalance(service, material, coefficient, description) {
  const rate=service.precoUnit-coefficient*material.precoUnit;
  assert.ok(rate>0);
  return {...service,descricao:description,precoUnit:rate};
}
const cable=(c,i)=>{
  const rows=analytical.get('ORSE:'+c);
  const row=rows.find(r=>r.source==='ORSE' && r.item_type==='INSUMO' && r.item_code===i);
  const n=Number(row?.coefficient);
  assert.equal(n,1.02);
  const material=OI(i);
  return [material,publishedBalance(O(c),material,n,'Instalação, encargos e demais parcelas ORSE '+c+', sem o cabo')];
};
const plan = new Map();
function add(code,label,getParts,note='',commercial=false) {
  assert.ok(!plan.has(code));
  plan.set(code,{label,getParts,note,commercial});
}
const sMatch={
 'HID-CONCRETO-RES-INF':'103675','ARQ-PERFIL-GALV':'99855','EL-ELETRODUTO-PRETO-50':'97667','EL-CAIXA-PVC-4X2':'91940',
 'EL-QD-150':'101880','EL-TOMADA-10':'91996','EL-TOMADA-20':'91997','EL-TOMADA-DUPLA':'92004','EL-SENSOR-PRESENCA':'97596',
};
const oMatch={
 'HID-ESC-RES-INF':'2504','ARQ-GRANITO-ITAU':'11736','EL-CURVA-50':'365','EL-LUVA-50':'374','EL-CAIXA-MOLDADA-100':'8911','EL-IDR-25':'7996',
 'EL-TOMADA-PISO':'780','EL-CRUZETA-200':'12679','EL-CURVA-VERTICAL-200':'10849','EL-LUMINARIA-TERREO':'12021','EL-LUMINARIA-PAV1':'12021',
 'PCI-SETA-DIREITA':'12884','PCI-SETA-ESQUERDA':'12884','PCI-EXTINTOR':'1511','PCI-ELETRODUTO-34':'13613','PCI-CABO-3X15':'11855',
};
for (const [set,source,get] of [[sMatch,'SINAPI',S],[oMatch,'ORSE',O]]) {
  for (const [code,ref] of Object.entries(set)) add('FABEJA-'+code,source+' '+ref,()=>[get(ref)],'Referência auxiliar de custo como analogia. Conferir as diferenças de especificação registradas na memória de projeto.');
}
for (const [code,ref] of Object.entries({'ARMARIO-12P':'11645','CONSUMO-AGUA':'8978','CONSUMO-ENERGIA':'15'})) {
  add('FABEJA-CANT-'+code,'ORSE insumo '+ref,()=>[OI(ref)],'Parcela de fornecimento ou consumo de canteiro.');
}
for (const [suffix,ref] of [['CV','87775'],['SV','87792']]) {
  add('FABEJA-EMB-EXT-'+suffix,'SINAPI '+ref+' adaptada',()=>{
    const mortar=analytical.get('SINAPI:'+ref).find(r=>r.item_code==='87292');
    const n=Number(mortar.coefficient);
    return [S('87292',n/2),publishedBalance(S(ref),S('87292'),n,
      'Mão de obra e tela de reforço, saldo publicado SINAPI '+ref+' após deduzir a argamassa integral')];
  },
    'Meio coeficiente de argamassa 87292 para 12,5 mm, com as demais parcelas preservadas. Medição e espessuras conforme memória original.');
}
add('FABEJA-RES-PREPARO','SINAPI 99814 e 88316',()=>[S('99814'), S('88316',.20)],'Lavagem e 0,20 h/m² de servente para lixamento manual leve.');
add('FABEJA-RODAPE-60','SINAPI 88650 adaptada',()=>adapt('SINAPI','88650',r=>r.item_code==='1292'?[SI('45190',Number(r.coefficient))]:r.item_code==='1381'?[SI('37595',Number(r.coefficient))]:undefined),
  'Porcelanato e argamassa AC III em substituição aos insumos de placa cerâmica e AC I. Rodapé cortado a 7 cm.');
add('1000055U','COMPESA 09/2026, 1000055U',i=>[own('COMPESA','1000055U','Caixa plástica de calçada para hidrômetro','UN',1,95.90,'2026-09','PE',i.detailUrl)],
  'Tabela analítica sem desoneração, p. 38. Somente fornecimento.');
add('FABEJA-EST-SAPATA-C25','SINAPI 96558 adaptada',c25,'Troca do concreto C30 pelo C25 de mesma base.');
add('FABEJA-HID-CP60','SINAPI e ORSE, conforme H01 e H09',
  ()=>[S('101616',.64),O('155',.7172),O('126',.04793),O('3318',.36),S('100475',.0072),S('97734',.025454),O('1706')],
  'Coeficientes por caixa a partir da geometria H01/H09. A escavação e o lastro têm linhas próprias.');
add('FABEJA-HID-CI60-QTO','SINAPI e ORSE, média das 8 caixas',(i,b)=>{
  const takeoff=b.memoriaCalculo.auditoriaInspecaoReservatorios20261123.takeoff;
  assert.equal(takeoff.length,8);
  return takeoff[0].components.map(first=>{
    const rows=takeoff.map(box=>box.components.find(x=>x.code===first.code && x.source===first.source));
    return component(first.source,'COMPOSICAO',first.code,rows.reduce((s,x)=>s+x.quantity,0)/takeoff.length);
  });
},'Média dos quantitativos de insumo e serviço das oito caixas, com as memórias individuais preservadas.');
add('FABEJA-EL-ELETRODUTO-REFORCADO-25','SINAPI 91845 adaptada',()=>skipReplace('SINAPI','91845','39244',n=>SI('39244',n-.10)),
  'Dedução de 0,10 m/m do tubo para evitar duplicação da perda já medida.');
add('FABEJA-EL-CABO-2-5','ORSE 3816 e SINAPI 91927 adaptada',cable25,'Cabo 1 m/m, fita 0,0094 rolo/m e mão de obra 0,029 h/m por profissional.');
for (const [s,c,i] of [['4','8348','3817'],['6','4005','3818'],['16','9204','6548'],['35','7916','4117'],['70','8071','4119']]) {
  add('FABEJA-EL-CABO-'+s,'ORSE '+c+' adaptada',()=>cable(c,i),'Retirada de 0,02 m/m de cabo, preservadas as outras parcelas.');
}
for (const [s,k] of [['27-36','39807'],['48','43100']]) {
  add('FABEJA-EL-QD-'+s,'SINAPI 101880 adaptada',()=>skipReplace('SINAPI','101880','12041',n=>SI(k,n)),
    'Montagem da referência e quadro PVC, com os barramentos conforme especificação do insumo.');
}
add('FABEJA-EL-BARRAMENTO-80','ORSE 13158 e SINAPI',()=>[OI('13158'),...elec(.2)],'Uma unidade e 0,20 h de cada profissional.');
add('FABEJA-EL-SAIDA-FIO','ORSE 14369 e SINAPI 91946 adaptada',()=>[OI('14369'),SI('38099'),...elec(.128)]);
add('FABEJA-EL-PLACA-CEGA','ORSE 12984 e SINAPI 91946 adaptada',()=>[O('12984'),...elec(.128)]);
add('FABEJA-EL-TESTES-FUNCIONAIS','SINAPI 88264 e 88247',()=>elec(24),'24 h para cada profissional. Verificação funcional inicial; ensaios especializados requerem escopo técnico.');
for (const [code,input] of [['ESCADA-ESQUERDA','11853'],['ESCADA-DIREITA','11853'],['SAIDA','13827']]) {
  add('FABEJA-PCI-'+code,'ORSE 12884 adaptada',()=>[O(input),publishedBalance(O('12884'),OI('13651'),1,'Instalação da placa, saldo publicado ORSE 12884 sem a placa de seta')],
    'Verificar que o código adotado representa a placa e que o pictograma e as dimensões atendem ao projeto.');
}
add('FABEJA-PCI-ALARME-ACIONADOR','ORSE 11824 e 12016',()=>[O('11824'),O('12016')],'Um acionador e uma sirene endereçáveis instalados por conjunto.');
add('FABEJA-ADM-ESTAGIO-ENG-CIVIL','Edital municipal e contrato MPAL',()=>[
  own('Caruaru','D005/2023','Bolsa mensal 30 h semanais','MES',1,1320,'','PE','https://selecoes.caruaru.pe.gov.br/faq'),
  own('Belo Jardim','ESTAGIO-AUX','Auxílio-transporte mensal','MES',1,220,'','PE','https://belojardim.pe.gov.br/prefeitura-de-belo-jardim-oferece-oportunidades-de-estagio-em-setores-administrativos/'),
  own('MPAL','CT15/2022-TA3','Seguro de vida, vida-mês','MES',1,.77,'','AL','https://transparencia.mpal.mp.br/principal/downloadHtml/16497')],
  'Seis meses-postos conforme o quantitativo vigente da R02. Jornada de 30 horas semanais. Bolsa, transporte e seguro de referência.');
add('FABEJA-HID-VALV-LAV','SINAPI 86879 adaptada',()=>skipReplace('SINAPI','86879','6153',n=>SI('38643',n)));
add('FABEJA-AC-PVC25','SINAPI 104315 adaptada',()=>skipReplace('SINAPI','104315','9867',n=>SI('9868',n)));
for(const [size,ref,bore] of [['25','11391','28'],['32','11392','35']]) {
  add('FABEJA-AC-ISO'+size,'ORSE '+ref,()=>[O(ref)],
    'Fornecimento e instalação de isolamento elastomérico pelo diâmetro interno de referência '+bore+' mm. A memória mantém o DN do PVC. Confirmar ajuste da coquilha ao diâmetro externo e à espessura térmica do projeto.',true);
}
for(const [size,cpu,mat,qty,pressure] of [['480','4878',2684.99,13,20],['1500','4861',4053.45,24,44]]) {
  add('FABEJA-AC-AR'+size,'GOINFRA CPU'+cpu, i=>{
    assert.equal(i.quantidade,qty);
    return [own('GOINFRA','CPU'+cpu+'-MAT','Caixa de ventilação G4+M5, '+size+' m³/h','UN',1,mat,'2024-12','GO',goinfra),
      own('GOINFRA','CPU'+cpu+'-MO','Montagem da caixa de ventilação','UN',1,1320.05,'2024-12','GO',goinfra,'COMPOSICAO')];
  },'Planilha de concorrência publicada pela GOINFRA, custos diretos nominais, sem BDI do documento. Comparador de '+pressure+' mmca; conferir ponto de trabalho e ligação final.',true);
}
const marmeleiro='https://www.marmeleiro.pr.gov.br/arquivos/licitacoes/130426_1776096669-4%20-%20Sess%C3%A3o%20P%C3%BAblica%20-%20Parte%2003%20e%20Of%C3%ADcio%20n%C2%BA023-2026%20-%20Setor%20de%20Licita%C3%A7%C3%B5es.pdf';
add('FABEJA-AC-DIFUSOR-T4','Marmeleiro, 070195',()=>[
  own('Marmeleiro','070195','Difusor 4 vias, com registro de vazão, tamanho 04, fornecido e instalado','UN',1,315.53,'2026','PR',marmeleiro,'COMPOSICAO')],
  'Custo direto publicado em processo licitatório para fornecimento e instalação de terminal ADLQ-AG T4. A instalação já está incluída.',true);
for(const code of ['AC-EPR-2-5','RA-EPR-2-5','PCI-ALIMENTACAO']) add('FABEJA-'+code,'ORSE 3816 e SINAPI 91927 adaptada',cable25,
  'Apenas o custo instalado do cabo é compartilhado. Quantidades e trechos continuam nas respectivas memórias.');
for(const [s,c,k] of [['4','8348','3817'],['6','4005','3818']]) add('FABEJA-AC-EPR-'+s,'ORSE '+c+' adaptada',()=>cable(c,k));
add('FABEJA-AC-EPR-10','SINAPI 91933 adaptada e ORSE 4125',()=>skipReplace('SINAPI','91933','1020',()=>OI('4125')),
  'Um metro de cabo HEPR 90 °C por metro medido, que já incorpora folga.');
add('FABEJA-HID-LASTRO-BRITA2','SINAPI 101619 adaptada',()=>skipReplace('SINAPI','101619','4720',n=>SI('4718',n)),
  'Substituição da brita 0 pela brita 2. Execução e equipamento preservados.');

add('FABEJA-AC-VENEZIANA','GOINFRA CPU5188 e ORSE 9571',()=>[
  own('GOINFRA','CPU5188','Grelha veneziana em alumínio com fixação','M2',.40*.40,954.10,'2024-12','GO',goinfra,'COMPOSICAO'),
  O('9571',.40*.40)],
  '0,40 x 0,40 = 0,16 m² de veneziana de alumínio e de tela galvanizada por terminal. Analogia de fornecimento e instalação. Verificar área livre e perdas de carga no ponto de trabalho.',true);
const pending = new Map([
  ['FABEJA-EL-CURVA-60','A EL-11 indica produto inexistente. Confirmar solução de conexão e o diâmetro comercial antes de vincular a referência de custo.'],
]);
async function read(sql,lock=false) {
  const rows=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key} ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}
async function run(sql) {
  const row=await read(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const before=data.orcamentos.find(x=>x.id===budgetId);
  assert.ok(before?.versionNumber===2 && before.obraId==='da3v6mk9nhy5' && before.status==='rascunho' && !before.lockedAt);
  if(before.memoriaCalculo[memoryKey]) return before.memoriaCalculo[memoryKey].publico;
    const prior=calculateBudget(before);
  const directReferences=before.itens.filter(i=>i.tipo==='item'&&['SINAPI','ORSE'].includes(i.fonte));
  assert.equal(directReferences.length,324);
  assert.ok(directReferences.every(i=>registry.has(i.fonte+':COMPOSICAO:'+i.codigo) && analytical.has(i.fonte+':'+i.codigo)));
  assert.equal(prior.total,7080759.96);
  const changes=new Map();
  const entries=new Map();
  const details=[];
  const remaining=[];
  for(const item of before.itens.filter(i=>i.tipo==='item' && i.fonte==='EXTERNO')) {
    const p=plan.get(item.codigo);
    if(!p || pending.has(item.codigo)) {
      remaining.push({id:item.id,code:item.codigo,description:item.descricao,reason:pending.get(item.codigo)||'Fonte ou detalhamento analítico ainda a comprovar.',price:item.precoUnit,quantity:item.quantidade});
      continue;
    }
    let parts;
    try { parts=p.getParts(item,before).map((c,j)=>({...c,id:'cpu-'+item.codigo.toLowerCase()+'-'+(j+1)})); }
    catch(e) { remaining.push({id:item.id,code:item.codigo,description:item.descricao,reason:e.message,price:item.precoUnit,quantity:item.quantidade}); continue; }
    const cost=money(custoComponentes(parts));
    if(!p.commercial && Math.abs(cost-item.precoUnit)>.051) {
      remaining.push({id:item.id,code:item.codigo,description:item.descricao,reason:`Custo recalculado de R$ ${cost} diverge do vigente de R$ ${item.precoUnit}. Conferir os insumos e coeficientes.`,price:item.precoUnit,quantity:item.quantidade});
      continue;
    }
    if(!entries.has(item.codigo)) {
      entries.set(item.codigo,{id:'cpu-'+item.codigo.toLowerCase(),codigo:item.codigo,descricao:item.descricao,unidade:item.unidade,
        origemFonte:'PRÓPRIA',origemCodigo:p.label,origemDataBase:'2026-07',origemUf:'PE',itens:parts});
    } else assert.deepEqual(entries.get(item.codigo).itens,parts);
    const note=p.note || 'Coeficientes e escopo conforme a memória de projeto e a composição analítica de referência.';
    const oldNote=String(item.composicao||'').trim();
    const revised={...item,fonte:'PRÓPRIA',precoUnit:cost,precoRef:cost,baseData:'2026-07',baseUf:'PE',
      composicao:JSON.stringify(parts), detailUrl:parts[0].detailUrl};
    const memoryNote=[item.memorialMedicao?.note, p.commercial ? '' : oldNote, note].filter(Boolean);
    const uniqueNote=[...new Set(memoryNote)].join(' ');
    if(!item.memorialMedicao) revised.memorialMedicao={version:1,model:'direct',unit:item.unidade,active:true,origin:'manual',
      signature:itemMemorySignature(revised),source:'Quantitativo vigente da R02. '+(p.commercial?'Ver memória de climatização por ambiente.':'Ver referência e critério de medição.'),note:uniqueNote,
      rows:[{id:item.id+'-vigente',local:item.descricao, operation:'add',values:{quantity:item.quantidade}}]};
    if(item.memorialMedicao) revised.memorialMedicao={...item.memorialMedicao, note:uniqueNote,signature:itemMemorySignature(revised)};
    changes.set(item.id,revised);
    details.push({id:item.id,code:item.codigo,description:item.descricao,quantity:item.quantidade,unit:item.unidade,
      before:item.precoUnit,cost,source:p.label,note:uniqueNote,commercial:p.commercial});
  }
  const coverage=before.composicoesProprias.map(c=>({code:c.codigo,description:c.descricao,source:c.origemCodigo, status:c.codigo==='FABEJA-COB-ZIP-DUPLA'?'Referência municipal contém cotação no insumo superior. Fonte pública independente equivalente ainda não comprovada.':'CPU já registrada',
    sources:[...new Set(c.itens.map(x=>x.fonte))]}));
  const revised={...before,updatedAt:new Date().toISOString(),itens:before.itens.map(i=>changes.get(i.id)||i),
    composicoesProprias:[...before.composicoesProprias,...entries.values()]};
  const calc=calculateBudget(revised);
  assert.equal(calc.qtdItens,prior.qtdItens);
  assert.deepEqual(calc.items.filter(i=>!changes.has(i.id)),prior.items.filter(i=>!changes.has(i.id)));
  for(const d of details) {
    const a=prior.items.find(i=>i.id===d.id), b=calc.items.find(i=>i.id===d.id);
    assert.equal(a.bdiEfetivo,b.bdiEfetivo);
    assert.equal(a.quantidade,b.quantidade);
    assert.equal(b.custoUnitario,d.cost);
    d.deltaCents=b.totalCentavos-a.totalCentavos;
  }
  assert.equal(calc.totalCentavos-prior.totalCentavos,details.reduce((s,i)=>s+i.deltaCents,0));
  assert.equal(details.length+remaining.length,71);
  const result={date:'2026-11-25',before:prior.total,total:calc.total,itemCount:calc.qtdItens,officialReferences:directReferences.length,converted:details.length,created:entries.size,details,remaining,coverage};
  revised.memoriaCalculo={...before.memoriaCalculo,[memoryKey]:{publico:result,originais:before.itens.filter(i=>changes.has(i.id))}};
  if(mode==='--apply') {
    assert.ok(changes.size>=50);
    await writeFile(join(folder,'antes-composicoes-'+randomUUID()+'.json'),JSON.stringify(before),{flag:'wx'});
    const next={...data,orcamentos:data.orcamentos.map(b=>b.id===budgetId?revised:b)};
    const saved=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(saved.length,1);
    assert.deepEqual(decodeAppData((await read(sql)).value),next);
  }
  return result;
}
try {
  const result=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--apply') assert.deepEqual(decodeAppData((await read(db)).value).orcamentos.find(i=>i.id===budgetId).memoriaCalculo[memoryKey].publico,result);
  await writeFile(join(folder,'auditoria-'+mode.slice(2)+'-composicoes.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify({...result,details:undefined,coverage:undefined},null,2));
} finally { await db.end(); }
