import { isActiveUnavailability, rentalLifecycleAvailability } from "./availability.js";
import { cobrancaLocacao, diasLocacaoNoPeriodo } from "./calculations.js";

const nonBillable = new Set(["cancelada", "cancelled", "programada", "scheduled"]);
const isBillable = rental => !nonBillable.has(rental.status) &&
  isActiveUnavailability(rentalLifecycleAvailability(rental));

const includesDay = (start, end, day) => start <= day && (!end || end >= day);

export function rentalCalendarRow({ rentals = [], equipment, days, workId = "all", equipmentEvents = [] }) {
  const matchesWork = id => workId === "all" || id === workId;
  const contracts = rentals
    .filter(rental => rental.equipamentoId === equipment.id && matchesWork(rental.obraId) && isBillable(rental))
    .map(rental => ({ rental, daysInPeriod: diasLocacaoNoPeriodo(rental, days[0], days.at(-1)) }))
    .filter(contract => contract.daysInPeriod > 0);
  const events = equipmentEvents.filter(event => matchesWork(event.workId) && isActiveUnavailability(event));

  const grade = days.map(day => ({
    data: day,
    locado: contracts.some(({ rental }) => includesDay(rental.inicio, rental.fim, day)),
    eventos: events.filter(event => includesDay(event.startDate, event.endDate, day)),
  }));
  const diasLocado = grade.filter(day => day.locado).length;
  const receitaCentavos = contracts.reduce((total, { rental, daysInPeriod }) =>
    total + Math.round(cobrancaLocacao(rental, equipment, daysInPeriod).liquido * 100), 0);
  const receita = receitaCentavos / 100;
  const custo = equipment.proprietarioId ? receita : 0;

  return {
    grade,
    diasLocado,
    diasOciosos: days.length - diasLocado,
    ocupacaoPct: days.length ? (diasLocado / days.length) * 100 : 0,
    receita,
    custo,
    resultado: receita - custo,
    obras: [...new Set(contracts.map(({ rental }) => rental.obraId).filter(Boolean))],
  };
}
