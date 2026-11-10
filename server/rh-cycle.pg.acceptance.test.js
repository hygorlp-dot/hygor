// @vitest-environment node
// Adaptador de transporte SQL em vez de PostgREST. Nenhuma regra de RH,
// persistência transacional, conciliação ou DRE é substituída por resultado fixo.
import { afterAll, beforeAll, expect, test as vitestTest, vi } from 'vitest';
import postgres from 'postgres';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { randomUUID, createHash } from 'node:crypto';
import { camadaSupabase, PAPEIS_SUPABASE } from './ponto-eletronico/banco-pglite.test-helper.js';
import { hashAppPin } from './app-auth-security.js';
import { decodeAppData, compactProfiles } from './data-codec.js';
import { readFreshAttendance, readReviewEvents } from './attendance-review-source.js';
import { inspectDay, sourceSignature, recordSignature, EVENT_TYPES } from '../src/domains/ponto-eletronico/conferencia.js';
import { buildPayrollTitles } from '../src/domains/ponto/payroll-closing.js';
import { calculateAttendanceDayCost } from '../src/domains/ponto/payroll.js';
import { advanceDeductionForPeriod } from '../src/domains/rh/advance-commands.js';
import { allocateAdvancesByWork } from '../src/domains/ponto/advance-allocation.js';
import { calculatePayrollSettlement } from '../src/domains/ponto/union-dues.js';
import { buildRequestedDreProjectionRows } from './dre-projection.js';
import { buildLegacyFinancialFacts, summarizeLegacyFinancialFacts, summarizeCanonicalFinancialRows, compareFinancialScopes } from './financial-shadow.js';
import { createMonthlyClosingSnapshot } from '../src/domains/financeiro/workflows.js';
import { verificarCadeiaFiscal } from '../src/domains/ponto-eletronico/registro-fiscal.js';

const transport=vi.hoisted(()=>({sql:null,db:null}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>transport.db}));
vi.mock('./pg-conexao.js',()=>({comSql:fn=>fn(transport.sql)}));
const COMPANY=process.env.COMPANY_ID,KEY='arced_ponto_v1';
const readback=process.env.RH_ACCEPTANCE_PHASE==='readback';
const test=process.env.RH_ACCEPTANCE_PG_URL&&!readback?vitestTest:vitestTest.skip;
const persistedTest=process.env.RH_ACCEPTANCE_PG_URL&&readback?vitestTest:vitestTest.skip;
const NOW='2026-11-10T13:00:00.000Z';
const PIN='843917'; // Exclusivamente fixture local; não corresponde a nenhum usuário real.
const actors={rh:{id:'qa-rh',nome:'RH SINTETICO',role:'rh'},financeiro:{id:'qa-finance',nome:'FINANCEIRO SINTETICO',role:'financeiro'},
  admin:{id:'qa-admin',nome:'ADMIN SINTETICO',role:'admin'},engenheiro:{id:'qa-engineer',nome:'ENGENHARIA SINTETICA',role:'engenheiro',obraId:'qa-obra-a'}};
