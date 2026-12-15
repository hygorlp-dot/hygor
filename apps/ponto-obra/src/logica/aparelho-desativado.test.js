import { describe, expect, it } from "vitest";
import { registroDeArquivamento, telaAparelhoDesativado, totalArquivadoSemEnvio } from "./aparelho-desativado.js";

describe("aparelho desativado com batidas não enviadas", () => {
  it("sem pendência: não pede confirmação nem assusta", () => {
    const t = telaAparelhoDesativado(0);
    expect(t.confirmacao).toBeNull();
    expect(t.texto).toMatch(/já foram enviadas/);
  });

  it("com pendência: diz que o MARCELL não aceita mais e exige confirmação para arquivar", () => {
    const uma = telaAparelhoDesativado(1);
    expect(uma.texto).toMatch(/1 batida que não foi enviada/);
    expect(uma.texto).toMatch(/não aceita mais envios deste aparelho/);
    expect(uma.confirmacao.titulo).toBe("Arquivar 1 batida sem envio?");
    const varias = telaAparelhoDesativado(30);
    expect(varias.texto).toMatch(/30 batidas que não foram enviadas/);
    expect(varias.confirmacao.mensagem).toMatch(/não são enviadas sozinhas/);
    // Nunca promete que as batidas "continuam guardadas" como se fossem chegar ao MARCELL.
    expect(varias.texto + varias.confirmacao.mensagem).not.toMatch(/serão enviadas|será enviada/);
  });

  it("o arquivamento fica registrado e soma entre pareamentos; sem pendência nada é registrado", () => {
    const a = registroDeArquivamento(null, { pendentes: 30, fotos: 12, dispositivoId: "d1", em: "2026-12-15T12:00:00.000Z" });
    expect(a).toEqual([{ pendentes: 30, fotos: 12, dispositivoId: "d1", em: "2026-12-15T12:00:00.000Z" }]);
    const b = registroDeArquivamento(a, { pendentes: 2, fotos: 0, dispositivoId: "d2", em: "2026-12-16T12:00:00.000Z" });
    expect(totalArquivadoSemEnvio(b)).toBe(32);
    expect(registroDeArquivamento(b, { pendentes: 0, fotos: 0, dispositivoId: "d3", em: "x" })).toEqual(b);
    expect(totalArquivadoSemEnvio(undefined)).toBe(0);
  });
});
