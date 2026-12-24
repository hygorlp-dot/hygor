// Cenário único da locação interna (frota própria em obra própria), usado nos
// testes do motor do DRE, do DRE do servidor e do Dashboard com o mesmo valor
// esperado. Decisão do responsável em 24/12/2026: a locação interna não é
// eliminada no consolidado; a receita da frota entra pelo recebido e o custo
// entra na obra pelo período de uso.
//
// 1 obra, 1 equipamento próprio (diária R$ 100), locação ativa o mês inteiro
// de julho/2026 (31 dias = R$ 3.100 de custo na obra).
export const INTERNAL_RENTAL_YEAR = 2026;
export const INTERNAL_RENTAL_MONTH = 6; // julho, base zero

export const internalRentalScenario = ({ received = false } = {}) => ({
  obras: [{ id: "obra-1", name: "Obra própria", status: "active" }],
  equipamentos: [{ id: "eq-proprio", nome: "Betoneira", tarifas: { dia: 100 } }],
  locacoesEquip: [{
    id: "loc-interna", equipamentoId: "eq-proprio", obraId: "obra-1",
    inicio: "2026-07-01", quantidade: 1, status: "ativa",
  }],
  ...(received ? {
    rentalInvoices: [{
      id: "fat-interna", rentalId: "loc-interna", workId: "obra-1",
      competence: "2026-07", status: "paid", netAmountCents: 310000,
    }],
    rentalInvoiceReceipts: [{
      id: "baixa-interna", invoiceId: "fat-interna", rentalId: "loc-interna", workId: "obra-1",
      transactionId: "credito-interno", status: "confirmed", amountCents: 310000, paymentDate: "2026-07-31",
    }],
    transacoes: [{ id: "credito-interno", valor: 3100, status: "conciliado" }],
  } : {}),
});

export const internalRentalExpected = {
  semRecebimento: { receitaLocacao: 0, custoLocacaoObra: 3100, resultado: -3100 },
  comRecebimento: { receitaLocacao: 3100, custoLocacaoObra: 3100, resultado: 0 },
};
