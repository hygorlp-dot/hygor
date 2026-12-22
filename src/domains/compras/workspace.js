import {active} from '../financeiro/ledger.js';
import {isFinancialDate} from '../financeiro/dates.js';
import { contar } from '../../design-system/copy.js';
import { statusPedido, statusPagamentoPedido, totalPedido, totalPagoPedido, saldoPagamentoPedido } from "./calculations";
import { cotacaoMultiItens, itensDaCotacao, itensPendentesDaCotacao, propostasComOferta } from "./quote-map";
import { estadoDoParticipante } from "./quote-availability.js";
import { atrasoDoItem } from "./delivery-schedule";
import { textoPesquisavelDocumento, tituloExibido } from "./document-title.js";

const normalize = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
const semHifen = value => value.replace(/-/g, "");
// Cada palavra precisa aparecer em algum campo. Códigos valem com ou sem hífen
// e espaço: "SC0002", "sc 0002" e "SC-0002" acham o mesmo documento. Os espaços do
// texto ficam: sem eles, "aço" acharia "areia comum".
export const matchesPurchaseSearch = (query, ...values) => {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = normalize(values.flat(Infinity).filter(value => value != null).join(" "));
  const haystackSemHifen = semHifen(haystack);
  return terms.every(term => haystack.includes(term) || (semHifen(term) && haystackSemHifen.includes(semHifen(term))));
};

// Quem marcou ou teve marcados todos os itens como indisponíveis respondeu, mas não é proposta.
const recusas = quote => (quote.propostas || []).filter(item => estadoDoParticipante(quote, item) === "indisponivel_total").length;

// Código exibido de cotação sem número: sai do id do próprio registro, então é o
// mesmo na lista da empresa, dentro da obra, com filtro ou em outro perfil. Uma
// posição na lista mudaria conforme o recorte recebido. Só exibição: nunca é gravado.
export const codigoDeCotacao = quote => quote?.numero ||
  `CT-${String(quote?.id ?? "").replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase() || "SEM-CÓDIGO"}`;

// Itens com descrição e código do catálogo para título e busca, sem alterar o registro.
export const itensComCatalogo = (itens, materials) => (itens || []).map(item => {
  const material = materials.get(item.materialId);
  return { ...item, descricaoRef: item.descricaoRef || material?.descricao || "", codigoRef: item.codigoRef || material?.codigo || "" };
});

export const purchaseDeadline = (date, today) => {
  if (!isFinancialDate(date)) return { label:"Sem prazo", tone:"neutral", rank:3 };
  const days = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
  if (!Number.isFinite(days)) return { label:"Sem prazo", tone:"neutral", rank:3 };
  return days < 0 ? { label:`${contar(Math.abs(days), "dia", "dias")} de atraso`, tone:"danger", rank:0 }
    : days === 0 ? { label:"Vence hoje", tone:"warning", rank:1 }
      : days <= 3 ? { label:`Em ${contar(days, "dia", "dias")}`, tone:"warning", rank:1 }
        : { label:"No prazo", tone:"success", rank:2 };
};

