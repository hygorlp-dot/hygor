import {act} from "react";
import {createRoot} from "react-dom/client";
import {afterEach,it,expect,vi} from "vitest";
import ClientPortalApp from "../app/ClientPortalApp.jsx";
import {ClientPortalRouter} from "../app/ClientPortalRouter.jsx";
import {ClientAdministrationTeamPage} from "../pages/ClientAdministrationTeamPage.jsx";
import {PORTAL_PAGES,canOpenPortalPage,portalPageByPath} from "../navigation.js";
import {portalNumber} from "../format.js";

const roots=[];
async function render(ui){const node=document.createElement("div");document.body.append(node);const root=createRoot(node);roots.push([root,node]);await act(async()=>{root.render(ui);});return node;}
afterEach(()=>{for(const[root,node]of roots.splice(0)){act(()=>root.unmount());node.remove();}vi.restoreAllMocks();window.history.replaceState({},"","/");});
const response=(body,status=200)=>({ok:status<400,status,json:async()=>body});
const session=()=>({user:{id:"u"},projects:[{projectId:"a",name:"Obra A",permissions:{viewProgress:true}},{projectId:"b",name:"Obra B",permissions:{viewProgress:true}}]});
const portal=id=>({project:{id,name:`Obra ${id.toUpperCase()}`,progress:50},timeline:[{id:"t",phase:`Etapa ${id}`,progress:12.5}]});
const isSession=url=>String(url).endsWith("auth/session");
const dashboards=fetch=>fetch.mock.calls.filter(([url])=>String(url).includes("/dashboard")).length;
const button=(node,label)=>[...node.querySelectorAll("button")].find(item=>item.textContent===label);
const focus=()=>act(async()=>{window.dispatchEvent(new Event("focus"));});
const open=(path,data,permissions)=>{window.history.replaceState({},"",`/cliente/obra/a/${path}`);return render(<ClientPortalRouter portalData={{project:{id:"a",name:"Obra A"},...data}} permissions={permissions} selectedProject="a"/>);};

it("obra que responde erro oferece as outras obras do cliente",async()=>{
  vi.spyOn(globalThis,"fetch").mockImplementation(async url=>isSession(url)?response(session()):String(url).includes("/a/")?response({error:"Publicação suspensa"},404):response({portal:portal("b")}));
  const node=await render(<ClientPortalApp/>);
  expect(node.textContent).toContain("Não foi possível abrir sua obra");expect(node.textContent).toContain("Publicação suspensa");
  expect(button(node,"Abrir Obra A")).toBeUndefined();
  await act(async()=>button(node,"Abrir Obra B").click());
  expect(window.location.pathname).toBe("/cliente/obra/b");expect(node.querySelector("h1").textContent).toBe("Obra B");expect(node.textContent).toContain("Acompanhamento da obra");
});

it("falha passageira na checagem mantém a tela com aviso; só o 401 encerra a sessão",async()=>{
  const fetch=vi.spyOn(globalThis,"fetch").mockImplementation(async url=>isSession(url)?response(session()):response({portal:portal("a")}));
  const node=await render(<ClientPortalApp/>);expect(node.textContent).toContain("Obra A");
  fetch.mockImplementation(async url=>{if(isSession(url))throw new TypeError("Failed to fetch");return response({portal:portal("a")});});
  await focus();
  expect(node.textContent).toContain("Obra A");expect(node.querySelector('[role="alert"]').textContent).toContain("Sem conexão com o portal. Confira a internet e tente de novo.");
  expect(node.textContent).not.toContain("Failed to fetch");expect(node.textContent).not.toContain("Entrar no portal");
  fetch.mockImplementation(async url=>isSession(url)?response({error:"Serviço indisponível"},503):response({portal:portal("a")}));
  await focus();
  expect(node.textContent).toContain("Obra A");expect(node.querySelector('[role="alert"]').textContent).toContain("Serviço indisponível");
  fetch.mockImplementation(async url=>isSession(url)?response(session()):response({portal:portal("a")}));
  await focus();
  expect(node.querySelector('[role="alert"]')).toBeNull();
  fetch.mockImplementation(async url=>isSession(url)?response({},401):response({portal:portal("a")}));
  await focus();
  expect(node.textContent).toContain("Sua sessão terminou");expect(node.textContent).not.toContain("Obra A");
});

it("sem conexão ao abrir, o portal oferece tentar de novo em vez do login",async()=>{
  const fetch=vi.spyOn(globalThis,"fetch").mockRejectedValue(new TypeError("Failed to fetch"));
  const node=await render(<ClientPortalApp/>);
  expect(node.textContent).toContain("Sem conexão com o portal.");expect(node.textContent).not.toContain("Entrar no portal");
  fetch.mockImplementation(async url=>isSession(url)?response(session()):response({portal:portal("a")}));
  await act(async()=>button(node,"Tentar novamente").click());
  expect(node.querySelector("h1").textContent).toBe("Obra A");expect(node.textContent).toContain("Acompanhamento da obra");
});

