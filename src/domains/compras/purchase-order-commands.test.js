import { describe,expect,it } from "vitest";
import {
  applyPurchaseOrderCommand,
  PURCHASE_ORDER_COMMAND,
} from "./purchase-order-commands.js";

const base=()=>({
  obras:[{id:"o-1"}],
  fornecedores:[{id:"f-1",nome:"Fornecedor",ativo:true},{id:"f-2",nome:"Fornecedor 2",ativo:true}],
  materiais:[{id:"m-1",descricao:"Cimento"}],
  solicitacoesCompra:[{id:"s-1",obraId:"o-1",status:"enviada",cotacaoIds:["c-1"]}],
  cotacoes:[{id:"c-1",obraId:"o-1",solicitacaoId:"s-1",materialId:"m-1",qtd:2,status:"aberta",version:1,
    unidadeRef:"KG",unidadeCompra:"SC",fatorConversao:20,precoRef:.88,
    propostas:[{id:"pr-1",fornecedorId:"f-1",precoUnit:10},{id:"pr-2",fornecedorId:"f-2",precoUnit:12}]}],
  pedidos:[],materiaisEstoque:[],pagamentos:[],fechamentosFinanceiros:[],
});
const command=(type,payload,expectedVersion=0)=>({
  type,payload,expectedVersion,actorId:"u-1",actorName:"Compras",
  idempotencyKey:`command-${type.toLowerCase()}-123456789`,
});
const rawOrder=()=>({
  id:"p-1",numero:"PC-001",obraId:"o-1",fornecedorId:"f-1",
  data:"2026-07-28",previsao:"2026-08-02",status:"enviado",
  origemPagamento:"empresa",solicitacaoId:"s-1",cotacaoId:"",
  itens:[{id:"i-1",materialId:"m-1",qtd:2,precoUnit:50}],
});

