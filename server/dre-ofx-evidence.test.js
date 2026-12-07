import {expect,it} from 'vitest';
import {projectDataForUser} from './data-projection.js';
import {projectReconciliationPatch} from './reconciliation-response.js';
import {authorizeSectionChanges} from './section-authorizations.js';
import {unassignedOfxEvidence,verifiedOfxEvidence} from './dre-ofx-evidence.js';
import {dreAccountPosition,dreOfxPosition} from '../src/domains/financeiro/dre-bank-position.js';
import {applyBankTransactionCommand,BANK_TRANSACTION_COMMAND} from '../src/domains/conciliacao/transaction-commands.js';
import {validateOperationalCommandScope} from './operational-command-policy.js';
import {buildFinancialLedger} from '../src/domains/financeiro/ledger.js';

const fixture=({currency='BRL',asOf='20261119',balance='490.19'}={})=>{
 const records=[{id:'a',date:'20261117',amount:'4999.19'},{id:'b',date:'20261119',amount:'-4509.00'}];
 const body=records.map(({id,date,amount})=>`<STMTTRN><DTPOSTED>${date}<TRNAMT>${amount}<FITID>${id}<MEMO>Lançamento</STMTTRN>`).join('');
 const original=Buffer.from(`<OFX><STMTRS><CURDEF>${currency}<BANKACCTFROM><BANKID>777<ACCTID>TEST</BANKACCTFROM><BANKTRANLIST><DTSTART>20261020<DTEND>20261119${body}</BANKTRANLIST><LEDGERBAL><BALAMT>${balance}<DTASOF>${asOf}</LEDGERBAL></STMTRS></OFX>`);
 return {extratos:[{id:'statement',arquivo:'test.ofx',conta:'TEST',status:'ativo',originalFile:{size:original.length,dataUrl:`data:application/octet-stream;base64,${original.toString('base64')}`}}],
 transacoes:records.map(({id,date,amount})=>({id,chave:`fit:${id}`,extratoId:'statement',data:`${date.slice(0,4)}-${date.slice(4,6)}-${date.slice(6)}`,valor:Number(amount),status:'conciliado'})),
 caixaObra:[{id:'aporte',transacaoId:'a',categoria:'capital_socio',valor:4999.19}]};
};

it('reconstitui o saldo inicial e exibe o saldo bancário no OFX sem conta',()=>{
 const data=fixture();
 const [evidence]=unassignedOfxEvidence(data);
 expect(evidence).toEqual({id:'statement',start:'2026-10-20',end:'2026-11-19',balanceCents:49019,count:2});
 expect(dreOfxPosition(data,evidence,{start:'2026-11-01',end:'2026-11-30'})).toMatchObject({opening:0,ending:49019,incoming:499919,outgoing:450900,contributions:499919,reference:'2026-11-19',state:'statement'});
 expect(dreOfxPosition(data,evidence,{start:'2026-11-01',end:'2026-11-18'})).toMatchObject({opening:0,ending:499919,reference:'2026-11-18',state:'statement-calculated'});
 expect(dreOfxPosition({...data,transacoes:data.transacoes.slice(0,1)},evidence,{start:'2026-11-01',end:'2026-11-19'})).toMatchObject({ending:null,state:'invalid'});
});

it('recusa saldos de moeda diferente, sem valor, sem data correspondente, com linhas faltantes ou revertidas',()=>{
 for(const data of [fixture({currency:'USD'}),fixture({asOf:'20261120'}),fixture({balance:''})])expect(unassignedOfxEvidence(data)).toEqual([]);
 for(const mutate of [data=>data.transacoes.pop(),data=>{data.transacoes[0].valor=1;},data=>{data.transacoes[0].importReversal='reversed';},data=>{data.transacoes[0].contaBancariaId='assigned';},data=>{data.extratos[0].conta='different';}]){
  const data=fixture();mutate(data);expect(unassignedOfxEvidence(data)).toEqual([]);
 }
});

it('prova movimentos de uma conta quando o saldo bancário tem data posterior ao fim do lote',()=>{
 const data=fixture({asOf:'20261120'});
 const account={id:'account',banco:'Banco QA',conta:'TEST',ativa:true};
 data.contasBancarias=[account];
 Object.assign(data.extratos[0],{banco:account.banco,contaBancariaId:account.id});
 data.transacoes.forEach(row=>{row.contaBancariaId=account.id;});
 const [evidence]=verifiedOfxEvidence(data);
 expect(evidence).toMatchObject({accountId:account.id,end:'2026-11-19',count:2,balanceCents:null});
 expect(dreOfxPosition(data,evidence,{start:'2026-11-01',end:'2026-11-19'})).toMatchObject({state:'invalid',ending:null});
});

