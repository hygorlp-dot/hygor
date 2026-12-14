import { describe, expect, it } from "vitest";
import {
  acoesDoPedido, contarPedidosPorStatus, FILTROS_PEDIDOS_VAZIOS, filtrarPedidos, filtrosPedidosAtivos, repetirPedido,
} from "./order-list.js";

const item = (qtd, qtdRecebida = 0) => ({ id: `i-${qtd}-${qtdRecebida}`, materialId: "m", qtd, qtdRecebida });
const pedido = (id, status, extra = {}) => ({ id, numero: `PC-${id}`, obraId: "a", fornecedorId: "f1", status, itens: [item(10)], ...extra });
const parcial = pedido("par", "enviado", { itens: [item(10, 4)] });
const recebido = pedido("rec", "enviado", { itens: [item(10, 10)] });
const todos = [
  pedido("rasc", "rascunho"), pedido("env", "enviado", { fornecedorId: "f2", obraId: "b" }), parcial, recebido, pedido("canc", "cancelado"),
];

const ids = lista => lista.map(p => p.id);
const contexto = { podeEnviar: true, podeExcluir: true, temTelefone: true };

describe("ação principal do cartão de pedido (R4)", () => {
  it("rascunho revisa, enviado e parcial recebem, recebido e cancelado não têm ação principal", () => {
    expect(acoesDoPedido({ pedido: pedido("1", "rascunho"), ...contexto }).principal.id).toBe("revisar");
    expect(acoesDoPedido({ pedido: pedido("2", "enviado"), ...contexto }).principal.id).toBe("receber");
    expect(acoesDoPedido({ pedido: parcial, ...contexto }).principal.id).toBe("receber");
    expect(acoesDoPedido({ pedido: recebido, ...contexto }).principal).toBeNull();
    expect(acoesDoPedido({ pedido: pedido("3", "cancelado"), ...contexto }).principal).toBeNull();
  });

  it("pedido já enviado não oferece 'Enviar' como se fosse a primeira vez", () => {
    const novo = acoesDoPedido({ pedido: pedido("1", "enviado"), ...contexto });
    expect(novo.comuns.find(a => a.id === "enviar").label).toBe("Enviar ao fornecedor");
    const jaEnviado = acoesDoPedido({ pedido: pedido("2", "enviado", { envios: [{ id: "e1", canal: "whatsapp" }] }), ...contexto });
    expect(jaEnviado.comuns.find(a => a.id === "enviar").label).toBe("Reenviar ao fornecedor");
    expect(novo.principal.id).toBe("receber");
    expect(jaEnviado.principal.id).toBe("receber");
  });

  it("cancelar e excluir ficam só no grupo destrutivo, nunca na ação principal nem nas comuns", () => {
    const acoes = acoesDoPedido({ pedido: pedido("1", "enviado"), ...contexto });
    expect(acoes.destrutivas.map(a => a.id)).toEqual(["cancelar", "excluir"]);
    expect([acoes.principal, ...acoes.comuns].map(a => a.id)).not.toContain("cancelar");
    expect([acoes.principal, ...acoes.comuns].map(a => a.id)).not.toContain("excluir");
  });

  it("os papéis continuam valendo: sem permissão não aparece enviar, aceite nem excluir", () => {
    const acoes = acoesDoPedido({ pedido: pedido("1", "enviado"), podeEnviar: false, podeExcluir: false, temTelefone: true });
    const idsAcoes = [...acoes.comuns, ...acoes.destrutivas].map(a => a.id);
    expect(idsAcoes).not.toContain("enviar");
    expect(idsAcoes).not.toContain("aceite");
    expect(idsAcoes).not.toContain("excluir");
    expect(idsAcoes).toContain("cancelar");
  });

  it("pedido cancelado ou recebido só oferece exclusão (a quem pode), sem cancelar nem editar", () => {
    const cancelado = acoesDoPedido({ pedido: pedido("1", "cancelado"), ...contexto });
    expect(cancelado.comuns).toEqual([]);
    expect(cancelado.destrutivas.map(a => a.id)).toEqual(["excluir"]);
    const semPermissao = acoesDoPedido({ pedido: recebido, ...contexto, podeExcluir: false });
    expect(semPermissao.destrutivas).toEqual([]);
  });

  it("cobrar entrega só com atraso e telefone; aceite some depois de registrado; saldo só sem pagamento", () => {
    const base = { pedido: pedido("1", "enviado"), ...contexto };
    expect(acoesDoPedido(base).comuns.map(a => a.id)).not.toContain("cobrar");
    expect(acoesDoPedido({ ...base, atrasado: true }).comuns.map(a => a.id)).toContain("cobrar");
    expect(acoesDoPedido({ ...base, atrasado: true, temTelefone: false }).comuns.map(a => a.id)).not.toContain("cobrar");
    expect(acoesDoPedido(base).comuns.map(a => a.id)).toContain("aceite");
    const aceito = pedido("2", "enviado", { aceiteFornecedor: { nome: "Ana", data: "2026-10-20" } });
    expect(acoesDoPedido({ ...base, pedido: aceito }).comuns.map(a => a.id)).not.toContain("aceite");
    expect(acoesDoPedido(base).comuns.map(a => a.id)).not.toContain("saldo");
    expect(acoesDoPedido({ ...base, temSaldoEmAberto: true }).comuns.map(a => a.id)).toContain("saldo");
  });
});