describe("comandos transacionais de pedidos",()=>{
  it("cria pedido, versiona e atualiza a solicitação relacionada",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:rawOrder()},
    ),"2026-07-28T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.pedidos[0]).toMatchObject({id:"p-1",version:1,criadoPorId:"u-1"});
    expect(result.data.solicitacoesCompra[0]).toMatchObject({status:"pedido_gerado",pedidoId:"p-1"});
  });

  it("grava o item dividido entre etapas do orçamento da obra e recusa divisão inválida",()=>{
    const data={...base(),orcamentos:[{id:"orc-1",obraId:"o-1",etapas:[{id:"fund"},{id:"terreo"}]},
      {id:"orc-x",obraId:"o-2",etapas:[{id:"outra-obra"}]}]};
    const order=rawOrder();
    order.itens[0]={...order.itens[0],qtd:14,orcNivel1Id:"fund",rateioEtapas:[{orcNivel1Id:"terreo",qtd:"3.5"}]};
    const saved=applyPurchaseOrderCommand(data,command(PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order}));
    expect(saved.ok).toBe(true);
    expect(saved.data.pedidos[0].itens[0].rateioEtapas).toEqual([{orcNivel1Id:"terreo",qtd:3.5}]);

    const semDivisao=applyPurchaseOrderCommand(data,command(PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:rawOrder()}));
    expect(semDivisao.data.pedidos[0].itens[0]).not.toHaveProperty("rateioEtapas");

    const invalida=(rateioEtapas,extra={})=>{
      const o=rawOrder();o.itens[0]={...o.itens[0],qtd:14,orcNivel1Id:"fund",...extra,rateioEtapas};
      return applyPurchaseOrderCommand(data,command(PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:o})).reason;
    };
    expect(invalida([{orcNivel1Id:"outra-obra",qtd:1}])).toMatch(/não existe no orçamento/);
    expect(invalida([{orcNivel1Id:"terreo",qtd:20}])).toMatch(/passa da quantidade/);
    expect(invalida([{orcNivel1Id:"terreo",qtd:0}])).toMatch(/maior que zero/);
    expect(invalida([{orcNivel1Id:"terreo",qtd:1}],{orcNivel1Id:""})).toMatch(/etapa principal/);
  });

  it("pedido sem divisão própria herda a da solicitação; com divisão vazia, respeita a escolha",()=>{
    const data={...base(),orcamentos:[{id:"orc-1",obraId:"o-1",etapas:[{id:"fund"},{id:"terreo"}]}]};
    data.solicitacoesCompra=[{...data.solicitacoesCompra[0],itens:[{id:"si",materialId:"m-1",quantidade:14,orcNivel1Id:"fund",rateioEtapas:[{orcNivel1Id:"terreo",qtd:4}]}]}];
    const salvar=extra=>{const order=rawOrder();order.itens[0]={...order.itens[0],qtd:14,solicitacaoItemId:"si",...extra};
      return applyPurchaseOrderCommand(data,command(PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order})).data.pedidos[0].itens[0];};
    expect(salvar({})).toMatchObject({orcNivel1Id:"fund",rateioEtapas:[{orcNivel1Id:"terreo",qtd:4}]});
    expect(salvar({rateioEtapas:[]})).not.toHaveProperty("rateioEtapas");
  });

  it("não permite reduzir pedido abaixo do recebido ou do valor pago",()=>{
    const data=base();
    data.pedidos=[{...rawOrder(),version:2,itens:[{id:"i-1",materialId:"m-1",qtd:2,qtdRecebida:1,precoUnit:50}],
      pagamentos:[{id:"pg-1",valor:80,status:"confirmado"}]}];
    const reduced={...rawOrder(),itens:[{id:"i-1",materialId:"m-1",qtd:.5,precoUnit:50}]};
    expect(applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,
      {order:reduced,adjustmentReason:"correção"},2,
    )).reason).toMatch(/recebido/i);
    reduced.itens[0].qtd=1;
    expect(applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,
      {order:reduced,adjustmentReason:"correção"},2,
    )).reason).toMatch(/pagamentos ativos/i);
  });

  it("rejeita pedido com embalagem sem fator de conversão",()=>{
    const order=rawOrder();
    order.itens[0]={...order.itens[0],unidadeRef:"KG",unidadeCompra:"SC",fatorConversao:0};
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order},
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/conversão/i);
  });

  it("gera pedido a partir da proposta e encerra a cotação sem redigitação",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_CREATED_FROM_QUOTE,
      {quoteId:"c-1",proposalId:"pr-1",orderId:"p-1",itemId:"i-1",number:"PC-001",date:"2026-07-28"},
    ),"2026-07-28T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.pedidos[0]).toMatchObject({cotacaoId:"c-1",fornecedorId:"f-1",version:1});
    expect(result.data.pedidos[0].itens[0]).toMatchObject({
      unidadeRef:"KG",unidadeCompra:"SC",fatorConversao:20,precoRef:.88,
    });
    expect(result.data.cotacoes[0]).toMatchObject({status:"decidida",pedidoId:"p-1",version:2});
  });

  it("avisa justificativa ausente quando a proposta escolhida não é a menor",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_CREATED_FROM_QUOTE,
      {quoteId:"c-1",proposalId:"pr-2",orderId:"p-1",itemId:"i-1",number:"PC-001",date:"2026-07-28"},
    ));
    expect(result.ok).toBe(true);
    expect(result.summary.workflowWarnings[0].code).toBe('QUOTE_JUSTIFICATION_MISSING');
  });

  it("anexa documento com controle de versão",()=>{
    const data=base();data.pedidos=[{...rawOrder(),version:3,documentos:[]}];
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_DOCUMENT_ATTACHED,
      {orderId:"p-1",document:{id:"d-1",nome:"pedido.pdf",url:"https://example.test/pedido.pdf"}},3,
    ));
    expect(result.ok).toBe(true);
    expect(result.data.pedidos[0]).toMatchObject({version:4});
    expect(result.data.pedidos[0].documentos).toHaveLength(1);
  });

  it("cancela a cotação, preserva o pedido e remove apenas o vínculo",()=>{
    const data=base();data.pedidos=[{...rawOrder(),cotacaoId:"c-1",version:4}];
    data.cotacoes[0].pedidoId="p-1";
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_CANCELLED,
      {quoteId:"c-1",reason:"cotação duplicada",expectedOrderVersion:4},
    ));
    expect(result.ok).toBe(true);
    expect(result.data.cotacoes[0]).toMatchObject({status:"cancelada",motivoCancelamento:"cotação duplicada"});
    expect(result.data.pedidos[0]).toMatchObject({id:"p-1",cotacaoId:"",version:5});
    expect(result.data.solicitacoesCompra[0].cotacaoIds).toEqual([]);
  });
});

