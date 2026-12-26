import { useState } from "react";
import {UI_TEXT} from '../copy.js';
import { Button } from "../primitives/Button.jsx";
import { Dialog } from "../primitives/Dialog.jsx";
import { Textarea } from "../primitives/Textarea.jsx";

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = UI_TEXT.actions.confirm, cancelLabel = UI_TEXT.actions.cancel, tone = "primary", requireReason = false, minReason = 1, reasonLabel = UI_TEXT.confirmation.reason, onConfirm, triggerRef }) {
  const [reason, setReason] = useState("");
  const confirm = async () => { await onConfirm?.(reason); setReason(""); onOpenChange?.(false); };
  return <Dialog guardEdits={false} open={open} onOpenChange={onOpenChange} triggerRef={triggerRef} title={title} footer={<>
    <Button variant="secondary" onClick={() => onOpenChange?.(false)}>{cancelLabel}</Button>
    <Button variant={tone === "danger" ? "destructive-solid" : "primary"} disabled={requireReason && reason.trim().length < minReason} onClick={confirm}>{confirmLabel}</Button>
  </>}>
    <div className="mrc-dialog-fields">
      {description && <p className="whitespace-pre-line">{description}</p>}
      {requireReason && <Textarea label={reasonLabel} description={reason.trim() ? undefined : UI_TEXT.confirmation.reasonRequired} value={reason} onChange={event => setReason(event.target.value)} required />}
    </div>
  </Dialog>;
}
