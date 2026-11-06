// @vitest-environment node
import { describe, expect, it } from "vitest";
import { snapshotFixture, CPF, opts } from "./fixtures.test-helper.js";
import { prepareAttendanceReview } from "../../attendance-review.js";
import { inspectDay, sourceSignature, recordSignature } from "../../../src/domains/ponto-eletronico/conferencia.js";
import { SCHEDULE_44 } from "../../../src/domains/rh/work-schedule.js";
import { tratamentoDoPontoExistente } from "./tratamento.js";
import { exportarSnapshot } from "./servico.js";
import { auditarSnapshot } from "./auditoria.js";
import { validarAej } from "./aej.js";

async function fixture({ duas = false, field = "entrada", clock = "07:10" } = {}) {
  const s = await snapshotFixture();
  s.config.ptrp = s.config.tratamento.ptrp; delete s.config.tratamento;
  // A fixture de quatro eventos conserva a cadeia real para ensaio de exportação.
  // A de duas testa apenas o adaptador puro, sem alegar integridade da cadeia filtrada.
  if (duas) s.eventos = [s.eventos[0], s.eventos[3]];
  const employee = { ...s.employees[0], cpf: CPF, workSchedules: [{ code: SCHEDULE_44, effectiveFrom: "2026-11-01" }] };
  const events = s.eventos.map(e => ({ eventId: e.event_id, employeeId: e.employee_id, obraId: e.obra_id,
    marcadoEm: e.marcado_em_texto, tipoRegistro: "ponto", tipoEvento: e.payload.tipoEvento, horaConfiavel: true }));
  const day = inspectDay(events, employee, opts.de);
  const dados = { employees: [employee], obras: [{ id: "obra-sintetica" }], attendance: {}, payments: [{ id: "intocavel", value: 777 }] };
  const reviewed = prepareAttendanceReview(dados, { id: "rh-sintetico", role: "rh" }, {
    date: opts.de, employeeId: employee.id, sourceSignature: sourceSignature(events), scheduleSignature: JSON.stringify(day.schedule),
    expectedRecord: recordSignature(null), clocks: { ...day.clocks, [field]: clock }, ...(duas ? { breakMode: "schedule" } : {}),
    selectedObraId: "obra-sintetica", status: "P", reason: "Horario corrigido pelo RH conforme documento do ensaio",
  }, opts.geradoEm, events);
  expect(reviewed.ok, reviewed.error).toBe(true);
  dados.attendance[employee.id] = { [opts.de]: reviewed.record }; s.dadosPonto = dados;
  return { s, dados, record: reviewed.record };
}

describe("AEJ de correção explícita já aprovada pelo RH", () => {
  it("prontidão valida a conferência real sem exigir config.tratamento", async () => {
    const { s } = await fixture(), before = JSON.stringify(s);
    expect((await exportarSnapshot(s, { tipo: "aej", ...opts })).arquivo.validacaoEstrutural.ok).toBe(true);
    expect((await auditarSnapshot(s)).aptoParaGeracao.aej).toBe(true);
    expect(JSON.stringify(s)).toBe(before);
  });
  it.each(["vazia", "referencia", "desatualizada"])("prontidão recusa tratamento inválido: %s", async mode => {
    const { s, record } = await fixture();
    if (mode === "vazia") s.config.tratamento = {};
    if (mode === "referencia") s.config.ptrp = {};
    if (mode === "desatualizada") record.pontoReview.sourceSignature = "antiga";
    expect((await auditarSnapshot(s)).aptoParaGeracao.aej).toBe(false);
  });
  it.each([false, true])("conserva todas as originais e cria D/O mais E/I para entrada corrigida (duas=%s)", async duas => {
    const { s, dados } = await fixture({ duas }), before = JSON.stringify({ s, dados });
    const result = tratamentoDoPontoExistente(s, dados, opts);
    const discarded = result.marcacoes.find(m => m.tipo === "D");
    expect(discarded).toMatchObject({ fonte: "O", eventId: s.eventos[0].event_id, marcadoEm: s.eventos[0].marcado_em_texto, responsavel: "rh-sintetico", tratadoEm: opts.geradoEm });
    const inserted = result.marcacoes.find(m => m.fonte === "I");
    expect(inserted).toMatchObject({ tipo: "E", par: 1, marcadoEm: "2026-11-04T07:10:00-03:00", responsavel: "rh-sintetico", tratadoEm: opts.geradoEm });
    expect(inserted.eventId).toBeUndefined(); expect(inserted.repId).toBeUndefined();
    expect(inserted.motivo).toBe(discarded.motivo);
    expect(result.marcacoes.filter(m => m.fonte === "O").map(m => m.eventId).sort()).toEqual(s.eventos.map(e => e.event_id).sort());
    expect(result.marcacoes.filter(m => m.fonte === "P")).toHaveLength(duas ? 2 : 0);
    expect(JSON.stringify({ s, dados })).toBe(before);
  });
  it("exporta cadeia intacta com quatro originais e uma inclusão manual, sem alterar ARP/grade/pagamentos", async () => {
    const { s } = await fixture(), before = JSON.stringify(s);
    const result = await exportarSnapshot(s, { tipo: "aej", ...opts });
    expect(result.auditoria.integridadeValida).toBe(true);
    expect(validarAej(result.arquivo.bytes).ok).toBe(true);
    expect(result.arquivo.contagens[4]).toBe(5);
    expect(result.arquivo.bytes.toString("latin1")).toContain("|D|001|O||Horario corrigido");
    expect(JSON.stringify(s)).toBe(before);
  });
  it.each(["saida", "intervaloSaida", "intervaloRetorno"])("trata correção identificada de %s sem descartar outras originais", async field => {
    const clock = { saida: "17:10", intervaloSaida: "11:50", intervaloRetorno: "13:10" }[field];
    const { s, dados } = await fixture({ field, clock });
    const result = tratamentoDoPontoExistente(s, dados, opts);
    expect(result.marcacoes.filter(m => m.tipo === "D")).toHaveLength(1);
    expect(result.marcacoes.filter(m => m.fonte === "I")).toHaveLength(1);
    expect((await exportarSnapshot(s, { tipo: "aej", ...opts })).arquivo.validacaoEstrutural.ok).toBe(true);
  });
  it.each(["motivo", "motivoLongo", "responsavel", "data", "ids", "calculo", "semDiferenca", "semAjuste"])("recusa proveniência inconsistente: %s", async mode => {
    const { s, dados, record } = await fixture();
    if (mode === "motivo") record.pontoReview.reason = "";
    if (mode === "motivoLongo") record.pontoReview.reason = "x".repeat(151);
    if (mode === "responsavel") record.pontoReview.reviewedBy = " ";
    if (mode === "data") record.pontoReview.reviewedAt = "nao-e-data";
    if (mode === "ids") record.pontoReview.eventIds = [];
    if (mode === "calculo") record.workedMinutes++;
    if (mode === "semDiferenca") record.entrada = "07:00";
    if (mode === "semAjuste") record.pontoReview.adjusted = false;
    expect(() => tratamentoDoPontoExistente(s, dados, opts)).toThrow();
  });
});
