// Título de solicitação (SC) e pedido de compra (PC) — CMP-VOBI RF01/RF05.
// O título é opcional e só identifica o documento para quem lê a lista: não
// entra na aprovação, no histórico de condições nem em cálculo algum. O texto
// derivado de `tituloExibido` serve só para exibição e nunca é gravado.
import { contar } from "../../design-system/copy.js";

export const TITULO_DOCUMENTO_MAX = 120;
export const ERRO_TITULO_DOCUMENTO = `Título: informe um texto com até ${TITULO_DOCUMENTO_MAX} caracteres.`;

// undefined = comando antigo, sem o campo: quem chama mantém o título atual.
// Texto vazio (inclusive só espaços) é uma escolha explícita e é respeitado.
export const normalizarTituloDocumento = valor => {
  if (valor === undefined) return undefined;
  if (typeof valor !== "string") throw new Error(ERRO_TITULO_DOCUMENTO);
  const titulo = valor.trim();
  if (titulo.length > TITULO_DOCUMENTO_MAX) throw new Error(ERRO_TITULO_DOCUMENTO);
  return titulo;
};

// Versão sem exceção para os comandos: { titulo } ou { error }.
export const validarTituloDocumento = valor => {
  try {
    return { titulo: normalizarTituloDocumento(valor) };
  } catch (erro) {
    return { error: erro.message };
  }
};

const descricaoDoItem = item => String(item?.descricaoRef || item?.descricao || item?.material || "").trim();
const codigoDoDocumento = doc => String(doc?.numero || doc?.codigo || "").trim();

export const tituloExibido = doc => {
  const gravado = typeof doc?.titulo === "string" ? doc.titulo.trim() : "";
  if (gravado) return gravado;
  const itens = Array.isArray(doc?.itens) ? doc.itens : [];
  const primeira = itens.map(descricaoDoItem).find(Boolean);
  if (primeira) {
    const demais = itens.length - 1;
    return demais > 0 ? `${primeira} e mais ${contar(demais, "item", "itens")}` : primeira;
  }
  const codigo = codigoDoDocumento(doc);
  const quantidade = contar(itens.length, "item", "itens");
  return codigo ? `${codigo} · ${quantidade}` : quantidade;
};

const semAcento = valor => String(valor ?? "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
// Códigos (SC-0002, MAT-31) também entram sem hífen e sem espaço, para que
// "SC0002" e "sc 0002" encontrem o mesmo documento.
const compacto = valor => semAcento(valor).replace(/[-\s]/g, "");

const textoDeNome = valor => (valor && typeof valor === "object"
  ? valor.nome || valor.name || valor.razaoSocial || ""
  : valor || "");

export const textoPesquisavelDocumento = (doc, codigoExibido) => {
  const codigos = [codigoExibido, codigoDoDocumento(doc)].filter(Boolean);
  const partes = [...codigos.map(semAcento), ...codigos.map(compacto)];
  if (typeof doc?.titulo === "string") partes.push(semAcento(doc.titulo));
  for (const item of Array.isArray(doc?.itens) ? doc.itens : []) {
    const codigo = item?.codigoRef || item?.codigo || "";
    if (codigo) partes.push(semAcento(codigo), compacto(codigo));
    const descricao = descricaoDoItem(item);
    if (descricao) partes.push(semAcento(descricao));
  }
  for (const nome of [
    textoDeNome(doc?.fornecedor), doc?.fornecedorNome,
    textoDeNome(doc?.obra), doc?.obraNome,
  ]) if (nome) partes.push(semAcento(nome));
  return [...new Set(partes.filter(Boolean))].join(" ");
};
