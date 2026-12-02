import { expect, test } from "vitest";
import { buildFieldEquipmentRows } from "./field-checklist.js";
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