it("a checagem periódica não refaz o painel; Atualizar consulta refaz",async()=>{
  const fetch=vi.spyOn(globalThis,"fetch").mockImplementation(async url=>isSession(url)?response(session()):response({portal:portal("a")}));
  const node=await render(<ClientPortalApp/>);
  const heading=node.querySelector("h2");expect(dashboards(fetch)).toBe(1);
  await focus();await focus();
  expect(fetch.mock.calls.filter(([url])=>isSession(url))).toHaveLength(3);
  expect(dashboards(fetch)).toBe(1);expect(node.querySelector("h2")).toBe(heading);
  await act(async()=>button(node,"Atualizar consulta").click());
  expect(dashboards(fetch)).toBe(2);
  // Permissão alterada no servidor: a checagem recarrega para refletir o novo acesso.
  fetch.mockImplementation(async url=>isSession(url)?response({...session(),projects:[{projectId:"a",name:"Obra A",permissions:{}}]}):response({portal:portal("a")}));
  await focus();
  expect(dashboards(fetch)).toBe(3);
});

it("Administração e equipe não volta ao carregando nem fecha detalhes quando o painel chega de novo",async()=>{
  const report=(month,passThrough=1000)=>({id:`administracao-w-${month}`,month,asOf:`${month}-14`,available:true,administration:{applicable:false},workforce:{recognized:1000,additionalReserve:0,additionalCharges:0,passThrough,unassigned:0},members:[{id:"e",name:"Equipe do teste",role:"Pedreiro",gross:800,passThrough:1000,attendance:[],provisions:{}}]});
  const fetch=vi.spyOn(globalThis,"fetch").mockImplementation(async()=>response({portal:{administrationTeam:[report("2026-10")]}}));
  const page=initial=><ClientAdministrationTeamPage data={{project:{id:"w"},administrationTeam:[initial]}}/>;
  const node=document.createElement("div");document.body.append(node);const root=createRoot(node);roots.push([root,node]);
  await act(async()=>root.render(page(report("2026-11"))));
  const input=node.querySelector('input[type="month"]');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,"2026-10");input.dispatchEvent(new Event("input",{bubbles:true}));});
  expect(fetch).toHaveBeenCalledTimes(1);expect(node.textContent).toContain("outubro de 2026");
  const details=node.querySelector("details.arcd-client-disclosure");details.open=true;
  const states=[];
  const observer=new MutationObserver(()=>states.push(node.textContent.includes("Equipe do teste")));observer.observe(node,{childList:true,subtree:true});
  // O mesmo conteúdo chega em um objeto novo, como depois de uma checagem da sessão.
  await act(async()=>root.render(page(report("2026-11"))));
  observer.disconnect();
  expect(fetch).toHaveBeenCalledTimes(1);expect(states).not.toContain(false);
  expect(node.querySelector("details.arcd-client-disclosure")).toBe(details);expect(details.open).toBe(true);
  // No mês publicado, o valor novo do painel aparece sem nova busca.
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,"2026-11");input.dispatchEvent(new Event("input",{bubbles:true}));});
  await act(async()=>root.render(page(report("2026-11",1234))));
  expect(node.textContent).toMatch(/R\$\s1\.234,00/);expect(fetch).toHaveBeenCalledTimes(1);
});

it("endereço inexistente diz que a página não existe; área sem permissão mantém o aviso de acesso",async()=>{
  const missing=await open("nao-existe",{},{viewProgress:true});
  expect(missing.textContent).toContain("Página não encontrada");expect(missing.textContent).not.toContain("Área indisponível");
  await act(async()=>button(missing,"Voltar ao início").click());expect(window.location.pathname).toBe("/cliente/obra/a");
  const denied=await open("financeiro",{},{viewProgress:true});
  expect(denied.textContent).toContain("Área indisponível");expect(denied.textContent).not.toContain("Página não encontrada");
});

it("Avanço físico formata a data da atualização e o percentual no padrão brasileiro",async()=>{
  const node=await open("progresso",{timeline:[{id:"t",phase:"Fundação",progress:12.5}],weeklyUpdates:[{id:"w1",period:"2026-11-13",summary:"Semana"},{id:"w2",period:"14–20 jul",summary:"Outra"},{id:"w3",period:"2026-11",summary:"Mês"}]},{viewProgress:true});
  expect(node.textContent).toContain("13 de nov. de 2026");expect(node.textContent).not.toContain("2026-11-13");
  expect(node.textContent).toContain("14–20 jul");expect(node.textContent).toContain("novembro de 2026");
  expect(node.textContent).toContain("12,5%");expect(node.textContent).not.toContain("12.5");
  expect(node.querySelector('[role="progressbar"]').getAttribute("aria-label")).toBe("12,5% concluído");
});

