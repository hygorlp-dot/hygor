import { useRef, useState } from "react";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { Dialog } from "../../../design-system/primitives/Dialog.jsx";
import { Input } from "../../../design-system/primitives/Input.jsx";
import { Select } from "../../../design-system/primitives/Select.jsx";
import { contar } from "../../../design-system/copy.js";
import { useHelpTopic } from "../../../features/help/HelpContext.jsx";
import { rentalProjectOptions } from "../company-rental-links.js";
import { diasLocacaoNoPeriodo } from "../calculations.js";
import { isValidIsoDate } from "../date.js";
import { rentalMonthBounds, rentalMonthlyPreview } from "../rental-monthly-close.js";
import { formatMoney } from "../rental-operations.js";

export default function RentalMonthlyCloseDialog({ data, month, monthLabel, today, workId, onClose, onConfirm, triggerRef }) {
  useHelpTopic("equip_fin", "equip_monthly_close", 1);
  const [rentalId, setRentalId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const bounds = rentalMonthBounds(month);
  const rentals = (data.locacoesEquip || []).filter(rental => bounds && (workId === "all" || rental.obraId === workId)
    && !["cancelada", "cancelled", "programada", "scheduled"].includes(rental.status)
    && diasLocacaoNoPeriodo(rental, bounds.start, bounds.end) > 0);
  const works = rentalProjectOptions(data);
  const rental = rentals.find(item => item.id === rentalId);
  const preview = rental && rentalMonthlyPreview(data, rental, month);
  const canConfirm = preview?.ok && isValidIsoDate(dueDate) && dueDate >= today;

  async function confirm() {
    if (lock.current || !canConfirm) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await onConfirm({ rentalId, competence: month, dueDate, amountCents: preview.amountCents, version: Number(rental.version || 0) });
      if (result?.ok) onClose();
      else setError(result?.reason || "Não foi possível fechar a competência. Confira os dados e tente novamente.");
    } catch {
      setError("O servidor não respondeu. Confira se a fatura foi criada antes de tentar novamente.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <Dialog open title="Fechar locação do mês" triggerRef={triggerRef}
    onOpenChange={open => { if (!open && !busy) onClose(); }}
    footer={<>
      <Button variant="secondary" disabled={busy} onClick={onClose}>Voltar</Button>
      <Button disabled={busy || !canConfirm} onClick={confirm}>{busy ? "Gerando cobrança…" : "Confirmar e gerar cobrança"}</Button>
    </>}>
    <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3">
      <p>Competência <strong>{monthLabel}</strong>. O contrato continua com as datas e a situação atuais.</p>
      <Select label="Locação" value={rentalId} placeholder="Selecione a locação"
        onChange={event => { setRentalId(event.target.value); setError(""); }}
        options={rentals.map(item => {
          const work = works.find(row => row.id === item.obraId)?.name || "Cliente";
          const equipment = (data.equipamentos || []).find(row => row.id === item.equipamentoId)?.nome || "Equipamento";
          return { value: item.id, label: `${work} · ${equipment} · início ${item.inicio.split("-").reverse().join("/")}` };
        })}/>
      {!rentals.length && <p>Nenhuma locação neste recorte. Confira a competência e o filtro de obra ou cliente.</p>}
      {preview?.ok && <>
        <Input label="Vencimento" type="date" min={today} value={dueDate}
          onInput={event => { setDueDate(event.currentTarget.value); setError(""); }}
          onChange={event => { setDueDate(event.currentTarget.value); setError(""); }}/>
        <p role="status"><strong>A receber {formatMoney(preview.amountCents / 100)}</strong> · {contar(preview.days, "dia no mês", "dias no mês")}.
          {preview.source === "measured" ? " O valor vem das linhas de cobrança já registradas." : " O valor vem da tarifa, quantidade e descontos do contrato."}
        </p>
        {dueDate && dueDate < today && <p role="alert">O vencimento deve ser a partir de hoje.</p>}
        <p>A fatura ficará em Financeiro → Hoje para cobrança e baixa na Conciliação.</p>
      </>}
      {preview && !preview.ok && <p role="status">{preview.reason}</p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  </Dialog>;
}
