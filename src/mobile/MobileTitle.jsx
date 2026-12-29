import { Suspense, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "../design-system/primitives/Button.jsx";
import { lazyWithCssRetry as lazy } from "../lib/lazy-with-css-retry.js";

const LazyMobileMoreMenu = lazy(() => import("./MobileMoreMenu.jsx")
  .then(module => ({ default:module.MobileMoreMenu })));

/**
 * Topo do celular em uma linha: o título diz a tela e, embaixo, a obra em foco (`summary`).
 * Tocar nele abre a folha com as telas do setor e, em `children`, a troca de obra e de empresa.
 * Escolher uma tela ou uma obra fecha a folha e o foco volta ao título.
 */
export function MobileTitle({ title, group, items = [], onNavigate, summary, children }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant="quiet" className="app-header-title" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <span className="sr-only">Trocar de tela: </span>
      <strong>{title}</strong><ChevronDown aria-hidden="true" />
      {summary}
    </Button>
    {open && <Suspense fallback={null}><LazyMobileMoreMenu open onOpenChange={setOpen} title={group} items={items} onNavigate={onNavigate}
      footer={<div className="app-header-title__context" onChange={() => setOpen(false)}>{children}</div>} /></Suspense>}
  </>;
}
