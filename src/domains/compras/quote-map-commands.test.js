import { describe,expect,it } from "vitest";
import { applyPurchaseOrderCommand,previsaoPeloPrazo,PURCHASE_ORDER_COMMAND } from "./purchase-order-commands.js";
import { applyPurchaseCancellationCommand,PURCHASE_CANCELLATION_COMMAND } from "./purchase-cancellation-command.js";
import { mapaDaCotacao,sugestaoDeEscolhas } from "./quote-map.js";
import { participantesDaCotacao,quoteResponseScope,reviewSupplierResponse,storeSupplierResponse } from "./supplier-quote-response.js";
import { supplierResponseQueue } from "./quote-review.js";
import {buildFinancialLedger,selectCashFlow,selectDRE} from "../financeiro/ledger.js";

const now="2026-07-28T12:00:00.000Z";
const ITENS=20;
const base=()=>({
  obras:[{id:"o-1"}],
  fornecedores:["f-1","f-2","f-3"].map(id=>({id,nome:id,ativo:true})),
  materiais:Array.from({length:ITENS},(_,i)=>({id:`m-${i}`,descricao:`Insumo ${i}`,unidade:"UN"})),
  solicitacoesCompra:[{id:"s-1",obraId:"o-1",status:"enviada",cotacaoIds:[]}],
  cotacoes:[],pedidos:[],fechamentosFinanceiros:[],
});
const command=(type,payload,expectedVersion=0,patch={})=>({
  type,payload,expectedVersion,actorId:"u-1",actorName:"Compras",actorRole:"compras",
  idempotencyKey:`command-${type.toLowerCase()}-${Math.random()}`,...patch,
});
// f-1 é o mais barato nos itens pares, f-2 nos ímpares; f-3 sempre mais caro.
const rawQuote=()=>({
  id:"c-1",obraId:"o-1",solicitacaoId:"s-1",data:"2026-07-28",
  itens:Array.from({length:ITENS},(_,i)=>({id:`ci-${i}`,materialId:`m-${i}`,qtd:2,unidadeRef:"UN"})),
  propostas:[
    {id:"pr-1",fornecedorId:"f-1",prazoDias:5,precos:Object.fromEntries(Array.from({length:ITENS},(_,i)=>[`ci-${i}`,i%2?12:10]))},
    {id:"pr-2",fornecedorId:"f-2",prazoDias:3,precos:Object.fromEntries(Array.from({length:ITENS},(_,i)=>[`ci-${i}`,i%2?10:12]))},
    {id:"pr-3",fornecedorId:"f-3",prazoDias:1,precos:Object.fromEntries(Array.from({length:ITENS},(_,i)=>[`ci-${i}`,15]))},
  ],
});
const saveQuote=(data=base(),quote=rawQuote())=>applyPurchaseOrderCommand(data,command(
  PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote},
),now);
const orders={"f-1":{orderId:"p-1",number:"PC-001"},"f-2":{orderId:"p-2",number:"PC-002"},"f-3":{orderId:"p-3",number:"PC-003"}};
const decide=(data,choices,extra={},version=1,patch={})=>applyPurchaseOrderCommand(data,command(
  PURCHASE_ORDER_COMMAND.QUOTE_MAP_DECIDED,
  {quoteId:"c-1",choices,orders,date:"2026-07-28",...extra},version,patch,
),now);

