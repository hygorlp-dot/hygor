import { escapeHtml } from "../../legacy/format.js";
import { deriveEquipmentLocations, physicalIdentityForRecord } from "./registry.js";
import { normalizeText } from "./rental-operations.js";
import { addDays, formatDateFull, isIso } from "./rental-period.js";

function measureFor(equipment, name) {
  const type = normalizeText([name, equipment?.categoria, equipment?.imagemTipo].filter(Boolean).join(" "));
  if (/\bperfuratri(?:z|zes)\b/.test(type)) return "Furos executados";
  if (/\bandaimes?\b/.test(type)) return "Quantidade de andaimes";
  return "Dias trabalhados";
}

export function buildFieldEquipmentRows(data, rentals, obraId, periodo, hoje) {
  const equipmentById = new Map((data.equipamentos || []).map(item => [String(item.id), item]));
  const rows = new Map();
  const coveredWithoutIdentity = new Set();
  const end = periodo.fim < hoje ? periodo.fim : hoje;
  if (end < periodo.inicio) return [];

  const add = (key, name, reference, equipment) => {
    if (!rows.has(key)) rows.set(key, { key, name, reference: reference || "", measure: measureFor(equipment, name) });
  };

  for (const row of rentals) {
    if (row.obraId !== obraId || row.cancelada || !isIso(row.inicio) || row.inicio > end || (row.fim && row.fim < periodo.inicio)) continue;
    const equipment = equipmentById.get(row.equipamentoId);
    const name = row.equipamentoNome;
    const identity = physicalIdentityForRecord(data, row.rental, equipment);
    if (row.rental.equipmentUnitIds?.length && identity.unitIds.length && measureFor(equipment, name) !== "Quantidade de andaimes") {
      identity.unitIds.forEach((id, index) => add(`unit:${id}`, name, identity.assetTags[index], equipment));
      continue;
    }
    if (row.rental.equipmentLotId) {
      add(`lot:${row.rental.equipmentLotId}`, name, identity.lotCode, equipment);
      continue;
    }
    coveredWithoutIdentity.add(row.equipamentoId);
    add(`equipment:${row.equipamentoId || row.id}`, name, row.equipamentoCodigo, equipment);
  }

  const movements = (data.transferenciasEquip || []).filter(item => item.physicalRegistryMovement && item.status !== "cancelada");
  if (movements.length) {
    const physicalRegistry = {
      equipamentos: data.equipamentos,
      equipmentModels: data.equipmentModels,
      equipmentUnits: data.equipmentUnits,
      equipmentLots: data.equipmentLots,
      transferenciasEquip: movements,
    };
    const dates = new Set([end]);
    for (const movement of movements) {
      if (String(movement.deLocationId || movement.deObraId) === obraId && isIso(movement.data) && movement.data > periodo.inicio && movement.data <= end) {
        dates.add(addDays(movement.data, -1));
      }
    }
    for (const date of dates) {
      const registry = deriveEquipmentLocations(physicalRegistry, date);
      const units = new Map(registry.units.map(unit => [unit.id, unit]));
      const lots = new Map(registry.lots.map(lot => [lot.id, lot]));
      const models = new Map(registry.models.map(model => [model.id, model]));
      for (const location of registry.allocations) {
        if (location.type !== "work" || location.locationId !== obraId) continue;
        const unit = units.get(location.unitId);
        const lot = lots.get(location.lotId);
        const model = models.get(location.modelId);
        const source = unit || lot || model;
        const equipmentId = String(source?.legacySourceId || source?.sourceEquipmentId || model?.legacySourceId || "");
        if (coveredWithoutIdentity.has(equipmentId)) continue;
        const equipment = equipmentById.get(equipmentId);
        add(location.unitId ? `unit:${location.unitId}` : `lot:${location.lotId}`,
          equipment?.nome || model?.name || "Equipamento sem cadastro", unit?.assetTag || lot?.lotCode || "", equipment || { categoria: model?.category });
      }
    }
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }) || a.reference.localeCompare(b.reference, "pt-BR", { numeric: true }));
}

