// @vitest-environment node
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { emitirDocumentoFiscal } from "./emissao.js";
import { sha256 } from "./campos.js";
import { describe, it, expect } from "vitest";
import { snapshotFixture, opts } from "./fixtures.test-helper.js";
import { auditarSnapshot } from "./auditoria.js";
import { avaliarProntidaoFiscal } from "./prontidao.js";
import { exportarSnapshot } from "./servico.js";
const evidence = { sha256: "a".repeat(64), responsavel: "FIXTURE SEM VALIDADE OFICIAL", conferidoEm: opts.geradoEm };
async function entrada() {
  const s = await snapshotFixture();
  s.eventos = s.eventos.slice(0, 1); s.registros = s.registros.slice(0, 1);
  s.contador = { ultimo_nsr: 1, ultimo_hash_fiscal: s.registros[0].fiscal_hash };
  Object.assign(s.dispositivos[0], { ultima_sequencia_local: 1, ultimo_hash_local: s.eventos[0].local_hash });
  delete s.config.tratamento;
  s.config.registroInpi = { ...evidence, numero: s.config.rep.inpi }; s.config.atestadoTecnico = evidence;
  s.config.evidencias = { acessoTrabalhador: evidence, horaLegal: evidence, armazenamento: evidence, coletor: evidence };
  return s;
}
async function ready(s, signer = true) { return avaliarProntidaoFiscal(s, await auditarSnapshot(s), { assinadorDisponivel: signer }); }
describe("contrato por documento: comprovante com jornada aberta", () => {
  it.each(['ausente', 'nulo'])('CNO/CAEPF opcionais (%s) não impedem preparar o comprovante', async modo => {
    const s = await entrada();
    s.config.locaisPorObra = { 'obra-sintetica': { endereco: 'LOCAL SINTETICO DE TESTE', ...(modo === 'nulo' ? { cno: null, caepf: null } : {}) } };
    const before = JSON.stringify(s);
    expect((await ready(s)).comprovantes.podeEmitir).toBe(true);
    const r = await exportarSnapshot(s, { tipo: 'comprovante', ...opts, eventId: s.eventos[0].event_id });
    expect(new Map(r.comprovante.fields).get('CNO / CAEPF')).toBe('Não informado');
    expect(JSON.stringify(s)).toBe(before);
  });
  it("mantém AEJ pendente e habilita somente preparação do comprovante com evidências completas", async () => {
    const s = await entrada(), before = JSON.stringify(s), r = await ready(s);
    expect(r.requisitos.find(i => i.codigo === "AEJ").status).toBe("pendente");
    expect(r.comprovantes).toMatchObject({ versao: 1, podeEmitir: true });
    expect(r.comprovantes.requisitos.map(i => i.codigo)).not.toContain("AEJ");
    expect(r.conforme).toBe(false); expect(JSON.stringify(s)).toBe(before);
  });
  it("emissão por evento aceita entrada sem saída/RH e mantém todas as barreiras de evidência", async () => {
    const s = await entrada(); s.config.locaisPorObra = { "obra-sintetica": { endereco: "LOCAL SINTETICO" } };
    const args = { tipo: "comprovante", ...opts, eventId: s.eventos[0].event_id };
    const signer = async ({ bytes, padrao }) => ({ bytes, verificacao: {
      padrao, integridade: true, confiavel: true, icpBrasil: true, documentoInteiro: true,
      desenvolvedorConferido: true, revogacao: "verificada", entradaSha256: sha256(bytes),
      saidaSha256: sha256(bytes), certificadoSha256: "b".repeat(64), validadoEm: opts.geradoEm } });
    // Dublê unitário explícito, não prova assinatura oficial.
    const services = { assinarEValidar: signer, renderizarPdf: async () => Buffer.from("%PDF-1.7\nSIMULACAO") };
    expect((await emitirDocumentoFiscal(s, args, services)).manifesto.eventId).toBe(args.eventId);
    delete s.config.evidencias.horaLegal;
    await expect(emitirDocumentoFiscal(s, args, services)).rejects.toThrow("EVIDENCIAS_COMPROVANTE_PENDENTES");
  });
  it.skipIf(!process.env.PONTO_INTEGRACAO_PYTHON).each([false, true])("JS -> processador Python -> cofre -> acesso individual sem RH (bloqueado=%s)", async bloqueado => {
    const s = await entrada();
    if (bloqueado) delete s.config.atestadoTecnico;
    const prontidao = await ready(s), e = s.eventos[0];
    const input = { resposta: { workerConectado: true, prontidao },
      origem: { eventId: e.event_id, employeeId: e.employee_id, nsr: 1, marcadoEm: e.marcado_em_texto, tipoEvento: "entrada" } };
    const script = fileURLToPath(new URL("../../../scripts/ponto-assinatura/comprovante-fluxo.test-helper.py", import.meta.url));
    const run = spawnSync(process.env.PONTO_INTEGRACAO_PYTHON, [script], { input: JSON.stringify(input), encoding: "utf8", timeout: 15000, windowsHide: true });
    expect(run.status, run.stderr).toBe(0);
    const result = JSON.parse(run.stdout);
    expect(result).toMatchObject({ simulacao: true, visiveis: bloqueado ? 0 : 1, pdfPersistido: !bloqueado, politicaInalterada: true });
    expect(result.calls.filter(c => c === "emitir")).toHaveLength(bloqueado ? 0 : 1);
    expect(prontidao.requisitos.find(i => i.codigo === "AEJ").status).toBe("pendente");
  });
  it.each(["INPI", "ATESTADO", "HLB", "ARP", "COLETOR", "ACESSO_TRABALHADOR", "ASSINATURA", "INTEGRIDADE", "AFD"])("preserva bloqueio %s sem depender do RH", async code => {
    const s = await entrada();
    if (code === "INPI") delete s.config.registroInpi;
    if (code === "ATESTADO") delete s.config.atestadoTecnico;
    const key = { HLB: "horaLegal", ARP: "armazenamento", COLETOR: "coletor", ACESSO_TRABALHADOR: "acessoTrabalhador" }[code];
    if (key) delete s.config.evidencias[key];
    if (code === "INTEGRIDADE") s.eventos[0].local_hash = "0".repeat(64);
    if (code === "AFD") s.historicoFiscal.transicao.lacuna_anterior = true;
    expect((await ready(s, code !== "ASSINATURA")).comprovantes.podeEmitir).toBe(false);
  });
});
