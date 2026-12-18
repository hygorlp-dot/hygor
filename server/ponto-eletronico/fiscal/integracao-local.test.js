// @vitest-environment node
// Integra componentes reais com dados sintéticos. NÃO prova ICP-Brasil, HLB
// física, APK instalado, Supabase remoto ou folha/financeiro.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { criarServidor, criarAparelho, DADOS_BASE, EMPRESA } from "../../../apps/ponto-obra/src/logica/cenario.test-helper.js";
import { sincronizarCadastro, enviarPendentes } from "../../../apps/ponto-obra/src/logica/sincronizacao.js";
import { camadaSupabase } from "../banco-pglite.test-helper.js";
import { capturarSnapshotFiscal } from "./snapshot.js";
import { auditarSnapshot } from "./auditoria.js";
import { exportarSnapshot } from "./servico.js";
import { emitirDocumentoFiscal } from "./emissao.js";
import { criarServicosAssinaturaHttp } from "./servico-http.js";
import { tratamentoDoPontoExistente } from "./tratamento.js";
import { sha256 } from "./campos.js";
import { inspectDay, sourceSignature, recordSignature } from "../../../src/domains/ponto-eletronico/conferencia.js";
import { prepareAttendanceReview } from "../../attendance-review.js";
import { applyAttendanceCommand } from "../../attendance-command.js";
import { SCHEDULE_44 } from "../../../src/domains/rh/work-schedule.js";

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });
const options = { de: "2026-11-06", ate: "2026-11-06", geradoEm: "2026-11-06T20:30:00.000Z" };
const python = process.env.PONTO_INTEGRACAO_PYTHON;
const helper = fileURLToPath(new URL("../../../scripts/ponto-assinatura/worker-integracao.test-helper.py", import.meta.url));
let child, services, workerUrl, token, closed;

async function scenario({ multiobra = false, legacy = false, aberta = false } = {}) {
  const dados = DADOS_BASE();
  dados.employees[0].name = "PESSOA SINTETICA - ENSAIO SEM VALIDADE OFICIAL";
  dados.employees[0].workSchedules = [{ code: SCHEDULE_44, effectiveFrom: "2026-11-01" }];
  const s = await criarServidor({ dados });
  s.relogioServidor = Date.parse("2026-11-06T10:00:00.000Z");
  expect((await s.admin("ponto-estabelecimento-salvar", { estabelecimento: {
    id: s.estabelecimentoA, nome: "EMPREGADOR SINTETICO - SOMENTE ENSAIO", tipoInscricao: "cnpj",
    numeroInscricao: "11222333000181", timezone: "America/Bahia",
  } })).status).toBe(200);
  const a = await criarAparelho(s), b = multiobra ? await criarAparelho(s, { obraId: "obra-b" }) : a;
  for (const ap of new Set([a, b])) await sincronizarCadastro({ armazem: ap.armazem, api: ap.api, monotonico: ap.monotonico });
  const capture = async (ap, stamp, offline) => {
    ap.online = !offline;
    const ms = Date.parse(stamp);
    return ap.bater({
      // Relógio controlado do ensaio, não evidência de HLB real.
      horaCaptura: { marcadoEmMs: ms, relogioParedeMs: ms, horaConfiavel: true, relogioAlterado: false, fonteHora: "SIMULACAO_LOCAL" },
      ...(legacy ? {} : { modoCaptura: { versaoCaptura: 1, offline } }),
    });
  };
  const entrada = await capture(a, "2026-11-06T10:00:17.000Z", true);
  const saida = aberta ? null : await capture(b, "2026-11-06T19:00:23.000Z", true);
  const before = JSON.stringify([entrada, saida]);
  s.relogioServidor = Date.parse("2026-11-06T20:00:00.000Z");
  for (const ap of new Set([a, b])) { ap.online = true; await enviarPendentes({ armazem: ap.armazem, api: ap.api }); }
  expect(JSON.stringify([entrada, saida])).toBe(before);
  const config = {
    rep: { inpi: "5120269999999", desenvolvedor: { tipo: "cnpj", numero: "11222333000181" } },
    ptrp: { nome: "PTRP SINTETICO", versao: "0.1.0", desenvolvedor: { tipo: "cnpj", numero: "11222333000181", nome: "DESENVOLVEDOR SINTETICO", email: "teste@example.invalid" } },
    locaisPorObra: { "obra-a": { endereco: "OBRA A SINTETICA" }, "obra-b": { endereco: "OBRA B SINTETICA" } },
  };
  const snapshot = await capturarSnapshotFiscal({ db: s.db, companyId: EMPRESA, estabelecimentoId: s.estabelecimentoA, config });
  // This fixture exercises the pre-023 type-7 path. Real transitions are covered in historico.pglite.test.js.
  snapshot.historicoFiscal = { disponivel: true, administrativos: [], transicao: {
    company_id: EMPRESA, estabelecimento_id: s.estabelecimentoA, ultimo_nsr_anterior: 0,
    hash_anterior: "0".repeat(64), batidas_anteriores: 0, legados_anteriores: 0, lacuna_anterior: false,
  } };
  snapshot.employees = dados.employees;
  if (aberta) return { s, a, b, entrada, saida, capture, snapshot };
  const events = snapshot.eventos.map(e => ({ eventId: e.event_id, employeeId: e.employee_id, obraId: e.obra_id,
    marcadoEm: e.marcado_em_texto, tipoRegistro: e.tipo_registro, horaConfiavel: e.hora_confiavel, relogioAlterado: e.relogio_alterado, metodo: e.metodo }));
  const day = inspectDay(events, dados.employees[0], options.de);
  const command = { date: options.de, employeeId: "e1", sourceSignature: sourceSignature(events), scheduleSignature: JSON.stringify(day.schedule),
    expectedRecord: recordSignature(null), clocks: day.clocks, breakMode: "schedule", selectedObraId: "obra-a", status: "P", reason: "Ensaio sintetico de conferencia e multiobra" };
  const reviewed = prepareAttendanceReview(dados, { id: "rh-sintetico", role: "rh" }, command, options.geradoEm, events);
  expect(reviewed.ok, reviewed.error).toBe(true);
  dados.attendance = { e1: { [options.de]: reviewed.record } };
  snapshot.dadosPonto = dados;
  return { s, a, b, entrada, saida, capture, snapshot, reviewed, command, events };
}

