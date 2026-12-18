import {describe,expect,it} from 'vitest';
import {D4_ACTION} from '../src/domains/administracao/d4-action-restrictions.js';
import {OPERATIONAL_COMMAND as OP} from '../src/domains/sync/operational-commands.js';
import {CASH_ALLOCATION_KIND} from '../src/domains/conciliacao/cash-allocations.js';
import {validateOperationalCommandScope} from './operational-command-policy.js';
import {authorizeReconciliationCommand} from './reconciliation-policy.js';
import {RECONCILIATION_COMMAND as BANK} from './reconciliation-command.js';
import {projectDataForUser,publicUser} from './data-projection.js';
import {projectChangedSectionsPatch} from './section-patch.js';
import {authorizeSectionChanges} from './section-authorizations.js';

const finance={id:'fin',role:'financeiro',obraId:'a'};
const fixture={
  obras:[{id:'a'},{id:'b'}],
  medicoes:[{id:'m',obraId:'a'}],
  notasFiscais:[{id:'n',obraId:'a',status:'recebida'},{id:'other',obraId:'b'}],
  transacoes:[{id:'linked',vinculo:{tipo:'nota',id:'n'}},{id:'linked-invoice',vinculo:{tipo:'nota_fiscal',id:'n'}},
    {id:'other-link',vinculo:{tipo:'pedido',id:'p'}},
    {id:'generated',vinculo:{tipo:'nota',id:'n'},gerados:[{tipo:'pagamentoNota',id:'payment'}]}],
  reconciliationLinks:[{id:'partial',kind:CASH_ALLOCATION_KIND,sourceType:'medicao',transactionId:'credit',status:'active'}],
};
const restrict=(actor,...actions)=>({...actor,d4ActionRestrictions:actions});

