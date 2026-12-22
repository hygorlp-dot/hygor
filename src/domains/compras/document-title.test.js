// CMP-VOBI • RF01 (título) e RF05 (texto pesquisável) no nível de domínio.
// O módulo é carregado sob demanda para cada teste falhar sozinho, com a
// mensagem do contrato, enquanto document-title.js não existir.
import { describe, expect, it } from "vitest";
import {
  baseSc0002, descricaoMaterial, pedidoPlacaAcm, SC_0002_NUMERO, SC_0002_TITULO, solicitacaoSc0002, TOTAL_ITENS,
} from "./test-fixtures/sc-0002-31x5.js";

// Caminho em variável: o import-analysis do Vite não derruba a suíte inteira
// enquanto o arquivo do contrato ainda não existe.
const CAMINHO = "./document-title.js";
const modulo = () => import(/* @vite-ignore */ CAMINHO);
const ERRO_TITULO = "Título: informe um texto com até 120 caracteres.";

// Normalização da consulta igual à do contrato: sem acento, caixa baixa; um
// termo com hífen ou espaço também é procurado sem eles (códigos).
const semAcento = valor => String(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const acha = (texto, consulta) => semAcento(consulta).trim().split(/\s+/).every(termo =>
  texto.includes(termo) || texto.includes(termo.replace(/[-\s]/g, "")))
  || texto.includes(semAcento(consulta).replace(/[-\s]/g, ""));

describe("RF01 • normalizarTituloDocumento", () => {
  it("mantém undefined, apara espaços e aceita texto vazio", async () => {
    const { normalizarTituloDocumento } = await modulo();
    expect(normalizarTituloDocumento(undefined)).toBeUndefined();
    expect(normalizarTituloDocumento("  Complementos hidráulicos  ")).toBe(SC_0002_TITULO);
    expect(normalizarTituloDocumento("")).toBe("");
    expect(normalizarTituloDocumento("   ")).toBe("");
    expect(normalizarTituloDocumento("x".repeat(120))).toBe("x".repeat(120));
  });

  it("recusa texto com mais de 120 caracteres e valor que não é texto", async () => {
    const { normalizarTituloDocumento } = await modulo();
    for (const invalido of ["x".repeat(121), 42, {}, ["Título"]]) {
      expect(() => normalizarTituloDocumento(invalido)).toThrow(ERRO_TITULO);
    }
  });
});

describe("RF01 • tituloExibido", () => {
  it("usa o título gravado quando existe", async () => {
    const { tituloExibido } = await modulo();
    expect(tituloExibido(solicitacaoSc0002())).toBe(SC_0002_TITULO);
  });

  it("deriva da primeira descrição sem gravar no documento", async () => {
    const { tituloExibido } = await modulo();
    const doc = {
      numero: "SC-0009",
      itens: [{ descricaoRef: "Cimento" }, { descricaoRef: "Areia" }, { descricaoRef: "Brita" }, { descricaoRef: "Cal" }, { descricaoRef: "Aço" }],
    };
    const antes = JSON.stringify(doc);
    expect(tituloExibido(doc)).toBe("Cimento e mais 4 itens");
    expect(JSON.stringify(doc)).toBe(antes);
    expect(doc).not.toHaveProperty("titulo");
    expect(tituloExibido({ numero: "SC-0010", itens: [{ descricaoRef: "Cimento" }, { descricaoRef: "Areia" }] })).toBe("Cimento e mais 1 item");
  });

  it("SC-0002 sem título não junta as 31 descrições", async () => {
    const { tituloExibido } = await modulo();
    const { titulo, ...semTitulo } = solicitacaoSc0002();
    const exibido = tituloExibido(semTitulo);
    expect(exibido).toBe("Insumo 0 e mais 30 itens");
    expect(exibido).not.toContain(descricaoMaterial(TOTAL_ITENS - 1));
  });

  it("sem descrição mostra o código e a quantidade de itens", async () => {
    const { tituloExibido } = await modulo();
    expect(tituloExibido({ numero: "SC-0003", itens: [{}, {}, {}] })).toBe("SC-0003 · 3 itens");
  });
});

describe("RF05 • textoPesquisavelDocumento", () => {
  const textoDaSc = async () => {
    const { textoPesquisavelDocumento } = await modulo();
    const data = baseSc0002();
    const sc = { ...data.solicitacoesCompra[0], obra: data.obras[0].name };
    return textoPesquisavelDocumento(sc, SC_0002_NUMERO);
  };

  it("acha a SC-0002 pelo código com e sem hífen e pelo número", async () => {
    const texto = await textoDaSc();
    expect(typeof texto).toBe("string");
    for (const consulta of ["SC-0002", "SC0002", "sc 0002", "0002"]) expect(acha(texto, consulta), consulta).toBe(true);
    expect(acha(texto, "SC-0003")).toBe(false);
  });

  it("acha pelo título sem acento e pelo 31º material", async () => {
    const texto = await textoDaSc();
    expect(acha(texto, "complementos hidraulicos")).toBe(true);
    expect(acha(texto, "Complementos Hidráulicos")).toBe(true);
    expect(acha(texto, descricaoMaterial(TOTAL_ITENS - 1))).toBe(true);
    expect(acha(texto, "MAT-31")).toBe(true);
  });

  it("devolve texto normalizado: sem acento, caixa baixa e código sem hífen", async () => {
    const texto = await textoDaSc();
    expect(texto).toBe(semAcento(texto));
    expect(texto).toContain("sc0002");
    expect(texto).not.toMatch(/[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/);
  });

  it("acha o PC-0001 pelo código e pelo material Placa ACM", async () => {
    const { textoPesquisavelDocumento } = await modulo();
    const texto = textoPesquisavelDocumento({ ...pedidoPlacaAcm(), fornecedor: "Casa Beta Materiais" }, "PC-0001");
    for (const consulta of ["PC-0001", "PC0001", "0001", "Placa ACM", "placa acm", "fachada ventilada"]) {
      expect(acha(texto, consulta), consulta).toBe(true);
    }
    expect(acha(texto, "SC-0002")).toBe(false);
  });

  it("usa o código exibido mesmo quando o documento não tem número gravado", async () => {
    const { textoPesquisavelDocumento } = await modulo();
    const { numero, ...semNumero } = solicitacaoSc0002();
    const antes = JSON.stringify(semNumero);
    const texto = textoPesquisavelDocumento(semNumero, "SC-0002");
    expect(acha(texto, "SC0002")).toBe(true);
    expect(JSON.stringify(semNumero)).toBe(antes);
  });
});