function overlappingStatements(){
 const account={id:'account',banco:'Banco QA',conta:'TEST',ativa:true};
 const entries=[
  {id:'seen',date:'20261201',amount:'200.00'},
  {id:'credit',date:'20261201',amount:'2174.00'},
  {id:'debit',date:'20261201',amount:'-2977.43'},
 ];
 const make=(id,end,balance,rows)=>{
  const body=rows.map(row=>`<STMTTRN><DTPOSTED>${row.date}<TRNAMT>${row.amount}<FITID>${row.id}<MEMO>QA</STMTTRN>`).join('');
  const original=Buffer.from(`<OFX><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>777<ACCTID>TEST</BANKACCTFROM><BANKTRANLIST><DTSTART>20261201<DTEND>${end}${body}</BANKTRANLIST><LEDGERBAL><BALAMT>${balance}<DTASOF>${end}</LEDGERBAL></STMTRS></OFX>`);
  return {id,arquivo:'test.ofx',banco:account.banco,conta:account.conta,contaBancariaId:account.id,status:'ativo',
   originalFile:{size:original.length,dataUrl:`data:application/octet-stream;base64,${original.toString('base64')}`}};
 };
 return {contasBancarias:[account],extratos:[make('old','20261201','3644.88',entries.slice(0,1)),
  {...make('new','20261202','2841.45',entries),qtdDuplicadas:1}],transacoes:entries.map(({id,amount},index)=>({
   id,fitid:id,chave:`fit:${id}`,extratoId:index===0?'old':'new',contaBancariaId:account.id,
   data:'2026-12-01',valor:Number(amount),status:'conciliado',
  }))};
}

it('reconhece na mesma conta o FITID deduplicado e calcula sem duplicar caixa ou mudar o DRE',()=>{
 const data=overlappingStatements(),before=structuredClone(data);
 const ledger=buildFinancialLedger(data);
 const evidence=verifiedOfxEvidence(data);
 expect(evidence.find(row=>row.id==='new')).toMatchObject({count:3,sharedMovementIds:['seen']});
 expect(dreAccountPosition(data,'account',{start:'2026-12-01',end:'2026-12-02'},evidence)).toMatchObject({
  opening:344488,ending:284145,incoming:237400,outgoing:297743,movements:3,state:'statement',asOf:'2026-12-02',
 });
 expect(projectReconciliationPatch({...data,transacoes:data.transacoes.slice(1)},data,{role:'admin'}).dreOfxEvidence).toEqual(evidence);
 expect(buildFinancialLedger(data)).toEqual(ledger);
 expect(data).toEqual(before);
});

it('recusa o OFX sobreposto quando a origem, identidade, data ou valor não conferem',()=>{
 for(const mutate of [
  data=>{data.transacoes[0].contaBancariaId='other';},
  data=>{data.transacoes[0].fitid='other';},
  data=>{data.transacoes[0].data='2026-12-02';},
  data=>{data.transacoes[0].valor=201;},
  data=>{data.transacoes[0].importReversal='reversed';},
  data=>{data.extratos[0].conta='OUTRA';},
  data=>{data.extratos[1].qtdDuplicadas=0;},
  data=>{data.transacoes.push({...data.transacoes[0],id:'ambiguous'});},
 ]){
  const data=overlappingStatements();mutate(data);
  expect(verifiedOfxEvidence(data).some(row=>row.id==='new')).toBe(false);
 }
});

it('projeta somente a evidência mínima para perfis autorizados e impede gravá-la',()=>{
 const data=fixture();
 for(const role of ['admin','financeiro']){
  const projected=projectDataForUser(data,{role});
  expect(projected.dreOfxEvidence).toEqual(unassignedOfxEvidence(data));
  expect(projectDataForUser(data,{role,obraId:'work'}).dreOfxEvidence).toBeUndefined();
  expect(authorizeSectionChanges({role},{dreOfxEvidence:projected.dreOfxEvidence})).toContain('somente leitura');
 }
 expect(projectDataForUser(data,{role:'rh'}).dreOfxEvidence).toBeUndefined();
 expect(projectDataForUser(data,{role:'financeiro'}).extratos).toBeUndefined();
});

