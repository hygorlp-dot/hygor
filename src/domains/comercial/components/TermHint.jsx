import { Info } from "lucide-react";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { useTooltip } from "../../../design-system/primitives/Tooltip.jsx";

/**
 * Ícone "o que é?" ao lado de um termo. A definição abre com foco, ponteiro,
 * clique ou toque (no iPhone o toque não dá foco ao botão, por isso o clique
 * chama `show`). Não navega nem grava nada.
 */
export function TermHint({ term, definition }) {
  const { triggerProps, tooltip, show } = useTooltip(definition);
  return <>
    <Button {...triggerProps} variant="quiet" size="icon" className="term-hint" aria-label={`O que é ${term}?`}
      onClick={event => { event.preventDefault(); event.stopPropagation(); show(); }}><Info aria-hidden="true"/></Button>
    {tooltip}
  </>;
}
