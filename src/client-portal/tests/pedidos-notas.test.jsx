import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ClientPortalRouter } from "../app/ClientPortalRouter.jsx";
import { HelpProvider } from "../../features/help/HelpContext.jsx";
import { PORTAL_PAGES, portalPageByPath } from "../navigation.js";

const mounted = [];
function render(ui) { const container=document.createElement("div"); document.body.append(container); const root=createRoot(container); act(() => root.render(<HelpProvider>{ui}</HelpProvider>)); mounted.push({container,root}); return container; }
afterEach(() => { while(mounted.length){ const {container,root}=mounted.pop(); act(() => root.unmount()); container.remove(); } window.history.replaceState({}, "", "/"); });

const portal={
  project:{id:"obra-1",name:"Casa Aurora"},
  purchaseOrders:[{id:"p1",number:"PC-0001",supplierName:"Rosael",date:"2026-12-17",status:"enviado",total:150,items:[{description:"Placa",quantity:3,unit:"UN",unitPrice:50,receivedQuantity:1}]}],
  invoices:[
    {id:"n1",number:"1001",supplierName:"Rosael",issuedAt:"2026-12-17",grossAmount:150,orderId:"p1",documents:[]},
    {id:"n2",number:"2002",supplierName:"Depósito Central",issuedAt:"2026-12-16",grossAmount:80,orderId:"",documents:[]},
  ],
};
const open=path=>{window.history.replaceState({}, "", `/cliente/obra/obra-1/${path}`);return render(<ClientPortalRouter portalData={portal} permissions={{viewProcurement:true}} selectedProject="obra-1"/>);};
const tabs=container=>[...container.querySelectorAll("button,option")].map(item=>item.textContent.trim());

describe("abas Pedidos e Notas fiscais do portal", () => {
  it("o menu oferece Pedidos e Notas fiscais em abas separadas", () => {
    const container=open("pedidos");
    expect(tabs(container)).toEqual(expect.arrayContaining(["Pedidos","Notas fiscais"]));
    expect(container.textContent).not.toContain("Compras e notas fiscais");
  });

  it("Pedidos mostra o pedido com itens e a nota vinculada, e aponta as notas sem pedido", () => {
    const container=open("pedidos");
    expect(container.querySelector("h2").textContent).toBe("Pedidos");
    expect(container.textContent).toContain("PC-0001 · Rosael");
    expect(container.textContent).toMatch(/R\$\s150,00/);
    expect(container.textContent).toContain("Placa · 3 UN");
    expect(container.textContent).toContain("Nota fiscal 1001");
    expect(container.textContent).not.toContain("Nota fiscal 2002");
    expect(container.textContent).toContain("1 nota fiscal sem pedido vinculado está em Notas fiscais.");
    act(()=>[...container.querySelectorAll("button")].find(button=>button.textContent==="Abrir Notas fiscais").click());
    expect(window.location.pathname).toBe("/cliente/obra/obra-1/notas-fiscais");
  });

  it("Notas fiscais lista todas as notas e informa o pedido de origem", () => {
    const container=open("notas-fiscais");
    expect(container.querySelector("h2").textContent).toBe("Notas fiscais");
    expect(container.textContent).toContain("Nota fiscal 1001 · Rosael");
    expect(container.textContent).toContain("Pedido PC-0001");
    expect(container.textContent).toContain("Nota fiscal 2002 · Depósito Central");
    expect(container.textContent).not.toContain("Ver itens e notas");
  });

  it("o endereço antigo /compras continua abrindo Pedidos", () => {
    expect(portalPageByPath("compras")?.id).toBe("purchases");
    expect(portalPageByPath("fotos")?.id).toBe("photos");
    expect(open("compras").querySelector("h2").textContent).toBe("Pedidos");
  });

  it("sem permissão de compras as duas abas ficam fora do menu", () => {
    window.history.replaceState({}, "", "/cliente/obra/obra-1");
    const container=render(<ClientPortalRouter portalData={portal} permissions={{viewProgress:true}} selectedProject="obra-1"/>);
    expect(tabs(container)).not.toContain("Pedidos");
    expect(tabs(container)).not.toContain("Notas fiscais");
    expect(PORTAL_PAGES.filter(page=>["purchases","invoices"].includes(page.id)).every(page=>page.capabilities.includes("viewProcurement"))).toBe(true);
  });
});
