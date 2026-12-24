import { Info } from "lucide-react";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { Tooltip } from "../../../design-system/primitives/Tooltip.jsx";

/** Ícone "o que é?" ao lado de um termo; a definição abre por foco, ponteiro ou toque. */
export function TermHint({ term, definition }) {
  return <Tooltip content={definition}>
    <Button variant="quiet" size="icon" className="term-hint" aria-label={`O que é ${term}?`}><Info aria-hidden="true"/></Button>
  </Tooltip>;
}
