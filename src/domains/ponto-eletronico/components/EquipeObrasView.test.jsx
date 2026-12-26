import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useEquipeObras } from "../useEquipeObras";
import { setWorkContextObra, workContextObraId } from "../../../features/workflow/work-context.js";
import EquipeObrasView from "./EquipeObrasView.jsx";

vi.mock("../useEquipeObras", () => ({ useEquipeObras: vi.fn() }));

let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); setWorkContextObra(""); });
const render = (estado, props = {}) => {
  vi.mocked(useEquipeObras).mockReturnValue({ online: true, carregando: false, carregar: vi.fn(), ...estado });
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  act(() => root.render(<EquipeObrasView {...props} />));
};
const botao = texto => [...container.querySelectorAll("button")].find(el => el.textContent.trim() === texto);

it("sem consulta válida mostra só o erro, com Tentar de novo, sem indicadores vazios nem avisos repetidos", () => {
  const carregar = vi.fn();
  render({ snapshot: null, erro: "O servidor devolveu uma consulta incompleta da equipe. Nada foi alterado.", carregar });
  expect(container.querySelectorAll('[role="alert"]')).toHaveLength(1);
  expect(container.textContent).not.toContain("mantendo a última consulta");
  expect(container.textContent).not.toContain("Aguardando consulta");
  expect(container.textContent).not.toContain("Em atividade");
  expect(container.textContent).toContain("As batidas continuam guardadas; só a consulta falhou");
  expect(container.textContent).toContain("O servidor devolveu uma consulta incompleta da equipe.");
  expect(botao("Atualizar")).toBeUndefined();
  act(() => botao("Tentar de novo").click());
  expect(carregar).toHaveBeenCalledOnce();
});

it("com consulta anterior e falha nova diz a hora mostrada num só aviso", () => {
  const snapshot = { dia: "2026-12-25", fuso: "America/Recife", servidorMs: "2026-12-25T14:15:00Z", obras: [{ id: "a", name: "Obra A" }], pessoas: [], limitacoes: [] };
  render({ snapshot, erro: "Falha de conexão." });
  const alertas = container.querySelectorAll('[role="alert"]');
  expect(alertas).toHaveLength(1);
  expect(alertas[0].textContent).toContain("Mostrando a consulta das 11:15");
  expect(container.textContent).not.toContain("Consulta automática a cada 20 segundos");
});

it("o indicador filtra a situação sem zerar os outros, e as obras vazias aparecem pelo nome", () => {
  const pessoa = (id, nome, situacao, obraId = "") => ({ id, nome, situacao, obraId, pendencias: [], eventos: [] });
  render({ snapshot: { dia: "2026-12-25", fuso: "America/Recife", servidorMs: "2026-12-25T14:15:00Z", limitacoes: [], obras: [{ id: "a", name: "Obra A" }, { id: "b", name: "Obra B" }],
    pessoas: [pessoa("1", "Ana", "atividade", "a"), pessoa("2", "Bia", "falta")] } });
  const kpi = rotulo => [...container.querySelectorAll(".mrc-kpi__action")].find(el => el.textContent.startsWith(rotulo));
  expect(container.querySelectorAll(".mrc-kpi__action")).toHaveLength(4);
  expect(container.querySelector(".mrc-task-disclosure").textContent).toContain("Obra B");
  act(() => kpi("Faltas confirmadas").click());
  expect(kpi("Faltas confirmadas").getAttribute("aria-pressed")).toBe("true");
  expect(kpi("Em atividade").querySelector("strong").textContent).toBe("1");
  expect(container.querySelectorAll(".equipe-obras__pessoa")).toHaveLength(1);
  // Com resultado na lista, o filtro também sai num clique só.
  act(() => botao("Limpar filtros").click());
  expect(kpi("Faltas confirmadas").getAttribute("aria-pressed")).toBe("false");
  expect(container.querySelectorAll(".equipe-obras__pessoa")).toHaveLength(2);
  expect(botao("Limpar filtros")).toBeUndefined();
});

const umaPessoa = situacao => ({ dia: "2026-12-25", fuso: "America/Recife", servidorMs: "2026-12-25T14:15:00Z", limitacoes: [], obras: [{ id: "a", name: "Obra A" }, { id: "b", name: "Obra B" }],
  pessoas: [{ id: "1", nome: "Ana", situacao, obraId: "", obraRegistradaId: "", obraPrevistaId: "b", pendencias: [], eventos: [] }] });

it("um só campo de situação acompanha o indicador", () => {
  render({ snapshot: umaPessoa("sem_registro") });
  const campo = [...container.querySelectorAll("select")].find(el => [...el.options].some(o => o.text === "Todas as situações"));
  expect(campo.options).toHaveLength(9);
  act(() => [...container.querySelectorAll(".mrc-kpi__action")].find(el => el.textContent.startsWith("Sem registro")).click());
  expect(campo.value).toBe("sem_registro");
});

it("Consultar ponto eletrônico leva a obra da pessoa", () => {
  const onTab = vi.fn();
  render({ snapshot: umaPessoa("sem_registro") }, { onTab, allowedTabs: ["ponto_app"] });
  act(() => container.querySelector(".equipe-obras__pessoa").click());
  act(() => [...document.querySelectorAll('[role="dialog"] button')].find(b => b.textContent === "Consultar ponto eletrônico").click());
  expect(onTab).toHaveBeenCalledWith("ponto_app");
  expect(workContextObraId()).toBe("b");
});
