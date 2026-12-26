import { useEffect, useId, useRef, useState } from "react";
import { consultarInterMrc } from "../../api.js";
import { DataTable } from "../../design-system/data/DataTable.jsx";
import { Button } from "../../design-system/primitives/Button.jsx";
import { Dialog } from "../../design-system/primitives/Dialog.jsx";
import { Input } from "../../design-system/primitives/Input.jsx";
import { Select } from "../../design-system/primitives/Select.jsx";
import { contar } from "../../design-system/copy.js";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { validInterStatementPeriod } from "../../domains/conciliacao/import-preview.js";
import { financialDateLabel } from "../../domains/financeiro/dates.js";
import { fmt } from "../../legacy/format.js";
import { useHelpTopic } from "../help/HelpContext.jsx";
import {useUnsavedChanges} from "../workflow/useUnsavedChanges.js";
import UnsavedChangesPrompt from "../workflow/UnsavedChangesPrompt.jsx";
import InterStatementComparison from "./InterStatementComparison.jsx";

const columns = [
  {key:"date",header:"Data",render:row=>financialDateLabel(row.date)},
  {key:"title",header:"Movimento",render:row=><div className="inter-mrc-statement__movement">
    <strong>{row.title||"Movimento bancário"}</strong>
    {row.description&&row.description!==row.title&&<p>{row.description}</p>}
  </div>},
  {key:"amountCents",header:"Valor",align:"end",render:row=><span data-negative={row.amountCents<0||undefined}>{fmt(row.amountCents/100)}</span>},
  {key:"status",header:"Situação",sortValue:row=>movementStatus(row.erpLink),render:row=>movementStatus(row.erpLink)},
];
const statusOptions=[
  {value:"all",label:"Todos"},
  {value:"pending",label:"Pendentes e parciais"},
  {value:"ambiguous",label:"Possíveis duplicidades"},
  {value:"conciliado",label:"Conciliados"},
  {value:"not-imported",label:"A importar"},
];
const isPending=link=>["pendente","parcial"].includes(link?.status);
const consultationTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle:"short", timeStyle:"short", timeZone:"America/Bahia",
});

function movementStatus(link) {
  if(link?.state==="ambiguous")return "Vínculo a conferir";
  if(link?.state!=="linked")return "A importar";
  return {pendente:"Pendente",parcial:"Parcial",conciliado:"Conciliado",ignorado:"Ignorado"}[link.status]||"Registrado";
}

