import { attendanceImportIssues, monthlyAttendance, ocorrenciaAej } from "../../../src/domains/ponto/clt-attendance.js";
import { sourceSignature } from "../../../src/domains/ponto-eletronico/conferencia.js";
import { exigir, dh, periodo, texto } from "./campos.js";
import { cruzaParteDoIntervalo, calculateScheduledBreak, calculateTimekeeping } from "../../../src/domains/ponto/timekeeping.js";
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
  const faltas = [], competenciasConferidas = new Map();
  const obras = new Set((s.obras || []).map(o => String(o.obra_id)));
  const folgasClassificadas = new Set();
  for (const employee of dados.employees || []) {
    for (const [mes, draft] of Object.entries(employee.cltPayroll?.drafts || {})) {
      if (mes < de.slice(0,7) || mes > ate.slice(0,7)) continue;
      const source = draft?.attendanceSource;
      const itens = Object.entries(source?.options?.classifications || {}).filter(([day, choice]) =>
        day >= de && day <= ate && choice?.ocorrenciasAej?.length);
      if (!itens.length) continue;
      const rows = monthlyAttendance(dados, employee, mes, source.options).rows;
      let conferido = false;
      for (const [day, choice] of itens) {
        const row = rows.find(r => r.date === day);
        exigir(row?.obraId && obras.size, "OBRA_DA_OCORRENCIA_AEJ_PENDENTE");
        if (!obras.has(String(row.obraId))) continue;
        if (!conferido) {
          exigir(draft.confirmed === true && draft.competence === mes && source.options.reviewed === true &&
            !source.manualReason && typeof source.importedBy === 'string' && source.importedBy.trim() &&
            Number.isFinite(Date.parse(source.importedAt)) && !attendanceImportIssues(dados, employee, draft).length,
            "CLASSIFICACAO_DA_FOLHA_DESATUALIZADA");
          conferido = true;
        }
        const employeeId = String(employee.id);
        for (const item of choice.ocorrenciasAej) {
          const ocorrencia = ocorrenciaAej(item);
          exigir(ocorrencia && row.approved, "OCORRENCIA_AEJ_INVALIDA");
          if (row.record?.status === "FG" || ocorrencia.tipo !== 3) {
            exigir(!groups.has(employeeId + "|" + day), "FOLGA_COM_BATIDAS_EXIGE_TRATAMENTO_EXPLICITO");
            folgasClassificadas.add(employeeId + "|" + day);
          }
          faltas.push({ employeeId, data: day, responsavel: source.importedBy, tratadoEm: source.importedAt, ...ocorrencia });
        }
      }
    }
  }
  for (const [employeeId, days] of Object.entries(dados?.attendance || {})) {
    for (const [day, record] of Object.entries(days || {})) if (day >= de && day <= ate && record?.status) {
      if (record.status === "FG" && folgasClassificadas.has(employeeId + "|" + day)) continue;
      // A grade é da empresa inteira; o AEJ é deste estabelecimento. Só
      // exclui uma linha explicitamente de outra obra e sem originais aqui.
      // Sem obra comprovada, mantém a pendência em vez de inferir lotação.
      if (record.obraId && obras.size && !obras.has(String(record.obraId)) && !groups.has(employeeId + "|" + day)) continue;
      if (record.status === "F" && obras.has(String(record.obraId))) {
        exigir(!groups.has(employeeId + "|" + day), "FALTA_COM_BATIDAS_EXIGE_TRATAMENTO_EXPLICITO");
        const employee = dados.employees?.find(e => String(e.id) === employeeId);
        const mes = day.slice(0, 7), draft = employee?.cltPayroll?.drafts?.[mes];
        const source = draft?.attendanceSource;
        exigir(draft?.confirmed === true && draft.competence === mes && source?.options?.reviewed === true &&
          !source.manualReason && typeof source.importedBy === "string" && source.importedBy.trim() && Number.isFinite(Date.parse(source.importedAt)), "FALTA_SEM_CLASSIFICACAO_CONFIRMADA");
        const chave = employeeId + "|" + mes;
        if (!competenciasConferidas.has(chave)) {
          exigir(attendanceImportIssues(dados, employee, draft).length === 0, "CLASSIFICACAO_DA_FOLHA_DESATUALIZADA");
          const { rows } = monthlyAttendance(dados, employee, mes, source.options);
          competenciasConferidas.set(chave, new Set(rows.filter(r => r.approved && r.record?.status === "F").map(r => r.date)));
        }
        exigir(competenciasConferidas.get(chave).has(day) && source.options.classifications?.[day]?.absence === "unjustified", "AUSENCIA_EXIGE_TRATAMENTO_EXPLICITO");
        faltas.push({ employeeId, data: day, responsavel: source.importedBy, tratadoEm: source.importedAt });
        continue;
      }
      exigir(groups.has(employeeId + "|" + day), "GRADE_SEM_ORIGINAIS_EXIGE_TRATAMENTO_EXPLICITO");
      exigir(["P", "M"].includes(record.status), "AUSENCIA_EXIGE_TRATAMENTO_EXPLICITO");
    }
  }
  const employeeIds = [...new Set([...groups.values()].map(g => g.employeeId).concat(faltas.map(f => f.employeeId)))].sort();
  const vinculos = employeeIds.map((employeeId, index) => {
    const employee = (dados?.employees || []).find(e => String(e.id) === String(employeeId));
    exigir(employee, "CADASTRO_FUNCIONARIO_AUSENTE");
    return { id: index + 1, employeeId, cpf: String(employee.cpf || "").replace(/\D/g, ""), nome: employee.name, matriculaEsocial: employee.employeeRegistration };
  });
  const horarios = [], marcacoes = [], codes = new Map();
  for (const group of [...groups.values()].sort((a, b) => (a.employeeId + a.day).localeCompare(b.employeeId + b.day))) {
    const record = dados?.attendance?.[group.employeeId]?.[group.day], review = record?.pontoReview;
    exigir(review?.reviewedBy && review?.reviewedAt, "DIA_NAO_CONFERIDO_PELO_RH");
    exigir(["P", "M"].includes(record.status) && typeof review.adjusted === "boolean", "AJUSTE_EXIGE_TRATAMENTO_EXPLICITO");
    const events = [...group.events].sort((a, b) => Date.parse(a.marcado_em_texto) - Date.parse(b.marcado_em_texto));
    const source = events.map(e => ({ eventId: e.event_id, marcadoEm: e.marcado_em_texto, tipoRegistro: "ponto", obraId: e.obra_id, tipoEvento: e.payload?.tipoEvento }));
    exigir(review.sourceSignature === sourceSignature(source), "CONFERENCIA_DESATUALIZADA");
    const schedule = review.schedule;
    exigir(schedule?.working && schedule.minutes > 0, "HORARIO_CONTRATUAL_AUSENTE");
    const preassigned = events.length === 2 && review.scheduledBreak?.source === "work-schedule";
    const explicitFour = events.length === 4 && !review.scheduledBreak && events.every((e, i) => e.payload?.versaoJornada === 1 && e.payload.tipoEvento === ["entrada", "intervalo", "retorno", "saida"][i]);
    const parcial = review.intervaloParcial;
    if (parcial != null) {
      exigir(["usufruido","semIntervalo"].includes(parcial) && events.length === 2 && !review.scheduledBreak &&
        cruzaParteDoIntervalo(record.entrada, record.saida, schedule), "INTERVALO_PARCIAL_INVALIDO");
      exigir(events.every((e,i) => record[i ? "saida" : "entrada"] === dh(e.marcado_em_texto,timezone).slice(11,16)) &&
        (events.every(e => !e.payload?.tipoEvento) || (events[0].payload?.tipoEvento === "entrada" && events[1].payload?.tipoEvento === "saida")) &&
        !detectarDuplicidadesBatidas(source).length && review.eventIds?.length === 2 && events.every(e => review.eventIds.includes(e.event_id)), "CONFERENCIA_DESATUALIZADA");
      exigir(typeof review.reason === "string" && review.reason.trim().length >= 5 && review.reason.length <= 150 &&
        typeof review.reviewedBy === "string" && review.reviewedBy.trim() && Number.isFinite(Date.parse(review.reviewedAt)), "TRATAMENTO_SEM_RESPONSAVEL");
      const ordem = record.entrada < record.intervaloSaida && record.intervaloSaida < record.intervaloRetorno && record.intervaloRetorno < record.saida;
      exigir(parcial === "usufruido" ? ordem : !record.intervaloSaida && !record.intervaloRetorno, "INTERVALO_PARCIAL_INVALIDO");
      const calculo = calculateTimekeeping(record);
      exigir(calculo.valid && calculo.workedMinutes === record.workedMinutes, "CALCULO_DIVERGE_DA_CONFERENCIA");
    }
    exigir(parcial || preassigned || explicitFour, "INTERVALO_OU_TIPOS_EXIGEM_TRATAMENTO_EXPLICITO");
    const fields = (preassigned || parcial) ? ["entrada", "saida"] : ["entrada", "intervaloSaida", "intervaloRetorno", "saida"];
    const changed = events.map((e, i) => record[fields[i]] !== dh(e.marcado_em_texto, timezone).slice(11, 16));
    if (!review.adjusted) exigir(changed.every(value => !value), "GRADE_DIVERGE_DAS_ORIGINAIS");
    else if (!parcial) {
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
    const meioDiaSemIntervalo = preassigned && record.status === "M" &&
      (record.saida <= schedule.intervaloSaida || record.entrada >= schedule.intervaloRetorno);
    if (preassigned) {
      const types = events.map(e => e.payload?.tipoEvento);
      exigir((types[0] === "entrada" && types[1] === "saida") || types.every(t => !t), "TIPOS_AMBIGUOS_EXIGEM_TRATAMENTO_EXPLICITO");
      exigir(!detectarDuplicidadesBatidas(source).length, "DUPLICIDADE_EXIGE_TRATAMENTO_EXPLICITO");
      exigir(Array.isArray(review.eventIds) && review.eventIds.length === 2 && events.every(e => review.eventIds.includes(String(e.event_id))), "CONFERENCIA_DESATUALIZADA");
      exigir(!record.intervaloSaida && !record.intervaloRetorno, "INTERVALO_TRATADO_DIVERGENTE");
      // Um intervalo parcial, fora da jornada ou alterado exige tratamento
      // explícito. A seleção automática não inventa aprovação nem corta horários.
      exigir(meioDiaSemIntervalo || (record.entrada < schedule.intervaloSaida && schedule.intervaloSaida < schedule.intervaloRetorno && schedule.intervaloRetorno < record.saida), "INTERVALO_FORA_DA_JORNADA");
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
    if (preassigned || parcial) {
      const stamp = dh(events[0].marcado_em_texto, timezone);
      const offset = stamp.slice(19, 22) + ":" + stamp.slice(22);
      const planned = (clock, tipo, par) => ({ vinculoId, marcadoEm: group.day + "T" + clock + ":00" + offset, tipo, fonte: parcial ? "I" : "P", par, ...(parcial ? { motivo: review.reason } : {}),
        responsavel: review.reviewedBy, tratadoEm: review.reviewedAt });
      marcacoes.push(
        { eventId: events[0].event_id, vinculoId, repId: 1, marcadoEm: events[0].marcado_em_texto, tipo: "E", fonte: "O", par: 1, horarioCodigo: codes.get(fingerprint) },
        ...(meioDiaSemIntervalo || parcial === "semIntervalo" ? [] : [planned(parcial ? record.intervaloSaida : schedule.intervaloSaida, "S", 1), planned(parcial ? record.intervaloRetorno : schedule.intervaloRetorno, "E", 2)]),
        { eventId: events[1].event_id, vinculoId, repId: 1, marcadoEm: events[1].marcado_em_texto, tipo: "S", fonte: "O", par: meioDiaSemIntervalo || parcial === "semIntervalo" ? 1 : 2 },
      );
    } else for (let i = 0; i < events.length; i++) marcacoes.push({ eventId: events[i].event_id, vinculoId,
      repId: 1, marcadoEm: events[i].marcado_em_texto, tipo: i % 2 ? "S" : "E", fonte: "O", par: i < 2 ? 1 : 2,
      horarioCodigo: i === 0 ? codes.get(fingerprint) : "" });
    if (review.adjusted && !parcial) {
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
  const vinculoPorFuncionario = new Map(vinculos.map(v => [v.employeeId, v.id]));
  const ausencias = faltas.map(({ employeeId, ...falta }) => ({ tipo: 2, ...falta, vinculoId: vinculoPorFuncionario.get(employeeId) }));
  return { ptrp: s.config?.ptrp, reps: [{ id: 1, tipo: 3, inpi: s.config?.rep?.inpi }], vinculos, horarios, marcacoes, ausencias };
}
