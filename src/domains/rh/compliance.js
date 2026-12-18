import { overdue } from "../seguranca/calculations";
import { WORKER_TRAINING_TYPES } from "../seguranca/constants";

// Lista, para um funcionário, quais documentos/certificações estão
// vencidos na data informada (ASO + NRs cadastradas em Equipe). Compartilhado
// entre EquipeView (alerta por funcionário) e o painel de indicadores do RH
// (contagem agregada) para não ter duas implementações da mesma regra de
// vencimento - ambas precisam concordar sempre.
export const employeeComplianceStatus = (employee = {}, asOf = "") => {
  const expired = [], expiring = [];
  // "A vencer": validade nos próximos 30 dias, para renovar antes de vencer.
  const limit = asOf ? new Date(`${asOf}T12:00:00`) : null;
  limit?.setDate(limit.getDate() + 30);
  const until = limit ? `${limit.getFullYear()}-${String(limit.getMonth() + 1).padStart(2, "0")}-${String(limit.getDate()).padStart(2, "0")}` : "";
  const check = (date, label) => {
    if (overdue(date, asOf)) expired.push(label);
    else if (date && until && date <= until) expiring.push(label);
  };
  check(employee.examExpiresAt, "Exame ocupacional (ASO)");
  WORKER_TRAINING_TYPES.forEach(t => check(employee.trainings?.[t.key]?.expiresAt, t.label));
  return { expired, expiring };
};
