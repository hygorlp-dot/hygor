// Ficha de contagem física dos equipamentos locados, por obra. Domínio puro:
// não depende de React, DOM ou API e não grava nada.
//
// "Está na obra hoje" é a mesma regra da aba Locações (rentalSituation =
// em andamento) e o saldo desconta as devoluções parciais já registradas
// (rentalReturnBalance). Valores, proprietário e margem ficam de fora: a
// folha vai para o pessoal de campo.
import { NO_WORK, obraLabel, RENTAL_SITUATION, rentalSituation } from "./rental-operations.js";
import { rentalReturnBalance } from "./rental-checkpoints.js";

const text = value => String(value ?? "").trim();
const compare = (a, b) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });

// Uma página por obra; dentro dela, uma linha por equipamento (locações do
// mesmo equipamento na mesma obra são somadas: no campo se conta o físico).
export const buildRentalCountSheet = (data = {}, { hoje, obraId = "" } = {}) => {
  const equipamentos = new Map((data.equipamentos || []).map(item => [text(item.id), item]));
  const obras = new Map((data.obras || []).map(item => [text(item.id), item]));
  const units = new Map((data.equipmentUnits || []).map(item => [text(item.id), item]));
  const porObra = new Map();

  for (const rental of data.locacoesEquip || []) {
    if (rentalSituation(rental, hoje) !== RENTAL_SITUATION.ACTIVE) continue;
    const workId = text(rental.obraId) || NO_WORK;
    if (obraId && workId !== obraId) continue;
    const saldo = rentalReturnBalance(rental, rental.rentalCheckpoints || []);
    if (saldo.remainingQuantity <= 0) continue;

    const equipment = equipamentos.get(text(rental.equipamentoId));
    const devolvidas = new Set(saldo.returnedUnitIds);
    const tags = (rental.equipmentUnitIds || []).map(text).filter(id => !devolvidas.has(id))
      .map(id => text(units.get(id)?.assetTag)).filter(Boolean);
    if (!porObra.has(workId)) porObra.set(workId, new Map());
    const linhas = porObra.get(workId);
    const chave = text(rental.equipamentoId) || `locacao:${text(rental.id)}`;
    const atual = linhas.get(chave) || {
      equipamentoId: text(rental.equipamentoId),
      equipamento: text(equipment?.nome) || "Equipamento sem cadastro",
      categoria: text(equipment?.categoria),
      unidade: text(equipment?.unidadeControle) || "un",
      patrimonios: new Set(),
      codigo: text(equipment?.patrimonio),
      quantidade: 0,
      desde: text(rental.inicio),
      locacoes: 0,
    };
    atual.quantidade += saldo.remainingQuantity;
    atual.locacoes += 1;
    tags.forEach(tag => atual.patrimonios.add(tag));
    if (text(rental.inicio) && (!atual.desde || text(rental.inicio) < atual.desde)) atual.desde = text(rental.inicio);
    linhas.set(chave, atual);
  }

  return [...porObra.entries()].map(([workId, linhas]) => {
    const obra = obras.get(workId);
    const itens = [...linhas.values()].map(item => {
      const patrimonios = [...item.patrimonios].sort(compare);
      return {
        ...item, patrimonios,
        identificacao: patrimonios.length ? patrimonios.join(", ") : item.codigo || "Sem patrimônio",
      };
    }).sort((a, b) => compare(a.categoria || "~", b.categoria || "~") || compare(a.equipamento, b.equipamento));
    return {
      obraId: workId,
      obra: obra || null,
      rotulo: workId === NO_WORK ? "Sem obra informada" : obra ? obraLabel(obra) : "Obra não encontrada",
      endereco: text(obra?.address || obra?.endereco),
      responsavel: text(obra?.engineer),
      itens,
      totalUnidades: itens.reduce((sum, item) => sum + item.quantidade, 0),
    };
  }).sort((a, b) => (a.obraId === NO_WORK) - (b.obraId === NO_WORK) || compare(a.rotulo, b.rotulo));
};
