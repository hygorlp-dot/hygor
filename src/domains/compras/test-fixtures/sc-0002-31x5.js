// SC-0002 sintética (CMP-VOBI, RF01–RF05): "Complementos hidráulicos", 31 itens
// de 2 un cada, cotados com 5 fornecedores fictícios. Dados inventados, sem
// relação com obra, fornecedor ou material real. O mesmo builder serve aos
// testes de unidade e aos e2e (estado inicial de /api/data).
//
// Preço do fornecedor i no item j: 10 + ((5 + i - (j % 5)) % 5). O menor preço
// (10) cai sempre no fornecedor i = j % 5, sem empate:
//   caso 1 (todos ofertam)          -> 5 PCs com 7/6/6/6/6 itens, R$ 620,00;
//   caso 2 (linha 31 indisponível)  -> 5 PCs de 6 itens, R$ 600,00, 1 pendente;
//   caso 3 (só o fornecedor 0)      -> 1 PC de 31 itens, aviso de fornecedor único.

export const SC_0002_ID = "s-2";
export const SC_0002_NUMERO = "SC-0002";
export const SC_0002_TITULO = "Complementos hidráulicos";
export const COTACAO_ID = "c-2";
export const OBRA_ID = "o-1";
export const TOTAL_ITENS = 31;
export const TOTAL_FORNECEDORES = 5;
export const QTD_POR_ITEM = 2;
export const AGORA = "2026-12-21T12:00:00.000Z";
export const DATA = "2026-12-21";

export const ULTIMO_MATERIAL = "Tubo PVC hidráulico 50mm";
export const NOMES_FORNECEDORES = [
  "Hidro Alfa Ltda", "Casa Beta Materiais", "Gama Tubos", "Delta Conexões", "Épsilon Depósito",
];

export const precoCaso = (i, j) => 10 + ((5 + i - (j % 5)) % 5);
export const fornecedorId = i => `f-${i}`;
export const propostaId = i => `pr-${i}`;
export const itemCotacaoId = j => `ci-${j}`;
export const materialId = j => `m-${j}`;
export const codigoMaterial = j => `MAT-${j + 1}`;
export const descricaoMaterial = j => (j === TOTAL_ITENS - 1 ? ULTIMO_MATERIAL : `Insumo ${j}`);
const indices = n => Array.from({ length: n }, (_, k) => k);

export const fornecedoresSc0002 = () => indices(TOTAL_FORNECEDORES)
  .map(i => ({ id: fornecedorId(i), nome: NOMES_FORNECEDORES[i], ativo: true }));

export const materiaisSc0002 = () => [
  ...indices(TOTAL_ITENS).map(j => ({
    id: materialId(j), codigo: codigoMaterial(j), descricao: descricaoMaterial(j), unidade: "UN", ativo: true,
  })),
  { id: "m-acm", codigo: "MAT-ACM", descricao: "Placa ACM 3mm", unidade: "UN", ativo: true },
];

export const itensSolicitacaoSc0002 = () => indices(TOTAL_ITENS).map(j => ({
  id: `si-${j}`, materialId: materialId(j), codigoRef: codigoMaterial(j), descricaoRef: descricaoMaterial(j),
  unidadeRef: "UN", unidadeCompra: "UN", fatorConversao: 1, quantidade: QTD_POR_ITEM,
}));

export const solicitacaoSc0002 = (extra = {}) => ({
  id: SC_0002_ID, numero: SC_0002_NUMERO, titulo: SC_0002_TITULO, obraId: OBRA_ID,
  status: "enviada", necessidade: "2026-12-30", prioridade: "normal", version: 1,
  cotacaoIds: [], itens: itensSolicitacaoSc0002(), ...extra,
});

