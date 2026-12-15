import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import ClientPortalApp from "../app/ClientPortalApp.jsx";
import { ClientPortalBottomNav } from "../app/ClientPortalBottomNav.jsx";
import { ClientPortalRouter } from "../app/ClientPortalRouter.jsx";

const mounted = [];
function render(ui) { const container=document.createElement("div"); document.body.append(container); const root=createRoot(container); act(() => root.render(ui)); mounted.push({container,root}); return container; }
afterEach(() => { while(mounted.length){ const {container,root}=mounted.pop(); act(() => root.unmount()); container.remove(); } vi.restoreAllMocks(); window.history.replaceState({}, "", "/"); });

const portalData = { project:{name:"Residência Monte Verde",progress:48,currentPhase:"Instalações",estimatedCompletion:"18 de dezembro de 2026"}, decisions:[{id:"d"}], measurements:[{id:"m"}], publishedMedia:[{id:"photo"}], weeklyUpdates:[{id:"w",period:"14–20 jul",summary:"Instalações concluídas",nextSteps:["Revestimentos"]}] };

describe("ClientPortalApp", () => {
  it("keeps the portal protected until an individual portal session exists", async () => {
    vi.spyOn(globalThis,"fetch").mockResolvedValue({ok:false,status:401,json:async()=>({})});
    const container=render(<ClientPortalApp />);
    await act(async()=>{});
    expect(container.textContent).toContain("Acesso protegido");
    expect(container.textContent).not.toContain("Residência Monte Verde");
  });

  it("renders only supplied portal projection information", () => {
    const container=render(<ClientPortalApp session={{permissions:{viewFinancial:true}}} portalData={portalData} />);
    expect(container.textContent).toContain("Residência Monte Verde");
    expect(container.textContent).toContain("48%");
    expect(container.textContent).toContain("Avanço físico");
    expect(container.textContent).not.toContain("salário");
  });

  it("does not enable financial navigation without permission", () => {
    const onNavigate=vi.fn();
    const container=render(<ClientPortalBottomNav permissions={{}} onNavigate={onNavigate} />);
    const financial=[...container.querySelectorAll("button")].find(button => button.textContent.includes("Financeiro"));
    expect(financial.disabled).toBe(true);
    act(() => financial.click());
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("renders published progress, decisions and financial content instead of placeholders", () => {
    const richPortal={...portalData,
      timeline:[{id:"t",phase:"Fundação",status:"Em andamento",progress:35,plannedStart:"2026-07-01",plannedEnd:"2026-07-30"}],
      approvedChanges:[{id:"c",title:"Aditivo aprovado",status:"Aprovado"}],
      financialSummary:[{id:"f",contractOriginal:100000,contractCurrent:110000,approvedChanges:10000,measured:40000,approved:38000,paid:25000,openAmount:13000,balanceToMeasure:70000,asOf:"2026-07-26"}],
      payments:[{id:"p",description:"Parcela 1",amount:25000,status:"Recebido"}],
      projectCashSummary:[{id:"cash",totalContributions:10000,totalExpenses:2500,balance:7500,asOf:"2026-07-26"}],
      projectCashMovements:[{id:"movement",date:"2026-07-20",type:"Aporte",category:"Aporte",description:"Aporte julho",amount:10000,balance:10000}],
      invoices:[{id:"invoice",type:"NFE",number:"124",supplierName:"Casa dos Materiais",netAmount:2400,status:"Aprovada"}],
      purchaseOrders:[{id:"purchase",number:"PC-001",supplierName:"Casa dos Materiais",status:"Recebido",total:250,items:[{description:"Cimento",quantity:10,receivedQuantity:10,unit:"SC",unitPrice:25}]}],
      quotations:[{id:"quotation",material:"Cimento",quantity:10,unit:"SC",status:"Decidida",proposals:[{supplierName:"Casa dos Materiais",total:250,selected:true}]}],
    };
    window.history.replaceState({}, "", "/cliente/obra/obra-a/progresso");
    const progress=render(<ClientPortalRouter portalData={richPortal} permissions={{viewFinancial:true,viewProgress:true}} />);
    expect(progress.textContent).toContain("Fundação");
    expect(progress.textContent).not.toContain("Esta área aparecerá");
    window.history.replaceState({}, "", "/cliente/obra/obra-a/decisoes");
    const decisions=render(<ClientPortalRouter portalData={richPortal} permissions={{viewFinancial:true,viewChanges:true}} />);
    expect(decisions.textContent).toContain("Aditivo aprovado");
    window.history.replaceState({}, "", "/cliente/obra/obra-a/financeiro");
    const financial=render(<ClientPortalRouter portalData={richPortal} permissions={{viewFinancial:true}} />);
    expect(financial.textContent).toContain("R$ 110.000,00");
    expect(financial.textContent).not.toContain("salário");
    window.history.replaceState({}, "", "/cliente/obra/obra-a/documentos");
    const documents=render(<ClientPortalRouter portalData={{...richPortal,publishedDocuments:[{id:"doc",title:"Boletim de medição",url:"https://cliente/boletim.pdf"}]}} permissions={{downloadDocuments:true}} />);
    expect(documents.textContent).toContain("Boletim de medição");
    expect(documents.querySelector("a")?.href).toBe("https://cliente/boletim.pdf");
    window.history.replaceState({}, "", "/cliente/obra/obra-a/transparencia");
    const transparency=render(<ClientPortalRouter portalData={richPortal} permissions={{viewProjectCash:true,viewProcurement:true}} />);
    expect(transparency.textContent).toContain("Caixa e suprimentos");
    expect(transparency.textContent).toContain("Aporte julho");
    const purchases=[...transparency.querySelectorAll("button")].find(button=>button.textContent==="Compras");
    act(()=>purchases.click());
    expect(transparency.textContent).toContain("PC-001");
    window.history.replaceState({}, "", "/");
  });
});
