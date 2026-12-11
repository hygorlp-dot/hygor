import { describe, expect, it } from "vitest";
import { diaryEvidenceByStage } from "./diary-measurement.js";

const contract = { id: "t1", obraId: "o1", etapas: [{ id: "e1" }, { id: "e2" }] };
const rdo = (data, etapaId, servicos = [], extra = {}) => ({
  obraId: "o1", data, status: "concluido", revisaoEngenheiro: { aprovado: true },
  terceirizados: [{ tercId: "t1", status: "presente", etapaId }], servicos, ...extra,
});
const servico = (tarefaId, progressoAte, tercIds = ["t1"]) => ({ tarefaId, descricao: `Tarefa ${tarefaId}`, progressoAte, tercIds });

describe("evidência do diário para a medição de terceiro", () => {
  it("sugere o avanço mais recente quando a etapa aponta para uma única tarefa", () => {
    const data = { rdos: [
      rdo("2026-11-12", "e1", [servico("a", 60)]),
      rdo("2026-11-10", "e1", [servico("a", 35)]),
      rdo("2026-11-11", "e1", [], { terceirizados: [{ tercId: "t1", status: "meio", etapaId: "e1" }] }),
    ] };
    expect(diaryEvidenceByStage(data, contract).e1).toEqual({
      dias: 2, meios: 1, ultimaData: "2026-11-12", sugestaoPct: 60,
      servicos: [{ tarefaId: "a", descricao: "Tarefa a", progressoAte: 60, data: "2026-11-12", exclusivo: true }],
    });
  });

  it("não sugere percentual quando há mais de uma tarefa na etapa, nem quando não há serviço", () => {
    const data = { rdos: [rdo("2026-11-10", "e1", [servico("a", 40), servico("b", 80)]), rdo("2026-11-11", "e2")] };
    const evidence = diaryEvidenceByStage(data, contract);
    expect(evidence.e1.sugestaoPct).toBeNull();
    expect(evidence.e1.servicos.map(s => s.tarefaId)).toEqual(["a", "b"]);
    expect(evidence.e2).toMatchObject({ dias: 1, servicos: [], sugestaoPct: null });
  });

  it("ignora diário não aprovado, de outra obra, falta, serviço de outro terceiro e etapa fora do contrato", () => {
    const data = { rdos: [
      rdo("2026-11-10", "e1", [servico("a", 50)], { revisaoEngenheiro: { aprovado: false } }),
      rdo("2026-11-11", "e1", [servico("a", 50)], { status: "preparacao" }),
      rdo("2026-11-12", "e1", [servico("a", 50)], { obraId: "o2" }),
      rdo("2026-11-13", "e1", [servico("a", 50)], { terceirizados: [{ tercId: "t1", status: "falta", etapaId: "e1" }] }),
      rdo("2026-11-14", "zz", [servico("a", 50)]),
      rdo("2026-11-15", "e1", [servico("a", 70, ["outro"])]),
    ] };
    expect(diaryEvidenceByStage(data, contract)).toEqual({ e1: { dias: 1, meios: 0, ultimaData: "2026-11-15", servicos: [], sugestaoPct: null } });
  });

  it("respeita o período: depois da última medição e até a data da nova", () => {
    const data = { rdos: [rdo("2026-11-10", "e1", [servico("a", 30)]), rdo("2026-11-20", "e1", [servico("a", 55)]), rdo("2026-11-30", "e1", [servico("a", 90)])] };
    expect(diaryEvidenceByStage(data, contract, { since: "2026-11-10", until: "2026-11-20" }).e1).toMatchObject({ dias: 1, sugestaoPct: 55 });
    expect(diaryEvidenceByStage({}, contract)).toEqual({});
  });

  it("não sugere quando equipe própria ou outro terceiro também executou a tarefa, em qualquer lançamento", () => {
    const comEquipe = { rdos: [rdo("2026-11-10", "e1", [{ ...servico("a", 100), equipe: ["emp1"] }])] };
    expect(diaryEvidenceByStage(comEquipe, contract).e1).toMatchObject({ sugestaoPct: null, servicos: [{ tarefaId: "a", exclusivo: false }] });
    const outroTerceiro = { rdos: [rdo("2026-11-10", "e1", [servico("a", 40, ["t1", "t2"])]), rdo("2026-11-11", "e1", [servico("a", 70)])] };
    expect(diaryEvidenceByStage(outroTerceiro, contract).e1).toMatchObject({ sugestaoPct: null, servicos: [{ progressoAte: 70, exclusivo: false }] });
  });

  it("não sugere quando a etapa já teve outra tarefa antes da última medição", () => {
    const data = { rdos: [rdo("2026-11-05", "e1", [servico("a", 100)]), rdo("2026-11-20", "e1", [servico("b", 80)])] };
    const evidence = diaryEvidenceByStage(data, contract, { since: "2026-11-10" }).e1;
    expect(evidence.servicos.map(s => s.tarefaId)).toEqual(["b"]);
    expect(evidence.sugestaoPct).toBeNull();
  });

  it("ignora datas com diário duplicado, como a produção", () => {
    const data = { rdos: [rdo("2026-11-10", "e1", [servico("a", 40)]), rdo("2026-11-10", "e1", [servico("a", 70)]), rdo("2026-11-11", "e1", [servico("a", 55)])] };
    expect(diaryEvidenceByStage(data, contract).e1).toMatchObject({ dias: 1, sugestaoPct: 55 });
  });
});
