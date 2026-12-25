import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useEquipeObras } from "../useEquipeObras";
import EquipeObrasView from "./EquipeObrasView.jsx";

vi.mock("../useEquipeObras", () => ({ useEquipeObras: vi.fn() }));

let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); });
const render = estado => {
  vi.mocked(useEquipeObras).mockReturnValue({ online: true, carregando: false, carregar: vi.fn(), ...estado });
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  act(() => root.render(<EquipeObrasView />));
};
const botao = texto => [...container.querySelectorAll("button")].find(el => el.textContent.trim() === texto);

it("sem consulta válida mostra só o erro, com Tentar de novo, sem indicadores vazios nem avisos repetidos", () => {
  const carregar = vi.fn();
  render({ snapshot: null, erro: "O servidor devolveu uma consulta incompleta da equipe. Nada foi alterado.", carregar });
  expect(container.querySelectorAll('[role="alert"]')).toHaveLength(1);
  expect(container.textContent).not.toContain("mantendo a última consulta");
  expect(container.textContent).not.toContain("Aguardando consulta");
  expect(container.textContent).not.toContain("Em atividade");
  expect(container.textContent).toContain("Consulta não concluída");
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
