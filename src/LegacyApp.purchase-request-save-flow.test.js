import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";

// O normalizador saiu de LegacyApp.jsx em 14/12/2026 para src/domains/data/normalize-data.js; as checagens valem para os dois arquivos.
const source=readFileSync(`${process.cwd()}/src/LegacyApp.jsx`,"utf8")+"\n"+readFileSync(`${process.cwd()}/src/domains/data/normalize-data.js`,"utf8");
// Compras foi extraída de LegacyApp.jsx para seu próprio arquivo em
// 2026-08-16 (ver docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md, item #4) -
// salvarSolicitacao mora aqui agora.
const comprasSource=readFileSync(`${process.cwd()}/src/domains/compras/components/ComprasView.jsx`,"utf8");
const saveFlow=comprasSource.slice(comprasSource.indexOf("const salvarSolicitacao=async"),comprasSource.indexOf("// Instância de aprovação vinculada"));
const completion=comprasSource.slice(comprasSource.indexOf("const finishRequestSave="),comprasSource.indexOf("const salvarSolicitacao=async"));

describe("persistência formal da solicitação de materiais",()=>{
  it("aguarda a confirmação remota antes de fechar o formulário",()=>{
    expect(saveFlow).toMatch(/const result=await dispatchCommand\(/);
    expect(saveFlow).toMatch(/PURCHASE_REQUEST_SAVED/);
    expect(saveFlow).toMatch(/await dispatchCommand\(buildCommand\);[\s\S]*?return finishRequestSave\(result/);
    expect(saveFlow).not.toContain("setSolModal(null)");
    expect(completion).toMatch(/if\(!result\?\.ok\)[\s\S]*?return false;[\s\S]*?setSolModal\(null\)/);
  });

  it("mantém o formulário aberto quando a fila não confirma",()=>{
    expect(completion).toMatch(/O servidor não confirmou a solicitação/);
    expect(saveFlow).toMatch(/const pending=budgetRequestAttempt\.current;[\s\S]*?await dispatchCommand\(pending\)/);
  });

  it("não filtra linhas incompletas antes da validação",()=>{
    expect(saveFlow).not.toMatch(/itens\|\|\[\]\)\.filter/);
    expect(saveFlow).toMatch(/validatePurchaseRequest\(f\)/);
  });

  it("registra a formalização com autor e horário",()=>{
    expect(saveFlow).toMatch(/formalizadoEm/);
    expect(saveFlow).toMatch(/formalizadoPorId/);
    expect(saveFlow).toMatch(/formalizadoPor/);
  });

  it("preserva o vínculo do item com o insumo ao normalizar a base",()=>{
    expect(source).toMatch(/materialId:i\.materialId\|\|"",referenciaId:i\.referenciaId/);
    expect(source).toMatch(/solicitacaoOrigemId:x\.solicitacaoOrigemId\|\|""/);
  });
  it("preserva a versão do fornecedor para permitir novas edições após recarga",()=>{
    expect(source).toMatch(/fornecedores:[\s\S]*?version:\s+Number\(x\.version \|\| 0\)/);
  });
  it("preserva a versão e a origem do insumo após recarga",()=>{
    expect(source).toMatch(/materiais:[\s\S]*?version:\s+Number\(x\.version\|\|0\)/);
    // Insumo e fornecedor salvos por comando com a versão vigente: coberto por
    // comportamento em src/features/cadastros/Cadastros.test.jsx.
  });
});