let server,base,handler;
const devices=new Map(),originals=[],reviewCommands=new Map();
const days=['2026-08-06','2026-08-07','2026-08-10','2026-08-11','2026-08-12','2026-08-13','2026-08-14','2026-08-17','2026-08-18','2026-08-19','2026-08-20'];
const period={closingId:'qa-fechamento-agosto',periodKey:'2026-08-Q1',periodoInicio:days[0],periodoFim:days.at(-1),vencimento:'2026-08-21'};
const evidence={syntheticOnly:true,productionAccess:false,checks:[]};
const note=(name,detail={})=>evidence.checks.push({name,...detail});
const connect=(max=4)=>postgres(process.env.RH_ACCEPTANCE_PG_URL,{ssl:false,max,onnotice:()=>{}});
async function state(){
 const rows=await transport.sql`select key,value,updated_at from company_app_data where company_id=${COMPANY}`;
 const core=decodeAppData(rows.find(r=>r.key===KEY)?.value||{});
 const point=await readFreshAttendance(transport.sql,COMPANY,core);
 return {...core,...point};
}
async function api(action,fields={},role='rh'){
 if(action.startsWith('attendance-')&&fields.command)fields=fields.command;
 const response=await fetch(base+'/api/data',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,userId:actors[role].id,pin:PIN,...fields})});
 const data=await response.json();return {status:response.status,data};
}
const cmd=(type,payload,extras={})=>({type,idempotencyKey:'qa-local-'+randomUUID(),payload,now:NOW,...extras});
async function operational(command,role='rh'){
 return api('operational-command',{command},role);
}
async function expectSaved(result){expect(result.status,JSON.stringify(result.data)).toBe(200);}
async function punch(date,obraId,clock,type){
 const device=devices.get(obraId);device.sequence++;
 const ev={formatVersion:2,eventId:randomUUID(),deviceId:device.id,localSequence:device.sequence,
  localPreviousHash:device.hash,localHash:createHash('sha256').update(`${device.id}:${device.sequence}`).digest('hex'),
  tipoRegistro:'ponto',employeeId:'qa-employee',cpf:'12345678909',marcadoEm:`${date}T${clock}:00.000-03:00`,
  horaConfiavel:true,metodo:'facial',versaoJornada:1,tipoEvento:type};
 const [result]=await transport.sql`select * from ponto_arp_registrar(${COMPANY},${device.id}::uuid,${transport.sql.json([ev])}::jsonb,${transport.sql.json({serverTime:NOW,source:'fixture-local',status:'nao_verificada'})}::jsonb)`;
 expect(result.status).toBe('registrado');device.hash=ev.localHash;originals.push(ev);
 return ev;
}
async function review(date,obraId,overrides={}){
 const data=await state(),events=await readReviewEvents(transport.sql,COMPANY,{date,employeeId:'qa-employee'});
 const day=inspectDay(events,data.employees[0],date);
 const command={action:'attendance-review-punches',operationId:randomUUID(),employeeId:'qa-employee',date,
  selectedObraId:obraId,status:'P',clocks:day.clocks,sourceSignature:sourceSignature(events),scheduleSignature:JSON.stringify(day.schedule),
  expectedRecord:recordSignature(data.attendance['qa-employee']?.[date]),reason:'Conferencia de teste sintetico em banco isolado',...overrides};
 const result=await api(command.action,{command});reviewCommands.set(date,command);return result;
}
function payrollRow(data){
 const employee=data.employees[0],allocations=new Map();let gross=0;
 for(const date of days){
  const record=data.attendance[employee.id]?.[date],cost=calculateAttendanceDayCost({employee,record,config:data.config});
  gross+=cost.laborCost;
  if(cost.laborCost){const row=allocations.get(record.obraId)||{obraId:record.obraId,obraName:data.obras.find(o=>o.id===record.obraId).name,bruto:0,diasTrabalhados:0};
   row.bruto+=cost.laborCost;row.diasTrabalhados++;allocations.set(record.obraId,row);}
 }
 const advances=(data.advances||[]).filter(a=>a.empId===employee.id).reduce((n,a)=>n+advanceDeductionForPeriod(a,period.periodoInicio,period.periodoFim),0);
 const settlement=calculatePayrollSettlement({gross,advances});
 return {...employee,gross,vt:0,vr:0,advances,unionDue:0,net:settlement.netPayable,obrasPorDia:allocateAdvancesByWork([...allocations.values()],advances)};
}

