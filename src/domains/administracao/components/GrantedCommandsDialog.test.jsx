import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  consultarAcoesLiberadas: vi.fn(),
  salvarAcoesLiberadas: vi.fn(),
}));
vi.mock("../../../api.js", () => api);

import GrantedCommandsDialog from "./GrantedCommandsDialog.jsx";

const mounted = [];
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const click = el => act(() => { el.click(); });
const byText = (root, selector, text) => [...root.querySelectorAll(selector)].find(el => el.textContent.includes(text));
const setValue = (el, value) => act(() => {
  const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
});

afterEach(() => {
  while (mounted.length) {
    const { container, root } = mounted.pop();
    act(() => root.unmount());
    container.remove();
  }
  vi.clearAllMocks();
});

const profileFixture = {
  id: "eng",
  name: "Engenheiro QA",
  role: "engenheiro",
  obraId: "obra-a",
  active: true,
  tabs: ["obras"],
  grantedCommands: [],
  d4Restrictions: [],
};

const catalogFixture = [
  {
    type: "OBRA_SALVA",
    label: "Editar cadastro da obra",
    area: "Engenharia e Obras",
    requiredTabs: ["obras"],
    defaultRoles: ["admin", "engenheiro"],
    kind: "operational",
  },
  {
    type: "NOTA_FISCAL_APROVADA",
    label: "Aprovar nota fiscal (conferência fiscal)",
    area: "Financeiro",
    requiredTabs: ["fin"],
    defaultRoles: ["admin", "financeiro"],
    kind: "operational",
  },
];

function mountDialog() {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const update = vi.fn(async () => ({ ok: true }));
  const onClose = vi.fn();
  mounted.push({ container, root });
  act(() => root.render(
    <GrantedCommandsDialog
      memberId="eng"
      companyId="arcd"
      companyLabel="ARCD"
      roleLabel={role => role === "engenheiro" ? "Engenheiro de Campo" : role}
      workLabel={obraId => obraId === "obra-a" ? "Obra A" : "Todas as obras"}
      tabLabel={tab => ({ obras: "Obras", fin: "Gestão financeira" }[tab] || tab)}
      onClose={onClose}
      update={update}
    />
  ));
  return { update, onClose };
}

describe("GrantedCommandsDialog", () => {
  it("diferencia ações do perfil de liberações extras, avisa aba ausente e envia revisão com motivo", async () => {
    api.consultarAcoesLiberadas.mockResolvedValue({
      status: 200,
      profile: profileFixture,
      catalog: catalogFixture,
      history: [],
    });
    api.salvarAcoesLiberadas.mockResolvedValue({
      status: 200,
      profile: { ...profileFixture, grantedCommands: ["NOTA_FISCAL_APROVADA"], tabs: ["fin", "obras"] },
    });

    const { update } = mountDialog();
    await flush();

    const body = document.body;
    expect(body.textContent).toContain("Já incluída no perfil");
    expect(body.textContent).toContain("Não incluída no perfil");

    const inputs = [...body.querySelectorAll('input[type="checkbox"]')];
    expect(inputs[0].disabled).toBe(true); // do perfil
    expect(inputs[1].disabled).toBe(false); // extra

    click(inputs[1]);
    expect(body.textContent).toContain("As ações marcadas exigem acesso às abas: Gestão financeira");

    const enableTabs = byText(body, "label", "Liberar também as abas necessárias")?.querySelector("input");
    expect(enableTabs).not.toBeNull();
    click(enableTabs);

    click(byText(body, "button", "Revisar alterações"));
    expect(body.textContent).toContain("Liberar (1 ação):");
    const reason = body.querySelector("textarea");
    setValue(reason, "Apoio temporário na conferência fiscal.");
    click(byText(body, "button", "Confirmar liberações"));
    await flush();

    expect(update).toHaveBeenCalledWith({ __aguardarFila: true });
    expect(api.salvarAcoesLiberadas).toHaveBeenCalledWith(
      "eng",
      profileFixture,
      ["NOTA_FISCAL_APROVADA"],
      true,
      "Apoio temporário na conferência fiscal.",
    );
  });

  it("exibe erro 403 e opção de recarregar em caso de falha", async () => {
    api.consultarAcoesLiberadas.mockResolvedValue({
      status: 403,
      error: "Somente o administrador com acesso geral na empresa pode gerenciar ações liberadas.",
    });
    mountDialog();
    await flush();

    expect(document.body.querySelector('[role="alert"]').textContent).toContain("administrador com acesso geral");
    expect(byText(document.body, "button", "Recarregar configuração")).not.toBeUndefined();
  });
});
