import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import Equipe from "./EquipeView.jsx";
import { applyAdvanceCommand } from "../advance-commands";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { WorkflowContext } from "../../../features/workflow/WorkflowNavigation.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); });
const data = { obras: [{ id: "a", name: "Obra A" }], advances: [], config: {}, employees: [
  { id: "e1", name: "Ana Souza", role: "Pedreira", obra: "a", active: true, startDate: "2026-05-05" },
  { id: "e2", name: "Bia Reis", role: "Pintora", obra: "a", active: true, startDate: "2026-01-05" }] };
const montar = role => {
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  return act(async () => root.render(<Equipe data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role }} dispatchCommand={vi.fn()} />));
};
const nomes = () => [...container.querySelectorAll(".employee-directory__row .mrc-record-action")].map(b => b.textContent);
const ordenar = texto => act(async () => [...container.querySelectorAll("thead button")].find(b => b.textContent.startsWith(texto)).click());

it("a lista ordena por nome e por admissão, nos dois sentidos", async () => {
  await montar("admin");
  expect(nomes()).toEqual(["Ana Souza", "Bia Reis"]);
  await ordenar("Funcionário");
  expect(nomes()).toEqual(["Bia Reis", "Ana Souza"]);
  await ordenar("Admissão");
  expect(nomes()).toEqual(["Bia Reis", "Ana Souza"]);
  await ordenar("Admissão");
  expect(nomes()).toEqual(["Ana Souza", "Bia Reis"]);
});

it("para quem não gerencia, o nome abre a consulta em vez de baixar um PDF", async () => {
  await montar("engenheiro");
  await act(async () => container.querySelector('[aria-label="Abrir ficha de Ana Souza"]').click());
  const painel = document.querySelector("#employee-directory-detail");
  expect(painel.textContent).toContain("Ana Souza");
  expect(painel.textContent).not.toContain("Editar cadastro");
});

it('abre filtrada em "Sem chave PIX" pelo estado lembrado que a Folha deixa', async () => {
  const comPix = { ...data, employees: [{ ...data.employees[0], pixKey: "  " }, { ...data.employees[1], pixKey: "bia@pix.test" }] };
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  const views = new Map([[JSON.stringify(["equipe", "", "pending"]), "no_pix"]]);
  await act(async () => root.render(<WorkflowContext.Provider value={{ views, navigate: vi.fn(), intent: null, scopes: {} }}>
    <Equipe data={comPix} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role: "rh" }} dispatchCommand={vi.fn()} /></WorkflowContext.Provider>));
  expect(nomes()).toEqual(["Ana Souza"]);
  const campo = [...container.querySelectorAll("select")].find(s => [...s.options].some(o => o.value === "no_pix"));
  expect(campo.selectedOptions[0].textContent).toBe("Sem chave PIX");
});

it("a função sugere as que já estão em uso", async () => {
  await montar("admin");
  await act(async () => container.querySelector('[aria-label="Abrir ficha de Ana Souza"]').click());
  const funcao = document.querySelector('input[list="funcoes-em-uso"]');
  expect(funcao.value).toBe("Pedreira");
  expect([...document.querySelectorAll("#funcoes-em-uso option")].map(o => o.value)).toEqual(["Pedreira", "Pintora"]);
});

