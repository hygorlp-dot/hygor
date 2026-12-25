import { MoreHorizontal } from "lucide-react";

/** Fecha o menu "⋯" que contém o item clicado e devolve o foco ao botão do menu,
 * antes de abrir um diálogo: ao fechar, o diálogo volta o foco para o "⋯". */
export function fecharMenu(event) {
  const menu = event?.currentTarget?.closest?.("details.record-more");
  if (!menu) return;
  menu.open = false;
  menu.querySelector("summary")?.focus();
}

export function RecordMore({ label, children, className = "", onToggle = undefined }) {
  return (
    <details className={`record-more ${className}`.trim()} onToggle={onToggle} onKeyDown={event => {
      if (event.key !== "Escape" || !event.currentTarget.open) return;
      event.stopPropagation();
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary")?.focus();
    }}>
      <summary aria-label={label} title={label}>
        <MoreHorizontal aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  );
}
