import { describe, expect, it } from "vitest";
import { normalizeData } from "./domains/data/normalize-data.js";
import { APP_SCHEMA_VERSION } from "./domains/data/record-schema";

// O normalizador saiu de LegacyApp.jsx em 14/12/2026; este contrato agora
// exercita a função em vez de procurar trechos no código-fonte.
describe("contrato do normalizador legado", () => {
  it("não substitui uma data histórica ausente pela data atual", () => {
    const d = normalizeData({
      medicoesObra: [{ id: "mo1", obraId: "o1" }],
      medicoesTerc: [{ id: "mt1", obraId: "o1", tercId: "t1" }],
      caixaObra: [{ id: "c1", obraId: "o1" }],
    });
    expect(d.medicoesObra[0].data).toBe("");
    expect(d.medicoesObra[0].dataMedicao).toBe("");
    expect(d.medicoesTerc[0].data).toBe("");
    expect(d.caixaObra[0].data).toBe("");
    // A finalização pelo schema abre uma pendência para cada medição sem data.
    expect(d.qualidadeDados).toEqual(expect.arrayContaining([
      expect.objectContaining({ tipo: "data_efetiva_ausente", colecao: "medicoesObra", registroId: "mo1" }),
      expect.objectContaining({ tipo: "data_efetiva_ausente", colecao: "medicoesTerc", registroId: "mt1" }),
    ]));
  });

  it("finaliza o snapshot pelo schema versionado e pela fila de qualidade", () => {
    const fila = [{ id: "q1", tipo: "pendencia" }];
    const d = normalizeData({ qualidadeDados: fila });
    expect(d.qualidadeDados).toEqual(fila);
    expect(normalizeData({ qualidadeDados: "x" }).qualidadeDados).toEqual([]);
    expect(d.schemaVersion).toBe(APP_SCHEMA_VERSION);
  });

  it("preserva metadados server-side dos agregados financeiros versionados", () => {
    const meta = { _rowVersion: 7, serverOnly: "preservar" };
    const listas = ["outrasDesp", "despesasEmpresa", "pedidos", "notasFiscais", "caixaObra", "solicitacoesCompra", "cotacoes", "movEstoque"];
    const d = normalizeData(Object.fromEntries(listas.map(k => [k, [{ id: `${k}-1`, obraId: "o1", ...meta }]])));
    for (const k of listas) {
      expect(d[k][0], k).toMatchObject({ id: `${k}-1`, ...meta });
    }
  });
});