export default function InterMrcStatement({today,onClose,resolveLink,renderReview,reviewBusy,onConfirmMatch,onImportMovement}) {
  useHelpTopic("conc","conc_inter",5);
  const [start,setStart]=useState(today.slice(0,7)+"-01");
  const [end,setEnd]=useState(today);
  const [pending,setPending]=useState(false);
  const [result,setResult]=useState(null);
  const [error,setError]=useState("");
  const [selected,setSelected]=useState(null);
  const [reviewDraft,setReviewDraft]=useState(false);
  const [matchDraft,setMatchDraft]=useState(false);
  const [reviewAction,setReviewAction]=useState(null);
  const [importError,setImportError]=useState("");
  const [justImported,setJustImported]=useState(false);
  const reviewFormId=useId();
  const [statusFilter,setStatusFilter]=useState("all");
  const running=useRef(false);
  const trigger=useRef(null);
  const filterControl=useRef(null);
  const movementHeading=useRef(null);
  const validPeriod=validInterStatementPeriod(start,end,today);
  const link=selected ? resolveLink(selected) : null;
  const canReview=isPending(link);
  const canImport=link?.state==="not-imported"&&Boolean(selected?.comparison?.movementKey)&&onImportMovement;
  const hasComparison=Boolean(selected?.comparison?.candidates?.length);
  const visibleRows=(result?.rows||[]).map((row,index)=>({...row,id:index,erpLink:resolveLink(row)}))
    .filter(({erpLink})=>statusFilter==="all"||(statusFilter==="pending"?isPending(erpLink):(erpLink.status||erpLink.state)===statusFilter));
  const guard=useUnsavedChanges(canReview||hasComparison?{reviewDraft,matchDraft}:null,()=>setSelected(null),{
    busy:reviewBusy,identity:selected?.id,
  });

  useEffect(()=>{
    if(selected)movementHeading.current?.focus();
    else if(trigger.current){
      (trigger.current.isConnected?trigger.current:filterControl.current)?.focus();
      trigger.current=null;
    }
  },[selected,canReview]);

  const tableColumns=[...columns,{key:"action",header:"Ação",align:"end",hideable:false,sortable:false,
    render:row=>{
      const action=isPending(row.erpLink)?"Revisar e conciliar":row.comparison?.candidates?.length?"Comparar extratos":
        row.erpLink?.state==="not-imported"&&row.comparison?.movementKey&&onImportMovement?"Importar e revisar":"Ver detalhes";
      return <Button variant="outline" size="sm" disabled={reviewBusy}
        aria-label={`${action}, ${row.title||"movimento"}, ${fmt(row.amountCents/100)}, ${financialDateLabel(row.date)}`}
        onClick={event=>{
          trigger.current=event.currentTarget;setReviewDraft(false);setMatchDraft(false);
          setReviewAction(null);setImportError("");setJustImported(false);setSelected(row);
        }}>{action}</Button>;
    }}];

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

  const close=()=>{
    if(reviewBusy)return;
    if(selected)guard.requestClose();
    else onClose();
  };
  const applyLink=nextLink=>{
    const id=selected.id;
    const updateRow=row=>({...row,link:nextLink});
    setSelected(updateRow);
    setResult(current=>({...current,rows:current.rows.map((row,index)=>index===id?updateRow(row):row)}));
  };
  async function confirmMatch(evidence){
    const response=await onConfirmMatch(evidence);
    if(response.ok&&response.match)applyLink(response.match);
    return response;
  }
  async function importOne(){
    if(reviewBusy||!canImport)return;
    setImportError("");
    try{
      const response=await onImportMovement({date:selected.date,movementKey:selected.comparison.movementKey});
      if(!response.ok||!response.link){setImportError(response.error||"O ERP não confirmou a importação.");return;}
      applyLink(response.link);
      setJustImported(!response.idempotent);
    }catch{setImportError("Não foi possível importar agora. Tente novamente.");}
  }
  return <><Dialog open guardEdits={false} title={selected?"Movimento do Inter":"Consultar Inter"} size="wide"
    closeLabel={selected?"Fechar detalhes":"Fechar"} closeDisabled={reviewBusy} onOpenChange={open=>{if(!open)close();}}
    footer={selected?<><Button variant="outline" disabled={reviewBusy} onClick={close}>Voltar ao extrato</Button>
      {canImport&&<Button disabled={reviewBusy} onClick={importOne}>{reviewBusy?"Importando…":"Importar e revisar"}</Button>}
      {canReview&&<Button type="submit" form={reviewFormId} disabled={reviewBusy||!reviewAction||reviewAction.disabled}>
        {reviewAction?.saving?"Vinculando…":reviewAction?.total>0?`Confirmar vínculos · ${fmt(reviewAction.total/100)}`:"Confirmar vínculos"}
      </Button>}
    </>
    :<Button onClick={consult} disabled={pending || !validPeriod}>
      {pending?"Consultando…":"Consultar saldo e extrato"}
    </Button>}>
    <div hidden={!!selected}>
    <div className="inter-mrc-statement flex min-w-0 flex-col gap-3">
      <ScopeNote>Conta da MRC. Revise um movimento pendente ou compare o Inter com o extrato importado.</ScopeNote>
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
        <div className="inter-mrc-statement__filter">
          <Select ref={filterControl} label="Situação dos movimentos" options={statusOptions} value={statusFilter}
            onChange={event=>setStatusFilter(event.target.value)}/>
          <p role="status">{contar(visibleRows.length,"movimento","movimentos")}</p>
        </div>
        <DataTable key={statusFilter} data={visibleRows} columns={tableColumns}
          emptyMessage={result.rows.length?"Nenhum movimento nesta situação.":"O Inter não retornou movimentos nesse período."}/>
      </>}
    </div>
    </div>
    {selected&&<section className="flex flex-col gap-3">
      <h3 ref={movementHeading} tabIndex={-1}>{selected.title||"Movimento bancário"}
        {(!hasComparison||canReview)&&` · ${fmt(selected.amountCents/100)}`}</h3>
      <p role="status">{(!hasComparison||canReview)&&`${financialDateLabel(selected.date)} · `}{movementStatus(link)}</p>
      {justImported&&canReview&&<p role="status">Movimento importado como pendente. Escolha o lançamento ou a fatura para revisar.</p>}
      {importError&&<p role="alert">{importError}</p>}
      {!canReview&&!hasComparison&&selected.description&&<p>{selected.description}</p>}
      {hasComparison&&<TaskDisclosure summary="Comparar Inter e extrato importado" enabled={canReview}>
        <InterStatementComparison key={selected.id} row={selected} linkedId={link?.transactionId||selected.link?.transactionId}
          confirmed={selected.link?.confirmed} busy={reviewBusy} secondaryAction={canReview}
          onConfirm={onConfirmMatch?confirmMatch:undefined} onDraftChange={setMatchDraft}/>
      </TaskDisclosure>}
      {canReview?renderReview(link.transactionId,{onDraftChange:setReviewDraft,confirmationFormId:reviewFormId,onConfirmationChange:setReviewAction}):link?.state==="ambiguous"&&!hasComparison?
        <p>Confira a referência e a contraparte no extrato já importado antes de vincular este movimento.</p>:
        canImport?<p>Importe apenas este movimento para selecionar o vínculo. A importação deixa o registro pendente.</p>:
        link?.state==="not-imported"?<p>Atualize a consulta para obter a referência bancária deste movimento.</p>:null}
    </section>}
  </Dialog><UnsavedChangesPrompt guard={guard} description="Há dados que ainda não foram confirmados. Continue editando ou descarte para voltar ao extrato."/></>;
}