describe.skipIf(!python)("REP-P integrado local: coletor lógico, ARP, RH, exportação e worker HTTP", () => {
  beforeAll(async () => {
    token = randomBytes(32).toString("hex");
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("PONTO_")));
    child = spawn(python, [helper], { windowsHide: true, env: { ...env, PONTO_INTEGRACAO_TOKEN: token }, stdio: ["pipe", "pipe", "pipe"] });
    closed = new Promise(resolve => child.once("close", resolve));
    let output = "";
    workerUrl = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { child.kill(); reject(Error("WORKER_TESTE_NAO_INICIOU")); }, 20000);
      child.once("error", error => { clearTimeout(timer); reject(error); });
      child.once("exit", code => { clearTimeout(timer); reject(Error("WORKER_TESTE_ENCERROU_" + code)); });
      child.stdout.on("data", data => {
        output += data.toString();
        if (output.includes("\n")) {
          clearTimeout(timer);
          try { const ready = JSON.parse(output.split("\n")[0]); if (!ready.sintetico || !/^http:\/\/127\.0\.0\.1:\d+$/.test(ready.url)) throw Error("WORKER_NAO_ISOLADO"); resolve(ready.url); }
          catch (error) { child.kill(); reject(error); }
        }
      });
      child.stderr.on("data", () => {}); // Nunca encaminhar configuração/segredos a logs.
    });
    services = criarServicosAssinaturaHttp({ ambiente: { NODE_ENV: "test", PONTO_FISCAL_WORKER_LOCAL: "1",
      PONTO_FISCAL_WORKER_URL: workerUrl, PONTO_FISCAL_WORKER_TOKEN: token } });
  });
  afterAll(async () => {
    if (!child) return;
    const timer = setTimeout(() => child.kill(), 5000);
    if (!child.stdin.writableEnded) child.stdin.end("\n");
    await closed;
    clearTimeout(timer);
  });

  it("sexta 07h–16h: conserva dois eventos, NSR, 480 minutos e AEJ O/P/P/O; assina somente como teste", async () => {
    const f = await scenario(), original = JSON.stringify(f.snapshot.eventos);
    expect(f.reviewed.record).toMatchObject({ workedMinutes: 480, entrada: "07:00", saida: "16:00", intervaloSaida: "", intervaloRetorno: "" });
    expect(f.reviewed.record.pontoReview.eventIds.sort()).toEqual([f.entrada.eventId, f.saida.eventId].sort());
    expect(f.snapshot.registros.map(r => Number(r.nsr))).toEqual([1, 2]);
    expect((await auditarSnapshot(f.snapshot)).integridadeValida).toBe(true);
    const afd = await exportarSnapshot(f.snapshot, { ...options, tipo: "afd" });
    const aej = await exportarSnapshot(f.snapshot, { ...options, tipo: "aej" });
    expect(afd.arquivo.validacaoEstrutural.ok).toBe(true);
    expect(aej.arquivo.validacaoEstrutural.ok).toBe(true);
    expect(tratamentoDoPontoExistente(f.snapshot, f.snapshot.dadosPonto, options).marcacoes.map(m => m.fonte)).toEqual(["O", "P", "P", "O"]);
    const signed = await services.assinarEValidar({ bytes: afd.arquivo.bytes, padrao: "CAdES detached", desenvolvedor: f.snapshot.config.rep.desenvolvedor });
    expect(signed.verificacao).toMatchObject({ integridade: true, confiavel: true, icpBrasil: false, entradaSha256: sha256(afd.arquivo.bytes), saidaSha256: sha256(signed.bytes) });
    expect(JSON.stringify(f.snapshot.eventos)).toBe(original);
  });

  it("PDF real via HTTP: certificado sintético não libera emissão oficial nem gravação no cofre", async () => {
    const f = await scenario();
    const args = { ...options, tipo: "comprovante", eventId: f.entrada.eventId };
    await expect(emitirDocumentoFiscal(f.snapshot, args, services)).rejects.toThrow("FORMALIZACAO_FISCAL_PENDENTE");
    const evidence = { sha256: "a".repeat(64), responsavel: "SOMENTE FIXTURE", conferidoEm: options.geradoEm };
    f.snapshot.config.registroInpi = { ...evidence, numero: f.snapshot.config.rep.inpi };
    f.snapshot.config.atestadoTecnico = evidence;
    f.snapshot.config.evidencias = { acessoTrabalhador: evidence, horaLegal: evidence, armazenamento: evidence, coletor: evidence };
    await expect(emitirDocumentoFiscal(f.snapshot, args, services)).rejects.toThrow("ASSINATURA_NAO_VALIDADA");
    const result = await exportarSnapshot(f.snapshot, args);
    const pdf = await services.renderizarPdf(result.comprovante);
    const signed = await services.assinarEValidar({ bytes: pdf, padrao: "PAdES", desenvolvedor: f.snapshot.config.rep.desenvolvedor });
    expect(signed.bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(signed.verificacao).toMatchObject({ integridade: true, documentoInteiro: true, icpBrasil: false });
    await expect(services.recibos("salvar", { companyId: EMPRESA, base64: signed.bytes.toString("base64"), manifesto: {} })).rejects.toThrow("WORKER_FISCAL_REPROVOU_OPERACAO");
    expect(await services.recibos("obter", { companyId: EMPRESA, eventId: f.entrada.eventId })).toEqual({ arquivo: null });
    const forbidden = await fetch(workerUrl + "/renderizar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: result.comprovante.fields }) });
    expect(forbidden.status).toBe(403);
  });

  it("entrada com jornada aberta chega ao assinador real, mas certificado sintético não libera recibo oficial", async () => {
    // Registrar somente a entrada no banco real de teste. O snapshot ordena
    // eventos por UUID e registros por NSR; cortar [0] de ambos não preserva vínculos.
    const f = await scenario({ aberta: true }), snapshot = f.snapshot;
    expect(snapshot.eventos).toHaveLength(1); expect(snapshot.registros).toHaveLength(1);
    expect(snapshot.eventos[0].event_id).toBe(f.entrada.eventId);
    expect(snapshot.registros[0].event_id).toBe(f.entrada.eventId);
    const evidence = { sha256: "a".repeat(64), responsavel: "FIXTURE APENAS", conferidoEm: options.geradoEm };
    snapshot.config.registroInpi = { ...evidence, numero: snapshot.config.rep.inpi };
    snapshot.config.atestadoTecnico = evidence;
    snapshot.config.evidencias = { acessoTrabalhador: evidence, horaLegal: evidence, armazenamento: evidence, coletor: evidence };
    const before = JSON.stringify(snapshot);
    const audit = await auditarSnapshot(snapshot);
    expect(audit.integridadeValida, JSON.stringify(audit.pendencias)).toBe(true);
    expect(audit.aptoParaGeracao.aej).toBe(false);
    await expect(emitirDocumentoFiscal(snapshot, { ...options, tipo: "comprovante", eventId: f.entrada.eventId }, services)).rejects.toThrow("ASSINATURA_NAO_VALIDADA");
    expect(await services.recibos("obter", { companyId: EMPRESA, eventId: f.entrada.eventId })).toEqual({ arquivo: null });
    expect(JSON.stringify(snapshot)).toBe(before);
  });

  it("integração automática de duas batidas preserva eventIds, pagamentos e idempotência até o AEJ", async () => {
    const f = await scenario();
    const data = { ...f.snapshot.dadosPonto, attendance: {}, payments: [{ id: "pagamento-sintetico-intocavel", amount: 100 }] };
    const command = { action: "attendance-sync-punches", automatic: true, operationId: "20000000-0000-4000-8000-000000000099", startsOn: options.de, endsOn: options.ate };
    const user = { id: "u-admin", role: "admin" };
    const result = applyAttendanceCommand(data, user, command, options.geradoEm, f.events);
    expect(result.ok, result.error).toBe(true);
    expect(result.data.attendance.e1[options.de]).toMatchObject({ workedMinutes: 480, pontoReview: { automatic: true, adjusted: false } });
    expect(result.data.attendance.e1[options.de].pontoReview.eventIds.sort()).toEqual([f.entrada.eventId, f.saida.eventId].sort());
    expect(result.data.payments).toEqual(data.payments);
    expect(applyAttendanceCommand(result.data, user, command, options.geradoEm, f.events).idempotent).toBe(true);
    const aej = await exportarSnapshot({ ...f.snapshot, dadosPonto: result.data }, { ...options, tipo: "aej" });
    expect(aej.arquivo.validacaoEstrutural.ok).toBe(true);
  });

  it("multiobra preserva a obra de cada batida e retentativa não duplica; chegada tardia invalida conferência", async () => {
    const f = await scenario({ multiobra: true });
    expect(new Set(f.snapshot.eventos.map(e => e.obra_id))).toEqual(new Set(["obra-a", "obra-b"]));
    const result = await exportarSnapshot(f.snapshot, { ...options, tipo: "aej" });
    expect(result.arquivo.validacaoEstrutural.ok).toBe(true);
    const retry = await f.a.api("ponto-enviar-marcacoes", { eventos: [f.entrada] });
    expect(retry.resultados[0]).toMatchObject({ status: "ja_registrado", nsr: 1 });
    const late = await f.capture(f.a, "2026-11-06T17:00:00.000Z", true);
    f.a.online = true;
    await enviarPendentes({ armazem: f.a.armazem, api: f.a.api });
    const next = await capturarSnapshotFiscal({ db: f.s.db, companyId: EMPRESA, estabelecimentoId: f.s.estabelecimentoA, config: f.snapshot.config });
    expect(next.registros.find(r => r.event_id === late.eventId).nsr).toBe(3);
    next.dadosPonto = f.snapshot.dadosPonto;
    await expect(exportarSnapshot(next, { ...options, tipo: "aej" })).rejects.toThrow("CONFERENCIA_DESATUALIZADA");
    expect((await auditarSnapshot(next)).integridadeValida).toBe(true);
    expect(next.eventos.filter(e => [f.entrada.eventId, f.saida.eventId].includes(e.event_id)).map(e => e.local_hash).sort())
      .toEqual(f.snapshot.eventos.map(e => e.local_hash).sort());
  });

  it("backup/restauração local da ARP conserva eventos, NSR, hashes e bytes do AFD", async () => {
    const f = await scenario(), original = await exportarSnapshot(f.snapshot, { ...options, tipo: "afd" });
    const dump = await f.s.pg.dumpDataDir();
    const restored = new PGlite({ loadDataDir: dump, extensions: { pgcrypto } });
    try {
      const snapshot = await capturarSnapshotFiscal({ db: camadaSupabase(restored), companyId: EMPRESA, estabelecimentoId: f.s.estabelecimentoA, config: f.snapshot.config });
      // Mesmo estado inicial sintetico da fixture pre-023; nao e prova de transicao real.
      snapshot.historicoFiscal = structuredClone(f.snapshot.historicoFiscal);
      expect(snapshot.eventos).toEqual(f.snapshot.eventos);
      expect(snapshot.registros).toEqual(f.snapshot.registros);
      expect((await auditarSnapshot(snapshot)).integridadeValida).toBe(true);
      const output = await exportarSnapshot(snapshot, { ...options, tipo: "afd" });
      expect(output.arquivo.bytes.equals(original.arquivo.bytes)).toBe(true);
    } finally { await restored.close(); }
  });

  it("legado sem modo de captura permanece íntegro e bloqueado, sem inventar modo online/offline", async () => {
    const f = await scenario({ legacy: true }), original = JSON.stringify(f.snapshot.eventos);
    const audit = await auditarSnapshot(f.snapshot);
    expect(audit.integridadeValida).toBe(true);
    expect(audit.pendencias.filter(p => p.codigo === "MODO_CAPTURA_NAO_REGISTRADO")).toHaveLength(2);
    await expect(exportarSnapshot(f.snapshot, { ...options, tipo: "afd" })).rejects.toThrow("DADOS_FISCAIS_PENDENTES");
    expect(JSON.stringify(f.snapshot.eventos)).toBe(original);
  });

  it("acesso individual por HTTP: rotação e revogação invalidam o token sem expor acervo alheio", async () => {
    const a = await services.recibos("acesso", { companyId: "ensaio-acesso", employeeId: "pessoa-a" });
    const b = await services.recibos("acesso", { companyId: "ensaio-acesso", employeeId: "pessoa-b" });
    expect(a.token).not.toBe(b.token);
    await expect(services.recibos("consultar", { companyId: "outra-empresa", prova: a.token })).rejects.toThrow("WORKER_FISCAL_REPROVOU_OPERACAO");
    const rotated = await services.recibos("acesso", { companyId: "ensaio-acesso", employeeId: "pessoa-a" });
    await expect(services.recibos("consultar", { companyId: "ensaio-acesso", prova: a.token })).rejects.toThrow("WORKER_FISCAL_REPROVOU_OPERACAO");
    await services.recibos("revogar", { companyId: "ensaio-acesso", employeeId: "pessoa-a" });
    await expect(services.recibos("consultar", { companyId: "ensaio-acesso", prova: rotated.token })).rejects.toThrow("WORKER_FISCAL_REPROVOU_OPERACAO");
    // O cofre está vazio porque certificado sintético não autoriza ingestão.
    expect(await services.recibos("consultar", { companyId: "ensaio-acesso", prova: b.token })).toEqual({ comprovantes: [], proximo: null });
  });

  it("indisponibilidade real do worker local impede emissão, preservando a ARP", async () => {
    const f = await scenario(), original = JSON.stringify(f.snapshot);
    child.stdin.end("\n");
    await closed;
    const afd = await exportarSnapshot(f.snapshot, { ...options, tipo: "afd" });
    await expect(services.assinarEValidar({ bytes: afd.arquivo.bytes, padrao: "CAdES detached", desenvolvedor: f.snapshot.config.rep.desenvolvedor }))
      .rejects.toThrow("SERVICO_ASSINATURA_INDISPONIVEL");
    expect(JSON.stringify(f.snapshot)).toBe(original);
    expect((await f.s.eventos()).length).toBe(2);
  });
});
