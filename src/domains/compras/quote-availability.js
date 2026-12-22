// Indisponibilidade por fornecedor e item (CMP-VOBI, RF04). A marca fica em
// `cotacao.indisponiveis[participacaoId][itemId]`, fora das propostas, e vence
// qualquer preço gravado: a célula marcada sai do menor preço, da sugestão, da
// economia, do rateio de frete e da geração de pedidos. Zero sem marca continua
// sendo só "não ofertado" (cotações antigas), sem virar indisponível.
//
// Módulo sem dependências do mapa nem do custo final, para que os dois possam
// consultá-lo sem ciclo de importação.

const ITEM_LEGADO = "__item";

const itensDe = quote => {
  if (Array.isArray(quote?.itens) && quote.itens.length) return quote.itens;
  return quote?.materialId ? [{ id: ITEM_LEGADO }] : [];
};

const precoBruto = (quote, participante, itemId) => {
  const valor = Array.isArray(quote?.itens) && quote.itens.length
    ? Number(participante?.precos?.[itemId] || 0)
    : Number(participante?.precoUnit || 0);
  return Number.isFinite(valor) && valor > 0 ? valor : 0;
};

export const indisponiveisDaCotacao = quote => {
  const mapa = quote?.indisponiveis;
  return mapa && typeof mapa === "object" && !Array.isArray(mapa) ? mapa : {};
};

export const estaIndisponivel = (quote, participacaoId, itemId) => {
  if (participacaoId == null || itemId == null) return false;
  const doParticipante = indisponiveisDaCotacao(quote)[String(participacaoId)];
  if (!doParticipante || typeof doParticipante !== "object") return false;
  return Object.prototype.hasOwnProperty.call(doParticipante, String(itemId)) && Boolean(doParticipante[String(itemId)]);
};

// Contagem por linha da cotação: indisponível vence preço; sem preço e sem
// marca conta como "sem resposta".
export const contagensDoParticipante = (quote, participante) => {
  const contagem = { ofertados: 0, indisponiveis: 0, semResposta: 0, total: 0 };
  for (const item of itensDe(quote)) {
    contagem.total += 1;
    if (estaIndisponivel(quote, participante?.id, item.id)) contagem.indisponiveis += 1;
    else if (precoBruto(quote, participante, item.id) > 0) contagem.ofertados += 1;
    else contagem.semResposta += 1;
  }
  return contagem;
};

// 'aguardando' | 'em_revisao' | 'parcial' | 'completo' | 'indisponivel_total'
export const estadoDoParticipante = (quote, participante) => {
  const pendente = (quote?.respostasFornecedor || [])
    .some(resposta => resposta?.status === "pendente" && String(resposta.proposalId) === String(participante?.id));
  if (pendente) return "em_revisao";
  const { ofertados, indisponiveis, total } = contagensDoParticipante(quote, participante);
  if (total > 0 && indisponiveis === total) return "indisponivel_total";
  // Sem nenhuma oferta e com linha em aberto, ainda se espera o preço: a marca de
  // alguns itens não é recusa dos demais nem oferta parcial.
  if (!ofertados) return "aguardando";
  if (total > 0 && ofertados === total) return "completo";
  return "parcial";
};
