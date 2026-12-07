import { describe,expect,it } from "vitest";
import { RECONCILIATION_COMMAND } from "./reconciliation-command.js";
import { authorizeReconciliationCommand } from "./reconciliation-policy.js";
import { applyReconciliationCommand } from "./reconciliation-command.js";

const data={
  obras:[{id:"o1"},{id:"o2"}],
  employees:[{id:"e1",obra:"o1"}],
  titulosFolha:[{id:"f1",employeeId:"e1"}],
  transacoes:[{id:"pix",valor:-1000,status:"pendente"},{id:"entrada",valor:1000,status:"pendente"}],
};
const rh={id:"rh",role:"rh"};

describe("política de conciliação do RH",()=>{
  it("permite pagamento de mão de obra vinculado a funcionário e obra",()=>{
    const result=authorizeReconciliationCommand(data,{
      type:RECONCILIATION_COMMAND.CONFIRM_ALLOCATION,
      payload:{transactionId:"pix",worker:{employeeId:"e1"},allocations:[{destination:"obra",obraId:"o1",category:"mao_obra",value:1000}]},
    },rh);
    expect(result).toEqual({ok:true});
  });

  it("bloqueia entrada, despesa empresarial e obra fora do escopo",()=>{
    expect(authorizeReconciliationCommand(data,{
      type:RECONCILIATION_COMMAND.CONFIRM_ALLOCATION,
      payload:{transactionId:"entrada",worker:{employeeId:"e1"},allocations:[{destination:"obra",obraId:"o1",category:"mao_obra",value:1000}]},
    },rh).ok).toBe(false);
    expect(authorizeReconciliationCommand(data,{
      type:RECONCILIATION_COMMAND.CONFIRM_ALLOCATION,
      payload:{transactionId:"pix",worker:{employeeId:"e1"},allocations:[{destination:"empresa",category:"outros",value:1000}]},
    },rh).ok).toBe(false);
    expect(authorizeReconciliationCommand(data,{
      type:RECONCILIATION_COMMAND.CONFIRM_ALLOCATION,
      payload:{transactionId:"pix",worker:{employeeId:"e1"},allocations:[{destination:"obra",obraId:"o1",category:"mao_obra",value:1000}]},
    },{...rh,obraId:"o2"}).ok).toBe(false);
  });

  it("permite títulos de folha e nega fornecedores e estornos",()=>{
    expect(authorizeReconciliationCommand(data,{
      type:RECONCILIATION_COMMAND.CONFIRM_PAYMENT,payload:{transactionId:"pix",targetType:"tituloFolha",targetId:"f1"},
    },rh).ok).toBe(true);
    expect(authorizeReconciliationCommand(data,{
      type:RECONCILIATION_COMMAND.CONFIRM_PAYMENT,payload:{transactionId:"pix",targetType:"pedido",targetId:"p1"},
    },rh).ok).toBe(false);
    expect(authorizeReconciliationCommand(data,{
      type:RECONCILIATION_COMMAND.CONFIRM_REVERSAL,payload:{transactionId:"pix"},
    },rh).ok).toBe(false);
  });
});

describe('permissões e escopo financeiro da conciliação',()=>{
  const finance={id:'fin',role:'financeiro'};
  const fixture={...data,medicoes:[
    {id:'med1',obraId:'o1',valorPrevisto:1000}, {id:'med2',obraId:'o2',valorPrevisto:1000},
  ],transacoes:[{...data.transacoes[1],obraId:'o1'}, {...data.transacoes[0],obraId:'o2'}]};
  const receipt={type:RECONCILIATION_COMMAND.CONFIRM_RECEIPT,payload:{transactionId:'entrada',targetType:'medicao',targetId:'med1'}};

  it('nega perfil sem aba Conciliação, inclusive revogação no cadastro atual',()=>{
    expect(authorizeReconciliationCommand(fixture,receipt,{...finance,accessTabs:['fin','medicoes']})).toMatchObject({ok:false});
    expect(authorizeReconciliationCommand({...fixture,usuarios:[{...finance,accessTabs:['fin']}]},receipt,finance)).toMatchObject({ok:false});
    expect(authorizeReconciliationCommand(fixture,receipt,{...finance,active:false})).toMatchObject({ok:false});
    expect(authorizeReconciliationCommand(fixture,receipt,finance)).toEqual({ok:true});
  });

  it('recusa uma sessão cujo papel diverge do cadastro atual mesmo com a aba disponível',()=>{
    const scoped={...finance,obraId:'o1'};
    const current={...scoped,role:'rh'};
    expect(authorizeReconciliationCommand({...fixture,usuarios:[current]},receipt,scoped))
      .toMatchObject({ok:false,error:expect.stringContaining('perfil mudou')});
  });

  it('impede a baixa de medição de outra obra mesmo com o banco e a obra de destino declarada na sua obra',()=>{
    const user={...finance,obraId:'o1'};
    expect(authorizeReconciliationCommand(fixture,receipt,user)).toEqual({ok:true});
    const other={...receipt,payload:{...receipt.payload,targetId:'med2',targetObraId:'o1'}};
    expect(authorizeReconciliationCommand(fixture,other,user)).toMatchObject({ok:false});
    expect(authorizeReconciliationCommand(fixture,receipt,{...finance,obraId:'o2'})).toMatchObject({ok:false});
    expect(applyReconciliationCommand(fixture,receipt,user).resumo.ok).toBe(true);
    expect(fixture.medicoes[0].recebimentos).toBeUndefined();
  });

  it('confere todas as destinações e a outra ponta da transferência',()=>{
    const user={...finance,obraId:'o1'};
    const allocate={type:RECONCILIATION_COMMAND.CONFIRM_ALLOCATION,payload:{transactionId:'entrada',allocations:[
      {destination:'obra',obraId:'o1'},{destination:'obra',obraId:'o2'},
    ]}};
    expect(authorizeReconciliationCommand(fixture,allocate,user)).toMatchObject({ok:false});
    expect(authorizeReconciliationCommand(fixture,{...allocate,payload:{...allocate.payload,allocations:[{destination:'empresa'}]}},user)).toMatchObject({ok:false});
    expect(authorizeReconciliationCommand(fixture,{type:RECONCILIATION_COMMAND.CONFIRM_TRANSFER,
      payload:{transactionId:'entrada',counterpartyTransactionId:'pix'}},user)).toMatchObject({ok:false});
  });
});
