// A0.3 (roadmap 7,6 → 9): planilhas de Compras para o Excel. Cada função recebe
// o que a tela já está mostrando (lista filtrada, escopo da obra) e devolve a
// aba pronta: valores em número e datas como data, nunca texto formatado.
// O arquivo é gerado por `baixarPlanilhaCompras` (lib/spreadsheet), sem servidor.
import {
  origemPagamentoLabel, recebidoPedido, saldoPagamentoPedido, STATUS_PEDIDO, statusPagamentoPedido,
  statusPedido, totalPagoPedido, totalPedido,
} from "./calculations.js";
import {active} from "../financeiro/facts.js";
import {documentEvidenceInfo} from "../financeiro/document-evidence.js";
import {invoiceAccessKeys} from "../financeiro/fiscal-payment-identities.js";
import {purchasePaymentTrace} from "./purchase-payment-trace.js";
import {panoramaSourceLabels} from "./material-panorama.js";

export const FORMATO = Object.freeze({
  texto: null,
  data: "dd/mm/yyyy",
  moeda: '"R$" #,##0.00;[Red]-"R$" #,##0.00',
  numero: "#,##0.##",
  pct: "0.0%",
});

const PAGAMENTO = { pago: "Pago", parcial: "Pago em parte", pendente: "A pagar", cancelado: "Cancelado", sem_valor: "Sem valor" };
const INATIVAS = ["cancelada", "cancelado", "estornada", "estornado", "rejeitada", "rejeitado"];
const ETAPA_FILA = { solicitacoes: "Solicitação", cotacoes: "Cotação", aprovacoes: "Aprovação", pedidos: "Pedido", recebimentos: "Recebimento" };
const ALERTA = { estourou: "Estourou", atencao: "Atenção (90% ou mais)", ok: "Dentro do orçado" };