// Projection only: no transitions, totals or approval decisions are persisted here.
export function buildPurchaseWorkspace(data, obraIds, today) {
  const live = record => record.ativo !== false && !record.deletedAt;
  const visible = record => live(record) && obraIds.includes(record.obraId);
  const obras = new Map((data.obras || []).map(item => [item.id, item]));
  const materials = new Map((data.materiais || []).map(item => [item.id, item]));
  const suppliers = new Map((data.fornecedores || []).map(item => [item.id, item]));
  const approvals = new Map((data.instanciasAprovacao || []).map(item => [item.id, item]));
  const requests = new Map((data.solicitacoesCompra || []).map(item => [item.id, item]));
  const activeQuotes = (data.cotacoes || []).filter(item => live(item) && item.status === "aberta" &&
    (cotacaoMultiItens(item) ? itensPendentesDaCotacao(item).length > 0 : !item.pedidoId));
  const quotedRequests = new Set(activeQuotes.map(item => item.solicitacaoId).filter(Boolean));
  const rows = [];
  // O título mostra uma linha curta; `searchText` guarda código, título, todos
  // os itens, fornecedor e obra para a busca não perder o que o título resume.
  const add = (record, { document, ...details }) => {
    const obra = obras.get(record.obraId)?.name || "Obra não informada";
    const code = (details.type === "quote" ? codigoDeCotacao(record) : record.numero || record.id);
    rows.push({
      id:record.id, record, obraId:record.obraId || "", obra, code, ...details,
      title:tituloExibido({ ...document, numero:code }),
      searchText:textoPesquisavelDocumento({ ...document, obra }, code),
      deadline:purchaseDeadline(details.date, today),
    });
  };
  for (const request of (data.solicitacoesCompra || []).filter(visible)) {
    if (["cancelada", "pedido_gerado"].includes(request.status)) continue;
    const approval = approvals.get(request.aprovacaoInstanciaId);
    const blocked = approval && approval.status !== "aprovada";
    if (!blocked && quotedRequests.has(request.id)) continue;
    const eligible = (approval?.resultadosEtapas || []).filter(item => item.status === "em_andamento")
      .flatMap(item => item.aprovadoresElegiveis || []);
    add(request, { type:"request", stage:blocked ? "aprovacoes" : "solicitacoes",
      document:{ ...request, itens:itensComCatalogo(request.itens, materials) },
      detail:blocked ? ({em_andamento:"Aguardando aprovação", bloqueada:"Configuração da aprovação pendente", reprovada:"Solicitação reprovada"}[approval.status] || "Revisar aprovação")
        : request.status === "enviada" ? "Aguardando análise de Compras" : "Em análise · preparar cotação",
      responsible:blocked ? [...new Set(eligible.map(item => item.nome || item.email).filter(Boolean))].join(", ") || "Aprovador não informado"
        : request.solicitanteNome || "Solicitante não informado",
      date:request.necessidade, action:blocked ? "Ver aprovação" : "Analisar solicitação", total:null,
    });
  }
  for (const quote of activeQuotes.filter(visible)) {
    const request = requests.get(quote.solicitacaoId);
    add(quote, { type:"quote", stage:"cotacoes",
      document:{ titulo:request?.titulo, itens:itensComCatalogo(itensDaCotacao(quote), materials),
        fornecedor:[...(quote.propostas || []), ...(quote.convidados || [])].map(item => suppliers.get(item.fornecedorId)?.nome).filter(Boolean).join(" ") },
      detail:`${contar(propostasComOferta(quote).length,"proposta","propostas")}${recusas(quote)?` · ${contar(recusas(quote),"recusa","recusas")}`:""}${(quote.convidados || []).length?` · aguardando preço de ${(quote.convidados || []).length}`:""} · comparar preço e condições`,
      responsible:[...(quote.propostas || []), ...(quote.convidados || [])].map(item => suppliers.get(item.fornecedorId)?.nome).filter(Boolean).join(", ") || "Fornecedor não informado",
      date:requests.get(quote.solicitacaoId)?.necessidade, action:"Comparar propostas", total:null,
    });
  }
  const orders = (data.pedidos || []).filter(visible).filter(item => statusPedido(item) !== "cancelado");
  for (const order of orders) {
    const status = statusPedido(order);
    if (status === "recebido") continue;
    const dates = (order.itens || []).filter(item => Number(item.qtd) > Number(item.qtdRecebida || 0))
      .map(item => { const delivery = atrasoDoItem(item, order, today); return delivery.proximaData; }).filter(Boolean).sort();
    add(order, { type:"order", stage:status === "rascunho" ? "pedidos" : "recebimentos",
      document:{ ...order, itens:itensComCatalogo(order.itens, materials), fornecedor:suppliers.get(order.fornecedorId)?.nome || "" },
      detail:`${status === "rascunho" ? "Rascunho · conferir antes de enviar" : status === "parcial" ? "Entrega parcial · conferir o saldo" : "Aguardando entrega"} · ${statusPagamentoPedido(order) === "pago" ? "Pago" : statusPagamentoPedido(order) === "parcial" ? "Pagamento parcial" : "Pagamento em aberto"}`,
      responsible:suppliers.get(order.fornecedorId)?.nome || "Fornecedor não informado",
      supplierId:order.fornecedorId || "",
      paid:totalPagoPedido(order),balance:saldoPagamentoPedido(order),
      advances:(order.pagamentos||[]).filter(item=>active(item)&&item.tipo==="adiantamento").length,
      date:dates[0] || order.previsao, action:status === "rascunho" ? "Revisar pedido" : "Receber materiais", total:totalPedido(order),
    });
  }
  rows.sort((a, b) => a.deadline.rank - b.deadline.rank || String(a.date || "9999").localeCompare(String(b.date || "9999")) || String(a.code).localeCompare(String(b.code)));
  return { rows, counts:Object.fromEntries(["solicitacoes", "cotacoes", "aprovacoes", "pedidos", "recebimentos"].map(stage => [stage, rows.filter(row => row.stage === stage).length])),
    overdue:rows.filter(row => row.deadline.tone === "danger").length,
    attention:rows.filter(row => row.deadline.tone === "warning").length,
  };
}
