// CMP-VOBI • RF03/RF04: participantes da cotação × ofertas aptas.
//
// Regra de ouro: participante visível ≠ oferta apta.
// - Visíveis: propostas + convidados + quem recusou tudo, uma vez cada, na ordem
//   gravada e com o id da participação (nunca o índice da coluna).
// - Apta: proposta com preço > 0, sem resposta do portal aguardando revisão e sem
//   marca de indisponível no item. Só ofertas aptas entram em menor preço,
//   sugestão, economia, rateio, ranking e geração de pedidos.
//
// Funções puras: recebem a cotação (gravada ou rascunho do formulário) e devolvem
// uma cópia nova. Não gravam nada; o comando QUOTATION_SAVED continua sendo a
// única validação de servidor.
import { contagensDoParticipante, estadoDoParticipante, estaIndisponivel } from "./quote-availability.js";
import { custoFinalDaProposta } from "./final-cost.js";
import { ORDER_TERM_FIELDS } from "./order-terms.js";
import { decisoesDaCotacao, itensDaCotacao, precoDaProposta } from "./quote-map.js";

export const MOTIVO_INDISPONIVEL_MAX = 200;

const texto = valor => String(valor ?? "");
const respostaPendente = (quote, participanteId) => (quote?.respostasFornecedor || [])
  .some(resposta => texto(resposta.proposalId) === texto(participanteId) && resposta.status === "pendente");

// Estado e contagens vêm de quote-availability.js (A2), fonte única da marca.
export const estadoEContagens = (quote, participante) => {
  const { ofertados, indisponiveis, semResposta } = contagensDoParticipante(quote, participante);
  return { estado: estadoDoParticipante(quote, participante), contagens: { ofertados, indisponiveis, semResposta } };
};

export const ROTULOS_ESTADO_PARTICIPANTE = Object.freeze({
  aguardando: "Aguardando preço",
  em_revisao: "Resposta em revisão",
  parcial: "Oferta parcial",
  completo: "Ofertou todos os itens",
  indisponivel_total: "Todos os itens indisponíveis",
});

// Tom só para o que pede atenção; "completo" cai no neutro. O rótulo sempre acompanha a cor.
export const TOM_ESTADO_PARTICIPANTE = Object.freeze({
  aguardando: "warning", em_revisao: "info", parcial: "warning", indisponivel_total: "danger",
});

// Lista estável dos participantes visíveis. Propostas vêm antes dos convidados
// (ordem gravada); o mesmo id ou o mesmo fornecedor só aparece uma vez.
export function participantesVisiveis(quote) {
  const vistos = new Set(), fornecedores = new Set(), lista = [];
  const decididos = new Set(Object.values(decisoesDaCotacao(quote) || {}).map(decisao => texto(decisao?.propostaId)));
  const entradas = [
    ...(quote?.propostas || []).map(participante => ({ participante, tipo: "proposta" })),
    ...(quote?.convidados || []).map(participante => ({ participante, tipo: "convidado" })),
  ];
  for (const { participante, tipo } of entradas) {
    const id = texto(participante?.id);
    if (!id || vistos.has(id)) continue;
    const fornecedorId = texto(participante.fornecedorId);
    if (fornecedorId && fornecedores.has(fornecedorId)) continue;
    vistos.add(id);
    if (fornecedorId) fornecedores.add(fornecedorId);
    const { estado, contagens } = estadoEContagens(quote, participante);
    lista.push({
      id, fornecedorId, participante, tipo, estado, contagens,
      emRevisao: respostaPendente(quote, id),
      temDecisao: decididos.has(id),
    });
  }
  return lista;
}

// Oferta apta para menor preço, sugestão, economia, rateio e pedido.
export function ofertaApta(quote, proposta, itemId) {
  if (!proposta?.id) return false;
  const proposta_ = (quote?.propostas || []).find(item => texto(item.id) === texto(proposta.id));
  if (!proposta_) return false; // Convidado ainda não tem proposta comparável.
  if (respostaPendente(quote, proposta.id)) return false;
  if (estaIndisponivel(quote, proposta.id, itemId)) return false;
  return precoDaProposta(quote, proposta_, itemId) > 0;
}

export const ofertasAptasDoItem = (quote, itemId) => (quote?.propostas || []).filter(proposta => ofertaApta(quote, proposta, itemId));