describe('D4 — restrição por ação',()=>{
  it('preserva o escopo da obra e recusa o lote inteiro se uma das ações estiver restrita',()=>{
    const command={type:OP.CLIENT_MEASUREMENT_RECEIPTS_CHANGED,payload:{changes:[{measurementId:'m',action:'receive'}]}};
    const allows=(user,changes=command.payload.changes,data=fixture)=>validateOperationalCommandScope({user,data,command:{...command,payload:{changes}}}).ok;
    const restricted=restrict(finance,D4_ACTION.REVERSE_RECEIPT);
    expect(allows(restricted)).toBe(true);
    expect(allows(restricted,[...command.payload.changes,{measurementId:'m',action:'reverse_all'}])).toBe(false);
    expect(allows({...finance,obraId:'b'})).toBe(false);
    expect(allows(finance,undefined,{...fixture,usuarios:[restrict(finance,D4_ACTION.REGISTER_RECEIPT)]})).toBe(false);
  });

  it.each([
    [OP.INVOICE_APPROVED,D4_ACTION.APPROVE_INVOICE,{invoiceId:'n'}],
    [OP.PAYABLE_PAYMENT_RECORDED,D4_ACTION.REGISTER_PAYMENT,{targetId:'n',targetType:'nota'}],
    [OP.PAYABLE_PAYMENT_REVERSED,D4_ACTION.REVERSE_PAYMENT,{targetId:'n',targetType:'nota'}],
  ])('mantém autorização herdada e aplica a restrição de %s', (type,action,payload)=>{
    const command={type,payload};
    expect(validateOperationalCommandScope({user:finance,data:fixture,command}).ok).toBe(true);
    expect(validateOperationalCommandScope({user:restrict(finance,action),data:fixture,command}).ok).toBe(false);
  });

  it('distingue baixa nova, retirada de vínculo e vínculo de baixa existente',()=>{
    const actor=restrict({role:'admin'},D4_ACTION.REGISTER_RECEIPT,D4_ACTION.REGISTER_PAYMENT,D4_ACTION.UNLINK_PAYMENT,D4_ACTION.UNLINK_RECEIPT);
    const bank=(type,payload)=>authorizeReconciliationCommand(fixture,{type,payload},actor).ok;
    expect(bank(BANK.CONFIRM_RECEIPT,{targetType:'medicao'})).toBe(false);
    expect(bank(BANK.CONFIRM_PAYMENT,{targetType:'nota'})).toBe(false);
    expect(bank(BANK.LINK_EXISTING_PAYMENT,{targetType:'nota'})).toBe(true);
    expect(bank(BANK.REVERSE_RECONCILIATION,{transactionId:'linked'})).toBe(false);
    expect(bank(BANK.REVERSE_RECONCILIATION,{transactionId:'linked-invoice'})).toBe(false);
    expect(bank(BANK.REVERSE_RECONCILIATION,{transactionId:'other-link'})).toBe(true);
    expect(bank(BANK.REVERSE_PARTIAL_CASH,{transactionId:'credit',allocationId:'partial'})).toBe(false);
    const reverseRestricted=restrict({role:'admin'},D4_ACTION.REVERSE_PAYMENT);
    expect(authorizeReconciliationCommand(fixture,{type:BANK.REVERSE_RECONCILIATION,payload:{transactionId:'generated'}},reverseRestricted).ok).toBe(false);
    expect(authorizeReconciliationCommand(fixture,{type:BANK.REVERSE_RECONCILIATION,payload:{transactionId:'linked-invoice'}},reverseRestricted).ok).toBe(true);
  });

  it('aplica consulta em resposta completa e incremental com sentinela vazia',()=>{
    const restricted=restrict(finance,D4_ACTION.READ_MEASUREMENT,D4_ACTION.READ_INVOICE);
    const data={...fixture,usuarios:[restricted,restrict({id:'peer',obraId:'a'},D4_ACTION.APPROVE_INVOICE)]};
    const view=projectDataForUser(data,restricted);
    expect(view.obras.map(item=>item.id)).toEqual(['a']);
    expect(view.medicoes).toEqual([]);
    expect(view.notasFiscais).toEqual([]);
    expect(view.usuarios.find(item=>item.id==='peer')).not.toHaveProperty('d4ActionRestrictions');
    expect(publicUser(restricted).d4ActionRestrictions).toEqual([D4_ACTION.READ_MEASUREMENT,D4_ACTION.READ_INVOICE]);
    expect(projectChangedSectionsPatch({medicoes:[],notasFiscais:[]},data,restricted)).toMatchObject({medicoes:[],notasFiscais:[]});
    expect(projectDataForUser(data,{...restricted,role:'admin'}).notasFiscais).toEqual([]);
    expect(data.notasFiscais).toHaveLength(2);
  });

  it('exige administrador geral para alterar a restrição e bloqueia aprovação pelo salvamento legado',()=>{
    const before={...fixture,usuarios:[finance]};
    const after={...before,usuarios:[restrict(finance,D4_ACTION.APPROVE_INVOICE)]};
    expect(authorizeSectionChanges({role:'admin'},{usuarios:after.usuarios},{before,after})).toMatch(/editor autorizado/);
    expect(authorizeSectionChanges({role:'admin',obraId:'a'},{usuarios:after.usuarios},{before,after})).toMatch(/administrador da empresa/);
    expect(authorizeSectionChanges(finance,{usuarios:after.usuarios},{before,after})).toMatch(/administrador da empresa/);
    const approved={...after,notasFiscais:[{...after.notasFiscais[0],status:'aprovada'}]};
    expect(authorizeSectionChanges(finance,{notasFiscais:approved.notasFiscais},{before:after,after:approved})).toMatch(/restrição/);
  });

  it('preserva os fatos protegidos no salvamento legado e deixa salvar dados descritivos',()=>{
    const actor=restrict({role:'admin'},D4_ACTION.REVERSE_RECEIPT,D4_ACTION.REGISTER_PAYMENT,D4_ACTION.UNLINK_PAYMENT);
    const cases=[
      ['medicoes',[{...fixture.medicoes[0],valorRecebido:10,recebido:true}]],
      ['notasFiscais',[{...fixture.notasFiscais[0],pagamentos:[{id:'p',valor:10}]}]],
      ['transacoes',fixture.transacoes.map(item=>item.id==='linked-invoice'?{...item,status:'pendente',vinculo:null}:item)],
    ];
    for(const [key,records] of cases){
      expect(authorizeSectionChanges(actor,{[key]:records},{before:fixture,after:{...fixture,[key]:records}})).toMatch(/comando autorizado/);
    }
    const descricao=fixture.medicoes.map(item=>({...item,descricao:'Descrição conferida'}));
    expect(authorizeSectionChanges(actor,{medicoes:descricao},{before:fixture,after:{...fixture,medicoes:descricao}})).toBe('');
  });
});
