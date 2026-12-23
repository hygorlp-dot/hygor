import {expect,it,vi} from 'vitest';
import {buildInterStatementImport,prepareInterStatement} from './inter-bank-statement.js';
import {createInterBankReader} from './inter-bank-balance.js';
import {applyOperationalCommand,OPERATIONAL_COMMAND} from '../src/domains/sync/operational-commands.js';
import {applyBankImport} from '../src/domains/conciliacao/transaction-commands.js';
import {reconcileImportedStatement} from './reconciliation-after-import.js';
import {buildRequestedDreProjectionRows} from './dre-projection.js';

const account={id:'inter',conta:'12345-6',banco:'Banco Inter',ativa:true};
const range={company:'mrc',account,start:'2026-12-01',end:'2026-12-02'};
const actor={id:'admin',role:'admin'};
const raw=(id,extra={})=>({idTransacao:id,dataTransacao:'2026-12-02',tipoOperacao:'D',valor:'300.00',
  descricao:'Pix',detalhes:{endToEndId:'pix-'+id,chavePixRecebedor:'loja@pix'},...extra});
const command=rows=>buildInterStatementImport({...range,rows});
const base={contasBancarias:[account],transacoes:[],extratos:[]};
const apply=async(data,cmd)=>reconcileImportedStatement(
  applyOperationalCommand(data,{...cmd,actorId:actor.id,actorRole:actor.role}),cmd,actor);
const projection=data=>buildRequestedDreProjectionRows(data,[{year:2026,month:11,scope:'company_dre'}]);

it('reaproveita três movimentos já conciliados com identificação do OFX e preserva o DRE',async()=>{
  const rows=['YWJjZA==','YWJjYQ==','YWJjYg=='].map(id=>raw(id));
  const state={...base,transacoes:rows.map(row=>({id:'ofx-'+row.idTransacao,chave:'fit:'+row.idTransacao,
    fitid:row.idTransacao,contaBancariaId:account.id,data:row.dataTransacao,valor:-300,status:'conciliado'}))};
  const before=projection(state);
  const preview=await prepareInterStatement({...range,accountId:account.id,data:state,user:actor},
    async()=>({status:200,account,rows}));
  expect(preview).toEqual({status:200,body:{checked:3,imported:0,duplicates:3}});
  const result=await apply(state,command(rows));
  expect(result).toMatchObject({ok:true,idempotent:true,summary:{imported:0,duplicates:3}});
  expect(result.data).toBe(state);
  expect(projection(result.data)).toEqual(before);
});

it('rejeita atualização divergente, sobreposição sem prova, conta alterada e período fechado',()=>{
  const incoming=command([raw('a')]);
  const legacy={id:'ofx-a',chave:'fit:a',fitid:'a',data:'2026-12-02',valor:-299,contaBancariaId:account.id};
  expect(applyBankImport({...base,transacoes:[legacy]},incoming).ok).toBe(false);
  expect(applyBankImport({...base,transacoes:[{...legacy,fitid:'',valor:-300}]},incoming).ok).toBe(false);
  expect(applyBankImport({...base,transacoes:[{...legacy,contaBancariaId:'outra',valor:-300}]},incoming).summary.imported).toBe(1);
  expect(applyBankImport({...base,contasBancarias:[{...account,ativa:false}]},incoming).ok).toBe(false);
  expect(applyBankImport({...base,fechamentosBancarios:[{contaBancariaId:account.id,status:'fechado',dataInicio:range.start,dataFim:range.end}]},incoming).ok).toBe(false);
  expect(()=>command([raw('a'),raw('a')])).toThrow();
});

it('encaminha movimento novo para o motor automático e protege contra reimportação do OFX',async()=>{
  const snapshot={...base,fornecedores:[{id:'f',nome:'Loja',chavePix:'loja@pix'}],
    notasFiscais:[{id:'n',fornecedorId:'f',status:'aprovada',valorLiquido:300,vencimento:'2026-12-02',pagamentos:[]}]};
  const imported=await apply(snapshot,command([raw('a')]));
  expect(imported.summary).toMatchObject({imported:1,automaticallyReconciled:1});
  expect(imported.data.notasFiscais[0].pagamentos).toHaveLength(1);
  const retry=await apply(imported.data,command([raw('a')]));
  expect(retry.data).toEqual(imported.data);
  const sameBankRow={id:'ofx-a',fitid:'a',chave:'fit:a',data:'2026-12-02',descricao:'Pix',valor:-300,contaBancariaId:account.id};
  const ofx={payload:{statement:{id:'ofx-1',arquivo:'extrato.ofx'},transactions:[sameBankRow]}};
  const fromOfx=applyBankImport(imported.data,ofx);
  expect(fromOfx.summary).toEqual({imported:0,duplicates:1});
  expect(fromOfx.data).toBe(imported.data);
  const unknown={...sameBankRow,fitid:'',contaBancariaId:''};
  expect(applyBankImport(imported.data,{payload:{...ofx.payload,transactions:[unknown]}}).ok).toBe(false);
});