// Participações com o menor custo final. Só há destaque entre duas ou mais cestas
// completas, com todos os encargos informados e sem resposta em revisão; empate destaca todas.
export function menoresCustosFinais(quote) {
  const comparaveis = (quote?.propostas || []).filter(p => !respostaPendente(quote, p.id))
    .map(p => ({ id: texto(p.id), ...custoFinalDaProposta(quote, p) }))
    .filter(custo => custo.complete && custo.coberturaCompleta);
  if (comparaveis.length < 2) return new Set();
  const menor = Math.min(...comparaveis.map(custo => custo.total));
  return new Set(comparaveis.filter(custo => custo.total === menor).map(custo => custo.id));
}

const itensDecididos = quote => new Set(Object.keys(decisoesDaCotacao(quote) || {}).map(texto));
export const itemEditavel = (quote, itemId) => !itensDecididos(quote).has(texto(itemId));

// ---------- edição do rascunho ----------

const novoIdPadrao = () => (globalThis.crypto?.randomUUID?.() || `part-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
export const participanteVazio = (id = novoIdPadrao()) => ({
  id, fornecedorId: "", prazoDias: "", obs: "", documentos: [], precos: {},
  custoFinal: { frete: "", desconto: "", impostos: "", despesas: "" },
});

const acharParticipante = (quote, id) => (quote?.propostas || []).find(p => texto(p.id) === texto(id))
  || (quote?.convidados || []).find(p => texto(p.id) === texto(id)) || null;

// Garante que o participante editado esteja em `propostas` (o formulário edita
// propostas; o comando separa de novo quem continua só convidado).
const comParticipanteEmPropostas = (quote, id) => {
  if ((quote.propostas || []).some(p => texto(p.id) === texto(id))) return quote;
  const convidado = (quote.convidados || []).find(p => texto(p.id) === texto(id));
  if (!convidado) return quote;
  return {
    ...quote,
    propostas: [...(quote.propostas || []), { ...participanteVazio(convidado.id), ...convidado, precos: { ...(convidado.precos || {}) } }],
    convidados: (quote.convidados || []).filter(p => texto(p.id) !== texto(id)),
  };
};

const mapearParticipante = (quote, id, fn) => {
  const base = comParticipanteEmPropostas(quote, id);
  return { ...base, propostas: (base.propostas || []).map(p => (texto(p.id) === texto(id) ? fn(p) : p)) };
};

export function adicionarParticipante(quote, { id = novoIdPadrao(), fornecedorId = "" } = {}) {
  if (acharParticipante(quote, id)) return { ok: false, reason: "Já existe uma coluna com esta identificação." };
  if (fornecedorId && participantesVisiveis(quote).some(p => p.fornecedorId === texto(fornecedorId))) {
    return { ok: false, reason: "Este fornecedor já participa da cotação." };
  }
  const participante = { ...participanteVazio(texto(id)), fornecedorId: texto(fornecedorId) };
  return { ok: true, participante, quote: { ...quote, propostas: [...(quote?.propostas || []), participante] } };
}

const temHistoricoDoParticipante = (quote, participante) => {
  const id = texto(participante.id);
  if ((quote?.respostasFornecedor || []).some(r => texto(r.proposalId) === id)) return "Este fornecedor já enviou resposta pelo portal.";
  if ((quote?.enviosFornecedor || []).some(e => texto(e.proposalId) === id && e.status !== "anulado")) return "O envio da cotação a este fornecedor já foi registrado.";
  if ((participante.documentos || []).length) return "Há documentos anexados a esta proposta.";
  return "";
};

// Motivo que impede remover a coluna, ou "" quando a remoção é permitida.
export function bloqueioRemocao(quote, participanteId) {
  const participante = acharParticipante(quote, participanteId);
  if (!participante) return "Fornecedor não encontrado nesta cotação.";
  if (Object.values(decisoesDaCotacao(quote) || {}).some(d => texto(d?.propostaId) === texto(participanteId))) {
    return "Este fornecedor já tem item que virou pedido.";
  }
  return temHistoricoDoParticipante(quote, participante);
}

export function removerParticipante(quote, participanteId) {
  const motivo = bloqueioRemocao(quote, participanteId);
  if (motivo) return { ok: false, reason: motivo };
  const id = texto(participanteId);
  const indisponiveis = { ...(quote.indisponiveis || {}) };
  delete indisponiveis[id];
  return {
    ok: true,
    quote: {
      ...quote,
      propostas: (quote.propostas || []).filter(p => texto(p.id) !== id),
      convidados: (quote.convidados || []).filter(p => texto(p.id) !== id),
      ...(quote.indisponiveis ? { indisponiveis } : {}),
    },
  };
}

// Trocar o fornecedor de uma coluna só é permitido enquanto ela não tem preço,
// marca, documento, resposta ou decisão: nunca transferir preço entre fornecedores.
// `gravada` é a cotação ao abrir o formulário: apagar o preço no rascunho não libera a
// troca, porque o servidor compara com o que está salvo.
const bloqueioTroca = (quote, participanteId) => {
  const participante = acharParticipante(quote, participanteId);
  if (!participante?.fornecedorId) return "";
  const temPreco = itensDaCotacao(quote).some(item => precoDaProposta(quote, participante, item.id) > 0);
  const temMarca = Object.keys(quote?.indisponiveis?.[participante.id] || {}).length > 0;
  const preenchido = valor => valor != null && texto(valor).trim() !== "";
  const temCondicao = [participante.prazoDias, participante.obs, ...Object.values(participante.custoFinal || {}),
    ...Object.keys(ORDER_TERM_FIELDS).map(campo => participante[campo])].some(preenchido);
  return bloqueioRemocao(quote, participanteId)
    || (temPreco || temMarca || temCondicao ? "A coluna já tem preços, marcas ou condições deste fornecedor." : "");
};

export function trocarFornecedor(quote, participanteId, fornecedorId, gravada = null) {
  const participante = acharParticipante(quote, participanteId);
  if (!participante) return { ok: false, reason: "Fornecedor não encontrado nesta cotação." };
  const novo = texto(fornecedorId);
  if (novo === texto(participante.fornecedorId)) return { ok: true, quote };
  if (novo && participantesVisiveis(quote).some(p => p.fornecedorId === novo && p.id !== texto(participanteId))) {
    return { ok: false, reason: "Este fornecedor já participa da cotação." };
  }
  const salvo = acharParticipante(gravada, participanteId);
  const bloqueio = bloqueioTroca(quote, participanteId)
    || (novo !== texto(salvo?.fornecedorId) ? bloqueioTroca(gravada, participanteId) : "");
  if (bloqueio) return { ok: false, reason: `${bloqueio} Para cotar com outro fornecedor, use Adicionar fornecedor.` };
  return { ok: true, quote: mapearParticipante(quote, participanteId, p => ({ ...p, fornecedorId: novo })) };
}

export const alterarCampoParticipante = (quote, participanteId, campo, valor) => (
  mapearParticipante(quote, participanteId, p => ({ ...p, [campo]: valor }))
);

export function definirPreco(quote, participanteId, itemId, valor) {
  if (!itemEditavel(quote, itemId)) return quote;
  if (estaIndisponivel(quote, participanteId, itemId)) return quote; // Desfaça a marca antes de informar preço.
  return mapearParticipante(quote, participanteId, p => ({ ...p, precos: { ...(p.precos || {}), [itemId]: valor } }));
}

const normalizarMotivo = motivo => texto(motivo).trim().slice(0, MOTIVO_INDISPONIVEL_MAX);

const comMarcas = (quote, participanteId, marcas) => {
  const indisponiveis = { ...(quote.indisponiveis || {}) };
  if (Object.keys(marcas).length) indisponiveis[participanteId] = marcas;
  else delete indisponiveis[participanteId];
  return { ...quote, indisponiveis };
};

// Marca a célula como indisponível e remove o preço dela (a marca vence o preço;
// indisponível nunca é gravado como preço zero). Autoria é carimbada pelo servidor.
export function marcarIndisponivel(quote, participanteId, itemId, { motivo = "", loteId = "" } = {}) {
  if (!itemEditavel(quote, itemId) || !acharParticipante(quote, participanteId)) return quote;
  const id = texto(participanteId);
  const base = mapearParticipante(quote, id, p => {
    const precos = { ...(p.precos || {}) };
    delete precos[itemId];
    return { ...p, precos };
  });
  const atual = base.indisponiveis?.[id] || {};
  const entrada = { origem: "compras", ...(normalizarMotivo(motivo) ? { motivo: normalizarMotivo(motivo) } : {}), ...(loteId ? { loteId: texto(loteId) } : {}) };
  return comMarcas(base, id, { ...atual, [itemId]: atual[itemId] && !loteId ? atual[itemId] : entrada });
}

// Muda só o motivo de uma marca feita por Compras; a declarada pelo fornecedor não é reescrita.
export function definirMotivoIndisponivel(quote, participanteId, itemId, motivo) {
  const id = texto(participanteId), marca = quote?.indisponiveis?.[id]?.[itemId];
  if (!marca || marca.origem === "fornecedor" || !itemEditavel(quote, itemId)) return quote;
  const { motivo: _anterior, ...resto } = marca;
  const novo = normalizarMotivo(motivo);
  return comMarcas(quote, id, { ...quote.indisponiveis[id], [itemId]: novo ? { ...resto, motivo: novo } : resto });
}

export function desfazerIndisponivel(quote, participanteId, itemId) {
  const id = texto(participanteId);
  if (!itemEditavel(quote, itemId) || !quote?.indisponiveis?.[id]?.[itemId]) return quote;
  const marcas = { ...quote.indisponiveis[id] };
  delete marcas[itemId];
  return comMarcas(quote, id, marcas);
}

// Itens que uma marcação em lote alcançaria: editáveis, dentro do recorte
// visível (busca) e ainda sem marca. Marcas anteriores ficam intocadas, para o
// desfazer do lote não apagá-las.
export function itensParaMarcarEmLote(quote, participanteId, itemIdsVisiveis = null) {
  const visiveis = itemIdsVisiveis ? new Set([...itemIdsVisiveis].map(texto)) : null;
  return itensDaCotacao(quote)
    .filter(item => (!visiveis || visiveis.has(texto(item.id))) && itemEditavel(quote, item.id))
    .filter(item => !estaIndisponivel(quote, participanteId, item.id))
    .map(item => item.id);
}

export function marcarTodosIndisponiveis(quote, participanteId, { itemIds = null, motivo = "", loteId = novoIdPadrao() } = {}) {
  const alvo = itensParaMarcarEmLote(quote, participanteId, itemIds);
  let resultado = quote;
  for (const itemId of alvo) resultado = marcarIndisponivel(resultado, participanteId, itemId, { motivo, loteId });
  return { quote: resultado, marcados: alvo.length, loteId: alvo.length ? loteId : "" };
}

export const lotesDoParticipante = (quote, participanteId) => [...new Set(Object.values(quote?.indisponiveis?.[texto(participanteId)] || {})
  .map(marca => marca?.loteId).filter(Boolean))];

export function desfazerLote(quote, participanteId, loteId) {
  const id = texto(participanteId);
  const marcas = Object.fromEntries(Object.entries(quote?.indisponiveis?.[id] || {})
    .filter(([itemId, marca]) => marca?.loteId !== loteId || !itemEditavel(quote, itemId)));
  return comMarcas(quote, id, marcas);
}

// ---------- seleção (antes da confirmação no fluxo de decisão) ----------

// Seleção exclusiva por item: escolher a mesma proposta de novo libera o item.
export function alternarSelecao(quote, selecao = {}, itemId, participanteId) {
  if (!itemEditavel(quote, itemId)) return selecao;
  const atual = texto(selecao[itemId]);
  if (atual === texto(participanteId)) {
    const proxima = { ...selecao };
    delete proxima[itemId];
    return proxima;
  }
  const proposta = acharParticipante(quote, participanteId);
  if (!ofertaApta(quote, proposta, itemId)) return selecao;
  return { ...selecao, [itemId]: texto(participanteId) };
}

export function limparSelecaoDoItem(selecao = {}, itemId) {
  const proxima = { ...selecao };
  delete proxima[itemId];
  return proxima;
}

// Tira da seleção as células que passaram a indisponíveis.
export const selecaoSemIndisponiveis = (quote, selecao = {}) => Object.fromEntries(Object.entries(selecao || {})
  .filter(([itemId, participanteId]) => !estaIndisponivel(quote, participanteId, itemId)));

// "Selecionar itens disponíveis": prepara só as linhas elegíveis e não decididas.
// Linha já escolhida para outro fornecedor é conflito: fica como está e é informada.
export function selecionarItensDisponiveis(quote, selecao = {}, participanteId, itemIdsVisiveis = null) {
  const visiveis = itemIdsVisiveis ? new Set([...itemIdsVisiveis].map(texto)) : null;
  const proposta = acharParticipante(quote, participanteId);
  const proxima = { ...selecao };
  let preparados = 0, conflitos = 0, inelegiveis = 0;
  for (const item of itensDaCotacao(quote)) {
    if (visiveis && !visiveis.has(texto(item.id))) continue;
    if (!itemEditavel(quote, item.id)) continue;
    if (!ofertaApta(quote, proposta, item.id)) { inelegiveis += 1; continue; }
    const atual = texto(proxima[item.id]);
    if (atual && atual !== texto(participanteId)) { conflitos += 1; continue; }
    if (!atual) preparados += 1;
    proxima[item.id] = texto(participanteId);
  }
  return { selecao: proxima, preparados, conflitos, inelegiveis };
}
