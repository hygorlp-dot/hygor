import { useRef, useState } from "react";
import { consultarInterMrc } from "../../api.js";
import { DataTable } from "../../design-system/data/DataTable.jsx";
import { Button } from "../../design-system/primitives/Button.jsx";
import { Dialog } from "../../design-system/primitives/Dialog.jsx";
import { Input } from "../../design-system/primitives/Input.jsx";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { validInterStatementPeriod } from "../../domains/conciliacao/import-preview.js";
import { fmt, fmtDate } from "../../legacy/format.js";
import { useHelpTopic } from "../help/HelpContext.jsx";

const columns = [
  {key:"date",header:"Data",render:row=>fmtDate(row.date)},
  {key:"title",header:"Movimento"},
  {key:"description",header:"Descrição"},
  {key:"amountCents",header:"Valor",render:row=>fmt(row.amountCents/100)},
];
const consultationTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle:"short", timeStyle:"short", timeZone:"America/Bahia",
});

export default function InterMrcStatement({today,onClose}) {
  useHelpTopic("conc","conc_inter",5);
  const [start,setStart]=useState(today.slice(0,7)+"-01");
  const [end,setEnd]=useState(today);
  const [pending,setPending]=useState(false);
  const [result,setResult]=useState(null);
  const [error,setError]=useState("");
  const running=useRef(false);
  const validPeriod=validInterStatementPeriod(start,end,today);

  async function consult() {
    if (running.current || !validPeriod) return;
    running.current=true;
    setError("");
    setResult(null);
    setPending(true);
    try {
      const response=await consultarInterMrc({start,end});
      if (response.ok) setResult(response);
      else setError(response.error || "Não foi possível consultar o Inter.");
    } catch {
      setError("Não foi possível consultar o Inter. Tente novamente.");
    } finally {
      running.current=false;
      setPending(false);
    }
  }

  return <Dialog open title="Consultar Inter" size="wide" onOpenChange={open=>{if(!open)onClose();}}
    footer={<Button onClick={consult} disabled={pending || !validPeriod}>
      {pending?"Consultando…":"Consultar saldo e extrato"}
    </Button>}>
    <div className="flex flex-col gap-4">
      <ScopeNote>Conta da MRC. Consulta em leitura para conferência de saldo e movimentos.</ScopeNote>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input label="Início" type="date" value={start} max={end || today} disabled={pending}
          onChange={event=>{setStart(event.target.value);setResult(null);setError("");}}/>
        <Input label="Fim" type="date" value={end} min={start} max={today} disabled={pending}
          description="Selecione um período de até 31 dias."
          error={start && end && !validPeriod ? "Confira as datas. O período deve terminar até hoje e ter até 31 dias." : undefined}
          onChange={event=>{setEnd(event.target.value);setResult(null);setError("");}}/>
      </div>
      {error && <p role="alert">{error}</p>}
      {result && <>
        <p role="status"><strong>Saldo disponível na consulta {fmt(result.balanceCents/100)}</strong> · Conta final {result.accountSuffix} · {consultationTime.format(new Date(result.queriedAt))}</p>
        <DataTable data={result.rows.map((row,index)=>({...row,id:index}))} columns={columns}
          emptyMessage="O Inter não retornou movimentos nesse período."/>
      </>}
    </div>
  </Dialog>;
}
