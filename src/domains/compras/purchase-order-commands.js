import {participantesDaCotacao,reviewSupplierResponse} from "./supplier-quote-response.js";
import {operationalWarning} from './workflow-advisories.js';
import {mutateQuoteDispatch} from "./quote-dispatch.js";
import {ORDER_TERM_FIELDS,normalizeOrderTerms,preserveOrderTerms} from "./order-terms.js";
import { custoFinalDaProposta, validarCustoFinal } from "./final-cost.js";
import { herdarVinculoDaSolicitacao } from "./budget-link.js";
import { etapasDaObraParaRateio, normalizarRateioEtapas, validarRateioEtapas } from "./stage-split.js";
import { active, toCents } from "../financeiro/ledger.js";
import { isDateInClosedPeriod } from "../financeiro/workflows.js";
import { hasValidUnitConversion, purchaseUnitOf } from "./unit-conversion.js";
import { validarProgramacaoItem } from "./delivery-schedule.js";
import { proximoNumeroPedido } from "./calculations.js";
import { instanciaDaSolicitacao, limiteAprovacaoEngenheiro, pedidoDentroDaAlcada } from "./purchase-approval.js";
import { validarItensDeContrato } from "./supply-contracts.js";
import { avaliarEscolhasCotacao, cotacaoMultiItens, decisoesDaCotacao, itensDaCotacao, precoDaProposta } from "./quote-map.js";
import { CANAIS_ACEITE_PEDIDO, CANAIS_ENVIO_PEDIDO } from "./order-dispatch.js";
import { validarTituloDocumento } from "./document-title.js";
import { indisponiveisDaCotacao } from "./quote-availability.js";
import { erroDataCotacao } from "./quote-date.js";

export const PURCHASE_ORDER_COMMAND=Object.freeze({
  PURCHASE_ORDER_SAVED:"PEDIDO_COMPRA_SALVO",
  PURCHASE_ORDER_CREATED_FROM_QUOTE:"PEDIDO_COMPRA_GERADO_COTACAO",
  PURCHASE_ORDER_DOCUMENT_ATTACHED:"DOCUMENTO_PEDIDO_COMPRA_ANEXADO",
  PURCHASE_QUOTE_CANCELLED:"COTACAO_COMPRA_CANCELADA",
  QUOTATION_SAVED:"COTACAO_COMPRA_SALVA",
  PURCHASE_QUOTE_DOCUMENT_ATTACHED:"DOCUMENTO_COTACAO_COMPRA_ANEXADO",
  QUOTE_SUPPLIER_RESPONSE_REVIEWED:"RESPOSTA_FORNECEDOR_COTACAO_REVISADA",
  QUOTE_SUPPLIER_DISPATCH_RECORDED:"ENVIO_COTACAO_FORNECEDOR_REGISTRADO",
  QUOTE_SUPPLIER_DISPATCH_UPDATED:"ENVIO_COTACAO_FORNECEDOR_RETIFICADO",
  QUOTE_MAP_DECIDED:"MAPA_COTACAO_DECIDIDO",
  PURCHASE_ORDER_SENT_TO_SUPPLIER:"PEDIDO_COMPRA_ENVIADO_FORNECEDOR",
  PURCHASE_ORDER_SUPPLIER_ACCEPTED:"PEDIDO_COMPRA_ACEITO_FORNECEDOR",
});

export const PURCHASE_ORDER_COMMAND_TYPES=new Set(Object.values(PURCHASE_ORDER_COMMAND));

const fail=reason=>({ok:false,reason});
const versionOf=item=>Number(item?.version||0);
const sameVersion=(item,expected)=>expected!=null&&versionOf(item)===Number(expected);
const validDate=value=>!value||/^\d{4}-\d{2}-\d{2}$/.test(String(value));
const actorOf=command=>({
  id:String(command.actorId||""),
  nome:String(command.actorName||"").trim()||"Usuário autenticado",
});
const orderById=(data,id)=>(data.pedidos||[]).find(item=>String(item.id)===String(id));
const quoteById=(data,id)=>(data.cotacoes||[]).find(item=>String(item.id)===String(id));
const projectById=(data,id)=>(data.obras||[]).find(item=>String(item.id)===String(id));
const supplierById=(data,id)=>(data.fornecedores||[]).find(item=>String(item.id)===String(id));
const requestById=(data,id)=>(data.solicitacoesCompra||[]).find(item=>String(item.id)===String(id));
const activePayments=order=>(order?.pagamentos||[]).filter(active);
// Pedido vivo = não cancelado. `active()` do razão trata rascunho como
// inativo (não é compromisso financeiro), mas rascunho continua editável.
const orderAlive=order=>order&&order.status!=="cancelado"&&order.deletedAt==null&&order.ativo!==false;
const orderTotalCents=order=>(order?.itens||[])
  .reduce((sum,item)=>sum+toCents(Number(item.qtd||0)*Number(item.precoUnit||0)),0);

// A alçada soma a cotação inteira (decisão do responsável em 22/12/2026): os pedidos vivos
// que ela já gerou contam, para que decidir por partes não escape do Administrador.
const quoteOrdersTotal=(data,quoteId,exceptId="")=>quoteId?(data.pedidos||[])
  .filter(item=>String(item.cotacaoId||"")===String(quoteId)&&String(item.id)!==String(exceptId)&&orderAlive(item))
  .reduce((sum,item)=>sum+orderTotalCents(item),0)/100:0;

const normalizeNewSupplier=(data,raw)=>{
  if(!raw)return {supplier:null};
  const id=String(raw.id||""),nome=String(raw.nome||"").trim();
  if(!id||!nome)return {error:"O novo fornecedor precisa de identificação e nome."};
  if(supplierById(data,id))return {error:"Já existe um fornecedor com esta identificação."};
  return {supplier:{
    id,nome,cnpj:String(raw.cnpj||"").trim(),categorias:Array.isArray(raw.categorias)?raw.categorias:[],
    ativo:true,criadoEm:raw.criadoEm||new Date().toISOString(),
  }};
};

const normalizeNewMaterials=(data,raw=[])=>{
  if(!Array.isArray(raw)||raw.length>100)return {error:"A inclusão de insumos do pedido é inválida."};
  const existing=new Set((data.materiais||[]).map(item=>String(item.id)));
  const ids=new Set(),materials=[];
  for(const item of raw){
    const id=String(item?.id||""),description=String(item?.descricao||"").trim();
    if(!id||!description||existing.has(id)||ids.has(id)){
      return {error:"O pedido contém um novo insumo inválido ou duplicado."};
    }
    ids.add(id);
    const price=Number(item.precoMedio||0);
    if(!Number.isFinite(price)||price<0)return {error:"O preço de referência do insumo é inválido."};
    materials.push({
      ...item,id,descricao:description,unidade:String(item.unidade||"UN").trim()||"UN",
      precoMedio:price,ativo:item.ativo!==false,
    });
  }
  return {materials};
};

const normalizeItems=(data,rawItems,newMaterials,current)=>{
  if(!Array.isArray(rawItems)||!rawItems.length||rawItems.length>500){
    return {error:"O pedido precisa possuir entre 1 e 500 itens."};
  }
  const validMaterialIds=new Set([
    ...(data.materiais||[]).map(item=>String(item.id)),
    ...newMaterials.map(item=>String(item.id)),
  ]);
  const currentItems=new Map((current?.itens||[]).map(item=>[String(item.id),item]));
  const ids=new Set(),items=[];
  for(const raw of rawItems){
    const id=String(raw?.id||""),materialId=String(raw?.materialId||"");
    const quantity=Number(raw?.qtd),unitPrice=Number(raw?.precoUnit||0);
    if(!id||ids.has(id)||!materialId||!validMaterialIds.has(materialId)){
      return {error:"O pedido contém item sem identificação ou insumo válido."};
    }
    if(!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(unitPrice)||unitPrice<0){
      return {error:"Quantidade e preço dos itens do pedido precisam ser válidos."};
    }
    if(!hasValidUnitConversion(raw)){
      return {error:"A conversão entre a unidade de compra e a unidade de referência é inválida."};
    }
    const programacao=validarProgramacaoItem({...raw,qtd:quantity});
    if(programacao)return {error:programacao};
    ids.add(id);
    const previous=currentItems.get(id);
    const received=Number(previous?.qtdRecebida||0);
    if(quantity+1e-6<received)return {error:"A quantidade comprada não pode ficar abaixo do que já foi recebido."};
    items.push({
      ...raw,id,materialId,qtd:quantity,precoUnit:unitPrice,
      ...(previous&&Number(previous.precoUnit)!==unitPrice?{precoUnitCotado:unitPrice}:{}),
      qtdRecebida:received,
      recebimentos:(previous?.recebimentos||[]).map(item=>({...item})),
    });
  }
  if(current&&(current.itens||[]).some(item=>
    Number(item.qtdRecebida||0)>0&&!ids.has(String(item.id)))){
    return {error:"Um item já recebido não pode ser removido do pedido."};
  }
  return {items};
};

