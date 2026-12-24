import { Info } from "lucide-react";
import { Button } from "../primitives/Button.jsx";
import { useTooltip } from "../primitives/Tooltip.jsx";
import "./termo.css";

// Sigla ou termo técnico explicado na primeira vez que aparece na tela (REGRAS-UX-UI §3.3).
// A dica abre com foco e ponteiro (Tooltip) e também com toque/clique, já que no celular não
// há ponteiro. O sublinhado pontilhado avisa que há explicação.
export function Termo({ dica, children }) {
  const { triggerProps, tooltip, show } = useTooltip(dica);
  return <><abbr className="mrc-termo" tabIndex={0} {...triggerProps} onClick={show}>{children}</abbr>{tooltip}</>;
}

// Variante em ícone "o que é?" para quando o termo já é texto de um botão, cabeçalho de
// coluna ou indicador e não pode virar <abbr>. Abre com foco, ponteiro, clique ou toque
// (no iPhone o toque não dá foco ao botão, por isso o clique chama `show`). Não navega
// nem grava nada.
export function TermoDica({ termo, dica }) {
  const { triggerProps, tooltip, show } = useTooltip(dica);
  return <>
    <Button {...triggerProps} variant="quiet" size="icon" className="mrc-termo-dica" aria-label={`O que é ${termo}?`}
      onClick={event => { event.preventDefault(); event.stopPropagation(); show(); }}><Info aria-hidden="true"/></Button>
    {tooltip}
  </>;
}
