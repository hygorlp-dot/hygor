import {useDialogLifecycle} from './useDialogLifecycle.js';
import {useRecoveredEditor,SaveRecoveryShortcut} from '../../features/workflow/SaveRecoveryContext.jsx';
import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { confirmar } from "../confirmacao.js";
import { UI_TEXT } from "../copy.js";
import { Button } from "./Button.jsx";
import "./styles.css";

const digitavel = campo => campo.matches?.('textarea,input:not([type]),input[type="text"],input[type="number"],input[type="date"],input[type="month"],input[type="time"],input[type="email"],input[type="tel"],input[type="url"]') && !campo.matches('[readonly],[role="combobox"],[role="searchbox"]');

// Esc, clique fora, o X e o Cancelar perguntam antes de jogar fora o que foi digitado. Quem já
// protege a edição com useUnsavedChanges passa guardEdits={false}.
export function DialogSurface({ id, open, onOpenChange, title, children, triggerRef, closeLabel = "Fechar", className = "", drawer = false, size, protectEdits = true, guardEdits = true, legacy = false, footer = null }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const overlayRef=useRef(null);
  const {stale,editorId}=useRecoveredEditor(open);
  // Valor de cada campo quando recebeu o foco: o que voltou ao original não conta.
  const inicial = useRef(new Map());
  if (!open) inicial.current.clear();
  const guardar = event => { if (guardEdits && digitavel(event.target) && dialogRef.current?.contains(event.target) && !inicial.current.has(event.target)) inicial.current.set(event.target, event.target.value); };
  const mudou = () => guardEdits && [...inicial.current].some(([campo, valor]) => campo.isConnected && campo.value !== valor);
  const fechar = async () => {
    if (mudou() && !await confirmar(UI_TEXT.discardEdits)) return;
    onOpenChange?.(false);
  };
  // O botão "Cancelar" de cada tela segue a mesma pergunta do X e do Esc.
  const cancelar = async event => {
    const botao = event.target.closest?.("button");
    if (!botao || !/^cancelar$/i.test(botao.textContent.trim()) || !dialogRef.current?.contains(botao) || !mudou()) return;
    event.preventDefault(); event.stopPropagation();
    if (!await confirmar(UI_TEXT.discardEdits)) return;
    inicial.current.clear();
    if (botao.isConnected) botao.click();
  };
  useDialogLifecycle(open,dialogRef,fechar,triggerRef,overlayRef);
  if (!open) return null;
  const Surface=drawer?'aside':'section';
  const panelClass=drawer?'arcd-drawer':'arcd-dialog';
  const content=<>
    <div className={legacy?"arcd-dialog__header arcd-modal-header":"arcd-dialog__header"}>
      <h2 id={titleId} className="arcd-dialog__title">{title}</h2>
      <Button variant="quiet" size="icon" aria-label={closeLabel} title={closeLabel} onClick={fechar}>
        <X size={16} aria-hidden="true"/>
      </Button>
    </div>
    {legacy&&<div className="arcd-modal-notice"/>}
    <div className={legacy?"arcd-dialog__body arcd-modal-body":"arcd-dialog__body"}>
      {protectEdits?<><SaveRecoveryShortcut stale={stale}/><fieldset disabled={stale} className="m-0 min-w-0 border-0 p-0">{children}</fieldset></>:children}
    </div>
    {footer&&<div className={legacy?"arcd-dialog__footer arcd-modal-footer":"arcd-dialog__footer"}>
      <fieldset disabled={protectEdits&&stale} className="mrc-dialog-actions">{footer}</fieldset>
    </div>}
  </>;
  return createPortal(<div ref={overlayRef} className={legacy?"no-print arcd-dialog-backdrop arcd-modal-overlay":"no-print arcd-dialog-backdrop"} role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) fechar(); }}>
    <Surface id={id} ref={dialogRef} data-size={size} data-recovery-editor={protectEdits?editorId:undefined} className={`${panelClass}${legacy?' arcd-modal-panel':''} ${className}`.trim()} onFocusCapture={guardar} onClickCapture={cancelar} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      {drawer?<div className="arcd-drawer__content">{content}</div>:content}
    </Surface>
  </div>, document.body);
}
export const Dialog=DialogSurface;