beforeAll(async()=>{
 const pgUrl=new URL(process.env.RH_ACCEPTANCE_PG_URL||'http://invalid');
 if(pgUrl.hostname!=='127.0.0.1'||!pgUrl.pathname.startsWith('/rh_aceite_')||!COMPANY?.startsWith('rh-aceite-'))throw new Error('BANCO_DE_TESTE_ISOLADO_OBRIGATORIO');
 const localFetch=globalThis.fetch;
 vi.stubGlobal('fetch',(resource,options)=>{
  const url=new URL(typeof resource==='string'||resource instanceof URL?resource:resource.url);
  if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw new Error('REDE_EXTERNA_BLOQUEADA_NO_ACEITE_RH');
  return localFetch(resource,options);
 });
 transport.sql=connect(1);
 transport.db=camadaSupabase({query:async(text,values)=>{
  // O adaptador PGlite serializa objetos antes do bind. postgres.js já os
  // serializa: marque explicitamente jsonb para não gravar uma string JSON.
  const bound=(values||[]).map((value,index)=>typeof value==='string'&&new RegExp(`\\$${index+1}\\b\\s*::jsonb`).test(text)
    ?transport.sql.json(JSON.parse(value)):value);
  return {rows:Array.from(await transport.sql.unsafe(text,bound))};
 }});
 if(!readback){
 await transport.sql.unsafe(PAPEIS_SUPABASE);
 await transport.sql.unsafe(`create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz default clock_timestamp(),updated_by text,primary key(company_id,key));`);
 for(const name of ['20260725_financial_engine.sql','20260725_append_only_audit.sql','001_sync_legacy_financial.up.sql',
  '002_financial_transactional_projection.up.sql','003_accounting_period_enforcement.up.sql','004_financial_events_projection_conflict.up.sql',
  '008_skip_dre_snapshot_sync_on_write.up.sql','021_financial_reversal_status_integrity.up.sql',
  '20261023144434_api_reconciliation_integrity.up.sql','20261023154632_dre_cash_allocations.up.sql','022_closed_period_legacy_source_guard.up.sql',
  '016_create_ponto_eletronico.up.sql','017_ponto_arp_estabelecimento_nsr.up.sql','018_ponto_apropriacoes.up.sql','023_ponto_historico_fiscal.up.sql',
  '20260726_auth_rate_limit.sql','20260727_auth_rate_limit_success.sql']){
  try{await transport.sql.unsafe(fs.readFileSync(path.resolve('migrations',name),'utf8'));}
  catch(error){throw new Error(`Migration ${name}: ${error.message}`);}
 }
 await transport.sql.end({timeout:3});transport.sql=connect();
 const seed={usuarios:Object.values(actors).map(a=>({...a,active:true,pin:hashAppPin(PIN)})),employees:[],
  obras:[{id:'qa-obra-a',name:'OBRA A - SINTETICA',status:'active',contractType:'fixed_labor'},
   {id:'qa-obra-b',name:'OBRA B - SINTETICA',status:'active',contractType:'fixed_labor'}],
  attendance:{},attendanceLocks:{},unlockRequests:[],advances:[],payments:[],titulosFolha:[],pagamentosFolha:[],changeLog:[],
  transacoes:[],fechamentosFinanceiros:[],reconciliationLinks:[],config:{companyName:'EMPRESA SINTETICA DE TESTE',paymentHolidays:[]}};
 await transport.sql`insert into company_app_data(company_id,key,value) values(${COMPANY},${KEY},${transport.sql.json(seed)})`;
 await transport.sql`insert into company_app_data(company_id,key,value) values(${COMPANY},'arced_auth_profiles_v1',${transport.sql.json(compactProfiles(seed))})`;
 }
 ({default:handler}=await import('../api/data.js'));
 server=http.createServer(async(req,res)=>{
  try{
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   req.body=JSON.parse(Buffer.concat(chunks).toString()||'{}');req.query={};
   res.status=code=>{res.statusCode=code;return res;};res.json=obj=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(obj));return res;};
   await handler(req,res);
  }catch(error){res.statusCode=500;res.end(JSON.stringify({error:error.message}));}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base=`http://127.0.0.1:${server.address().port}`;
},90000);
afterAll(async()=>{
 await new Promise(resolve=>server?server.close(resolve):resolve());
 await transport.sql?.end({timeout:3});
 vi.unstubAllGlobals();
 fs.mkdirSync('artifacts/rh-acceptance',{recursive:true});
 fs.writeFileSync(`artifacts/rh-acceptance/evidence${readback?'-readback':''}.json`,JSON.stringify(evidence,null,2));
});

