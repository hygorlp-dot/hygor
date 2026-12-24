import { useTooltip } from "../primitives/Tooltip.jsx";
import "./termo.css";

// Sigla ou termo técnico explicado na primeira vez que aparece na tela (REGRAS-UX-UI §3.3).
// A dica abre com foco e ponteiro (Tooltip) e também com toque/clique, já que no celular não
// há ponteiro. O sublinhado pontilhado avisa que há explicação.
export function Termo({ dica, children }) {
  const { triggerProps, tooltip, show } = useTooltip(dica);
  return <><abbr className="mrc-termo" tabIndex={0} {...triggerProps} onClick={show}>{children}</abbr>{tooltip}</>;
}
