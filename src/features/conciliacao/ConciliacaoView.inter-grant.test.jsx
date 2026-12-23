// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands.js";
import Conciliacao from "./ConciliacaoView.jsx";

let root, container;
const data = { obras: [], transacoes: [],
  contasBancarias: [{ id: "inter", nome: "Conta Inter", banco: "Banco Inter", tipo: "corrente", ativa: true }] };
const engineer = { id: "eng", role: "engenheiro", obraId: "", active: true, accessTabs: ["conc"],
  grantedCommands: [OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED] };

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const interButton = user => {
  act(() => root.render(<Conciliacao data={data} update={vi.fn()} showToast={vi.fn()} currentUser={user}/>));
  return [...container.querySelectorAll("button")].find(button => button.textContent === "Consultar Banco Inter");
};

it("mostra a consulta ao Inter a quem tem a ação liberada e já traz a conta", () => {
  const button = interButton(engineer);
  expect(button).toBeTruthy();
  act(() => button.click());
  const select = document.querySelector('select[name="accountId"]');
  expect(select.value).toBe("inter");
  expect([...select.options].map(option => option.textContent)).toEqual(["Selecione a conta", "Conta Inter"]);
});

it.each([["sem a ação", { grantedCommands: [] }], ["restrito a uma obra", { obraId: "obra-a" }]])("não mostra a consulta: %s", (_label, change) => {
  expect(interButton({ ...engineer, ...change })).toBeUndefined();
});