test('API real grava cadastro e auditoria no PostgreSQL; persiste após reconectar',async()=>{
 expect((await api('load',{pin:'000000'})).status).toBe(401);
 const employee={id:'qa-employee',name:'FUNCIONARIO SINTETICO',cpf:'12345678909',role:'Servente',obra:'qa-obra-a',dailyRate:120,
  remunerationMode:'daily',startDate:'2026-08-06',active:true,workdayHours:8,workStart:'07:00',vtDaily:0,vrDaily:0,
  pixType:'EMAIL',pixKey:'funcionario@example.test',pixHolder:'FUNCIONARIO SINTETICO',
  workScheduleDraft:{code:'44h-seg-sex',effectiveFrom:'2026-08-06'}};
 await expectSaved(await operational(cmd('FUNCIONARIO_SALVO',{employee},{expectedVersion:0})));
 let saved=await state();expect(saved.employees[0]).toMatchObject({id:'qa-employee',cpf:'12345678909',dailyRate:120,version:1});
 await transport.sql.end({timeout:3});transport.sql=connect();
 saved=await state();expect(saved.employees[0].pixKey).toBe('funcionario@example.test');
 expect((await transport.sql`select count(*)::int n from audit_events where company_id=${COMPANY}`)[0].n).toBeGreaterThan(0);
 note('cadastro-http-postgres-reconexao');
});

test('ARP real → conferência RH → ponto por obra; ocorrência de falta e bloqueio à engenharia',async()=>{
 const [{id:estab}]=await transport.sql`insert into ponto_estabelecimentos(company_id,nome,criado_por) values(${COMPANY},'ESTABELECIMENTO SINTETICO','qa-admin') returning id`;
 for(const obraId of ['qa-obra-a','qa-obra-b']){
  const id=randomUUID();devices.set(obraId,{id,sequence:0,hash:'0'.repeat(64)});
  await transport.sql`insert into ponto_estabelecimento_obras(company_id,obra_id,estabelecimento_id,vinculado_por) values(${COMPANY},${obraId},${estab},'qa-admin')`;
  await transport.sql`insert into ponto_dispositivos(company_id,id,obra_id,nome,token_hash,criado_por) values(${COMPANY},${id}::uuid,${obraId},'COLETOR SINTETICO',${createHash('sha256').update(id).digest('hex')},'qa-admin')`;
 }
 for(const [index,date] of days.entries()){
  const obraId=index<7?'qa-obra-a':'qa-obra-b';
  if(date==='2026-08-12'){
   const command={action:'attendance-upsert',operationId:randomUUID(),employeeId:'qa-employee',date,selectedObraId:obraId,record:{status:'F',obraId,note:'Falta confirmada pelo RH - ocorrencia sintetica'}};
   await expectSaved(await api(command.action,{command}));continue;
  }
  const friday=new Date(date+'T12:00:00Z').getUTCDay()===5;
  for(const [i,clock] of ['07:00','12:00','13:00',friday?'16:00':'17:00'].entries())await punch(date,obraId,clock,EVENT_TYPES[i]);
  await expectSaved(await review(date,obraId));
 }
 const saved=await state();expect(saved.attendance['qa-employee']['2026-08-12'].status).toBe('F');
 expect(saved.attendance['qa-employee']['2026-08-07'].workedMinutes).toBe(480);
 expect(saved.attendance['qa-employee']['2026-08-06'].workedMinutes).toBe(540);
 for(const date of days.filter(d=>d!=='2026-08-12')){
  const ids=originals.filter(e=>e.marcadoEm.startsWith(date)).map(e=>e.eventId).sort();
  expect([...saved.attendance['qa-employee'][date].pontoReview.eventIds].sort()).toEqual(ids);
 }
 const forbidden=await api('attendance-upsert',{command:{action:'attendance-upsert',operationId:randomUUID(),employeeId:'qa-employee',date:days[0],selectedObraId:'qa-obra-a',record:{status:'F',obraId:'qa-obra-a'}}},'engenheiro');
 expect(forbidden.status).toBe(409);
 expect((await transport.sql`select count(*)::int n from ponto_eventos where company_id=${COMPANY}`)[0].n).toBe(40);
 note('arp-rh-multiobra-ocorrencia-eventIds-bloqueio-engenharia',{originals:40,days:11,absence:1});
});

