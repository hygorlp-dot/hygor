// Divisão de um item de pedido entre etapas do orçamento.
//
// O item continua sendo uma linha só (mesma quantidade, preço e recebimento).
// `orcNivel1Id`/`orcItemId` seguem como a etapa principal. `rateioEtapas`
// lista apenas as etapas extras, com a quantidade de cada uma na unidade do
// item. A etapa principal fica com o restante e absorve o arredondamento dos
// centavos: a soma das partes é sempre igual ao total do item.
//
// Item sem `rateioEtapas` (todos os pedidos anteriores) fica 100% na etapa
// principal, como sempre foi. Esta é a única regra de divisão: telas de
// comprometido, custos por etapa e previsão chamam estas funções.

const texto = valor => String(valor ?? "").trim();
const numero = valor => (Number.isFinite(Number(valor)) ? Number(valor) : 0);
// Item de pedido/cotação usa `qtd`; item de solicitação usa `quantidade`.
const totalDo = item => numero(item?.qtd ?? item?.quantidade);

// Forma gravada: só entradas com etapa e quantidade positiva.
export const normalizarRateioEtapas = lista => (Array.isArray(lista) ? lista : [])
  .map(parte => ({ orcNivel1Id: texto(parte?.orcNivel1Id), qtd: numero(parte?.qtd) }))
  .filter(parte => parte.orcNivel1Id && parte.qtd > 0);

export const itemDividido = item => normalizarRateioEtapas(item?.rateioEtapas).length > 0;

// Quantidade que fica na etapa principal (nunca negativa).
export const quantidadePrincipal = item => {
  const extras = normalizarRateioEtapas(item?.rateioEtapas).reduce((soma, parte) => soma + parte.qtd, 0);
  return Math.max(0, totalDo(item) - extras);
};

// Mensagem de erro ou "" quando a divisão é válida. `etapasValidas`, quando
// informado, é o conjunto de ids de etapa existentes no orçamento da obra; sem
// repetição, ele também limita o tamanho da lista.
export const validarRateioEtapas = (item, etapasValidas = null) => {
  const bruto = Array.isArray(item?.rateioEtapas) ? item.rateioEtapas : [];
  if (!bruto.length) return "";
  const principal = texto(item?.orcNivel1Id);
  if (!principal) return "Escolha a etapa principal antes de dividir o item entre etapas.";
  const vistas = new Set([principal]);
  let soma = 0;
  for (const parte of bruto) {
    const etapa = texto(parte?.orcNivel1Id), qtd = Number(parte?.qtd);
    if (!etapa) return "Escolha a etapa de cada parte da divisão.";
    if (!Number.isFinite(qtd) || qtd <= 0) return "Informe uma quantidade maior que zero para cada etapa da divisão.";
    if (vistas.has(etapa)) return "Cada etapa aparece uma vez na divisão, incluindo a etapa principal.";
    if (etapasValidas && !etapasValidas.has(etapa)) return "Uma etapa da divisão não existe no orçamento da obra.";
    vistas.add(etapa);
    soma += qtd;
  }
  if (soma > totalDo(item) + 1e-6) return "A soma das etapas da divisão passa da quantidade comprada.";
  return "";
};

// Divide um valor em centavos entre as etapas do item, na proporção das
// quantidades. A primeira parte é sempre a etapa principal, que recebe o
// restante: a soma das partes é exatamente `totalCents`.
export const dividirCentavosPorEtapa = (item, totalCents) => {
  const total = Math.round(numero(totalCents));
  const principal = { orcNivel1Id: texto(item?.orcNivel1Id), orcItemId: texto(item?.orcItemId), principal: true };
  const extras = normalizarRateioEtapas(item?.rateioEtapas);
  const qtdTotal = totalDo(item);
  if (!extras.length || qtdTotal <= 0) return [{ ...principal, qtd: qtdTotal, cents: total }];
  // Arredondamento acumulado: cada parte é a diferença entre dois pontos
  // arredondados, então nenhuma fica negativa e as extras nunca passam do total.
  let usadaQtd = 0, usadosCents = 0;
  const partes = extras.map(parte => {
    // Defensivo: dados antigos ou editados fora do comando não passam do total.
    const qtd = Math.min(parte.qtd, Math.max(0, qtdTotal - usadaQtd));
    usadaQtd += qtd;
    const ate = Math.round(total * usadaQtd / qtdTotal);
    const cents = ate - usadosCents;
    usadosCents = ate;
    return { orcNivel1Id: parte.orcNivel1Id, orcItemId: "", principal: false, qtd, cents };
  }).filter(parte => parte.qtd > 0);
  return [{ ...principal, qtd: Math.max(0, qtdTotal - usadaQtd), cents: total - usadosCents }, ...partes];
};

// Mesma divisão em reais, para quem soma valores em reais. Item sem divisão
// devolve o valor exatamente como veio (sem arredondar para centavos), para
// que os pedidos antigos não mudem em nada.
export const dividirValorPorEtapa = (item, valor) => {
  if (!itemDividido(item) || totalDo(item) <= 0) {
    return [{ orcNivel1Id: texto(item?.orcNivel1Id), orcItemId: texto(item?.orcItemId), principal: true, qtd: totalDo(item), valor: numero(valor) }];
  }
  return dividirCentavosPorEtapa(item, Math.round(numero(valor) * 100))
    .map(({ cents, ...parte }) => ({ ...parte, valor: cents / 100 }));
};

// Etapas aceitas na divisão: as de qualquer orçamento não excluído da obra
// (aprovado ou rascunho, o mesmo que as telas de Compras oferecem).
export const etapasDaObraParaRateio = (data, obraId) => new Set((data?.orcamentos || [])
  .filter(orcamento => String(orcamento.obraId) === String(obraId) && !orcamento.deletedAt)
  .flatMap(orcamento => (orcamento.etapas || []).map(etapa => String(etapa.id))));

// A divisão nasce na solicitação e segue para o pedido, como as etapas. As
// quantidades das etapas extras são mantidas; se o pedido comprar menos do
// que elas somam, são reduzidas na mesma proporção para caber no pedido.
export const rateioHerdado = (origem, qtdDestino) => {
  const extras = normalizarRateioEtapas(origem?.rateioEtapas);
  const soma = extras.reduce((total, parte) => total + parte.qtd, 0), destino = numero(qtdDestino);
  if (!extras.length || destino <= 0) return [];
  const fator = soma > destino ? destino / soma : 1;
  return extras.map(parte => ({ orcNivel1Id: parte.orcNivel1Id, qtd: fator < 1 ? Math.floor(parte.qtd * fator * 10000) / 10000 : parte.qtd }));
};
