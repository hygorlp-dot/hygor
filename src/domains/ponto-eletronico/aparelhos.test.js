import { describe, expect, it } from "vitest";
import { avisoAoDesativar, filaDoAparelho, resumoDaFila } from "./aparelhos.js";

const aparelho = fila => ({ nome: "Portaria", aparelho: fila === undefined ? { modelo: "S25" } : { modelo: "S25", fila } });

describe("fila informada pelo aparelho de ponto", () => {
  it("aplicativo antigo não informa a fila: a tela diz isso e a desativação manda conferir no aparelho", () => {
    expect(filaDoAparelho(aparelho())).toBeNull();
    expect(resumoDaFila(aparelho())).toMatchObject({ alerta: false, texto: expect.stringContaining("não informada") });
    expect(avisoAoDesativar(aparelho())).toMatch(/confira nele, em Sincronização/);
  });

  it("fila vazia: sem alerta e a desativação é tranquila", () => {
    const d = aparelho({ pendentes: 0, fotos: 0, arquivadasSemEnvio: 0, em: "2026-12-15T12:00:00.000Z" });
    expect(resumoDaFila(d)).toEqual({ texto: "Fila do aparelho: vazia.", alerta: false, arquivadas: "" });
    expect(avisoAoDesativar(d)).toMatch(/fila dele estava vazia/);
    expect(avisoAoDesativar(d)).not.toMatch(/ATENÇÃO/);
  });

  it("batidas na fila: alerta, com plural correto, e a desativação avisa que elas ficam presas", () => {
    const uma = aparelho({ pendentes: 1, fotos: 2 });
    expect(resumoDaFila(uma)).toMatchObject({ texto: "Fila do aparelho: 1 batida e 2 fotos a enviar.", alerta: true });
    expect(avisoAoDesativar(uma)).toMatch(/1 batida ainda não enviada.*ela fica presa/);
    expect(avisoAoDesativar(aparelho({ pendentes: 30 }))).toMatch(/30 batidas ainda não enviadas.*elas ficam presas/);
    // Só fotos pendentes não é alerta de batida presa.
    expect(resumoDaFila(aparelho({ pendentes: 0, fotos: 3 }))).toMatchObject({ texto: "Fila do aparelho: 3 fotos a enviar.", alerta: false });
  });

  it("batidas arquivadas de um vínculo anterior aparecem e viram alerta", () => {
    const r = resumoDaFila(aparelho({ pendentes: 0, fotos: 0, arquivadasSemEnvio: 2 }));
    expect(r.alerta).toBe(true);
    expect(r.arquivadas).toMatch(/2 batidas arquivadas sem envio/);
  });

  it("valores inválidos viram zero, nunca texto quebrado", () => {
    expect(filaDoAparelho(aparelho({ pendentes: "x", fotos: -3, arquivadasSemEnvio: null }))).toMatchObject({ pendentes: 0, fotos: 0, arquivadas: 0 });
  });
});