// Pedido isolado para a busca por "PC-0001" e "Placa ACM" (RF05).
export const pedidoPlacaAcm = (extra = {}) => ({
  id: "p-acm", numero: "PC-0001", titulo: "Fachada ventilada", obraId: OBRA_ID, fornecedorId: fornecedorId(1),
  data: DATA, previsao: "", status: "enviado", origemPagamento: "empresa", solicitacaoId: "", cotacaoId: "",
  itens: [{ id: "pi-acm", materialId: "m-acm", descricaoRef: "Placa ACM 3mm", qtd: 4, precoUnit: 250 }],
  version: 1, ...extra,
});

export const baseSc0002 = ({ solicitacao = {} } = {}) => ({
  obras: [{ id: OBRA_ID, name: "Obra QA sintética" }],
  fornecedores: fornecedoresSc0002(),
  materiais: materiaisSc0002(),
  solicitacoesCompra: [solicitacaoSc0002(solicitacao)],
  cotacoes: [], pedidos: [], fechamentosFinanceiros: [], instanciasAprovacao: [],
  materiaisEstoque: [], pagamentos: [],
});

const CUSTO_ZERO = Object.freeze({ frete: 0, desconto: 0, impostos: 0, despesas: 0 });

/**
 * Cotação bruta para o comando QUOTATION_SAVED.
 * - ofertantes: índices dos fornecedores que dão preço (os demais entram sem preço).
 * - itensSemPreco: índices de item sem preço em todos os fornecedores.
 * - indisponiveis: mapa esparso { [propostaId]: { [itemId]: { motivo?, loteId? } } }.
 */
export const cotacaoSc0002 = ({ ofertantes = indices(TOTAL_FORNECEDORES), itensSemPreco = [], indisponiveis, extra = {} } = {}) => ({
  id: COTACAO_ID, obraId: OBRA_ID, solicitacaoId: SC_0002_ID, data: DATA,
  itens: indices(TOTAL_ITENS).map(j => ({
    id: itemCotacaoId(j), materialId: materialId(j), qtd: QTD_POR_ITEM, unidadeRef: "UN", solicitacaoItemId: `si-${j}`,
  })),
  propostas: indices(TOTAL_FORNECEDORES).map(i => ({
    id: propostaId(i), fornecedorId: fornecedorId(i), prazoDias: 3 + i, obs: `Observação do fornecedor ${i}`,
    condicoesPagamento: "28 dias",
    documentos: [{ id: `doc-${i}`, nome: `proposta-${i}.pdf`, url: `https://example.test/proposta-${i}.pdf` }],
    custoFinal: { ...CUSTO_ZERO },
    precos: ofertantes.includes(i)
      ? Object.fromEntries(indices(TOTAL_ITENS).filter(j => !itensSemPreco.includes(j)).map(j => [itemCotacaoId(j), precoCaso(i, j)]))
      : {},
  })),
  ...(indisponiveis ? { indisponiveis } : {}),
  ...extra,
});

// Marca os itens indicados como indisponíveis para os fornecedores indicados.
export const marcarIndisponiveis = (fornecedores, itens, motivo = "Sem estoque") => Object.fromEntries(
  fornecedores.map(i => [propostaId(i), Object.fromEntries(itens.map(j => [itemCotacaoId(j), { motivo }]))]),
);

export const ordensSc0002 = () => Object.fromEntries(indices(TOTAL_FORNECEDORES)
  .map(i => [fornecedorId(i), { orderId: `p-${i}`, number: `PC-00${10 + i}` }]));

let sequencia = 0;
export const comandoSc0002 = (type, payload, expectedVersion = 0, patch = {}) => ({
  type, payload, expectedVersion, actorId: "u-compras", actorName: "Compras QA", actorRole: "compras",
  idempotencyKey: `sc0002-${String(type).toLowerCase()}-${++sequencia}-000000`, ...patch,
});

export const nomeFornecedorSc0002 = id => NOMES_FORNECEDORES[Number(String(id).replace("f-", ""))] || "";
export const centavos = valor => Math.round(Number(valor) * 100);
export const totalDoPedido = pedido => (pedido.itens || []).reduce((soma, item) => soma + centavos(Number(item.qtd) * Number(item.precoUnit)), 0);
