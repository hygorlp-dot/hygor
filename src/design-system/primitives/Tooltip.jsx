import { cloneElement, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./tooltip.css";

// Dica curta ligada ao gatilho por aria-describedby. Fechada, fica no lugar e
// invisível (o leitor de tela já a lê como descrição); aberta, vai para o body,
// para não ser cortada por overflow, transform ou desfoque do tema Vidro, e o
// CSS a mantém dentro da largura da tela (acima do gatilho; perto do topo, abaixo).
// Abre com foco (na hora) e ponteiro (após `delay`); fecha com Escape, blur,
// rolagem e saída do ponteiro, que pode passar por cima da dica (WCAG 1.4.13).
// Não recebe foco. No toque, quem usa chama `show` (o Button faz isso no botão
// indisponível com motivo). Conteúdo essencial não depende só da dica.
export function useTooltip(content, { delay = 300 } = {}) {
  const id = useId(), trigger = useRef(null), timer = useRef(0);
  const [at, setAt] = useState(null);
  const set = (open, ms = 0) => {
    clearTimeout(timer.current);
    const apply = () => {
      const r = open && trigger.current?.getBoundingClientRect(), below = r && r.top < 64;
      setAt(r ? { side: below ? "bottom" : "top", style: { "--mrc-tooltip-x": `${Math.round(r.left + r.width / 2)}px`, "--mrc-tooltip-y": `${Math.round(below ? r.bottom : r.top)}px` } } : null);
    };
    if (ms) timer.current = setTimeout(apply, ms); else apply();
  };
  useEffect(() => {
    if (!at) return;
    // Esc fecha a dica; só deixa de chegar ao diálogo quando o foco está no gatilho
    // (dica aberta pelo teclado). Aberta pelo ponteiro, o mesmo Esc também fecha o diálogo.
    const key = event => { if (event.key === "Escape") { if (trigger.current?.contains(document.activeElement)) event.stopPropagation(); set(false); } }, hide = () => set(false);
    document.addEventListener("keydown", key, true);
    addEventListener("scroll", hide, true);
    addEventListener("resize", hide);
    return () => { document.removeEventListener("keydown", key, true); removeEventListener("scroll", hide, true); removeEventListener("resize", hide); };
  }, [Boolean(at)]);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!content) return { triggerProps: {}, tooltip: null, show() {} };
  const leave = () => set(false, 100);
  const node = <span id={id} role="tooltip" className="mrc-tooltip" data-state={at ? "open" : "closed"} data-side={at?.side} style={at?.style} onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={leave}>{content}</span>;
  return {
    show: () => set(true),
    triggerProps: {
      ref: trigger,
      "aria-describedby": id,
      onPointerEnter: event => { if (event.pointerType !== "touch") set(true, delay); },
      onPointerLeave: leave,
      onFocus: () => set(true),
      onBlur: () => set(false),
    },
    tooltip: at ? createPortal(node, document.body) : node,
  };
}

const call = (a, b) => event => { a?.(event); b?.(event); };

/** Envolve um único elemento focável e liga a dica a ele. */
export function Tooltip({ content, delay, children }) {
  const { triggerProps: t, tooltip } = useTooltip(content, { delay });
  if (!tooltip) return children;
  const p = children.props, ref = children.ref;
  return <>{cloneElement(children, {
    ref: node => { t.ref.current = node; if (typeof ref === "function") ref(node); else if (ref) ref.current = node; },
    "aria-describedby": [p["aria-describedby"], t["aria-describedby"]].filter(Boolean).join(" "),
    onPointerEnter: call(p.onPointerEnter, t.onPointerEnter),
    onPointerLeave: call(p.onPointerLeave, t.onPointerLeave),
    onFocus: call(p.onFocus, t.onFocus),
    onBlur: call(p.onBlur, t.onBlur),
  })}{tooltip}</>;
}