describe("mapa de cotação com vários itens (C1.3)",()=>{
  it("compara apenas o saldo com propostas revisadas e gera compromisso sem custo ou caixa",()=>{
    const data=saveQuote().data;
    const quote=data.cotacoes[0];
    delete quote.propostas[1].precos["ci-0"];
    quote.respostasFornecedor=[{proposalId:"pr-3",status:"pendente"}];
    expect(mapaDaCotacao(quote)).toMatchObject({totalPendente:20,coberturaPorProposta:{"pr-1":20,"pr-2":19}});
    expect(mapaDaCotacao(quote).coberturaPorProposta).not.toHaveProperty("pr-3");
    const result=decide(data,{"ci-0":"pr-1","ci-1":"pr-2"});
    expect(result.ok).toBe(true);
    expect(mapaDaCotacao(result.data.cotacoes[0])).toMatchObject({totalPendente:18,coberturaPorProposta:{"pr-1":18,"pr-2":18}});
    expect(decide(result.data,{"ci-2":"pr-1"}).reason).toMatch(/outra pessoa/);
    const ledger=buildFinancialLedger(result.data);
    expect(ledger.events.filter(event=>event.effect==="commitment_increase").map(event=>event.amountCents)).toEqual([2000,2000]);
    expect(selectDRE(ledger,{obraId:"o-1",competence:"2026-07"}).costs).toBe(0);
    expect(selectCashFlow(ledger).cashOut).toBe(0);
  });

  it("preserva as condições ao rejeitar duas propostas do mesmo fornecedor no mesmo pedido",()=>{
    const data=saveQuote().data;
    data.cotacoes[0].propostas[1].fornecedorId="f-1";
    const result=decide(data,{"ci-0":"pr-1","ci-1":"pr-2"});
    expect(result).toMatchObject({ok:false,reason:expect.stringContaining("única proposta por fornecedor")});
    expect(data.pedidos).toEqual([]);
  });
  it("solicitação de 20 itens vira 1 cotação e um pedido por fornecedor vencedor",()=>{
    const saved=saveQuote();
    expect(saved.ok).toBe(true);
    const quote=saved.data.cotacoes[0];
    expect(quote.itens).toHaveLength(ITENS);
    expect(quote.materialId).toBe("m-0");
    const mapa=mapaDaCotacao(quote);
    expect(mapa.linhas[0].melhorPropostaId).toBe("pr-1");
    expect(mapa.linhas[1].melhorPropostaId).toBe("pr-2");
    const result=decide(saved.data,sugestaoDeEscolhas(quote));
    expect(result.ok).toBe(true);
    expect(result.data.pedidos.map(item=>item.id)).toEqual(["p-1","p-2"]);
    const [p1,p2]=result.data.pedidos;
    expect(p1).toMatchObject({fornecedorId:"f-1",cotacaoId:"c-1",solicitacaoId:"s-1",numero:"PC-001"});
    expect(p1.itens).toHaveLength(10);
    expect(p2.itens).toHaveLength(10);
    expect(p1.itens.every(item=>item.precoUnit===10)).toBe(true);
    expect(p2.itens[0]).toMatchObject({id:"p-2-ci-1",materialId:"m-1",qtd:2,precoUnit:10,cotacaoItemId:"ci-1"});
    const decided=result.data.cotacoes[0];
    expect(decided).toMatchObject({status:"decidida",pedidoIds:["p-1","p-2"],pedidoId:"p-1",version:2});
    // Economia: (15-10) x 2 por item.
    expect(decided.economia).toBe(ITENS*10);
    expect(decided.decisoes["ci-3"]).toMatchObject({propostaId:"pr-2",pedidoId:"p-2"});
    expect(result.data.solicitacoesCompra[0]).toMatchObject({status:"pedido_gerado",pedidoId:"p-1",pedidoIds:["p-1","p-2"]});
  });

  it("avisa justificativa ausente por item sem bloquear a decisão",()=>{
    const saved=saveQuote();
    const choices={...sugestaoDeEscolhas(saved.data.cotacoes[0]),"ci-0":"pr-3"};
    expect(decide(saved.data,choices).summary.workflowWarnings.some(w=>w.code==='QUOTE_JUSTIFICATION_MISSING')).toBe(true);
    const ok=decide(saved.data,choices,{justifications:{"ci-0":"Prazo de 1 dia"}});
    expect(ok.ok).toBe(true);
    expect(ok.data.pedidos.find(item=>item.fornecedorId==="f-3").itens).toHaveLength(1);
    expect(ok.data.cotacoes[0].decisoes["ci-0"].justificativa).toBe("Prazo de 1 dia");

    const single=rawQuote();
    single.propostas=single.propostas.map(p=>p.id==="pr-1"?p:{...p,precos:Object.fromEntries(Object.entries(p.precos).filter(([k])=>k!=="ci-0"))});
    const savedSingle=saveQuote(base(),single);
    expect(decide(savedSingle.data,{'ci-0':'pr-1'}).summary.workflowWarnings.some(w=>w.code==='QUOTE_JUSTIFICATION_MISSING')).toBe(true);
  });

  it("decide por partes: itens sem escolha ficam pendentes e não se decide o mesmo item duas vezes",()=>{
    const saved=saveQuote();
    const first=decide(saved.data,{"ci-0":"pr-1","ci-2":"pr-1"});
    expect(first.ok).toBe(true);
    expect(first.data.cotacoes[0]).toMatchObject({status:"aberta",pedidoIds:["p-1"]});
    expect(decide(first.data,{"ci-0":"pr-1"},{},2).reason).toMatch(/já virou pedido/);
    const rest=Object.fromEntries(Array.from({length:ITENS},(_,i)=>[`ci-${i}`,i%2?"pr-2":"pr-1"]).filter(([k])=>!["ci-0","ci-2"].includes(k)));
    const second=decide(first.data,rest,{orders:{...orders,"f-1":{orderId:"p-4",number:"PC-004"}}},2);
    expect(second.ok).toBe(true);
    expect(second.data.cotacoes[0]).toMatchObject({status:"decidida",pedidoIds:["p-1","p-2","p-4"]});
    expect(second.data.cotacoes[0].economia).toBe(ITENS*10);
  });

  it("a alçada vale para a soma dos pedidos gerados pelo mapa",()=>{
    const quote=rawQuote();
    quote.itens=quote.itens.map(item=>({...item,qtd:300}));
    const saved=saveQuote(base(),quote);
    // 20 itens x 300 x R$10 = R$ 60.000 divididos entre 2 fornecedores.
    const blocked=decide(saved.data,sugestaoDeEscolhas(saved.data.cotacoes[0]));
    expect(blocked.ok).toBe(true);
    expect(blocked.summary.workflowWarnings.some(w=>w.code==='QUOTE_APPROVAL_LIMIT_EXCEEDED')).toBe(true);
    const one=decide(saved.data,{"ci-0":"pr-1"});
    expect(one.ok).toBe(true);
    const admin=decide(saved.data,sugestaoDeEscolhas(saved.data.cotacoes[0]),{},1,{actorRole:"admin"});
    expect(admin.ok).toBe(true);
  });

  it("cancelar um dos pedidos devolve só os itens dele para a cotação",()=>{
    const saved=saveQuote();
    const decided=decide(saved.data,sugestaoDeEscolhas(saved.data.cotacoes[0]));
    const cancelled=applyPurchaseCancellationCommand(decided.data,{
      type:PURCHASE_CANCELLATION_COMMAND.PURCHASE_CANCELLED,idempotencyKey:"cancel-p-2-000001",
      expectedVersion:1,actorId:"u-1",actorName:"Compras",payload:{orderId:"p-2",reason:"Fornecedor sem estoque"},
    },now);
    expect(cancelled.ok).toBe(true);
    const quote=cancelled.data.cotacoes[0];
    expect(quote).toMatchObject({status:"aberta",pedidoIds:["p-1"],pedidoId:"p-1"});
    expect(Object.keys(quote.decisoes)).toHaveLength(10);
    expect(quote.decisoes["ci-1"]).toBeUndefined();
    // A economia acompanha só as decisões que seguem vivas.
    expect(quote.economia).toBe(ITENS*10/2);
    expect(cancelled.data.solicitacoesCompra[0]).toMatchObject({status:"pedido_gerado",pedidoId:"p-1",pedidoIds:["p-1"]});
    // Os itens devolvidos podem ir para outro fornecedor sem o pedido vivo bloquear.
    const again=decide(cancelled.data,{"ci-1":"pr-3"},{justifications:{"ci-1":"Único com estoque"}},quote.version);
    expect(again.ok).toBe(true);
    expect(again.data.pedidos.find(item=>item.id==="p-3").itens).toHaveLength(1);
  });

  it("recusa fornecedor repetido e alteração de item que já virou pedido",()=>{
    const repeated=rawQuote();
    repeated.propostas[2].fornecedorId="f-1";
    expect(saveQuote(base(),repeated).reason).toMatch(/única proposta/);
    const saved=saveQuote();
    const decided=decide(saved.data,{"ci-0":"pr-1"});
    const edited=rawQuote();
    edited.itens[0].qtd=5;
    const result=applyPurchaseOrderCommand(decided.data,command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote:edited},2,
    ),now);
    expect(result.reason).toMatch(/já virou pedido/);
    const pending=rawQuote();
    pending.itens[1].qtd=5;
    expect(applyPurchaseOrderCommand(decided.data,command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote:pending},2,
    ),now).ok).toBe(true);
  });

  it("pedidos do mapa sem número recebem a numeração do servidor em sequência",()=>{
    const saved=saveQuote();
    const result=decide(saved.data,sugestaoDeEscolhas(saved.data.cotacoes[0]),{orders:{
      "f-1":{orderId:"p-1",number:""},"f-2":{orderId:"p-2",number:""},
    }});
    expect(result.ok).toBe(true);
    expect(result.data.pedidos.map(item=>item.numero)).toEqual(["PC-0001","PC-0002"]);
  });

  it("cotação antiga de um item continua decidindo pelo mapa",()=>{
    const data=base();
    data.cotacoes=[{id:"c-1",obraId:"o-1",solicitacaoId:"s-1",materialId:"m-0",qtd:2,status:"aberta",version:1,
      unidadeRef:"UN",propostas:[{id:"pr-1",fornecedorId:"f-1",precoUnit:10},{id:"pr-2",fornecedorId:"f-2",precoUnit:12}]}];
    const result=decide(data,{__item:"pr-1"});
    expect(result.ok).toBe(true);
    expect(result.data.pedidos[0].itens[0]).toMatchObject({materialId:"m-0",qtd:2,precoUnit:10});
    expect(result.data.cotacoes[0]).toMatchObject({status:"decidida",escolhida:"pr-1",pedidoId:"p-1",economia:4});
  });

  it("cancelar a cotação desfaz o vínculo de todos os pedidos gerados",()=>{
    const saved=saveQuote();
    const decided=decide(saved.data,sugestaoDeEscolhas(saved.data.cotacoes[0]));
    const result=applyPurchaseOrderCommand(decided.data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_CANCELLED,{quoteId:"c-1",reason:"Refazer"},2,
    ),now);
    expect(result.ok).toBe(true);
    expect(result.data.pedidos.every(item=>item.cotacaoId==="")).toBe(true);
  });
});


