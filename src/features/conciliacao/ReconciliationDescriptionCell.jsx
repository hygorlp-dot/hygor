import { useEffect, useRef, useState } from "react";
import { Button } from "../../design-system/primitives/Button.jsx";
import { Input } from "../../design-system/primitives/Input.jsx";
import { RECONCILIATION_DESCRIPTION_LIMIT, reconciliationDescription } from "../../domains/conciliacao/transaction-commands.js";

export default function ReconciliationDescriptionCell({ transaction, canEdit, busy, draft, inputRef, onEdit, onChange, onClose, onSave }) {
  const description=reconciliationDescription(transaction);
  const [error,setError]=useState("");
  const trigger=useRef(null);
  const restoreFocus=useRef(false);
  const editing=Boolean(draft);

  useEffect(()=>{
    if(editing)inputRef.current?.focus();
    else if(restoreFocus.current){
      trigger.current?.focus();
      restoreFocus.current=false;
    }
  },[editing,inputRef]);

  function close(){
    restoreFocus.current=true;
    onClose();
  }

  async function save(event){
    event.preventDefault();
    const value=draft.value.trim();
    if(busy||!value||value===draft.original)return;
    const result=await onSave({id:transaction.id,description:value,expectedDescription:draft.original});
    if(result.ok)restoreFocus.current=true;
    else setError(result.reason||"Confira a conexão e tente salvar novamente.");
  }

  return <td className="reconciliation-cell reconciliation-cell--description">
    <p className="reconciliation-description__label">Descrição</p>
    {editing?<form className="flex min-w-0 flex-col gap-2" onSubmit={save}
      onKeyDown={event=>{if(event.key==="Escape"&&!busy){event.preventDefault();close();}}}>
      <Input ref={inputRef} aria-label="Descrição na conciliação" value={draft.value} error={error} disabled={busy}
        maxLength={Math.max(RECONCILIATION_DESCRIPTION_LIMIT,draft.original.length)}
        onChange={event=>{onChange(event.target.value);setError("");}}/>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={busy||!draft.value.trim()||draft.value.trim()===draft.original||draft.value.trim().length>RECONCILIATION_DESCRIPTION_LIMIT}>
          {busy?"Salvando…":"Salvar"}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={close}>Cancelar</Button>
      </div>
    </form>:<>
      <p className="break-words">{description||"Sem descrição"}</p>
      {canEdit&&<Button ref={trigger} variant="ghost" size="sm" disabled={busy}
        aria-label={`Editar descrição${description?` de ${description}`:""}`}
        onClick={()=>{setError("");onEdit({id:transaction.id,original:description,value:description});}}>Editar descrição</Button>}
    </>}
  </td>;
}
