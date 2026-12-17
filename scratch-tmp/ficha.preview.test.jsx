import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { it, vi } from "vitest";
import { writeFileSync } from "node:fs";
import Equipamentos from "../src/domains/equipamentos/components/EquipamentosView.jsx";
import { buildRentalData } from "../src/domains/equipamentos/rental-operations.fixture.js";

it("gera a ficha", async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const data = buildRentalData();
  const hoje = new Date().toISOString().slice(0, 10);
  data.locacoesEquip.forEach(l => { if (l.id === "L3") l.inicio = "2099-01-01"; });
  data.obras[0].address = "Rua das Palmeiras, 120 - Setor Sul"; data.obras[0].engineer = "Eng. Carla Souza";
  data.config = { companyName: "MARCELL Construtora" };
  let html = "";
  vi.spyOn(window, "open").mockReturnValue({ document: { open() {}, write(h) { html = h; }, close() {} }, focus() {}, print() {} });
  const el = document.createElement("div"); document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<Equipamentos data={data} update={() => {}} showToast={() => {}} currentUser={{ id: "u1", role: "admin" }} dispatchCommand={null} />));
  const tab = [...el.querySelectorAll("button")].find(b => b.textContent.trim().startsWith("Locações"));
  await act(async () => tab.click());
  const btn = [...el.querySelectorAll("button")].find(b => b.textContent.includes("Ficha de contagem"));
  await act(async () => btn.click());
  writeFileSync(process.env.FICHA_OUT, html);
  console.log("HTML bytes", html.length, "hoje", hoje);
});
