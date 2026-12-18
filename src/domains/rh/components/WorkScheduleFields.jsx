import {Btn, Inp} from "../../../legacy/ui.jsx";
import {today} from "../../../legacy/format.js";
import { SCHEDULE_44, SCHEDULE_42, INICIO_42H, scheduleLabel, escalaAcimaDoLimite } from "../work-schedule.js";

const dataBr = iso => iso.split("-").reverse().join("/");

export default function WorkScheduleFields({ employee, onChange }) {
  const history = employee.workSchedules || [];
  const draft = employee.workScheduleDraft;
  const hoje = today();
  const inicio42 = hoje > INICIO_42H ? hoje : INICIO_42H;
  return <fieldset className="work-schedule-fields">
    <legend>Escala de trabalho definida pelo RH</legend>
    <p>Desde 16/12/2026 o limite é de 42 horas por semana, com dois dias de repouso (Emenda Constitucional 141/2026).</p>
    {history.length ? <ul>{history.map(s => <li key={s.effectiveFrom}>A partir de {dataBr(s.effectiveFrom)}: {scheduleLabel(s.code)}</li>)}</ul>
      : <p>Este funcionário ainda não tem escala para conferência das batidas.</p>}
    {!draft && escalaAcimaDoLimite(employee, inicio42) && <p role="alert">A escala vigente é de 44h, acima do limite atual. Defina a escala 5x2 de 42h.</p>}
    {draft ? <div className="work-schedule-fields__actions">
      <p>{scheduleLabel(draft.code)}</p>
      <Inp label="Início da vigência" type="date" value={draft.effectiveFrom} onChange={effectiveFrom => onChange({ ...draft, effectiveFrom })} />
      <Btn v="ghost" onClick={() => onChange(null)}>Cancelar definição</Btn>
      <p>A escala será vinculada ao salvar o funcionário.</p>
    </div> : <div className="work-schedule-fields__actions">
      <Btn v="ghost" onClick={() => onChange({ code:SCHEDULE_42, effectiveFrom:inicio42 })}>Definir escala 5x2 de 42h</Btn>
      {!history.some(s => s.effectiveFrom >= INICIO_42H) ? <Btn v="ghost" onClick={() => onChange({ code:SCHEDULE_44, effectiveFrom:"" })}>Registrar escala anterior de 44h</Btn> : null}
    </div>}
  </fieldset>;
}
