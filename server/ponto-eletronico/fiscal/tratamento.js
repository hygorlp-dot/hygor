import { sourceSignature } from "../../../src/domains/ponto-eletronico/conferencia.js";
import { exigir, dh, periodo, texto } from "./campos.js";
import { calculateScheduledBreak, calculateTimekeeping } from "../../../src/domains/ponto/timekeeping.js";
import { detectarDuplicidadesBatidas } from "../../../src/domains/ponto-eletronico/duplicidade-batidas.js";

// Reaproveita conferência preservada do RH. Correção explícita vira D/O + I
// no AEJ; nunca altera a batida original, seu horário, CPF, NSR ou hash.
// O intervalo pré-assinalado é tratamento (P), nunca uma nova batida (O).
export function tratamentoDoPontoExistente(s, dados, { de, ate }) {
  periodo(de, ate);
  const timezone = s.estabelecimento.timezone, groups = new Map();
  for (const e of s.eventos.filter(e => e.tipo_registro === "ponto")) {
    const day = dh(e.marcado_em_texto, timezone).slice(0, 10);
    if (day < de || day > ate) continue;
    const key = e.employee_id + "|" + day;
    if (!groups.has(key)) groups.set(key, { employeeId: e.employee_id, day, events: [] });
    groups.get(key).events.push(e);
  }
  for (const [employeeId, days] of Object.entries(dados?.attendance || {})) {
    for (const [day, record] of Object.entries(days || {})) if (day >= de && day <= ate && record?.status) {
      exigir(groups.has(employeeId + "|" + day), "GRADE_SEM_ORIGINAIS_EXIGE_TRATAMENTO_EXPLICITO");
      exigir(record.status === "P", "AUSENCIA_EXIGE_TRATAMENTO_EXPLICITO");
    }
  }
  const employeeIds = [...new Set([...groups.values()].map(g => g.employeeId))].sort();
  const vinculos = employeeIds.map((employeeId, index) => {
    const employee = (dados?.employees || []).find(e => String(e.id) === String(employeeId));
    exigir(employee, "CADASTRO_FUNCIONARIO_AUSENTE");
    return { id: index + 1, employeeId, cpf: String(employee.cpf || "").replace(/\D/g, ""), nome: employee.name, matriculaEsocial: employee.employeeRegistration };
  });
  const horarios = [], marcacoes = [], codes = new Map();
  for (const group of [...groups.values()].sort((a, b) => (a.employeeId + a.day).localeCompare(b.employeeId + b.day))) {
    const record = dados?.attendance?.[group.employeeId]?.[group.day], review = record?.pontoReview;
    exigir(review?.reviewedBy && review?.reviewedAt, "DIA_NAO_CONFERIDO_PELO_RH");
    exigir(record.status === "P" && typeof review.adjusted === "boolean", "AJUSTE_EXIGE_TRATAMENTO_EXPLICITO");
    const events = [...group.events].sort((a, b) => Date.parse(a.marcado_em_texto) - Date.parse(b.marcado_em_texto));
    const source = events.map(e => ({ eventId: e.event_id, marcadoEm: e.marcado_em_texto, tipoRegistro: "ponto", obraId: e.obra_id, tipoEvento: e.payload?.tipoEvento }));
    exigir(review.sourceSignature === sourceSignature(source), "CONFERENCIA_DESATUALIZADA");
    const schedule = review.schedule;
    exigir(schedule?.working && schedule.minutes > 0, "HORARIO_CONTRATUAL_AUSENTE");
    const preassigned = events.length === 2 && review.scheduledBreak?.source === "work-schedule";
    const explicitFour = events.length === 4 && !review.scheduledBreak && events.every((e, i) => e.payload?.versaoJornada === 1 && e.payload.tipoEvento === ["entrada", "intervalo", "retorno", "saida"][i]);
    exigir(preassigned || explicitFour, "INTERVALO_OU_TIPOS_EXIGEM_TRATAMENTO_EXPLICITO");
    const fields = preassigned ? ["entrada", "saida"] : ["entrada", "intervaloSaida", "intervaloRetorno", "saida"];
    const changed = events.map((e, i) => record[fields[i]] !== dh(e.marcado_em_texto, timezone).slice(11, 16));
    if (!review.adjusted) exigir(changed.every(value => !value), "GRADE_DIVERGE_DAS_ORIGINAIS");
    else {
      exigir(changed.some(Boolean), "AJUSTE_SEM_DIFERENCA_IDENTIFICADA");
      exigir(typeof review.reviewedBy === "string" && review.reviewedBy.trim() && Number.isFinite(Date.parse(review.reviewedAt)), "TRATAMENTO_SEM_RESPONSAVEL");
      texto(review.reason, 150, "motivoAjuste");
      exigir(review.reason.trim().length >= 5, "MOTIVO_AJUSTE_INSUFICIENTE");
      exigir(Array.isArray(review.eventIds) && review.eventIds.length === events.length && events.every(e => review.eventIds.includes(String(e.event_id))), "CONFERENCIA_DESATUALIZADA");
      exigir(fields.every((field, i) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(record[field]) && (!i || record[fields[i - 1]] < record[field])), "HORARIOS_TRATADOS_INVALIDOS");
      const calculation = preassigned ? calculateScheduledBreak(record.entrada, record.saida, schedule)
        : calculateTimekeeping({ ...record, jornadaInicio: schedule.entrada });
      exigir(calculation.valid && calculation.workedMinutes === record.workedMinutes, "CALCULO_DIVERGE_DA_CONFERENCIA");
    }
    if (preassigned) {
      const types = events.map(e => e.payload?.tipoEvento);
      exigir((types[0] === "entrada" && types[1] === "saida") || types.every(t => !t), "TIPOS_AMBIGUOS_EXIGEM_TRATAMENTO_EXPLICITO");
      exigir(!detectarDuplicidadesBatidas(source).length, "DUPLICIDADE_EXIGE_TRATAMENTO_EXPLICITO");
      exigir(Array.isArray(review.eventIds) && review.eventIds.length === 2 && events.every(e => review.eventIds.includes(String(e.event_id))), "CONFERENCIA_DESATUALIZADA");
      exigir(!record.intervaloSaida && !record.intervaloRetorno, "INTERVALO_TRATADO_DIVERGENTE");
      // Um intervalo parcial, fora da jornada ou alterado exige tratamento
      // explícito. A seleção automática não inventa aprovação nem corta horários.
      exigir(record.entrada < schedule.intervaloSaida && schedule.intervaloSaida < schedule.intervaloRetorno && schedule.intervaloRetorno < record.saida, "INTERVALO_FORA_DA_JORNADA");
      const calculation = calculateScheduledBreak(record.entrada, record.saida, schedule);
      exigir(calculation.valid && calculation.breakMinutes === review.scheduledBreak.minutes && calculation.workedMinutes === record.workedMinutes, "CALCULO_DIVERGE_DA_CONFERENCIA");
    }
    const fingerprint = JSON.stringify(schedule);
    if (!codes.has(fingerprint)) {
      const codigo = "H" + (horarios.length + 1); codes.set(fingerprint, codigo);
      horarios.push({ codigo, duracaoMinutos: schedule.minutes, pares: [
        { entrada: schedule.entrada.replace(":", ""), saida: schedule.intervaloSaida.replace(":", "") },
        { entrada: schedule.intervaloRetorno.replace(":", ""), saida: schedule.saida.replace(":", "") },
      ] });
    }
    const vinculoId = vinculos.find(w => w.employeeId === group.employeeId).id;
    const groupStart = marcacoes.length;
    if (preassigned) {
      const stamp = dh(events[0].marcado_em_texto, timezone);
      const offset = stamp.slice(19, 22) + ":" + stamp.slice(22);
      const planned = (clock, tipo, par) => ({ vinculoId, marcadoEm: group.day + "T" + clock + ":00" + offset, tipo, fonte: "P", par,
        responsavel: review.reviewedBy, tratadoEm: review.reviewedAt });
      marcacoes.push(
        { eventId: events[0].event_id, vinculoId, repId: 1, marcadoEm: events[0].marcado_em_texto, tipo: "E", fonte: "O", par: 1, horarioCodigo: codes.get(fingerprint) },
        planned(schedule.intervaloSaida, "S", 1), planned(schedule.intervaloRetorno, "E", 2),
        { eventId: events[1].event_id, vinculoId, repId: 1, marcadoEm: events[1].marcado_em_texto, tipo: "S", fonte: "O", par: 2 },
      );
    } else for (let i = 0; i < events.length; i++) marcacoes.push({ eventId: events[i].event_id, vinculoId,
      repId: 1, marcadoEm: events[i].marcado_em_texto, tipo: i % 2 ? "S" : "E", fonte: "O", par: i < 2 ? 1 : 2,
      horarioCodigo: i === 0 ? codes.get(fingerprint) : "" });
    if (review.adjusted) {
      const stamp = dh(events[0].marcado_em_texto, timezone), offset = stamp.slice(19, 22) + ":" + stamp.slice(22);
      const provenance = { motivo: review.reason, responsavel: review.reviewedBy, tratadoEm: review.reviewedAt };
      const adjusted = marcacoes.splice(groupStart).flatMap(m => {
        const index = events.findIndex(e => e.event_id === m.eventId);
        if (index < 0 || !changed[index]) return [m];
        const { eventId: _eventId, repId: _repId, ...treated } = m;
        return [{ ...m, tipo: "D", horarioCodigo: "", ...provenance },
          { ...treated, fonte: "I", marcadoEm: group.day + "T" + record[fields[index]] + ":00" + offset, ...provenance }];
      });
      marcacoes.push(...adjusted);
    }
  }
  return { ptrp: s.config?.ptrp, reps: [{ id: 1, tipo: 3, inpi: s.config?.rep?.inpi }], vinculos, horarios, marcacoes, ausencias: [] };
}
