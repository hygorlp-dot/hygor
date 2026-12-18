import { describe, expect, it } from "vitest";
import { portalFixture } from "./client-portal.fixture.js";
import { buildClientPortalPublicationRows } from "./client-portal-publication.js";
import { buildClientContractPosition } from "./client-portal-contract.js";
import { buildFinancialLedger, selectAccountsReceivable, selectCashFlow } from "../src/domains/financeiro/ledger.js";
import { fimContratoVigente } from "../src/domains/obras/contract-amendments.js";
import { getPlanningBudget } from "../src/domains/orcamentos/calculations.js";
import { aplicarRollup, fundirEvolucao, montarTarefas } from "../src/domains/planejamento/legacy-engine.js";

// O cliente precisa ver os mesmos números que a equipe vê no ERP. Cada caso
// calcula o valor pelas funções do ERP (as do painel da obra) e compara.
const obraId = "obra-local", asOf = "2026-11-14", publishedAt = "2026-11-14T15:00:00Z";
const rows = data => buildClientPortalPublicationRows({ data, projectId: obraId, publishedAt });
const pick = (list, domain) => list.find(row => row.domain === domain)?.payload;
const erp = data => {
  const ledger = buildFinancialLedger(data);
  const contrato = selectCashFlow(ledger, { obraId, endDate: asOf }).events
    .filter(event => event.effect === "cash_in" && ["medicao", "recebimento_avulso"].includes(event.sourceType))
    .reduce((sum, event) => sum + event.amountCents, 0);
  return { recebido: contrato / 100, aReceber: selectAccountsReceivable(ledger, { obraId, asOfDate: asOf }).balanceCents / 100 };
};
const comMedicoes = (medicoes, extra = {}) => ({ ...portalFixture(), medicoes, ...extra });
const medicao = props => ({ obraId, competencia: "2026-11", dataEmissao: "2026-11-05", dataVencimento: "2026-11-20", valorPrevisto: 10000, ...props });

