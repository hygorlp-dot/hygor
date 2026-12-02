import { expect, test } from "vitest";
import { buildFieldEquipmentRows, fieldEquipmentChecklistHtml } from "./field-checklist.js";
import { buildEquipmentRegistry } from "./registry.js";
import { buildRentalRows } from "./rental-operations.js";
import { buildRentalData, HOJE } from "./rental-operations.fixture.js";

const periodo = { inicio: "2026-09-01", fim: "2026-09-30" };
const checklist = data => buildFieldEquipmentRows(data, buildRentalRows(data, { periodo, hoje: HOJE }), "ob-a", periodo, HOJE);

test("reúne locações sobrepostas sem repetir o equipamento e exclui outros recortes", () => {
  const data = buildRentalData();
  data.locacoesEquip.push({ ...data.locacoesEquip[0], id: "replica" });
  data.equipamentos.push({ id: "perfuratriz", nome: "Perfuratriz", ativo: true });
  data.locacoesEquip.push({ id: "furos", equipamentoId: "perfuratriz", obraId: "ob-a", inicio: "2026-09-14", quantidade: 1, status: "ativa" });

  expect(checklist(data).map(({ name, measure }) => [name, measure])).toEqual([
    ["Andaime tubular", "Quantidade de andaimes"],
    ["BETONEIRA 400 L", "Dias trabalhados"],
    ["Perfuratriz", "Furos executados"],
  ]);
});

test("inclui unidade fisicamente vinculada que saiu antes do fim do período", () => {
  const data = buildRentalData();
  const gerador = buildEquipmentRegistry(data).units.find(unit => unit.assetTag === "EQ-051");
  data.locacoesEquip = [{ id: "outro-contrato", obraId: "ob-b", equipamentoId: "eq-ger", inicio: "2026-09-02", quantidade: 1, status: "ativa" }];
  data.transferenciasEquip = [
    { equipmentUnitId: gerador.id, data: "2026-08-28", deLocationId: "depot", paraObraId: "ob-a", physicalRegistryMovement: true },
    { equipmentUnitId: gerador.id, data: "2026-09-08", deObraId: "ob-a", paraObraId: "ob-b", physicalRegistryMovement: true },
  ];

  expect(checklist(data)).toEqual([{ key: `unit:${gerador.id}`, name: "Gerador 5 kVA", reference: "EQ-051", measure: "Dias trabalhados" }]);
});

test("mantém até sete obras na mesma tabela com todos os campos para preencher vazios", () => {
  const works = Array.from({ length: 8 }, (_, index) => ({
    label: `Obra ${index + 1}`,
    rows: index === 0 ? [{ key: "andaime", name: "Andaime", reference: "", measure: "Quantidade de andaimes" }] : [],
  }));
  const seven = fieldEquipmentChecklistHtml({ works: works.slice(0, 7), periodo });
  expect(seven.match(/<thead>/g)).toHaveLength(1);
  expect(seven.match(/<th scope="col"/g)).toHaveLength(9);
  expect(seven.match(/<td(?: class="no-assignment"[^>]*)?><\/td>/g)).toHaveLength(28);
  expect(fieldEquipmentChecklistHtml({ works, periodo }).match(/<thead>/g)).toHaveLength(2);
});

test("agrupa ferramentas equivalentes e inclui a frota ativa sem vínculos", () => {
  const works = [
    { label: "Obra A", rows: [{ name: "RISCADEIRA", measure: "Dias trabalhados" }] },
    { label: "Obra B", rows: [{ name: "RISCADEIRA REVESTIMENTO", measure: "Dias trabalhados" }] },
  ];
  const catalog = [
    { nome: "RISCADEIRA", quantidadeTotal: 4 },
    { nome: "RISCADEIRA REVESTIMENTO", quantidadeTotal: 1 },
    { nome: "RISCADEIRA", quantidadeTotal: 40, ativo: false },
    { nome: "Vibrador de concreto" },
    { nome: "VIBRADOR DE CONCRETO" },
    { nome: "Compactador a percussão" },
    { nome: "Equipamento inativo", ativo: false },
  ];
  const html = fieldEquipmentChecklistHtml({ works, periodo, catalog });
  expect(html.match(/Riscadeira<small>/g)).toHaveLength(1);
  expect(html.match(/Vibrador<small>/g)).toHaveLength(1);
  expect(html).toContain("Compactador<small>");
  expect(html).not.toContain("Equipamento inativo");
  expect(html).toMatch(/Riscadeira<small>Dias trabalhados<\/small><\/th>\s*<td class="fleet-total">5<\/td><td><\/td><td><\/td>/);
  expect(html.match(/class="no-assignment"/g)).toHaveLength(4);
});
