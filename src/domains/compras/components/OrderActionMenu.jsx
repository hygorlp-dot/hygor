import {Button as StandardButton} from '../../../components/ui/button.jsx';
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import {Popover,PopoverAnchor,PopoverContent} from '../../../components/ui/popover.jsx';

// Menu "⋯" do cartão de pedido (R4). As ações comuns vêm primeiro; as que criam outro
// registro (grupo "derivar") vêm separadas; cancelar e
// excluir ficam num grupo separado no fim, longe do botão principal. Teclado:
// Enter/Espaço/↓ abrem no primeiro item, ↑ no último; ↑ ↓ Home End navegam;
// Esc fecha e devolve o foco ao botão; Tab fecha e segue a ordem da página.
export function OrderActionMenu({ label, comuns = [], destrutivas = [], busy = false, onSelect, portal = false }) {
  const menuId = useId();
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const pendingFocus = useRef("first");
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState("bottom");

  const itens = () => [...(listRef.current?.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])') || [])];
  const focusItem = () => {
    const lista=itens();
    (pendingFocus.current === "last" ? lista.at(-1) : lista[0])?.focus({preventScroll:true});
  };
  const close = (returnFocus = true) => { setOpen(false); if (returnFocus) triggerRef.current?.focus(); };

  // Abre para cima quando não cabe embaixo (último cartão da página, celular).
  useLayoutEffect(() => {
    if (!open || portal) return;
    const trigger = triggerRef.current?.getBoundingClientRect();
    const list = listRef.current?.getBoundingClientRect();
    if (!trigger || !list) return;
    const cabeEmbaixo = trigger.bottom + 4 + list.height <= window.innerHeight - 8;
    setPlacement(!cabeEmbaixo && trigger.top - 4 - list.height >= 8 ? "top" : "bottom");
  }, [open,portal]);

  useEffect(() => {
    if (!open || portal) return undefined;
    focusItem();
    const fora = event => {
      if (!listRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [open,portal]);

  const onTriggerKeyDown = event => {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    pendingFocus.current = event.key === "ArrowUp" ? "last" : "first";
    setOpen(true);
  };

  const onListKeyDown = event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key === "Tab") { close(portal); return; }
    const lista = itens();
    if (!lista.length) return;
    const atual = lista.indexOf(document.activeElement);
    const destino = {
      ArrowDown: (atual + 1) % lista.length,
      ArrowUp: (atual - 1 + lista.length) % lista.length,
      Home: 0,
      End: lista.length - 1,
    }[event.key];
    if (destino === undefined) return;
    event.preventDefault();
    lista[destino].focus({ preventScroll: true });
  };

  const escolher = acao => { setOpen(false); onSelect(acao.id); };
  const item = (acao, perigo) => {
    const classe = `purchase-order-menu__item${perigo ? " purchase-order-menu__item--danger" : ""}`;
    if (acao.href) {
      return <a key={acao.id} role="menuitem" tabIndex={-1} className={classe} href={acao.href} target="_blank" rel="noreferrer"
        onClick={() => setOpen(false)}>{acao.label}</a>;
    }
    return <StandardButton variant={perigo?'destructive':'ghost'} key={acao.id} type="button" role="menuitem" tabIndex={-1} className={classe} aria-disabled={busy || undefined}
      onClick={() => { if (!busy) escolher(acao); }}>{acao.label}{perigo ? "…" : ""}</StandardButton>;
  };

  if (!comuns.length && !destrutivas.length) return null;
  const trigger=
    <StandardButton variant="secondary" size="icon" ref={triggerRef} type="button" className="purchase-order-menu__trigger" aria-haspopup="menu" aria-expanded={open}
      aria-controls={open ? menuId : undefined} aria-label={label} onKeyDown={onTriggerKeyDown}
      onClick={() => { pendingFocus.current = "first"; setOpen(value => !value); }}>
      <MoreHorizontal data-icon="inline-start" aria-hidden="true" />
    </StandardButton>;
  // Ações que criam outro registro a partir do pedido ficam num grupo próprio, com rótulo.
  const derivadas=comuns.filter(acao=>acao.grupo==="derivar");
  const actions=<>{comuns.filter(acao=>acao.grupo!=="derivar").map(acao => item(acao, false))}
    {derivadas.length > 0 && <div role="group" aria-label="Criar a partir deste pedido" className="purchase-order-menu__group">
      {derivadas.map(acao => item(acao, false))}
    </div>}
    {destrutivas.length > 0 && <div role="group" aria-label="Ações irreversíveis" className="purchase-order-menu__danger">
      {destrutivas.map(acao => item(acao, true))}
    </div>}</>;
  return <div className="purchase-order-menu">
    {portal?<Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>{trigger}</PopoverAnchor>
      <PopoverContent ref={listRef} id={menuId} role="menu" aria-label={label} align="end"
        className="grid w-max max-w-(--radix-popover-content-available-width) max-h-(--radix-popover-content-available-height) overflow-auto p-1"
        onOpenAutoFocus={event=>{event.preventDefault();focusItem();}}
        onCloseAutoFocus={event=>event.preventDefault()}
        onEscapeKeyDown={event=>{event.preventDefault();close();}}
        onInteractOutside={event=>{if(triggerRef.current?.contains(event.target))event.preventDefault();}}
        onKeyDown={onListKeyDown}>
        {actions}
      </PopoverContent>
    </Popover>:<>{trigger}
      {open && <div ref={listRef} id={menuId} role="menu" aria-label={label} data-placement={placement}
        className="purchase-order-menu__list" onKeyDown={onListKeyDown}>{actions}
    </div>}
    </>}
  </div>;
}
