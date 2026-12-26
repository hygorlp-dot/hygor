import {useState} from "react";
import {Input} from "../../../design-system/primitives/Input.jsx";
import {TaskDisclosure} from "../../../design-system/patterns/TaskDisclosure.jsx";
import {checkOrderPix, invoiceAccessKey, invoiceAccessKeys, invoiceIdentityActive, pixEndToEndId} from "../../financeiro/fiscal-payment-identities.js";

const pixMessages={
  recorded:"Pix já registrado nesta compra. Consulte o pagamento existente.",
  matches_bank:"O pagamento da compra corresponde a um débito no extrato. Confira o vínculo na conciliação.",
  bank_only:"ID Pix localizado no extrato. Confira a saída na Conciliação antes de registrar um pagamento.",
  missing:"ID Pix ausente nos registros disponíveis.",
  review:"O ID Pix tem vínculos ou valores que precisam de conferência. Consulte a Conciliação.",
};

export default function PurchaseIdentityCheck({data,dossier,canReadPix,canReadBank}){
  const [invoiceInput,setInvoiceInput]=useState("");
  const [pixInput,setPixInput]=useState("");
  const invoiceKey=invoiceAccessKey(invoiceInput);
  const pixId=canReadPix?pixEndToEndId(pixInput):"";
  const notes=invoiceKey?(data.notasFiscais||[]).filter(note=>invoiceIdentityActive(note)
    &&invoiceAccessKeys(note).includes(invoiceKey)):[];
  const invoiceResult=notes.length===1&&dossier.invoices.some(note=>note.id===notes[0].id)
    ?"NF-e já vinculada a esta compra."
    :notes.length?"Chave já registrada. Revise o vínculo fiscal antes de cadastrar outra nota."
      :"Chave ausente nas notas ativas disponíveis.";
  const pixData=canReadBank?data:{...data,transacoes:[]};
  // type="search": são consultas, nada se perde ao fechar a ficha (o diálogo não pergunta).
  return <TaskDisclosure summary={canReadPix?"Conferir chave da NF-e e ID do Pix":"Conferir chave da NF-e"}>
    <div className="purchase-conference__selectors">
      <div>
        <Input type="search" label="Chave de acesso da NF-e" value={invoiceInput} onChange={event=>setInvoiceInput(event.target.value)}
          inputMode="numeric" autoComplete="off" maxLength={70} description="44 dígitos do documento fiscal."/>
        {invoiceInput.trim()&&<p role="status">{invoiceKey?invoiceResult:"Confira os 44 dígitos da chave."}</p>}
      </div>
      {canReadPix&&<div>
        <Input type="search" label="ID do Pix" value={pixInput} onChange={event=>setPixInput(event.target.value)} autoComplete="off"
          spellCheck={false} maxLength={40} description="Identificador de ponta a ponta de 32 caracteres do comprovante."/>
        {pixInput.trim()&&<p role="status">{pixId?pixMessages[checkOrderPix(pixData,dossier.orders,pixId)]:"Confira o identificador do Pix."}</p>}
      </div>}
    </div>
  </TaskDisclosure>;
}
