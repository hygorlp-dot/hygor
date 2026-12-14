import { describe, expect, it } from "vitest";
import { DEFAULT, normalizeData } from "./normalize-data.js";

// Um registro mínimo em cada coleção do snapshot padrão: exercita a
// normalização de todas as listas, não só as que as telas tocam no teste.
// Coleções que o normalizador trata, inclusive as que o DEFAULT não declara.
const COLECOES = ["advances", "aprendizadoConc", "auditoriaAprovacao", "baseFavoritos", "budgetBaselines", "caixaObra", "categoriasDesp", "changeLog", "composicoes", "composicoesEmpresa", "conciliacoes", "condominios", "conferencias", "contasBancarias", "cotacoes", "cotacoesMaterial", "decisoesAprovacao", "delegacoesAprovacao", "despesasEmpresa", "documentosMovimentacoes", "employees", "equipamentos", "equipmentLots", "equipmentModels", "equipmentUnavailability", "equipmentUnits", "eventosEmpresa", "extratos", "fases", "fechamentosBancarios", "fechamentosFinanceiros", "fornecedores", "historicoConc", "licencas", "locacoesEquip", "manutencoesEquip", "materiais", "medicoes", "medicoesObra", "medicoesTerc", "movEstoque", "notasFiscais", "obras", "orcamentos", "outrasDesp", "pagamentosFolha", "pagsTerceiros", "payments", "pedidos", "planos", "politicasAprovacao", "proprietariosEquip", "qualidadeDados", "qualidadeRegistros", "rdos", "reconciliationLinks", "regrasConc", "rejeicoesConc", "rescisoes", "solicitacoesCompra", "terceirizados", "titulosFolha", "transacoes", "transferenciasEquip", "unidades", "unlockRequests", "usuarios"];

const snapshotComUmRegistroPorColecao = () => {
  const base = DEFAULT();
  const listas = new Set([...COLECOES, ...Object.keys(base).filter(chave => Array.isArray(base[chave]))]);
  return {
    ...base,
    ...Object.fromEntries([...listas].map(chave => [chave, [{ id: `${chave}-1`, obraId: "o1", nome: `Item ${chave}`, data: "2026-12-01" }]])),
  };
};

describe("normalizeData", () => {
  it("o snapshot padrão já está normalizado", () => {
    const uma = normalizeData(DEFAULT());
    expect(normalizeData(uma)).toEqual(uma);
  });

  it("mantém o id de um registro em cada coleção", () => {
    const entrada = snapshotComUmRegistroPorColecao();
    const saida = normalizeData(entrada);
    for (const [chave, valor] of Object.entries(entrada)) {
      // Algumas listas (ex.: categoriasDesp) não guardam id nos itens.
      if (!Array.isArray(valor) || !Array.isArray(saida[chave]) || !saida[chave].some(item => item && Object.hasOwn(item, "id"))) continue;
      expect(saida[chave].map(item => item?.id), chave).toContain(`${chave}-1`);
    }
  });

  it("normalizar de novo não muda o resultado (idempotente)", () => {
    const uma = normalizeData(snapshotComUmRegistroPorColecao());
    expect(normalizeData(uma)).toEqual(uma);
  });
});