test('batida tardia recusa conferência antiga; RH refaz com motivo e preserva originais',async()=>{
 const date=days[0],old=reviewCommands.get(date),before=await transport.sql`select event_id,local_hash from ponto_eventos where company_id=${COMPANY} order by event_id`;
 await punch(date,'qa-obra-a','17:01','saida');
 const stale=await api(old.action,{command:{...old,operationId:randomUUID()}});
 expect(stale.status).toBe(409);expect(stale.data.error).toMatch(/batidas mudaram/);
 await expectSaved(await review(date,'qa-obra-a',{clocks:old.clocks,reason:'Saida duplicada tardia: mantidos os horarios conferidos e originais'}));
 const saved=await state();expect(saved.attendance['qa-employee'][date].pontoReview.eventIds).toHaveLength(5);
 expect(saved.attendance['qa-employee'][date].pontoReview.revision).toBe(2);
 expect(await transport.sql`select event_id,local_hash from ponto_eventos where company_id=${COMPANY} and event_id=any(${before.map(e=>e.event_id)}::uuid[]) order by event_id`).toEqual(before);
 note('tardio-antes-fechamento-invalida-revisao-preserva-hashes');
});

test('adiantamento → quinzena aprovada pelo RH → obrigação rateada idempotente',async()=>{
 await expectSaved(await operational(cmd('ADIANTAMENTO_FOLHA_CRIADO',{advance:{id:'qa-advance',empId:'qa-employee',amount:100,date:'2026-08-06',firstDueDate:'2026-08-20',installmentCount:1}})));
 const data=await state(),row=payrollRow(data);expect(row.gross).toBe(1200);expect(row.advances).toBe(100);expect(row.net).toBe(1100);
 const titles=buildPayrollTitles({...period,rows:[row],payerForWork:()=> 'construtora'});
 const command=cmd('QUINZENA_FOLHA_FECHADA',{...period,titles});
 expect((await operational(command,'engenheiro')).status).toBe(403);
 await expectSaved(await operational(command));await expectSaved(await operational(command));
 const saved=await state();expect(saved.titulosFolha).toHaveLength(1);
 expect(saved.titulosFolha[0]).toMatchObject({liquido:1100,adiantamentos:100,fechadoFolhaPorId:'qa-rh',status:'em_aberto'});
 expect(saved.titulosFolha[0].rateiosPorObra.map(x=>[x.obraId,x.valor])).toEqual([['qa-obra-a',660],['qa-obra-b',440]]);
 note('adiantamento-fechamento-autorizado-rateio-idempotente',{gross:1200,advance:100,net:1100,allocations:[660,440]});
});

test('D01: cancelar desconto de adiantamento já congelado é recusado sem alterar a quinzena',async()=>{
 const before=await state();
 const result=await operational(cmd('ADIANTAMENTO_FOLHA_CANCELADO',{advanceId:'qa-advance',reason:'Tentativa de cancelamento apos fechamento'},{expectedVersion:1}));
 expect(result.status,JSON.stringify(result.data)).toBe(409);
 expect(result.data.error).toMatch(/fechad|reabr/i);
 const after=await state();expect(after.advances).toEqual(before.advances);expect(after.titulosFolha).toEqual(before.titulosFolha);
 note('D01-adiantamento-fechado-imutavel');
});

test('D01: novo desconto em quinzena fechada é recusado atomicamente',async()=>{
 const before=await state();
 const result=await operational(cmd('ADIANTAMENTO_FOLHA_CRIADO',{advance:{id:'qa-forbidden-advance',empId:'qa-employee',amount:50,date:'2026-08-10',firstDueDate:'2026-08-20',installmentCount:1}}));
 expect(result.status).toBe(409);expect((await state()).advances).toEqual(before.advances);
 note('D01-criacao-retroativa-bloqueada');
});

