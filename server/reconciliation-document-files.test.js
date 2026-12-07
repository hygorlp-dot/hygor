import {describe,expect,it,vi} from 'vitest';
import {handleMovementDocumentFile,verifyMovementFileProof} from './reconciliation-document-files.js';
import {authorizeOperationalCommand} from './command-role-policy.js';
import {validateOperationalCommandScope} from './operational-command-policy.js';
import {projectDataForUser} from './data-projection.js';
import {authorizeSectionChanges} from './section-authorizations.js';
import {applyOperationalCommand,OPERATIONAL_COMMAND} from '../src/domains/sync/operational-commands.js';
import {buildFinancialLedger,selectDRE} from '../src/domains/financeiro/ledger.js';

const user={id:'operador',nome:'Financeiro de teste',role:'financeiro',active:true};
const secret='local-only';
const now='2026-12-02T15:00:00Z';
const data={
  transacoes:[{id:'txn1',status:'conciliado',data:'2026-11-30',valor:-160,version:4,obraId:'obra-a'},
    {id:'txn2',status:'pendente',data:'2026-12-02',valor:-15}],
  contasBancarias:[{id:'bank'}],
  notasFiscais:[{id:'nf1',obraId:'obra-a',numero:'1',status:'aprovada',valorBruto:160,emissao:'2026-11-30'},
    {id:'nf2',obraId:'obra-b',numero:'2',status:'aprovada',valorBruto:160,emissao:'2026-11-30'}],
};
const fileBody={operation:'upload',transactionId:'txn1',kind:'receipt',
  dataUrl:'data:application/pdf;base64,'+Buffer.from('%PDF-1.4\nArquivo de teste').toString('base64'),fileName:'Comprovante.pdf'};
const command=(kind,fields)=>({type:OPERATIONAL_COMMAND.MOVEMENT_DOCUMENT_REGISTERED,
  actorId:user.id,actorName:user.nome,expectedVersion:4,now,
  idempotencyKey:'document-movement-'+kind,payload:{transactionId:'txn1',kind,...fields}});
const storage=()=>{
  const bucket={upload:vi.fn(async()=>({error:null})),createSignedUrl:vi.fn(async()=>({data:{signedUrl:'https://example.test/signed'}}))};
  return {...bucket,from:vi.fn(()=>bucket),getBucket:vi.fn(async()=>({data:{public:false}}))};
};
const call=(body,bucket,overrides={})=>handleMovementDocumentFile({data,user,body,company:'mrc',secret,storage:bucket,...overrides});

describe('documentos da conciliação',()=>{
  it('restringe o acesso e rejeita arquivos falsos e armazenamento público antes do envio',async()=>{
    const store=storage();
    for(const profile of [{role:'rh'},{...user,obraId:'obra-a'},{...user,accessTabs:['fin']}]){
      expect((await call(fileBody,store,{user:profile})).status).toBe(403);
    }
    expect((await call({...fileBody,dataUrl:'data:application/pdf;base64,SGVsbG8='},store)).status).toBe(400);
    store.getBucket.mockResolvedValueOnce({data:{public:true}});
    expect((await call(fileBody,store)).status).toBe(503);
    expect(store.upload).not.toHaveBeenCalled();
  });

  it('confirma o arquivo da empresa e do movimento, assina a leitura e preserva o DRE',async()=>{
    const store=storage();
    const uploaded=await call(fileBody,store);
    expect(uploaded.status).toBe(200);
    const {file,proof}=uploaded.body;
    expect(store.upload.mock.calls[0][0]).toMatch(/^mrc\/reconciliation\/movement-txn1\//);
    const cmd=command('receipt',{file,proof});
    const verify=(payload=cmd.payload,company='mrc')=>verifyMovementFileProof({payload,user,company,secret});
    expect(verify()).toBe(true);
    expect(verify({...cmd.payload,transactionId:'txn2'})).toBe(false);
    expect(verify({...cmd.payload,file:{...file,name:'Mudado.pdf'}})).toBe(false);
    expect(verify(cmd.payload,'arcd')).toBe(false);
    const applied=applyOperationalCommand(data,cmd);
    expect(applied.ok).toBe(true);
    const [document]=applied.data.reconciliationDocuments;
    expect(document).toMatchObject({transactionId:'txn1',file,at:now,actorId:user.id});
    expect(document).not.toHaveProperty('proof');
    expect(applyOperationalCommand(applied.data,cmd).idempotent).toBe(true);
    expect(applyOperationalCommand(applied.data,{...cmd,idempotencyKey:'movement-document-repeated-file'}).ok).toBe(false);
    expect(applied.data.transacoes).toBe(data.transacoes);
    expect(applied.data.notasFiscais).toBe(data.notasFiscais);
    expect(selectDRE(buildFinancialLedger(applied.data))).toEqual(selectDRE(buildFinancialLedger(data)));
    const open={operation:'open',transactionId:'txn1',documentId:document.id};
    expect((await call(open,store,{data:applied.data})).body.url).toBe('https://example.test/signed');
    expect((await call({...open,transactionId:'txn2'},store,{data:applied.data})).status).toBe(404);
    expect((await call(open,store,{data:applied.data,user:{role:'rh'}})).status).toBe(403);
    expect(store.createSignedUrl).toHaveBeenCalledTimes(1);
  });

  it('vincula nota existente e rubrica a versão conferida, com proteção de acesso e histórico',()=>{
    const link=command('invoiceLink',{noteId:'nf1'});
    expect(authorizeOperationalCommand(link.type,'rh')).toMatchObject({ok:false,status:403});
    expect(validateOperationalCommandScope({user,data,command:link}).ok).toBe(true);
    expect(validateOperationalCommandScope({user:{...user,d4ActionRestrictions:['consultar-nota']},data,command:link}).ok).toBe(false);
    expect(applyOperationalCommand(data,command('invoiceLink',{noteId:'nf2'})).ok).toBe(false);
    const linked=applyOperationalCommand(data,link);
    expect(linked.data.reconciliationDocuments[0]).toMatchObject({noteId:'nf1'});
    const review=command('review',{comment:'Conferi o original.'});
    expect(applyOperationalCommand(linked.data,{...review,expectedVersion:3}).ok).toBe(false);
    const checked=applyOperationalCommand(linked.data,review);
    expect(checked.data.reconciliationDocuments[1]).toMatchObject({actorName:user.nome,positionVersion:4,at:now,comment:'Conferi o original.'});
    expect(projectDataForUser(checked.data,{...user,d4ActionRestrictions:['consultar-nota']}).reconciliationDocuments.map(item=>item.kind)).toEqual(['review']);
    expect(projectDataForUser(checked.data,{role:'rh'})).not.toHaveProperty('reconciliationDocuments');
    expect(authorizeSectionChanges(user,{reconciliationDocuments:[]})).toContain('comando');
  });
});
