// @vitest-environment node
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
import {createInterDailyHandler} from '../api/inter-daily.js';
import {interDailyProof,interDailyProofs,interDailyRange,readOnlyInterDatabaseFetch} from './inter-daily-review.js';
import {readInterMrcReviewStatement} from './inter-mrc-read.js';
import {interStatementLinks} from './inter-mrc-sync.js';

it('revê os últimos dois dias completos no horário da Bahia e rejeita datas futuras',()=>{
  const now=new Date('2026-12-03T02:30:00Z');
  expect(interDailyRange({},now)).toEqual({start:'2026-11-30',end:'2026-12-01'});
  expect(interDailyRange({start:'2026-12-01',end:'2026-12-02'},now)).toEqual({start:'2026-12-01',end:'2026-12-02'});
  expect(()=>interDailyRange({start:'2026-12-01',end:'2026-12-03'},now)).toThrow();
});

it('exige a credencial do agendador e bloqueia qualquer método mutável',async()=>{
  const run=vi.fn().mockResolvedValue({status:'ok',alreadyRegistered:6,created:0,dreUnchanged:true});
  const handler=createInterDailyHandler({run,env:{CRON_SECRET:'test-cron'}});
  const call=async(method,authorization)=>{
    const res={setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()};
    await handler({method,headers:{authorization},query:{}},res);
    return res;
  };
  expect((await call('POST','Bearer test-cron')).status).toHaveBeenCalledWith(405);
  for(const header of [undefined,'Bearer wrong'])expect((await call('GET',header)).status).toHaveBeenCalledWith(401);
  expect(run).not.toHaveBeenCalled();
  const res=await call('GET','Bearer test-cron');
  expect(res.status).toHaveBeenCalledWith(200);
  expect(res.json).toHaveBeenCalledWith({status:'ok',alreadyRegistered:6,created:0,dreUnchanged:true});
  expect(res.setHeader).toHaveBeenCalledWith('Cache-Control','no-store');
});

it('restringe as leituras ao REST da base e recusa alteração da evidência canônica',()=>{
  const origin='https://fixture.invalid',fetchImpl=vi.fn();
  const read=readOnlyInterDatabaseFetch(origin,fetchImpl);
  for(const method of ['POST','PATCH','PUT','DELETE'])expect(()=>read(origin+'/rest/v1/company_app_data',{method})).toThrow();
  expect(()=>read(origin+'/rest/v1/rpc/salvar')).toThrow();
  expect(()=>read('https://other.invalid/rest/v1/company_app_data')).toThrow();
  expect(fetchImpl).not.toHaveBeenCalled();
  read(origin+'/rest/v1/company_app_data');
  expect(fetchImpl).toHaveBeenCalledWith(origin+'/rest/v1/company_app_data',expect.objectContaining({redirect:'error'}));
  const proof={version:1,company:'mrc',accountId:'inter',date:'2026-12-01',pairs:[Array(4).fill('a'.repeat(64))]};
  const bytes=Buffer.from(JSON.stringify(proof));
  const digest=createHash('sha256').update(bytes).digest('hex');
  expect(interDailyProof(digest+'.'+bytes.toString('base64url'))).toEqual(proof);
  expect(()=>interDailyProof('f'.repeat(64)+'.'+bytes.toString('base64url'))).toThrow();
});

it('só entrega extrato completo para a revisão e preserva a identidade bancária original',async()=>{
  const raw={idTransacao:'YWJjZA==',dataTransacao:'2026-01-01',tipoOperacao:'C',valor:'10.00'};
  const settings={clientId:'fixture',clientSecret:'fixture',account:'123456'};
  const period={start:'2026-01-01',end:'2026-01-01'};
  const send=vi.fn().mockResolvedValueOnce({access_token:'fixture'}).mockResolvedValueOnce({
    totalElementos:1,numeroDeElementos:1,ultimaPagina:true,transacoes:[raw],
  });
  expect(await readInterMrcReviewStatement(settings,period,send)).toEqual([raw]);
  send.mockResolvedValueOnce({access_token:'fixture'}).mockResolvedValueOnce({
    totalElementos:2,numeroDeElementos:1,ultimaPagina:true,transacoes:[raw],
  });
  await expect(readInterMrcReviewStatement(settings,period,send)).rejects.toMatchObject({status:502});
});

it('na rotina diária uma sobreposição sem identidade compartilhada exige conferência',()=>{
  const bank={date:'2026-12-01',amountCents:10000,bankId:'inter-original',name:'Cliente Exemplo'};
  const original=Buffer.from('<OFX>fixture');
  const snapshot={accountId:'inter',transactions:[{id:'erp',contaBancariaId:'inter',extratoId:'ofx',
    data:bank.date,valor:100,fitid:'different',contraparteNome:bank.name,status:'conciliado'}],
    statements:[{id:'ofx',originalFile:{size:original.length,dataUrl:'data:application/octet-stream;base64,'+original.toString('base64')}}]};
  expect(interStatementLinks([bank],snapshot)[0].state).toBe('linked');
  expect(interStatementLinks([bank],{...snapshot,exactOnly:true})[0].state).toBe('ambiguous');
});

it('carrega somente os dois selos autorizados, com datas, quantidades e conta distintas de outras evidências',()=>{
  const sealed=(date,count,accountId='inter')=>{
    const bytes=Buffer.from(JSON.stringify({date,accountId,company:'mrc',version:1,pairs:Array.from({length:count},
      (_,index)=>Array(4).fill(String(index).repeat(64)))}));
    return createHash('sha256').update(bytes).digest('hex')+'.'+bytes.toString('base64url');
  };
  const env={MRC_INTER_OVERLAP_PROOF:sealed('2026-12-01',3),MRC_INTER_NOV30_OVERLAP_PROOF:sealed('2026-11-30',5)};
  expect(interDailyProofs(env).map(proof=>[proof.date,proof.pairs.length])).toEqual([['2026-11-30',5],['2026-12-01',3]]);
  for(const invalid of [undefined,sealed('2026-12-01',5),sealed('2026-11-30',4),sealed('2026-11-30',5,'other')]){
    expect(()=>interDailyProofs({...env,MRC_INTER_NOV30_OVERLAP_PROOF:invalid})).toThrow();
  }
});
