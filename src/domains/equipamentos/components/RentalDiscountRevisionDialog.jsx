import { useId, useRef, useState } from "react";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { DialogSurface } from "../../../design-system/primitives/Dialog.jsx";
import { Input } from "../../../design-system/primitives/Input.jsx";
import { Textarea } from "../../../design-system/primitives/Textarea.jsx";
import { uid } from "../../../legacy/format.js";
import { rentalInvoiceDiscountPosition, validateRentalDiscountRevision } from "../rental-invoices.js";
import { formatMoney } from "../rental-operations.js";

export default function RentalDiscountRevisionDialog({ invoice, onClose, onSave }) {
  const formId = useId();
  const lock = useRef(false);
  const attempt = useRef(null);
  const position = rentalInvoiceDiscountPosition(invoice);
  const [discount, setDiscount] = useState(() => (position.discountCents / 100).toFixed(2).replace(".", ","));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const money = cents => formatMoney(cents / 100);
  const discountCents = /^\d+(?:[,.]\d{1,2})?$/.test(discount.trim()) ? Math.round(Number(discount.replace(",", ".")) * 100) : NaN;
  const preview = Number.isSafeInteger(discountCents) ? position.originalNetCents + position.originalDiscountCents - discountCents : NaN;

  const submit = async event => {
    event.preventDefault();
    if (lock.current) return;
    const result = validateRentalDiscountRevision(invoice, { discountCents, reason });
    if (!result.ok) { setError(result.reason); return; }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const revision = { discountCents, reason: result.record.reason };
      const signature = JSON.stringify(revision);
      if (attempt.current?.signature !== signature) attempt.current = {signature, key:`locacao-desconto-${uid()}`};
      const saved = await onSave(revision, attempt.current.key);
      if (saved?.ok) onClose();
      else setError(saved?.reason || "A revisão não foi confirmada. Confira a fatura antes de tentar novamente.");
    } catch (failure) {
      setError(failure?.message || "Não foi possível confirmar a revisão. Confira a fatura antes de tentar novamente.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return <DialogSurface open title="Revisar desconto da fatura" onOpenChange={open => { if (!open && !lock.current) onClose(); }}
    footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>Cancelar</Button>
      <Button type="submit" form={formId} disabled={busy}>{busy ? "Registrando…" : "Registrar revisão"}</Button></>}>
    <form id={formId} className="ro-detail" onSubmit={submit}>
      <section aria-label="Resumo da fatura">
        <p><strong>{invoice.number}</strong> · Competência {invoice.competence}</p>
        <p>A revisão ajusta o saldo a receber. A fatura emitida e os recebimentos continuam no histórico.</p>
        <dl>
          <div className="ro-detail__field"><dt>Valor original</dt><dd>{money(position.originalNetCents)}</dd></div>
          <div className="ro-detail__field"><dt>Desconto vigente</dt><dd>{money(position.discountCents)}</dd></div>
          <div className="ro-detail__field"><dt>Já recebido</dt><dd>{money(position.receivedCents)}</dd></div>
        </dl>
      </section>
      <Input label="Novo desconto (R$)" inputMode="decimal" required value={discount} disabled={busy}
        description="Informe o desconto total desta fatura. Para retirar, digite 0."
        onChange={event => { setDiscount(event.target.value); setError(""); }} />
      <Textarea label="Motivo da revisão" required maxLength={500} value={reason} disabled={busy}
        onChange={event => { setReason(event.target.value); setError(""); }} />
      {Number.isFinite(preview) && discountCents !== position.discountCents && preview >= position.receivedCents && <p aria-live="polite">
        Valor revisado <strong>{money(preview)}</strong> · Saldo após revisão <strong>{money(preview - position.receivedCents)}</strong>
      </p>}
      {error && <p role="alert">{error}</p>}
    </form>
  </DialogSurface>;
}