test('Financeiro importa banco sintético, liquida e concilia título sem duplicar custo por obra',async()=>{
 const transaction={id:'qa-bank-payment',chave:'qa-bank-fitid-1',data:'2026-08-21',valor:-1100,descricao:'PAGAMENTO SINTETICO - ACEITE LOCAL',status:'pendente',chavePix:'funcionario@example.test'};
 await expectSaved(await operational(cmd('TRANSACOES_BANCARIAS_IMPORTADAS',{statement:{id:'qa-statement',arquivo:'EXTRATO-SINTETICO-NAO-BANCARIO.ofx'},transactions:[transaction]}),'financeiro'));
 const before=await state(),title=before.titulosFolha[0];
 const command={type:'CONFIRM_PAYMENT',idempotencyKey:'qa-reconcile-'+randomUUID(),payload:{transactionId:transaction.id,targetType:'tituloFolha',targetId:title.id}};
 expect((await api('reconciliation-command',{command},'engenheiro')).status).toBe(403);
 const [{n:beforeAudit}]=await transport.sql`select count(*)::int n from audit_events where company_id=${COMPANY}`;
 await transport.sql.unsafe(`create function qa_reject_payment() returns trigger language plpgsql as $$ begin
  if new.key='arced_ponto_v1' and coalesce(new.value#>>'{titulosFolha,0,status}','')='pago' then raise exception 'QA_FINANCEIRO_ROLLBACK_FORCADO'; end if; return new; end $$;
  create trigger qa_reject_payment before update on company_app_data for each row execute function qa_reject_payment();`);
 try{
  const failed=await api('reconciliation-command',{command},'financeiro');expect(failed.status).toBeGreaterThanOrEqual(400);
  const unchanged=await state();expect(unchanged.titulosFolha).toEqual(before.titulosFolha);expect(unchanged.transacoes).toEqual(before.transacoes);
  expect((await transport.sql`select count(*)::int n from settlements where company_id=${COMPANY}`)[0].n).toBe(0);
  expect((await transport.sql`select count(*)::int n from audit_events where company_id=${COMPANY}`)[0].n).toBe(beforeAudit);
 }finally{await transport.sql.unsafe('drop trigger qa_reject_payment on company_app_data; drop function qa_reject_payment();');}
 await expectSaved(await api('reconciliation-command',{command},'financeiro'));
 await expectSaved(await api('reconciliation-command',{command},'financeiro'));
 const after=await state();expect(after.titulosFolha[0]).toMatchObject({status:'pago',valorPago:1100,saldo:0});
 expect(after.titulosFolha[0].liquidacoes).toHaveLength(1);expect(after.reconciliationLinks).toHaveLength(1);
 expect(after.transacoes[0].status).toBe('conciliado');
 const management=await api('financial-management-report',{},'financeiro');
 await expectSaved(management);expect(management.data.pendingCents).toBe(0);
 expect(management.data.banks).toHaveLength(1);
 expect(management.data.banks[0]).toMatchObject({status:'conciliado',amountCents:110000,remainingCents:0});
 const report=scope=>buildRequestedDreProjectionRows(after,[{year:2026,month:7,scope}])[0].payload;
 const a=report('qa-obra-a'),b=report('qa-obra-b');
 expect(a.totalCustos).toBe(720);expect(b.totalCustos).toBe(480);
 expect(a.saidasCaixa).toBe(660);expect(b.saidasCaixa).toBe(440);
 for(const [obraId,cost,cash] of [['qa-obra-a',720,660],['qa-obra-b',480,440]]){
  const dre=await api('financial-dre-report',{year:2026,month:7,period:'mes',obraId},'admin');
  await expectSaved(dre);expect(dre.data.current).toMatchObject({totalCustos:cost,saidasCaixa:cash});
  const [stored]=await transport.sql`select payload from financial_events where company_id=${COMPANY} and event_type='dre_snapshot' and source_id=${'2026-08:mes:'+obraId}`;
  expect(stored.payload.totalCustos).toBe(cost);expect(stored.payload.saidasCaixa).toBe(cash);
 }
 const snapshot=buildLegacyFinancialFacts(after,{includeDreSnapshots:false});
 const tables={titles:Array.from(await transport.sql`select * from financial_titles where company_id=${COMPANY}`),settlements:Array.from(await transport.sql`select * from settlements where company_id=${COMPANY}`),events:Array.from(await transport.sql`select * from financial_events where company_id=${COMPANY}`)};
 expect(compareFinancialScopes(summarizeLegacyFinancialFacts(snapshot),summarizeCanonicalFinancialRows(tables))).toEqual([]);
 evidence.final={costs:[a.totalCustos,b.totalCustos],cash:[a.saidasCaixa,b.saidasCaixa],payment:1100,persistedDreSnapshots:2,
  note:'Folha é obrigação no estado auditado; DRE materializado em financial_events. Não equivale a título nativo em financial_titles.'};
 note('financeiro-conciliacao-dre-canonico-sem-custo-duplicado');
 note('falha-persistencia-reverte-pagamento-conciliacao-auditoria-retentativa-segura');
});