// Achado ao mapear o próximo elo da cadeia de Compras (24/08/2026, ver
// docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): a criação de cotação nunca teve
// comando nem teste - era update() direto no componente. Este bloco cobre
// o comando novo (QUOTATION_SAVED) com a mesma densidade dos demais.
const rawQuote=()=>({
  id:"c-2",obraId:"o-1",materialId:"m-1",qtd:5,data:"2026-08-24",
  solicitacaoId:"s-1",
  propostas:[{id:"pr-1",fornecedorId:"f-1",precoUnit:10},{id:"pr-2",fornecedorId:"f-2",precoUnit:12}],
});

describe("comando de criação/edição de cotação (QUOTATION_SAVED)",()=>{
  it("cria a cotação, versiona, registra autoria e atualiza a solicitação de origem",()=>{
    const data=base();
    data.solicitacoesCompra=[{id:"s-1",obraId:"o-1",status:"enviada",cotacaoIds:[]}];
    data.cotacoes=[];
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote:rawQuote()},
    ),"2026-08-24T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.cotacoes[0]).toMatchObject({
      id:"c-2",status:"aberta",version:1,criadoPorId:"u-1",escolhida:"",pedidoId:"",
    });
    expect(result.data.solicitacoesCompra[0]).toMatchObject({status:"em_analise",cotacaoIds:["c-2"]});
  });

  // L14 (27/12/2026): cotação com data depois de hoje é recusada pelo comando.
  it("recusa cotação com data depois de hoje, pela data de negócio da Bahia, e não trava a data já gravada",()=>{
    const agora="2026-08-25T02:00:00.000Z"; // 23h do dia 24 na Bahia
    const salvar=(data,quote,versao=0)=>applyPurchaseOrderCommand(data,command(PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote},versao),agora);
    const vazio=()=>({...base(),cotacoes:[]});
    expect(salvar(vazio(),{...rawQuote(),data:"2026-08-25"})).toEqual({ok:false,reason:"Cotação não aceita data depois de hoje."});
    expect(salvar(vazio(),{...rawQuote(),data:"2026-08-24"}).ok).toBe(true);
    // Cotação antiga, gravada com data futura antes da regra: editar outro campo continua possível.
    const antiga={...vazio(),cotacoes:[{...rawQuote(),status:"aberta",version:1,data:"2026-09-30"}]};
    expect(salvar(antiga,{...rawQuote(),data:"2026-09-30",qtd:6},1).ok).toBe(true);
    expect(salvar(antiga,{...rawQuote(),data:"2026-10-01"},1).ok).toBe(false);
  });

  it("rejeita cotação com menos de 2 propostas válidas",()=>{
    const quote={...rawQuote(),propostas:[{id:"pr-1",fornecedorId:"f-1",precoUnit:10}]};
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote},
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/2 propostas/);
  });

  it("rejeita cotação com embalagem sem fator de conversão",()=>{
    const quote={...rawQuote(),unidadeRef:"KG",unidadeCompra:"SC",fatorConversao:0};
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote},
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/conversão/i);
  });

  it("rejeita cotação vinculada a solicitação de outra obra",()=>{
    const data=base();
    data.solicitacoesCompra.push({id:"s-2",obraId:"o-2",status:"enviada",cotacaoIds:[]});
    data.obras.push({id:"o-2"});
    const quote={...rawQuote(),id:"c-3",solicitacaoId:"s-2"};
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote},
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/mesma obra/);
  });

  it("edita uma cotação aberta existente, versionando e preservando o vínculo original",()=>{
    const data=base();
    const edited={...rawQuote(),id:"c-1",qtd:9,solicitacaoId:"outra-solicitacao-ignorada"};
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote:edited},1,
    ),"2026-08-24T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.cotacoes[0]).toMatchObject({id:"c-1",qtd:9,version:2,solicitacaoId:"s-1"});
  });

  it("rejeita edição com versão desatualizada",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote:{...rawQuote(),id:"c-1"}},0,
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/alterad[ao] por outra pessoa/);
  });

  it("rejeita edição de cotação já decidida ou cancelada",()=>{
    const data=base();
    data.cotacoes[0].status="decidida";
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED,{quote:{...rawQuote(),id:"c-1"}},1,
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/já foi decidida ou cancelada/);
  });
});

// Achado ao completar a lacuna de comandos de Compras (24/08/2026, ver
// docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): anexar documento a uma proposta
// era a última escrita do domínio ainda feita por update() direto.
const rawDocument=()=>({
  id:"doc-1",nome:"orcamento.pdf",url:"https://example.test/orcamento.pdf",
});

