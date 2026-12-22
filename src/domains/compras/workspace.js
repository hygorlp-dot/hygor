import {active} from '../financeiro/ledger.js';
import {isFinancialDate} from '../financeiro/dates.js';
import { contar } from '../../design-system/copy.js';
import { statusPedido, statusPagamentoPedido, totalPedido, totalPagoPedido, saldoPagamentoPedido } from "./calculations";
import { cotacaoMultiItens, itensDaCotacao, itensPendentesDaCotacao } from "./quote-map";
import { atrasoDoItem } from "./delivery-schedule";
import { textoPesquisavelDocumento, tituloExibido } from "./document-title.js";

const normalize = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
const compact = value => value.replace(/[-\s]/g, "");
// Cada palavra precisa aparecer em algum campo. Códigos valem com ou sem hífen
// e espaço: "SC0002", "sc 0002" e "SC-0002" acham o mesmo documento.
export const matchesPurchaseSearch = (query, ...values) => {
  const normalizedQuery = normalize(query).trim();
  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = normalize(values.flat(Infinity).filter(value => value != null).join(" "));
  const compactHaystack = compact(haystack);
  if (terms.length > 1 && compactHaystack.includes(compact(normalizedQuery))) return true;
  return terms.every(term => haystack.includes(term) || (compact(term) && compactHaystack.includes(compact(term))));
};

// Código exibido de cotação sem número: posição na lista completa da empresa
// (criadoEm, data, id), sem depender de obra, filtro ou ordenação da tela.
// É só exibição: nunca é gravado.
export function codigosDeCotacao(cotacoes = []) {
  const ordered = [...(cotacoes || [])].sort((a, b) =>
    String(a?.criadoEm || "").localeCompare(String(b?.criadoEm || "")) ||
    String(a?.data || "").localeCompare(String(b?.data || "")) ||
    String(a?.id || "").localeCompare(String(b?.id || "")));
  return new Map(ordered.map((quote, index) => [quote.id, quote.numero || `CT-${String(index + 1).padStart(4, "0")}`]));
}
export const codigoExibido = (tipo, registro, data = {}) => registro?.numero ||
  (tipo === "quote" ? codigosDeCotacao(data.cotacoes).get(registro?.id) : "") || registro?.id || "";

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
  const quoteCodes = codigosDeCotacao(data.cotacoes);
  const rows = [];
  // O título mostra uma linha curta; `searchText` guarda código, título, todos
  // os itens, fornecedor e obra para a busca não perder o que o título resume.
  const add = (record, { document, ...details }) => {
    const obra = obras.get(record.obraId)?.name || "Obra não informada";
    const code = (record.numero || (details.type === "quote" ? quoteCodes.get(record.id) : "") || record.id);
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
      detail:`${(quote.propostas || []).length} ${(quote.propostas || []).length===1?"proposta":"propostas"}${(quote.convidados || []).length?` · aguardando preço de ${(quote.convidados || []).length}`:""} · comparar preço e condições`,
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
