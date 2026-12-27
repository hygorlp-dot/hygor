// Decisão do responsável (27/12/2026): cotação com data depois de hoje é recusada.
// Uma regra só para a tela, o comando da cotação de compra e a gravação da
// pesquisa de preços. Estoque, ponto e aprovação de pedido não usam esta regra.
import { paymentBusinessDate } from "../financeiro/dates.js";

/**
 * Motivo da recusa da data da cotação, ou "" quando ela vale. "Hoje" é a data
 * de negócio do projeto (Bahia) no instante `agora`, e não o relógio UTC.
 */
export const erroDataCotacao = (data, agora) => String(data || "") > paymentBusinessDate(agora) ? "Cotação não aceita data depois de hoje." : "";
