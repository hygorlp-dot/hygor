// Posição de pagamento de documentos fiscais. Este módulo não conhece React,
// persistência ou conciliação: recebe uma nota e devolve somente sua posição.
import { active, toCents } from "./facts.js";

const totalPagoNotaCentavos = nota =>
  (nota?.pagamentos || []).filter(active).reduce((total, pagamento) =>
    total + toCents(pagamento?.valor), 0);

export const totalPagoNota = nota => totalPagoNotaCentavos(nota) / 100;

export const valorPagamentoNota = nota => {
  const liquido = nota?.valorLiquido;
  return Number(liquido == null || liquido === "" ? nota?.valorBruto ?? 0 : liquido);
};

export const saldoPagamentoNotaCentavos = nota =>
  Math.max(0, toCents(valorPagamentoNota(nota)) - totalPagoNotaCentavos(nota));

export const saldoPagamentoNota = nota => saldoPagamentoNotaCentavos(nota) / 100;

// Nota que o razão não reconhece (cancelada, rejeitada ou estornada): não é
// obrigação a pagar nem prova de que o pedido tem nota.
export const notaSemEfeito = nota =>
  ["cancelada", "rejeitada", "estornada"].includes(String(nota?.status || "").toLowerCase());

export const invoiceFiscalPending=nota=>
  Boolean(nota?.conferenciaFiscalPendente||!["aprovada","paga"].includes(nota?.status));

export const statusPagamentoNota = nota => {
  if (nota?.status === "cancelada") return "cancelada";
  const total = toCents(valorPagamentoNota(nota));
  const pago = totalPagoNotaCentavos(nota);
  if (total === 0 && pago === 0 && Number(nota?.valorBruto) > 0) {
    return invoiceFiscalPending(nota) ? "conferencia" : "sem_saldo";
  }
  if (pago >= total) return "paga";
  if (pago > 0) return "parcial";
  if (nota?.status === "aprovada") return "autorizada";
  return "conferencia";
};
