import {podeAcessarAba} from '../administracao/abas-acesso.js';
import {D4_ACTION,isD4Restricted} from '../administracao/d4-action-restrictions.js';
import {active} from '../financeiro/facts.js';

export const MOVEMENT_DOCUMENT_COMMAND='DOCUMENTO_MOVIMENTO_REGISTRADO';
export const MOVEMENT_DOCUMENT_MAX_BYTES=3*1024*1024;
export const MOVEMENT_DOCUMENT_MIME={
  'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png',
};
export const MOVEMENT_DOCUMENT_KINDS={
  receipt:'Comprovante',invoiceFile:'Arquivo de nota fiscal',
  invoiceLink:'Nota fiscal vinculada',review:'Rubrica de conferência',
};
export const canReadMovementDocuments=(user,granted=false)=>user?.active!==false&&!user?.obraId&&
  (granted||['admin','financeiro'].includes(user?.role))&&podeAcessarAba(user,'conc');
export const isMovementInvoiceDocument=kind=>kind==='invoiceFile'||kind==='invoiceLink';
export const canReadMovementDocument=(user,kind,granted=false)=>canReadMovementDocuments(user,granted)&&
  (!isMovementInvoiceDocument(kind)||!isD4Restricted(user,D4_ACTION.READ_INVOICE));
export const movementDocuments=(data,id)=>(data.reconciliationDocuments||[]).filter(item=>item.transactionId===id);
export const movementDocumentTransaction=(data,id)=>(data.transacoes||[]).find(item=>item.id===id);
export const canDocumentMovement=transaction=>Boolean(transaction&&active(transaction)&&!transaction.importReversal);
export function eligibleMovementInvoices(data,transaction){
  const works=new Set([transaction.obraId,...(transaction.rateios||[]).map(item=>item.obraId)].filter(Boolean).map(String));
  return (data.notasFiscais||[]).filter(note=>note.id&&active(note)&&
    (!works.size||[note.obraId,...(note.rateios||[]).map(item=>item.obraId)].some(id=>works.has(String(id)))));
}

export const movementDocumentFilePath=(transactionId,digest,extension)=>
  `reconciliation/movement-${encodeURIComponent(transactionId)}/${digest}.${extension}`;
export const movementFileMatchesTransaction=(file,transactionId)=>{
  const extension=MOVEMENT_DOCUMENT_MIME[file?.mime];
  return Boolean(extension&&/^[a-f0-9]{64}$/.test(file?.digest||'')&&
    file.path===movementDocumentFilePath(transactionId,file.digest,extension)&&
    Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MOVEMENT_DOCUMENT_MAX_BYTES&&
    typeof file.name==='string'&&file.name.trim()&&file.name.length<=160);
};

export function applyMovementDocument(data,command,now){
  const {transactionId,kind,noteId,file,comment}=command.payload||{};
  const transaction=movementDocumentTransaction(data,transactionId);
  if(!canDocumentMovement(transaction))return {ok:false,reason:'Movimento indisponível para anexar ou rubricar.'};
  if(!command.actorId||!Object.hasOwn(MOVEMENT_DOCUMENT_KINDS,kind))return {ok:false,reason:'Informe o tipo de documento.'};

  const documents=movementDocuments(data,transactionId);
  let details={};
  if(kind==='invoiceLink'){
    const invoice=eligibleMovementInvoices(data,transaction).find(item=>item.id===noteId);
    if(!invoice)return {ok:false,reason:'A nota fiscal não está disponível para este movimento.'};
    if(documents.some(item=>item.kind===kind&&item.noteId===noteId))return {ok:false,reason:'Essa nota já está vinculada.'};
    details={noteId};
  }else if(kind==='review'){
    if(command.expectedVersion!==Number(transaction.version||0))return {ok:false,reason:'O movimento mudou. Reabra os documentos e confira novamente antes de rubricar.'};
    details={comment:String(comment||'').trim().slice(0,500)};
    if(documents.some(item=>item.kind===kind&&item.actorId===command.actorId&&
      item.comment===details.comment&&item.positionVersion===Number(transaction.version||0)))return {ok:false,reason:'Sua rubrica já está registrada para esta versão do movimento.'};
  }else{
    if(!movementFileMatchesTransaction(file,transactionId))return {ok:false,reason:'Arquivo indisponível. Selecione e envie novamente.'};
    if(documents.some(item=>item.kind===kind&&item.file?.digest===file.digest))return {ok:false,reason:'Esse arquivo já está anexado nesta categoria.'};
    const {path,digest,name,mime,size}=file;
    details={file:{path,digest,name,mime,size}};
  }
  const id=`movement-document:${command.idempotencyKey}`;
  return {ok:true,entityId:id,data:{...data,reconciliationDocuments:[...(data.reconciliationDocuments||[]),{
    id,transactionId,kind,...details,positionVersion:Number(transaction.version||0),actorId:command.actorId,
    actorName:command.actorName||'Operador autenticado',at:now,
  }]}};
}
