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

const CHECKLIST_NAMES = new Map([
  ["andaimes 1,50m prensado chapa", "Andaime"],
  ["betoneira, capacidade nominal 400 l, capacidade de mistura 280 l, motor eletrico trifasico 220/380 v, potencia 2 cv, sem carregador", "Betoneira"],
  ["bomba submersivel", "Bomba submersível"],
  ["compactador a percussao", "Compactador"],
  ["lixadeira angular", "Lixadeira"],
  ["martelete 11kg", "Martelete 11 kg"],
  ["martelo rompedor 11kg 11316- profissional 1500w azul 220v 50/60", "Martelete 11 kg"],
  ["martelete rompedor 3kg 24mm makita azul 220v", "Martelete 3 kg"],
  ["misturador de argamassa", "Misturador"],
  ["perfuratriz de concreto", "Perfuratriz"],
  ["plataforma de andaime", "Plataforma de andaime"],
  ["plataformas de andaime", "Plataforma de andaime"],
  ["riscadeira", "Riscadeira"],
  ["riscadeira revestimento", "Riscadeira"],
  ["serra circular bosch 71/4 para madeira 220v", "Serra circular"],
  ["serra marmore 220v makita", "Serra mármore"],
  ["serramarmore", "Serra mármore"],
  ["vibrador de concreto", "Vibrador"],
]);

function checklistName(value) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  return CHECKLIST_NAMES.get(normalizeText(name)) || name;
}

function checklistTable(works, catalog) {
  const equipmentByName = new Map();
  const add = (value, measure) => {
    const name = checklistName(value);
    const key = normalizeText(name);
    if (key && !equipmentByName.has(key)) equipmentByName.set(key, { key, name, measure, total: 0 });
    return key;
  };
  for (const work of works) {
    for (const { name, measure } of work.rows) add(name, measure);
  }
  for (const item of catalog) {
    if (item.ativo === false) continue;
    const key = add(item.nome, measureFor(item, item.nome));
    const quantity = Number(item.quantidadeTotal || 1);
    if (key && Number.isFinite(quantity)) equipmentByName.get(key).total += Math.max(1, quantity);
  }
  const equipment = [...equipmentByName.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
  const workCells = "<td></td>".repeat(works.length + 1);
  const line = row => `<tr><th scope="row">${row ? `${escapeHtml(row.name)}<small>${escapeHtml(row.measure)}</small>` : ""}</th>
    <td class="fleet-total">${row ? row.total.toLocaleString("pt-BR") : ""}</td>${workCells}</tr>`;
  const headings = works.map(work => `<th scope="col">${escapeHtml(work.label)}</th>`).join("");
  return `<table aria-label="Controle manual de equipamentos"><colgroup><col class="equipment-col"><col class="total-col">${"<col>".repeat(works.length + 1)}</colgroup>
    <thead><tr><th scope="col">Equipamento</th><th scope="col" class="fleet-total">Total na frota</th>${headings}<th scope="col">Outra obra<span class="extra-work-name" aria-hidden="true"></span></th></tr></thead>
    <tbody>${equipment.map(line).join("")}${Array.from({ length: 3 }, () => line()).join("")}</tbody></table>
    <div class="checklist-footer">
      <div class="maintenance"><strong>Manutenção</strong><span aria-hidden="true"></span></div>
      <div class="signoff"><span>Observações</span><span>Mestre de obras</span><span>Assinatura</span><span>Data</span></div>
    </div>`;
}

export function fieldEquipmentChecklistHtml({ works, periodo, catalog = [] }) {
  const sections = [];
  for (let index = 0; index < works.length; index += WORKS_PER_PRINT_GROUP) {
    sections.push(`<section>
      <h1>Checklist de equipamentos em obra</h1>
      <p><strong>Período</strong> ${formatDateFull(periodo.inicio)} a ${formatDateFull(periodo.fim)}</p>
      <p>Preencha as colunas das obras conforme o uso no período. Total na frota mostra as unidades cadastradas.</p>
      ${checklistTable(works.slice(index, index + WORKS_PER_PRINT_GROUP), catalog)}</section>`);
  }
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Checklist de equipamentos em obra</title>
    <style>
      @page{size:A4 landscape;margin:8mm 8mm 10mm}
      body.field-checklist[data-marcell-report]{margin:auto;max-width:277mm;padding:4mm;color:CanvasText;color-scheme:light}
      .field-checklist .mrc-report-watermark{display:none}
      .field-checklist table{width:calc(100% - 1px);table-layout:fixed;border-collapse:collapse;margin-block:4mm}
      .field-checklist .equipment-col{width:30%}
      .field-checklist .total-col{width:6%}
      .field-checklist .extra-work-name{display:block;min-height:2mm;border-block-end:1px solid currentColor}
      body.field-checklist[data-marcell-report] :is(th,td){border:1px solid currentColor!important;text-align:start;padding:2mm;overflow-wrap:anywhere;font-size:11.5px!important}
      body.field-checklist[data-marcell-report] .fleet-total{text-align:end;font-variant-numeric:tabular-nums}
      body.field-checklist[data-marcell-report] tbody th{background:Canvas!important;color:CanvasText!important;font-weight:400!important}
      .field-checklist tbody :is(th,td){height:11mm;vertical-align:middle}
      .field-checklist th small{margin-inline-start:2mm}
      body.field-checklist[data-marcell-report] tbody td{background:Canvas}
      .field-checklist h1{margin-block:0 2mm}
      .field-checklist p{margin-block:2mm}
      .field-checklist .checklist-footer{break-inside:avoid}
      .field-checklist .maintenance{display:flex;align-items:end;gap:3mm;min-height:7mm;padding-block-end:1mm}
      .field-checklist .maintenance span{flex:1;border-block-end:1px solid currentColor;margin-block-end:1mm}
      .field-checklist .signoff{display:grid;grid-template-columns:3fr 2fr 2fr 1fr;gap:6mm;padding-block-start:7mm}
      .field-checklist .signoff span{border-block-start:1px solid currentColor;padding-block-start:2mm}
      @media print{
        body.field-checklist[data-marcell-report]{max-width:none;margin:0;padding:0}
        body.field-checklist[data-marcell-report] .mrc-report-brand{margin-block-end:2mm}
        body.field-checklist[data-marcell-report] .mrc-report-logo{width:25mm!important}
        .field-checklist p{margin-block:1mm}
        .field-checklist table{margin-block:1mm}
        body.field-checklist[data-marcell-report] :is(th,td){padding:1mm 1.5mm;line-height:1.18;font-size:10.5px!important}
        .field-checklist tbody :is(th,td){height:8mm;box-sizing:border-box}
        body.field-checklist[data-marcell-report] thead th{background:Canvas!important}
        .field-checklist .maintenance{min-height:6mm;padding-block-end:0}
        .field-checklist .signoff{padding-block-start:2mm}
        .field-checklist .signoff span{padding-block-start:1mm}
        .field-checklist section+section{break-before:page}
      }
    </style></head><body class="field-checklist">
    <button type="button" class="print-btn" onclick="window.print()">Imprimir checklist</button>
    ${sections.join("")}</body></html>`;
}
