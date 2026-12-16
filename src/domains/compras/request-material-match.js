// Casamento de um item de solicitação com o catálogo de insumos. Só aceita
// igualdade exata (id, depois código + fonte, depois descrição + unidade),
// nunca semelhança: um vínculo errado contaminaria preço, estoque e custo.
const chave = valor => String(valor ?? "").toLocaleUpperCase("pt-BR").trim().replace(/\s+/g, " ");

export const findRequestedMaterial = (item, lista = []) => {
  if (!item) return undefined;
  const porId = item.materialId && lista.find(m => m.id === item.materialId);
  if (porId) return porId;
  const codigo = chave(item.codigoRef);
  const fonte = chave(item.fonteRef || "PRÓPRIO");
  if (codigo) {
    const porCodigo = lista.find(m => chave(m.codigo) === codigo && chave(m.fonteRef || fonte) === fonte);
    if (porCodigo) return porCodigo;
  }
  const descricao = chave(item.descricaoRef);
  if (!descricao) return undefined;
  const unidade = chave(item.unidadeRef || "UN");
  return lista.find(m => chave(m.descricao) === descricao && chave(m.unidade || "UN") === unidade);
};