it('reaproveita a autenticação, pagina completamente e valida perfil antes de consultar',async()=>{
  const env={INTER_COMPANY_ID:'mrc',INTER_ERP_ACCOUNT_ID:'inter',INTER_ACCOUNT_NUMBER:'123456',
    INTER_CLIENT_ID:'fixture',INTER_CLIENT_SECRET:'fixture',INTER_CERT_PATH:'cert',INTER_KEY_PATH:'key'};
  const transport=vi.fn(async path=>path.startsWith('/oauth')?{access_token:'token-test',expires_in:300}:
    {totalElementos:2,numeroDeElementos:1,ultimaPagina:path.includes('pagina=1'),
      transacoes:[raw(path.includes('pagina=1')?'b':'a')]});
  const reader=createInterBankReader({env,transport,read:async()=>Buffer.from('fixture'),today:()=>range.end}).statement;
  const query={...range,accountId:account.id,data:base};
  expect((await reader({...query,user:{role:'rh'}})).status).toBe(403);
  expect(transport).not.toHaveBeenCalled();
  const preview=await prepareInterStatement({...query,user:actor},reader);
  expect(preview.body).toMatchObject({checked:2,duplicates:0,imported:2});
  expect(transport).toHaveBeenCalledTimes(3);
  transport.mockImplementationOnce(async()=>({totalElementos:2,numeroDeElementos:1,ultimaPagina:true,transacoes:[raw('a')]}));
  expect((await reader({...query,user:actor})).status).toBe(502);
});

it('permite ler o extrato do Inter com BANK_TRANSACTIONS_IMPORTED concedido no profile fresco e bloqueia desvios',async()=>{
  const env={INTER_COMPANY_ID:'mrc',INTER_ERP_ACCOUNT_ID:'inter',INTER_ACCOUNT_NUMBER:'123456',
    INTER_CLIENT_ID:'fixture',INTER_CLIENT_SECRET:'fixture',INTER_CERT_PATH:'cert',INTER_KEY_PATH:'key'};
  const transport=vi.fn(async path=>path.startsWith('/oauth')?{access_token:'token-test',expires_in:300}:
    {totalElementos:1,numeroDeElementos:1,ultimaPagina:true,transacoes:[raw('g1')]});
  const reader=createInterBankReader({env,transport,read:async()=>Buffer.from('fixture'),today:()=>range.end}).statement;
  const grantedUser={id:'u-eng',role:'engenheiro',active:true,obraId:'',accessTabs:['obras','conc'],
    grantedCommands:[OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED]};
  const withUser=(profile,userOverride={})=>({
    ...range,accountId:account.id,
    data:{...base,usuarios:profile?[profile]:[]},
    user:{id:'u-eng',role:'engenheiro',active:true,obraId:'',accessTabs:['obras','conc'],...userOverride},
  });

  // Sem liberação no profile fresco (mesmo se vier no objeto user): 403.
  expect((await reader(withUser(
    {...grantedUser,grantedCommands:[]},
    {grantedCommands:[OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED]},
  ))).status).toBe(403);
  expect((await reader(withUser(null,{grantedCommands:[OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED]}))).status).toBe(403);
  // Com obraId no usuário ou no profile fresco: 403.
  expect((await reader(withUser({...grantedUser,obraId:'obra-a'}))).status).toBe(403);
  expect((await reader(withUser(grantedUser,{obraId:'obra-a'}))).status).toBe(403);
  // Sem aba conc: 403.
  expect((await reader(withUser({...grantedUser,accessTabs:['obras']}))).status).toBe(403);
  // Usuário inativo no objeto user ou no profile fresco: 403.
  expect((await reader(withUser({...grantedUser,active:false}))).status).toBe(403);
  expect((await reader(withUser(grantedUser,{active:false}))).status).toBe(403);
  expect(transport).not.toHaveBeenCalled();

  // Com liberação no profile fresco + aba conc + sem obraId: lê o extrato (200).
  expect((await reader(withUser(grantedUser))).status).toBe(200);
  // Posição bancária (DRE empresa) continua restrita a canUseCompanyAccounting.
  const balance=createInterBankReader({env,transport,read:async()=>Buffer.from('fixture'),today:()=>range.end}).balance;
  expect((await balance({...withUser({...grantedUser,accessTabs:['conc','dre_emp']}),year:2026,month:11})).status).toBe(403);
});
