import { describe, expect, it } from "vitest";
import {
  applyPayablePaymentCommand,
  PAYABLE_PAYMENT_COMMAND,
  payablePaymentCommandObraId,
  paymentProofTouchesInvoice,
} from "./payable-payment-commands.js";
import { saldoPagamentoNota, statusPagamentoNota } from "./payables.js";
import { saldoPagamentoPedido } from "../compras/calculations.js";
import { calculateWorkCash } from "./work-cash.js";
import {buildFinancialLedger,selectAccountsPayable,selectCashFlow,selectDRE} from "./ledger.js";
import {awaitingBankReconciliation,paymentEvidence} from "./payment-evidence.js";
import {payableOriginSuggestion} from './payable-origin.js';

const now="2026-07-28T14:00:00.000Z";
const order={
  id:"p-1",numero:"PC-001",obraId:"o-1",fornecedorId:"f-1",status:"enviado",version:1,
  itens:[{id:"i-1",qtd:10,precoUnit:10,qtdRecebida:10}],pagamentos:[],
};
// Pedido recebido e com nota: o caso normal de pagamento depois da C1.4.
const conferredInvoice={id:"nf-conf",numero:"55",pedidoId:"p-1",obraId:"o-1",valorBruto:100,status:"aprovada"};
const base=()=>({
  obras:[{id:"o-1",name:"Obra 1",hasCaixa:true}],
  fornecedores:[{id:"f-1",nome:"Fornecedor 1"}],
  pedidos:[order],notasFiscais:[conferredInvoice],caixaObra:[],transacoes:[],historicoConc:[],
  fechamentosFinanceiros:[],
});
const command=(type,payload,expectedVersion=1)=>({
  type,idempotencyKey:`payable-command-${type}-${payload.paymentId||payload.payment?.id||"one"}`,
  expectedVersion,actorId:"u-1",actorName:"Ana",payload,
});
const payment=(patch={})=>({
  id:"pg-1",data:"2026-07-28",valor:60,origem:"empresa",
  referencia:"PIX",observacao:"",comprovantes:[],...patch,
});

it('sugere a previsão documentada do pedido para a primeira baixa da nota com vínculo na mesma obra',()=>{
 const note={...conferredInvoice,pagamentos:[]};
 const data={pedidos:[{...order,origemPagamento:'empresa',pagamentos:[payment()],
  historicoCondicoesPedido:[{condicoes:{origemPagamento:'cliente_direto'}}]}]};
 expect(payableOriginSuggestion(data,'nota',note)).toEqual({value:'cliente_direto',orderLabel:'PC-001'});
 expect(payableOriginSuggestion(data,'nota',{...note,obraId:'other'})).toEqual({value:'empresa'});
 expect(payableOriginSuggestion(data,'nota',{...note,pagamentos:[payment({origem:'cliente_direto'})]})).toEqual({value:'empresa'});
 expect(payableOriginSuggestion(data,'nota',{...note,origemPagamento:'caixa_obra'})).toEqual({value:'caixa_obra'});
});

