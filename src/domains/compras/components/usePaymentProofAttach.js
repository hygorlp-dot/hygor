import {useRef,useState} from 'react';
import {canRecordPayable} from '../../financeiro/payable-access.js';
import {paymentProofTouchesInvoice} from '../../financeiro/payable-payment-commands.js';
import {D4_ACTION,isD4Restricted} from '../../administracao/d4-action-restrictions.js';
import {OPERATIONAL_COMMAND} from '../../sync/operational-commands.js';
import {dispatchConfirmedAttempt} from '../../../features/workflow/command-attempt.js';
import {PROOF_TOO_LARGE,proofFits,uploadPaymentProof} from '../../../features/financeiro/payment-proof-upload.js';
import {uid} from '../../../legacy/format.js';

const collection={nota:'notasFiscais',pedido:'pedidos'};
// A tentativa vive só nesta ficha: fechar ou recarregar perde o reenvio.
const UNCONFIRMED='Sem confirmação do servidor. Não feche esta ficha: use Reenviar comprovante.';

// Anexa um comprovante a uma baixa já registrada. O arquivo sobe uma vez; se a
// resposta do servidor se perder, "Reenviar comprovante" repete o mesmo comando.
export function usePaymentProofAttach({data,user,dispatch}){
 const [proof,setProof]=useState({}),attempt=useRef({});
 if(!dispatch||!user)return {};
 // Mesma regra do servidor: a baixa que alcança a nota exige a permissão da nota.
 const canAttachProof=row=>{
  const invoice=paymentProofTouchesInvoice(data,{targetType:row.target.type,targetId:row.target.id,paymentId:row.target.paymentId});
  return canRecordPayable(user,row.target.type,row.order.obraId)&&
   (!invoice||canRecordPayable(user,'nota',row.order.obraId)&&!isD4Restricted(user,D4_ACTION.REGISTER_PAYMENT));
 };
 const onAttachProof=async(row,file)=>{
  if(attempt.current.busy||proof.busy)return;
  const say=(message,rest={})=>setProof({rowId:row.id,message,...rest});
  if(!canAttachProof(row))return;
  if(file&&!proofFits(file))return say(PROOF_TOO_LARGE,{error:true});
  say('Enviando comprovante…',{busy:true});
  try{
   if(!attempt.current.command){
    const work=(data.obras||[]).find(item=>item.id===row.order.obraId);
    attempt.current={name:file.name,sent:await uploadPaymentProof({file,work,folder:row.order.numero||row.order.id,date:row.date})};
   }
   const {sent}=attempt.current,{type,id,paymentId}=row.target;
   const result=await dispatchConfirmedAttempt(attempt.current,dispatch,current=>({
    type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED,idempotencyKey:`payment-proof-${uid()}`,
    expectedVersion:Number((current[collection[type]]||[]).find(item=>String(item.id)===String(id))?.version||0),
    actorId:user.id,actorName:user.nome,
    payload:{targetType:type,targetId:id,paymentId,document:sent.document,workspace:sent.workspace}}));
   if(result?.ok)return say(`${attempt.current.name} anexado à baixa.`);
   const pending=Boolean(attempt.current.command);
   say(pending?UNCONFIRMED:result?.reason||'Não foi possível anexar o comprovante.',{error:true,retry:pending?row.id:undefined});
  }catch(error){say(error.message||'Não foi possível salvar o comprovante.',{error:true});}
 };
 return {onAttachProof,canAttachProof,proof};
}
