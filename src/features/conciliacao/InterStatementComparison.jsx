import {useState} from "react";
import {Select} from "../../design-system/primitives/Select.jsx";
import {Button} from "../../design-system/primitives/Button.jsx";
import {Input} from "../../design-system/primitives/Input.jsx";
import {contar} from "../../design-system/copy.js";
import {financialDateLabel} from "../../domains/financeiro/dates.js";
import {fmt} from "../../legacy/format.js";
import "./inter-statement.css";

const referenceLabel=value=>value?`Final ${value}`:"Não informada";
const statuses={pendente:"Pendente",parcial:"Parcial",conciliado:"Conciliado",ignorado:"Ignorado"};

export default function InterStatementComparison({row, linkedId, confirmed, busy, onConfirm, onDraftChange, secondaryAction}) {
  const {candidates=[],totalCandidates=0,name,reference,movementKey}=row.comparison||{};
  const [candidateId,setCandidateId]=useState(linkedId||candidates[0]?.id||"");
  const [proofReference,setProofReference]=useState("");
  const [error,setError]=useState("");
  const [checkedReference,setCheckedReference]=useState(false);
  const imported=candidates.find(candidate=>candidate.id===(confirmed?linkedId:candidateId))||candidates[0];
  if(!imported)return null;
  const same=imported.sharedReference;
  const matchingValues=row.date===imported.date&&row.amountCents===imported.amountCents;
  const canConfirm=matchingValues&&movementKey&&onConfirm&&["pendente","parcial","conciliado"].includes(imported.status);
  const validReference=/^[a-zA-Z0-9_-]{8,128}$/.test(proofReference.trim());
  const changeProof=value=>{setProofReference(value);onDraftChange?.(Boolean(value.trim()));setError("");};
  async function confirm(event){
    event.preventDefault();
    if(busy||!canConfirm||!validReference)return;
    try{
      const result=await onConfirm({date:row.date,amountCents:row.amountCents,transactionId:imported.id,reference:proofReference.trim(),movementKey});
      if(result.ok)changeProof("");
      else setError(result.error||"O ERP não confirmou a correspondência. Confira o comprovante.");
    }catch{setError("Não foi possível confirmar agora. Tente novamente.");}
  }
  const fields=[
    {label:"Data",bank:financialDateLabel(row.date),erp:financialDateLabel(imported.date)},
    {label:"Valor",bank:fmt(row.amountCents/100),erp:fmt(imported.amountCents/100),align:"end",
      bankNegative:row.amountCents<0,erpNegative:imported.amountCents<0},
    {label:"Contraparte",bank:name||"Não informada",erp:imported.name||"Não informada"},
    {label:"Descrição",bank:row.description||"Não informada",erp:imported.description||"Não informada"},
    {label:"Referência",bank:referenceLabel(same||reference),erp:referenceLabel(same||imported.reference)},
  ];
  let comparisonNote="Compare a data, o valor e a contraparte com o comprovante.";
  if(row.date!==imported.date||row.amountCents!==imported.amountCents)comparisonNote="A data ou o valor diverge do registro importado. Confira o comprovante.";
  else if(same)comparisonNote="Os dois registros têm referência bancária em comum.";
  return <section className="flex min-w-0 flex-col gap-3" aria-label="Comparação de extratos">
    {candidates.length>1&&<Select label="Registro importado" value={imported.id} disabled={busy||confirmed}
      onChange={event=>{setCandidateId(event.target.value);setCheckedReference(false);changeProof("");}}
      options={candidates.map(candidate=>({value:candidate.id,label:[
        financialDateLabel(candidate.date),fmt(candidate.amountCents/100),
        candidate.name||candidate.description||"Movimento",candidate.reference&&referenceLabel(candidate.reference),
      ].filter(Boolean).join(" · ")}))}/>}
    {totalCandidates>candidates.length&&<p>{contar(totalCandidates,"registro para conferir","registros para conferir")}. Consulte a lista completa em Extratos.</p>}
    <div className="arcd-data-table inter-mrc-comparison">
      <table className="arcd-data-table__table" data-table-density="compact" aria-label="Dados do Inter e do registro importado">
        <thead><tr><th scope="col">Campo</th><th scope="col">Banco Inter</th><th scope="col">Extrato importado</th></tr></thead>
        <tbody>{fields.map(({label,bank,erp,align,bankNegative,erpNegative})=><tr key={label}>
          <th scope="row">{label}</th><td data-align={align} data-negative={bankNegative||undefined}>{bank}</td>
          <td data-align={align} data-negative={erpNegative||undefined}>{erp}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>Na consulta, o registro estava {(statuses[imported.status]||"Registrado").toLowerCase()} no ERP{imported.source?` · ${imported.source}`:""}</p>
    <p role="status">{comparisonNote}</p>
    {confirmed?<p role="status">Correspondência registrada no ERP.</p>:canConfirm&&
      <form className="flex min-w-0 flex-col gap-3" onSubmit={confirm}>
        <Input label="Referência do comprovante do Inter" value={proofReference} onChange={event=>changeProof(event.target.value)}
          description="Copie o identificador completo do Pix ou da transação no comprovante do Inter."
          error={checkedReference&&proofReference.trim()&&!validReference?"Confira a referência. Use o código completo, sem espaços.":undefined}
          onBlur={()=>setCheckedReference(true)} maxLength={128} autoComplete="off" spellCheck={false} disabled={busy}/>
        {error&&<p role="alert">{error}</p>}
        <div><Button type="submit" variant={secondaryAction?"outline":undefined} disabled={busy||!validReference}>{busy?"Confirmando…":"Confirmar correspondência"}</Button></div>
      </form>}
  </section>;
}
