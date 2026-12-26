import { describe, expect, it } from "vitest";
import { OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { validateOperationalCommandScope, operationalIdempotencyKey } from "./operational-command-policy.js";
import { authorizeOperationalCommand } from "./command-role-policy.js";

describe("escopo servidor de comandos operacionais",()=>{
  const data={
    medicoesObra:[{id:"m-a",obraId:"obra-a"}],rdos:[{id:"r-a",obraId:"obra-a"}],pedidos:[{id:"p-a",obraId:"obra-a"}],progressRecords:[{id:"av-a",obraId:"obra-a"}],weeklyCommitments:[{id:"c-a",obraId:"obra-a"}],qualidadeRegistros:[{id:"q-a",obraId:"obra-a"}],lookaheadWindows:[{id:"la-a",obraId:"obra-a"}],
    payments:[{id:"rec-a",obraId:"obra-a"}],medicoes:[{id:"med-a",obraId:"obra-a"}],
    caixaObra:[{id:"cx-a",obraId:"obra-a",version:1}],
    equipamentos:[{id:"eq-a",obraAtualId:"obra-a"},{id:"eq-b",obraAtualId:"obra-b"}],
    locacoesEquip:[{id:"loc-a",obraId:"obra-a",equipamentoId:"eq-a"}],
    equipmentUnavailability:[{id:"res-a",equipmentId:"eq-a",workId:"obra-a",type:"reservation"}],
    terceirizados:[{id:"terc-a",obraId:"obra-a"},{id:"terc-b",obraId:"obra-b"}],
    medicoesTerc:[{id:"mt-a",tercId:"terc-a",obraId:"obra-a",version:1}],
    pagsTerceiros:[{id:"pt-a",tercId:"terc-a",obraId:"obra-a",version:1}],
    notasFiscais:[{id:"nf-a",obraId:"obra-a",version:1}],
    employees:[{id:"emp-a",obra:"obra-a"},{id:"emp-admin",obra:"",workArea:"administrativo"}],
    advances:[{id:"adv-a",empId:"emp-a",version:1}],
    rescisoes:[{id:"resc-a",obraId:"obra-a",version:1}],
  };
  const user={id:"u-1",role:"engenheiro",obraId:"obra-a"};
  it("reserva a migração do cadastro físico de equipamentos ao administrador",()=>{
    const command={type:OPERATIONAL_COMMAND.EQUIPMENT_REGISTRY_MIGRATED,payload:{}};
    expect(validateOperationalCommandScope({user:{role:"admin"},data,command})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user,data,command})).toMatchObject({ok:false});
    const classification={type:OPERATIONAL_COMMAND.EQUIPMENT_REGISTRY_CLASSIFIED,payload:{equipmentId:"eq-a",kind:"lot"}};
    expect(validateOperationalCommandScope({user:{role:"admin"},data,command:classification})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user:{role:"financeiro"},data,command:classification})).toMatchObject({ok:false});
  });

  it("aceita somente a obra atribuída em criação e cancelamento de medição",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,payload:{measurement:{obraId:"obra-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,payload:{measurement:{obraId:"obra-b"}}}})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED,payload:{measurementId:"m-a"}}})).toMatchObject({ok:true});
  });
  it("não deixa usar identificador de outra obra para RDO ou recebimento",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.FIELD_REPORT_CANCELLED,payload:{reportId:"r-a"}}})).toMatchObject({ok:true});
    expect(validateOperationalCommandScope({user,data:{...data,pedidos:[{id:"p-b",obraId:"obra-b"}]},command:{type:OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,payload:{pedidoId:"p-b"}}})).toMatchObject({ok:false});
  });
  it("reserva a reabertura do RDO ao administrador",()=>{
    const command={type:OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED,payload:{reportId:"r-a"}};
    expect(validateOperationalCommandScope({user,data,command})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user:{role:"admin"},data,command})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("trata fornecedor como cadastro corporativo e restringe os perfis",()=>{
    const command={type:OPERATIONAL_COMMAND.SUPPLIER_SAVED,payload:{supplier:{id:"f-1",nome:"Fornecedor"}}};
    expect(validateOperationalCommandScope({user:{role:"compras"},data,command})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user:{role:"financeiro"},data,command})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user,data,command})).toMatchObject({ok:false});
  });
  it("permite catálogo de insumos aos perfis operacionais autorizados",()=>{
    const command={type:OPERATIONAL_COMMAND.MATERIAL_SAVED,payload:{material:{id:"m-1",descricao:"Aço"}}};
    expect(validateOperationalCommandScope({user,data,command})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user:{role:"compras"},data,command})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user:{role:"financeiro"},data,command})).toMatchObject({ok:false});
  });
  it("protege criação e cancelamento de reservas pelo escopo da obra",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RESERVATION_SAVED,payload:{unavailability:{id:"res-new",equipmentId:"eq-a",workId:"obra-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RESERVATION_SAVED,payload:{unavailability:{id:"res-new",equipmentId:"eq-b",workId:"obra-b"}}}})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RESERVATION_CANCELLED,payload:{unavailabilityId:"res-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("protege criação e estorno de recebimento manual pelo escopo da obra",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.MANUAL_RECEIPT_CREATED,payload:{receipt:{obraId:"obra-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.MANUAL_RECEIPT_CREATED,payload:{receipt:{obraId:"obra-b"}}}})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.MANUAL_RECEIPT_REVERSED,payload:{receiptId:"rec-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("protege todos os comandos de medição financeira pelo escopo da obra",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,payload:{measurement:{obraId:"obra-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENTS_GENERATED,payload:{obraId:"obra-b"}}})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_CANCELLED,payload:{measurementId:"med-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user:{...user,role:"financeiro"},data,command:{type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED,payload:{changes:[{measurementId:"med-a"}]}}})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("exige acesso a Medições a faturar para alterar os recebimentos de uma parcela da própria obra",()=>{
    const finance={role:"financeiro",obraId:"obra-a"};
    const command={type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED,payload:{changes:[{measurementId:"med-a"}]}};
    expect(validateOperationalCommandScope({user:{...finance,accessTabs:["fin","dre"]},data,command})).toMatchObject({ok:false,error:"Seu perfil não tem acesso a Medições a faturar."});
    expect(validateOperationalCommandScope({user:{...finance,accessTabs:["medicoes"]},data,command})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("liberar anexo de nota ao cliente fica na obra de quem administra; o administrador geral libera em qualquer uma",()=>{
    const command={type:OPERATIONAL_COMMAND.INVOICE_DOCUMENT_PUBLICATION_SET,payload:{invoiceId:"nf-a",documentId:"d-1",publish:true}};
    expect(validateOperationalCommandScope({user:{role:"admin"},data,command})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user:{role:"admin",obraId:"obra-a"},data,command})).toMatchObject({ok:true});
    expect(validateOperationalCommandScope({user:{role:"admin",obraId:"obra-b"},data,command})).toMatchObject({ok:false});
  });
  it("protege o estorno da nota com o mesmo acesso da baixa e mantém o estorno de pedido em Compras",()=>{
    const note={type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_REVERSED,payload:{targetType:"nota",targetId:"nf-a"}};
    const order={...note,payload:{targetType:"pedido",targetId:"p-a"}};
    const finance={role:"financeiro",obraId:"obra-a"};
    const buyer={role:"compras",obraId:"obra-a"};
    expect(validateOperationalCommandScope({user:finance,data,command:note})).toMatchObject({ok:true,obraId:"obra-a"});
    for(const forbidden of [{...finance,accessTabs:["dre"]},{...finance,obraId:"obra-b"},buyer]){
      expect(validateOperationalCommandScope({user:forbidden,data,command:note})).toMatchObject({ok:false});
    }
    expect(validateOperationalCommandScope({user:buyer,data,command:order})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("vincula a ativação comercial à obra informada no comando",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.COMMERCIAL_CONTRACT_ACTIVATED,payload:{obraId:"obra-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.COMMERCIAL_CONTRACT_ACTIVATED,payload:{obraId:"obra-b"}}})).toMatchObject({ok:false});
  });
  it("autoriza Suprimentos a lançar e cancelar despesas manuais dentro do seu escopo",()=>{
    const buyer={role:"compras",obraId:"obra-a"};
    const expenseData={...data,obras:[{id:"obra-a"},{id:"obra-b"}],outrasDesp:[{id:"d-a",obraId:"obra-a"}]};
    const commands=[
      {type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,payload:{expense:{obraId:"obra-a"}}},
      {type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CANCELLED,payload:{expenseId:"d-a"}},
    ];
    for(const command of commands){
      const {type}=command;
      expect(authorizeOperationalCommand(type,"compras")).toEqual({ok:true});
      expect(authorizeOperationalCommand(type,"financeiro")).toEqual({ok:true});
      expect(authorizeOperationalCommand(type,"admin")).toEqual({ok:true});
      expect(authorizeOperationalCommand(type,"engenheiro")).toMatchObject({ok:false,status:403});
      expect(validateOperationalCommandScope({user:buyer,data:expenseData,command})).toMatchObject({ok:true,obraId:"obra-a"});
      for(const blocked of [{...buyer,obraId:"obra-b"},{...buyer,accessTabs:["cmp"]},{...buyer,active:false}]){
        expect(validateOperationalCommandScope({user:blocked,data:expenseData,command})).toMatchObject({ok:false});
      }
    }
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.COMPANY_EXPENSE_SAVED,"compras")).toMatchObject({ok:false,status:403});
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.PURCHASE_ORDER_SAVED,"compras")).toEqual({ok:true});
  });
  it("protege despesas por obra e reserva despesas corporativas ao financeiro",()=>{
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
      payload:{expense:{obraId:"obra-a"}},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
      payload:{expense:{obraId:"obra-b"}},
    }})).toMatchObject({ok:false});
    const companyCommand={
      type:OPERATIONAL_COMMAND.COMPANY_EXPENSE_SAVED,
      payload:{expense:{id:"c-1"}},
    };
    expect(validateOperationalCommandScope({user,data,command:companyCommand})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({
      user:{id:"fin",role:"financeiro"},data,command:companyCommand,
    })).toMatchObject({ok:true,scope:"company"});
  });
  it("mantém criação e cancelamento do caixa dentro da obra atribuída",()=>{
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.WORK_CASH_MOVEMENT_CREATED,
      payload:{movement:{obraId:"obra-a"}},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.WORK_CASH_MOVEMENT_CREATED,
      payload:{movement:{obraId:"obra-b"}},
    }})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.WORK_CASH_MOVEMENT_CANCELLED,
      payload:{movementId:"cx-a"},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("protege pagamentos de obrigações pelo vínculo autoritativo da obra",()=>{
    const finance={...user,role:'financeiro'};
    expect(validateOperationalCommandScope({user:finance,data,command:{
      type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,
      payload:{targetType:"pedido",targetId:"p-a"},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user:finance,data:{...data,pedidos:[{id:"p-b",obraId:"obra-b"}]},command:{
      type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_REVERSED,
      payload:{targetType:"pedido",targetId:"p-b",paymentId:"pg-1"},
    }})).toMatchObject({ok:false});
  });
  it("só deixa anexar comprovante quem pode registrar a baixa daquela obrigação",()=>{
    const attach=targetType=>({type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED,
      payload:{targetType,targetId:targetType==="nota"?"nf-a":"p-a",paymentId:"pg-1"}});
    const finance={...user,role:"financeiro"},purchasing={...user,role:"compras"};
    expect(validateOperationalCommandScope({user:finance,data,command:attach("nota")})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user:purchasing,data,command:attach("pedido")})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user:purchasing,data,command:attach("nota")}).ok).toBe(false);
    // O espelho no pedido de uma baixa de nota exige a permissão da nota.
    const mirrored={...data,pedidos:data.pedidos.map(order=>order.id==="p-a"?{...order,pagamentos:[{id:"pg-1",notaFiscalId:"nf-a"}]}:order)};
    expect(validateOperationalCommandScope({user:purchasing,data:mirrored,command:attach("pedido")}).ok).toBe(false);
    expect(validateOperationalCommandScope({user:finance,data:mirrored,command:attach("pedido")}).ok).toBe(true);
    expect(validateOperationalCommandScope({user:{...finance,obraId:"obra-b"},data,command:attach("pedido")}).ok).toBe(false);
    expect(validateOperationalCommandScope({user:{...finance,accessTabs:["rh"]},data,command:attach("pedido")}).ok).toBe(false);
    expect(validateOperationalCommandScope({user,data,command:attach("pedido")}).ok).toBe(false);
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED,"engenheiro")).toMatchObject({ok:false,status:403});
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED,"compras").ok).toBe(true);
  });
  it("separa aprovação fiscal e baixa pelas abas, perfil e obra",()=>{
    const approve={type:OPERATIONAL_COMMAND.INVOICE_APPROVED,payload:{invoiceId:"nf-a"}};
    const pay={type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,payload:{targetType:"nota",targetId:"nf-a"}};
    const buy={...pay,payload:{targetType:"pedido",targetId:"p-a"}};
    const finance={...user,role:"financeiro"};
    const purchasing={...user,role:"compras"};
    for(const command of [approve,pay]){
      expect(validateOperationalCommandScope({user:finance,data,command}).ok).toBe(true);
      expect(validateOperationalCommandScope({user:purchasing,data,command}).ok).toBe(false);
      expect(validateOperationalCommandScope({user:{...finance,accessTabs:["cmp"]},data,command}).ok).toBe(false);
      expect(validateOperationalCommandScope({user:{...finance,obraId:"obra-b"},data,command}).ok).toBe(false);
    }
    expect(validateOperationalCommandScope({user:purchasing,data,command:buy}).ok).toBe(true);
    expect(validateOperationalCommandScope({user:{...purchasing,accessTabs:[]},data,command:buy}).ok).toBe(false);
  });
  it("protege o cancelamento integral da compra pelo pedido autoritativo",()=>{
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.PURCHASE_CANCELLED,payload:{orderId:"p-a"},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({
      user,data:{...data,pedidos:[{id:"p-b",obraId:"obra-b"}]},
      command:{type:OPERATIONAL_COMMAND.PURCHASE_CANCELLED,payload:{orderId:"p-b"}},
    })).toMatchObject({ok:false});
  });
  it("reserva os comandos de transações bancárias ao financeiro corporativo",()=>{
    const command={
      type:OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IGNORED,
      payload:{targets:[{id:"tx-1",expectedVersion:0}]},
    };
    expect(validateOperationalCommandScope({user,data,command}))
      .toMatchObject({ok:false});
    expect(validateOperationalCommandScope({
      user:{id:"fin",role:"financeiro",obraId:"obra-a"},data,command,
    })).toMatchObject({ok:true,scope:"company",obraId:""});
    expect(validateOperationalCommandScope({
      user:{id:"admin",role:"admin"},data,
      command:{type:OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED,payload:{}},
    })).toMatchObject({ok:true,scope:"company"});
  });
  it("protege medições e pagamentos de terceiros pela obra autoritativa",()=>{
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.THIRD_PARTY_MEASUREMENT_RECORDED,
      payload:{measurement:{tercId:"terc-a"}},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.THIRD_PARTY_MEASUREMENT_RECORDED,
      payload:{measurement:{tercId:"terc-b"}},
    }})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.THIRD_PARTY_MEASUREMENT_CANCELLED,
      payload:{measurementId:"mt-a"},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{
      type:OPERATIONAL_COMMAND.THIRD_PARTY_PAYMENT_REVERSED,
      payload:{paymentId:"pt-a"},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("protege criação, edição e aprovação fiscal pela obra autoritativa",()=>{
    const finance={...user,role:'financeiro'};
    expect(validateOperationalCommandScope({user:finance,data,command:{
      type:OPERATIONAL_COMMAND.INVOICE_SAVED,
      payload:{invoice:{id:"nf-new",obraId:"obra-a"}},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user:finance,data,command:{
      type:OPERATIONAL_COMMAND.INVOICE_SAVED,
      payload:{invoice:{id:"nf-new",obraId:"obra-b"}},
    }})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user:finance,data,command:{
      type:OPERATIONAL_COMMAND.INVOICE_APPROVED,
      payload:{invoiceId:"nf-a"},
    }})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("protege rescisões pela obra do funcionário e permite lançamento manual ao RH",()=>{
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,
      command:{
        type:OPERATIONAL_COMMAND.PAYROLL_RESCISSION_CREATED,
        payload:{rescission:{empId:"emp-a"}},
      },
    })).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,
      command:{
        type:OPERATIONAL_COMMAND.PAYROLL_RESCISSION_CREATED,
        payload:{rescission:{empName:"Cadastro manual"}},
      },
    })).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,
      command:{
        type:OPERATIONAL_COMMAND.PAYROLL_RESCISSION_CANCELLED,
        payload:{rescissionId:"resc-a"},
      },
    })).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("reserva cadastro e movimentação de funcionários ao RH e administrador",()=>{
    const command={
      type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
      payload:{employee:{id:"emp-a",obra:"obra-a"}},
    };
    expect(validateOperationalCommandScope({user,data,command}))
      .toMatchObject({ok:false});
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,command,
    })).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({
      user:{id:"admin",role:"admin"},data,
      command:{...command,payload:{employee:{id:"emp-novo",obra:""}}},
    })).toMatchObject({ok:true,scope:"company"});
  });
  it("permite ao RH adiantamento de campo e administrativo, mas bloqueia outros perfis",()=>{
    const fieldCommand={
      type:OPERATIONAL_COMMAND.PAYROLL_ADVANCE_CREATED,
      payload:{advance:{id:"adv-new",empId:"emp-a"}},
    };
    const adminCommand={
      type:OPERATIONAL_COMMAND.PAYROLL_ADVANCE_CREATED,
      payload:{advance:{id:"adv-admin",empId:"emp-admin"}},
    };
    expect(validateOperationalCommandScope({user,data,command:fieldCommand})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,command:fieldCommand,
    })).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,command:adminCommand,
    })).toMatchObject({ok:true,scope:"company",obraId:""});
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,
      command:{type:OPERATIONAL_COMMAND.PAYROLL_ADVANCE_CANCELLED,payload:{advanceId:"adv-a"}},
    })).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("reserva configurações corporativas ao administrador",()=>{
    const command={
      type:OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED,
      payload:{config:{companyName:"ARCD"}},
    };
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,command,
    })).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({
      user:{id:"admin",role:"admin"},data,command,
    })).toMatchObject({ok:true,scope:"company",obraId:""});
  });
  it("reserva cadastro e exclusão de obras ao administrador",()=>{
    const save={
      type:OPERATIONAL_COMMAND.PROJECT_SAVED,
      payload:{project:{id:"obra-a",name:"B2-04"}},
    };
    const remove={
      type:OPERATIONAL_COMMAND.PROJECT_DELETED,
      payload:{projectId:"obra-a"},
    };
    expect(validateOperationalCommandScope({
      user:{id:"rh",role:"rh"},data,command:save,
    })).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({
      user:{id:"admin",role:"admin"},data,command:save,
    })).toMatchObject({ok:true,scope:"company",obraId:"obra-a"});
    expect(validateOperationalCommandScope({
      user:{id:"admin",role:"admin"},data,command:remove,
    })).toMatchObject({ok:true,scope:"company",obraId:"obra-a"});
  });
  it("libera à engenharia a edição de obra existente do seu escopo",()=>{
    const type=OPERATIONAL_COMMAND.PROJECT_SAVED;
    const edit=id=>({type,payload:{project:{id,name:"B2-04"}}});
    const comObras={...data,obras:[{id:"obra-a"},{id:"obra-b"}]};
    expect(authorizeOperationalCommand(type,"engenheiro")).toEqual({ok:true});
    expect(authorizeOperationalCommand(type,"rh")).toMatchObject({ok:false,status:403});
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.PROJECT_DELETED,"engenheiro")).toMatchObject({ok:false,status:403});
    expect(validateOperationalCommandScope({user,data:comObras,command:edit("obra-a")})).toMatchObject({ok:true,scope:"work",obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data:comObras,command:edit("obra-b")})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user:{id:"u-2",role:"engenheiro"},data:comObras,command:edit("obra-nova")})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.PROJECT_DELETED,payload:{projectId:"obra-a"}}})).toMatchObject({ok:false});
  });
  it("mantém o avanço físico dentro da obra atribuída",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,payload:{record:{obraId:"obra-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,payload:{record:{obraId:"obra-b"}}}})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.PROGRESS_RECORD_CANCELLED,payload:{recordId:"av-a"}}})).toMatchObject({ok:true});
  });
  it("reserva a remoção da capa ao mesmo perfil que edita a obra",()=>{
    const type=OPERATIONAL_COMMAND.PROJECT_COVER_REMOVED;
    const command={type,payload:{projectId:"obra-a",expectedCover:"capa-confirmada"}};
    expect(authorizeOperationalCommand(type,"engenheiro")).toMatchObject({ok:false,status:403});
    expect(validateOperationalCommandScope({user,data,command})).toMatchObject({ok:false});
    expect(authorizeOperationalCommand(type,"admin")).toEqual({ok:true});
    expect(validateOperationalCommandScope({user:{role:"admin"},data,command})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("mantém a conclusão do compromisso dentro da obra atribuída",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_COMPLETED,payload:{commitmentId:"c-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_CREATED,payload:{commitment:{obraId:"obra-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
  });
  it("não permite inspecionar ou gerar ficha fora da obra atribuída",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.QUALITY_ITEM_INSPECTED,payload:{recordId:"q-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data:{...data,qualidadeRegistros:[{id:"q-b",obraId:"obra-b"}]},command:{type:OPERATIONAL_COMMAND.QUALITY_RECORD_RELEASED,payload:{recordId:"q-b"}}})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.QUALITY_PLAN_GENERATED,payload:{records:[{obraId:"obra-b"}]}}})).toMatchObject({ok:false});
  });
  it("mantém APR e permissão de trabalho no escopo da obra",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED,payload:{analysis:{obraId:"obra-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.SAFETY_WORK_PERMIT_SAVED,payload:{permit:{obraId:"obra-b"}}}})).toMatchObject({ok:false});
  });
  it("não deixa alterar o Lookahead de outra obra",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.LOOKAHEAD_CREATED,payload:{lookahead:{obraId:"obra-a"}}}})).toMatchObject({ok:true});
    expect(validateOperationalCommandScope({user,data:{...data,lookaheadWindows:[{id:"la-b",obraId:"obra-b"}]},command:{type:OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_ADDED,payload:{lookaheadId:"la-b"}}})).toMatchObject({ok:false});
  });
  it("protege locação, manutenção e transferência pelo escopo da obra",()=>{
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_SAVED,payload:{rental:{obraId:"obra-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CLOSED,payload:{rentalId:"loc-a"}}})).toMatchObject({ok:true});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_TRANSITIONED,payload:{rentalId:"loc-a",nextState:"pickup_requested"}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CHECKPOINT_RECORDED,payload:{rentalId:"loc-a",checkpoint:{type:"separation"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_AMENDED,payload:{rentalId:"loc-a",amendment:{type:"extension"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_UNIT_REPLACED,payload:{rentalId:"loc-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CHARGE_ITEM_SAVED,payload:{chargeItem:{rentalId:"loc-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CHARGE_MEASURED,payload:{rentalId:"loc-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_ISSUED,payload:{invoice:{rentalId:"loc-a"}}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data:{...data,rentalInvoices:[{id:"inv-a",workId:"obra-a"}]},command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_RECEIPT_LINKED,payload:{invoiceId:"inv-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_MAINTENANCE_SAVED,payload:{maintenance:{equipamentoId:"eq-a"}}}})).toMatchObject({ok:true});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_SAVED,payload:{equipment:{obraAtualId:"obra-b"}}}})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_TRANSFERRED,payload:{transfer:{equipamentoId:"eq-b",paraObraId:"obra-a"}}}})).toMatchObject({ok:false});
  });
  it("resolve o local de cliente via rentalSiteReferences nos comandos de cobrança e desconto",()=>{
    const site="rental-site:arcd:rx7uzocuy5dj";
    const clientData={
      ...data,
      locacoesEquip:[...data.locacoesEquip,{id:"loc-cli",obraId:"",rentalSiteReferences:{obraId:site}}],
      rentalInvoices:[{id:"inv-cli",rentalId:"loc-cli",workId:"",rentalSiteReferences:{workId:site}}],
    };
    const finGeral={id:"fin-1",role:"financeiro",obraId:""};
    const finObraA={id:"fin-2",role:"financeiro",obraId:"obra-a"};
    expect(validateOperationalCommandScope({user:finGeral,data:clientData,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CHARGE_ITEM_SAVED,payload:{chargeItem:{rentalId:"loc-cli"}}}})).toMatchObject({ok:true,obraId:site});
    expect(validateOperationalCommandScope({user:finGeral,data:clientData,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CHARGE_MEASURED,payload:{rentalId:"loc-cli"}}})).toMatchObject({ok:true,obraId:site});
    expect(validateOperationalCommandScope({user:finGeral,data:clientData,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_ISSUED,payload:{invoice:{rentalId:"loc-cli"}}}})).toMatchObject({ok:true,obraId:site});
    expect(validateOperationalCommandScope({user:finGeral,data:clientData,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_DISCOUNT_REVISED,payload:{invoiceId:"inv-cli"}}})).toMatchObject({ok:true,obraId:site,scope:"work"});
    expect(validateOperationalCommandScope({user:finObraA,data:clientData,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_DISCOUNT_REVISED,payload:{invoiceId:"inv-cli"}}})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user:finGeral,data:clientData,command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_RECEIPT_LINKED,payload:{invoiceId:"inv-cli"}}})).toMatchObject({ok:true,obraId:site});
  });
  it("impede burlar o escopo de obra em EQUIPMENT_RENTAL_SAVED enviando workId da própria obra junto com obraId de outra",()=>{
    expect(validateOperationalCommandScope({
      user,
      data,
      command:{type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_SAVED,payload:{rental:{id:"loc-x",obraId:"obra-b",workId:"obra-a"}}},
    })).toMatchObject({ok:false});
  });
  it("valida a obra gravada e a obra de destino ao editar uma locação existente em EQUIPMENT_RENTAL_SAVED",()=>{
    const site="rental-site:arcd:rx7uzocuy5dj";
    const multiData={
      ...data,
      locacoesEquip:[
        ...data.locacoesEquip,
        {id:"loc-b",obraId:"obra-b",equipamentoId:"eq-b"},
        {id:"loc-cli",obraId:"",rentalSiteReferences:{obraId:site},equipamentoId:"eq-b"},
      ],
    };
    const save=rental=>({type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_SAVED,payload:{rental}});
    // Usuário restrito à obra-a tentando editar locação da obra-b fingindo obra-a.
    expect(validateOperationalCommandScope({user,data:multiData,command:save({id:"loc-b",obraId:"obra-a"})})).toMatchObject({ok:false});
    // Usuário restrito à obra-a tentando editar locação de obra de cliente fingindo obra-a.
    expect(validateOperationalCommandScope({user,data:multiData,command:save({id:"loc-cli",obraId:"obra-a"})})).toMatchObject({ok:false});
    // Usuário restrito à obra-a tentando mover locação da obra-a para obra-b ou para obra de cliente.
    expect(validateOperationalCommandScope({user,data:multiData,command:save({id:"loc-a",obraId:"obra-b"})})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user,data:multiData,command:save({id:"loc-a",obraId:site})})).toMatchObject({ok:false});
    // A tela reenvia a referência antiga de uma locação que já esteve em obra de cliente.
    // O comando descarta esses dois campos; a obra gravada e a de destino é que valem.
    expect(validateOperationalCommandScope({user,data:multiData,command:save({id:"loc-a",obraId:"obra-a",workId:"obra-b"})})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data:multiData,command:save({id:"loc-a",obraId:"obra-a",rentalSiteReferences:{obraId:site}})})).toMatchObject({ok:true,obraId:"obra-a"});
    expect(validateOperationalCommandScope({user,data:multiData,command:save({id:"loc-b",obraId:"obra-a",workId:"obra-a"})})).toMatchObject({ok:false});
    // Usuário restrito à obra-a editando locação da própria obra-a.
    expect(validateOperationalCommandScope({user,data:multiData,command:save({id:"loc-a",obraId:"obra-a"})})).toMatchObject({ok:true,obraId:"obra-a"});
    // Administrador sem obraId editando e transferindo entre obras.
    const admin={id:"adm",role:"admin",obraId:""};
    expect(validateOperationalCommandScope({user:admin,data:multiData,command:save({id:"loc-b",obraId:"obra-b"})})).toMatchObject({ok:true,obraId:"obra-b"});
    expect(validateOperationalCommandScope({user:admin,data:multiData,command:save({id:"loc-a",obraId:"obra-b"})})).toMatchObject({ok:true,obraId:"obra-a"});
    // Financeiro geral sem obraId editando locação de obra de cliente.
    const finGeral={id:"fin",role:"financeiro",obraId:""};
    expect(validateOperationalCommandScope({user:finGeral,data:multiData,command:save({id:"loc-cli",obraId:site})})).toMatchObject({ok:true,obraId:site});
  });
  it("trata patrimônio como empresa e bloqueia operador restrito a obra",()=>{
    const command={type:OPERATIONAL_COMMAND.ASSET_SAVED,payload:{asset:{id:"a1",name:"Notebook"}}};
    expect(validateOperationalCommandScope({user:{role:"admin",obraId:"obra-a"},data,command})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user:{role:"financeiro",obraId:""},data,command})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user:{role:"compras",obraId:""},data,command})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user:{role:"financeiro",obraId:"obra-a"},data,command})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user:{role:"engenheiro",obraId:""},data,command})).toMatchObject({ok:false});
  });

  it("permite cadastro corporativo apenas para perfil sem restrição de obra",()=>{
    const companyCommand={type:OPERATIONAL_COMMAND.EQUIPMENT_SAVED,payload:{equipment:{obraAtualId:""}}};
    expect(validateOperationalCommandScope({user,data,command:companyCommand})).toMatchObject({ok:false});
    expect(validateOperationalCommandScope({user:{id:"admin",role:"admin"},data,command:companyCommand})).toMatchObject({ok:true,scope:"company"});
    expect(validateOperationalCommandScope({user:{id:"fin",role:"financeiro"},data,command:companyCommand})).toMatchObject({ok:true,scope:"company"});
  });
  describe("conferência, licenciamento e estoque",()=>{
    const extra={
      ...data,
      conferencias:[{id:"conf-a",obraId:"obra-a",version:1},{id:"conf-b",obraId:"obra-b",version:1}],
      movEstoque:[{id:"mov-a",obraId:"obra-a"},{id:"mov-b",obraId:"obra-b"}],
    };
    const auditor={id:"aud",role:"engenheiro_auditor",obraId:"obra-a"};
    it("resolve a obra de todos os comandos de conferência técnica",()=>{
      const create={type:OPERATIONAL_COMMAND.CONFERENCE_CREATED,payload:{conference:{id:"conf-new",obraId:"obra-a"}}};
      expect(validateOperationalCommandScope({user:auditor,data:extra,command:create})).toMatchObject({ok:true,obraId:"obra-a"});
      expect(validateOperationalCommandScope({user:auditor,data:extra,command:{...create,payload:{conference:{id:"conf-new",obraId:"obra-b"}}}})).toMatchObject({ok:false});
      for(const type of [
        OPERATIONAL_COMMAND.CONFERENCE_CANCELLED,OPERATIONAL_COMMAND.CONFERENCE_METADATA_UPDATED,
        OPERATIONAL_COMMAND.CONFERENCE_COMPLETED,OPERATIONAL_COMMAND.CONFERENCE_REOPENED,
        OPERATIONAL_COMMAND.CONFERENCE_FINDING_SAVED,OPERATIONAL_COMMAND.CONFERENCE_FINDING_CANCELLED,
        OPERATIONAL_COMMAND.CONFERENCE_FINDING_EVIDENCE_ADDED,OPERATIONAL_COMMAND.CONFERENCE_FINDING_VALIDATED,
      ]){
        expect(validateOperationalCommandScope({user:auditor,data:extra,command:{type,payload:{conferenceId:"conf-a"}}})).toMatchObject({ok:true,obraId:"obra-a"});
        expect(validateOperationalCommandScope({user:auditor,data:extra,command:{type,payload:{conferenceId:"conf-b"}}})).toMatchObject({ok:false});
        expect(validateOperationalCommandScope({user:{role:"admin"},data:extra,command:{type,payload:{conferenceId:"conf-b"}}})).toMatchObject({ok:true,obraId:"obra-b"});
      }
    });
    it("resolve a obra do checklist de licenciamento e trata condomínio como cadastro corporativo",()=>{
      const checklist={type:OPERATIONAL_COMMAND.LICENSE_CHECKLIST_SAVED,payload:{license:{id:"lic-a",obraId:"obra-a"}}};
      expect(validateOperationalCommandScope({user,data:extra,command:checklist})).toMatchObject({ok:true,obraId:"obra-a"});
      expect(validateOperationalCommandScope({user,data:extra,command:{...checklist,payload:{license:{id:"lic-b",obraId:"obra-b"}}}})).toMatchObject({ok:false});
      const condominium={type:OPERATIONAL_COMMAND.CONDOMINIUM_SAVED,payload:{condominium:{id:"cond-1",nome:"Condomínio"}}};
      expect(validateOperationalCommandScope({user,data:extra,command:condominium})).toMatchObject({ok:true,scope:"company"});
      expect(validateOperationalCommandScope({user:{role:"financeiro"},data:extra,command:condominium})).toMatchObject({ok:false});
    });
    it("resolve a obra dos movimentos de estoque e trata composições como cadastro corporativo",()=>{
      const movement={type:OPERATIONAL_COMMAND.MATERIAL_MOVEMENT_RECORDED,payload:{movement:{id:"mov-new",obraId:"obra-a"}}};
      expect(validateOperationalCommandScope({user,data:extra,command:movement})).toMatchObject({ok:true,obraId:"obra-a"});
      expect(validateOperationalCommandScope({user,data:extra,command:{...movement,payload:{movement:{id:"mov-new",obraId:"obra-b"}}}})).toMatchObject({ok:false});
      const execution={type:OPERATIONAL_COMMAND.SERVICE_EXECUTION_RECORDED,payload:{compositionId:"comp-1",obraId:"obra-a"}};
      expect(validateOperationalCommandScope({user,data:extra,command:execution})).toMatchObject({ok:true,obraId:"obra-a"});
      expect(validateOperationalCommandScope({user,data:extra,command:{...execution,payload:{compositionId:"comp-1",obraId:"obra-b"}}})).toMatchObject({ok:false});
      const reversal={type:OPERATIONAL_COMMAND.MATERIAL_MOVEMENT_REVERSED,payload:{movementId:"mov-a"}};
      expect(validateOperationalCommandScope({user,data:extra,command:reversal})).toMatchObject({ok:true,obraId:"obra-a"});
      expect(validateOperationalCommandScope({user,data:extra,command:{...reversal,payload:{movementId:"mov-b"}}})).toMatchObject({ok:false});
      for(const type of [OPERATIONAL_COMMAND.COMPOSITION_SAVED,OPERATIONAL_COMMAND.COMPOSITION_DELETED]){
        const command={type,payload:{composition:{id:"comp-1"},compositionId:"comp-1"}};
        expect(validateOperationalCommandScope({user,data:extra,command})).toMatchObject({ok:true,scope:"company"});
        expect(validateOperationalCommandScope({user:{role:"mestre"},data:extra,command})).toMatchObject({ok:false});
      }
    });
  });

  // Trava contra a classe de defeito: um domínio novo de comandos registrado
  // em OPERATIONAL_COMMAND mas esquecido na política de escopo falhava em
  // produção com "precisa estar vinculado a uma obra" em qualquer obra.
  // Um comando tem regra quando a política lê o payload/dados para achar a
  // obra ou devolve um escopo corporativo sem precisar deles.
  it("todo comando operacional registrado tem regra de escopo no servidor",()=>{
    const tracked=(target,touched)=>new Proxy(target,{get(obj,key){if(typeof key==="string")touched.add(key);return obj[key];}});
    const semRegra=[...new Set(Object.values(OPERATIONAL_COMMAND))].filter(type=>{
      const touched=new Set();
      const result=validateOperationalCommandScope({
        user:{id:"admin",role:"admin"},
        data:tracked({},touched),
        command:{type,payload:tracked({},touched)},
      });
      return !result.ok&&!touched.size;
    });
    expect(semRegra).toEqual([]);
  });
});

it('canonicaliza somente a chave historica do lote e conserva a identidade em novas tentativas',()=>{
 const id='6cbef30a-7d96-4105-b6e5-fe4bd703cf58';
 const legacy={type:'ARQUIVOS_LOTE_ADICIONADO',idempotencyKey:`files-batch:${id}`};
 const canonical=operationalIdempotencyKey(legacy);
 expect(canonical).toBe(`files-batch-${id}`);
 expect(canonical).toMatch(/^[a-zA-Z0-9_-]{16,200}$/);
 expect(operationalIdempotencyKey({...legacy,idempotencyKey:canonical})).toBe(canonical);
 expect(legacy.idempotencyKey).toBe(`files-batch:${id}`);
 for(const command of [{...legacy,type:'ARQUIVOS_DOCUMENTO_ADICIONADO'},{...legacy,idempotencyKey:'files-batch:invalid'},{...legacy,idempotencyKey:`files-batch:${id}:extra`}])expect(operationalIdempotencyKey(command)).toBe(command.idempotencyKey);
});
