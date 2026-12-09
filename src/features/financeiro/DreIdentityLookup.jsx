import {useState} from "react";
import {Input} from "../../design-system/primitives/Input.jsx";
import {Button} from "../../design-system/primitives/Button.jsx";
import {invoiceAccessKey,invoiceAccessKeys,invoiceIdentityActive,pixEndToEndId,pixRecords} from "../../domains/financeiro/fiscal-payment-identities.js";

const belongs=(id,work)=>Boolean(id)&&String(id)===String(work);

export function fiscalRecordForWork(data,work,rawKey){
  const key=invoiceAccessKey(rawKey);
  if(!key)return null;
  const notes=(data.notasFiscais||[]).filter(note=>invoiceIdentityActive(note)&&invoiceAccessKeys(note).includes(key));
  if(notes.length!==1)return {message:notes.length?"Há mais de uma nota com esta chave. Confira os registros fiscais.":"Chave ausente das notas disponíveis."};
  const note=notes[0];
  if(!belongs(note.obraId,work)&&!(note.rateios||[]).some(split=>belongs(split.obraId,work)))
    return {message:"A nota localizada pertence a outro recorte."};
  return {note,message:`NF-e ${note.numero||note.id} localizada nesta obra.`};
}

export function pixForDreWork(data,work,rawPix){
  const id=pixEndToEndId(rawPix);
  if(!id)return null;
  const {payments,transactions}=pixRecords(data,id);
  const paymentIds=new Set(payments.map(({payment})=>String(payment.id||payment.transacaoId||"")));
  if(transactions.length>1||paymentIds.size>1||paymentIds.has("")||payments.some(({owner})=>!belongs(owner.obraId,work)))
    return {message:"O ID tem vínculos a conferir. Revise a origem na Conciliação."};
  const transaction=transactions[0];
  if(transaction?.obraId&&!belongs(transaction.obraId,work))return {message:"O movimento localizado está associado a outra obra."};
  if(payments.some(({payment})=>payment.origem==="cliente_direto"))
    return {message:transaction?"Há um pagamento direto do cliente e um movimento com o mesmo ID. Confira a origem antes de vincular."
      :"Pagamento direto do cliente já registrado nesta obra. Sem saída bancária da empresa para vincular."};
  if(transaction)return {transaction,message:"ID do Pix localizado no extrato."};
  return {message:payments.length?"Pix já registrado nesta obra. Sem movimento bancário identificado."
    :"ID do Pix ausente dos registros disponíveis."};
}

export default function DreIdentityLookup({data,obraId,entries,banks,loading,busy,onNote,onBank}){
  const [key,setKey]=useState("");
  const [pix,setPix]=useState("");
  const fiscal=fiscalRecordForWork(data,obraId,key);
  const cash=pixForDreWork(data,obraId,pix);
  const noteId=String(fiscal?.note?.id||"");
  const bank=banks.find(row=>row.id===String(cash?.transaction?.id));
  const hasEntry=Boolean(noteId)&&entries.some(row=>String(row.sourceId)===noteId&&["nota_fiscal","pagamento_nota"].includes(row.sourceType));
  return <section aria-label="Conferência por NF-e e Pix">
    <h3>Conferência por NF-e e Pix</h3>
    <div className="dre-reconciliation__filters dre-reconciliation__identifiers">
      <div>
        <Input label="Chave da NF-e" value={key} onChange={event=>setKey(event.target.value)} inputMode="numeric"
          autoComplete="off" maxLength={70} description="44 dígitos do documento fiscal."/>
        {key.trim()&&<p role="status">{fiscal?.message||"Confira os 44 dígitos da chave."}</p>}
        {fiscal?.note&&hasEntry&&<Button type="button" variant="secondary" disabled={busy||loading} onClick={()=>onNote(fiscal.note)}>Filtrar registros da nota</Button>}
        {fiscal?.note&&!hasEntry&&!loading&&<p>Sem registro de caixa disponível para vínculo com essa nota.</p>}
      </div>
      <div>
        <Input label="ID do Pix" value={pix} onChange={event=>setPix(event.target.value)} autoComplete="off" spellCheck={false}
          maxLength={40} description="Identificador de ponta a ponta do comprovante."/>
        {pix.trim()&&<p role="status">{cash?.message||"Confira o identificador de 32 caracteres do Pix."}</p>}
        {cash?.transaction&&bank&&<Button type="button" variant="secondary" disabled={busy||loading} onClick={()=>onBank(bank)}>Selecionar esse movimento</Button>}
        {cash?.transaction&&!bank&&!loading&&<p>Movimento sem saldo disponível para vínculo nesta obra.</p>}
      </div>
    </div>
  </section>;
}
