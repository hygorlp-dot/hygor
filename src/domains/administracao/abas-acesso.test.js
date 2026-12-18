import { describe, expect, it } from "vitest";
import { allowedTabsForUser, podeAcessarAba } from "./abas-acesso.js";

describe("abas de acesso (tela e servidor)", () => {
  it('libera contratos ao Comercial e ao destino consolidado, respeitando uma lista personalizada sem Comercial',()=>{
    expect(podeAcessarAba({role:'comercial'},'com_contratos')).toBe(true);
    expect(podeAcessarAba({role:'comercial',accessTabs:['com_deals']},'com_contratos')).toBe(true);
    expect(podeAcessarAba({role:'comercial',accessTabs:['home']},'com_contratos')).toBe(false);
  });
  it("sem usuário não libera nada no servidor", () => {
    expect(podeAcessarAba(null, "dre_emp")).toBe(false);
    expect(podeAcessarAba(undefined, "dre")).toBe(false);
  });

  it("libera o DRE por obra para Compras e exige autorização própria para o DRE da empresa", () => {
    expect(podeAcessarAba({ role: "admin" }, "dre_emp")).toBe(true);
    expect(podeAcessarAba({ role: "financeiro" }, "dre")).toBe(true);
    expect(podeAcessarAba({ role: "compras" }, "dre")).toBe(true);
    expect(podeAcessarAba({ role: "compras" }, "dre_emp")).toBe(false);
    expect(podeAcessarAba({ role: "compras", accessTabs: ["cmp"] }, "dre")).toBe(false);
    ["engenheiro", "engenheiro_auditor", "rh", "comercial", "visualizador"].forEach(role => {
      expect(podeAcessarAba({ role }, "dre")).toBe(false);
      expect(podeAcessarAba({ role }, "dre_emp")).toBe(false);
    });
  });

  it("abas personalizadas valem: liberar ou tirar a DRE de um usuário", () => {
    expect(podeAcessarAba({ role: "engenheiro", accessTabs: ["obras", "dre"] }, "dre")).toBe(true);
    expect(podeAcessarAba({ role: "financeiro", accessTabs: ["fin"] }, "dre_emp")).toBe(false);
  });

  it("config nunca entra pela lista personalizada", () => {
    expect(allowedTabsForUser({ role: "rh", accessTabs: ["config"] })).not.toContain("config");
  });
});
