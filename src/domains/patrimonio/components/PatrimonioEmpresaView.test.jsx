import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PatrimonioEmpresaView from "./PatrimonioEmpresaView.jsx";

vi.mock("../../../api", () => ({
  extrairNotaPatrimonioIA: vi.fn(), obterDocumentoPatrimonio: vi.fn(), subirDocumentoPatrimonio: vi.fn(),
}));

let root, container;
const asset = { id: "a1", assetTag: "PAT-000001", name: "Serra mármore 110mm", category: "Ferramentas", status: "ativo", active: true,
  acquisitionValue: 1500, location: { label: "Sede" }, invoice: { number: "471827" }, version: 1 };
const botoes = () => [...container.querySelectorAll("button")];
const porRotulo = rotulo => botoes().find(b => (b.getAttribute("aria-label") || b.textContent).trim() === rotulo);

beforeEach(async () => {
  // A tela usa matchMedia para o layout; o teste simula um computador.
  window.matchMedia ??= query => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(<PatrimonioEmpresaView data={{ companyAssets: [asset] }} showToast={vi.fn()} dispatchCommand={vi.fn()} />));
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

it("cada bem tem uma ação direta e as demais num menu", async () => {
  expect(porRotulo("Abrir cadastro de Serra mármore 110mm")).toBeTruthy();
  expect(porRotulo("Editar")).toBeUndefined();
  expect(porRotulo("Mover")).toBeTruthy();
  expect(porRotulo("Histórico")).toBeUndefined();
  const gatilho = porRotulo("Mais ações de Serra mármore 110mm");
  expect(gatilho.getAttribute("aria-expanded")).toBe("false");
  await act(async () => gatilho.click());
  expect(gatilho.getAttribute("aria-expanded")).toBe("true");
  const itens = [...container.querySelectorAll("[role=menuitem]")].map(i => i.textContent);
  expect(itens).toEqual(["Histórico", "Alterar situação…"]);
  expect(document.activeElement.textContent).toBe("Histórico");
});

it("Esc fecha o menu e devolve o foco ao botão que o abriu", async () => {
  const gatilho = porRotulo("Mais ações de Serra mármore 110mm");
  await act(async () => gatilho.click());
  await act(async () => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(container.querySelector("[role=menu]")).toBeNull();
  expect(document.activeElement).toBe(gatilho);
});

it("fecha quando o foco sai do menu", async () => {
  await act(async () => porRotulo("Mais ações de Serra mármore 110mm").click());
  const fora = document.createElement("button"); document.body.append(fora);
  await act(async () => fora.focus());
  expect(container.querySelector("[role=menu]")).toBeNull();
  fora.remove();
});

it("mostra o valor de aquisição alinhado na linha", () => {
  expect(container.querySelector(".patrimonio-lista__linha .patrimonio-lista__num").textContent).toMatch(/1\.500,00/);
});

it("todos os bens baixados: sem Limpar filtros inútil, com vazio que diz isso e leva para Todos", async () => {
  const baixado = { ...asset, id: "a2", name: "Betoneira antiga", status: "baixado", active: false };
  await act(async () => root.render(<PatrimonioEmpresaView data={{ companyAssets: [baixado] }} showToast={vi.fn()} dispatchCommand={vi.fn()} />));
  expect(container.textContent).toContain("Nenhum bem ativo");
  expect(container.textContent).toContain("1 bem cadastrado, nenhum ativo");
  expect(porRotulo("Limpar filtros")).toBeUndefined();
  await act(async () => porRotulo("Ver todos os bens").click());
  expect(container.textContent).toContain("Betoneira antiga");
});

it("com busca sem resultado, Limpar filtros aparece e restaura a lista", async () => {
  const campo = container.querySelector("input");
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  await act(async () => { setter.call(campo, "inexistente"); campo.dispatchEvent(new Event("input", { bubbles: true })); });
  expect(container.textContent).toContain("Nenhum bem com estes filtros");
  await act(async () => porRotulo("Limpar filtros").click());
  expect(container.textContent).toContain("Serra mármore 110mm");
});

const noDialogo = texto => [...document.querySelectorAll('[role="dialog"] button')].find(b => b.textContent.trim() === texto);
const abrirSituacao = async props => {
  await act(async () => root.render(<PatrimonioEmpresaView data={{ companyAssets: [asset] }} showToast={vi.fn()} dispatchCommand={vi.fn()} {...props} />));
  await act(async () => porRotulo("Mais ações de Serra mármore 110mm").click());
  await act(async () => [...container.querySelectorAll("[role=menuitem]")].find(i => i.textContent === "Alterar situação…").click());
  const select = document.querySelector('[role="dialog"] select');
  await act(async () => { select.value = "baixado"; select.dispatchEvent(new Event("change", { bubbles: true })); });
};

it("baixa exige motivo à vista, avisa a consequência e só então envia", async () => {
  const dispatchCommand = vi.fn(async () => ({ ok: false, reason: "Sem conexão." }));
  await abrirSituacao({ dispatchCommand });
  const dialogo = document.querySelector('[role="dialog"]');
  expect(dialogo.textContent).toContain("Motivo *");
  expect(dialogo.textContent).toContain("A baixa não pode ser desfeita");
  expect(dialogo.textContent).toContain("Escreva o motivo para continuar.");
  await act(async () => noDialogo("Dar baixa no bem").click());
  expect(dispatchCommand).not.toHaveBeenCalled();
  const campo = dialogo.querySelector("input");
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(campo, "Quebrou na obra"); campo.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => noDialogo("Dar baixa no bem").click());
  expect(dispatchCommand.mock.calls[0][0].payload).toEqual({ assetId: "a1", status: "baixado", reason: "Quebrou na obra" });
  // A falha fica no diálogo, com o motivo preservado.
  expect(document.querySelector('[role="dialog"] [role="alert"]').textContent).toBe("Sem conexão.");
  expect(campo.value).toBe("Quebrou na obra");
});

it("histórico mostra o evento em português", async () => {
  const comHistorico = { ...asset, operationalHistory: [{ id: "h1", type: "ASSET_STATUS_CHANGED", after: { status: "manutencao" } }] };
  await act(async () => root.render(<PatrimonioEmpresaView data={{ companyAssets: [comHistorico] }} showToast={vi.fn()} dispatchCommand={vi.fn()} />));
  await act(async () => porRotulo("Mais ações de Serra mármore 110mm").click());
  await act(async () => container.querySelector("[role=menuitem]").click());
  expect(document.querySelector('[role="dialog"]').textContent).toContain("Situação alterada: Manutenção");
  expect(document.querySelector('[role="dialog"]').textContent).not.toContain("ASSET_");
});

it("o aviso de bens sem documento leva à lista filtrada", async () => {
  const semNota = { ...asset, invoice: null };
  const comNota = { ...asset, id: "a2", name: "Betoneira", assetTag: "PAT-000002", documents: [{ id: "d1", name: "nota.pdf", fileId: "f1" }] };
  await act(async () => root.render(<PatrimonioEmpresaView data={{ companyAssets: [semNota, comNota] }} showToast={vi.fn()} dispatchCommand={vi.fn()} />));
  const aviso = botoes().find(b => /sem documento/.test(b.textContent));
  await act(async () => aviso.click());
  expect(container.textContent).toContain("Serra mármore 110mm");
  expect(porRotulo("Abrir cadastro de Betoneira")).toBeUndefined();
});