describe("comandos transacionais de pagamentos de obrigações",()=>{
  it("mantém um centavo em aberto, recusa excedente, quita pelo valor exato e reabre no estorno",()=>{
    const data={...base(),notasFiscais:[{
      ...conferredInvoice,emissao:"2026-07-10",valorLiquido:95,retencoes:{iss:5},version:1,
    }]};
    const register=(source,value,id,version)=>applyPayablePaymentCommand(source,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"nota",targetId:"nf-conf",payment:payment({id,valor:value})},version,
    ),now);
    expect(register(data,95.01,"over",1)).toMatchObject({ok:false,reason:"O pagamento supera o saldo da obrigação."});
    expect(register(data,94.995,"fraction",1)).toMatchObject({ok:false,reason:"Informe o valor do pagamento em reais e centavos."});
    const partial=register(data,94.99,"partial",1);
    expect(partial.ok).toBe(true);
    const note=partial.data.notasFiscais[0];
    expect(note.status).toBe("aprovada");
    expect(statusPagamentoNota({...note,status:"paga"})).toBe("parcial");
    expect(saldoPagamentoNota(note)).toBe(0.01);
    expect(selectAccountsPayable(buildFinancialLedger(partial.data)).items).toMatchObject([
      {sourceType:"nota_fiscal",balanceCents:1,status:"parcial"},
      {sourceType:"retencao_nota",balanceCents:500,status:"aberto"},
    ]);
    const settled=register(partial.data,0.01,"centavo",2);
    expect(settled.ok).toBe(true);
    expect(settled.data.notasFiscais[0].status).toBe("paga");
    const reversed=applyPayablePaymentCommand(settled.data,command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_REVERSED,
      {targetType:"nota",targetId:"nf-conf",paymentId:"centavo",reason:"Estorno de teste"},3),now);
    expect(reversed.ok).toBe(true);
    expect(reversed.data.notasFiscais[0].status).toBe("aprovada");
    expect(saldoPagamentoNota(reversed.data.notasFiscais[0])).toBe(0.01);
  });

  it.each([
    { linked: false, obligationDate: "2026-08-10", sourceType: "nota_fiscal" },
    { linked: true, obligationDate: "2026-08-04", sourceType: "medicao_terceiro" },
  ])("preserva a data do caixa e baixa a obrigação na sua origem · $sourceType", ({linked,obligationDate,sourceType})=>{
    const data={
      ...base(),
      notasFiscais:[{
        id:"nf-adv",obraId:"o-1",status:"aprovada",emissao:"2026-08-10",competencia:"2026-08",
        valorBruto:100,valorLiquido:100,pagamentos:[],version:1,
        ...(linked?{medicaoTercId:"m-adv"}:{}),
      }],
      medicoesTerc:linked?[{id:"m-adv",obraId:"o-1",status:"aprovada",
        data:"2026-08-04",competencia:"2026-08",total:100}]:[],
    };
    const result=applyPayablePaymentCommand(data,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"nota",targetId:"nf-adv",payment:payment({valor:100})},
    ),"2026-08-11T10:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.notasFiscais[0].pagamentos[0].data).toBe("2026-07-28");
    const ledger=buildFinancialLedger(result.data);
    expect(selectCashFlow(ledger,{startDate:"2026-07-01",endDate:"2026-07-31"}).cashOutCents).toBe(10000);
    expect(selectAccountsPayable(ledger,{asOfDate:"2026-07-31"})).toMatchObject({balanceCents:0,overpaidCents:0});
    expect(selectAccountsPayable(ledger,{asOfDate:obligationDate})).toMatchObject({balanceCents:0,overpaidCents:0});
    expect(ledger.events.filter(item=>item.effect==="payable_decrease")).toMatchObject([
      {date:obligationDate,amountCents:10000,settlesSourceType:sourceType},
    ]);
  });

  it("recusa qualquer pagamento positivo de nota com líquido zero vinculada a pedido",()=>{
    const data=base();
    data.notasFiscais=[{...conferredInvoice,valorLiquido:0,retencoes:{iss:100},version:1}];
    const result=applyPayablePaymentCommand(data,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"nota",targetId:"nf-conf",payment:payment({valor:0.01})},
    ),now);
    expect(result).toMatchObject({ok:false,reason:"O pagamento supera o saldo da obrigação."});
    expect(saldoPagamentoNota(data.notasFiscais[0])).toBe(0);
    expect(data.pedidos[0].pagamentos).toEqual([]);
  });

  it("registra pagamento parcial no pedido com autoria e versão",()=>{
    const result=applyPayablePaymentCommand(base(),command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"pedido",targetId:"p-1",payment:payment()},
    ),now);
    expect(result.ok).toBe(true);
    expect(result.data.pedidos[0]).toMatchObject({version:2,origemPagamento:"empresa"});
    expect(result.data.pedidos[0].pagamentos[0]).toMatchObject({
      id:"pg-1",status:"ativo",version:1,registradoPorId:"u-1",
    });
    expect(saldoPagamentoPedido(result.data.pedidos[0])).toBe(40);
    expect(payablePaymentCommandObraId(result.data,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_REVERSED,
      {targetType:"pedido",targetId:"p-1",paymentId:"pg-1"},
    ))).toBe("o-1");
  });

  it("registra a saída real com aviso de caixa negativo",()=>{
    const withCash={...base(),caixaObra:[
      {id:"a-1",obraId:"o-1",tipo:"aporte",valor:50,data:"2026-07-20",status:"ativo"},
    ]};
    const blocked=applyPayablePaymentCommand(withCash,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"pedido",targetId:"p-1",payment:payment({origem:"caixa_obra"}),workCashMovementId:"cx-1"},
    ),now);
    expect(blocked.ok).toBe(true);
    expect(blocked.summary.workflowWarnings).toEqual(expect.arrayContaining([expect.objectContaining({code:'WORK_CASH_NEGATIVE',blocking:false})]));
    const enough={...withCash,caixaObra:[
      {id:"a-1",obraId:"o-1",tipo:"aporte",valor:100,data:"2026-07-20",status:"ativo"},
    ]};
    const paid=applyPayablePaymentCommand(enough,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"pedido",targetId:"p-1",payment:payment({origem:"caixa_obra"}),workCashMovementId:"cx-1"},
    ),now);
    expect(paid.ok).toBe(true);
    expect(calculateWorkCash(paid.data,"o-1").saldo).toBe(40);
    expect(paid.data.caixaObra[1]).toMatchObject({pagamentoId:"pg-1",status:"ativo",version:1});
  });

  it("sincroniza nota e pedido vinculado sem duplicar o id financeiro",()=>{
    const data={...base(),notasFiscais:[{
      id:"n-1",numero:"10",obraId:"o-1",pedidoId:"p-1",status:"aprovada",
      valorBruto:100,valorLiquido:100,pagamentos:[],version:1,
    }]};
    const result=applyPayablePaymentCommand(data,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"nota",targetId:"n-1",payment:payment()},
    ),now);
    expect(result.ok).toBe(true);
    expect(result.data.notasFiscais[0].pagamentos[0].id).toBe("pg-1");
    expect(result.data.pedidos[0].pagamentos[0]).toMatchObject({id:"pg-1",notaFiscalId:"n-1"});
    expect(saldoPagamentoNota(result.data.notasFiscais[0])).toBe(40);
    expect(saldoPagamentoPedido(result.data.pedidos[0])).toBe(40);
  });

  it("valida valor e concilia uma saída bancária existente",()=>{
    const data={...base(),transacoes:[
      {id:"t-1",data:"2026-07-28",valor:-60,status:"pendente",descricao:"PIX"},
    ]};
    const result=applyPayablePaymentCommand(data,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"pedido",targetId:"p-1",payment:payment({transacaoId:"t-1"})},
    ),now);
    expect(result.ok).toBe(true);
    expect(result.data.transacoes[0]).toMatchObject({
      status:"conciliado",vinculo:{tipo:"pedido",id:"p-1"},
    });
    expect(result.data.pedidos[0].pagamentos[0].conciliado).toBe(true);
    const mismatch=applyPayablePaymentCommand({
      ...base(),transacoes:[{id:"t-2",data:"2026-07-28",valor:-55,status:"pendente"}],
    },command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,{
      targetType:"pedido",targetId:"p-1",payment:payment({transacaoId:"t-2"}),
    }),now);
    expect(mismatch.reason).toMatch(/diverge/);
  });

  it("preserva comprovante, vincula a saída e recusa reaproveitar a identidade",()=>{
    const data={...base(),notasFiscais:[{...conferredInvoice,emissao:"2026-07-28",categoria:"material"}],
      transacoes:[{id:"tx",data:"2026-07-28",valor:-40,status:"pendente"}]};
    const proof={id:"proof",driveId:"qa-drive",url:"https://example.test/proof.pdf"};
    const request=command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,{
      targetType:"nota",targetId:"nf-conf",payment:payment({valor:40,transacaoId:"tx",comprovantes:[proof]}),
    },0);
    const result=applyPayablePaymentCommand(data,request,now);
    expect(result.ok).toBe(true);
    const note=result.data.notasFiscais[0];
    expect(saldoPagamentoNota(note)).toBe(60);
    const cost=state=>selectDRE(buildFinancialLedger(state),{competence:"2026-07"}).costCents;
    expect(cost(data)).toBe(10000);
    expect(cost(result.data)).toBe(cost(data));
    expect(awaitingBankReconciliation({origem:"cliente_direto",status:"ativo"})).toBe(false);
    expect(awaitingBankReconciliation({origem:"caixa_obra",status:"ativo"})).toBe(false);
    expect(note.pagamentos[0]).toMatchObject({comprovantes:[proof],registradoPor:"Ana",registradoEm:now,transacaoId:"tx"});
    const before=structuredClone(result.data);
    const retry={...request,expectedVersion:note.version};
    expect(applyPayablePaymentCommand(result.data,retry,now).reason).toMatch(/identificação/);
    expect(applyPayablePaymentCommand(result.data,{...retry,payload:{...retry.payload,payment:{...retry.payload.payment,id:"new"}}},now).reason).toMatch(/já está conciliada/);
    const ignored={...data,transacoes:[{...data.transacoes[0],status:"ignorado"}]};
    expect(applyPayablePaymentCommand(ignored,request,now).reason).toMatch(/indisponível/);
    expect(result.data).toEqual(before);
  });

  it("reclassifica a origem preservando o movimento anterior como estornado",()=>{
    const paid=applyPayablePaymentCommand({
      ...base(),caixaObra:[{id:"a-1",obraId:"o-1",tipo:"aporte",valor:100,data:"2026-07-20",status:"ativo"}],
    },command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,{
      targetType:"pedido",targetId:"p-1",payment:payment({origem:"caixa_obra"}),workCashMovementId:"cx-1",
    }),now);
    const result=applyPayablePaymentCommand(paid.data,command(
      PAYABLE_PAYMENT_COMMAND.PURCHASE_PAYMENT_RECLASSIFIED,
      {targetType:"pedido",targetId:"p-1",paymentId:"pg-1",newOrigin:"cliente_direto",adjustmentId:"aj-1"},
      2,
    ),now);
    expect(result.ok).toBe(true);
    expect(result.data.pedidos[0].pagamentos[0]).toMatchObject({
      origem:"cliente_direto",origemAnterior:"caixa_obra",version:2,
    });
    expect(result.data.caixaObra.find(item=>item.id==="cx-1").status).toBe("estornado");
    expect(calculateWorkCash(result.data,"o-1").saldo).toBe(100);
  });

  it("estorna logicamente pagamento e saída do caixa",()=>{
    const paid=applyPayablePaymentCommand({
      ...base(),caixaObra:[{id:"a-1",obraId:"o-1",tipo:"aporte",valor:100,data:"2026-07-20",status:"ativo"}],
    },command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,{
      targetType:"pedido",targetId:"p-1",payment:payment({origem:"caixa_obra"}),workCashMovementId:"cx-1",
    }),now);
    const result=applyPayablePaymentCommand(paid.data,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_REVERSED,
      {targetType:"pedido",targetId:"p-1",paymentId:"pg-1",reason:"Duplicado",adjustmentId:"aj-2"},
      2,
    ),now);
    expect(result.ok).toBe(true);
    expect(result.data.pedidos[0].pagamentos[0]).toMatchObject({
      status:"estornado",motivoEstorno:"Duplicado",version:2,
    });
    expect(saldoPagamentoPedido(result.data.pedidos[0])).toBe(100);
    expect(calculateWorkCash(result.data,"o-1").saldo).toBe(100);
  });

  it("bloqueia estorno conciliado e período fechado",()=>{
    const reconciled={...base(),pedidos:[{
      ...order,pagamentos:[payment({transacaoId:"t-1",conciliado:true,status:"ativo",version:1})],
      version:2,
    }],transacoes:[{id:"t-1",data:"2026-07-28",valor:-60,status:"conciliado"}]};
    const blocked=applyPayablePaymentCommand(reconciled,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_REVERSED,
      {targetType:"pedido",targetId:"p-1",paymentId:"pg-1",reason:"Erro"},2,
    ),now);
    expect(blocked.reason).toMatch(/Desfaça a conciliação/);
    const closed={...base(),fechamentosFinanceiros:[{
      id:"f-1",status:"fechado",dataInicio:"2026-07-01",dataFim:"2026-07-31",
    }]};
    const record=applyPayablePaymentCommand(closed,command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"pedido",targetId:"p-1",payment:payment()},
    ),now);
    expect(record.reason).toMatch(/fechado/);
  });

  describe("conferência pedido × recebimento × nota antes de pagar (C1.4)",()=>{
    const pending=(patch={})=>({...base(),notasFiscais:[],pedidos:[{...order,
      itens:[{id:"i-1",qtd:100,precoUnit:10,qtdRecebida:0}],...patch}]});
    const pay=(data,valor,extra={},role="compras")=>applyPayablePaymentCommand(data,{...command(
      PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"pedido",targetId:"p-1",payment:payment({valor}),...extra},
    ),actorRole:role},now);

    it("sem recebimento e sem nota, o valor acima da tolerância segue como adiantamento",()=>{
      expect(pay(pending(),50).ok).toBe(true);
      const blocked=pay(pending(),60);
      expect(blocked.ok).toBe(true);
      expect(blocked.data.pedidos[0].pagamentos[0].workflowWarnings[0].code).toBe('PAYMENT_AHEAD_OF_CONFERENCE');
    });

    it("libera até o menor entre recebido e nota, mais a tolerância",()=>{
      const data=pending({itens:[{id:"i-1",qtd:100,precoUnit:10,qtdRecebida:60}]});
      data.notasFiscais=[{id:"nf-1",pedidoId:"p-1",obraId:"o-1",valorBruto:400,status:"aprovada"}];
      // conferido = min(recebido 600, nota 400) = 400; tolerância R$ 50.
      expect(pay(data,450).ok).toBe(true);
      expect(pay(data,460).data.pedidos[0].pagamentos[0].tipo).toBe('adiantamento');
    });

    it("adiantamento fica marcado e motivo ausente gera aviso, sem nova trava processual",()=>{
      const missing=pay(pending(),300,{adiantamento:true});
      expect(missing.ok).toBe(true);
      expect(missing.summary.workflowWarnings).toEqual(expect.arrayContaining([expect.objectContaining({code:'ADVANCE_REASON_MISSING'})]));
      expect(pay(pending(),300,{adiantamento:true,motivoAdiantamento:"Sinal de 30%"}).ok).toBe(true);
      // O formulário compartilhado envia o motivo, sem impor o tipo ao servidor.
      const ok=pay(pending(),300,{motivoAdiantamento:"Sinal de 30%"},"financeiro");
      expect(ok.ok).toBe(true);
      expect(ok.data.pedidos[0].pagamentos[0]).toMatchObject({tipo:"adiantamento",motivoAdiantamento:"Sinal de 30%"});
    });

    it("o navegador não marca sozinho o tipo do pagamento",()=>{
      const result=pay(base(),60,{payment:payment({valor:60,tipo:"adiantamento",motivoAdiantamento:"x"})});
      expect(result.data.pedidos[0].pagamentos[0]).toMatchObject({tipo:"conferido",motivoAdiantamento:""});
    });
  });
});


