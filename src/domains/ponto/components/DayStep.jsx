import { Btn, Ic } from "../../../legacy/ui.jsx";

const somarDia = (iso, passo) => {
  const dia = new Date(`${iso}T12:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + passo);
  return dia.toISOString().slice(0, 10);
};

/** Campo de data com "Dia anterior" e "Próximo dia"; não passa do dia `max`. */
export function DayStep({ value, max, onChange, disabled = false, children }) {
  return <div className="flex min-w-0 items-end gap-1">
    <div className="min-w-0 flex-1">{children}</div>
    <Btn v="secondary" iconOnly title="Dia anterior" disabled={disabled || !value} onClick={() => onChange(somarDia(value, -1))}><Ic n="chevL"/></Btn>
    <Btn v="secondary" iconOnly title="Próximo dia" disabled={disabled || !value || value >= max} onClick={() => onChange(somarDia(value, 1))}><Ic n="chevR"/></Btn>
  </div>;
}
