import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HelpProvider } from "../help/HelpContext.jsx";

const api=vi.hoisted(()=>({gerenciarAcessoPortalCliente:vi.fn()}));
vi.mock("../../api",()=>api);
import { ClientPortalPreview } from "./ClientPortalPreview.jsx";

const mounted = [];
function render(ui) { const container=document.createElement("div"); document.body.append(container); const root=createRoot(container); act(() => root.render(<HelpProvider>{ui}</HelpProvider>)); mounted.push({container,root}); return container; }
afterEach(() => { while(mounted.length){ const {container,root}=mounted.pop(); act(() => root.unmount()); container.remove(); } api.gerenciarAcessoPortalCliente.mockReset(); });
const flush=()=>act(async()=>{await Promise.resolve();await Promise.resolve();});

const portalData = { project:{name:"Residência Monte Verde",progress:48,currentPhase:"Instalações",estimatedCompletion:"18 de dezembro de 2026"}, decisions:[{id:"d"}], measurements:[{id:"m"}], publishedMedia:[{id:"photo"}], weeklyUpdates:[{id:"w",period:"14–20 jul",summary:"Instalações concluídas",nextSteps:["Revestimentos"]}] };
const all={viewProgress:true,viewMedia:true,viewWeeklyUpdates:true,viewFinancial:true,viewCosts:true,downloadDocuments:true};
const button=(container,text)=>[...container.querySelectorAll("button")].find(item=>item.textContent.trim()===text);

describe("prévia do portal para o administrador", () => {
  it("mostra o portal com a mesma tela do cliente, sem conta nem saída, e volta à configuração", async () => {
    api.gerenciarAcessoPortalCliente.mockResolvedValue({status:200,ok:true,profile:"owner",permissions:all,portal:{...portalData,project:{...portalData.project,id:"obra-1"}}});
    const onClose=vi.fn();
    const container=render(<ClientPortalPreview obraId="obra-1" onClose={onClose}/>);
    expect(container.querySelector(".mrc-loading-state")).not.toBeNull();
    expect(container.textContent).not.toContain("Residência Monte Verde");
    await flush();
    expect(api.gerenciarAcessoPortalCliente).toHaveBeenCalledWith({operation:"view",obraId:"obra-1",profile:"owner"});
    expect(container.textContent).toContain("Residência Monte Verde");
    expect(container.textContent).toContain("Avanço físico");
    expect(button(container,"Sair do portal")).toBeUndefined();
    expect(container.textContent).not.toContain("Minha conta");
    expect(document.activeElement?.textContent).toBe("Prévia do portal do cliente");
    act(()=>button(container,"Voltar à configuração").click());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("troca de perfil consulta de novo e esconde as áreas que o perfil não vê", async () => {
    api.gerenciarAcessoPortalCliente.mockImplementation(async({profile})=>({status:200,ok:true,profile,
      permissions:profile==="observer"?{viewProgress:true,viewMedia:true}:all,portal:{...portalData,project:{...portalData.project,id:"obra-1"}}}));
    const container=render(<ClientPortalPreview obraId="obra-1" onClose={()=>{}}/>);
    await flush();
    expect(container.textContent).toContain("Gastos por categoria");
    const select=container.querySelector("select");
    act(()=>{select.value="observer";select.dispatchEvent(new Event("change",{bubbles:true}));});
    await flush();
    expect(api.gerenciarAcessoPortalCliente).toHaveBeenLastCalledWith({operation:"view",obraId:"obra-1",profile:"observer"});
    expect(container.textContent).not.toContain("Gastos por categoria");
    expect(container.textContent).toContain("Diário da obra");
  });

  it("obra sem publicação explica o próximo passo em vez de mostrar erro genérico", async () => {
    api.gerenciarAcessoPortalCliente.mockResolvedValue({status:404,code:"PORTAL_NOT_PUBLISHED",error:"Esta obra ainda não tem dados publicados. Use Atualizar dados publicados e abra a prévia de novo."});
    const container=render(<ClientPortalPreview obraId="obra-1" onClose={()=>{}}/>);
    await flush();
    expect(container.textContent).toContain("Nada publicado ainda");
    expect(container.textContent).toContain("Atualizar dados publicados");
    expect(button(container,"Tentar novamente")).toBeUndefined();
  });

  it("falha do servidor oferece nova tentativa", async () => {
    api.gerenciarAcessoPortalCliente.mockResolvedValueOnce({status:500,error:"Não foi possível concluir a operação no servidor."})
      .mockResolvedValue({status:200,ok:true,permissions:all,portal:{...portalData,project:{...portalData.project,id:"obra-1"}}});
    const container=render(<ClientPortalPreview obraId="obra-1" onClose={()=>{}}/>);
    await flush();
    expect(container.textContent).toContain("Não foi possível montar a prévia");
    await act(async()=>{button(container,"Tentar novamente").click();});
    await flush();
    expect(container.textContent).toContain("Residência Monte Verde");
  });
});