it("quantidades do diário e dos pedidos usam vírgula decimal",async()=>{
  expect(portalNumber(12.5)).toBe("12,5");expect(portalNumber(1234.5678)).toBe("1.234,568");expect(portalNumber(3)).toBe("3");expect(portalNumber(null)).toBe("");
  const diary=await open("diario",{dailyReports:[{id:"r",date:"2026-11-14",summary:"Laje",services:[{description:"Concreto",quantity:12.5,unit:"m³",progress:37.5}]}],publishedMedia:[]},{viewMedia:true});
  expect(diary.textContent).toContain("Concreto · 12,5 m³ · avanço acumulado informado: 37,5%");
  const orders=await open("pedidos",{purchaseOrders:[{id:"p",number:"PC-1",supplierName:"Fornecedor",date:"2026-11-10",status:"enviado",total:10,items:[{description:"Areia",quantity:12.5,unit:"m³",unitPrice:1,receivedQuantity:2.25}]}]},{viewProcurement:true});
  expect(orders.textContent).toContain("Areia · 12,5 m³");expect(orders.textContent).toContain("recebido: 2,25");
});

it("Decisões mostra só as alterações aprovadas e pede a permissão financeira",async()=>{
  const page=PORTAL_PAGES.find(item=>item.id==="decisions");
  // Perfil Financeiro vê valores mas não recebe aditivos (sem viewChanges): a página abriria vazia.
  expect(canOpenPortalPage(page,{viewFinancial:true})).toBe(false);expect(canOpenPortalPage(page,{viewFinancial:true,viewChanges:true})).toBe(true);
  expect(canOpenPortalPage(page,{viewDecisions:true,viewChanges:true})).toBe(false);
  const data={decisions:[{id:"d",title:"Decisão pendente"}],approvedChanges:[{id:"c",title:"Aditivo 1",status:"Aprovado",financialImpact:4850,scheduleImpactDays:3}]};
  const node=await open("decisoes",data,{viewFinancial:true,viewChanges:true});
  expect(node.querySelector("main h2").textContent).toBe("Alterações do contrato");
  expect(node.textContent).toContain("Alteração · Aprovado");expect(node.textContent).toMatch(/R\$\s4\.850,00/);expect(node.textContent).toContain("3 dias");
  expect(node.textContent).not.toContain("Decisões em acompanhamento");expect(node.textContent).not.toContain("Decisão pendente");
  const observer=await open("decisoes",data,{viewChanges:true,viewDecisions:true});
  expect(observer.textContent).toContain("Área indisponível");expect(observer.textContent).not.toContain("Aditivo 1");
  expect([...observer.querySelectorAll("button,option")].map(item=>item.textContent)).not.toContain("Alterações do contrato");
});

it("Pedidos mostra as cotações liberadas com situação em português; o endereço antigo abre o Caixa",async()=>{
  const quotations=[{id:"q",date:"2026-11-10",status:"decidida",material:"Cimento",unit:"SC",quantity:10.5,proposals:[{supplierName:"Casa dos Materiais",total:250,leadTimeDays:1,selected:true},{supplierName:"Depósito",total:300,leadTimeDays:5,selected:false}]},{id:"q2",status:"published",material:"Areia",unit:"m³",quantity:2,proposals:[]}];
  const node=await open("pedidos",{quotations},{viewProcurement:true});
  const section=[...node.querySelectorAll("section")].find(item=>item.querySelector(":scope > h3")?.textContent==="Cotações");
  expect(section.textContent).toContain("Cimento");expect(section.textContent).toContain("10,5 SC · Decidida");expect(section.textContent).toContain("2 propostas");
  expect(section.textContent).toMatch(/Casa dos Materiais · R\$\s250,00 · prazo de 1 dia · proposta escolhida/);expect(section.textContent).toMatch(/Depósito · R\$\s300,00 · prazo de 5 dias/);
  expect(section.textContent).toContain("Situação não informada");expect(section.textContent).not.toContain("published");
  const empty=await open("pedidos",{quotations:[]},{viewProcurement:true});
  expect([...empty.querySelectorAll("h3")].map(item=>item.textContent)).not.toContain("Cotações");
  expect(PORTAL_PAGES.some(item=>item.path==="transparencia")).toBe(false);expect(portalPageByPath("transparencia")?.id).toBe("cash");
  const cash=await open("transparencia",{quotations},{viewProjectCash:true,viewProcurement:true});
  expect(cash.querySelector("main h2").textContent).toBe("Caixa da obra");expect(cash.textContent).not.toContain("Caixa e suprimentos");
});

it("Notas fiscais não pula nível de título e o topo do portal fica dentro de uma região",async()=>{
  const data={purchaseOrders:[{id:"p",number:"PC-1",supplierName:"Fornecedor",items:[]}],invoices:[{id:"n",number:"1001",supplierName:"Fornecedor",orderId:"p",documents:[]}]};
  const levels=node=>[...node.querySelectorAll("main :is(h1,h2,h3,h4,h5)")].map(item=>Number(item.tagName[1]));
  const invoices=await open("notas-fiscais",data,{viewProcurement:true});
  expect(levels(invoices)).toEqual([2,3]);
  const orders=await open("pedidos",data,{viewProcurement:true});
  expect(levels(orders)).toEqual([2,3,4]);
  for(const selector of [".arcd-client-brand",".workspace-navigation__mobile select"])expect(invoices.querySelector(selector).closest("main,nav,header,section[aria-label]")).not.toBeNull();
});
