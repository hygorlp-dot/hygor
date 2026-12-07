import {describe, expect, it} from "vitest";
import {buildLegacyFinancialFacts} from "./financial-shadow.js";
import {buildProcurementFinancialFacts, compareProcurementDreRecognition} from "./procurement-financial-facts.js";
import {buildFinancialLedger, selectDRE, selectCashFlow,selectAccountsPayable,selectCommitments} from "../src/domains/financeiro/ledger.js";
import {applyOperationalCommand,OPERATIONAL_COMMAND as CMD} from '../src/domains/sync/operational-commands.js';
import {buildRequestedDreProjectionRows} from './dre-projection.js';
import {validateOperationalCommandScope} from './operational-command-policy.js';
import {purchaseDreEvidence} from '../src/domains/compras/purchase-dre-evidence.js';
import {workPurchaseNegotiations} from '../src/domains/compras/work-negotiation.js';
import {validateProcurementChain} from './procurement-chain-policy.js';
import {LOCAL_MESSAGE_MODE,messageDraftItems,readLocalMessage} from '../src/domains/compras/message-request.js';

const order = {id:"p1",obraId:"o1",numero:"PC-01",status:"enviado",data:"2026-06-26",
  itens:[{qtd:10,precoUnit:25,qtdRecebida:10}],
  pagamentos:[{id:"pag1",valor:250,data:"2026-07-01",origem:"caixa_obra"}]};
const invoice = {id:"nf1",pedidoId:"p1",obraId:"o1",status:"reconhecida",valorBruto:250,
  emissao:"2026-08-01",pagamentos:[{id:"pag1",valor:250,data:"2026-07-01",origem:"caixa_obra"}]};
const canonical = facts => facts.filter(f=>f.recognizedAmount>0).map(f=>({event_type:"cost_recognized",
  source_type:f.legacyType,source_id:f.legacyId,effective_date:f.date,
  payload:{active:true,amount:f.recognizedAmount,obraId:f.obraId,category:f.category}}));

