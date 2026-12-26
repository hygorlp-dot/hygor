import React, { act } from "react";
import { createRoot } from "react-dom/client";
import {readFileSync} from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import DreReconciliationManager, { DreReconciliationMirror } from "./DreReconciliationManager.jsx";
import AnnualDre from "./AnnualDre.jsx";
import {defaultAnnualLayout} from "../../domains/dre/annual-statement.js";

const mocks = vi.hoisted(() => ({ load: vi.fn(), command: vi.fn(), annual:vi.fn() }));
vi.mock("../../api.js", () => ({ consultarGestaoDre: mocks.load, executarComandoConciliacao: mocks.command,consultarDreAnual:mocks.annual }));
let root, container;
afterEach(() => { if (root) act(() => root.unmount()); container?.remove(); });
const field = label => {
  const target=[...container.querySelectorAll("label")].find(item=>item.textContent.trim().startsWith(label));
  return target?.querySelector("input,select")||document.getElementById(target?.htmlFor);
};
const change = (element, value) => act(() => {
  const prototype = element.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
  element.dispatchEvent(new Event(element.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
});

it("mostra no espelho todas as linhas, na mesma ordem e com os mesmos valores mensais do DRE",async()=>{
  const layout=defaultAnnualLayout(),user={role:"admin"};
  layout.rows.find(row=>row.sources.includes("receitaLocacoes")).label="Aluguéis da empresa";
  const months=Array.from({length:12},(_,i)=>({receitaLocacoes:984+i,faturamentoTotal:984+i,lucroLiquido:984+i}));
  mocks.annual.mockResolvedValue({ok:true,months,layout});
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  await act(async()=>root.render(<><AnnualDre currentUser={user}/><DreReconciliationMirror currentUser={user}/></>));
  act(()=>container.querySelector('input[type=checkbox]').click());
  await act(async()=>container.querySelector('[aria-label="Consulta ao demonstrativo"] button').click());
  const month=Number(container.querySelector('[data-mirror] select').value);
  const rows=(table,column)=>[...table.tBodies[0].rows].map(row=>{
    const cell=row.cells[column];
    return [row.cells[0].textContent,cell?.querySelector('button')?.getAttribute('aria-label')||cell?.textContent||''];
  });
  const [annual,mirror]=container.querySelectorAll('table[data-table-layout="fixed-matrix"]');
  const full=rows(annual,month+1);
  expect(full.some(([name])=>name==="Aluguéis da empresa")).toBe(true);
  expect(full.length).toBeGreaterThan(layout.rows.length);
  expect(rows(mirror,1)).toEqual(full);
});

it.each([{ role: "rh" }, { role: "financeiro", obraId: "obra" }, { role: "financeiro", accessTabs: ["conc"] }])(
  "não exibe o espelho para quem não tem acesso ao DRE consolidado (%j)",
  currentUser => {
    container = document.createElement("div"); document.body.append(container); root = createRoot(container);
    act(() => root.render(<DreReconciliationMirror currentUser={currentUser}/>));
    expect(container.textContent).not.toContain("Espelho do DRE");
  }
);

it("filtra entradas/saídas e categorias do DRE e vincula mantendo a competência do registro", async () => {
  mocks.load.mockResolvedValue({ ok: true, banks: [
    { id: "incoming", direction: "in", status: "pendente", remainingCents: 50000, amountCents: 50000, description: "Recebimento", date: "2026-10-15" },
    { id: "outgoing", direction: "out", status: "pendente", remainingCents: 50000, amountCents: 50000, description: "PIX da equipe", date: "2026-10-15" },
  ], entries: [
    { id: "salary", category: "mao_obra", description: "Folha mensal", obraId: "obra", effect: "cash_out", date: "2026-10-15", competence: "2026-09", remainingCents: 50000 },
    { id: "energy", category: "energia", description: "Conta de energia", effect: "cash_out", date: "2026-10-15", remainingCents: 40000 },
    { id: "revenue", category: "receita_servicos", description: "Serviço de projeto", effect: "cash_in", date: "2026-10-15", remainingCents: 50000 },
  ], allocations: [] });
  mocks.command.mockResolvedValue({ ok: true, data: {} });
  const update = vi.fn().mockResolvedValue({ ok: true });
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  act(() => root.render(<DreReconciliationManager data={{ obras: [{ id: "obra", name: "Obra Oásis" }] }} currentUser={{ role: "financeiro" }} update={update}/>));
  await act(async () => container.querySelector("button").click());
  change(field("Tipo de movimento"), "out");
  expect(field("1. Movimento bancário").textContent).not.toContain("Recebimento");
  change(field("1. Movimento bancário"), "outgoing");
  const combo = container.querySelector('[role="combobox"]');
  act(() => combo.focus()); change(combo, "salarios");
  expect(container.querySelectorAll('[role="option"]')).toHaveLength(1);
  act(() => container.querySelector('[role="option"]').click());
  expect(field("2. Registro existente").textContent).toContain("Folha mensal");
  expect(field("2. Registro existente").textContent).not.toContain("Conta de energia");
  change(field("2. Registro existente"), "salary");
  expect(container.querySelector(".dre-reconciliation__preview").textContent).toContain("competência Setembro 2026");
  change(field("3. Valor a vincular"), "500");
  await act(async () => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({ type: "LINK_PARTIAL_CASH", payload: { transactionId: "outgoing", eventId: "salary", amount: 500 } }));
});

const pix="E12345678202608131500AbCdEf12345";
const key="29260812345678000199550010000000011000000018";
const button=text=>[...container.querySelectorAll("button")].find(item=>item.textContent.includes(text));

it("localiza a NF-e e o Pix, recorta a obra e confirma pelo mesmo comando com retentativa idempotente",async()=>{
  mocks.command.mockReset().mockResolvedValueOnce({ok:false,error:"Resposta indisponível"}).mockResolvedValueOnce({ok:true,data:{}});
  mocks.load.mockResolvedValue({ok:true,banks:[
    {id:"pix-bank",direction:"out",status:"pendente",remainingCents:10000,amountCents:10000},
    {id:"other-bank",obraId:"other",description:"Banco de outra obra",direction:"out",status:"pendente",remainingCents:10000},
  ],entries:[
    {id:"nf-event",sourceType:"pagamento_nota",sourceId:"nf",obraId:"b2",description:"Pagamento da NF-e",effect:"cash_out",remainingCents:10000},
    {id:"foreign-event",sourceType:"pagamento_nota",sourceId:"nf",obraId:"other",description:"Pagamento de outra obra",effect:"cash_out",remainingCents:10000},
  ]});
  const data={obras:[{id:"b2",name:"B2-04"}],transacoes:[{id:"pix-bank",endToEndId:pix}],
    notasFiscais:[{id:"nf",numero:"411",obraId:"b2",chaveAcesso:key}]};
  const update=vi.fn().mockResolvedValue({ok:true});
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<DreReconciliationManager data={data} currentUser={{role:"financeiro"}} obraId="b2" update={update}/>));
  await act(async()=>button("Conciliação integrada ao DRE").click());
  change(field("Chave da NF-e"),key.match(/.{1,4}/g).join(" "));
  expect(container.textContent).toContain("NF-e 411 localizada nesta obra.");
  act(()=>button("Filtrar registros da nota").click());
  change(field("ID do Pix"),pix);
  act(()=>button("Selecionar esse movimento").click());
  expect(field("1. Movimento bancário").value).toBe("pix-bank");
  expect(field("1. Movimento bancário").textContent).not.toContain("Banco de outra obra");
  expect(field("2. Registro existente").textContent).not.toContain("Pagamento de outra obra");
  expect(mocks.command).not.toHaveBeenCalled();
  change(field("2. Registro existente"),"nf-event");
  change(field("3. Valor a vincular"),"50");
  const submit=()=>act(async()=>container.querySelector("form").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
  await submit();
  expect(container.textContent).toContain("Resposta indisponível");
  await submit();
  expect(mocks.command).toHaveBeenCalledTimes(2);
  expect(mocks.command.mock.calls[0][0]).toEqual(mocks.command.mock.calls[1][0]);
  expect(mocks.command.mock.calls[0][0]).toMatchObject({type:"LINK_PARTIAL_CASH",payload:{transactionId:"pix-bank",eventId:"nf-event",amount:50,workScopeId:"b2"}});
});

it.runIf(Boolean(process.env.ARCD_PURCHASE_DOSSIER_SNAPSHOT))("consulta o Pix real da OC01865 sem produzir vínculo bancário ou estoque",async()=>{
  const {data}=JSON.parse(readFileSync(process.env.ARCD_PURCHASE_DOSSIER_SNAPSHOT,"utf8"));
  const order=data.pedidos.find(item=>item.numero==="OC01865");
  const original=JSON.stringify(data);
  mocks.command.mockClear();mocks.load.mockResolvedValue({ok:true,banks:[],entries:[]});
  const update=vi.fn();
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<DreReconciliationManager data={data} currentUser={{role:"financeiro"}} obraId={order.obraId} update={update}/>));
  await act(async()=>button("Conciliação integrada ao DRE").click());
  change(field("ID do Pix"),order.pagamentos[0].e2eId);
  expect(container.textContent).toContain("Pagamento direto do cliente já registrado nesta obra");
  expect(button("Selecionar esse movimento")).toBeUndefined();
  expect(button("Confirmar vínculo").getAttribute("aria-disabled")).toBe("true");
  expect(mocks.command).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
  expect(JSON.stringify(data)===original).toBe(true);
});