describe("comando de anexação de documento à proposta (PURCHASE_QUOTE_DOCUMENT_ATTACHED)",()=>{
  it("anexa o documento à proposta correta e versiona a cotação",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED,
      {quoteId:"c-1",proposalId:"pr-1",document:rawDocument()},1,
    ),"2026-08-24T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.cotacoes[0]).toMatchObject({version:2});
    expect(result.data.cotacoes[0].propostas[0].documentos).toEqual([rawDocument()]);
    expect(result.data.cotacoes[0].propostas[1].documentos||[]).toEqual([]);
  });

  it("rejeita cotação inexistente",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED,
      {quoteId:"c-inexistente",proposalId:"pr-1",document:rawDocument()},
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/não encontrada/);
  });

  it("rejeita proposta que não pertence à cotação",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED,
      {quoteId:"c-1",proposalId:"pr-inexistente",document:rawDocument()},1,
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/não pertence a esta cotação/);
  });

  it("rejeita documento incompleto",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED,
      {quoteId:"c-1",proposalId:"pr-1",document:{id:"doc-1"}},1,
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/incompleto/);
  });

  it("rejeita documento já vinculado à mesma proposta",()=>{
    const data=base();
    data.cotacoes[0].propostas[0].documentos=[rawDocument()];
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED,
      {quoteId:"c-1",proposalId:"pr-1",document:rawDocument()},1,
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/já está vinculado/);
  });

  it("rejeita anexação a cotação já decidida ou cancelada",()=>{
    const data=base();
    data.cotacoes[0].status="cancelada";
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED,
      {quoteId:"c-1",proposalId:"pr-1",document:rawDocument()},1,
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/já foi decidida ou cancelada/);
  });

  it("rejeita concorrência otimista (versão desatualizada)",()=>{
    const result=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED,
      {quoteId:"c-1",proposalId:"pr-1",document:rawDocument()},0,
    ));
    expect(result).toMatchObject({ok:false});
    expect(result.reason).toMatch(/alterad[ao] por outra pessoa/);
  });

  it("recusa alterar pedido cancelado",()=>{
    const data=base();
    data.pedidos=[{...rawOrder(),version:3,status:"cancelado"}];
    const result=applyPurchaseOrderCommand(data,{
      ...command(PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:rawOrder(),adjustmentReason:"Reabrir"},3),
    },"2026-07-29T12:00:00.000Z");
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("cancelado");
  });

  it("recusa gerar pedido de solicitação cancelada ou que já tem pedido ativo",()=>{
    const cancelled=base();
    cancelled.solicitacoesCompra[0].status="cancelada";
    const fromCancelled=applyPurchaseOrderCommand(cancelled,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:rawOrder()},
    ),"2026-07-28T12:00:00.000Z");
    expect(fromCancelled.ok).toBe(false);
    expect(fromCancelled.reason).toContain("foi cancelada");

    const first=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:rawOrder()},
    ),"2026-07-28T12:00:00.000Z");
    const second=applyPurchaseOrderCommand(first.data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:{...rawOrder(),id:"p-2",numero:"PC-002"}},
    ),"2026-07-28T12:00:00.000Z");
    expect(second.ok).toBe(false);
    expect(second.reason).toContain("já gerou o pedido PC-001");

    // Com o primeiro pedido cancelado, a solicitação volta a poder gerar outro.
    first.data.pedidos[0]={...first.data.pedidos[0],status:"cancelado"};
    const again=applyPurchaseOrderCommand(first.data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:{...rawOrder(),id:"p-2",numero:"PC-002"}},
    ),"2026-07-28T12:00:00.000Z");
    expect(again.ok).toBe(true);
  });

  it("permite pedido e preserva o aviso de aprovação recusada",()=>{
    const data=base();
    data.solicitacoesCompra[0].aprovacaoInstanciaId="apr-1";
    data.instanciasAprovacao=[{id:"apr-1",status:"reprovada"}];
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:rawOrder()},
    ),"2026-07-28T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.instanciasAprovacao[0].status).toBe('reprovada');
    expect(result.data.pedidos[0].workflowWarnings).toEqual(expect.arrayContaining([expect.objectContaining({code:'APPROVAL_PENDING',blocking:false})]));
  });

  it("pedido novo sem número é numerado pelo servidor, também a partir da cotação (C2.1)",()=>{
    const data=base();
    data.pedidos=[{id:"p-old",numero:"PC-0041",obraId:"o-1",status:"cancelado",itens:[]}];
    const saved=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:{...rawOrder(),numero:"",solicitacaoId:""}},
    ),"2026-07-28T12:00:00.000Z");
    expect(saved.data.pedidos.find(item=>item.id==="p-1").numero).toBe("PC-0042");
    const fromQuote=applyPurchaseOrderCommand(saved.data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_CREATED_FROM_QUOTE,
      {quoteId:"c-1",proposalId:"pr-1",orderId:"p-2",itemId:"i-2",number:"",date:"2026-07-29"},
    ),"2026-07-29T12:00:00.000Z");
    expect(fromQuote.ok).toBe(true);
    expect(fromQuote.data.pedidos.find(item=>item.id==="p-2").numero).toBe("PC-0043");
  });

  it("rascunho pode ser enviado ao fornecedor; enviado não volta a rascunho",()=>{
    const draft=applyPurchaseOrderCommand(base(),command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:{...rawOrder(),status:"rascunho"}},
    ),"2026-07-28T12:00:00.000Z");
    expect(draft.data.pedidos[0].status).toBe("rascunho");
    const sent=applyPurchaseOrderCommand(draft.data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:{...rawOrder(),status:"enviado"},adjustmentReason:"Enviado"},1,
    ),"2026-07-29T12:00:00.000Z");
    expect(sent.data.pedidos[0].status).toBe("enviado");
    const back=applyPurchaseOrderCommand(sent.data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:{...rawOrder(),status:"rascunho"},adjustmentReason:"Voltar"},2,
    ),"2026-07-30T12:00:00.000Z");
    expect(back.data.pedidos[0].status).toBe("enviado");
  });

  it("solicitação aguardando aprovação pode gerar pedido com aviso",()=>{
    const data=base();
    data.solicitacoesCompra[0].aprovacaoInstanciaId="apr-1";
    data.instanciasAprovacao=[{id:"apr-1",status:"em_andamento"}];
    const result=applyPurchaseOrderCommand(data,command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:rawOrder()},
    ),"2026-07-28T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.summary.workflowWarnings[0].code).toBe('APPROVAL_PENDING');
    expect(result.data.instanciasAprovacao[0].status).toBe('em_andamento');
  });

  describe("alçada de R$ 5.000 no pedido",()=>{
    const big={...rawOrder(),solicitacaoId:"",itens:[{id:"i-1",materialId:"m-1",qtd:100,precoUnit:60}]};
    const save=(data,order,patch={})=>applyPurchaseOrderCommand(data,{...command(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order},
    ),...patch},"2026-07-28T12:00:00.000Z");

    it("pedido acima da alçada pode seguir com aviso para o Administrador",()=>{
      expect(save(base(),big).summary.workflowWarnings[0].code).toBe('APPROVAL_LIMIT_EXCEEDED');
      expect(save(base(),big,{actorRole:"compras"}).ok).toBe(true);
      expect(save(base(),big,{actorRole:"admin"}).ok).toBe(true);
      expect(save(base(),{...big,itens:[{id:"i-1",materialId:"m-1",qtd:100,precoUnit:50}]}).ok).toBe(true);
    });

    it("avisa quando a aprovação não cobre a alçada sem mudar a decisão existente",()=>{
      const instance=(etapa)=>({id:"apr-1",status:"aprovada",policyId:"padrao-solicitacao-compra",
        snapshotPolitica:{etapas:[{id:"engenheiro-obra",tipoAprovador:"responsavelObra"},{id:"administrador",tipoAprovador:"administrador"}]},
        resultadosEtapas:etapa==="admin"?[{status:"pulada"},{status:"concluida"}]:[{status:"concluida"},{status:"pulada"}]});
      const withRequest=etapa=>{const data=base();data.solicitacoesCompra[0].aprovacaoInstanciaId="apr-1";
        data.instanciasAprovacao=[instance(etapa)];return data;};
      const order={...big,solicitacaoId:"s-1"};
      expect(save(withRequest("engenheiro"),order).summary.workflowWarnings[0].code).toBe('APPROVAL_LIMIT_EXCEEDED');
      expect(save(withRequest("admin"),order).ok).toBe(true);
    });

    it("ajuste que não aumenta o total não pede nova alçada",()=>{
      const created=save(base(),big,{actorRole:"admin"});
      const lower={...big,itens:[{id:"i-1",materialId:"m-1",qtd:90,precoUnit:60}]};
      const edit=applyPurchaseOrderCommand(created.data,{...command(
        PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,{order:lower,adjustmentReason:"Menos sacos"},1,
      )},"2026-07-29T12:00:00.000Z");
      expect(edit.ok).toBe(true);
    });
  });
});