describe("Compras usa o mesmo reconhecimento do DRE",()=>{
  it('recebe uma entrada C8 confirmada sem fato financeiro e reconhece a nota posterior na obra vinculada',()=>{
    const material={id:'cement',descricao:'Cimento CP II',unidade:'UN',precoMedio:30};
    const source='Cimento CP II; 7; UN';
    const rows=readLocalMessage(source);
    const initial={obras:[{id:'a'},{id:'b'},{id:'c'}],materiais:[material],fornecedores:[{id:'supplier'}]};
    const buyer={id:'buyer',role:'compras',active:true};
    const items=messageDraftItems({itens:[rows[0].item]},[material],()=> 'cement-line')
      .map(item=>({...item,entradaAssistida:'catalogo',quantidade:Number(item.quantidade)}));
    const request={id:'from-txt',obraId:'a',necessidade:'2026-11-10',itens:items,
      origemMensagem:{modo:LOCAL_MESSAGE_MODE,texto:source,arquivoNome:'lista.txt',linhasIncluidas:[1]}};
    const command=(type,payload)=>({type,payload,expectedVersion:0,idempotencyKey:`c8-${type}-${payload.request?.id||'first'}`,
      now:'2026-11-01T12:00:00Z',actorId:buyer.id,actorName:'Compras QA',actorRole:buyer.role});
    const register=command(CMD.PURCHASE_REQUEST_SAVED,{request});
    expect(validateOperationalCommandScope({data:initial,command:register,user:{...buyer,obraId:'b'}}).ok).toBe(false);
    const saved=applyOperationalCommand(initial,register);
    expect(saved.ok,saved.reason).toBe(true);
    expect(saved.data.solicitacoesCompra[0]).toMatchObject({obraId:'a',origemMensagem:{arquivoNome:'lista.txt'},status:'enviada'});
    expect(saved.data.solicitacoesCompra[0].aprovacaoInstanciaId).toBeTruthy();
    const prospect=buildFinancialLedger(saved.data);
    expect(prospect.events).toEqual(buildFinancialLedger(initial).events);
    expect(saved.data.movEstoque||[]).toEqual([]);
    const duplicate=applyOperationalCommand(saved.data,command(CMD.PURCHASE_REQUEST_SAVED,{request:{...request,id:'other-c8',origemMensagem:{...request.origemMensagem,texto:`  ${source}\r\n`}}}));
    expect(duplicate).toMatchObject({ok:false,reason:expect.stringMatching(/já consta/)});
    const retired=applyOperationalCommand({...initial,materiais:[{...material,ativo:false}]},register);
    expect(retired).toMatchObject({ok:false,reason:expect.stringMatching(/catálogo ativo/)});
    const other=applyOperationalCommand(saved.data,command(CMD.PURCHASE_REQUEST_SAVED,{request:{...request,id:'from-txt-b',obraId:'b'}}));
    expect(other.ok,other.reason).toBe(true);
    const scopes=['a','b','c'].map(scope=>({scope,year:2026,month:10}));
    const recognized=data=>buildRequestedDreProjectionRows(data,scopes).map(row=>row.payload.totalCustos);
    expect(recognized(other.data)).toEqual([0,0,0]);
    const orderCommand=command(CMD.PURCHASE_ORDER_SAVED,{order:{id:'order-a',numero:'PC-A',obraId:'a',solicitacaoId:request.id,
      fornecedorId:'supplier',data:'2026-11-01',status:'enviado',origemPagamento:'empresa',
      itens:[{id:'order-line',materialId:'cement',solicitacaoItemId:'cement-line',qtd:7,precoUnit:30,unidadeRef:'UN'}]}});
    const ordered=applyOperationalCommand(other.data,orderCommand);
    expect(ordered.ok,ordered.reason).toBe(true);
    expect(recognized(ordered.data)).toEqual([0,0,0]);
    expect(selectCommitments(buildFinancialLedger(ordered.data),{obraId:'a'}).balanceCents).toBe(21000);
    const invoiceCommand=command(CMD.INVOICE_SAVED,{invoice:{id:'nf-a',numero:'210',obraId:'a',pedidoId:'order-a',
      fornecedorId:'supplier',tipo:'nfe',emissao:'2026-11-02',vencimento:'2026-11-20',valorBruto:210,retencoes:{},rateios:[],documentos:[]}});
    const invoiced=applyOperationalCommand(ordered.data,{...invoiceCommand,actorRole:'admin'});
    expect(invoiced.ok,invoiced.reason).toBe(true);
    expect(recognized(invoiced.data)).toEqual([210,0,0]);
    expect(selectCashFlow(buildFinancialLedger(invoiced.data)).cashOutCents).toBe(0);
  });
  it('agrupa apenas a identidade confirmada do insumo, com unidade válida e sem repetir demanda comprometida',()=>{
    const line={id:'line',materialId:'m',descricaoRef:'Aço',unidadeRef:'KG',quantidade:5};
    const request=(obraId,item,date='2026-10-23')=>({id:obraId,obraId,status:'em_analise',criadoEm:date,itens:[item]});
    const data={materiais:[{id:'m',descricao:'Aço',unidade:'KG'},{id:'other',descricao:'Aço',unidade:'KG'}],
      solicitacoesCompra:[
        request('a',line),
        request('b',{...line,unidadeCompra:'CX',fatorConversao:2}),
        request('c',{...line,materialId:'other'}),
        request('missing',{...line,materialId:''}),
        request('invalid',{...line,unidadeCompra:'CX'}),
        request('dated',line,'2026-10-12'),
        request('sent',line),
      ],
      pedidos:[{id:'p',obraId:'sent',status:'enviado',solicitacaoId:'sent',itens:[{solicitacaoItemId:'line'}]}],
    };
    const scope={workIds:data.solicitacoesCompra.map(item=>item.obraId),today:'2026-10-23',actorRole:'compras'};
    const groups=workPurchaseNegotiations(data,scope);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({id:'m',quantity:15,workCount:2,unit:'KG',suppliers:[]});
    expect(groups[0].rows.map(item=>item.request.obraId)).toEqual(['a','b']);
  });
  it('confere o C7 pelo total de cada cotação e reconhece as notas somente na obra de origem',()=>{
    const materials=[{id:'cement',descricao:'Cimento',unidade:'UN'},{id:'steel',descricao:'Aço',unidade:'KG'}];
    const requests=['a','b'].map(obraId=>({id:`req-${obraId}`,obraId,status:'enviada',criadoEm:'2026-10-21',
      itens:[{id:`item-${obraId}`,materialId:'cement',unidadeRef:'UN',quantidade:obraId==='a'?3:6},
        ...(obraId==='a'?[{id:'item-steel',materialId:'steel',unidadeRef:'KG',quantidade:1}]:[])]}));
    let data={materiais:materials,fornecedores:[{id:'supplier',nome:'Fornecedor QA'},{id:'alternative',nome:'Fornecedor alternativo'}],
      obras:[{id:'a'},{id:'b'},{id:'c'}],solicitacoesCompra:requests,cotacoes:[],pedidos:[]};
    const buyer={id:'buyer',role:'compras',active:true};
    let sequence=0;
    const apply=(type,payload,expectedVersion=0,actorRole=buyer.role)=>{
      const command={type,payload,expectedVersion,actorId:buyer.id,actorName:'Compras QA',actorRole,
        idempotencyKey:`c7-${type}-${++sequence}`,now:'2026-10-23T15:00:00Z'};
      const result=applyOperationalCommand(data,command);
      expect(result.ok,result.reason).toBe(true);
      data=result.data;
    };
    for(const request of requests){
      apply(CMD.QUOTATION_SAVED,{quote:{id:`quote-${request.obraId}`,obraId:request.obraId,solicitacaoId:request.id,data:'2026-10-23',
        itens:request.itens.map(item=>({...item,qtd:item.quantidade,solicitacaoItemId:item.id})),
        propostas:[{id:'offer',fornecedorId:'supplier',prazoDias:2,
          precos:Object.fromEntries(request.itens.map(item=>[item.id,1000])),
          custoFinal:{frete:request.obraId==='a'?0.02:0,desconto:request.obraId==='a'?0.01:0,impostos:0,despesas:0}},
          {id:'alternative',fornecedorId:'alternative',prazoDias:3,
            precos:Object.fromEntries(request.itens.map(item=>[item.id,2000]))}]}});
    }
    const scope={workIds:['a','b','c'],today:'2026-10-23',actorRole:'compras'};
    const before=JSON.stringify(data);
    const [preview]=workPurchaseNegotiations(data,scope);
    expect(preview).toMatchObject({quantity:9,workCount:2,suppliers:[{id:'supplier',totalCents:900001}]});
    expect(preview.rows.map(row=>row.offers.get('supplier'))).toEqual([
      {amountCents:300001,quoteCents:400001,needsReview:false},
      {amountCents:600000,quoteCents:600000,needsReview:true},
    ]);
    expect(workPurchaseNegotiations(data,{...scope,workIds:['a']})).toEqual([]);
    expect(JSON.stringify(data)).toBe(before);
    for(const quote of [...data.cotacoes]){
      const decision={quoteId:quote.id,date:'2026-10-23',choices:Object.fromEntries(quote.itens.map(item=>[item.id,'offer'])),
        orders:{supplier:{orderId:`order-${quote.obraId}`,number:`PC-${quote.obraId}`}}};
      const denied=validateOperationalCommandScope({data,command:{type:CMD.QUOTE_MAP_DECIDED,payload:decision},user:{...buyer,obraId:'c'}});
      expect(denied.ok).toBe(false);
      apply(CMD.QUOTE_MAP_DECIDED,decision,quote.version);
    }
    expect(validateProcurementChain(data)).toBe('');
    expect(data.pedidos.map(order=>order.workflowWarnings.some(warning=>warning.code==='QUOTE_APPROVAL_LIMIT_EXCEEDED'))).toEqual([false,true]);
    const ledger=buildFinancialLedger(data);
    expect(['a','b'].map(obraId=>selectCommitments(ledger,{obraId}).balanceCents)).toEqual([400001,600000]);
    expect(selectDRE(ledger).costCents).toBe(0);
    expect(selectCashFlow(ledger).cashOutCents).toBe(0);
    const orderA=data.pedidos.find(item=>item.id==='order-a');
    const cement=orderA.itens.find(item=>item.materialId==='cement');
    apply(CMD.PURCHASE_RECEIPT_RECORDED,{pedidoId:orderA.id,receivedQuantities:{[cement.id]:1},
      stockEntries:[{id:'c7-stock-a',receiptId:'c7-receipt-a',pedidoItemId:cement.id,pedidoId:orderA.id,
        obraId:'a',materialId:'cement',qtd:1,qtdCompra:1,valorUnit:cement.precoUnit,data:'2026-10-23'}]},orderA.version);
    expect(data.movEstoque).toMatchObject([{obraId:'a',pedidoId:orderA.id,qtd:1}]);
    expect(data.pedidos.find(item=>item.id==='order-b').itens[0].qtdRecebida).toBe(0);
    expect(selectDRE(buildFinancialLedger(data)).costCents).toBe(0);
    for(const [obraId,emissao,valorBruto] of [['a','2026-10-30',4000.01],['b','2026-11-01',6000]]){
      apply(CMD.INVOICE_SAVED,{invoice:{id:`invoice-${obraId}`,obraId,pedidoId:`order-${obraId}`,numero:`NF-${obraId}`,tipo:'nfe',
        fornecedorId:'supplier',emissao,vencimento:'2026-11-30',valorBruto,retencoes:{},rateios:[],documentos:[]}},0,'admin');
    }
    const periods=[{scope:'a',month:9},{scope:'b',month:9},{scope:'a',month:10},{scope:'b',month:10},{scope:'c',month:10}];
    const projected=()=>buildRequestedDreProjectionRows(data,periods.map(period=>({...period,year:2026}))).map(row=>row.payload.totalCustos);
    expect(projected()).toEqual([4000.01,0,0,6000,0]);
    const note=data.notasFiscais.find(item=>item.id==='invoice-b');
    apply(CMD.INVOICE_REJECTED,{invoiceId:note.id,reason:'Documento devolvido ao fornecedor'},note.version,'admin');
    expect(projected()).toEqual([4000.01,0,0,0,0]);
  });
  it('concilia três pagadores e uma despesa administrativa nas projeções da empresa e das obras',()=>{
    const actor={id:'fin',role:'financeiro',active:true};
    let data={obras:[{id:'a',name:'Obra A',hasCaixa:true},{id:'b',name:'Obra B'}],
      pedidos:[{...order,obraId:'a',pagamentos:[],data:'2026-10-15',itens:[{qtd:10,qtdRecebida:10,precoUnit:100}]}],
      notasFiscais:[{...invoice,obraId:'a',emissao:'2026-10-30',status:'aprovada',valorBruto:1000,version:1,pagamentos:[]}]};
    const apply=command=>{
      const result=applyOperationalCommand(data,{...command,actorId:actor.id,actorName:'QA',actorRole:actor.role,now:'2026-11-08T12:00:00Z'});
      expect(result.ok,result.reason).toBe(true);data=result.data;
    };
    const pay=(origem,valor,index)=>({type:CMD.PAYABLE_PAYMENT_RECORDED,idempotencyKey:`c6-payment-${index}`,expectedVersion:index,
      payload:{targetType:'nota',targetId:'nf1',workCashMovementId:origem==='caixa_obra'?'work-payment':'',
        payment:{id:`pg-${index}`,origem,valor,data:'2026-11-08'}}});
    expect(validateOperationalCommandScope({data,command:pay('empresa',100,1),user:{...actor,obraId:'b'}}).ok).toBe(false);
    apply(pay('empresa',300,1));apply(pay('caixa_obra',200,2));apply(pay('cliente_direto',100,3));
    apply({type:CMD.COMPANY_EXPENSE_SAVED,idempotencyKey:'c6-admin-expense',expectedVersion:0,
      payload:{expense:{id:'admin-1',competencia:'2026-10',descricao:'Insumos do escritório',categoria:'material_adm',centroCusto:'engenharia',valor:80}}});
    const ledger=buildFinancialLedger(data);
    expect(selectDRE(ledger,{obraId:'a',competence:'2026-10'}).costs).toBe(1000);
    expect(selectDRE(ledger,{obraId:'a',competence:'2026-11'}).costs).toBe(0);
    expect(selectDRE(ledger,{obraId:'b',competence:'2026-10'}).costs).toBe(0);
    expect(selectCashFlow(ledger,{obraId:'a',startDate:'2026-11-01',endDate:'2026-11-30',competence:'2026-11'}))
      .toMatchObject({cashOut:500,thirdPartyPaid:100});
    expect(selectAccountsPayable(ledger,{obraId:'a'}).balanceCents).toBe(40000);
    expect(purchaseDreEvidence(data,{orders:data.pedidos,invoices:data.notasFiscais},'a')).toMatchObject({
      companyPaidCents:30000,workCashPaidCents:20000,clientPaidCents:10000,costCents:100000});
    const [work,control,company,settlementMonth]=buildRequestedDreProjectionRows(data,[
      ...['a','b','company_dre'].map(scope=>({year:2026,month:9,scope})),
      {year:2026,month:10,scope:'a'},
    ]);
    expect(work.payload.totalCustos).toBe(1000);expect(control.payload.totalCustos).toBe(0);
    expect(settlementMonth.payload.totalCustos).toBe(0);
    expect(company.payload.despEmp).toEqual([expect.objectContaining({id:'admin-1',centroCusto:'engenharia',categoria:'material_adm',valor:80})]);
    expect(company.payload.totalDespOp).toBe(80);
  });
  it("concilia o caso C0 em duas competências e isola as obras",()=>{
    const payment={id:"partial",valor:300,data:"2026-12-03",origem:"caixa_obra"};
    const data={
      obras:[{id:"a"},{id:"b"}],
      pedidos:[{...order,obraId:"a",data:"2026-11-15",itens:[{qtd:100,precoUnit:10,qtdRecebida:60}],pagamentos:[payment]}],
      notasFiscais:[{...invoice,obraId:"a",valorBruto:600,emissao:"2026-11-25",pagamentos:[payment]}],
    };
    const facts=buildProcurementFinancialFacts(data),ledger=buildFinancialLedger(data);
    expect(facts).toMatchObject([{obraId:"a",titleAmount:1000,recognizedAmount:0,settlements:[]},
      {obraId:"a",titleAmount:600,recognizedAmount:600,settlements:[{amount:300,date:"2026-12-03"}]}]);
    expect(selectDRE(ledger,{obraId:"a",competence:"2026-11"}).costs).toBe(600);
    expect(selectDRE(ledger,{obraId:"a",competence:"2026-12"}).costs).toBe(0);
    expect(selectDRE(ledger,{obraId:"b",competence:"2026-11"}).costs).toBe(0);
    expect(selectCashFlow(ledger).cashOut).toBe(300);
    expect(compareProcurementDreRecognition(data,canonical(facts))).toEqual([]);
  });
  it("receber e pagar não reconhece custo nem cria documento; preserva pagamento real",()=>{
    const data={pedidos:[structuredClone(order)],notasFiscais:[]};const before=structuredClone(data);
    const facts=buildLegacyFinancialFacts(data,{includeDreSnapshots:false}).facts;
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({recognizedAmount:0,titleAmount:250,metadata:{financialKind:"commitment"},
      settlements:[{legacyId:"pag1",amount:250,date:"2026-07-01"}]});
    expect(data).toEqual(before);
    expect(selectDRE(buildFinancialLedger(data)).costs).toBe(0);
    expect(selectCashFlow(buildFinancialLedger(data)).cashOut).toBe(250);
    expect(compareProcurementDreRecognition(data,canonical(facts))).toEqual([]);
  });
  it("reconhece documento existente na competência e não duplica pagamento espelhado no pedido",()=>{
    const data={pedidos:[order],notasFiscais:[invoice]};
    const facts=buildProcurementFinancialFacts(data);
    expect(facts.find(f=>f.legacyType==="pedido").settlements).toEqual([]);
    expect(facts.find(f=>f.legacyType==="nota_fiscal")).toMatchObject({recognizedAmount:250,date:"2026-08-01"});
    expect(facts.flatMap(f=>f.settlements)).toHaveLength(1);
    expect(selectDRE(buildFinancialLedger(data),{competence:"2026-08"}).costs).toBe(250);
    expect(compareProcurementDreRecognition(data,canonical(facts))).toEqual([]);
  });
  it("respeita cancelamentos, estornos e rascunhos",()=>{
    expect(buildProcurementFinancialFacts({pedidos:[{...order,status:"cancelado"}],notasFiscais:[{...invoice,status:"cancelada"}]})).toEqual([]);
    expect(buildProcurementFinancialFacts({pedidos:[{...order,status:"rascunho"}],notasFiscais:[{...invoice,status:"rascunho"}]})).toEqual([]);
  });
  it("nota cancelada não apaga o pagamento real que continua ativo no pedido",()=>{
    const data={pedidos:[order],notasFiscais:[{...invoice,status:"cancelada"}]};
    expect(selectCashFlow(buildFinancialLedger(data)).cashOut).toBe(250);
    expect(buildProcurementFinancialFacts(data)[0].settlements[0].legacyId).toBe("pag1");
  });
  it("não reconhece novamente documento vinculado à medição de terceiro",()=>{
    const facts=buildProcurementFinancialFacts({notasFiscais:[{...invoice,medicaoTercId:"m1"}],medicoesTerc:[{id:"m1",obraId:"o1",total:250,data:"2026-08-01"}]});
    expect(facts).toEqual([]);
  });
  it("rateia custo por obra sem fabricar pagamentos",()=>{
    const data={notasFiscais:[{...invoice,pagamentos:[],rateios:[{id:"r1",obraId:"o1",valor:100},{id:"r2",obraId:"o2",valor:150}]}]};
    const facts=buildProcurementFinancialFacts(data);
    expect(facts.map(f=>[f.obraId,f.recognizedAmount])).toEqual([["o1",100],["o2",150]]);
    expect(facts.flatMap(f=>f.settlements)).toEqual([]);
    expect(compareProcurementDreRecognition(data,canonical(facts))).toEqual([]);
  });
  it("agrupa rateios da mesma obra sem duplicar a liquidação",()=>{
    const data={notasFiscais:[{...invoice,rateios:[{id:"r1",obraId:"o1",valor:100},{id:"r2",obraId:"o1",valor:150}]}]};
    const facts=buildProcurementFinancialFacts(data);
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({titleAmount:250,recognizedAmount:250});
    expect(facts[0].settlements).toHaveLength(1);
  });
  it("preserva data do documento e reconhece pela competência informada",()=>{
    const data={notasFiscais:[{...invoice,competencia:"2026-09"}]};
    const facts=buildProcurementFinancialFacts(data);
    expect(facts[0]).toMatchObject({date:"2026-09-01",metadata:{documentDate:"2026-08-01",competence:"2026-09"}});
    expect(compareProcurementDreRecognition(data,canonical(facts))).toEqual([]);
  });
  it("o gate detecta custo de pedido indevido mesmo se a própria sombra concordar",()=>{
    const events=[{event_type:"cost_recognized",effective_date:"2026-06-26",payload:{active:true,category:"purchases",obraId:"o1",amount:250}}];
    expect(compareProcurementDreRecognition({pedidos:[order]},events)).toEqual([{scope:"o1|2026-06",expectedCents:0,actualCents:25000,differenceCents:25000}]);
  });
  it("o gate detecta competência e obra erradas, e ignora evento desativado",()=>{
    const data={notasFiscais:[invoice]};const events=canonical(buildProcurementFinancialFacts(data));
    events[0].effective_date="2026-07-01";
    expect(compareProcurementDreRecognition(data,events)).toHaveLength(2);
    events[0].effective_date="2026-08-01";events[0].payload.obraId="o2";
    expect(compareProcurementDreRecognition(data,events)).toHaveLength(2);
    expect(compareProcurementDreRecognition({},[{...events[0],payload:{...events[0].payload,active:false}}])).toEqual([]);
  });
});

describe("pagamento direto do cliente (D-C)", () => {
  it("continua sendo liquidação do título, mesmo fora do caixa da empresa", () => {
    const data = {pedidos:[{...order, pagamentos:[{id:"pg-cli", valor:250, data:"2026-07-01", origem:"cliente_direto"}]}], notasFiscais:[]};
    const facts = buildProcurementFinancialFacts(data);
    expect(facts.find(f=>f.legacyType==="pedido").settlements).toMatchObject([{legacyId:"pg-cli", amount:250}]);
    expect(selectCashFlow(buildFinancialLedger(data)).cashOut).toBe(0);
  });
});