it("mostra datas em dd/mm/aaaa, não expõe o código interno e desfaz o vínculo na própria linha, com foco no motivo",async()=>{
  mocks.command.mockReset().mockResolvedValue({ok:true,data:{}});
  const link=(id,transactionId)=>({id,transactionId,eventId:`evento-interno-${id}`,status:"active",amountCents:1000});
  mocks.load.mockResolvedValue({ok:true,banks:[
    {id:"b1",direction:"out",status:"pendente",remainingCents:5000,amountCents:5000,description:"PIX da equipe",date:"2026-10-15"},
  ],entries:[],allocations:[link("v1","b1"),link("v2","b1")]});
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<DreReconciliationManager data={{obras:[]}} currentUser={{role:"financeiro"}} update={vi.fn().mockResolvedValue({ok:true})}/>));
  await act(async()=>button("Conciliação integrada ao DRE").click());
  expect(field("1. Movimento bancário").textContent).toContain("15/10/2026");
  expect(container.textContent).not.toMatch(/2026-10-15|evento-interno/);
  expect(container.textContent).toContain("Registro sem descrição");
  change(field("Buscar movimento bancário"),"15/10/2026");
  expect(field("1. Movimento bancário").textContent).toContain("PIX da equipe");
  await act(async()=>button("Confirmar vínculo").click());
  expect(mocks.command).not.toHaveBeenCalled();
  const desfazer=()=>[...container.querySelectorAll("button")].filter(item=>item.textContent==="Desfazer vínculo");
  act(()=>desfazer()[0].click());
  expect(document.activeElement).toBe(field("Motivo para desfazer"));
  act(()=>desfazer()[1].click());
  expect(document.activeElement).toBe(field("Motivo para desfazer"));
  change(field("Motivo para desfazer"),"Lançado errado");
  await act(async()=>field("Motivo para desfazer").form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
  expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({type:"REVERSE_PARTIAL_CASH",payload:{transactionId:"b1",allocationId:"v2",reason:"Lançado errado"}}));
});
