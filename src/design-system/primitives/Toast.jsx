import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "../../components/ui/button.jsx";
import "./toast.css";

// Aviso temporário do resultado de uma ação (o "showToast" do app). Um só no ar:
// o novo substitui o anterior. Some sozinho, menos
// o erro, que fica até ser dispensado ou substituído; ao fechar o diálogo em que apareceu,
// ele ainda dura o tempo de leitura. O tempo para com o ponteiro ou o foco no aviso, e há o botão Fechar.
export const TOAST_DURATION = { success: 3200, info: 3200, warn: 4800, error: 6400 };

export function useToast() {
  const [toast, setToast] = useState(null);
  const t = useRef({});
  const run = ms => { const s = t.current; clearTimeout(s.id); s.left = ms; s.at = Date.now(); if (!s.paused && ms < Infinity) s.id = setTimeout(() => setToast(null), ms); };
  return {
    toast,
    showToast: useCallback((msg, type = "success") => { setToast({ msg, type }); run(type === "error" ? Infinity : TOAST_DURATION[type] || 3200); }, []),
    dismiss: useCallback(() => { clearTimeout(t.current.id); setToast(null); }, []),
    pause: useCallback(() => { const s = t.current; if (!s.paused) { s.paused = true; clearTimeout(s.id); s.left -= Date.now() - s.at; } }, []),
    expire: useCallback(() => { if (t.current.left === Infinity) run(TOAST_DURATION.error); }, []),
    // Ao sair, dá ao menos 1,5 s para terminar a leitura.
    resume: useCallback(() => { const s = t.current; if (s.paused) { s.paused = false; run(Math.max(s.left, 1500)); } }, []),
  };
}

/**
 * Região do aviso. Fica sempre montada (aria-live polite; erro em assertive), para o
 * leitor de tela anunciar a troca do texto; o papel status/alert só existe com mensagem. Com um
 * diálogo aberto (.arcd-modal-notice), entra no fluxo do diálogo, sem cobrir campos.
 */
export function Toast({ toast, onDismiss, onPause, onResume, onExpire, closeLabel = "Dispensar aviso" }) {
  // "Dispensar", e não "Fechar": o aviso entra no diálogo aberto, e dois botões "Fechar" confundem quem navega por nome.
  const [target, setTarget] = useState(null);
  const back = useRef(null);
  useLayoutEffect(() => {
    const sync = () => setTarget([...document.querySelectorAll(".arcd-modal-notice")].at(-1) || null);
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  const error = toast?.type === "error";
  const dentro = useRef(null);
  useLayoutEffect(() => { if (dentro.current && !target) onExpire?.(); dentro.current = target; }, [target, onExpire]);
  // Fechar devolve o foco a quem o tinha antes de entrar no aviso.
  const close = () => { onDismiss?.(); onResume?.(); back.current?.focus?.(); };
  const outside = event => !event.currentTarget.contains(event.relatedTarget);
  const region = <div className={`no-print arcd-toast-region${target ? " arcd-toast--inline" : ""}${toast ? " arcd-toast" : ""}`} data-tone={toast?.type}
    onPointerEnter={onPause} onPointerLeave={onResume}
    onFocus={event => { if (outside(event)) back.current = event.relatedTarget; onPause?.(); }}
    onBlur={event => { if (outside(event)) onResume?.(); }}
    onKeyDown={event => { if (toast && event.key === "Escape") { event.stopPropagation(); close(); } }}>
    {/* As regiões vivas ficam sempre montadas, mas só ganham o papel status/alert com
        mensagem: um alerta vazio em todo diálogo atrapalha leitores de tela e buscas por papel. */}
    <p className="arcd-toast__message" role={toast && !error ? "status" : undefined} aria-live="polite" aria-atomic="true">{error ? "" : toast?.msg}</p>
    <p className="arcd-toast__message" role={error ? "alert" : undefined} aria-live="assertive" aria-atomic="true">{error ? toast.msg : ""}</p>
    {toast && <Button variant="quiet" size="icon" aria-label={closeLabel} title={closeLabel} onClick={close}><X size={16} aria-hidden="true"/></Button>}
  </div>;
  return target ? createPortal(region, target) : region;
}