const normalizeOrder=(data,raw,current,{newMaterials=[],siblingQuoteId=""}={})=>{
  const id=String(raw.id||""),obraId=String(raw.obraId||"");
  const fornecedorId=String(raw.fornecedorId||"");
  const date=String(raw.data||""),forecast=String(raw.previsao||"");
  if(!id)return {error:"Pedido sem identificação única."};
  if(!projectById(data,obraId))return {error:"Selecione uma obra existente para o pedido."};
  if(!supplierById(data,fornecedorId))return {error:"Selecione um fornecedor existente para o pedido."};
  if(!date||!validDate(date)||!validDate(forecast))return {error:"Informe datas válidas para o pedido."};
  if(isDateInClosedPeriod(data,date))return {error:"O período financeiro deste pedido está fechado."};
  const items=normalizeItems(data,raw.itens,newMaterials,current);
  if(items.error)return items;
  const requestId=String(raw.solicitacaoId||"");
  const request=requestId?requestById(data,requestId):null;
  if(requestId&&!request)return {error:"A solicitação relacionada ao pedido não existe."};
  if(request&&String(request.obraId)!==obraId)return {error:"Pedido e solicitação precisam pertencer à mesma obra."};
  if(request&&request.status==="cancelada")return {error:"A solicitação relacionada foi cancelada e não pode gerar pedido."};
  // A aprovação continua pendente; ela orienta sem impedir o pedido.
  const approval=instanciaDaSolicitacao(data,request);
  const warnings=approval&&approval.status!=='aprovada'?[operationalWarning('APPROVAL_PENDING','compra','Responsável pela aprovação','Pedido registrado com aprovação pendente ou recusada.','Consulte Aprovações e regularize a decisão sem interromper o andamento da compra.')]:[];
  const requestOrder=request?.pedidoId&&String(request.pedidoId)!==id?orderById(data,request.pedidoId):null;
  // Pedidos do mesmo mapa de cotação dividem a solicitação (um por fornecedor).
  const sibling=siblingQuoteId&&String(requestOrder?.cotacaoId||"")===String(siblingQuoteId);
  if(orderAlive(requestOrder)&&!sibling){
    return {error:`Esta solicitação já gerou o pedido ${requestOrder.numero}.`};
  }
  // Título (RF01): ausente mantém o atual; pedido novo herda o da solicitação.
  // Texto vazio explícito é respeitado. Fora do histórico de condições.
  const title=validarTituloDocumento(raw.titulo);
  if(title.error)return title;
  const titulo=title.titulo!==undefined?title.titulo
    :current?current.titulo
      :typeof request?.titulo==="string"&&request.titulo.trim()?request.titulo.trim():undefined;
  const quoteId=String(raw.cotacaoId||"");
  const quote=quoteId?quoteById(data,quoteId):null;
  if(quoteId&&!quote)return {error:"A cotação relacionada ao pedido não existe."};
  if(quote&&String(quote.obraId)!==obraId)return {error:"Pedido e cotação precisam pertencer à mesma obra."};
  // Divisão do item entre etapas, herdada da solicitação quando o item chega
  // sem ela: só etapas de um orçamento não excluído desta obra.
  const itens=herdarVinculoDaSolicitacao(items.items,request),etapasDaObra=etapasDaObraParaRateio(data,obraId);
  for(const item of itens){
    const erroRateio=validarRateioEtapas(item,etapasDaObra);
    if(erroRateio)return {error:erroRateio};
    const rateio=normalizarRateioEtapas(item.rateioEtapas);
    if(rateio.length)item.rateioEtapas=rateio;else delete item.rateioEtapas;
  }
  const candidate={
    ...current,...raw,id,obraId,fornecedorId,data:date,previsao:forecast,
    numero:String(raw.numero||"").trim(),
    // Rascunho pode ser enviado ao fornecedor depois; o caminho inverso não
    // existe (pedido enviado já é compromisso com o fornecedor).
    status:current
      ?(current.status==="rascunho"&&raw.status==="enviado"?"enviado":current.status)
      :(["rascunho","enviado"].includes(raw.status)?raw.status:"enviado"),
    origemPagamento:["cliente_direto","caixa_obra","empresa"].includes(raw.origemPagamento)
      ?raw.origemPagamento:"empresa",
    solicitacaoId:requestId,cotacaoId:quoteId,itens,
    pagamentos:(current?.pagamentos||[]).map(item=>({...item})),
    documentos:(current?.documentos||raw.documentos||[]).map(item=>({...item})),
  };
  if(titulo!==undefined)candidate.titulo=titulo;else delete candidate.titulo;
  if(!candidate.numero)return {error:"Informe o número do pedido."};
  // C2.4: item pelo contrato de fornecimento respeita fornecedor, vigência,
  // preço acordado e saldo.
  // Rascunho não consome saldo de contrato; ao virar enviado o pedido passa a
  // consumir, então todos os itens são conferidos de novo contra o saldo atual.
  const virouEnviado=current?.status==="rascunho"&&candidate.status==="enviado";
  const contrato=validarItensDeContrato(data,candidate,virouEnviado?null:current);
  if(contrato)return {error:contrato};
  if((data.pedidos||[]).some(item=>
    String(item.id)!==id&&active(item)
    &&String(item.numero||"").trim().toLowerCase()===candidate.numero.toLowerCase())){
    return {error:"Já existe um pedido ativo com este número."};
  }
  const paidCents=activePayments(current).reduce((sum,item)=>sum+toCents(item.valor),0);
  if(orderTotalCents(candidate)<paidCents)return {
    error:"O total do pedido não pode ficar abaixo dos pagamentos ativos.",
  };
  return {order:candidate,request,warnings};
};

