import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateBdi, classifyBdi } from '../../src/domains/orcamentos/bdi.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';



const memoryKey='auditoriaEquipeEFontes20261124';
const stage='us7lhhr8lewo';
const internId='fabeja-r01-admin-estagiario-engenharia';
const remainingCodes=['93565','94295','100321','93563','93566'];
const excludedCode='100534';
const referenceNotes={
  ie:'https://carreiras.iel.org.br/PE/vaga/estagio/31764/estagio-superior-em-engenharia-civil',
  transit:'https://www.trt6.jus.br/portal/selecao-de-estagiariosas-trt6',
  insurance:'https://transparencia.mpal.mp.br/principal/downloadHtml/16497',
  law:'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2008/lei/l11788.htm',
};
const orseElectric=['cabo-4','cabo-6','cabo-16','cabo-35','cabo-70','curva-50','curva-60','luva-50','caixa-moldada-100','idr-25','poste-7','haste','tomada-piso','cruzeta-200','curva-vertical-200','luminaria-terreo','luminaria-pav1'];
const sinapiElectric=['eletroduto-preto-50','eletroduto-reforcado-25','caixa-pvc-4x2','qd-27-36','qd-48','qd-150','caixa-medidor','caixa-concreto','tomada-10','tomada-20','tomada-dupla','sensor-presenca','testes-funcionais'];
const orseFire=['seta-direita','seta-esquerda','escada-esquerda','escada-direita','saida','extintor','alarme-acionador','trechos-eletroduto','trechos-cabo'];
const dateTargets=new Map([
  ...orseElectric.map(s=>['fabeja-r01-el-'+s,['2026-06','']]),
  ...sinapiElectric.map(s=>['fabeja-r01-el-'+s,['2026-07','PE']]),
  ...orseFire.map(s=>['fabeja-r01-pci-'+s,['2026-06','']]),
  ['550oy988og6g',['2026-06','']], ['esr4g971og6g',['2026-09','PE']],
  ['fabeja-r01-corrimao-perfil-superior',['2026-07','PE']],
  ['fabeja-r01-concreto-reservatorios-inferiores',['2026-07','PE']],
]);
const mixedTargets=new Map([
  ['ref-fabeja-FABEJA-CP','SINAPI PE 07/2026 e ORSE 06/2026'],
  ['fabeja-r01-caixas-inspecao-conferidas','SINAPI PE 07/2026 e ORSE 06/2026'],
  ['fabeja-r01-el-cabo-2-5','SINAPI PE 07/2026 e ORSE 06/2026'],
  ['fabeja-r01-el-barramento-80','SINAPI PE 07/2026 e ORSE 06/2026'],
  ['fabeja-r01-el-saida-fio','SINAPI PE 07/2026 e ORSE 06/2026'],
  ['fabeja-r01-el-placa-cega','SINAPI PE 07/2026 e ORSE 06/2026'],
  ['fabeja-r01-el-cabo-1-5','SINAPI PE 07/2026 e consulta de varejo de 23/11/2026'],
  ['fabeja-r01-el-caixa-moldada-180','ORSE 06/2026 e consulta de varejo de 23/11/2026'],
  ['fabeja-r01-el-dps','ORSE 06/2026 e consulta de varejo de 23/11/2026'],
  ['fabeja-r01-el-aterramento-estrutural','SINAPI PE 07/2026, ORSE 06/2026 e consulta de varejo usada na memória de orçamento de 23/11/2026'],
  ['fabeja-r01-pci-luminaria','ORSE 06/2026 e consulta de varejo de 23/11/2026'],
  ['fabeja-r01-bombas-recalque-inferior','SINAPI PE 07/2026 e consultas de varejo de 23/11/2026'],
]);
const [mode, filePath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(filePath);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function readRow(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id = ${company} and key = ${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}




function revisedItem(item) {
  if(item.etapaId===stage){
    assert.equal(item.quantidade,24);
    if(item.codigo===excludedCode){
      const {memorialMedicao:_removed,...old}=item;
      return {...old,tipo:'titulo',quantidade:0,descricao:'Técnico de edificações — posto excluído da administração local',
        composicao:'Exclusão solicitada pelo responsável pelo orçamento. A referência anterior SINAPI 100534 foi preservada na memória da auditoria. O estágio em engenharia civil é atividade de apoio supervisionada.'};
    }
    assert.ok(remainingCodes.includes(item.codigo));
    return {...item,composicao:[item.composicao,'Dedicação integral do posto por 24 meses confirmada pelo responsável pelo orçamento.'].filter(Boolean).join(' ')};
  }
  assert.equal(item.fonte,'EXTERNO');
  assert.equal(item.baseData??'','');
  assert.ok(item.composicao && item.quantidade>0);
  const date=dateTargets.get(item.id);
  if(date)return {...item,baseData:date[0],baseUf:date[1]};
  const mixed=mixedTargets.get(item.id);
  assert.ok(mixed);
  return {...item,composicao:item.composicao+' Fontes e competências de custo desta composição: '+mixed+'.'};
}

function makeIntern() {
  const source='IEL Pernambuco, vaga 31764, Engenharia Civil em Caruaru, R$ 1.300,00, jornada de 6 h/dia; TRT6 Edital 01/2026, auxílio-transporte de R$ 10,00 por dia; MPAL termo aditivo ao Contrato 15/2022, seguro coletivo R$ 0,77 por vida-mês.';
  const note='Custo provisório de R$ 1.520,77 por mês: bolsa R$ 1.300,00, transporte de R$ 220,00 (22 dias × R$ 10,00) e seguro de R$ 0,77 por analogia à apólice coletiva. Validar o transporte local, os dias elegíveis e a apólice para a escala da obra. Estágio não obrigatório de 30 h/semana, até 6 h/dia, em apoio educacional supervisionado, com termo de compromisso e recesso remunerado. A bolsa do recesso está dentro das 24 competências; o auxílio-transporte de 22 dias é provisão conservadora. Lei 11.788/2008, arts. 9 a 13.';
  const item={id:internId,etapaId:stage,tipo:'item',fonte:'EXTERNO',codigo:'FABEJA-ADM-ESTAGIO-ENG-CIVIL',
    descricao:'Estágio supervisionado em engenharia civil — apoio à obra, 30 h semanais',unidade:'MES',
    quantidade:0,precoUnit:1300+22*10+0.77,precoRef:0,bdi:'',baseData:'',baseUf:'PE',codigoNaoEncontrado:false,
    detailUrl:referenceNotes.ie,composicao:[source,note,...Object.values(referenceNotes)].join(' ')};
  const memory={version:1,model:'direct',unit:'MES',signature:itemMemorySignature(item),active:true,source,note,origin:'manual',
    rows:[{id:'um-posto-estagio-24-meses',local:'Apoio de engenharia · um posto por 24 meses',operation:'add',values:{quantity:24}}]};
  const result=calculateItemMemory(memory,item.unidade);
  assert.ok(result.valid&&result.total===24);
  return {...item,quantidade:result.total,memorialMedicao:memory};
}

function auditBudget(budget, calc) {
  const positive = calc.items.filter(item => item.quantidade > 0);
  const zeros = calc.items.filter(item => item.quantidade === 0);
  const stages = new Map(budget.etapas.map(stage => [stage.id, stage]));
  const root = id => stages.get(id).parentId ? root(stages.get(id).parentId) : stages.get(id).nome;
  const totals = positive.reduce((sum, item) => {
    const direct = Math.round(item.quantidade * item.custoUnitario * 100);
    sum.direct += direct;
    sum.bdi += Math.round(direct * item.bdiEfetivo / 100);
    return sum;
  }, { direct: 0, bdi: 0 });
  const rootTotal = calc.etapas.filter(stage => !stage.parentId).reduce((sum, stage) => sum + stage.totalCentavos, 0);
  const audit = {
    status: budget.status, total: calc.total, direct: calc.custoDireto, bdiValor: calc.valorBDI, bdi: budget.bdi,
    calcBdi: calculateBdi(budget.bdiParams).bdi, faixa: classifyBdi(budget.bdi, budget.bdiTipo).st,
    quantityPositive: positive.length, zeros: zeros.length, unpriced: positive.filter(item => item.custoUnitario <= 0).length,
    reconcilia: totals.direct === calc.custoDiretoCentavos && totals.bdi === calc.valorBDICentavos && rootTotal === calc.totalCentavos,
    zeroGroups: Object.fromEntries(Object.entries(Object.groupBy(zeros, item => root(item.etapaId))).map(([name, items]) => [name, items.length])),
    zeroIds: zeros.map(item => item.id),
  };
  assert.ok(audit.reconcilia && audit.unpriced === 0 && audit.faixa === 'dentro');
  return audit;
}




async function run(sql){
  const row=await readRow(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const matches=data.orcamentos.filter(b=>b.id===budgetId);
  assert.equal(matches.length,1);
  const [before]=matches;
  assert.equal(before.obraId,'da3v6mk9nhy5');
  assert.equal(before.status,'rascunho');
  assert.equal(before.bdi,24.89);
  assert.ok(!budgetIsImmutable(before));
  assert.ok(before.memoriaCalculo?.auditoriaPrazo24Meses20261124);
  assert.equal(before.etapas.find(s=>s.id===stage)?.nome,'ADMINISTRAÇÃO LOCAL');
  const saved=before.memoriaCalculo?.[memoryKey];
  if(mode==='--verify')assert.ok(saved);
  const byId=new Map(before.itens.map(i=>[i.id,i]));
  const staff=before.itens.filter(i=>i.etapaId===stage&&[...remainingCodes,excludedCode].includes(i.codigo));
  assert.deepEqual(staff.map(i=>i.codigo).sort(),[...remainingCodes,excludedCode].sort());
  const originals=saved?.originals??[...staff,...[...dateTargets.keys(),...mixedTargets.keys()].map(id=>byId.get(id))];
  assert.equal(originals.length,61);
  const changes=new Map(originals.map(i=>[i.id,revisedItem(i)]));
  const intern=makeIntern();
  if(saved){for(const i of [...changes.values(),intern])assert.deepEqual(byId.get(i.id),i);}
  else assert.ok(!byId.has(internId));
  const after=saved?before:{...before,updatedAt:new Date().toISOString(),
    itens:[...before.itens.map(i=>changes.get(i.id)??i),intern],
    memoriaCalculo:{...before.memoriaCalculo,[memoryKey]:{data:'2026-11-24',originals,
      estagio:{bolsa:1300,transporte:220,seguro:0.77,jornadaSemanal:30,referencias:referenceNotes},
      impact:'Alteração na previsão do orçamento em rascunho. Sem lançamento no DRE realizado.'}}};
  assertBudgetHierarchy(after);
  const calc=calculateBudget(after),old=calculateBudget(before);
  const audit=auditBudget(after,calc);
  const admin=calc.etapas.find(s=>s.id===stage);
  const oldAdmin=old.etapas.find(s=>s.id===stage);
  const del=calc.totalCentavos-old.totalCentavos;
  assert.equal(del,admin.totalCentavos-oldAdmin.totalCentavos);
  assert.equal(audit.zeros,old.items.filter(i=>i.quantidade===0).length);
  if(mode==='--apply'&&!saved){
    await writeFile(filePath,JSON.stringify({company,key,before,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?after:i)};
    const updated=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value),payload);
  }
  return {audit,admin:admin.total,adminDirect:admin.custoDireto,adminShare:100*admin.custoDiretoCentavos/calc.custoDiretoCentavos,
    intern:calc.items.find(i=>i.id===internId).total,delta:del/100,dated:dateTargets.size,mixed:mixedTargets.size};
}

try{
  const {audit,...impact}=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--verify'&&filePath)await writeFile(filePath,JSON.stringify(audit));
  const {zeroIds,...status}=audit;
  console.log(JSON.stringify({mode,...impact,...status},null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}