// "2026-10-28" vira a data do Excel daquele dia (meia-noite UTC, sem fuso).
export const dataExcel = valor => {
  const m = String(valor || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
};
const reais = valor => Math.round(Number(valor || 0) * 100) / 100;
const col = (titulo, tipo = "texto", largura = 14) => ({ titulo, tipo, largura, formato: FORMATO[tipo] });
const nomeDe = lista => {
  const mapa = new Map((lista || []).map(item => [String(item.id), item.name || item.nome || item.descricao || ""]));
  return id => mapa.get(String(id || "")) || "";
};

export function planilhaHistoricoMaterial(data,rows,{basis="received",price="final"}={}){
 const obra=nomeDe(data.obras),fornecedor=nomeDe(data.fornecedores);
 return {nome:"Histórico de preços",colunas:[col("Material","texto",36),col("Obra","texto",26),col("Fornecedor","texto",28),col("Compra","texto",14),col("Data","data",12),col("Base","texto",22),col("Preço comparado","texto",24),col("Unidade referência","texto",14),col("Quantidade referência","numero",18),col("Preço dos itens","numero",18),col("Custo final","numero",18),col("Conferência","texto",40)],
 linhas:rows.map(r=>[r.description,obra(r.workId),fornecedor(r.supplierId),r.orderNumber,dataExcel(r.date),basis==="received"?"Recebimentos efetivos":"Pedidos emitidos",price==="final"?"Custo final com adicionais":"Preço dos itens",r.referenceUnit,r.referenceQuantity,r.rawPrice,r.finalPrice,r.issue||"Comparável"])};
}

export function planilhaPedidos(data, pedidos) {
  const obra = nomeDe(data?.obras), fornecedor = nomeDe(data?.fornecedores);
  return {
    nome: "Pedidos",
    colunas: [col("Pedido", "texto", 12), col("Obra", "texto", 26), col("Fornecedor", "texto", 28), col("Data", "data", 12),
      col("Previsão", "data", 12), col("Situação", "texto", 12), col("Valor do pedido", "moeda", 16), col("Recebido", "moeda", 16),
      col("Pago", "moeda", 16), col("A pagar", "moeda", 16), col("Pagamento", "texto", 14), col("Quem paga", "texto", 14),
      col("Cotação", "texto", 10), col("Solicitação", "texto", 11)],
    linhas: (pedidos || []).map(p => [
      p.numero || p.id, obra(p.obraId), fornecedor(p.fornecedorId), dataExcel(p.data), dataExcel(p.previsao),
      STATUS_PEDIDO[statusPedido(p)]?.l || statusPedido(p), reais(totalPedido(p)), reais(recebidoPedido(p)),
      reais(totalPagoPedido(p)), reais(saldoPagamentoPedido(p)), PAGAMENTO[statusPagamentoPedido(p)] || "",
      origemPagamentoLabel(p.origemPagamento), p.cotacaoId ? "Sim" : "Não", p.solicitacaoId ? "Sim" : "Não",
    ]),
  };
}

// Uma linha por item: a planilha que o comprador usa para conferir quantidade e preço.
export function planilhaItensDosPedidos(data, pedidos) {
  const material = nomeDe(data?.materiais), fornecedor = nomeDe(data?.fornecedores);
  return {
    nome: "Itens dos pedidos",
    colunas: [col("Pedido", "texto", 12), col("Fornecedor", "texto", 28), col("Material", "texto", 36), col("Unidade", "texto", 9),
      col("Quantidade", "numero", 12), col("Recebida", "numero", 12), col("Falta", "numero", 12), col("Preço unitário", "moeda", 15),
      col("Valor do item", "moeda", 16)],
    linhas: (pedidos || []).flatMap(p => (p.itens || []).map(item => {
      const qtd = Number(item.qtd || 0), recebida = Number(item.qtdRecebida || 0);
      return [p.numero || p.id, fornecedor(p.fornecedorId), material(item.materialId) || item.descricaoRef || "",
        item.unidadeCompra || item.unidadeRef || "", qtd, recebida, Math.max(0, qtd - recebida),
        reais(item.precoUnit), reais(qtd * Number(item.precoUnit || 0))];
    })),
  };
}

// Notas dos pedidos exportados: a mesma seleção da tela, sem notas soltas de outras áreas.
const linkedInvoices=(data,pedidos)=>{
  const works=new Map(pedidos.map(p=>[String(p.id),String(p.obraId)]));
  return (data?.notasFiscais||[]).filter(n=>works.get(String(n.pedidoId||""))===String(n.obraId));
};

export function planilhaNotas(data, pedidos) {
  const numeroPedido = new Map((pedidos || []).map(p => [String(p.id), p.numero || p.id]));
  const obra = nomeDe(data?.obras), fornecedor = nomeDe(data?.fornecedores);
  const notas = linkedInvoices(data,pedidos||[])
    .sort((a, b) => String(a.emissao || "").localeCompare(String(b.emissao || "")));
  return {
    nome: "Notas fiscais",
    colunas: [col("Nota", "texto", 12), col("Pedido", "texto", 12), col("Obra", "texto", 26), col("Fornecedor", "texto", 28),
      col("Emissão", "data", 12), col("Vencimento", "data", 12), col("Valor bruto", "moeda", 16), col("Valor líquido", "moeda", 16),
      col("Situação", "texto", 12), col("Divergências", "texto", 48)],
    linhas: notas.map(n => [
      n.numero || "", numeroPedido.get(String(n.pedidoId)) || "", obra(n.obraId), fornecedor(n.fornecedorId),
      dataExcel(n.emissao), dataExcel(n.vencimento), reais(n.valorBruto), reais(n.valorLiquido ?? n.valorBruto),
      INATIVAS.includes(String(n.status || "").toLowerCase()) ? "Cancelada" : "Ativa",
      (n.divergencias || []).map(d => (typeof d === "string" ? d : d?.mensagem || d?.texto || "")).filter(Boolean).join(" | "),
    ]),
  };
}

export function planilhaPanorama(model,workName){
  return {
    nome:"Panorama por insumo",
    colunas:[col("Obra","texto",26),col("Insumo","texto",40),col("ID do material","texto",22),col("Código","texto",14),col("Unidade","texto",14),
      ...["Orçado","Solicitado","Cotado","Comprometido","Recebido","A receber"].map(label=>col(label,"numero",16)),col("Conferência","texto",25)],
    linhas:model.rows.map(row=>[workName,row.name,row.materialId,row.codigo,row.unidade,row.orcado,row.solicitado,row.cotado,
      row.comprometido,row.recebido,row.aReceber,row.review?"Conferir cadastro ou unidade":""]),
  };
}

export function planilhaOrigensPanorama(model,workName){
  return {
    nome:"Origens por insumo",
    colunas:[col("Obra","texto",26),col("Insumo","texto",40),col("Unidade","texto",14),col("Origem","texto",18),
      col("Documento","texto",26),col("ID do documento","texto",26),col("ID do item","texto",26),col("Itens do orçamento","texto",36),
      col("Quantidade da origem","numero",19),col("Recebido","numero",16),col("A receber","numero",16),col("Preço do pedido / unidade","numero",22)],
    linhas:model.rows.flatMap(row=>row.sources.map(source=>[workName,row.name,row.unidade,panoramaSourceLabels[source.kind],source.label,
      source.id,source.itemId,source.items?.map(item=>item.id).join(", "),source.quantity,source.received,source.open,source.unitPrice])),
  };
}

const withIds=(sheet,columns,ids)=>({...sheet,colunas:[...sheet.colunas,...columns.map(label=>col(label,"texto",26))],
  linhas:sheet.linhas.map((row,index)=>[...row,...ids[index]])});

export function planilhasAuditoriaPedidos(data,orders,{asOf,canReadPayments=false}={}){
  const notes=linkedInvoices(data,orders).sort((a,b)=>String(a.emissao||"").localeCompare(String(b.emissao||"")));
  const work=nomeDe(data.obras),material=nomeDe(data.materiais);
  const evidence=[],receipts=[];
  const driveId=data.config?.oneDriveFolder?.driveId;
  const orderById=new Map(orders.map(order=>[String(order.id),order]));
  const add=(order,origin,originId,documents=[])=>{
    const seen=new Set();
    for(const doc of documents.filter(item=>item&&typeof item==="object")){
      const link=documentEvidenceInfo(doc,driveId);
      const identity=JSON.stringify([doc.id,link.url,doc.nome||doc.legenda]);
      if(seen.has(identity))continue;
      seen.add(identity);
      evidence.push([order.numero||order.id,order.id,work(order.obraId),origin,originId||"",doc.id||"",doc.nome||doc.legenda||"",
        link.resolvable?"Vínculo cadastrado":"Sem endereço disponível"]);
    }
  };
  for(const order of orders){
    add(order,"Pedido",order.id,order.documentos);
    for(const item of order.itens||[]){
      for(const receipt of (item.recebimentos||[]).filter(row=>row&&active(row))){
        receipts.push([order.numero||order.id,order.id,work(order.obraId),item.id||"",material(item.materialId)||item.descricaoRef||"",
          receipt.id||"",dataExcel(receipt.data),Number(receipt.qtd??receipt.quantidade??0),item.unidadeCompra||item.unidadeRef||""]);
        add(order,"Recebimento",receipt.id,[...(receipt.documentos||[]),...(receipt.comprovantes||[])]);
      }
    }
  }
  for(const note of notes)add(orderById.get(String(note.pedidoId)),"Nota fiscal",note.id,note.documentos);
  const payments=canReadPayments?purchasePaymentTrace(data,{orders,invoices:notes},asOf).payments:[];
  for(const payment of payments)add(payment.order,"Pagamento",payment.id,payment.proofs);
  const sheets=[
    withIds(planilhaPedidos(data,orders),["ID do pedido","ID da obra","ID da solicitação","ID da cotação"],
      orders.map(order=>[order.id,order.obraId,order.solicitacaoId||"",order.cotacaoId||""])),
    withIds(planilhaItensDosPedidos(data,orders),["ID do pedido","ID do item","ID do material"],
      orders.flatMap(order=>(order.itens||[]).map(item=>[order.id,item.id||"",item.materialId||""]))),
    withIds(planilhaNotas(data,orders),["ID da nota","ID do pedido","Chave da NF-e"],
      notes.map(note=>[note.id,note.pedidoId,invoiceAccessKeys(note)[0]||""])),
    {nome:"Recebimentos",colunas:[col("Pedido"),col("ID do pedido"),col("Obra","texto",26),col("ID do item"),col("Insumo","texto",34),
      col("ID do recebimento"),col("Data","data"),col("Quantidade","numero"),col("Unidade")],linhas:receipts},
    {nome:"Índice de anexos",colunas:["Pedido","ID do pedido","Obra","Origem","ID da origem","ID do anexo","Nome do arquivo","Vínculo"].map(label=>col(label,"texto",24)),
      linhas:evidence},
  ];
  if(canReadPayments)sheets.push({nome:"Pagamentos",colunas:[col("Pedido"),col("ID do pedido"),col("Obra","texto",26),
    col("ID do pagamento","texto",34),col("Data","data"),col("Origem","texto",24),col("Valor","moeda"),col("ID do Pix","texto",38),col("ID do movimento","texto",28)],
    linhas:payments.map(row=>[row.order.numero||row.order.id,row.order.id,work(row.order.obraId),row.id,dataExcel(row.date),
      origemPagamentoLabel(row.origin),row.amountCents/100,row.pix.join(" | "),row.bankLinks.map(link=>link.id).join(" | ")])});
  const totals={Pedidos:orders.reduce((sum,order)=>sum+totalPedido(order),0),Pagamentos:payments.reduce((sum,row)=>sum+row.amountCents,0)/100};
  const workNames=[...new Set(orders.map(order=>work(order.obraId)||order.obraId))].join(" · ");
  return [{nome:"Conferência",colunas:[col("Aba","texto",28),col("Linhas","numero"),col("Total (R$)","moeda"),col("Escopo · obras dos pedidos filtrados","texto",46)],
    linhas:sheets.map(sheet=>[sheet.nome,sheet.linhas.length,Object.hasOwn(totals,sheet.nome)?reais(totals[sheet.nome]):null,workNames])},...sheets];
}

// Orçado × comprometido de uma obra, por etapa (modelo de calcOrcadoComprado).
export function planilhaOrcadoComprado(modelo, nomeObra = "") {
  return {
    nome: "Orçado x comprometido",
    colunas: [col("Obra", "texto", 26), col("Etapa", "texto", 22), col("Item do orçamento", "texto", 40), col("Orçado", "moeda", 16),
      col("Comprometido", "moeda", 16), col("Recebido", "moeda", 16), col("Saldo", "moeda", 16), col("% do orçado", "pct", 12),
      col("Situação", "texto", 20)],
    linhas: (modelo?.linhas || []).map(l => [
      nomeObra, l.etapa || "", l.it?.descricao || l.it?.codigo || "", reais(l.orcado), reais(l.comprometido), reais(l.recebido),
      reais(l.saldo), Number(l.orcado) > 0 ? l.pct / 100 : null, ALERTA[l.alerta] || "",
    ]),
  };
}

// Comparativo de todas as obras (modelo de buildPurchasesByWork).
export function planilhaOrcadoPorObra(modelo) {
  return {
    nome: "Orçado x comprometido",
    colunas: [col("Obra", "texto", 30), col("Orçado", "moeda", 16), col("Comprometido", "moeda", 16), col("% do orçado", "pct", 12),
      col("A receber", "moeda", 16), col("A pagar", "moeda", 16), col("Entregas atrasadas", "numero", 12), col("Etapas estouradas", "numero", 12)],
    linhas: (modelo?.linhas || []).map(l => [
      l.obra, l.temControle ? reais(l.orcado) : null, reais(l.comprometido), l.pctOrcado != null ? l.pctOrcado / 100 : null,
      reais(l.aReceber), reais(l.aPagar), Number(l.atrasados || 0), Number(l.estouradas || 0),
    ]),
  };
}

// Fila de trabalho como está filtrada na tela (linhas de buildPurchaseWorkspace).
export function planilhaFila(linhas) {
  return {
    nome: "Fila de trabalho",
    colunas: [col("Etapa", "texto", 13), col("Registro", "texto", 12), col("Obra", "texto", 26), col("Material", "texto", 40),
      col("Situação", "texto", 34), col("Prazo", "data", 12), col("Prazo (situação)", "texto", 16), col("Contato / solicitante", "texto", 28),
      col("Valor", "moeda", 16), col("Próxima ação", "texto", 22)],
    linhas: (linhas || []).map(row => [
      ETAPA_FILA[row.stage] || row.stage, row.code, row.obra, row.title, row.detail, dataExcel(row.date), row.deadline?.label || "",
      row.responsible, row.total == null ? null : reais(row.total), row.action,
    ]),
  };
}

export const nomeArquivoCompras = (assunto, hoje) => `compras-${assunto}-${String(hoje || "").slice(0, 10)}.xlsx`;
