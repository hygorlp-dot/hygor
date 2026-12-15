// Códigos internos de composição na carga dos dados.
//
// Regra: código interno já gravado (ARCD### ou MARCELL###) é a identidade da composição e
// nunca muda. Só recebe código novo quem não tem código interno (CP-001, texto livre) ou
// repete o de outra composição; o novo número nunca colide com insumo nem com composição.
//
// Antes, só o prefixo ARCD era reconhecido: toda composição MARCELL### era renumerada pela
// posição a cada carga, e excluir uma composição deslocava o código de todas as seguintes.
// Orçamentos gravados nesse período podem guardar o código "pela posição". Como os dados
// gravados não são inspecionáveis, a regra antiga continua sendo calculada aqui só para
// resolver essas referências: um código que não é de nenhuma composição gravada é lido
// como a regra antiga o leria e trocado pelo código estável da mesma composição.
//
// shortcut: a leitura pela regra antiga vale para sempre, então uma referência órfã (de
// composição excluída) ainda pode casar com a composição que hoje ocupa aquela posição, como
// já acontecia. Para encerrar isso é preciso saber, por empresa, que todos os orçamentos já
// foram regravados com códigos estáveis (um marcador gravado junto com eles) ou fazer a
// exclusão de composição limpar as referências nos orçamentos.
import { formatarCodigoArcd, maiusculoOrcamento } from "./format.js";

const norm = codigo => String(codigo || "").trim().toUpperCase();
const INTERNO = /^(?:ARCD|MARCELL)\d+$/;
const SO_ARCD = /^ARCD\d+$/;

// Atribui um código a cada composição, na ordem recebida, preservando os que `aceito` reconhece.
const atribuir = (lista, aceito, reservados) => {
  const usados = new Set();
  let sequencia = 1;
  return lista.map(item => {
    const atual = norm(item?.codigo);
    if (aceito.test(atual) && !usados.has(atual)) { usados.add(atual); return atual; }
    let novo;
    do { novo = formatarCodigoArcd(sequencia++); } while (reservados.has(novo) || usados.has(novo));
    reservados.add(novo); usados.add(novo);
    return novo;
  });
};
const reservar = (listas, aceito) => new Set(listas.flat().map(item => norm(item?.codigo)).filter(codigo => aceito.test(codigo)));

/**
 * @param {{materiais?: {codigo?: string}[], composicoesEmpresa?: {codigo?: string}[], composicoes?: {codigo?: string}[]}} dados
 * @returns {{codigosEmpresa: string[], codigosEstoque: string[], resolver: (codigo: string) => string}}
 *   `resolver` devolve o código estável de uma referência a composição própria.
 */
export function migrarCodigosInternos({ materiais = [], composicoesEmpresa = [], composicoes = [] } = {}) {
  const todas = [...composicoesEmpresa, ...composicoes];
  const codigos = atribuir(todas, INTERNO, reservar([materiais, todas], INTERNO));
  const codigosEmpresa = codigos.slice(0, composicoesEmpresa.length);
  // Só leitura de referências antigas: o que a regra anterior atribuiria a cada composição.
  const legado = atribuir(todas, SO_ARCD, reservar([materiais, todas], SO_ARCD)).slice(0, composicoesEmpresa.length);
  const porGravado = new Map(composicoesEmpresa.map((item, i) => [maiusculoOrcamento(item?.codigo).trim(), codigosEmpresa[i]]).filter(([gravado]) => gravado));
  const porLegado = new Map(legado.map((codigo, i) => [codigo, codigosEmpresa[i]]));
  return {
    codigosEmpresa,
    codigosEstoque: codigos.slice(composicoesEmpresa.length),
    resolver: codigo => { const chave = maiusculoOrcamento(codigo).trim(); return porGravado.get(chave) || porLegado.get(chave) || maiusculoOrcamento(codigo); },
  };
}
