import { MoreHorizontal } from "lucide-react";

const closeMenu = (details, { focusSummary = true } = {}) => {
  if (!details) return;
  details.open = false;
  if (focusSummary) details.querySelector(":scope > summary")?.focus({ preventScroll: true });
};

// `text` mostra um nome visível ao lado do ícone (menus de cabeçalho, como "Cadastros").
// Escolher um item fecha o menu e põe o foco no botão do menu antes da ação: um
// diálogo aberto pelo item guarda esse botão como retorno, porque o item some
// junto com o menu fechado.
export function RecordMore({ label, text = "", children, className = "", onToggle = undefined }) {
  return (
    <details className={`record-more ${className}`.trim()} onToggle={onToggle} onKeyDown={event => {
      if (event.key !== "Escape" || !event.currentTarget.open) return;
      event.stopPropagation();
      closeMenu(event.currentTarget);
    }}>
      <summary aria-label={label} title={label}>
        {text && <span>{text}</span>}
        <MoreHorizontal aria-hidden="true" />
      </summary>
      <div onClickCapture={event => {
        const item = event.target.closest?.("button, a[href]");
        if (!item || !event.currentTarget.contains(item) || item.matches(":disabled,[aria-disabled=\"true\"]")) return;
        closeMenu(event.currentTarget.closest("details"));
      }}>{children}</div>
    </details>
  );
}