describe("filtros da lista de pedidos (R4)", () => {
  it("sem filtro devolve tudo; 'a receber' junta enviado e parcial (recebido por quantidade fica fora)", () => {
    expect(filtrarPedidos(todos)).toHaveLength(5);
    expect(ids(filtrarPedidos(todos, { ...FILTROS_PEDIDOS_VAZIOS, status: "a_receber" }))).toEqual(["env", "par"]);
    expect(ids(filtrarPedidos(todos, { ...FILTROS_PEDIDOS_VAZIOS, status: "recebido" }))).toEqual(["rec"]);
    expect(ids(filtrarPedidos(todos, { ...FILTROS_PEDIDOS_VAZIOS, status: "parcial" }))).toEqual(["par"]);
    expect(ids(filtrarPedidos(todos, { ...FILTROS_PEDIDOS_VAZIOS, status: "cancelado" }))).toEqual(["canc"]);
  });

  it("fornecedor, obra e atraso se combinam", () => {
    expect(ids(filtrarPedidos(todos, { ...FILTROS_PEDIDOS_VAZIOS, fornecedorId: "f2" }))).toEqual(["env"]);
    expect(ids(filtrarPedidos(todos, { ...FILTROS_PEDIDOS_VAZIOS, obraId: "b" }))).toEqual(["env"]);
    const atrasados = new Set(["par", "env"]);
    expect(ids(filtrarPedidos(todos, { ...FILTROS_PEDIDOS_VAZIOS, atrasados: true }, atrasados))).toEqual(["env", "par"]);
    expect(ids(filtrarPedidos(todos, { status: "a_receber", fornecedorId: "f1", obraId: "", atrasados: true }, atrasados))).toEqual(["par"]);
    expect(filtrarPedidos(todos, { ...FILTROS_PEDIDOS_VAZIOS, atrasados: true })).toEqual([]);
  });

  it("conta por status para os rótulos e reconhece quando há filtro ativo", () => {
    expect(contarPedidosPorStatus(todos)).toEqual({ todos: 5, a_receber: 2, rascunho: 1, enviado: 1, parcial: 1, recebido: 1, cancelado: 1 });
    expect(filtrosPedidosAtivos(FILTROS_PEDIDOS_VAZIOS)).toBe(false);
    expect(filtrosPedidosAtivos({ ...FILTROS_PEDIDOS_VAZIOS, atrasados: true })).toBe(true);
    expect(filtrosPedidosAtivos({ ...FILTROS_PEDIDOS_VAZIOS, status: "recebido" })).toBe(true);
  });
});

describe("repetir pedido", () => {
  const original = pedido("rec", "enviado", {
    envios: [{ id: "e" }], aceiteFornecedor: { nome: "Ana" }, pagamentos: [{ id: "pg", valor: 50 }], previsao: "2026-11-01",
    itens: [{ id: "i1", materialId: "m", qtd: 10, precoUnit: 5, qtdRecebida: 10, solicitacaoItemId: "s1", orcItemId: "o1", contratoId: "c1", contratoItemId: "ci1" }],
  });

  it("oferece a ação só a quem pode processar compras, inclusive em pedido recebido", () => {
    expect(acoesDoPedido({ pedido: original }).comuns.map(a => a.id)).not.toContain("repetir");
    expect(acoesDoPedido({ pedido: original, podeRepetir: true }).comuns.map(a => a.id)).toContain("repetir");
  });

  it("oferece lançar a nota só a quem pode, e nunca em pedido cancelado", () => {
    expect(acoesDoPedido({ pedido: original }).comuns.map(a => a.id)).not.toContain("nota");
    expect(acoesDoPedido({ pedido: original, podeLancarNota: true }).comuns.map(a => a.id)).toContain("nota");
    expect(acoesDoPedido({ pedido: pedido("c", "cancelado"), podeLancarNota: true }).comuns.map(a => a.id)).not.toContain("nota");
  });

  it("abre um pedido novo com os itens, sem recebimento, vínculo de solicitação, envio ou pagamento", () => {
    let n = 0;
    const novo = repetirPedido(original, { hoje: "2026-12-11", novoId: () => `n${++n}` });
    expect(novo).toMatchObject({ id: "", numero: "", obraId: "a", fornecedorId: "f1", data: "2026-12-11", previsao: "", pagamentos: [], repetidoDe: { numero: "PC-rec", data: "" } });
    expect(novo.envios).toBeUndefined();
    expect(novo.aceiteFornecedor).toBeUndefined();
    expect(novo.itens).toHaveLength(1);
    expect(novo.itens[0]).toMatchObject({ id: "n1", materialId: "m", qtd: "10", precoUnit: "5", qtdRecebida: 0, orcItemId: "o1", contratoId: "c1", contratoItemId: "ci1" });
    expect(novo.itens[0].solicitacaoItemId).toBeUndefined();
  });
});
