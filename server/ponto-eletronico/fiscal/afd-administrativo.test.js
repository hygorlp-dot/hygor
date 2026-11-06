// @vitest-environment node
import { describe, expect, it } from "vitest";
import { gerarAfd, validarAfd, registroAfd } from "./afd.js";
import { crc16Kermit } from "./campos.js";
import { empregador, rep, CPF, opts, snapshotFixture } from "./fixtures.test-helper.js";
import { registrosAfdDoSnapshot } from "./servico.js";

const records = () => [
  { tipo: 2, nsr: 1, empregador, gravadoEm: opts.geradoEm, responsavelCpf: CPF, local: "LOCAL SINTETICO" },
  { tipo: 4, nsr: 2, antes: opts.geradoEm, depois: opts.geradoEm, responsavelCpf: CPF },
  { tipo: 5, nsr: 3, operacao: "I", gravadoEm: opts.geradoEm, cpf: CPF, nome: "PESSOA SINTETICA", responsavelCpf: CPF },
  { tipo: 6, nsr: 4, evento: "07", gravadoEm: opts.geradoEm },
];
const file = () => gerarAfd({ empregador, rep, registros: records(), de: "2026-11-05", ate: "2026-11-05", geradoEm: opts.geradoEm }).bytes;
function change(bytes, row, start, end, value, crc = true) {
  const lines = bytes.toString("latin1").split("\r\n");
  let line = lines[row].slice(0, start) + value + lines[row].slice(end);
  if (crc) line = line.slice(0, -4) + crc16Kermit(line.slice(0, -4));
  lines[row] = line;
  return Buffer.from(lines.join("\r\n"), "latin1");
}

describe("validação independente dos registros administrativos AFD", () => {
  it("aceita os campos dos tipos 2/4/5/6 com CRC e referências sintéticas válidas", () => {
    expect(validarAfd(file())).toMatchObject({ ok: true, assinaturaVerificada: false });
  });
  it.each([
    [1, 34, 48, "00000000000   ", true],
    [1, 48, 49, "9", true],
    [1, 77, 227, " ".repeat(150), true],
    [2, 10, 34, "2026-99-05T07:00:00-0300", true],
    [2, 58, 69, "00000000000", true],
    [3, 34, 35, "X", true],
    [3, 35, 47, "00000000000 ", true],
    [3, 47, 99, " ".repeat(52), true],
    [3, 103, 114, "00000000000", true],
    [4, 34, 36, "01", false],
    [4, 10, 34, "2026-99-05T07:00:00-0300", false],
  ])("rejeita dado inválido no registro %s mesmo com CRC recalculado", (row, start, end, value, crc) => {
    expect(validarAfd(change(file(), row, start, end, value, crc)).ok).toBe(false);
  });
  it("não certifica estruturalmente cadeia mista que o gerador ainda não suporta", async () => {
    const s = await snapshotFixture();
    const lines = gerarAfd({ empregador, rep, registros: registrosAfdDoSnapshot(s), ...opts }).bytes.toString("latin1").split("\r\n");
    lines.splice(5, 0, registroAfd({ tipo: 6, nsr: 5, evento: "07", gravadoEm: "2026-11-04T20:00:00Z" }, empregador.timezone).linha);
    lines[6] = "999999999" + [0, 0, 0, 0, 1, 4].map(n => String(n).padEnd(9, " ")).join("") + "9";
    expect(validarAfd(Buffer.from(lines.join("\r\n"), "latin1")).erros).toContain("CADEIA_AFD_MISTA_REQUER_VALIDACAO");
  });
});