const saveOrder=(data,command,now,{siblingQuoteId="",proposal=null}={})=>{
  const payload=command.payload||{},sent=payload.order||{};
  const current=orderById(data,sent.id);
  // Pedido novo sem número digitado: o servidor numera sob a trava da linha.
  const raw=!current&&!String(sent.numero||"").trim()
    ?{...sent,numero:proximoNumeroPedido(data.pedidos)}:sent;
  if(current&&!sameVersion(current,command.expectedVersion)){
    return fail("O pedido foi alterado por outra pessoa. Atualize a tela.");
  }
  if(!current&&command.expectedVersion!==0)return fail("A criação do pedido exige versão inicial zero.");
  if(current&&!orderAlive(current)){
    return fail("Este pedido foi cancelado e não pode mais ser alterado.");
  }
  if(current&&!String(payload.adjustmentReason||"").trim()){
    return fail("Informe o motivo do ajuste do pedido.");
  }
  const supplierResult=normalizeNewSupplier(data,payload.newSupplier);
  if(supplierResult.error)return fail(supplierResult.error);
  const withSupplier=supplierResult.supplier
    ?{...data,fornecedores:[...(data.fornecedores||[]),supplierResult.supplier]}:data;
  const materialResult=normalizeNewMaterials(withSupplier,payload.newMaterials||[]);
  if(materialResult.error)return fail(materialResult.error);
  const withCatalog=materialResult.materials.length
    ?{...withSupplier,materiais:[...(withSupplier.materiais||[]),...materialResult.materials]}
    :withSupplier;
  const normalized=normalizeOrder(withCatalog,raw,current,{newMaterials:materialResult.materials,siblingQuoteId});
  if(normalized.error)return fail(normalized.error);
  const actor=actorOf(command);
  const terms=preserveOrderTerms(withCatalog,current,normalized.order,command,now,{proposal});
  if(terms.error)return fail(terms.error);
  const totalNew=orderTotalCents(normalized.order)/100;
  const raisesTotal=!current||totalNew>orderTotalCents(current)/100+0.005;
  // Na decisão do mapa, decideQuoteMap já confere a soma; aqui vale para a edição do pedido.
  const approvalTotal=totalNew+(siblingQuoteId?0:quoteOrdersTotal(withCatalog,normalized.order.cotacaoId,normalized.order.id));
  if(raisesTotal&&!pedidoDentroDaAlcada(withCatalog,{total:approvalTotal,request:normalized.request,actorRole:command.actorRole})){
    const limite=limiteAprovacaoEngenheiro(withCatalog).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
    normalized.warnings.push(operationalWarning('APPROVAL_LIMIT_EXCEEDED','compra','Administrador',`${approvalTotal>totalNew?"Pedidos desta cotação somam valor":"Pedido"} acima da alçada de ${limite}, sem aprovação correspondente.`, 'Solicite a revisão do Administrador. O valor e a pendência permanecem registrados.'));
  }
  const saved={
    ...terms.order,
    workflowWarnings:normalized.warnings,
    version:current?versionOf(current)+1:1,
    criadoEm:current?.criadoEm||now,criadoPorId:current?.criadoPorId||actor.id,
    criadoPor:current?.criadoPor||actor.nome,
    atualizadoEm:now,updatedAt:now,updatedById:actor.id,updatedBy:actor.nome,
    ajustes:current?[...(current.ajustes||[]),{
      id:`ajuste-${command.idempotencyKey}`,motivo:String(payload.adjustmentReason).trim(),
      usuarioId:actor.id,usuario:actor.nome,criadoEm:now,
      totalAnterior:orderTotalCents(current)/100,totalNovo:totalNew,
      resumo:`Pedido ${normalized.order.numero}: dados, itens ou valores revisados.`,
    }]:(normalized.order.ajustes||[]),
  };
  const requests=normalized.request?(withCatalog.solicitacoesCompra||[]).map(item=>
    String(item.id)===String(normalized.request.id)?{
      ...item,status:"pedido_gerado",
      pedidoId:siblingQuoteId&&orderAlive(orderById(withCatalog,item.pedidoId))?item.pedidoId:saved.id,
      ...(siblingQuoteId?{pedidoIds:[...new Set([...(item.pedidoIds||[]),saved.id])]}:{}),
      analisadoEm:item.analisadoEm||now,analisadoPor:item.analisadoPor||actor.nome,
    }:item):(withCatalog.solicitacoesCompra||[]);
  return {
    ok:true,entityId:saved.id,summary:{workflowWarnings:normalized.warnings},
    data:{
      ...withCatalog,solicitacoesCompra:requests,
      pedidos:current
        ?(withCatalog.pedidos||[]).map(item=>String(item.id)===saved.id?saved:item)
        :[...(withCatalog.pedidos||[]),saved],
    },
  };
};

// Achado ao mapear o próximo elo da cadeia de Compras (24/08/2026, ver
// docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): diferente de todo o resto deste
// domínio (decidir cotação, cancelar cotação, cancelar pedido, pagamentos,
// recebimento), a CRIAÇÃO de uma cotação nunca foi um comando operacional -
// era update() direto do componente (ComprasView.jsx, salvarCotacao), sem
// versão, sem autoria e sem nenhum teste de comportamento. Este comando
// espelha exatamente a validação que já existia no cliente (material,
// quantidade, mínimo de 2 propostas válidas) e acrescenta o que só os
// outros comandos deste domínio já tinham: versionamento otimista,
// autoria, e a mesma checagem de conversão de unidade que normalizeItems
// já aplica aos itens do pedido (createFromQuote copia esses mesmos campos
// da cotação para o item do pedido - validar aqui só antecipa o erro).
const normalizeQuote=(data,raw,current,now,actor)=>{
  for(const p of raw.propostas||[]){const terms=normalizeOrderTerms(p);if(terms.error)return terms;}
  const swapped=participantWithSwappedSupplier(current,raw.propostas||[]);
  if(swapped){
    const name=supplierById(data,swapped.fornecedorId)?.nome||"O fornecedor desta coluna";
    return {error:`${name} já tem preço, marca de indisponível, documento, resposta, envio ou decisão nesta cotação e não pode ser trocado por outro fornecedor. Para cotar com outro, use Adicionar fornecedor.`};
  }
  const id=String(raw.id||"");
  if(!id)return {error:"Cotação sem identificação única."};
  const obraId=String(raw.obraId||current?.obraId||"");
  if(!projectById(data,obraId))return {error:"Selecione uma obra existente para a cotação."};
  if(Array.isArray(raw.itens))return normalizeQuoteMap(data,raw,current,now,{id,obraId,actor});
  // O formato antigo não guarda marca por item: recusar é melhor que descartar calado.
  const unavailable=rawUnavailableOf(raw,current);
  if(unavailable.error)return unavailable;
  if(Object.values(unavailable.marks).some(entries=>plainObject(entries)?Object.values(entries).some(Boolean):Boolean(entries))){
    return {error:"Esta cotação está no formato antigo, de um item só, e não guarda a marca de indisponível. Desfaça a marca ou registre a recusa em uma nova cotação."};
  }
  const materialId=String(raw.materialId||"");
  if(!(data.materiais||[]).some(item=>String(item.id)===materialId)){
    return {error:"Selecione um insumo existente para a cotação."};
  }
  const quantity=Number(raw.qtd);
  if(!Number.isFinite(quantity)||quantity<=0)return {error:"Informe a quantidade da cotação."};
  const proposals=(raw.propostas||[])
    .filter(item=>item?.fornecedorId&&Number(item.precoUnit)>0)
    .map(item=>({
      id:String(item.id||""),fornecedorId:String(item.fornecedorId),
      precoUnit:Number(item.precoUnit),prazoDias:item.prazoDias==null||item.prazoDias===""?null:Number(item.prazoDias),
      obs:String(item.obs||""),
      documentos:Array.isArray(item.documentos)?item.documentos.map(doc=>({...doc})):[],
      ...(item.custoFinal?{custoFinal:{...item.custoFinal}}:{}),
      ...normalizeOrderTerms(item).fields,
    }));
  if(proposals.length<2)return {error:"Uma cotação precisa de ao menos 2 propostas."};
  if(proposals.some(item=>!item.id||!supplierById(data,item.fornecedorId))){
    return {error:"A cotação contém proposta sem identificação ou fornecedor válido."};
  }
  // A validação roda sobre os campos originais (não sobre um valor já
  // com fallback aplicado) - Number(raw.fatorConversao||1) mascararia um
  // fatorConversao:0 genuinamente inválido, transformando-o em 1 antes de
  // a checagem rodar. Mesmo cuidado que normalizeItems já tem para os
  // itens do pedido.
  if(!hasValidUnitConversion(raw)){
    return {error:"A conversão entre a unidade de compra e a unidade de referência é inválida."};
  }
  const conversion={
    unidadeRef:String(raw.unidadeRef||"").trim()||"UN",
    unidadeCompra:purchaseUnitOf(raw),
    fatorConversao:Number(raw.fatorConversao||1),
  };
  // O vínculo com a solicitação só é atribuído na criação - editar uma
  // cotação existente não pode trocar de onde ela veio (a solicitação de
  // origem já recebeu o id desta cotação em cotacaoIds e não é revertido
  // aqui, então mudar o vínculo deixaria essa lista desatualizada).
  const requestId=String(current?.solicitacaoId||raw.solicitacaoId||"");
  const request=requestId?requestById(data,requestId):null;
  if(requestId&&!request)return {error:"A solicitação relacionada à cotação não existe."};
  if(request&&String(request.obraId)!==obraId){
    return {error:"Cotação e solicitação precisam pertencer à mesma obra."};
  }
  for(const proposal of proposals){const error=validarCustoFinal(raw,proposal);if(error)return {error};}
  const quote={
    id,obraId,materialId,qtd:quantity,
    unidadeRef:conversion.unidadeRef,unidadeCompra:conversion.unidadeCompra,
    fatorConversao:conversion.fatorConversao,precoRef:Number(raw.precoRef||0),
    orcItemId:String(raw.orcItemId||""),orcNivel1Id:String(raw.orcNivel1Id||""),
    data:String(raw.data||"").trim()||now.slice(0,10),
    propostas:proposals,solicitacaoId:requestId,
  };
  return {quote,request};
};

