import { readFile } from "node:fs/promises";
import ts from "typescript";

const legacySource = await readFile(new URL("../src/LegacyApp.jsx", import.meta.url), "utf8");
// A tela Financeiro e as DREs saíram de LegacyApp.jsx em 11/12/2026; as
// regras valem para todos esses arquivos.
const financeiroSource = await readFile(new URL("../src/features/financeiro/Financeiro.jsx", import.meta.url), "utf8");
const dreObraSource = await readFile(new URL("../src/features/dre/DreObra.jsx", import.meta.url), "utf8");
const dreEmpresaSource = await readFile(new URL("../src/features/dre/DreEmpresa.jsx", import.meta.url), "utf8");
const source = [legacySource, financeiroSource, dreObraSource, dreEmpresaSource].join("\n");
// server/dre-projection.js reimplementou localmente o custo de locação de
// equipamento (dias * valorDiaria, ignorando quantidade e pacote tarifário)
// em vez de usar o motor canônico - achado #1 da auditoria de Equipamentos
// de 17/08/2026, corrigido no mesmo dia. O guardrail acima só varre
// LegacyApp.jsx/MedicoesView.jsx (só o cliente) - este bug era no
// servidor, um ponto cego real da rede de segurança até aqui.
const dreProjectionSource = await readFile(new URL("../server/dre-projection.js", import.meta.url), "utf8");
// MedicoesView foi extraída de LegacyApp.jsx para seu próprio arquivo em
// 2026-08-16 (ver docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md, item #8) - a
// tela canônica agora mora lá, não em `source`.
const medicoesSource = await readFile(new URL("../src/domains/medicoes/components/MedicoesView.jsx", import.meta.url), "utf8");
// An extracted neighboring helper must not invalidate the financial boundary.
const syntaxes=[["LegacyApp.jsx",legacySource],["Financeiro.jsx",financeiroSource],["DreObra.jsx",dreObraSource],["DreEmpresa.jsx",dreEmpresaSource]]
  .map(([file,text])=>[ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX),text]);
const section = name => {
  for(const [syntax,text] of syntaxes){
    const node=syntax.statements.find(statement=>ts.isFunctionDeclaration(statement)&&statement.name?.text===name);
    if(node)return text.slice(node.getStart(syntax),node.getEnd());
  }
  throw new Error(`Fronteira não localizada: ${name}`);
};
const financialScreen = section("Financeiro");
const canonicalScreens = [
  ["FinanceiroObraPainel", section("FinanceiroObraPainel")],
  ["DRELegado", section("DRELegado")],
  ["MedicoesView", medicoesSource],
  ["FinanceiroAdministrativo", section("FinanceiroAdministrativo")],
];
const violations = [
  ["cálculo direto de mão de obra", /\bcalcObraLaborCost\s*\(/],
  ["cálculo direto de terceiros", /\bcalcObraTercCost\s*\(/],
  ["cálculo direto de compras", /\bcalcObraComprasCost\s*\(/],
  [
    "agregação monetária sobre coleção operacional",
    /\(data\.(payments|medicoes|notasFiscais|pedidos|pagsTerceiros|medicoesTerc|outrasDesp|despesasEmpresa|transacoes|caixaObra)\s*\|\|\s*\[\]\)[\s\S]{0,160}\.reduce\s*\(/,
  ],
].filter(([, pattern]) => pattern.test(financialScreen));

if (!/\bcalcVisaoFinanceira\s*\(/.test(financialScreen)) {
  violations.push(["tela sem o adaptador financeiro canônico", /./]);
}
canonicalScreens.forEach(([name, screen]) => {
  if (/\bcalcObra(ComprasCost|TercCost|TercEmpresaCost|MaterialCost|LaborCost)\s*\(/.test(screen)) {
    violations.push([`${name} chamou cálculo financeiro legado`, /./]);
  }
});
[
  ["ranking financeiro voltou para a UI", /\bfunction\s+calcularRankingFinanceiro\s*\(/],
  ["posição de notas voltou para a UI", /\bconst\s+(totalPagoNota|saldoPagamentoNota|statusPagamentoNota)\s*=/],
  ["resumo de conciliação voltou para a UI", /\bconst\s+calcConciliacao\s*=/],
  ["relatório financeiro mensal voltou para a UI", /\bconst\s+calcRelatorioMensal\s*=/],
].forEach(([description, pattern]) => {
  if (pattern.test(source)) violations.push([description, pattern]);
});

if (!/import\s*\{[^}]*\bcalcEquipCustoObra\b[^}]*\}\s*from\s*["']\.\.\/src\/domains\/equipamentos\/calculations\.js["']/.test(dreProjectionSource)) {
  violations.push([
    "server/dre-projection.js não importa calcEquipCustoObra do motor canônico de equipamentos (regressão do achado #1)",
    /./,
  ]);
}
if (/\bvalorDiaria\b|\bcustoDiaria\b/.test(dreProjectionSource)) {
  violations.push([
    "server/dre-projection.js manipula valorDiaria/custoDiaria diretamente - custo de locação deve vir só de calcEquipCustoObra (regressão do achado #1: dias*valorDiaria ignorava quantidade e pacote tarifário)",
    /./,
  ]);
}

if (violations.length) {
  console.error("Fronteira financeira violada:");
  violations.forEach(([description]) => console.error(`- ${description}`));
  process.exit(1);
}

console.log("Fronteira financeira válida: a tela Financeiro consome somente o motor canônico.");