describe("comprovante anexado depois da baixa",()=>{
  const proof={id:"doc-1",nome:"pix.pdf",url:"https://example.test/pix.pdf",tipo:"application/pdf",tamanho:1200};
  const attach=(data,payload,expectedVersion)=>applyPayablePaymentCommand(data,command(
    PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED,{document:proof,...payload},expectedVersion),now);
  const paid=(patch={})=>{
    const result=applyPayablePaymentCommand(base(),command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"pedido",targetId:"p-1",payment:payment(patch),workCashMovementId:"cx-1"}),now);
    expect(result.ok,result.reason).toBe(true);
    return result.data;
  };
  const figures=data=>{
    const ledger=buildFinancialLedger(data);
    return [selectDRE(ledger,{competence:"2026-07"}),selectCashFlow(ledger),selectAccountsPayable(ledger).balanceCents,
      saldoPagamentoPedido(data.pedidos[0])];
  };

  it("acrescenta o comprovante à baixa sem mudar saldo, caixa nem DRE",()=>{
    const before=paid();
    const result=attach(before,{targetType:"pedido",targetId:"p-1",paymentId:"pg-1"},2);
    expect(result.ok,result.reason).toBe(true);
    const saved=result.data.pedidos[0].pagamentos[0];
    expect(saved.comprovantes).toMatchObject([{id:"doc-1",nome:"pix.pdf",url:"https://example.test/pix.pdf",
      enviadoPorId:"u-1",enviadoPor:"Ana",enviadoEm:now}]);
    expect(saved).toMatchObject({valor:60,data:"2026-07-28",origem:"empresa",status:"ativo"});
    expect(result.data.pedidos[0].version).toBe(3);
    expect(figures(result.data)).toEqual(figures(before));
  });

  it("repete o mesmo arquivo sem duplicar e limita a quantidade por baixa",()=>{
    const once=attach(paid(),{targetType:"pedido",targetId:"p-1",paymentId:"pg-1"},2).data;
    const again=attach(once,{targetType:"pedido",targetId:"p-1",paymentId:"pg-1"},3);
    expect(again.ok).toBe(true);
    expect(again.data.pedidos[0].pagamentos[0].comprovantes).toHaveLength(1);
    const full=paid({comprovantes:Array.from({length:10},(_,index)=>({id:`d-${index}`,nome:"a.pdf",url:"https://example.test/a.pdf"}))});
    expect(attach(full,{targetType:"pedido",targetId:"p-1",paymentId:"pg-1"},2)).toMatchObject({ok:false,reason:expect.stringContaining("até 10")});
  });

  it("leva o comprovante ao espelho no pedido e à saída do caixa da obra",()=>{
    const recorded=applyPayablePaymentCommand(base(),command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"nota",targetId:"nf-conf",payment:payment({origem:"caixa_obra"}),workCashMovementId:"cx-1"},0),now);
    expect(recorded.ok,recorded.reason).toBe(true);
    const result=attach(recorded.data,{targetType:"nota",targetId:"nf-conf",paymentId:"pg-1"},
      recorded.data.notasFiscais[0].version);
    expect(result.ok,result.reason).toBe(true);
    expect(result.data.notasFiscais[0].pagamentos[0].comprovantes).toMatchObject([{id:"doc-1"}]);
    expect(result.data.pedidos[0].pagamentos[0].comprovantes).toMatchObject([{id:"doc-1"}]);
    expect(result.data.caixaObra[0].documentos).toMatchObject([{id:"doc-1"}]);
    expect(calculateWorkCash(result.data,"o-1").saldo).toBe(calculateWorkCash(recorded.data,"o-1").saldo);
  });

  it("aceita a rota autenticada do OneDrive, que é o endereço devolvido a quem não é administrador",()=>{
    const url="/api/microsoft/onedrive?action=file&companyId=c&driveId=d&itemId=i&sig=s";
    const result=attach(paid(),{targetType:"pedido",targetId:"p-1",paymentId:"pg-1",document:{...proof,url,path:"i",tamanho:"1e999"}},2);
    expect(result.ok,result.reason).toBe(true);
    expect(result.data.pedidos[0].pagamentos[0].comprovantes).toMatchObject([{url,path:"i",tamanho:0}]);
    expect(paymentEvidence(result.data.pedidos[0].pagamentos[0]).hasProof).toBe(true);
  });

  it("pelo espelho do pedido, o comprovante chega também à baixa da nota de origem",()=>{
    const recorded=applyPayablePaymentCommand(base(),command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
      {targetType:"nota",targetId:"nf-conf",payment:payment()},0),now).data;
    expect(recorded.pedidos[0].pagamentos[0].notaFiscalId).toBe("nf-conf");
    const target={targetType:"pedido",targetId:"p-1",paymentId:"pg-1"};
    expect(paymentProofTouchesInvoice(recorded,target)).toBe(true);
    expect(paymentProofTouchesInvoice(paid(),target)).toBe(false);
    const result=attach(recorded,target,recorded.pedidos[0].version);
    expect(result.ok,result.reason).toBe(true);
    expect(result.data.notasFiscais[0].pagamentos[0].comprovantes).toMatchObject([{id:"doc-1"}]);
    const elsewhere={...recorded,notasFiscais:[{...recorded.notasFiscais[0],obraId:"o-2"}]};
    expect(attach(elsewhere,target,recorded.pedidos[0].version).data.notasFiscais[0].pagamentos[0].comprovantes).toEqual([]);
  });

  it("recusa endereço inseguro, baixa estornada e versão desatualizada",()=>{
    const data=paid(),target={targetType:"pedido",targetId:"p-1",paymentId:"pg-1"};
    for(const document of [{...proof,url:"http://example.test/pix.pdf"},{...proof,url:"javascript:alert(1)"},{...proof,id:""},null]){
      expect(attach(data,{...target,document},2)).toMatchObject({ok:false,reason:"Envie o arquivo do comprovante antes de anexar."});
    }
    expect(attach(data,target,1)).toMatchObject({ok:false,reason:expect.stringContaining("alterada por outra pessoa")});
    expect(attach(data,{...target,paymentId:"outro"},2)).toMatchObject({ok:false,reason:"Pagamento não encontrado ou já estornado."});
    const reversed=applyPayablePaymentCommand(data,command(PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_REVERSED,
      {...target,reason:"Lançado em duplicidade"},2),now);
    expect(reversed.ok,reversed.reason).toBe(true);
    expect(attach(reversed.data,target,3)).toMatchObject({ok:false,reason:"Pagamento não encontrado ou já estornado."});
  });
});