const materialExists=(data,id)=>(data.materiais||[]).some(item=>String(item.id)===String(id));

const quoteRequestOf=(data,raw,current,obraId)=>{
  const requestId=String(current?.solicitacaoId||raw.solicitacaoId||"");
  const request=requestId?requestById(data,requestId):null;
  if(requestId&&!request)return {error:"A solicitação relacionada à cotação não existe."};
  if(request&&String(request.obraId)!==obraId){
    return {error:"Cotação e solicitação precisam pertencer à mesma obra."};
  }
  return {requestId,request};
};

const MOTIVO_INDISPONIVEL_MAX=200;
const plainObject=value=>Boolean(value)&&typeof value==="object"&&!Array.isArray(value);

// Indisponibilidade (RF04): `cotacao.indisponiveis[participacaoId][itemId]`, fora das
// propostas. A autoria é sempre do servidor; a mesma marca salva de novo (mesmo motivo
// e lote) mantém quem marcou e quando. Comando sem o campo mantém as marcas atuais.
const rawUnavailableOf=(raw,current)=>{
  if(raw.indisponiveis===undefined)return {marks:indisponiveisDaCotacao(current),carried:true};
  if(raw.indisponiveis!==null&&!plainObject(raw.indisponiveis)){
    return {error:"A marcação de itens indisponíveis da cotação é inválida."};
  }
  return {marks:raw.indisponiveis||{},carried:false};
};

const hasUnavailableMarks=(marks,participationId,itemIds)=>{
  const entries=marks[String(participationId)];
  return plainObject(entries)&&Object.entries(entries).some(([itemId,value])=>itemIds.has(itemId)&&value);
};

const normalizeUnavailable=({marks,carried},{participants,itemIds,current,actor,now})=>{
  const byId=new Map(participants.map(item=>[String(item.id),item]));
  const previous=indisponiveisDaCotacao(current);
  const result={};
  for(const [participationId,entries] of Object.entries(marks||{})){
    if(entries==null)continue;
    const participant=byId.get(String(participationId));
    if(!participant){
      if(carried)continue;
      return {error:"A marcação de indisponível cita um fornecedor que não participa da cotação."};
    }
    if(!plainObject(entries))return {error:"A marcação de itens indisponíveis da cotação é inválida."};
    const normalized={};
    for(const [itemId,value] of Object.entries(entries)){
      if(!value)continue;
      if(!itemIds.has(itemId)){
        if(carried)continue;
        return {error:"A marcação de indisponível cita um item que não está na cotação."};
      }
      const entry=value===true?{}:value;
      if(!plainObject(entry))return {error:"A marcação de itens indisponíveis da cotação é inválida."};
      if(entry.motivo!=null&&typeof entry.motivo!=="string"){
        return {error:`Motivo da indisponibilidade: informe um texto com até ${MOTIVO_INDISPONIVEL_MAX} caracteres.`};
      }
      const motivo=String(entry.motivo||"").trim();
      if(motivo.length>MOTIVO_INDISPONIVEL_MAX){
        return {error:`Motivo da indisponibilidade: informe um texto com até ${MOTIVO_INDISPONIVEL_MAX} caracteres.`};
      }
      const loteId=String(entry.loteId||"").trim().slice(0,120);
      if(Number(participant.precos?.[itemId]||0)>0){
        return {error:"Um item marcado como indisponível ainda tem preço para o mesmo fornecedor. Zere o preço ou desfaça a marcação."};
      }
      const old=previous?.[participationId]?.[itemId];
      const same=plainObject(old)&&String(old.motivo||"").trim()===motivo&&String(old.loteId||"").trim()===loteId;
      normalized[itemId]=same?{...old}:{
        ...(motivo?{motivo}:{}),origem:"compras",...(loteId?{loteId}:{}),
        marcadoEm:now,marcadoPorId:actor.id,marcadoPor:actor.nome,
      };
    }
    if(Object.keys(normalized).length)result[String(participationId)]=normalized;
  }
  return {unavailable:result};
};

// Documento, resposta, envio registrado ou decisão já gravados para a participação.
const participantHasHistory=(current,item)=>{
  const id=String(item.id);
  return (item.documentos||[]).length>0||String(current.escolhida||"")===id
    ||Object.values(decisoesDaCotacao(current)||{}).some(entry=>String(entry?.propostaId||"")===id)
    ||(current.respostasFornecedor||[]).some(entry=>String(entry.proposalId)===id)
    ||(current.enviosFornecedor||[]).some(entry=>String(entry.proposalId)===id&&entry.status!=="anulado");
};

// Fornecedor com histórico não sai da cotação: sumir com a coluna apagaria o que foi
// pedido e respondido.
const removedParticipantWithHistory=(current,participants)=>{
  if(!current)return null;
  const kept=new Set(participants.map(item=>String(item.id)));
  return participantesDaCotacao(current)
    .find(item=>item?.id&&!kept.has(String(item.id))&&participantHasHistory(current,item))||null;
};

// Preço, marca e histórico são do fornecedor que os deu. Trocar o fornecedor de uma
// participação salva faria o novo herdar tudo isso e o pedido sairia com preço alheio.
// Vale o que está gravado: limpar o preço no mesmo salvamento não libera a troca.
const participantWithSwappedSupplier=(current,rawParticipants)=>{
  if(!current)return null;
  const suppliers=new Map(rawParticipants.filter(item=>item?.fornecedorId)
    .map(item=>[String(item.id||""),String(item.fornecedorId)]));
  return participantesDaCotacao(current).find(item=>{
    const id=String(item?.id||"");
    if(!id||!suppliers.has(id)||suppliers.get(id)===String(item.fornecedorId||""))return false;
    return Number(item.precoUnit)>0||Object.values(item.precos||{}).some(value=>Number(value)>0)
      ||Object.values(indisponiveisDaCotacao(current)[id]||{}).some(Boolean)
      ||participantHasHistory(current,item)||hasProposalDetails(item,normalizeOrderTerms(item).fields);
  })||null;
};

// Preço e recusa são do material cotado. O mesmo item com outro material herdaria os
// dois, e o pedido sairia com preço de outro produto: material novo é item novo.
const itemWithSwappedMaterial=(current,items)=>{
  if(!current)return null;
  const previous=new Map(itensDaCotacao(current).map(item=>[String(item.id),String(item.materialId)]));
  const marks=Object.values(indisponiveisDaCotacao(current));
  return items.find(item=>previous.has(item.id)&&previous.get(item.id)!==item.materialId
    &&(participantesDaCotacao(current).some(p=>precoDaProposta(current,p,item.id)>0)||marks.some(entry=>entry?.[item.id])))||null;
};

// Dados da proposta além do preço (documento, observação, prazo, custo ou condição).
const filled=value=>value!=null&&String(value).trim()!=="";
const hasProposalDetails=(item,terms)=>(Array.isArray(item.documentos)&&item.documentos.length>0)
  ||filled(item.obs)||filled(item.prazoDias)
  ||Object.values(item.custoFinal||{}).some(filled)||Object.values(terms||{}).some(filled);

