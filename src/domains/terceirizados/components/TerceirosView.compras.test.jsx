import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import Terceiros from "./TerceirosView.jsx";

const data = {
  obras: [{ id: "o-1", name: "Residencial Alameda" }],
  terceirizados: [{ id: "t-1", prestadorId: "p-1", name: "Elétrica Lima", specialty: "eletricista", obraId: "o-1",
    contractValue: 5000, situacao: "andamento", active: true, tipoContrato: "medicao", documentos: [] }],
};
const mounted = [];
afterEach(() => { mounted.splice(0).forEach(({ root, container }) => { act(() => root.unmount()); container.remove(); }); });

function montar(role, update = vi.fn(async () => ({ ok: true }))) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<Terceiros data={data} update={update} showToast={() => {}}
    currentUser={{ id: "u", nome: "Rickaely", role }}/>));
  mounted.push({ root, container });
  return container;
}
const botoes = container => [...container.querySelectorAll("button")].map(item => item.textContent.trim());

it("Suprimentos lança contrato, mas não vê medições, pagamentos nem o total pago", () => {
  const container = montar("compras");
  expect(botoes(container)).toContain("Novo contrato");
  expect(botoes(container).some(texto => /^Medições|^Pagamentos/.test(texto))).toBe(false);
  expect(container.textContent).toContain("Documentos críticos");
  expect(container.textContent).not.toContain("Histórico acumulado");
});

it("o perfil somente leitura continua sem Novo contrato", () => {
  expect(botoes(montar("visualizador"))).not.toContain("Novo contrato");
});
