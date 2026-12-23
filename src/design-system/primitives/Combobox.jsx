import { forwardRef, useEffect, useRef, useState } from "react";
import { Popover, PopoverAnchor, PopoverContent } from "../../components/ui/popover.jsx";
import { Field, useFieldIds } from "./Field.jsx";
import "./styles.css";
import "./combobox.css";

// Busca sem acento e sem caixa: "agua" encontra "Água".
export const normalizeSearch = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
export const filterOptions = (options, query) => {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  return options.filter(option => { const text = normalizeSearch(`${option.label} ${option.description || ""} ${option.keywords || ""}`); return terms.every(term => text.includes(term)); });
};

/**
 * Seleção com busca (padrão ARIA combobox + listbox) para listas longas:
 * fornecedor, insumo, obra. Digitar só filtra; só escolher uma opção chama
 * onChange(value) com o identificador. Texto livre nunca vira um cadastro.
 * options: [{ value, label, description?, keywords? }].
 */
export const Combobox = forwardRef(function Combobox({ id, label, description, required, error, options = [], value, onChange, placeholder = "Digite para buscar", emptyMessage = "Nenhum resultado. Ajuste a busca.", disabled, className = "", fieldClassName = "", "aria-describedby": additionalDescription }, ref) {
  const ids = useFieldIds({ id, description, error, additionalDescription });
  const listId = `${ids.fieldId}-options`;
  const [open, setOpen] = useState(false), [query, setQuery] = useState(""), [active, setActive] = useState(0);
  const rootRef = useRef(null), listRef = useRef(null);
  const selected = options.find(option => option.value === value);
  const filtered = filterOptions(options, query);
  const current = Math.min(active, filtered.length - 1);
  const optionId = index => `${ids.fieldId}-option-${index}`;
  useEffect(() => { if (open) listRef.current?.children[current]?.scrollIntoView?.({ block: "nearest" }); }, [open, current]);
  const show = () => { if (disabled) return; setQuery(""); setOpen(true); setActive(Math.max(0, options.indexOf(selected))); };
  const choose = option => { onChange?.(option.value, option); setOpen(false); setQuery(""); };
  const onKeyDown = event => {
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (move) {
      event.preventDefault();
      if (!open) show(); else setActive(Math.max(0, Math.min(filtered.length - 1, current + move)));
    } else if (!open) return;
    else if (event.key === "Enter") { event.preventDefault(); if (filtered[current]) choose(filtered[current]); }
    else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); setQuery(""); }
    else if (event.key === "Home" || event.key === "End") { event.preventDefault(); setActive(event.key === "Home" ? 0 : filtered.length - 1); }
    else if (event.key === "Tab") setOpen(false);
  };
  // Dentro de diálogo, a lista fica no próprio diálogo: o foco preso e a rolagem continuam valendo.
  const container = rootRef.current?.closest('[role="dialog"]') || undefined;
  return <Field className={`mrc-combobox ${fieldClassName}`.trim()} label={label} required={required} description={description} error={error} htmlFor={ids.fieldId} descriptionId={ids.descriptionId} errorId={ids.errorId}>
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverAnchor asChild><div ref={rootRef} className="mrc-combobox__anchor" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget) && !listRef.current?.parentElement?.contains(event.relatedTarget)) setOpen(false); }}>
        <input ref={ref} id={ids.fieldId} data-mrc-control className={`arcd-control arcd-input ${className}`.trim()} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId}
          aria-activedescendant={open && filtered.length ? optionId(current) : undefined} aria-invalid={Boolean(error)} aria-describedby={ids.describedBy} aria-required={required || undefined}
          autoComplete="off" disabled={disabled} placeholder={placeholder} value={open ? query : selected?.label || ""}
          onClick={() => { if (!open) show(); }} onChange={event => { setQuery(event.target.value); setActive(0); setOpen(true); }} onKeyDown={onKeyDown}/>
      </div></PopoverAnchor>
      <PopoverContent className="mrc-combobox__popup" align="start" sideOffset={4} container={container} collisionPadding={8} role="presentation"
        onOpenAutoFocus={event => event.preventDefault()} onCloseAutoFocus={event => event.preventDefault()}
        onInteractOutside={event => { if (rootRef.current?.contains(event.target)) event.preventDefault(); }}
        onEscapeKeyDown={event => { event.preventDefault(); event.stopPropagation(); setOpen(false); setQuery(""); }}>
        <ul ref={listRef} id={listId} role="listbox" aria-label={label}>
          {filtered.map((option, index) => <li key={String(option.value)} id={optionId(index)} role="option" aria-selected={option.value === value} data-active={index === current || undefined}
            onMouseDown={event => event.preventDefault()} onPointerMove={() => setActive(index)} onClick={() => choose(option)}>
            <span>{option.label}</span>{option.description && <small>{option.description}</small>}
          </li>)}
        </ul>
        {!filtered.length && <p role="status">{emptyMessage}</p>}
      </PopoverContent>
    </Popover>
  </Field>;
});