// Mapa de cotação (C1.3): vários itens, um preço por item em cada proposta.
// Mesmas regras do formato antigo: insumo existente, quantidade, conversão
// de unidade válida e ao menos 2 propostas. Cada fornecedor aparece uma vez,
// porque a decisão gera um pedido por fornecedor.
const normalizeQuoteMap=(data,raw,current,now,{id,obraId,actor})=>{
  if(!raw.itens.length||raw.itens.length>200)return {error:"A cotação precisa possuir entre 1 e 200 itens."};
  const ids=new Set(),items=[];
  for(const item of raw.itens){
    const itemId=String(item?.id||""),materialId=String(item?.materialId||"");
    if(!itemId||ids.has(itemId))return {error:"A cotação contém item sem identificação ou repetido."};
    if(!materialExists(data,materialId))return {error:"Selecione um insumo existente para cada item da cotação."};
    const quantity=Number(item.qtd);
    if(!Number.isFinite(quantity)||quantity<=0)return {error:"Informe a quantidade de cada item da cotação."};
    if(!hasValidUnitConversion(item)){
      return {error:"A conversão entre a unidade de compra e a unidade de referência é inválida."};
    }
    ids.add(itemId);
    items.push({
      id:itemId,materialId,qtd:quantity,
      unidadeRef:String(item.unidadeRef||"").trim()||"UN",unidadeCompra:purchaseUnitOf(item),
      fatorConversao:Number(item.fatorConversao||1),precoRef:Number(item.precoRef||0),
      orcItemId:String(item.orcItemId||""),orcNivel1Id:String(item.orcNivel1Id||""),
      solicitacaoItemId:String(item.solicitacaoItemId||""),
    });
  }
  if(itemWithSwappedMaterial(current,items)){
    return {error:"Um item da cotação trocou de material, mas já tinha preço ou marca de indisponível do material anterior. Remova o item e inclua o novo material como outro item."};
  }
  if(current&&cotacaoMultiItens(current)){
    const decided=new Set(Object.keys(decisoesDaCotacao(current)));
    if([...decided].some(itemId=>!ids.has(itemId))){
      return {error:"Um item que já virou pedido não pode sair da cotação."};
    }
  }
  // Fornecedor sem preço ainda é só convidado: fica em `convidados`, fora do mapa e dos
  // indicadores, e vira proposta quando a resposta dele (link ou digitação) tiver preço.
  // Quem tem item marcado como indisponível já respondeu: continua proposta (com
  // documentos, prazo e condições), mesmo que não tenha nenhum preço (RF04). Desfazer
  // as marcas também não rebaixa quem já era proposta e tem dados a perder.
  const previousProposals=new Set((current?.propostas||[]).map(item=>String(item.id)));
  const rawUnavailable=rawUnavailableOf(raw,current);
  if(rawUnavailable.error)return rawUnavailable;
  const proposals=[],invited=[];
  for(const item of raw.propostas||[]){
    if(!item?.fornecedorId)continue;
    const terms=normalizeOrderTerms(item);if(terms.error)return terms;
    const precos=Object.fromEntries(Object.entries(item.precos||{})
      .filter(([itemId,value])=>ids.has(itemId)&&Number.isFinite(Number(value))&&Number(value)>0)
      .map(([itemId,value])=>[itemId,Number(value)]));
    const details={
      prazoDias:item.prazoDias==null||item.prazoDias===""?null:Number(item.prazoDias),obs:String(item.obs||""),
      documentos:Array.isArray(item.documentos)?item.documentos.map(doc=>({...doc})):[],
      ...(item.custoFinal?{custoFinal:{...item.custoFinal}}:{}),
      ...terms.fields,
    };
    const keepsProposal=Object.keys(precos).length>0||hasUnavailableMarks(rawUnavailable.marks,item.id,ids)
      ||(previousProposals.has(String(item.id||""))&&hasProposalDetails(item,terms.fields));
    if(!keepsProposal){
      // Prazo, frete, observação ou documento digitados antes do preço não se perdem.
      invited.push({id:String(item.id||""),fornecedorId:String(item.fornecedorId),...(hasProposalDetails(item,terms.fields)?details:{})});continue;
    }
    proposals.push({
      id:String(item.id||""),fornecedorId:String(item.fornecedorId),precos,...details,
    });
  }
  const participants=[...proposals,...invited];
  if(participants.length<2)return {error:"Uma cotação precisa de ao menos 2 fornecedores."};
  if(participants.some(item=>!item.id||!supplierById(data,item.fornecedorId))){
    return {error:"A cotação contém proposta sem identificação ou fornecedor válido."};
  }
  if(new Set(participants.map(item=>item.fornecedorId)).size!==participants.length||new Set(participants.map(item=>item.id)).size!==participants.length){
    return {error:"Cada fornecedor deve aparecer em uma única proposta do mapa."};
  }
  const removed=removedParticipantWithHistory(current,participants);
  if(removed){
    const name=supplierById(data,removed.fornecedorId)?.nome||"Este fornecedor";
    return {error:`${name} já tem documento, resposta, envio ou decisão nesta cotação e não pode ser removido.`};
  }
  const unavailable=normalizeUnavailable(rawUnavailable,{participants,itemIds:ids,current,actor,now});
  if(unavailable.error)return unavailable;
  if(current&&cotacaoMultiItens(current)){
    const byId=new Map(items.map(item=>[item.id,item]));
    const previous=new Map(current.itens.map(item=>[String(item.id),item]));
    const changed=Object.entries(decisoesDaCotacao(current)).some(([itemId,decision])=>{
      const before=previous.get(itemId),after=byId.get(itemId);
      const proposal=proposals.find(item=>item.id===String(decision.propostaId));
      const oldProposal=(current.propostas||[]).find(item=>String(item.id)===String(decision.propostaId));
      return !proposal||!after||String(after.materialId)!==String(before?.materialId)
        ||Math.abs(after.qtd-Number(before?.qtd||0))>1e-9
        ||Math.abs(Number(proposal.precos[itemId]||0)-Number(oldProposal?.precos?.[itemId]||0))>1e-9
        ||JSON.stringify(proposal.custoFinal)!==JSON.stringify(oldProposal?.custoFinal)
        ||Object.keys(ORDER_TERM_FIELDS).some(key=>String(proposal[key]||"")!==String(oldProposal?.[key]||""))
        ||Number(proposal.prazoDias)!==Number(oldProposal?.prazoDias||0);
    });
    if(changed)return {error:"Um item que já virou pedido não pode ser alterado na cotação."};
  }
  for(const proposal of participants){
    // Fornecedor sem nenhum preço (recusou ou aguarda) não tem custo final a comprovar; só
    // valores negativos ou inválidos continuam recusados.
    if(!Object.keys(proposal.precos||{}).length){
      if(proposal.custoFinal&&custoFinalDaProposta(raw,proposal).invalid.length){
        return {error:"Custos adicionais e desconto devem ser valores positivos ou zero."};
      }
      continue;
    }
    const error=validarCustoFinal(raw,proposal);if(error)return {error};
  }
  const link=quoteRequestOf(data,raw,current,obraId);
  if(link.error)return link;
  const first=items[0];
  const quote={
    // materialId/qtd do primeiro item mantêm a cotação visível no registro
    // de compras (core_quotations exige material).
    id,obraId,materialId:first.materialId,qtd:first.qtd,
    unidadeRef:first.unidadeRef,unidadeCompra:first.unidadeCompra,fatorConversao:first.fatorConversao,
    precoRef:first.precoRef,orcItemId:first.orcItemId,orcNivel1Id:first.orcNivel1Id,
    itens:items,decisoes:current?.decisoes||{},pedidoIds:current?.pedidoIds||[],
    data:String(raw.data||"").trim()||now.slice(0,10),
    propostas:proposals,convidados:invited,solicitacaoId:link.requestId,
    ...(Object.keys(unavailable.unavailable).length?{indisponiveis:unavailable.unavailable}:{}),
  };
  return {quote,request:link.request};
};