it("funcionário novo de campo exige escolher a obra em vez de cair na primeira da lista", async () => {
  await montar("admin");
  await act(async () => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Cadastrar funcionário")).click());
  const obra = [...document.querySelectorAll('[role="dialog"] select')].find(s => [...s.options].some(o => o.value === "a"));
  expect(obra.selectedOptions[0].textContent).toBe("Selecione a obra");
  await act(async () => [...document.querySelectorAll('[role="dialog"] button')].find(b => /^(Salvar|Cadastrar)/.test(b.textContent.trim())).click());
  expect(obra.getAttribute("aria-invalid")).toBe("true");
});

it("repetir o cadastro que falhou reenvia o mesmo id e a mesma chave; corrigir o campo apaga o aviso e muda a chave", async () => {
  const dispatchCommand = vi.fn(async () => ({ ok: false, reason: "Sem conexão." }));
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(<Equipe data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role: "admin" }} dispatchCommand={dispatchCommand} />));
  const botao = texto => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === texto).at(-1);
  const campo = rotulo => [...document.querySelectorAll('[role="dialog"] label')].find(l => l.textContent.startsWith(rotulo)).control;
  const digitar = (alvo, valor) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(alvo, valor); alvo.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => botao("Cadastrar funcionário").click());
  await act(async () => botao("Salvar").click());
  expect(document.querySelector(".employee-edit-feedback").textContent).toBe("Confira os campos marcados.");
  expect(campo("Nome completo").getAttribute("aria-invalid")).toBe("true");
  await digitar(campo("Nome completo"), "Carla Dias");
  expect(campo("Nome completo").getAttribute("aria-invalid")).not.toBe("true");
  await digitar(campo("Diária"), "200"); await digitar(campo("Admissão"), "2026-12-01");
  const obra = campo("Obra");
  await act(async () => { obra.value = "a"; obra.dispatchEvent(new Event("change", { bubbles: true })); });
  await act(async () => botao("Salvar").click()); await act(async () => botao("Salvar").click());
  await digitar(campo("Diária"), "210"); await act(async () => botao("Salvar").click());
  const [um, dois, tres] = dispatchCommand.mock.calls.map(([fabrica]) => fabrica(data));
  expect(dois).toEqual(um);
  expect(tres.payload.employee.id).toBe(um.payload.employee.id);
  expect(tres.idempotencyKey).not.toBe(um.idempotencyKey);
});

const montarCom = props => {
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  return act(async () => root.render(<Equipe data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role: "admin" }} {...props} />));
};
const ultimoBotao = texto => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === texto).at(-1);
const abrirDetalhe = async nome => {
  const linha = [...container.querySelectorAll(".employee-directory__row")].find(l => l.textContent.includes(nome));
  await act(async () => [...linha.querySelectorAll("button")].find(b => b.textContent.trim() === "Consultar").click());
};

it("adiantamento: repetir reenvia id e chave, corrigir troca só a chave, e o servidor recusa o segundo; outro lançamento igual tem id novo", async () => {
  let resposta = { ok: false, reason: "Sem resposta." };
  const dispatchCommand = vi.fn(async () => resposta);
  await montarCom({ dispatchCommand });
  await abrirDetalhe("Ana Souza");
  const valor = texto => act(async () => {
    const alvo = [...document.querySelectorAll('[role="dialog"] label')].find(l => l.textContent.startsWith("Valor")).control;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(alvo, texto); alvo.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const abrir = () => act(async () => ultimoBotao("Registrar adiantamento").click());
  const gravar = () => act(async () => [...document.querySelectorAll('[role="dialog"] button')].filter(b => b.textContent.trim() === "Registrar adiantamento").at(-1).click());
  await abrir(); await valor("100"); await gravar(); await gravar();
  await valor("120"); resposta = { ok: true }; await gravar();
  await abrir(); await valor("120"); await gravar();
  const [um, dois, tres, quatro] = dispatchCommand.mock.calls.map(([comando]) => comando);
  expect(dois).toEqual(um);
  expect(tres.payload.advance.id).toBe(um.payload.advance.id);
  expect(tres.idempotencyKey).not.toBe(um.idempotencyKey);
  expect(quatro.payload.advance.id).not.toBe(tres.payload.advance.id);
  const gravado = applyAdvanceCommand(data, um).data;
  expect(applyAdvanceCommand(gravado, tres)).toMatchObject({ ok: false, reason: expect.stringContaining("já foi registrado") });
  expect(applyAdvanceCommand(applyAdvanceCommand(data, tres).data, quatro).data.advances).toHaveLength(2);
});

it("Reativar diz o que se apaga do desligamento e só grava depois da confirmação", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const dispatchCommand = vi.fn(async () => ({ ok: true }));
  const desligada = { ...data, employees: [{ ...data.employees[0], active: false, status: "desligado", endDate: "2026-11-20", terminationReason: "Pedido de demissão" }] };
  await montarCom({ data: desligada, dispatchCommand });
  const situacao = [...container.querySelectorAll("select")].find(s => [...s.options].some(o => o.value === "desligado"));
  await act(async () => { situacao.value = "desligado"; situacao.dispatchEvent(new Event("change", { bubbles: true })); });
  await abrirDetalhe("Ana Souza");
  await act(async () => ultimoBotao("Reativar").click());
  expect(confirm.mock.calls[0][0]).toMatch(/Reativar Ana Souza\?[\s\S]*20\/11\/2026[\s\S]*motivo, tipo e observações/);
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async () => ultimoBotao("Reativar").click());
  expect(dispatchCommand.mock.calls[0][0](desligada).payload.employee).toMatchObject({ active: true, endDate: "" });
  confirm.mockRestore();
});

