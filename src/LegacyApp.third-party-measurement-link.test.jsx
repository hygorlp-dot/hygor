import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MedicaoEvolucao, TerceirosNaMedicao } from "./domains/medicoes/components/MedicaoEvolucao.jsx";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// O botão real participa do contrato de interação da medição. Substituí-lo
// por null escondia todos os controles após a adoção do botão compartilhado.
vi.mock("./components/ui/input", () => ({ Input: () => null }));
vi.mock("./components/ui/label", () => ({ Label: () => null }));
vi.mock("./components/ui/card", () => ({
  Card: () => null, CardHeader: () => null, CardTitle: () => null,
  CardDescription: () => null, CardContent: () => null, CardFooter: () => null,
}));
vi.mock("./components/ui/tabs", () => ({
  Tabs: () => null, TabsList: () => null, TabsTrigger: () => null, TabsContent: () => null,
}));

// O painel da obra saiu de LegacyApp.jsx em 11/12/2026 para src/features/obra/ObraDetalhe.jsx; as checagens valem para os dois arquivos.
const source = ["src/LegacyApp.jsx", "src/features/obra/ObraDetalhe.jsx"]
  .map(file => readFileSync(resolve(process.cwd(), file), "utf8")).join("\n");
let root, container;
beforeEach(() => vi.stubGlobal("matchMedia", vi.fn(() => ({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
afterEach(() => { act(() => root?.unmount()); container?.remove(); vi.unstubAllGlobals(); });

const data = {
  obras: [{ id: "ca106", name: "CA1-06" }],
  terceirizados: [{ id: "jh", name: "JOSÉ HENRIQUE", specialty: "eletricista", obraId: "ca106", tipoContrato: "medicao", contractValue: 6600, version: 3,
    etapas: [{ id: "inf", nome: "INFRAESTRUTURA", valor: 2900, ordem: 0 }, { id: "cab", nome: "CABEAMENTO", valor: 2900, ordem: 1 }, { id: "qdc", nome: "QDC", valor: 800, ordem: 2 }] }],
  medicoesTerc: [
    { id: "m1", tercId: "jh", data: "2026-09-01", status: "aprovada", total: 2900, itens: [{ etapaId: "inf", pctAcum: 100 }] },
    { id: "m2", tercId: "jh", data: "2026-09-20", status: "rascunho", total: 1450, itens: [{ etapaId: "cab", pctAcum: 50 }] },
  ],
};

test("a aba Medição da obra mostra os terceirizados, vincula etapa a serviço e abre a medição do contrato", async () => {
  const commands = [], abertos = [];
  const dispatchCommand = async build => { commands.push(build(data)); return { ok: true }; };
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(<TerceirosNaMedicao data={data} obraId="ca106" tarefas={[{ id: "t-elet", nome: "INSTALAÇÕES ELÉTRICAS" }]}
    currentUser={{ id: "u", nome: "Eng", role: "engenheiro" }} dispatchCommand={dispatchCommand} showToast={() => {}}
    onAbrirTerceiro={(id, nova) => abertos.push([id, nova])} />));

  const text = container.textContent;
  expect(text).toContain("JOSÉ HENRIQUE");
  expect(text).toContain("43,9%");
  expect(text).toContain("1 aguardando aprovação");
  expect(text).toContain("50% enviado");

  const select = container.querySelector('select[aria-label="Serviço do planejamento para a etapa CABEAMENTO"]');
  await act(async () => { select.value = "t-elet"; select.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(commands[0]).toMatchObject({ type: "ETAPAS_CONTRATO_TERCEIRO_SALVAS", expectedVersion: 3, payload: { contractId: "jh" } });
  expect(commands[0].payload.stages.map(s => s.tarefaId || "")).toEqual(["", "t-elet", ""]);

  await act(async () => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Nova medição")).click());
  expect(abertos).toEqual([["jh", true]]);
}, 60000);

test("sem planejamento, a seção explica como ligar as etapas ao avanço físico", async () => {
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(<TerceirosNaMedicao data={data} obraId="ca106" tarefas={[]} currentUser={{ role: "engenheiro" }} dispatchCommand={null} />));
  expect(container.textContent).toContain("Cadastre os serviços no Planejamento");
  expect(container.querySelector("select")).toBeNull();
}, 60000);

test("sem serviços, Confirmar medição fica bloqueado com motivo e Medir terceirizados abre o único contrato", async () => {
  const update = vi.fn(), dispatchCommand = vi.fn(), abrirPlano = vi.fn(), abrirTerceiro = vi.fn();
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(<MedicaoEvolucao data={data} obraIdFixo="ca106" update={update}
    currentUser={{role:"engenheiro"}} dispatchCommand={dispatchCommand}
    onAbrirPlanejamento={abrirPlano} onAbrirTerceiro={abrirTerceiro} />));
  const button = label => [...container.querySelectorAll("button")].find(b => b.textContent.trim() === label);
  const confirmar = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Confirmar medição"));
  expect(confirmar.disabled).toBe(true);
  expect(document.getElementById(confirmar.getAttribute("aria-describedby")).textContent).toContain("precisa dos serviços do Planejamento");
  expect(container.textContent).toContain("Esta obra ainda não tem serviços no Planejamento.");
  expect(container.textContent).not.toContain("Buscar serviço da medição");
  await act(async () => confirmar.click());
  expect(abrirTerceiro).not.toHaveBeenCalled();
  expect(container.textContent).not.toContain("Confirmar e congelar");
  expect(update).not.toHaveBeenCalled();
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async () => button("Abrir Planejamento").click());
  expect(abrirPlano).toHaveBeenCalledWith("ca106");
  await act(async () => button("Medir terceirizados").click());
  expect(abrirTerceiro).toHaveBeenCalledWith("jh", true);
  expect(abrirTerceiro).toHaveBeenCalledTimes(1);
  await act(async () => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Nova medição")).click());
  expect(abrirTerceiro).toHaveBeenCalledWith("jh", true);
}, 60000);

test("sem planejamento, vários contratos exigem escolher o terceirizado da obra", async () => {
  const abrirTerceiro = vi.fn();
  const multiple = {...data, terceirizados:[...data.terceirizados,{...data.terceirizados[0],id:"segundo",name:"Segundo contrato"},{...data.terceirizados[0],id:"outra",obraId:"outra",name:"Outra obra"}]};
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(<MedicaoEvolucao data={multiple} obraIdFixo="ca106" update={vi.fn()} onAbrirTerceiro={abrirTerceiro} />));
  await act(async () => [...container.querySelectorAll("button")].find(b=>b.textContent.trim()==="Medir terceirizados").click());
  const dialog = document.body.querySelector('[role="dialog"]');
  expect(dialog.textContent).toContain("Escolha o contrato");
  expect(dialog.textContent).not.toContain("Outra obra");
  expect(abrirTerceiro).not.toHaveBeenCalled();
  await act(async () => [...dialog.querySelectorAll("button")].find(b=>b.textContent.includes("Segundo contrato")).click());
  expect(abrirTerceiro).toHaveBeenCalledWith("segundo",true);
}, 60000);

test("sem contratos, o botão explica o cadastro necessário", async () => {
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(<MedicaoEvolucao data={{...data,terceirizados:[]}} obraIdFixo="ca106" update={vi.fn()} />));
  await act(async () => [...container.querySelectorAll("button")].find(b=>b.textContent.trim()==="Medir terceirizados").click());
  expect(document.body.querySelector('[role="dialog"]').textContent).toContain("Nenhum contrato de terceirizado por medição nesta obra");
}, 60000);

test("com serviços, Confirmar medição abre o boletim como antes", async () => {
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  const plannedData = {...data, planos:[{obraId:"ca106", tarefas:[{id:"t1",nome:"Instalações",progresso:25}]}]};
  await act(async () => root.render(<MedicaoEvolucao data={plannedData} obraIdFixo="ca106" update={vi.fn()} />));
  expect(container.querySelector('[aria-label="Como iniciar a medição"]')).toBeNull();
  await act(async () => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Confirmar medição")).click());
  expect(document.body.querySelector('[role="dialog"]').textContent).toContain("Confirmar e congelar");
  expect(container.textContent).toContain("Instalações");
}, 60000);

test("fiação: boletim usa a proposta do terceirizado e a obra navega até o contrato", () => {
  const medicao = readFileSync(resolve(process.cwd(), "src/domains/medicoes/components/MedicaoEvolucao.jsx"), "utf8");
  expect(medicao).toContain("String(propostaBoletim(t))");
  expect(medicao).toContain("pctTerceiros: terceiro.pct");
  expect(source).toContain("export { MedicaoEvolucao, TerceirosNaMedicao }");
  expect(medicao).toContain("<TerceirosNaMedicao");
  expect(source).toContain('abrirModuloDaObra("terc")');
  expect(source).toContain("contratoInicial={terceiroAlvo}");
});