const saveQuote=(data,command,now)=>{
  const payload=command.payload||{},raw=payload.quote||{};
  const current=quoteById(data,raw.id);
  if(current&&current.status!=="aberta"){
    return fail("Esta cotação já foi decidida ou cancelada e não pode mais ser editada.");
  }
  if(current&&!sameVersion(current,command.expectedVersion)){
    return fail("A cotação foi alterada por outra pessoa. Atualize a tela.");
  }
  if(!current&&Number(command.expectedVersion)!==0)return fail("A criação da cotação exige versão inicial zero.");
  // Data nova ou alterada não pode ser futura; a que já estava gravada não trava outras edições.
  const dataFutura=raw.data!==current?.data&&erroDataCotacao(raw.data,now);
  if(dataFutura)return fail(dataFutura);
  const actor=actorOf(command);
  const normalized=normalizeQuote(data,raw,current,now,actor);
  if(normalized.error)return fail(normalized.error);
  const saved={
    ...normalized.quote,
    ...(current?.numero?{numero:current.numero}:{}),
    respostasFornecedor:current?.respostasFornecedor||[],
    enviosFornecedor:current?.enviosFornecedor||[],
    status:"aberta",escolhida:current?.escolhida||"",pedidoId:current?.pedidoId||"",
    version:current?versionOf(current)+1:1,
    criadoEm:current?.criadoEm||now,criadoPorId:current?.criadoPorId||actor.id,
    criadoPor:current?.criadoPor||actor.nome,
    updatedAt:now,updatedById:actor.id,updatedBy:actor.nome,
  };
  const request=normalized.request;
  const requests=request?(data.solicitacoesCompra||[]).map(item=>String(item.id)===String(request.id)?{
    ...item,status:item.status==="enviada"?"em_analise":item.status,
    analisadoEm:item.analisadoEm||now,analisadoPor:item.analisadoPor||actor.nome,
    cotacaoIds:[...new Set([...(item.cotacaoIds||[]),saved.id])],
  }:item):(data.solicitacoesCompra||[]);
  return {
    ok:true,entityId:saved.id,
    data:{...data,solicitacoesCompra:requests,
      cotacoes:current
        ?(data.cotacoes||[]).map(item=>String(item.id)===saved.id?saved:item)
        :[...(data.cotacoes||[]),saved]},
  };
};

const createFromQuote=(data,command,now)=>{
  const payload=command.payload||{},quote=quoteById(data,payload.quoteId);
  if(!quote||["cancelada","decidida"].includes(String(quote.status))){
    return fail("Cotação não encontrada ou já encerrada.");
  }
  const proposal=(quote.propostas||[]).find(item=>String(item.id)===String(payload.proposalId));
  if(!proposal)return fail("A proposta escolhida não pertence à cotação.");
  if((quote.respostasFornecedor||[]).some(r=>r.proposalId===proposal.id&&r.status==="pendente"))return fail("Revise a resposta do fornecedor antes de decidir.");
  if(proposal.custoFinal)return fail("Use a decisão do mapa para incluir o custo final da proposta.");
  const prices=(quote.propostas||[]).map(item=>Number(item.precoUnit||0)).filter(value=>value>0);
  if(!prices.length)return fail("Selecione uma proposta com preço válido.");
  const lowest=Math.min(...prices),selected=Number(proposal.precoUnit||0);
  const justification=String(payload.justification||"").trim();
  const quoteWarnings=(prices.length<2||selected>lowest+0.000001)&&!justification?[operationalWarning('QUOTE_JUSTIFICATION_MISSING','compra','Compras','A decisão tem uma única proposta ou preço maior sem justificativa.','Registre a justificativa da negociação; a decisão e o pedido podem continuar.')]:[];
  const orderId=String(payload.orderId||"");
  if(!orderId||orderById(data,orderId))return fail("O novo pedido possui identificação inválida ou repetida.");
  const raw={
    id:orderId,numero:String(payload.number||"").trim(),obraId:quote.obraId,
    fornecedorId:proposal.fornecedorId,data:String(payload.date||now.slice(0,10)),
    previsao:String(payload.forecast||"")||previsaoPeloPrazo(String(payload.date||now.slice(0,10)),proposal.prazoDias),status:"enviado",origemPagamento:"empresa",
    solicitacaoId:quote.solicitacaoId||"",cotacaoId:quote.id,transacaoId:"",
    itens:[{
      id:String(payload.itemId||""),materialId:quote.materialId,qtd:Number(quote.qtd),
      precoUnit:selected,qtdRecebida:0,orcItemId:quote.orcItemId||"",
      orcNivel1Id:quote.orcNivel1Id||"",solicitacaoItemId:quote.solicitacaoItemId||"",recebimentos:[],
      unidadeRef:quote.unidadeRef||"",unidadeCompra:quote.unidadeCompra||quote.unidadeRef||"",
      fatorConversao:Number(quote.fatorConversao||1),precoRef:Number(quote.precoRef||0),
    }],
    ...normalizeOrderTerms(proposal).fields,
    pagamentos:[],documentos:[],obs:"",
    ...(payload.titulo!==undefined?{titulo:payload.titulo}:{}),
  };
  const saved=saveOrder(data,{...command,expectedVersion:0,payload:{order:raw}},now,{proposal});
  if(!saved.ok)return saved;
  const actor=actorOf(command);
  const highest=Math.max(...prices);
  const quotes=(saved.data.cotacoes||[]).map(item=>String(item.id)===String(quote.id)?{
    ...item,status:"decidida",escolhida:proposal.id,pedidoId:orderId,
    decididoPorId:actor.id,decididoPorNome:actor.nome,decididoEm:now,
    justificativaEscolha:justification,
    economia:Math.max(0,(highest-selected)*Number(quote.qtd||0)),
    version:versionOf(item)+1,updatedAt:now,
  }:item);
  const warnings=[...(saved.summary?.workflowWarnings||[]),...quoteWarnings];
  return {ok:true,entityId:orderId,summary:{workflowWarnings:warnings},data:{...saved.data,cotacoes:quotes,pedidos:saved.data.pedidos.map(item=>item.id===orderId?{...item,workflowWarnings:warnings}:item)}};
};

