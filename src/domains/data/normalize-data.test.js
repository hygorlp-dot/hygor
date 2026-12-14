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

describe("códigos internos de composição na normalização", () => {
  const dados = () => ({
    ...DEFAULT(),
    materiais: [{ id: "m1", codigo: "MARCELL001", descricao: "Cimento", unidade: "sc" }],
    composicoesEmpresa: [
      { id: "c1", codigo: "MARCELL007", descricao: "Alvenaria", unidade: "m2", itens: [] },
      { id: "c2", codigo: "CP-001", descricao: "Reboco", unidade: "m2", itens: [] },
      { id: "c3", codigo: "ARCD003", descricao: "Contrapiso", unidade: "m2", itens: [] },
    ],
  });
  const codigos = data => data.composicoesEmpresa.map(comp => comp.codigo);

  it("preserva os códigos já gravados nos dois prefixos e só numera quem não tem código interno", () => {
    expect(codigos(normalizeData(dados()))).toEqual(["MARCELL007", "MARCELL002", "ARCD003"]);
  });

  it("não muda nada ao normalizar de novo, nem quando uma composição é excluída", () => {
    const primeira = normalizeData(dados());
    expect(codigos(normalizeData(primeira))).toEqual(codigos(primeira));
    const semAPrimeira = normalizeData({ ...primeira, composicoesEmpresa: primeira.composicoesEmpresa.slice(1) });
    expect(codigos(semAPrimeira)).toEqual(["MARCELL002", "ARCD003"]);
  });
});
