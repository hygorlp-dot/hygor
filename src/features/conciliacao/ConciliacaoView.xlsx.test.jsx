// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import ExcelJS from "exceljs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Conciliacao from "./ConciliacaoView.jsx";

// O defeito de data só aparece a oeste de Greenwich, onde o ERP é usado.
const originalTimezone = process.env.TZ;
let root, container, toast;
const data = { obras: [], transacoes: [], employees: [], titulosFolha: [], pagamentosFolha: [], notasFiscais: [], pedidos: [],
  medicoes: [], medicoesTerc: [], terceirizados: [], attendance: {}, fornecedores: [], pagamentos: [], payments: [], extratos: [],
  contasBancarias: [], categoriasDesp: [] };

beforeEach(() => {
  process.env.TZ = "America/Sao_Paulo";
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  toast = vi.fn();
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  act(() => root.render(<Conciliacao data={data} update={vi.fn()} showToast={toast} currentUser={{ id: "operador", role: "admin" }}/>));
});
afterEach(() => {
  act(() => root.unmount()); container.remove();
  if (originalTimezone === undefined) delete process.env.TZ; else process.env.TZ = originalTimezone;
});

const importWorkbook = async rows => {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Extrato").addRows(rows);
  const bytes = await workbook.xlsx.writeBuffer();
  const file = new File([bytes], "extrato.xlsx");
  if (!file.arrayBuffer) file.arrayBuffer = async () => bytes;
  const input = container.querySelector('input[type="file"][accept*=".xlsx"]');
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  await act(async () => { input.dispatchEvent(new Event("change", { bubbles: true })); });
  await vi.waitFor(() => { if (!document.body.textContent.includes("extrato.xlsx")) throw Error(JSON.stringify(toast.mock.calls)); }, { timeout: 8000 });
  return [...document.querySelectorAll("tr")].map(row => [...row.querySelectorAll("td")].map(cell => cell.textContent.replace(/\s/g, " ")));
};

it("lê data e centavos das células numéricas do Excel sem alterar o movimento", async () => {
  expect(new Date("2026-12-10T00:00:00Z").getDate()).toBe(9);
  const rows = (await importWorkbook([
    ["Data", "Histórico", "Valor"],
    [new Date("2026-12-10T00:00:00Z"), "Fornecedor teste", -1234.56],
    [new Date("2026-12-11T00:00:00Z"), "Cliente teste", 1500],
    ["12/12/2026", "Texto brasileiro", "1.234,56"],
  ])).filter(cells => /teste|brasileiro/.test(cells[2] || ""));
  expect(rows.map(cells => cells.slice(1, 4))).toEqual([
    ["10/12/2026", "Fornecedor teste", "-R$ 1.234,56"],
    ["11/12/2026", "Cliente teste", "R$ 1.500,00"],
    ["12/12/2026", "Texto brasileiro", "R$ 1.234,56"],
  ]);
});

const previewText = () => document.querySelector(".financial-preview").textContent.replace(/\s/g, " ");

it("mostra os totais do arquivo e confirma a coluna de saldo", async () => {
  await importWorkbook([["Data", "Histórico", "Valor", "Saldo"], ["10/12/2026", "Entrada", 1500, 1600], ["11/12/2026", "Saída", -200.5, 1399.5]]);
  const totals = [...document.querySelectorAll('[aria-label="Totais do arquivo"] > div')].map(item => item.textContent.replace(/\s/g, " "));
  expect(totals).toEqual(["EntradasR$ 1.500,001 movimento", "Saídas-R$ 200,501 movimento", "Entradas menos saídasR$ 1.299,50Arquivo inteiro",
    "Saldo final no arquivoR$ 1.399,50Último saldo do extrato"]);
  expect(previewText()).toContain("conferem com a coluna de saldo do arquivo, exceto o movimento mais antigo");
});

it("avisa quando o valor não acompanha o saldo", async () => {
  await importWorkbook([["Data", "Histórico", "Valor", "Saldo"], ["10/12/2026", "Entrada", 1500, 1600], ["11/12/2026", "Saída sem sinal", 200, 1400]]);
  expect(previewText()).toContain("a partir da linha 3");
  expect(previewText()).not.toContain("Saldo final no arquivo");
});

it("não mostra totais de um lote com linha inválida", async () => {
  await importWorkbook([["Data", "Histórico", "Valor"], ["10/12/2026", "Entrada", 1500], ["11/12/2026", "Ruim", "abc"]]);
  expect(previewText()).toContain("Inválida");
  expect(document.querySelector('[aria-label="Totais do arquivo"]')).toBeNull();
});