test('pagamento conciliado impede reabrir a folha; erro de gravação reverte dados e auditoria',async()=>{
 const before=await state();
 const reopen=await operational(cmd('QUINZENA_FOLHA_REABERTA',{periodKey:period.periodKey,reason:'Tentativa apos pagamento sintetico'}));
 expect(reopen.status).toBe(409);expect(reopen.data.error).toMatch(/pagamento conciliado/);
 const [{n:auditBefore}]=await transport.sql`select count(*)::int n from audit_events where company_id=${COMPANY}`;
 // Falha injetada somente no banco de teste, depois de inserir auditoria.
 await transport.sql.unsafe(`create function qa_reject_audit() returns trigger language plpgsql as $$ begin
  if new.action='operational_funcionario_salvo' then raise exception 'QA_ROLLBACK_FORCADO'; end if; return new; end $$;
  create trigger qa_reject_audit before insert on audit_events for each row execute function qa_reject_audit();`);
 try{
  const current=before.employees[0],result=await operational(cmd('FUNCIONARIO_SALVO',{employee:{...current,phone:'81999990000'}},{expectedVersion:current.version}));
  expect(result.status).toBeGreaterThanOrEqual(400);
 }finally{await transport.sql.unsafe('drop trigger qa_reject_audit on audit_events; drop function qa_reject_audit();');}
 expect((await state()).employees).toEqual(before.employees);
 expect((await transport.sql`select count(*)::int n from audit_events where company_id=${COMPANY}`)[0].n).toBe(auditBefore);
 note('reabertura-paga-bloqueada-rollback-cadastro-auditoria');
});

test('tardio depois do pagamento não altera título, liquidação, hashes ou NSRs; revisão antiga é recusada',async()=>{
 const before=await state(),date='2026-08-20',old=reviewCommands.get(date);
 const frozen=await transport.sql`select event_id,nsr,fiscal_hash from ponto_arp_registros where company_id=${COMPANY} order by nsr`;
 await punch(date,'qa-obra-b','17:01','saida');
 const stale=await api(old.action,{command:{...old,operationId:randomUUID()}});
 expect(stale.status).toBe(409);expect(stale.data.error).toMatch(/batidas mudaram/);
 const after=await state();expect(after.titulosFolha).toEqual(before.titulosFolha);expect(after.transacoes).toEqual(before.transacoes);
 expect(after.attendance).toEqual(before.attendance);
 expect(await transport.sql`select event_id,nsr,fiscal_hash from ponto_arp_registros where company_id=${COMPANY} and event_id=any(${frozen.map(e=>e.event_id)}::uuid[]) order by nsr`).toEqual(frozen);
 await expect(transport.sql`update ponto_eventos set marcado_em=marcado_em+interval '1 minute' where company_id=${COMPANY}`).rejects.toThrow();
 const chain=await transport.sql`select r.*,e.employee_id,e.cpf,e.marcado_em_texto,e.local_hash from ponto_arp_registros r join ponto_eventos e using(company_id,event_id) where r.company_id=${COMPANY} order by nsr`;
 const records=chain.map(r=>({estabelecimentoId:r.estabelecimento_id,nsr:Number(r.nsr),eventId:r.event_id,tipoRegistro:'ponto',cpf:r.cpf,employeeId:r.employee_id,marcadoEm:r.marcado_em_texto,gravadoEm:r.gravado_em_texto,deviceId:r.dispositivo_id,localSequence:Number(r.local_sequence),localHash:r.local_hash,fiscalPreviousHash:r.fiscal_previous_hash,fiscalHash:r.fiscal_hash}));
 expect(await verificarCadeiaFiscal(records,value=>createHash('sha256').update(value).digest('hex'))).toEqual({ok:true,erro:null});
 evidence.originalEventIds=records.map(r=>r.eventId);
 note('tardio-pos-pagamento-sem-reescrita-cadeia-fiscal-integra',{originals:records.length,needsNewRhReview:true});
});

