// @vitest-environment node
import { it, expect, vi } from "vitest";
import { verificarSQLCipher } from "./diagnostico-sqlcipher.js";
import { montarDiagnostico, secoesDoDiagnostico } from "../logica/diagnostico.js";

function cenario({ versao = "4.6.1 community", hmac = 1, erros = [], estrutura = [{ integrity_check: "ok" }], erro = new Error("file is not a database") } = {}) {
  const db = {
    getFirstAsync: vi.fn(async sql => sql === "PRAGMA cipher_version" ? { cipher_version: versao } : { cipher_use_hmac: hmac }),
    getAllAsync: vi.fn(async sql => sql === "PRAGMA cipher_integrity_check" ? erros : estrutura),
  };
  const outra = { getFirstAsync: vi.fn(async () => { if (erro) throw erro; return { total: 3 }; }), closeAsync: vi.fn(async () => {}) };
  const abrir = vi.fn(async () => outra);
  return { db, outra, abrir };
}
it("confere versão, integridade e recusa sem chave; fecha a conexão de teste", async () => {
  const { db, outra, abrir } = cenario();
  expect(await verificarSQLCipher(db, abrir)).toEqual({ versao: "4.6.1 community", integridade: "ok", semChave: "bloqueada" });
  expect(outra.closeAsync).toHaveBeenCalledOnce();
  expect(outra.getFirstAsync).toHaveBeenCalledWith("SELECT count(*) AS total FROM sqlite_master");
});
it("não aprova SQLite comum que ignora PRAGMAs desconhecidos", async () => {
  const { db, abrir } = cenario({ versao: null });
  expect(await verificarSQLCipher(db, abrir)).toEqual({ versao: null, integridade: "nao_verificada", semChave: "nao_verificada" });
  expect(db.getAllAsync).not.toHaveBeenCalled();
  expect(abrir).not.toHaveBeenCalled();
});
it("não confunde indisponibilidade com proteção criptográfica", async () => {
  const { db, abrir, outra } = cenario({ erro: new Error("SQLITE_BUSY segredo") });
  const r = await verificarSQLCipher(db, abrir);
  expect(r.semChave).toBe("nao_verificada");
  expect(JSON.stringify(r)).not.toContain("segredo");
  expect(outra.closeAsync).toHaveBeenCalledOnce();
});
it("identifica leitura sem chave permitida", async () => {
  const { db, abrir } = cenario({ erro: null });
  expect((await verificarSQLCipher(db, abrir)).semChave).toBe("permitida");
});
it.each([{ erros: [{ erro: "HMAC failure segredo" }] }, { estrutura: [{ integrity_check: "corrupt" }] }])("não aprova falha de integridade %j", async opcoes => {
  const { db, abrir } = cenario(opcoes);
  const r = await verificarSQLCipher(db, abrir);
  expect(r.integridade).toBe("falha");
  expect(JSON.stringify(r)).not.toContain("segredo");
});
it("HMAC desligado não produz integridade aprovada", async () => {
  const { db, abrir } = cenario({ hmac: 0 });
  expect((await verificarSQLCipher(db, abrir)).integridade).toBe("nao_verificada");
});
it("diagnóstico sinaliza ausência/falha e não inclui campos privados", () => {
  const itens = montarDiagnostico({ banco: { integridade: "falha", semChave: "permitida", chave: "segredo" } });
  const banco = secoesDoDiagnostico(itens).flatMap(s => s.itens).filter(i => ["SQLCipher", "Integridade do banco", "Leitura sem chave"].includes(i.rotulo));
  expect(banco).toHaveLength(3);
  expect(banco.every(i => i.atencao)).toBe(true);
  expect(JSON.stringify(itens)).not.toContain("segredo");
});
