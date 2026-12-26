import { contar } from "../../design-system/copy.js";

// Apresentação da ocupação da frota. Não calcula receita nem custo: soma o que
// rentalCalendarRow já devolve (a mesma receita da Cobrança e da DRE) e conta
// unidades, para que "ocupação" e "livres" falem da mesma frota.

const BLOCKING_STATUS = Object.freeze({
  manutencao: { label: "Em manutenção", tone: "warning" },
  bloqueado: { label: "Bloqueado", tone: "danger" },
  avariado: { label: "Avariado", tone: "danger" },
  aguardando_inspecao: { label: "Aguardando inspeção", tone: "warning" },
  inativo: { label: "Inativo", tone: "neutral" },
});

/**
 * Selo da frota pelo que está livre hoje, por unidade.
 * @param {{status?:string,ativo?:boolean}} equipment
 * @param {{total:number,livre:number,locado?:number,reservado?:number,manutencao?:number,bloqueado?:number}} availability
 */
export function fleetAvailabilityBadge(equipment = {}, availability) {
  const blocking = equipment.ativo === false ? BLOCKING_STATUS.inativo : BLOCKING_STATUS[String(equipment.status || "")];
  if (blocking) return { ...blocking, state: "blocked" };
  const total = Math.max(1, Number(availability?.total || 1));
  const livre = Math.max(0, Math.min(total, Number(availability?.livre ?? total)));
  if (livre === total) return { label: "Disponível", tone: "neutral", state: "free" };
  if (livre > 0) return { label: `Parcial: ${contar(livre, "livre", "livres")} de ${total}`, tone: "info", state: "partial" };
  const reason = availability?.locado ? "Locado" : availability?.reservado ? "Reservado"
    : availability?.manutencao ? "Em manutenção" : "Bloqueado";
  return { label: total > 1 ? `${reason}: nenhuma livre` : reason, tone: reason === "Bloqueado" ? "danger" : reason === "Em manutenção" ? "warning" : "neutral", state: "busy" };
}

/**
 * Resumo da grade do mês: soma das linhas de rentalCalendarRow.
 * @param {Array<{receita:number,custo:number,unidadeDiasLocados:number,unidadeDiasPossiveis:number,unidadesTotal:number}>} rows
 */
export function summarizeRentalCalendar(rows = []) {
  const total = rows.reduce((acc, row) => ({
    receitaCentavos: acc.receitaCentavos + Math.round(Number(row.receita || 0) * 100),
    repasseCentavos: acc.repasseCentavos + Math.round(Number(row.custo || 0) * 100),
    unidadeDiasLocados: acc.unidadeDiasLocados + Number(row.unidadeDiasLocados || 0),
    unidadeDiasPossiveis: acc.unidadeDiasPossiveis + Number(row.unidadeDiasPossiveis || 0),
    unidades: acc.unidades + Number(row.unidadesTotal || 0),
  }), { receitaCentavos: 0, repasseCentavos: 0, unidadeDiasLocados: 0, unidadeDiasPossiveis: 0, unidades: 0 });
  return {
    receita: total.receitaCentavos / 100,
    repasse: total.repasseCentavos / 100,
    resultadoAposRepasse: (total.receitaCentavos - total.repasseCentavos) / 100,
    unidadeDiasLocados: total.unidadeDiasLocados,
    unidadeDiasPossiveis: total.unidadeDiasPossiveis,
    unidades: total.unidades,
    ocupacaoPct: total.unidadeDiasPossiveis ? (total.unidadeDiasLocados / total.unidadeDiasPossiveis) * 100 : 0,
  };
}

/**
 * Pico de uso da frota no mês, por unidade (locação, reserva, manutenção e bloqueio).
 * @param {string[]} days
 * @param {(iso:string)=>{total:number,livre:number}[]} availabilityForDay
 */
export function fleetPeakUsage(days = [], availabilityForDay) {
  let peak = 0, total = 0;
  for (const iso of days) {
    const list = availabilityForDay(iso) || [];
    const dayTotal = list.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const inUse = list.reduce((sum, item) => sum + Math.max(0, Number(item.total || 0) - Number(item.livre || 0)), 0);
    total = Math.max(total, dayTotal);
    peak = Math.max(peak, inUse);
  }
  return { peak, total, freeAtPeak: Math.max(0, total - peak) };
}

/** Dia da semana curto do cabeçalho do mapa ("seg", "ter"...). */
const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const weekdayShort = iso => WEEKDAY[new Date(`${iso}T12:00:00`).getDay()];
export const isWeekend = iso => { const day = new Date(`${iso}T12:00:00`).getDay(); return day === 0 || day === 6; };

/**
 * Onde o equipamento está fisicamente, independente de locação ativa: a
 * disponibilidade (selo) vem da locação; o local vem do cadastro físico
 * (alocações em obra derivadas por deriveEquipmentLocations) e, sem posição em
 * obra ali, do campo obraAtualId mantido pelos comandos de locação, devolução e
 * transferência. Devolve os identificadores das obras, sem repetição.
 * @param {{id:string,obraAtualId?:string}} equipment
 * @param {{lots?:any[],units?:any[],allocations?:any[]}} [registry]
 */
export function equipmentPhysicalWorkIds(equipment = {}, registry = {}) {
  const source = item => String(item?.legacySourceId || item?.sourceEquipmentId || "");
  const own = new Set([...(registry.lots || []), ...(registry.units || [])]
    .filter(item => source(item) === String(equipment.id)).map(item => String(item.id)));
  const works = (registry.allocations || [])
    .filter(item => item.type === "work" && Number(item.quantity || 0) > 0 && own.has(String(item.lotId || item.unitId)))
    .map(item => String(item.locationId || "")).filter(Boolean);
  if (works.length) return [...new Set(works)];
  return equipment.obraAtualId ? [String(equipment.obraAtualId)] : [];
}