describe("custo final e alçadas no servidor",()=>{
  const commercialQuote=()=>{const q=rawQuote();q.propostas.forEach(p=>{p.custoFinal={frete:5000,desconto:0,impostos:0,despesas:0};p.condicoesPagamento="30 dias";});return q;};
  const choices=()=>Object.fromEntries(rawQuote().itens.map(i=>[i.id,"pr-1"]));
  const justifications=()=>Object.fromEntries(rawQuote().itens.map(i=>[i.id,"Fornecedor atende a cesta completa"]));
  it("persiste condições e inclui adicionais na alçada conjunta",()=>{
    const saved=saveQuote(base(),commercialQuote());
    expect(saved.ok).toBe(true);
    expect(saved.data.cotacoes[0].propostas[0].custoFinal.frete).toBe(5000);
    const blocked=decide(saved.data,choices(),{justifications:justifications()});
    expect(blocked.ok).toBe(true);expect(blocked.summary.workflowWarnings.some(w=>w.code==='QUOTE_APPROVAL_LIMIT_EXCEEDED')).toBe(true);
    const approved=decide(saved.data,choices(),{justifications:justifications()},1,{actorRole:"admin"});
    expect(approved.ok).toBe(true);
    const order=approved.data.pedidos[0];
    expect(order.condicoesPagamento).toBe("30 dias");
    expect(Math.round(order.itens.reduce((sum,i)=>sum+i.precoUnit*i.qtd,0)*100)).toBe(544000);
    expect(order.itens[0].precoUnitCotado).toBe(10);
  });
  it("recusa custos negativos na API e trava alteração comercial de itens decididos",()=>{
    const q=commercialQuote();q.propostas[0].custoFinal.frete=-1;
    expect(saveQuote(base(),q).ok).toBe(false);
    const saved=saveQuote(base(),commercialQuote());
    const approved=decide(saved.data,choices(),{justifications:justifications()},1,{actorRole:"admin"});
    expect(approved.ok).toBe(true);
    const changed={...approved.data.cotacoes[0],propostas:approved.data.cotacoes[0].propostas.map(p=>({...p,custoFinal:{...p.custoFinal,frete:0}}))};
    const result=applyPurchaseOrderCommand(approved.data,command(PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote:changed},changed.version),now);
    expect(result.ok).toBe(false);
  });
});