// Decisão do mapa de cotação (C1.3): escolhe a proposta de cada item
// pendente e gera um pedido por fornecedor vencedor, todos na mesma
// operação. Itens sem escolha continuam pendentes na cotação. A alçada de
// aprovação considera a cotação inteira: esta decisão e os pedidos vivos das
// anteriores, para que dividir a compra não escape do Administrador.
const decideQuoteMap=(data,command,now)=>{
  const payload=command.payload||{},quote=quoteById(data,payload.quoteId);
  if(!quote||quote.status!=="aberta")return fail("Cotação não encontrada ou já encerrada.");
  if(!sameVersion(quote,command.expectedVersion)){
    return fail("A cotação foi alterada por outra pessoa. Atualize a tela.");
  }
  const evaluation=avaliarEscolhasCotacao(quote,payload.choices,payload.justifications);
  if(evaluation.erro)return fail(evaluation.erro);
  const orders=payload.orders||{};
  const orderIds=evaluation.grupos.map(group=>String(orders[group.fornecedorId]?.orderId||""));
  if(orderIds.some(id=>!id||orderById(data,id))||new Set(orderIds).size!==orderIds.length){
    return fail("Os novos pedidos possuem identificação inválida ou repetida.");
  }
  const request=quote.solicitacaoId?requestById(data,quote.solicitacaoId):null;
  const aboveLimit=!pedidoDentroDaAlcada(data,{total:evaluation.total+quoteOrdersTotal(data,quote.id),request,actorRole:command.actorRole});
  const date=String(payload.date||now.slice(0,10));
  let next=data;
  const created=[];
  for(const [index,group] of evaluation.grupos.entries()){
    const orderId=orderIds[index];
    const proposal=(quote.propostas||[]).find(item=>item.id===group.propostaId);
    const raw={
      custoFinal:group.custoFinal?{...group.custoFinal}:null,
      ...normalizeOrderTerms(proposal||{}).fields,
      id:orderId,numero:String(orders[group.fornecedorId]?.number||"").trim(),obraId:quote.obraId,
      fornecedorId:group.fornecedorId,data:date,previsao:String(payload.forecast||"")||previsaoPeloPrazo(date,proposal?.prazoDias),
      status:"enviado",origemPagamento:"empresa",
      solicitacaoId:quote.solicitacaoId||"",cotacaoId:quote.id,transacaoId:"",
      itens:group.itens.map(({linha,precoUnit})=>({
        id:`${orderId}-${linha.item.id}`,materialId:linha.item.materialId,qtd:linha.qtd,
        precoUnit,qtdRecebida:0,orcItemId:linha.item.orcItemId||"",
        orcNivel1Id:linha.item.orcNivel1Id||"",solicitacaoItemId:linha.item.solicitacaoItemId||"",recebimentos:[],
        unidadeRef:linha.item.unidadeRef||"",
        unidadeCompra:linha.item.unidadeCompra||linha.item.unidadeRef||"",
        fatorConversao:Number(linha.item.fatorConversao||1),precoRef:Number(linha.item.precoRef||0),
        cotacaoItemId:linha.item.id,precoUnitCotado:Number(proposal?.precos?.[linha.item.id]??precoUnit),
      })),
      pagamentos:[],documentos:[],obs:"",
      ...(orders[group.fornecedorId]?.titulo!==undefined?{titulo:orders[group.fornecedorId].titulo}:{}),
    };
    const saved=saveOrder(next,{...command,expectedVersion:0,payload:{order:raw}},now,{siblingQuoteId:quote.id,proposal});
    if(!saved.ok)return saved;
    next={...saved.data,pedidos:saved.data.pedidos.map(item=>item.id===orderId?{...item,workflowWarnings:[...(item.workflowWarnings||[]),...(evaluation.warnings||[])]}:item)};
    if(aboveLimit)next={...next,pedidos:next.pedidos.map(item=>item.id===orderId?{...item,workflowWarnings:[...(item.workflowWarnings||[]),operationalWarning('QUOTE_APPROVAL_LIMIT_EXCEEDED','compra','Administrador','O total da cotação, somado aos pedidos que ela já gerou, ultrapassa a alçada sem aprovação correspondente.','Confira a cotação pelo valor total, incluindo todos os fornecedores e decisões, e regularize a aprovação.')]}:item)};
    created.push({orderId,group});
  }
  const actor=actorOf(command);
  const multi=cotacaoMultiItens(quote);
  const decisions={...(quote.decisoes||{})};
  for(const {orderId,group} of created){
    for(const {linha} of group.itens){
      decisions[linha.item.id]={...evaluation.decisoes[linha.item.id],pedidoId:orderId,
        decididoPorId:actor.id,decididoPorNome:actor.nome,decididoEm:now};
    }
  }
  const allDecided=itensDaCotacao(quote).every(item=>multi?decisions[item.id]:true);
  const first=created[0];
  const quotes=(next.cotacoes||[]).map(item=>String(item.id)!==String(quote.id)?item:{
    ...item,
    ...(multi?{decisoes:decisions,pedidoIds:[...(item.pedidoIds||[]),...created.map(entry=>entry.orderId)]}
      :{escolhida:first.group.propostaId,
        justificativaEscolha:Object.values(evaluation.decisoes)[0]?.justificativa||""}),
    status:allDecided?"decidida":"aberta",
    pedidoId:item.pedidoId||first.orderId,
    decididoPorId:actor.id,decididoPorNome:actor.nome,decididoEm:now,
    // Soma das decisões vigentes: cancelar um pedido e decidir de novo não duplica.
    economia:multi
      ?Object.values(decisions).reduce((sum,decision)=>sum+Number(decision.economia||0),0)
      :evaluation.economia,
    version:versionOf(item)+1,updatedAt:now,
  });
  return {
    ok:true,entityId:first.orderId,orderIds:created.map(entry=>entry.orderId),summary:{workflowWarnings:next.pedidos.filter(item=>orderIds.includes(item.id)).flatMap(item=>item.workflowWarnings||[])},
    data:{...next,cotacoes:quotes},
  };
};

const attachDocument=(data,command,now)=>{
  const payload=command.payload||{},order=orderById(data,payload.orderId);
  if(!order)return fail("Pedido não encontrado.");
  if(!sameVersion(order,command.expectedVersion)){
    return fail("O pedido foi alterado por outra pessoa. Atualize a tela.");
  }
  const document=payload.document||{};
  if(!document.id||!String(document.nome||"").trim()||!String(document.url||"").trim()){
    return fail("O documento do pedido está incompleto.");
  }
  if((order.documentos||[]).some(item=>String(item.id)===String(document.id))){
    return fail("Este documento já está vinculado ao pedido.");
  }
  const actor=actorOf(command);
  const updated={
    ...order,documentos:[...(order.documentos||[]),{...document}],
    version:versionOf(order)+1,updatedAt:now,updatedById:actor.id,updatedBy:actor.nome,
  };
  return {
    ok:true,entityId:order.id,
    data:{...data,pedidos:(data.pedidos||[]).map(item=>item.id===order.id?updated:item)},
  };
};

// Envio do pedido ao fornecedor (C2.5). Só pedido já enviado (não rascunho
// nem cancelado) sai para o fornecedor; cada envio fica no histórico do
// pedido com canal, data e autor. O status do pedido não muda aqui.
const orderForSupplierAction=(data,command)=>{
  const order=orderById(data,command.payload?.orderId);
  if(!order)return {error:"Pedido não encontrado."};
  if(!sameVersion(order,command.expectedVersion))return {error:"O pedido foi alterado por outra pessoa. Atualize a tela."};
  if(!orderAlive(order))return {error:"Pedido cancelado não pode ser enviado nem aceito."};
  if(order.status==="rascunho")return {error:"Envie o rascunho ao fornecedor (salve como enviado) antes de registrar o envio."};
  return {order};
};
const replaceOrder=(data,order,now,actor,patch)=>{
  const updated={...order,...patch,version:versionOf(order)+1,updatedAt:now,updatedById:actor.id,updatedBy:actor.nome};
  return {ok:true,entityId:order.id,data:{...data,pedidos:(data.pedidos||[]).map(item=>item.id===order.id?updated:item)}};
};

const sendOrderToSupplier=(data,command,now)=>{
  const found=orderForSupplierAction(data,command);
  if(found.error)return fail(found.error);
  const channel=String(command.payload?.channel||"");
  if(!CANAIS_ENVIO_PEDIDO.includes(channel))return fail("Informe o canal de envio do pedido.");
  const actor=actorOf(command);
  const envio={id:`envio-${command.idempotencyKey}`,canal:channel,
    destino:String(command.payload?.destination||"").trim().slice(0,200),
    enviadoEm:now,enviadoPorId:actor.id,enviadoPor:actor.nome};
  return replaceOrder(data,found.order,now,actor,{envios:[...(found.order.envios||[]),envio]});
};

const acceptOrderBySupplier=(data,command,now)=>{
  const found=orderForSupplierAction(data,command);
  if(found.error)return fail(found.error);
  if(found.order.aceiteFornecedor?.nome)return fail("O aceite do fornecedor já foi registrado neste pedido.");
  const payload=command.payload||{};
  const nome=String(payload.acceptedBy||"").trim().slice(0,120);
  const date=String(payload.acceptedAt||"");
  const channel=String(payload.channel||"");
  if(!nome)return fail("Informe o nome de quem confirmou o pedido no fornecedor.");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>now.slice(0,10))return fail("Informe uma data de aceite válida, até hoje.");
  if(!CANAIS_ACEITE_PEDIDO.includes(channel))return fail("Informe por qual canal o fornecedor confirmou.");
  const forecast=String(payload.confirmedForecast||"");
  if(forecast&&!/^\d{4}-\d{2}-\d{2}$/.test(forecast))return fail("A data de entrega confirmada é inválida.");
  const actor=actorOf(command);
  // Prazo confirmado pelo fornecedor passa a ser a previsão de entrega (é
  // ela que dispara o alerta de atraso); a anterior fica registrada.
  const previsao=forecast&&forecast!==found.order.previsao
    ?{previsao:forecast,previsaoAnterior:found.order.previsao||""}:{};
  const terms=preserveOrderTerms(data,found.order,{...found.order,...previsao},command,now,{reason:"Previsão confirmada no aceite do fornecedor."});
  if(terms.error)return fail(terms.error);
  return replaceOrder(data,found.order,now,actor,{...previsao,...(terms.order.historicoCondicoesPedido?{historicoCondicoesPedido:terms.order.historicoCondicoesPedido}:{}),aceiteFornecedor:{
    nome,data:date,canal:channel,previsaoConfirmada:forecast,
    observacao:String(payload.note||"").trim().slice(0,500),
    registradoEm:now,registradoPorId:actor.id,registradoPor:actor.nome,
  }});
};

