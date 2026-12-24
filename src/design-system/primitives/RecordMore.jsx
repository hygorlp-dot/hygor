import { MoreHorizontal } from "lucide-react";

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