it("desligar, arquivar e desvincular gravam pelo comando versionado, sobre os dados atuais, sem usar update", async () => {
  const dispatchCommand = vi.fn(async () => ({ ok: true })), update = vi.fn();
  const base = { ...data, employees: [{ ...data.employees[0], version: 3 }] };
  const atual = { ...base, employees: [{ ...base.employees[0], phone: "mudou" }] };
  await montarCom({ data: base, update, dispatchCommand });
  const gravado = () => {
    const [criar, opcoes] = dispatchCommand.mock.calls.at(-1), comando = criar(atual);
    expect(comando).toMatchObject({ type: OPERATIONAL_COMMAND.EMPLOYEE_SAVED, expectedVersion: 3, payload: { employee: { id: "e1", phone: "mudou", lastObra: "a" } } });
    return [comando.payload.employee, opcoes];
  };
  await abrirDetalhe("Ana Souza");
  await act(async () => ultimoBotao("Desvincular da obra").click());
  await act(async () => ultimoBotao("Confirmar desvinculação").click());
  expect(gravado()[0].obra).toBe("");
  await act(async () => ultimoBotao("Desligar").click());
  await act(async () => ultimoBotao("Confirmar desligamento").click());
  const [desligado, opcoes] = gravado();
  expect(desligado).toMatchObject({ active: false, status: "desligado", terminationReason: "Demissão sem justa causa", terminationType: "sem_justa_causa" });
  expect(opcoes).toEqual({ isolateEquipmentFailure: true });
  await act(async () => { const s = [...container.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === "desligado")); s.value = "ativo"; s.dispatchEvent(new Event("change", { bubbles: true })); });
  await abrirDetalhe("Ana Souza");
  await act(async () => ultimoBotao("Arquivar cadastro").click());
  const motivo = document.querySelector('.team-confirm textarea');
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(motivo, "Duplicado"); motivo.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => [...document.querySelectorAll('.team-confirm button')].find(b => b.textContent.trim() === "Arquivar cadastro").click());
  expect(gravado()[0]).toMatchObject({ status: "arquivado", active: false, motivoCancelamento: "Duplicado" });
  expect(dispatchCommand).toHaveBeenCalledTimes(3);
  expect(update).not.toHaveBeenCalled();
});

it("a nota acima dos indicadores repete a lotação filtrada; o topo diz que a tela é da empresa", async () => {
  const { WorkContextStamp } = await import("../../../features/workflow/WorkContextStamp.jsx");
  const topo = document.createElement("div"); document.body.append(topo); const raizTopo = createRoot(topo);
  await montar("admin");
  await act(async () => raizTopo.render(<WorkContextStamp obras={data.obras} />));
  expect(topo.textContent).toBe("EscopoEmpresa · todas as obras");
  const nota = () => container.querySelector("#equipe-escopo");
  expect(nota().textContent).toBe("Escopo: Todas as lotações · filtro desta tela; a Obra em foco não muda");
  expect(container.querySelector('[aria-label="Visão geral da equipe"]').getAttribute("aria-describedby")).toBe("equipe-escopo");
  const lotacao = [...container.querySelectorAll("select")].find(s => [...s.options].some(o => o.value === "__sem_obra__"));
  const escolher = valor => act(async () => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(lotacao, valor); lotacao.dispatchEvent(new Event("change", { bubbles: true })); });
  await escolher("a");
  expect(nota().textContent).toBe("Escopo: Obra Obra A · filtro desta tela; a Obra em foco não muda");
  await escolher("__sem_obra__");
  expect(nota().textContent).toBe("Escopo: Sem lotação · filtro desta tela; a Obra em foco não muda");
  await act(async () => raizTopo.unmount()); topo.remove();
});
