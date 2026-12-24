import { isActiveUnavailability } from "./availability.js";
import { cobrancaLocacao, diasLocacaoNoPeriodo } from "./calculations.js";
import { rentalWorkId } from "./rental-invoices.js";

// Mesma regra de calcEquipMes/calcEquipamentosPorObra (Cobrança e DRE): só a
// locação cancelada sai da receita. Uma regra mais estrita aqui faria a grade
// divergir da DRE para o mesmo mês e obra; mudar a regra é decisão do DRE.
const isBillable = rental => rental.status !== "cancelada";

const includesDay = (start, end, day) => start <= day && (!end || end >= day);

export function rentalCalendarRow({ rentals = [], equipment, days, workId = "all", equipmentEvents = [] }) {
  const matchesWork = id => workId === "all" || id === workId;
  // Locação em obra de cliente grava obraId vazio e o local em
  // rentalSiteReferences; rentalWorkId lê os dois formatos.
  const ownRentals = rentals.filter(rental => rental.equipamentoId === equipment.id);
  const rentalWork = new Map(ownRentals.map(rental => [rental.id, rentalWorkId(rental)]));
  const eventWork = event => (event.rentalId && rentalWork.get(event.rentalId)) || event.workId;
  const contracts = ownRentals
    .filter(rental => matchesWork(rentalWorkId(rental)) && isBillable(rental))
    .map(rental => ({ rental, daysInPeriod: diasLocacaoNoPeriodo(rental, days[0], days.at(-1)) }))
    .filter(contract => contract.daysInPeriod > 0);
  const events = equipmentEvents.filter(event => matchesWork(eventWork(event)) && isActiveUnavailability(event));

  // Ocupação por unidade: numa frota de 2, uma unidade locada no mês inteiro
  // ocupa metade, não 100%. A quantidade vem da própria locação.
  const unidadesTotal = Math.max(1, Math.trunc(Number(equipment?.quantidadeTotal || 1)) || 1);
  const grade = days.map(day => {
    const covering = contracts.filter(({ rental }) => includesDay(rental.inicio, rental.fim, day));
    return {
      data: day,
      locado: covering.length > 0,
      unidadesLocadas: covering.reduce((sum, { rental }) => sum + Math.max(1, Math.trunc(Number(rental.quantidade || 1)) || 1), 0),
      eventos: events.filter(event => includesDay(event.startDate, event.endDate, day)),
    };
  });
  const diasLocado = grade.filter(day => day.locado).length;
  const unidadeDiasPossiveis = unidadesTotal * days.length;
  const unidadeDiasLocados = grade.reduce((sum, day) => sum + Math.min(unidadesTotal, day.unidadesLocadas), 0);
  const receitaCentavos = contracts.reduce((total, { rental, daysInPeriod }) =>
    total + Math.round(cobrancaLocacao(rental, equipment, daysInPeriod).liquido * 100), 0);
  const receita = receitaCentavos / 100;
  const custo = equipment.proprietarioId ? receita : 0;

  return {
    grade,
    diasLocado,
    diasOciosos: days.length - diasLocado,
    unidadesTotal,
    unidadeDiasLocados,
    unidadeDiasPossiveis,
    ocupacaoPct: unidadeDiasPossiveis ? (unidadeDiasLocados / unidadeDiasPossiveis) * 100 : 0,
    receita,
    custo,
    resultado: receita - custo,
    obras: [...new Set(contracts.map(({ rental }) => rentalWorkId(rental)).filter(Boolean))],
    // Locações que entram na grade e na receita da linha (mesmo filtro), para a
    // tela contar contratos sem repetir a regra.
    rentalIds: contracts.map(({ rental }) => rental.id),
    contratos: contracts.length,
  };
}