const cancelQuote=(data,command,now)=>{
  const payload=command.payload||{},quote=quoteById(data,payload.quoteId);
  if(!quote||String(quote.status)==="cancelada")return fail("Cotação não encontrada ou já cancelada.");
  const reason=String(payload.reason||"").trim();
  if(!reason)return fail("Informe o motivo do cancelamento da cotação.");
  const actor=actorOf(command);
  const linked=(data.pedidos||[]).find(item=>
    String(item.id)===String(quote.pedidoId||"")||String(item.cotacaoId||"")===String(quote.id));
  if(linked&&payload.expectedOrderVersion!=null&&!sameVersion(linked,payload.expectedOrderVersion)){
    return fail("O pedido vinculado foi alterado por outra pessoa. Atualize a tela.");
  }
  const quotes=(data.cotacoes||[]).map(item=>String(item.id)===String(quote.id)?{
    ...item,status:"cancelada",canceladaEm:now,canceladaPorId:actor.id,
    canceladaPor:actor.nome,motivoCancelamento:reason,
    version:versionOf(item)+1,updatedAt:now,
  }:item);
  // Mapa de cotação pode ter gerado um pedido por fornecedor: todos perdem o vínculo.
  const linkedIds=new Set([linked?.id,...(quote.pedidoIds||[])].filter(Boolean).map(String));
  const orders=(data.pedidos||[]).map(item=>linkedIds.has(String(item.id))&&String(item.cotacaoId||"")===String(quote.id)?{
    ...item,cotacaoId:"",version:versionOf(item)+1,updatedAt:now,
  }:item);
  const requests=(data.solicitacoesCompra||[]).map(item=>({
    ...item,cotacaoIds:(item.cotacaoIds||[]).filter(id=>String(id)!==String(quote.id)),
  }));
  const log={
    id:`quote-cancel-${command.idempotencyKey}`,date:now.slice(0,10),at:now,
    type:"purchase_quote_deleted",obraId:quote.obraId,cotacaoId:quote.id,
    pedidoId:linked?.id||"",operador:actor.nome,operadorId:actor.id,
    message:`Cotação cancelada: ${reason}.`,
  };
  return {
    ok:true,entityId:quote.id,
    data:{...data,cotacoes:quotes,pedidos:orders,solicitacoesCompra:requests,
      changeLog:[...(data.changeLog||[]),log].slice(-500)},
  };
};

// Achado ao completar a lacuna de comandos de Compras (24/08/2026, ver
// docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): anexar documento a uma proposta
// de cotação (ComprasView.jsx, salvarDocumentoCotacao) era a última
// escrita do domínio ainda feita por update() direto. Espelha
// attachDocument (pedidos) - a diferença é que o documento pertence a uma
// PROPOSTA dentro da cotação, não à cotação diretamente. O cache de pasta
// do OneDrive em `data.obras` continua fora deste comando, de propósito:
// mesmo padrão já usado por PURCHASE_ORDER_DOCUMENT_ATTACHED em
// LegacyApp.jsx (dispatchCommand só para o domínio auditado; a
// atualização do campo de cache em `obras` é um update() best-effort
// separado, feito pelo chamador depois que o comando confirma).
const attachQuoteDocument=(data,command,now)=>{
  const payload=command.payload||{},quote=quoteById(data,payload.quoteId);
  if(!quote)return fail("Cotação não encontrada.");
  if(quote.status!=="aberta"){
    return fail("Esta cotação já foi decidida ou cancelada e não recebe mais documentos.");
  }
  if(!sameVersion(quote,command.expectedVersion)){
    return fail("A cotação foi alterada por outra pessoa. Atualize a tela.");
  }
  // Convidado ainda sem preço também recebe documento e continua só convidado.
  const proposal=participantesDaCotacao(quote).find(item=>String(item.id)===String(payload.proposalId));
  if(!proposal)return fail("A proposta não pertence a esta cotação.");
  const document=payload.document||{};
  if(!document.id||!String(document.nome||"").trim()||!String(document.url||"").trim()){
    return fail("O documento da cotação está incompleto.");
  }
  if((proposal.documentos||[]).some(item=>String(item.id)===String(document.id))){
    return fail("Este documento já está vinculado a esta proposta.");
  }
  const actor=actorOf(command);
  const attach=list=>(list||[]).map(item=>item===proposal
    ?{...item,documentos:[...(item.documentos||[]),{...document}]}:item);
  const updated={
    ...quote,propostas:attach(quote.propostas),
    ...(quote.convidados?{convidados:attach(quote.convidados)}:{}),
    version:versionOf(quote)+1,updatedAt:now,updatedById:actor.id,updatedBy:actor.nome,
  };
  return {
    ok:true,entityId:quote.id,
    data:{...data,cotacoes:(data.cotacoes||[]).map(item=>item.id===quote.id?updated:item)},
  };
};

export const purchaseOrderCommandObraId=(data={},command={})=>{
  const payload=command.payload||{};
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED){
    return String(orderById(data,payload.order?.id)?.obraId||payload.order?.obraId||"");
  }
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_CREATED_FROM_QUOTE){
    return String(quoteById(data,payload.quoteId)?.obraId||"");
  }
  if([PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_DOCUMENT_ATTACHED,PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SENT_TO_SUPPLIER,
    PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SUPPLIER_ACCEPTED].includes(command.type)){
    return String(orderById(data,payload.orderId)?.obraId||"");
  }
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_CANCELLED){
    return String(quoteById(data,payload.quoteId)?.obraId||"");
  }
  if(command.type===PURCHASE_ORDER_COMMAND.QUOTATION_SAVED){
    return String(quoteById(data,payload.quote?.id)?.obraId||payload.quote?.obraId||"");
  }
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED){
    return String(quoteById(data,payload.quoteId)?.obraId||"");
  }
  if([PURCHASE_ORDER_COMMAND.QUOTE_MAP_DECIDED,PURCHASE_ORDER_COMMAND.QUOTE_SUPPLIER_RESPONSE_REVIEWED,PURCHASE_ORDER_COMMAND.QUOTE_SUPPLIER_DISPATCH_RECORDED,PURCHASE_ORDER_COMMAND.QUOTE_SUPPLIER_DISPATCH_UPDATED].includes(command.type)){
    return String(quoteById(data,payload.quoteId)?.obraId||"");
  }
  return "";
};

// Previsão de entrega do pedido que nasce de uma cotação: data do pedido mais o prazo (dias
// corridos) que o fornecedor informou na proposta. Sem prazo, fica vazia, como antes. Sem
// isso o pedido nunca entra no controle de atraso nem na cobrança.
export const previsaoPeloPrazo=(date,prazoDias)=>{
  const dias=Number(prazoDias);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date||""))||!Number.isInteger(dias)||dias<=0)return "";
  const base=new Date(`${date}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate()+dias);
  return base.toISOString().slice(0,10);
};

export const applyPurchaseOrderCommand=(data={},command={},now=new Date().toISOString())=>{
  if(!PURCHASE_ORDER_COMMAND_TYPES.has(command.type))return null;
  if(command.type===PURCHASE_ORDER_COMMAND.QUOTE_SUPPLIER_RESPONSE_REVIEWED)return reviewSupplierResponse(data,command,now);
  if(command.type===PURCHASE_ORDER_COMMAND.QUOTE_SUPPLIER_DISPATCH_RECORDED)return mutateQuoteDispatch(data,command,now);
  if(command.type===PURCHASE_ORDER_COMMAND.QUOTE_SUPPLIER_DISPATCH_UPDATED)return mutateQuoteDispatch(data,command,now,true);
  if(!command.actorId)return fail("Sessão do usuário indisponível para alterar pedidos.");
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED)return saveOrder(data,command,now);
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_CREATED_FROM_QUOTE){
    return createFromQuote(data,command,now);
  }
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_DOCUMENT_ATTACHED){
    return attachDocument(data,command,now);
  }
  if(command.type===PURCHASE_ORDER_COMMAND.QUOTATION_SAVED)return saveQuote(data,command,now);
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SENT_TO_SUPPLIER)return sendOrderToSupplier(data,command,now);
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SUPPLIER_ACCEPTED)return acceptOrderBySupplier(data,command,now);
  if(command.type===PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED){
    return attachQuoteDocument(data,command,now);
  }
  if(command.type===PURCHASE_ORDER_COMMAND.QUOTE_MAP_DECIDED)return decideQuoteMap(data,command,now);
  return cancelQuote(data,command,now);
};
