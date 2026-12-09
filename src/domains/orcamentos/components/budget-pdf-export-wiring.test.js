import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

// Crítica Impeccable das exportações (30/09/2026): o PDF do orçamento tinha
// perdido símbolos numa conversão de codificação - a fórmula do BDI saía
// "(1 + L)  (1  I) ]  1" (sem ÷ e −), a área "260.36 m" e o custo "/m" (sem
// ²). Fórmula de BDI errada num documento entregue ao cliente é erro técnico,
// não só visual.
const source = readFileSync(resolve(process.cwd(), "src/domains/orcamentos/components/OrcamentoView.jsx"), "utf8");
const inicio = source.indexOf("const exportPDF = () => {");
const trecho = source.slice(inicio, source.indexOf("const exportPDFSapatas", inicio));

it("a fórmula do BDI no PDF mantém divisão e subtração (Acórdão 2622/2013)", () => {
  expect(inicio).toBeGreaterThan(0);
  expect(trecho).toContain("× (1 + DF) × (1 + L) ÷ (1 − I) ] − 1");
});

it("área e custo por área saem em metro quadrado", () => {
  expect(trecho).toContain('" m²"');
  expect(trecho).toContain("/m²</td>");
  expect(trecho).not.toMatch(/\/m<\/td>/);
});

it("documento entregável: paginação, resumo por etapa e assinaturas", () => {
  expect(trecho).toContain('"Página " counter(page) " de " counter(pages)');
  expect(trecho).toContain("Resumo por etapa");
  expect(trecho).toContain('<section class="assinaturas" data-budget-section="signatures">');
  expect(trecho).toContain("Responsável técnico");
});

it("cliente e local vêm da obra quando o orçamento não os tem", () => {
  expect(trecho).toContain("textoOu(orc.cliente, obraDoOrc?.cliente, obraDoOrc?.client)");
  expect(trecho).toContain("textoOu(orc.local, obraDoOrc?.address, obraDoOrc?.endereco)");
});

it("o botão de impressão não flutua sobre o cabeçalho do documento", () => {
  expect(trecho).toContain('<div class="acoes"><button type="button" class="btn" data-budget-print-settings>');
  expect(trecho).not.toMatch(/\.btn\{position:fixed/);
  expect(trecho).toMatch(/@page\{size:A4 portrait/);
});

it("identifica a versão aberta e avisa quando a data-base está ausente", () => {
  expect(trecho).toContain('orc.versionNumber||1');
  expect(trecho).toContain('budgetIsImmutable(orc)?" · Aprovada"');
  expect(trecho).toContain('dataBaseLegivel||"Data-base não informada"');
  expect(trecho).toContain('Confira a data-base na versão de origem');
  expect(trecho).toContain('projectBudgetExport(orc)');
});

it("mantém a planilha em uma região rolável somente na prévia estreita", () => {
  expect(trecho).toContain('role="region" aria-labelledby="planilha-detalhada" tabindex="0"');
  expect(trecho).toMatch(/@media screen and \(max-width:600px\)\{[^}]*\}[^]*?\.planilha-scroll\{overflow-x:auto\}/);
});
