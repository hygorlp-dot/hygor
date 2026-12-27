import { describe, expect, it } from "vitest";
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "./operational-commands";

const now="2026-07-25T12:00:00.000Z";
const command=(type,idempotencyKey,payload,expectedVersion)=>({type,idempotencyKey,payload,expectedVersion,now,actorId:"u-1",actorName:"Ana",actorRole:"admin"});

describe("comandos operacionais versionados",()=>{
  it("integra solicitação com insumo e fornecedor sem depender do snapshot global",()=>{
    const initial={obras:[{id:"o-1"}],materiais:[],solicitacoesCompra:[],instanciasAprovacao:[],fornecedores:[]};
    const supplier=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.SUPPLIER_SAVED,"supplier-save-1",{supplier:{id:"f-1",nome:"Serralheria"}},0));
    expect(supplier.ok).toBe(true);expect(supplier.data.fornecedores[0].version).toBe(1);
    const supplierEdited=applyOperationalCommand(supplier.data,command(OPERATIONAL_COMMAND.SUPPLIER_SAVED,"supplier-save-2",{supplier:{...supplier.data.fornecedores[0],nome:"Serralheria atualizada"}},1));
    expect(supplierEdited.ok).toBe(true);expect(supplierEdited.data.fornecedores[0]).toMatchObject({nome:"Serralheria atualizada",version:2});
    const request={id:"s-1",numero:"SC-0001",obraId:"o-1",necessidade:"2026-08-10",prioridade:"normal",itens:[{id:"i-1",materialId:"m-1",descricaoRef:"Aço",unidadeRef:"KG",unidadeCompra:"KG",fatorConversao:1,quantidade:10}]};
    const saved=applyOperationalCommand(supplierEdited.data,command(OPERATIONAL_COMMAND.PURCHASE_REQUEST_SAVED,"request-save-1",{request,catalogMaterials:[{id:"m-1",descricao:"Aço",unidade:"KG",solicitacaoOrigemId:"s-1"}]},0));
    expect(saved.ok).toBe(true);expect(saved.data.fornecedores).toHaveLength(1);expect(saved.data.materiais).toHaveLength(1);expect(saved.data.solicitacoesCompra[0].itens[0].materialId).toBe("m-1");
  });
  it("preserva duas criações rápidas em coleções diferentes",()=>{
    const initial={medicoesObra:[],rdos:[]};
    const one=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,"measurement-0001",{measurement:{id:"m-1",obraId:"o-1",data:"2026-07-25",itens:[{tarefaId:"t-1",pctConfirmado:10}]}}));
    const two=applyOperationalCommand(one.data,command(OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,"field-report-0001",{report:{id:"r-1",obraId:"o-1",data:"2026-07-25"}},0));
    expect(two.data.medicoesObra).toHaveLength(1);expect(two.data.rdos).toHaveLength(1);
  });

  it("aplica a mesma entidade em ordem e recusa versão antiga",()=>{
    const initial={rdos:[{id:"r-1",obraId:"o-1",data:"2026-07-25",version:1,descricao:"antes"}]};
    const first=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,"field-report-0002",{report:{id:"r-1",descricao:"depois"}},1));
    const stale=applyOperationalCommand(first.data,command(OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,"field-report-0003",{report:{id:"r-1",descricao:"perdido"}},1));
    expect(first.data.rdos[0]).toMatchObject({descricao:"depois",version:2});expect(stale).toMatchObject({ok:false});expect(stale.reason).toMatch(/alterado/);
  });

  it("trata uma repetição idempotente sem duplicar a medição",()=>{
    const initial={medicoesObra:[]};
    const first=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,"measurement-0002",{measurement:{id:"m-1",obraId:"o-1",data:"2026-07-25",itens:[{tarefaId:"t-1",pctConfirmado:10}]}}));
    const repeated=applyOperationalCommand(first.data,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,"measurement-0002",{measurement:{id:"m-1",obraId:"o-1",data:"2026-07-25",itens:[{tarefaId:"t-1",pctConfirmado:10}]}}));
    expect(repeated.ok).toBe(true);expect(repeated.idempotent).toBe(true);expect(repeated.data.medicoesObra).toHaveLength(1);
  });

  it("registra pagamento de compra uma única vez pela chave idempotente",()=>{
    const initial={
      obras:[{id:"o-1",hasCaixa:false}],
      pedidos:[{id:"p-1",obraId:"o-1",status:"enviado",version:1,itens:[{id:"i-1",qtd:2,precoUnit:50}],pagamentos:[]}],
      notasFiscais:[],caixaObra:[],transacoes:[],historicoConc:[],
    };
    const payload={targetType:"pedido",targetId:"p-1",payment:{
      id:"pg-1",data:"2026-07-25",valor:50,origem:"empresa",comprovantes:[],
    }};
    const first=applyOperationalCommand(initial,command(
      OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,"payable-payment-0001",payload,1,
    ));
    const repeated=applyOperationalCommand(first.data,command(
      OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,"payable-payment-0001",payload,1,
    ));
    expect(first.ok).toBe(true);
    expect(first.data.pedidos[0].pagamentos).toHaveLength(1);
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.pedidos[0].pagamentos).toHaveLength(1);
  });

  it("cancela uma compra sem remover pedido ou movimentos",()=>{
    const initial={
      pedidos:[{id:"p-1",numero:"PC-1",obraId:"o-1",data:"2026-07-20",status:"enviado",version:1,itens:[],pagamentos:[]}],
      movEstoque:[{id:"me-1",pedidoId:"p-1",obraId:"o-1",status:"ativo"}],
      caixaObra:[],notasFiscais:[],solicitacoesCompra:[],cotacoes:[],
      transacoes:[],fechamentosFinanceiros:[],
    };
    const cancelled=applyOperationalCommand(initial,command(
      OPERATIONAL_COMMAND.PURCHASE_CANCELLED,"purchase-cancel-0001",
      {orderId:"p-1",reason:"Duplicado"},1,
    ));
    expect(cancelled.ok).toBe(true);
    expect(cancelled.data.pedidos).toHaveLength(1);
    expect(cancelled.data.pedidos[0]).toMatchObject({status:"cancelado",version:2});
    expect(cancelled.data.movEstoque[0].status).toBe("cancelado");
  });

  it("cancela o RDO sem apagá-lo e impede versão antiga",()=>{
    const initial={rdos:[{id:"r-1",version:2,status:"concluido"}]};
    const noReason=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.FIELD_REPORT_CANCELLED,"field-report-cancel-0000",{reportId:"r-1"},2));
    expect(noReason.ok).toBe(false);
    const first=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.FIELD_REPORT_CANCELLED,"field-report-cancel-0001",{reportId:"r-1",reason:"Lançamento duplicado"},2));
    const stale=applyOperationalCommand(first.data,command(OPERATIONAL_COMMAND.FIELD_REPORT_CANCELLED,"field-report-cancel-0002",{reportId:"r-1",reason:"Outro"},2));
    expect(first.data.rdos[0]).toMatchObject({status:"cancelado",motivoCancelamento:"Lançamento duplicado",version:3});expect(first.data.rdos[0].operationalHistory).toHaveLength(1);
    expect(stale).toMatchObject({ok:false});
  });

  it("recusa diário sem obra ou data antes de persistir",()=>{
    const invalid=applyOperationalCommand({rdos:[]},command(OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,"field-report-invalid-0001",{report:{id:"r-1",obraId:"o-1"}},0));
    expect(invalid.ok).toBe(false);expect(invalid.reason).toMatch(/obra e data/);
  });

  it("só conclui RDO completo e bloqueia alterações posteriores",()=>{
    const initial={rdos:[{id:"r-1",obraId:"o-1",data:"2026-08-06",status:"preparacao",version:1,descricao:"Relato",clima:{manha:"bom",tarde:"bom",noite:"bom"},servicos:[{tarefaId:"t-1",progressoAte:10}],revisaoEngenheiro:{aprovado:true}}]};
    const completed=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,"field-report-complete-001",{report:{...initial.rdos[0],status:"concluido"}},1));
    expect(completed.ok).toBe(true);
    const edited=applyOperationalCommand(completed.data,command(OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,"field-report-edit-closed-1",{report:{id:"r-1",descricao:"Alterado"}},2));
    expect(edited.ok).toBe(false);expect(edited.reason).toMatch(/encerrado/);
  });

  it("recusa conclusão sem clima confirmado",()=>{
    const report={id:"r-1",obraId:"o-1",data:"2026-08-06",status:"concluido",descricao:"Relato",clima:{manha:"bom",tarde:"",noite:"bom"},servicos:[{tarefaId:"t-1",progressoAte:10}],revisaoEngenheiro:{aprovado:true}};
    const result=applyOperationalCommand({rdos:[]},command(OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,"field-report-incomplete-1",{report},0));
    expect(result.ok).toBe(false);expect(result.reason).toMatch(/Clima confirmado/);
  });

  it("reabre RDO concluído, invalida revisão e preserva auditoria",()=>{
    const initial={rdos:[{id:"r-1",obraId:"o-1",status:"concluido",version:3,revisaoEngenheiro:{aprovado:true}}]};
    const reopened=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED,"field-report-reopen-001",{reportId:"r-1",reason:"Correção do avanço informado"},3));
    expect(reopened.ok).toBe(true);
    expect(reopened.data.rdos[0]).toMatchObject({status:"preparacao",version:4,revisaoEngenheiro:{aprovado:false},motivoReabertura:"Correção do avanço informado"});
    expect(reopened.data.rdos[0].operationalHistory.at(-1).type).toBe("reopened");
  });

  it("recusa reabertura sem papel administrativo e autoria",()=>{
    const initial={rdos:[{id:"r-1",status:"concluido",version:1}]};
    const unauthorized={...command(OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED,"field-report-reopen-role",{reportId:"r-1",reason:"Correção necessária"},1),actorRole:"engenheiro"};
    expect(applyOperationalCommand(initial,unauthorized)).toMatchObject({ok:false});
    const anonymous={...command(OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED,"field-report-reopen-author",{reportId:"r-1",reason:"Correção necessária"},1),actorId:""};
    expect(applyOperationalCommand(initial,anonymous)).toMatchObject({ok:false});
  });

  it("registra avanço físico de forma idempotente e permite apenas estorno motivado",()=>{
    const initial={progressRecords:[]};
    const payload={record:{id:"p-1",obraId:"o-1",activityId:"a-1",data:"2026-07-25",quantity:5}};
    const created=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-record-0001",payload,0));
    expect(created.ok).toBe(true);expect(created.data.progressRecords[0]).toMatchObject({status:"confirmado",version:1});
    const repeated=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-record-0001",payload,0));
    expect(repeated.idempotent).toBe(true);
    const missingReason=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_CANCELLED,"progress-record-cancel-0001",{recordId:"p-1"},1));
    expect(missingReason.ok).toBe(false);
    const cancelled=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_CANCELLED,"progress-record-cancel-0002",{recordId:"p-1",reason:"Registro duplicado"},1));
    expect(cancelled.data.progressRecords[0]).toMatchObject({status:"cancelado",version:2,motivoCancelamento:"Registro duplicado"});
  });

  it("bloqueia avanço de atividade crítica sem APR e permissão liberada",()=>{
    const initial={progressRecords:[],scheduleActivities:[{id:"a-1",criticalActivity:true}],employees:[{id:"u-1"}],jobRiskAnalyses:[],workPermits:[]};
    const payload={record:{id:"p-1",obraId:"o-1",activityId:"a-1",data:"2026-07-25",quantity:5,workerIds:["u-1"]}};
    const blocked=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-safety-0001",payload,0));
    expect(blocked.ok).toBe(false);expect(blocked.reason).toMatch(/APR aprovada/);
    const released=applyOperationalCommand({...initial,jobRiskAnalyses:[{activityId:"a-1",status:"aprovada"}],workPermits:[{activityId:"a-1",status:"liberada"}]},command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-safety-0002",payload,0));
    expect(released.ok).toBe(true);
    const withoutWorkers=applyOperationalCommand({...initial,jobRiskAnalyses:[{activityId:"a-1",status:"aprovada"}],workPermits:[{activityId:"a-1",status:"liberada"}]},command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-safety-0003",{record:{...payload.record,workerIds:[]}},0));
    expect(withoutWorkers.ok).toBe(false);expect(withoutWorkers.reason).toMatch(/equipe identificada/);
  });

  it("aplica a segurança a compromisso crítico mesmo sem atividade no novo cadastro",()=>{
    const initial={progressRecords:[],employees:[{id:"u-1"}],jobRiskAnalyses:[],workPermits:[]};
    const payload={record:{id:"p-1",obraId:"o-1",activityId:"legado-1",criticalActivity:true,data:"2026-07-25",quantity:5,workerIds:[]}};
    const withoutWorkers=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-legacy-safety-0001",payload,0));
    expect(withoutWorkers.ok).toBe(false);expect(withoutWorkers.reason).toMatch(/equipe identificada/);
    const released=applyOperationalCommand({...initial,jobRiskAnalyses:[{activityId:"legado-1",status:"aprovada"}],workPermits:[{activityId:"legado-1",status:"liberada"}]},command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-legacy-safety-0002",{record:{...payload.record,workerIds:["u-1"]}},0));
    expect(released.ok).toBe(true);
  });

  it("bloqueia avanço crítico por treinamento (NR) vencido informado pelo compromisso, mesmo sem scheduleActivities",()=>{
    const base={
      progressRecords:[],
      employees:[{id:"u-1",trainings:{nr35:{expiresAt:"2026-01-01"}}}],
      jobRiskAnalyses:[{activityId:"legado-1",status:"aprovada"}],
      workPermits:[{activityId:"legado-1",status:"liberada"}],
    };
    const payload={record:{id:"p-1",obraId:"o-1",activityId:"legado-1",criticalActivity:true,requiredTrainings:["nr35"],data:"2026-07-25",quantity:5,workerIds:["u-1"]}};
    const blocked=applyOperationalCommand(base,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-training-safety-0001",payload,0));
    expect(blocked.ok).toBe(false);expect(blocked.reason).toMatch(/não elegível/);
    const releasedByRenewal=applyOperationalCommand({...base,employees:[{id:"u-1",trainings:{nr35:{expiresAt:"2027-01-01"}}}]},command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-training-safety-0002",payload,0));
    expect(releasedByRenewal.ok).toBe(true);
    const releasedByDroppingRequirement=applyOperationalCommand(base,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-training-safety-0003",{record:{...payload.record,requiredTrainings:[]}},0));
    expect(releasedByDroppingRequirement.ok).toBe(true);
    // scheduleActivities (motor de cronograma novo, ainda em piloto) tem
    // prioridade quando presente - o requiredTrainings do registro só é
    // usado como fallback quando a atividade canônica não define nada.
    const canonicalOverrides=applyOperationalCommand({...base,scheduleActivities:[{id:"legado-1",criticalActivity:true,requiredTrainings:[]}]},command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"progress-training-safety-0004",payload,0));
    expect(canonicalOverrides.ok).toBe(true);
  });

  it("versiona APR, exige controles para aprová-la e libera PT somente após a APR",()=>{
    const initial={jobRiskAnalyses:[],workPermits:[]};
    const invalidApr=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED,"safety-apr-invalid-0001",{analysis:{id:"apr-1",obraId:"o-1",activityId:"a-1",status:"aprovada",risks:[],controls:[]}},0));
    expect(invalidApr.ok).toBe(false);
    const draft=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED,"safety-apr-draft-0001",{analysis:{id:"apr-1",obraId:"o-1",activityId:"a-1",status:"rascunho",risks:["queda"],controls:["linha de vida"]}},0));
    const prematurePermit=applyOperationalCommand(draft.data,command(OPERATIONAL_COMMAND.SAFETY_WORK_PERMIT_SAVED,"safety-permit-blocked-0001",{permit:{id:"pt-1",obraId:"o-1",activityId:"a-1",status:"liberada",validFrom:"2026-07-25",validUntil:"2026-07-26"}},0));
    expect(prematurePermit.ok).toBe(false);expect(prematurePermit.reason).toMatch(/APR aprovada/);
    const approved=applyOperationalCommand(draft.data,command(OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED,"safety-apr-approved-0001",{analysis:{...draft.data.jobRiskAnalyses[0],status:"aprovada"}},1));
    const released=applyOperationalCommand(approved.data,command(OPERATIONAL_COMMAND.SAFETY_WORK_PERMIT_SAVED,"safety-permit-released-0001",{permit:{id:"pt-1",obraId:"o-1",activityId:"a-1",status:"liberada",validFrom:"2026-07-25",validUntil:"2026-07-26"}},0));
    expect(approved.data.jobRiskAnalyses[0]).toMatchObject({status:"aprovada",version:2});
    expect(released.data.workPermits[0]).toMatchObject({status:"liberada",version:1});
    const stale=applyOperationalCommand(released.data,command(OPERATIONAL_COMMAND.SAFETY_WORK_PERMIT_SAVED,"safety-permit-stale-0001",{permit:{...released.data.workPermits[0],status:"suspensa"}},0));
    expect(stale.ok).toBe(false);expect(stale.reason).toMatch(/alterad/);
  });

  it("versiona restrição de Lookahead e exige evidência antes da liberação",()=>{
    const initial={lookaheadWindows:[]};
    const created=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.LOOKAHEAD_CREATED,"lookahead-create-0001",{lookahead:{id:"la-1",obraId:"o-1",semanaInicio:"2026-07-27",semanaFim:"2026-08-21",horizonteSemanas:4,pacotes:[{id:"pac-1",descricao:"Concretagem"}]}},0));
    const restricted=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_ADDED,"lookahead-constraint-0001",{lookaheadId:"la-1",constraint:{id:"res-1",obraId:"o-1",pacoteId:"pac-1",categoria:"seguranca",descricao:"APR",bloqueante:true,dataIdentificacao:"2026-07-25",dataNecessidade:"2026-07-27"}},1));
    const noEvidence=applyOperationalCommand(restricted.data,command(OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_RELEASED,"lookahead-release-0001",{lookaheadId:"la-1",constraintId:"res-1",evidenceIds:[]},2));
    expect(noEvidence.ok).toBe(false);
    const released=applyOperationalCommand(restricted.data,command(OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_RELEASED,"lookahead-release-0002",{lookaheadId:"la-1",constraintId:"res-1",evidenceIds:["doc-1"]},2));
    const committed=applyOperationalCommand(released.data,command(OPERATIONAL_COMMAND.LOOKAHEAD_PACKAGE_COMMITTED,"lookahead-commit-0001",{lookaheadId:"la-1",packageId:"pac-1"},3));
    expect(released.data.lookaheadWindows[0]).toMatchObject({version:3});
    expect(committed.data.lookaheadWindows[0].pacotes[0]).toMatchObject({status:"comprometido",comprometido:true});
  });

  it("conclui compromisso semanal somente com produção ou motivo",()=>{
    const initial={weeklyCommitments:[{id:"c-1",obraId:"o-1",activityId:"a-1",quantidadePrometida:10,version:1,status:"aberto"}],progressRecords:[]};
    const blocked=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_COMPLETED,"weekly-commitment-0001",{commitmentId:"c-1"},1));
    expect(blocked.ok).toBe(false);
    const justified=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_COMPLETED,"weekly-commitment-0002",{commitmentId:"c-1",reason:"Material não entregue"},1));
    expect(justified.data.weeklyCommitments[0]).toMatchObject({status:"nao_concluido",version:2,motivoNaoCumprimento:"Material não entregue"});
    const fulfilled=applyOperationalCommand({...initial,progressRecords:[{id:"p-1",commitmentId:"c-1",quantity:10,status:"confirmado"}]},command(OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_COMPLETED,"weekly-commitment-0003",{commitmentId:"c-1"},1));
    expect(fulfilled.data.weeklyCommitments[0]).toMatchObject({status:"concluido",version:2,quantidadeRealizada:10});
  });

  it("cria compromisso semanal de forma idempotente",()=>{
    const initial={weeklyCommitments:[]};const payload={commitment:{id:"c-1",obraId:"o-1",activityId:"a-1",descricao:"Alvenaria",quantidadePrometida:10}};
    const created=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_CREATED,"weekly-create-0001",payload));
    const repeated=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_CREATED,"weekly-create-0001",payload));
    expect(created.data.weeklyCommitments[0]).toMatchObject({status:"aberto",version:1});expect(repeated.idempotent).toBe(true);
  });

  it("mantém restrição auditável e bloqueia avanço até a liberação",()=>{
    const initial={weeklyCommitments:[],progressRecords:[]};
    const created=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_CREATED,"weekly-blocked-create-0001",{commitment:{id:"c-1",obraId:"o-1",activityId:"a-1",descricao:"Alvenaria",quantidadePrometida:10,blockingReason:"Aguardando material"}}));
    expect(created.data.weeklyCommitments[0]).toMatchObject({status:"bloqueado",blockingReason:"Aguardando material",version:1});
    const blocked=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,"weekly-blocked-progress-0001",{record:{id:"p-1",obraId:"o-1",activityId:"a-1",commitmentId:"c-1",data:"2026-07-25",quantity:5}},0));
    expect(blocked.ok).toBe(false);expect(blocked.reason).toMatch(/bloqueado/);
    const released=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_RELEASED,"weekly-blocked-release-0001",{commitmentId:"c-1",reason:"Material entregue"},1));
    expect(released.data.weeklyCommitments[0]).toMatchObject({status:"aberto",blockingReason:"",restrictionResolution:"Material entregue",version:2});
  });

  it("não duplica entrada física ao repetir um recebimento de pedido",()=>{
    const initial={pedidos:[{id:"p-1",obraId:"o-1",version:3,itens:[{id:"i-1",materialId:"mat-1",qtd:2,qtdRecebida:0,precoUnit:10}]}],movEstoque:[],materiais:[]};
    const payload={pedidoId:"p-1",receivedQuantities:{"i-1":2},stockEntries:[{id:"stock-1",pedidoItemId:"i-1",pedidoId:"p-1",obraId:"o-1",materialId:"mat-1",qtd:2}]};
    const first=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,"purchase-receipt-0001",payload,3));
    const repeated=applyOperationalCommand(first.data,command(OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,"purchase-receipt-0001",payload,3));
    expect(first.data.movEstoque).toHaveLength(1);expect(first.data.pedidos[0].version).toBe(4);expect(repeated.data.movEstoque).toHaveLength(1);
  });

  it("calcula o recebimento no servidor e avisa quantidade acima do pedido",()=>{
    const initial={pedidos:[{id:"p-1",obraId:"o-1",version:1,itens:[{id:"i-1",materialId:"mat-1",qtd:3,qtdRecebida:1,precoUnit:12}]}],movEstoque:[],materiais:[{id:"mat-1",precoMedio:10}]};
    const payload={pedidoId:"p-1",receivedQuantities:{"i-1":2},stockEntries:[{id:"stock-1",receiptId:"receipt-1",pedidoItemId:"i-1",pedidoId:"p-1",obraId:"o-1",materialId:"mat-1",qtd:2,data:"2026-07-25"}]};
    const first=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,"purchase-receipt-0002",payload,1));
    expect(first.data.pedidos[0].itens[0].qtdRecebida).toBe(3);
    expect(first.data.materiais[0].precoMedio).toBe(12);
    const excess=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,"purchase-receipt-0003",{...payload,receivedQuantities:{"i-1":3},stockEntries:[{...payload.stockEntries[0],id:"stock-2",qtd:3}]},1));
    expect(excess.ok).toBe(true);expect(excess.summary.workflowWarnings.some(w=>w.code==='RECEIPT_EXCEEDS_ORDER')).toBe(true);
  });

  it("recebimento atualiza o custo médio ponderado e guarda o último preço (C1.5)",()=>{
    const initial={pedidos:[{id:"p-1",obraId:"o-1",version:1,itens:[{id:"i-1",materialId:"mat-1",qtd:100,qtdRecebida:0,precoUnit:20}]}],
      movEstoque:[{id:"old",materialId:"mat-1",obraId:"o-2",tipo:"entrada",qtd:100,valorUnit:10}],
      materiais:[{id:"mat-1",precoMedio:10}]};
    const payload={pedidoId:"p-1",receivedQuantities:{"i-1":100},stockEntries:[{id:"stock-1",pedidoItemId:"i-1",pedidoId:"p-1",obraId:"o-1",materialId:"mat-1",qtd:100,valorUnit:20,tipo:"ajuste"}]};
    const result=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,"purchase-receipt-average-0001",payload,1));
    expect(result.data.materiais[0]).toMatchObject({precoMedio:15,ultimoPrecoCompra:20});
    // O navegador não escolhe o tipo do movimento: recebimento é entrada.
    expect(result.data.movEstoque.find(item=>item.id==="stock-1").tipo).toBe("entrada");
  });

  it("recusa pedido cancelado e permite recebimento do rascunho com aviso",()=>{
    const order=status=>({pedidos:[{id:"p-1",obraId:"o-1",status,version:1,itens:[{id:"i-1",materialId:"mat-1",qtd:2,qtdRecebida:0,precoUnit:10}]}],movEstoque:[],materiais:[]});
    const payload={pedidoId:"p-1",receivedQuantities:{"i-1":2},stockEntries:[{id:"stock-1",pedidoItemId:"i-1",pedidoId:"p-1",obraId:"o-1",materialId:"mat-1",qtd:2}]};
    const cancelled=applyOperationalCommand(order("cancelado"),command(OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,"purchase-receipt-cancelled-0001",payload,1));
    expect(cancelled.ok).toBe(false);expect(cancelled.reason).toMatch(/cancelado/);
    const draft=applyOperationalCommand(order("rascunho"),command(OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,"purchase-receipt-draft-0001",payload,1));
    expect(draft.ok).toBe(true);expect(draft.summary.workflowWarnings.some(w=>w.code==='ORDER_NOT_SENT')).toBe(true);
  });

  it("recusa entrada de estoque fora da unidade canônica ou com custo diferente do pedido",()=>{
    const initial={pedidos:[{id:"p-1",obraId:"o-1",version:1,itens:[{
      id:"i-1",materialId:"mat-1",qtd:10,qtdRecebida:0,precoUnit:18,
      unidadeRef:"KG",unidadeCompra:"SC",fatorConversao:20,
    }]}],movEstoque:[],materiais:[{id:"mat-1",unidade:"KG"}]};
    const entry={id:"stock-1",pedidoItemId:"i-1",pedidoId:"p-1",obraId:"o-1",materialId:"mat-1",qtdCompra:10};
    const send=(patch,key)=>applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,key,{
      pedidoId:"p-1",receivedQuantities:{"i-1":10},stockEntries:[{...entry,...patch}],
    },1));
    // 10 sacos lançados como 10 kg (o bug antigo da confirmação de chegada).
    expect(send({qtd:10,valorUnit:18},"purchase-receipt-unit-0001").ok).toBe(false);
    expect(send({qtd:200,valorUnit:1},"purchase-receipt-cost-0001").ok).toBe(false);
    expect(send({qtd:200,valorUnit:.9},"purchase-receipt-ok-0001").ok).toBe(true);
  });

  it("recebe em sacos e movimenta o estoque na unidade canônica",()=>{
    const initial={pedidos:[{id:"p-1",obraId:"o-1",version:1,itens:[{
      id:"i-1",materialId:"mat-1",qtd:10,qtdRecebida:0,precoUnit:18,
      unidadeRef:"KG",unidadeCompra:"SC",fatorConversao:20,precoRef:.88,
    }]}],movEstoque:[],materiais:[{id:"mat-1",unidade:"KG",precoMedio:.88}]};
    const payload={pedidoId:"p-1",receivedQuantities:{"i-1":10},stockEntries:[{
      id:"stock-converted",receiptId:"receipt-converted",pedidoItemId:"i-1",
      pedidoId:"p-1",obraId:"o-1",materialId:"mat-1",qtd:200,qtdCompra:10,
      unidadeCompra:"SC",unidadeRef:"KG",fatorConversao:20,valorUnit:.9,
    }]};
    const result=applyOperationalCommand(initial,command(
      OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,
      "purchase-receipt-converted-0001",payload,1,
    ));
    expect(result.ok).toBe(true);
    expect(result.data.movEstoque[0]).toMatchObject({qtd:200,qtdCompra:10,unidadeRef:"KG"});
    expect(result.data.pedidos[0].itens[0].qtdRecebida).toBe(10);
    expect(result.data.materiais[0]).toMatchObject({precoMedio:.9,ultimaUnidadeCompra:"SC"});
  });

  it("recompõe o plano e preserva trilha quando uma medição é cancelada",()=>{
    const initial={
      medicoesObra:[],medicoes:[],
      planos:[{id:"plan-1",obraId:"o-1",tarefas:[{id:"t-1",progresso:0}]}],
    };
    const created=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,"measurement-0004",{measurement:{id:"m-1",obraId:"o-1",data:"2026-07-25",itens:[{tarefaId:"t-1",pctConfirmado:60}]}}));
    expect(created.ok).toBe(true);
    expect(created.data.planos[0].tarefas[0].progresso).toBe(60);
    expect(created.data.technicalMeasurementAuditEvents).toHaveLength(1);
    const cancelled=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED,"measurement-cancel-0004",{measurementId:"m-1",reason:"Medição duplicada"},1));
    expect(cancelled.ok).toBe(true);
    expect(cancelled.data.medicoesObra[0]).toMatchObject({status:"cancelada",version:2,motivoCancelamento:"Medição duplicada"});
    expect(cancelled.data.technicalMeasurementAuditEvents).toHaveLength(2);
    expect(cancelled.data.technicalMeasurementProgress["o-1"].items).toEqual([]);
    expect(cancelled.data.planos[0].tarefas[0]).toMatchObject({progresso:0,progressoOrigem:"sem_medicao_tecnica",medicaoTecnicaId:""});
  });

  // Decisão de 27/12/2026 (L7): em branco mantém o percentual do último boletim válido; 0 digitado zera.
  it("serviço em branco no boletim mantém o percentual do boletim anterior, sem gravar 0%",()=>{
    const item=(tarefaId,pctConfirmado)=>({tarefaId,pctConfirmado,custo:100});
    const initial={medicoes:[],planos:[{id:"plan-1",obraId:"o-1",tarefas:[{id:"t-1",progresso:0},{id:"t-2",progresso:0},{id:"t-3",progresso:0}]}],
      medicoesObra:[
        {id:"m-1",obraId:"o-1",version:1,status:"aprovada",data:"2026-07-20",itens:[item("t-1",40),item("t-2",50)]},
        {id:"m-x",obraId:"o-1",version:2,status:"cancelada",data:"2026-07-22",itens:[item("t-1",90),item("t-2",90)]},
        {id:"m-o",obraId:"o-2",version:1,status:"aprovada",data:"2026-07-23",itens:[item("t-1",77)]},
      ]};
    const result=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,"measurement-blank-0001",
      {measurement:{id:"m-2",obraId:"o-1",data:"2026-07-25",itens:[item("t-1",null),item("t-2",0),item("t-3","")]}}));
    expect(result.ok).toBe(true);
    const created=result.data.medicoesObra.find(m=>m.id==="m-2");
    expect(created.itens.map(i=>i.pctConfirmado)).toEqual([40,0,0]);
    expect(created.avancoFisico).toBeCloseTo(40/3,5);
    expect(result.data.planos[0].tarefas.map(t=>t.progresso)).toEqual([40,0,0]);
    expect(created.itens.map(i=>i.herdadoDe)).toEqual(["m-1",undefined,undefined]);
    // Cancelar a origem deixaria o percentual herdado sem lastro: o servidor pede o cancelamento do herdeiro antes.
    const cancelar=id=>applyOperationalCommand(result.data,{...command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED,`cancelar-${id}-0001`,{measurementId:id,reason:"Erro de digitação"}),expectedVersion:1});
    expect(cancelar("m-1")).toMatchObject({ok:false,reason:expect.stringContaining("manteve percentuais deste")});
    expect(cancelar("m-2").ok).toBe(true);
  });

  it("boletim retroativo em branco herda só de boletins até a própria data",()=>{
    const item=(tarefaId,pctConfirmado)=>({tarefaId,pctConfirmado,custo:100});
    const initial={medicoes:[],planos:[{id:"plan-1",obraId:"o-1",tarefas:[{id:"t-1",progresso:0}]}],
      medicoesObra:[{id:"m-1",obraId:"o-1",version:1,status:"aprovada",data:"2026-12-01",itens:[item("t-1",20)]},
        {id:"m-3",obraId:"o-1",version:1,status:"aprovada",data:"2026-12-15",itens:[item("t-1",80)]}]};
    const result=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,"measurement-retro-0001",
      {measurement:{id:"m-2",obraId:"o-1",data:"2026-12-05",itens:[item("t-1","")]}}));
    expect(result.ok).toBe(true);
    expect(result.data.medicoesObra.find(m=>m.id==="m-2").itens[0]).toMatchObject({pctConfirmado:20,herdadoDe:"m-1"});
  });

  it("não cancela a fonte técnica enquanto houver faturamento vigente",()=>{
    const initial={
      medicoesObra:[{id:"m-1",obraId:"o-1",version:1,status:"aprovada",data:"2026-07-25",itens:[{tarefaId:"t-1",pctConfirmado:60}]}],
      medicoes:[{id:"fat-1",medicaoTecnicaId:"m-1",status:"emitida"}],
    };
    const result=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED,"measurement-cancel-0005",{measurementId:"m-1",reason:"Correção"},1));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/faturamento/);
  });

  it("bloqueia a medição técnica aprovada com inspeção não conforme",()=>{
    const initial={medicoesObra:[],inspections:[{id:"i-1",obraId:"o-1",serviceId:"t-1",resultado:"nao_conforme"}]};
    const result=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,"measurement-quality-0001",{measurement:{id:"m-1",obraId:"o-1",data:"2026-07-25",itens:[{tarefaId:"t-1",pctConfirmado:10}]}}));
    expect(result.ok).toBe(false);expect(result.reason).toMatch(/não pode ser medida/);
  });

  it("bloqueia a medição quando a FVS legada está reprovada",()=>{
    const initial={medicoesObra:[],qualidadeRegistros:[{
      id:"q-1",obraId:"o-1",status:"reprovada",
      itens:[{id:"qi-1",status:"nao_conforme"}],
      naoConformidade:{status:"aberta"},
    }]};
    const result=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,"measurement-quality-legacy-0001",{measurement:{id:"m-1",obraId:"o-1",data:"2026-07-25",itens:[{tarefaId:"t-1",pctConfirmado:10}]}}));
    expect(result.ok).toBe(false);expect(result.reason).toMatch(/não conformidade impeditiva/);
  });

  it("gera fichas de qualidade sem duplicar o plano da obra",()=>{
    const initial={qualidadeRegistros:[]};
    const payload={records:[{id:"q-1",obraId:"o-1",tipo:"fvs",etapaId:"e-1",titulo:"Alvenaria",itens:[]}]};
    const created=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.QUALITY_PLAN_GENERATED,"quality-plan-0001",payload));
    const repeated=applyOperationalCommand(created.data,command(OPERATIONAL_COMMAND.QUALITY_PLAN_GENERATED,"quality-plan-0001",payload));
    expect(created.data.qualidadeRegistros[0]).toMatchObject({id:"q-1",status:"planejada",version:1});
    expect(repeated.idempotent).toBe(true);expect(repeated.data.qualidadeRegistros).toHaveLength(1);
  });

  it("preserva NC, exige eficácia e só libera a ficha após reinspeção",()=>{
    const initial={qualidadeRegistros:[{id:"q-1",obraId:"o-1",version:1,status:"em_inspecao",itens:[{id:"i-1",status:"pendente"}]}]};
    const rejected=applyOperationalCommand(initial,command(OPERATIONAL_COMMAND.QUALITY_ITEM_INSPECTED,"quality-item-0001",{recordId:"q-1",itemId:"i-1",result:"nao_conforme"},1));
    expect(rejected.data.qualidadeRegistros[0]).toMatchObject({status:"reprovada",version:2});
    const blocked=applyOperationalCommand(rejected.data,command(OPERATIONAL_COMMAND.QUALITY_RECORD_RELEASED,"quality-release-0001",{recordId:"q-1"},2));
    expect(blocked.ok).toBe(false);
    const incomplete=applyOperationalCommand(rejected.data,command(OPERATIONAL_COMMAND.QUALITY_NONCONFORMITY_RESOLVED,"quality-nc-0001",{recordId:"q-1",correctiveAction:"Corrigir"},2));
    expect(incomplete.ok).toBe(false);
    const resolved=applyOperationalCommand(rejected.data,command(OPERATIONAL_COMMAND.QUALITY_NONCONFORMITY_RESOLVED,"quality-nc-0002",{recordId:"q-1",correctiveAction:"Corrigir",effectiveness:"Reinspeção aprovada"},2));
    const fichaReinspecionada=resolved.data.qualidadeRegistros[0];
    expect(fichaReinspecionada.itens[0].historicoInspecoes).toMatchObject([
      {resultado:"nao_conforme",tipo:"inspecao"},{resultado:"conforme",tipo:"reinspecao",resultadoAnterior:"nao_conforme"},
    ]);
    expect(fichaReinspecionada.historicoReinspecoes).toMatchObject([{acaoCorretiva:"Corrigir",verificacaoEficacia:"Reinspeção aprovada",itens:[{itemId:"i-1",resultadoAnterior:"nao_conforme"}]}]);
    const released=applyOperationalCommand(resolved.data,command(OPERATIONAL_COMMAND.QUALITY_RECORD_RELEASED,"quality-release-0002",{recordId:"q-1"},3));
    expect(released.data.qualidadeRegistros[0]).toMatchObject({status:"aprovada",version:4});
  });

  it("cria e estorna recebimento manual de forma idempotente e versionada",()=>{
    const initial={obras:[{id:"o-1"}],payments:[]};
    const createCommand=command(OPERATIONAL_COMMAND.MANUAL_RECEIPT_CREATED,"manual-receipt-create-0001",{
      receipt:{id:"rec-1",obraId:"o-1",date:"2026-07-25",amount:900,description:"Parcela extra"},
    },0);
    const created=applyOperationalCommand(initial,createCommand);
    expect(created.data.payments[0]).toMatchObject({
      id:"rec-1",obraId:"o-1",amount:900,status:"ativo",version:1,createdById:"u-1",
    });
    const repeated=applyOperationalCommand(created.data,createCommand);
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.payments).toHaveLength(1);

    const reversed=applyOperationalCommand(created.data,command(
      OPERATIONAL_COMMAND.MANUAL_RECEIPT_REVERSED,
      "manual-receipt-reverse-0001",
      {receiptId:"rec-1",reason:"Duplicidade"},
      1,
    ));
    expect(reversed.data.payments[0]).toMatchObject({
      id:"rec-1",status:"estornado",version:2,motivoCancelamento:"Duplicidade",canceladoPorId:"u-1",
    });
    const stale=applyOperationalCommand(created.data,command(
      OPERATIONAL_COMMAND.MANUAL_RECEIPT_REVERSED,
      "manual-receipt-reverse-0002",
      {receiptId:"rec-1",reason:"Outro motivo"},
      0,
    ));
    expect(stale).toMatchObject({ok:false});
    expect(stale.reason).toMatch(/alterado/);
  });

  it("recusa recebimento sem obra existente e estorno de item conciliado",()=>{
    const missingProject=applyOperationalCommand(
      {obras:[],payments:[]},
      command(OPERATIONAL_COMMAND.MANUAL_RECEIPT_CREATED,"manual-receipt-invalid-0001",{
        receipt:{id:"rec-1",obraId:"inexistente",date:"2026-07-25",amount:100},
      },0),
    );
    expect(missingProject).toMatchObject({ok:false});
    expect(missingProject.reason).toMatch(/obra.*não existe/i);

    const reconciled={obras:[{id:"o-1"}],payments:[{
      id:"rec-2",obraId:"o-1",date:"2026-07-25",amount:100,status:"ativo",
      origem:"manual",conciliado:true,transacaoId:"tx-1",version:1,
    }]};
    const reversed=applyOperationalCommand(reconciled,command(
      OPERATIONAL_COMMAND.MANUAL_RECEIPT_REVERSED,
      "manual-receipt-blocked-0001",
      {receiptId:"rec-2",reason:"Duplicidade"},
      1,
    ));
    expect(reversed).toMatchObject({ok:false});
    expect(reversed.reason).toMatch(/Desfaça a conciliação/);
  });

  it("encaminha medição financeira e impede duplicidade pela chave idempotente",()=>{
    const initial={obras:[{id:"o-1"}],medicoes:[]};
    const payload={measurement:{
      id:"mf-1",obraId:"o-1",competencia:"2026-07",tipo:"mensal_fixo",
      valorPrevisto:1500,descricao:"Parcela 1",
    }};
    const create=command(
      OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,
      "client-measurement-save-0001",
      payload,0,
    );
    const first=applyOperationalCommand(initial,create);
    const repeated=applyOperationalCommand(first.data,create);
    expect(first.data.medicoes[0]).toMatchObject({id:"mf-1",version:1});
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.medicoes).toHaveLength(1);
  });

  it("ativa contrato comercial uma única vez pelo comando idempotente",()=>{
    const initial={
      obras:[],medicoes:[],usuarios:[{id:"eng-1",nome:"Engenheira"}],
      comercial:{
        leads:[{id:"lead-1",nome:"Cliente",responsavelId:"seller-1",historico:[]}],
        propostas:[{id:"proposal-1",status:"aceita"}],
        contratos:[{
          id:"contract-1",numero:"CONT-1",leadId:"lead-1",propostaId:"proposal-1",
          contratante:"Cliente",valor:1000,entrada:0,parcelas:1,inicio:"2026-08-01",
          status:"assinado",assinadoEm:"2026-07-28T12:00:00.000Z",
          documentosRecebidos:true,entradaPaga:true,escopoValidado:true,
          responsavelTecnicoId:"eng-1",
        }],
        clientes:[],parceiros:[],vendas:[],comissoes:[],atividades:[],reunioes:[],
      },
    };
    const activate=command(
      OPERATIONAL_COMMAND.COMMERCIAL_CONTRACT_ACTIVATED,
      "commercial-contract-activate-0001",
      {
        contractId:"contract-1",obraId:"obra-1",
        ids:{
          clientId:"client-1",obraId:"obra-1",saleId:"sale-1",
          commissionId:"commission-1",kickoffId:"kickoff-1",postSaleId:"post-sale-1",
          installmentMeasurementIds:["installment-1"],
        },
      },
    );
    const first=applyOperationalCommand(initial,activate);
    const repeated=applyOperationalCommand(first.data,activate);
    expect(first.ok).toBe(true);
    expect(first.data.obras).toHaveLength(1);
    expect(first.data.medicoes).toHaveLength(1);
    expect(first.data.comercial.vendas).toHaveLength(1);
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.comercial.vendas).toHaveLength(1);
  });

  it("cria despesa da obra sem duplicar ao repetir o comando",()=>{
    const initial={obras:[{id:"o-1"}],outrasDesp:[],despesasEmpresa:[]};
    const create=command(
      OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
      "project-expense-create-0001",
      {expense:{
        id:"d-1",obraId:"o-1",competencia:"2026-07",
        descricao:"Material",categoria:"material",valor:100,
      }},
      0,
    );
    const first=applyOperationalCommand(initial,create);
    const repeated=applyOperationalCommand(first.data,create);
    expect(first.data.outrasDesp).toMatchObject([{
      id:"d-1",version:1,createdById:"u-1",
    }]);
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.outrasDesp).toHaveLength(1);
  });

  it("registra pagamento de terceiro uma única vez pela fronteira operacional",()=>{
    const initial={
      usuarios:[{id:"u-1",nome:"Ana",role:"financeiro",active:true}],
      obras:[{id:"o-1"}],
      terceirizados:[{
        id:"t-1",name:"Prestador",specialty:"pedreiro",obraId:"o-1",
        active:true,etapas:[],
      }],
      pagsTerceiros:[],medicoesTerc:[],
      politicasAprovacao:[],instanciasAprovacao:[],auditoriaAprovacao:[],
      fechamentosFinanceiros:[],
    };
    const create=command(
      OPERATIONAL_COMMAND.THIRD_PARTY_PAYMENT_RECORDED,
      "third-party-payment-create-0001",
      {payment:{
        id:"pt-1",tercId:"t-1",date:"2026-07-25",
        amount:800,pagador:"empresa",
      }},
      0,
    );
    const first=applyOperationalCommand(initial,create);
    const repeated=applyOperationalCommand(first.data,create);
    expect(first).toMatchObject({ok:true});
    expect(first.data.pagsTerceiros).toMatchObject([{
      id:"pt-1",obraId:"o-1",version:1,createdById:"u-1",
    }]);
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.pagsTerceiros).toHaveLength(1);
  });

  it("salva nota fiscal uma única vez pela fronteira operacional",()=>{
    const initial={
      obras:[{id:"o-1"}],pedidos:[],notasFiscais:[],
      fechamentosFinanceiros:[],
    };
    const create=command(
      OPERATIONAL_COMMAND.INVOICE_SAVED,
      "invoice-save-operational-0001",
      {invoice:{
        id:"nf-1",tipo:"nfe",numero:"100",obraId:"o-1",
        emissao:"2026-07-25",vencimento:"2026-08-05",
        valorBruto:500,retencoes:{},rateios:[],
        documentos:[],pagamentos:[],
      }},0,
    );
    const first=applyOperationalCommand(initial,create);
    const repeated=applyOperationalCommand(first.data,create);
    expect(first.data.notasFiscais).toMatchObject([{
      id:"nf-1",valorBruto:500,valorLiquido:500,version:1,
    }]);
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.notasFiscais).toHaveLength(1);
  });

  it("salva funcionário uma única vez pela fronteira operacional",()=>{
    const initial={obras:[{id:"o-1",name:"Obra 1"}],employees:[],changeLog:[]};
    const create=command(
      OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
      "employee-save-operational-0001",
      {employee:{
        id:"emp-1",name:"José",role:"Pedreiro",obra:"o-1",
        dailyRate:150,startDate:"2026-01-10",active:true,
      }},
      0,
    );
    const first=applyOperationalCommand(initial,create);
    const repeated=applyOperationalCommand(first.data,create);
    expect(first.data.employees).toMatchObject([{
      id:"emp-1",obra:"o-1",version:1,createdById:"u-1",
    }]);
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.employees).toHaveLength(1);
  });

  it("registra adiantamento administrativo parcelado de forma idempotente",()=>{
    const initial={
      employees:[{id:"emp-admin",name:"Ana",workArea:"administrativo",obra:"",active:true}],
      advances:[],
    };
    const create=command(
      OPERATIONAL_COMMAND.PAYROLL_ADVANCE_CREATED,
      "payroll-advance-operational-0001",
      {advance:{
        id:"adv-1",empId:"emp-admin",date:"2026-07-29",amount:900,
        installmentCount:3,firstDueDate:"2026-08-05",frequency:"quinzenal",
      }},
      0,
    );
    const first=applyOperationalCommand(initial,create);
    const repeated=applyOperationalCommand(first.data,create);
    expect(first.data.advances[0]).toMatchObject({
      id:"adv-1",empId:"emp-admin",installmentCount:3,version:1,
      installments:[
        {number:1,amount:300,dueDate:"2026-08-05"},
        {number:2,amount:300,dueDate:"2026-08-20"},
        {number:3,amount:300,dueDate:"2026-09-05"},
      ],
    });
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.advances).toHaveLength(1);
  });

  it("salva configuração uma única vez pela fronteira operacional",()=>{
    const initial={
      config:{
        companyName:"ARCD",productName:"Obras",paymentHolidays:[],
        version:0,
      },
    };
    const save=command(
      OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED,
      "company-config-operational-0001",
      {config:{...initial.config,aliquotaISS:5}},
      0,
    );
    const first=applyOperationalCommand(initial,save);
    const repeated=applyOperationalCommand(first.data,save);
    expect(first.data.config).toMatchObject({
      companyName:"ARCD",aliquotaISS:5,version:1,updatedById:"u-1",
    });
    expect(repeated).toMatchObject({ok:true,idempotent:true});
  });
});