describe("cotação com fornecedor convidado (sem preço ainda)",()=>{
  const semPreco=()=>{const quote=rawQuote();quote.propostas=[{id:"pr-1",fornecedorId:"f-1",precos:{}},{id:"pr-2",fornecedorId:"f-2",precos:{}}];return quote;};
  const resposta=(quote,precos)=>({quoteId:"c-1",proposalId:"pr-1",responseId:"r-1",scope:quoteResponseScope(quote),
    body:{nome:"Vendedor Alfa",condicoesPagamento:"28 dias",prazoDias:4,precos,custoFinal:{frete:0,desconto:0,impostos:0,despesas:0}}});

  it("salva só com os fornecedores escolhidos e mantém o mapa e os indicadores sem proposta",()=>{
    const saved=saveQuote(base(),semPreco());
    expect(saved.ok).toBe(true);
    const quote=saved.data.cotacoes[0];
    expect(quote.propostas).toEqual([]);
    expect(quote.convidados).toEqual([{id:"pr-1",fornecedorId:"f-1"},{id:"pr-2",fornecedorId:"f-2"}]);
    expect(mapaDaCotacao(quote).linhas.every(linha=>linha.ofertas.length===0)).toBe(true);
    expect(participantesDaCotacao(quote).map(p=>p.id)).toEqual(["pr-1","pr-2"]);
    expect(supplierResponseQueue([quote]).map(row=>row.status)).toEqual(["nao_enviado","nao_enviado"]);
  });

  it("mistura proposta com preço e convidado, e continua exigindo 2 fornecedores distintos",()=>{
    const misto=rawQuote();misto.propostas=[misto.propostas[0],{id:"pr-2",fornecedorId:"f-2",precos:{}}];
    const saved=saveQuote(base(),misto);
    expect(saved.data.cotacoes[0].propostas.map(p=>p.id)).toEqual(["pr-1"]);
    expect(saved.data.cotacoes[0].convidados).toEqual([{id:"pr-2",fornecedorId:"f-2"}]);
    const um=rawQuote();um.propostas=[{id:"pr-1",fornecedorId:"f-1",precos:{}}];
    expect(saveQuote(base(),um)).toMatchObject({ok:false,reason:expect.stringMatching(/2 fornecedores/)});
    const repetido=rawQuote();repetido.propostas=[repetido.propostas[0],{id:"pr-9",fornecedorId:"f-1",precos:{}}];
    expect(saveQuote(base(),repetido)).toMatchObject({ok:false,reason:expect.stringMatching(/única proposta/)});
  });

  it("a resposta aceita do convidado vira proposta com os preços e sai da lista de convidados",()=>{
    const saved=saveQuote(base(),semPreco());
    const quote=saved.data.cotacoes[0];
    const precos=Object.fromEntries(quote.itens.map(item=>[item.id,11]));
    const stored=storeSupplierResponse(saved.data,resposta(quote,precos),now);
    expect(stored.ok).toBe(true);
    const pendente=stored.data.cotacoes[0];
    expect(pendente.propostas).toEqual([]);
    const reviewed=reviewSupplierResponse(stored.data,{actorId:"u-1",actorRole:"compras",actorName:"Compras",expectedVersion:pendente.version,
      payload:{quoteId:"c-1",responseId:"r-1",decision:"aceita",reason:"Conferido"}},now);
    expect(reviewed.ok).toBe(true);
    const final=reviewed.data.cotacoes[0];
    expect(final.convidados).toEqual([{id:"pr-2",fornecedorId:"f-2"}]);
    expect(final.propostas).toHaveLength(1);
    expect(final.propostas[0]).toMatchObject({id:"pr-1",fornecedorId:"f-1",prazoDias:4,respostaFornecedorId:"r-1"});
    expect(mapaDaCotacao(final).linhas[0].ofertas[0].precoUnit).toBe(11);
  });

  it("rejeitar a resposta mantém o fornecedor como convidado",()=>{
    const saved=saveQuote(base(),semPreco());
    const quote=saved.data.cotacoes[0];
    const stored=storeSupplierResponse(saved.data,resposta(quote,Object.fromEntries(quote.itens.map(item=>[item.id,11]))),now);
    const reviewed=reviewSupplierResponse(stored.data,{actorId:"u-1",actorRole:"compras",actorName:"Compras",expectedVersion:stored.data.cotacoes[0].version,
      payload:{quoteId:"c-1",responseId:"r-1",decision:"rejeitada",reason:"Preço fora"}},now);
    expect(reviewed.data.cotacoes[0].propostas).toEqual([]);
    expect(reviewed.data.cotacoes[0].convidados).toHaveLength(2);
  });
});