describe("portal do cliente × ERP: pago e em aberto", () => {
  const casos = {
    "recebimento legado sem data": [medicao({ id: "m", valorRecebido: 5000, recebimentos: [{ id: "leg", origem: "legado", valor: 5000, data: "" }, { id: "r", valor: 3000, data: "2026-11-10" }] })],
    "recebimento parcial": [medicao({ id: "m", recebimentos: [{ id: "r", valor: 6000, data: "2026-11-10" }] })],
    "medição cancelada": [medicao({ id: "m", status: "cancelada" }), medicao({ id: "n", recebimentos: [] })],
  };
  for (const [nome, medicoes] of Object.entries(casos)) {
    it(nome, () => {
      const data = comMedicoes(medicoes);
      const resumo = pick(rows(data), "financial_summary");
      expect({ recebido: resumo.paid, aReceber: resumo.openAmount }).toEqual(erp(data));
    });
  }

  it("recebimento avulso ligado à medição baixa o saldo como no ERP", () => {
    const data = comMedicoes([medicao({ id: "m", recebimentos: [] })], {
      payments: [{ id: "av", obraId, medicaoId: "m", date: "2026-11-11", amount: 4000, description: "PIX do cliente" }],
    });
    const resumo = pick(rows(data), "financial_summary");
    expect({ recebido: resumo.paid, aReceber: resumo.openAmount }).toEqual(erp(data));
    expect(resumo).toMatchObject({ paid: 4000, openAmount: 6000 });
    const parcela = buildClientContractPosition({ data, projectId: obraId, asOf }).payload.openInstallments[0];
    expect(parcela).toMatchObject({ id: "m", paid: 4000, balance: 6000 });
  });

  it("situação da parcela segue a posição do contas a receber do ERP", () => {
    const data = comMedicoes([
      medicao({ id: "quitada", recebimentos: [{ id: "a", valor: 10000, data: "2026-11-10" }] }),
      medicao({ id: "parcial", recebimentos: [{ id: "b", valor: 2500, data: "2026-11-10" }] }),
      medicao({ id: "aberta", recebimentos: [] }),
    ]);
    const situacao = Object.fromEntries(rows(data).filter(row => row.domain === "measurement").map(row => [row.payload.id, row.payload.clientStatus]));
    expect(situacao).toEqual({ quitada: "Recebida", parcial: "Recebida parcialmente", aberta: "Em aberto" });
  });

  it("entrada antecipada paga antes da emissão conta no pago, como no ERP", () => {
    const data = comMedicoes([medicao({ id: "entrada", status: "preparacao", naturezaReceita: "contraprestacao_antecipada",
      dataEmissao: "", dataVencimento: "", recebimentos: [{ id: "pix", valor: 10000, data: "2026-11-01" }] })]);
    const resumo = pick(rows(data), "financial_summary");
    expect({ recebido: resumo.paid, aReceber: resumo.openAmount }).toEqual(erp(data));
    expect(resumo.paid).toBe(10000);
    expect(rows(data).filter(row => row.domain === "payment").map(row => row.payload.id)).toEqual(["pix"]);
  });

  it("as parcelas listadas usam a mesma data de cobrança do razão", () => {
    const data = comMedicoes([
      medicao({ id: "vence-depois", dataEmissao: "", competencia: "2026-11", dataVencimento: "2026-11-20", recebimentos: [] }),
      medicao({ id: "vencida", dataEmissao: "", competencia: "2026-12", dataVencimento: "2026-11-10", recebimentos: [] }),
    ]);
    const lista = rows(data);
    const resumo = pick(lista, "financial_summary");
    const parcelas = lista.filter(row => row.domain === "measurement").map(row => row.payload);
    expect(parcelas.map(item => item.id)).toEqual(["vencida"]);
    expect(resumo.measured).toBe(parcelas.reduce((sum, item) => sum + item.clientAmount, 0));
    expect({ recebido: resumo.paid, aReceber: resumo.openAmount }).toEqual(erp(data));
    const abertas = buildClientContractPosition({ data, projectId: obraId, asOf }).payload.openInstallments;
    expect(abertas.reduce((sum, item) => sum + item.balance, 0)).toBe(resumo.openAmount);
  });

  it("aporte no caixa da obra não vira pagamento do contrato", () => {
    const data = comMedicoes([medicao({ id: "m", recebimentos: [] })]);
    expect(pick(rows(data), "financial_summary").paid).toBe(0);
    expect(pick(rows(data), "cash_summary").totalContributions).toBeGreaterThan(0);
  });
});

describe("portal do cliente × ERP: prazo e cronograma", () => {
  it("previsão de término soma o prazo dos aditivos aprovados", () => {
    const data = portalFixture();
    data.obras[0].aditivosContrato = [{ id: "ad", numero: "1", status: "aprovado", valor: 0, prazoDias: 30 }];
    expect(pick(rows(data), "project_summary").estimatedCompletion).toBe(fimContratoVigente(data.obras[0]));
    expect(fimContratoVigente(data.obras[0])).not.toBe(data.obras[0].contractEnd);
  });

  it("etapas usam o nome do orçamento e o avanço do diário, como o painel da obra", () => {
    const data = portalFixture();
    data.planos[0].tarefas.push({ id: "pintura", nome: "Tarefa", etapaId: "alvenaria", inicio: "2026-11-20", fim: "2026-11-30", progresso: 0 });
    data.rdos = [...(data.rdos || []), { id: "rdo-avanco", obraId, data: "2026-11-13", status: "concluido", servicos: [{ tarefaId: "alvenaria", progressoAte: 80 }] }];
    const plano = data.planos[0], orcamento = getPlanningBudget(data, obraId, plano).budget;
    const esperado = aplicarRollup(fundirEvolucao(montarTarefas(plano, orcamento), data.rdos, obraId), orcamento)
      .filter(item => !item.titulo).map(item => ({ id: item.id, phase: item.nome, progress: item.progresso }));
    const portal = rows(data).filter(row => row.domain === "timeline").map(row => ({ id: row.payload.id, phase: row.payload.phase, progress: row.payload.progress }));
    expect(portal).toEqual(esperado);
    expect(portal.find(item => item.id === "alvenaria").progress).toBe(80);
    expect(portal.find(item => item.id === "pintura").phase).toBe("Alvenaria");
  });
});