const WORKS_PER_PRINT_GROUP = 7;

function checklistTable(works) {
  const equipmentByKey = new Map();
  for (const work of works) {
    for (const equipment of work.rows) {
      if (!equipmentByKey.has(equipment.key)) equipmentByKey.set(equipment.key, equipment);
    }
  }
  const keysByWork = works.map(work => new Set(work.rows.map(row => row.key)));
  const equipment = [...equipmentByKey.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", { numeric: true }) || a.reference.localeCompare(b.reference, "pt-BR", { numeric: true }),
  );
  const line = row => `<tr><th scope="row">${row ? `${escapeHtml(row.name)}<small>${escapeHtml([row.reference, row.measure].filter(Boolean).join(" · "))}</small>` : ""}</th>${
    keysByWork.map(keys => row && !keys.has(row.key) ? '<td class="no-assignment" aria-label="Sem vínculo no período"></td>' : "<td></td>").join("")
  }</tr>`;
  const headings = works.map(work => `<th scope="col">${escapeHtml(work.label)}</th>`).join("");
  return `<table aria-label="Controle manual de equipamentos"><colgroup><col class="equipment-col">${works.map(() => "<col>").join("")}</colgroup>
    <thead><tr><th scope="col">Equipamento</th>${headings}</tr></thead>
    <tbody>${equipment.map(line).join("")}${Array.from({ length: 3 }, () => line()).join("")}</tbody></table>
    <div class="signoff"><span>Observações</span><span>Mestre de obras</span><span>Assinatura</span><span>Data</span></div>`;
}

export function fieldEquipmentChecklistHtml({ works, periodo }) {
  const sections = [];
  for (let index = 0; index < works.length; index += WORKS_PER_PRINT_GROUP) {
    sections.push(`<section>
      <h1>Checklist de equipamentos em obra</h1>
      <p><strong>Período</strong> ${formatDateFull(periodo.inicio)} a ${formatDateFull(periodo.fim)}</p>
      <p>Preencha o total apurado por obra. Use 0 se não houve uso ou execução. Células cinzas indicam equipamento sem vínculo no período.</p>
      ${checklistTable(works.slice(index, index + WORKS_PER_PRINT_GROUP))}</section>`);
  }
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Checklist de equipamentos em obra</title>
    <style>
      @page{size:A4 landscape;margin:12mm 10mm 14mm}
      body.field-checklist[data-marcell-report]{margin:auto;max-width:277mm;padding:4mm;color:CanvasText;color-scheme:light}
      .field-checklist .mrc-report-watermark{display:none}
      .field-checklist table{width:100%;table-layout:fixed;border-collapse:collapse;margin-block:4mm}
      .field-checklist .equipment-col{width:36%}
      body.field-checklist[data-marcell-report] :is(th,td){border:1px solid currentColor!important;text-align:start;padding:2mm;overflow-wrap:anywhere;font-size:11.5px!important}
      body.field-checklist[data-marcell-report] tbody th{background:Canvas!important;color:CanvasText!important;font-weight:400!important}
      .field-checklist tbody :is(th,td){height:11mm;vertical-align:middle}
      .field-checklist th small{display:block;margin-block-start:1mm}
      .field-checklist .no-assignment{background:color-mix(in srgb, Canvas 93%, CanvasText)}
      .field-checklist h1{margin-block:0 2mm}
      .field-checklist p{margin-block:2mm}
      .field-checklist .signoff{break-inside:avoid;display:grid;grid-template-columns:3fr 2fr 2fr 1fr;gap:6mm;padding-block-start:7mm}
      .field-checklist .signoff span{border-block-start:1px solid currentColor;padding-block-start:2mm}
      @media print{
        body.field-checklist[data-marcell-report]{max-width:none;margin:0;padding:0}
        body.field-checklist[data-marcell-report] thead th{background:Canvas!important}
        .field-checklist section+section{break-before:page}
      }
    </style></head><body class="field-checklist">
    <button type="button" class="print-btn" onclick="window.print()">Imprimir checklist</button>
    ${sections.join("")}</body></html>`;
}
