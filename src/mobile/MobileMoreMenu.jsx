import { Fragment } from "react";
import { Dialog } from "../design-system/primitives/Dialog.jsx";
import "./styles.css";

// The shared dialog portals outside the bottom navigation and owns focus,
// Escape, backdrop and scroll locking. Hiding the navigation cannot hide it.
export function MobileMoreMenu({ id, open, onOpenChange, title = "Mais módulos", items = [], onNavigate, footer }) {
  return <Dialog id={id} open={open} onOpenChange={onOpenChange} title={title} protectEdits={false} closeLabel="Fechar menu">
    <div className="arcd-mobile-more-menu__items">
      {items.map(item => <Fragment key={item.id}>
        {item.heading && <p className="arcd-mobile-more-menu__heading">{item.heading}</p>}
        <button type="button" className="arcd-mobile-more-menu__item"
          data-active={item.active || undefined} aria-current={item.active ? "page" : undefined}
          onClick={() => { onNavigate?.(item.id); onOpenChange?.(false); }}>
          {item.icon}<span>{item.label}</span>
        </button>
      </Fragment>)}
    </div>
    {footer}
  </Dialog>;
}