test('competência contábil fechada impede ajuste de ponto e adiantamento, preservando o retrato pago',async()=>{
 const data=await state();
 const dre=buildRequestedDreProjectionRows(data,[{year:2026,month:7,scope:'company_dre'}])[0];
 const closing=createMonthlyClosingSnapshot(data,{competencia:'2026-08',actor:actors.admin,closedAt:NOW,canonicalDreSnapshot:{sourceId:dre.sourceId,payload:dre.payload}});
 expect(closing.ok).toBe(true);
 // Fixture de fechamento: usa o construtor real. Não simula publicação/fechamento de produção.
 await transport.sql`update company_app_data set value=jsonb_set(value,'{fechamentosFinanceiros}',${transport.sql.json([closing.closing])}::jsonb) where company_id=${COMPANY} and key=${KEY}`;
 const advance=await operational(cmd('ADIANTAMENTO_FOLHA_CRIADO',{advance:{id:'qa-monthly-closed',empId:'qa-employee',amount:20,date:'2026-08-21',firstDueDate:'2026-09-05',installmentCount:1}}));
 expect(advance.status).toBe(409);expect(advance.data.error).toMatch(/período financeiro fechado/);
 const command={action:'attendance-upsert',operationId:randomUUID(),employeeId:'qa-employee',date:'2026-08-12',selectedObraId:'qa-obra-a',record:{status:'P',obraId:'qa-obra-a'}};
 const point=await api(command.action,{command});expect(point.status).toBe(409);expect(point.data.code).toBe('CLOSED_DRE_IMMUTABLE');
 expect((await state()).titulosFolha).toEqual(data.titulosFolha);
 note('competencia-fechada-bloqueia-mutacoes');
});

persistedTest('novo processo após reinício do PostgreSQL recupera cadastro, ponto, folha, pagamento e conciliação',async()=>{
 const loaded=await api('load',{},'admin');await expectSaved(loaded);
 expect(loaded.data.data.titulosFolha[0]).toMatchObject({status:'pago',liquido:1100});
 const saved=await state();
 expect(saved.employees).toHaveLength(1);expect(saved.attendance['qa-employee']).toHaveProperty('2026-08-12.status','F');
 expect(saved.titulosFolha).toHaveLength(1);expect(saved.titulosFolha[0]).toMatchObject({status:'pago',liquido:1100,valorPago:1100,saldo:0});
 expect(saved.titulosFolha[0].liquidacoes).toHaveLength(1);expect(saved.reconciliationLinks).toHaveLength(1);expect(saved.transacoes[0].status).toBe('conciliado');
 expect((await transport.sql`select count(*)::int n from ponto_eventos where company_id=${COMPANY}`)[0].n).toBe(42);
 const report=scope=>buildRequestedDreProjectionRows(saved,[{year:2026,month:7,scope}])[0].payload;
 expect([report('qa-obra-a').totalCustos,report('qa-obra-b').totalCustos]).toEqual([720,480]);
 const management=await api('financial-management-report',{},'financeiro');await expectSaved(management);expect(management.data.pendingCents).toBe(0);
 note('novo-processo-pos-reinicio-postgres-persistencia-integral');
});