it('inclui a evidência no patch apenas quando ela muda, inclusive ao invalidar o saldo',()=>{
 const data=fixture();
 const admin={role:'admin'};
 const evidence=verifiedOfxEvidence(data);
 expect(evidence).toHaveLength(1);
 expect(projectReconciliationPatch({},data,admin).dreOfxEvidence).toEqual(evidence);

 const transacoes=data.transacoes.map(item=>({...item,status:'pendente'}));
 const reopened={...data,transacoes};
 expect(projectReconciliationPatch(data,reopened,admin)).toEqual({transacoes});
 expect(projectReconciliationPatch(reopened,{...reopened,transacoes:transacoes.slice(1)},admin).dreOfxEvidence).toEqual([]);

 const account={id:'account',banco:'Banco QA',conta:'TEST',ativa:true};
 const assigned={
  ...data,
  contasBancarias:[account],
  extratos:data.extratos.map(item=>({...item,banco:account.banco,contaBancariaId:account.id})),
  transacoes:data.transacoes.map(item=>({...item,contaBancariaId:account.id})),
 };
 expect(verifiedOfxEvidence(assigned)).toHaveLength(1);
 const invalid={...assigned,contasBancarias:[{...account,conta:'OUTRA'}]};
 expect(projectReconciliationPatch(assigned,invalid,admin).dreOfxEvidence).toEqual([]);
 expect(projectReconciliationPatch(assigned,invalid,{role:'rh'})).not.toHaveProperty('dreOfxEvidence');
});

it('vincula lote existente sem gerar movimentos ou alterar o resultado financeiro',()=>{
 const data=fixture();
 Object.assign(data.extratos[0],{banco:'Banco QA',qtd:2,importManifest:{ids:['a','b']}});
 data.contasBancarias=[{id:'account',nome:'Conta confirmada',banco:'Banco QA',conta:'TEST',ativa:true}];
 data.historicoConc=[{id:'old',acao:'conciliada'}];
 data.transacoes[1].rateios=[{id:'old-allocation',valor:4509}];
 const command={type:BANK_TRANSACTION_COMMAND.BANK_STATEMENT_ACCOUNT_LINKED,actorId:'admin',actorRole:'admin',
  idempotencyKey:'bank-existing-statement',payload:{statementId:'statement',accountId:'account',expectedVersion:0,expectedCount:2}};
 const when='2026-11-20T12:00:00Z';
 const before=structuredClone(data);
 for(const user of [{role:'financeiro',obraId:'o'},{role:'rh'}])expect(validateOperationalCommandScope({user,data,command}).ok).toBe(false);
 expect(applyBankTransactionCommand(data,{...command,actorObraId:'o'},when).ok).toBe(false);
 expect(applyBankTransactionCommand(data,{...command,payload:{...command.payload,expectedCount:1}},when).ok).toBe(false);
 expect(applyBankTransactionCommand({...data,contasBancarias:[{...data.contasBancarias[0],ativa:false}]},command,when).ok).toBe(false);
 const linked=applyBankTransactionCommand(data,command,when);
 expect(linked.summary).toEqual({linked:2});
 expect(data).toEqual(before);
 expect(linked.data.caixaObra).toBe(data.caixaObra);
 expect(buildFinancialLedger(linked.data).events).toEqual(buildFinancialLedger(data).events);
 expect(linked.data.transacoes.map(({id,status,valor})=>({id,status,valor}))).toEqual(before.transacoes.map(({id,status,valor})=>({id,status,valor})));
 expect(linked.data.transacoes[1].rateios).toBe(data.transacoes[1].rateios);
 expect(linked.data.historicoConc.map(e=>e.acao)).toEqual(['conciliada','extrato_vinculado_conta']);
 const evidence=verifiedOfxEvidence(linked.data);
 expect(evidence).toEqual([{id:'statement',accountId:'account',start:'2026-10-20',end:'2026-11-19',balanceCents:49019,count:2}]);
 expect(dreAccountPosition(linked.data,'account',{start:'2026-11-01',end:'2026-11-30'},evidence))
  .toMatchObject({opening:0,ending:49019,reference:'2026-11-19',contributions:499919,state:'statement'});
 const duplicate={...data.transacoes[0],id:'other',extratoId:'other',contaBancariaId:'account'};
 expect(applyBankTransactionCommand({...data,transacoes:[...data.transacoes,duplicate]},command,when)).toMatchObject({ok:false,reason:expect.stringContaining('repetida')});
});
