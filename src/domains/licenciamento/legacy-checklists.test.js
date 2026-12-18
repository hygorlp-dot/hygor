import { describe, expect, it } from "vitest";
import { clampDiaNoMes, licStatusInfo, preRequisitosOk, progressoChecklist } from "./legacy-checklists.js";

const docs = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];

describe("checklist de licenciamento", () => {
  it("conta só os documentos que se aplicam à obra", () => {
    const check = { itens: { a: { status: "aprovado" }, b: { status: "entregue" }, c: { status: "na" } } };
    expect(progressoChecklist(check, docs)).toEqual({
      total: 4, aplicaveis: 3, concluidos: 2, aprovados: 1, pendentes: 1, naoAplica: 1,
      pct: (2 / 3) * 100, pronto: false,
    });
  });

  it("fica pronto quando todos os aplicáveis foram entregues ou aprovados", () => {
    const check = { itens: { a: { status: "aprovado" }, b: { status: "entregue" }, c: { status: "na" }, d: { status: "aprovado" } } };
    expect(progressoChecklist(check, docs)).toMatchObject({ pronto: true, pct: 100 });
    const tudoNa = { itens: Object.fromEntries(docs.map(d => [d.id, { status: "na" }])) };
    expect(progressoChecklist(tudoNa, docs)).toMatchObject({ aplicaveis: 0, pct: 0, pronto: false });
    expect(progressoChecklist(undefined).total).toBeGreaterThan(0);
  });

  it("exige todos os pré-requisitos e lista os que faltam", () => {
    const pre = [{ id: "p1" }, { id: "p2" }];
    expect(preRequisitosOk({ pre: { p1: true } }, pre)).toMatchObject({ marcados: 1, total: 2, ok: false, faltando: [{ id: "p2" }] });
    expect(preRequisitosOk({ pre: { p1: true, p2: true } }, pre).ok).toBe(true);
    expect(preRequisitosOk(undefined).ok).toBe(false);
  });

  it("traduz a situação e cai em Pendente quando desconhecida", () => {
    expect(licStatusInfo("aprovado").l).toBe("Aprovado");
    expect(licStatusInfo("xyz").v).toBe("pendente");
  });

  it("prende o dia de vencimento ao último dia do mês", () => {
    expect(clampDiaNoMes(2026, 1, 30)).toBe(28);
    expect(clampDiaNoMes(2028, 1, 30)).toBe(29);
    expect(clampDiaNoMes(2026, 0, 0)).toBe(1);
    expect(clampDiaNoMes(2026, 3, 15)).toBe(15);
  });
});
