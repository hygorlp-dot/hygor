import { validDate } from "./date-validation.js";

export const SCHEDULE_44 = "44h-seg-sex";
export const SCHEDULE_42 = "42h-5x2-seg-sex";
// EC 141/2026, art. 6º, I: 42h semanais e dois repousos a partir de 16/12/2026.
export const INICIO_42H = "2026-12-16";
// EC 141/2026, art. 6º, II: 40h a partir de 16/12/2027. A escala de 40h ainda não existe aqui.
export const INICIO_40H = "2027-12-16";

// Expediente por dia da semana (0 = domingo). Intervalo fixo 12h–13h.
export const SCHEDULES = Object.freeze({
  [SCHEDULE_44]: { saida: "17:00", porDia: { 5: "16:00" }, ate: INICIO_42H,
    label: "44h semanais · seg–qui 07h–12h / 13h–17h · sex 07h–12h / 13h–16h · sábado e domingo livres" },
  // 8h24 por dia: limite admitido na transição sem pagar os 24 min como extra (liminar nas ADIs 8.041/8.042).
  [SCHEDULE_42]: { saida: "16:24", porDia: {}, de: INICIO_42H, ate: INICIO_40H,
    label: "5x2 · 42h semanais · seg–sex 07h–12h / 13h–16h24 · sábado e domingo de repouso" },
});
export const SCHEDULE_LABEL = SCHEDULES[SCHEDULE_44].label;
export const scheduleLabel = code => SCHEDULES[code]?.label || "";

const minutos = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

// Histórico definido pelo RH; nunca presume uma escala para cadastros antigos.
export function scheduleOnDate(employee, date) {
  if (!validDate(date)) return null;
  const version = [...(employee?.workSchedules || [])].filter(s => s.effectiveFrom <= date)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  const def = SCHEDULES[version?.code];
  if (!def) return null;
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  const working = day >= 1 && day <= 5;
  const saida = working ? def.porDia[day] || def.saida : "";
  return { ...version, working, minutes: working ? minutos(saida) - 480 : 0,
    entrada: working ? "07:00" : "", intervaloSaida: working ? "12:00" : "",
    intervaloRetorno: working ? "13:00" : "", saida };
}

// A escala de 44h continua valendo para quem já a tem; o RH troca pela de 42h.
export const escalaAcimaDoLimite = (employee, date) => {
  const escala = scheduleOnDate(employee, date);
  return !!escala && escala.code === SCHEDULE_44 && date >= INICIO_42H;
};

export function appendWorkSchedule(before, draft, actorId, now) {
  const history = before?.workSchedules || [];
  if (!draft) return { ok: true, history };
  const def = SCHEDULES[draft.code];
  if (!def || !validDate(draft.effectiveFrom)) return { ok: false, reason: "Informe uma escala e uma vigência válidas." };
  if (def.de && draft.effectiveFrom < def.de) return { ok: false, reason: "A escala 5x2 de 42h só pode começar a partir de 16/12/2026, quando o limite semanal passa a 42 horas." };
  if (def.ate && draft.effectiveFrom >= def.ate) return { ok: false, reason: draft.code === SCHEDULE_44
    ? "A partir de 16/12/2026 o limite semanal é de 42 horas. Defina a escala 5x2 de 42h."
    : "A partir de 16/12/2027 o limite semanal é de 40 horas. A escala de 42h não pode começar nessa data." };
  if (history.some(s => s.effectiveFrom >= draft.effectiveFrom)) return { ok: false, reason: "A nova vigência deve ser posterior à última escala cadastrada. O histórico é preservado." };
  return { ok: true, history: [...history, { code: draft.code, effectiveFrom: draft.effectiveFrom, definedBy: actorId, definedAt: now }] };
}