describe("previsão de entrega do pedido gerado pela cotação",()=>{
  it("usa a data do pedido mais o prazo em dias de cada fornecedor vencedor",()=>{
    const saved=saveQuote();expect(saved.ok).toBe(true);
    const result=decide(saved.data,{"ci-0":"pr-1","ci-1":"pr-2"});
    expect(result.ok).toBe(true);
    const previsoes=Object.fromEntries(result.data.pedidos.map(order=>[order.fornecedorId,order.previsao]));
    expect(previsoes).toEqual({"f-1":"2026-08-02","f-2":"2026-07-31"});
  });
  it("respeita a previsão informada e fica vazia quando a proposta não tem prazo",()=>{
    const saved=saveQuote();
    const informada=decide(saved.data,{"ci-0":"pr-1"},{forecast:"2026-09-10"});
    expect(informada.data.pedidos[0].previsao).toBe("2026-09-10");
    const semPrazo=rawQuote();semPrazo.propostas=semPrazo.propostas.map(p=>({...p,prazoDias:null}));
    const outra=decide(saveQuote(base(),semPrazo).data,{"ci-0":"pr-1"});
    expect(outra.data.pedidos[0].previsao).toBe("");
  });
  it("soma dias corridos e recusa prazo ou data inválidos",()=>{
    expect(previsaoPeloPrazo("2026-12-28",5)).toBe("2027-01-02");
    expect(previsaoPeloPrazo("2026-02-27","3")).toBe("2026-03-02");
    expect([previsaoPeloPrazo("2026-12-28",0),previsaoPeloPrazo("2026-12-28",-2),previsaoPeloPrazo("2026-12-28",1.5),previsaoPeloPrazo("2026-12-28",null),previsaoPeloPrazo("",5)]).toEqual(["","","","",""]);
  });
});
