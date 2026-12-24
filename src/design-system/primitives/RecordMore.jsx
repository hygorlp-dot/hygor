import { MoreHorizontal } from "lucide-react";

// `text` mostra um nome visível ao lado do ícone (menus de cabeçalho, como "Cadastros").
export function RecordMore({ label, text = "", children, className = "" }) {
  return (
    <details className={`record-more ${className}`.trim()} onKeyDown={event => {
      if (event.key !== "Escape" || !event.currentTarget.open) return;
      event.stopPropagation();
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary")?.focus();
    }}>
      <summary aria-label={label} title={label}>
        {text && <span>{text}</span>}
        <MoreHorizontal aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  );
}
