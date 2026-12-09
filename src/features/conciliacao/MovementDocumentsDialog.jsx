import {useRef,useState} from 'react';
import {Button} from '../../design-system/primitives/Button.jsx';
import {Dialog} from '../../design-system/primitives/Dialog.jsx';
import {Input} from '../../design-system/primitives/Input.jsx';
import {Select} from '../../design-system/primitives/Select.jsx';
import {Textarea} from '../../design-system/primitives/Textarea.jsx';
import {FilePicker} from '../../design-system/patterns/FilePicker.jsx';
import {reconciliationDocumentFile} from '../../api.js';
import {arquivoComoDataUrl} from '../../legacy/files.js';
import {fmt,fmtDate} from '../../legacy/format.js';
import {useHelpTopic} from '../help/HelpContext.jsx';
import DocumentEvidence from '../financeiro/DocumentEvidence.jsx';
import {
  canDocumentMovement,canReadMovementDocument,eligibleMovementInvoices,movementDocuments,
  MOVEMENT_DOCUMENT_COMMAND,MOVEMENT_DOCUMENT_KINDS,MOVEMENT_DOCUMENT_MAX_BYTES,MOVEMENT_DOCUMENT_MIME,
} from '../../domains/conciliacao/movement-documents.js';

const hasFile=kind=>kind==='receipt'||kind==='invoiceFile';
const invoiceLabel=invoice=>[invoice.numero,invoice.fornecedorNome].filter(Boolean).join(' · ')||'Nota fiscal sem número';

export default function MovementDocumentsDialog({data,transaction,user,dispatchCommand,onClose}){
  const [kind,setKind]=useState('receipt');
  const [file,setFile]=useState(null);
  const [query,setQuery]=useState('');
  const [noteId,setNoteId]=useState('');
  const [comment,setComment]=useState('');
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [preview,setPreview]=useState(null);
  const attempt=useRef(null);
  const inFlight=useRef(false);
  useHelpTopic('conc','conc_documentos_movimento',10);
  if(!transaction)return <Dialog open title="Documentos do movimento" onOpenChange={onClose}><p>Movimento indisponível.</p></Dialog>;

  const readInvoice=canReadMovementDocument(user,'invoiceLink');
  const invoices=kind==='invoiceLink'&&readInvoice?eligibleMovementInvoices(data,transaction):[];
  const needle=query.trim().toLocaleLowerCase('pt-BR');
  const options=invoices.filter(item=>invoiceLabel(item).toLocaleLowerCase('pt-BR').includes(needle));
  const docs=movementDocuments(data,transaction.id).filter(item=>canReadMovementDocument(user,item.kind));
  const canSave=dispatchCommand&&canDocumentMovement(transaction);
  const valid=hasFile(kind)?Boolean(file):kind==='invoiceLink'?options.some(item=>item.id===noteId):true;
  const kinds=Object.entries(MOVEMENT_DOCUMENT_KINDS).filter(([value])=>canReadMovementDocument(user,value));

  function resetFeedback(){
    attempt.current=null;
    setError('');
    setNotice('');
  }

  async function save(event){
    event.preventDefault();
    if(inFlight.current||!canSave||!valid)return;
    inFlight.current=true;
    setPending(true);setError('');setNotice('');
    try{
      const current=attempt.current??(attempt.current={key:crypto.randomUUID(),version:Number(transaction.version||0)});
      if(hasFile(kind)&&!current.upload){
        const response=await reconciliationDocumentFile({operation:'upload',transactionId:transaction.id,kind,fileName:file.name,dataUrl:await arquivoComoDataUrl(file)});
        if(!response?.ok)throw new Error(response?.error||'Não foi possível enviar o arquivo.');
        current.upload={file:response.file,proof:response.proof};
      }
      const payload={transactionId:transaction.id,kind,...(current.upload||{}),
        ...(kind==='invoiceLink'?{noteId}:kind==='review'?{comment}:{})};
      const response=await dispatchCommand({type:MOVEMENT_DOCUMENT_COMMAND,
        idempotencyKey:current.key,expectedVersion:current.version,payload});
      if(!response?.ok)throw new Error(response?.reason||'Não foi possível registrar.');
      attempt.current=null;
      setFile(null);setNoteId('');setComment('');
      setNotice(kind==='review'?'Rubrica registrada.':'Documento registrado.');
    }catch(cause){setError(cause.message||'Não foi possível registrar.');}
    finally{inFlight.current=false;setPending(false);}
  }

  async function open(document){
    setError('');setPreview(null);
    if(document.kind==='invoiceLink'){setPreview({id:document.id,noteId:document.noteId});return;}
    try{
      const response=await reconciliationDocumentFile({operation:'open',transactionId:transaction.id,documentId:document.id});
      if(!response?.ok)throw new Error(response?.error||'Arquivo indisponível.');
      setPreview({id:document.id,url:response.url});
    }catch(cause){setError(cause.message||'Arquivo indisponível.');}
  }

  const linkedInvoice=preview?.noteId&&(data.notasFiscais||[]).find(item=>item.id===preview.noteId);
  return <Dialog open title="Documentos do movimento" onOpenChange={value=>{if(!value&&!pending)onClose();}}>
    <div className="grid gap-[var(--arcd-space-3)]">
      <div>
        <p className="break-words"><strong>{transaction.descricao||'Movimento bancário'}</strong> · {fmtDate(transaction.data)} · {fmt(transaction.valor)}</p>
        <p>Guarde os documentos e registre quem conferiu o movimento.</p>
      </div>
      {canSave&&<form onSubmit={save} className="grid gap-[var(--arcd-space-3)]">
        <Select label="O que registrar" value={kind} disabled={pending} onChange={event=>{
          setKind(event.target.value);setFile(null);setNoteId('');setQuery('');resetFeedback();
        }} options={kinds.map(([value,label])=>({value,label}))}/>
        {hasFile(kind)&&<FilePicker key={kind} buttonLabel={file?'Trocar arquivo':'Selecionar arquivo'}
          accept={Object.keys(MOVEMENT_DOCUMENT_MIME).join(',')} disabled={pending} onChange={event=>{
            const selected=event.target.files?.[0];event.target.value='';
            if(!selected)return;
            resetFeedback();
            if(!Object.hasOwn(MOVEMENT_DOCUMENT_MIME,selected.type)||selected.size>MOVEMENT_DOCUMENT_MAX_BYTES){
              setFile(null);setError('Selecione um PDF ou uma imagem JPEG/PNG de até 3 MB.');return;
            }
            setFile(selected);
          }}><p className="break-all">{file?.name||'PDF, JPEG ou PNG de até 3 MB.'}</p></FilePicker>}
        {kind==='invoiceLink'&&<>
          <Input label="Buscar nota por número ou fornecedor" type="search" value={query} disabled={pending}
            onChange={event=>{setQuery(event.target.value);setNoteId('');resetFeedback();}}/>
          <Select label="Nota fiscal existente" value={noteId} disabled={pending} onChange={event=>{setNoteId(event.target.value);resetFeedback();}}
            options={[{value:'',label:options.length?'Selecione a nota':'Nenhuma nota encontrada'},...options.map(item=>({value:item.id,label:invoiceLabel(item)}))]}/>
        </>}
        {kind==='review'&&<Textarea label="Observação da conferência (opcional)" value={comment} maxLength={500} disabled={pending}
          onChange={event=>{setComment(event.target.value);resetFeedback();}} description="A rubrica registra seu usuário e a data da conferência."/>}
        <div className="mrc-dialog-actions">
          <Button type="submit" disabled={pending||!valid}>{pending?'Registrando…':kind==='review'?'Rubricar conferência':kind==='invoiceLink'?'Vincular nota fiscal':'Anexar arquivo'}</Button>
        </div>
      </form>}
      {error&&<p role="alert">{error}</p>}
      {notice&&<p role="status">{notice}</p>}
      <section aria-labelledby="movement-document-history" className="grid gap-[var(--arcd-space-2)]">
        <h3 id="movement-document-history"><strong>Histórico de documentos e rubricas</strong></h3>
        {!docs.length&&<p>Nenhum documento ou rubrica neste movimento.</p>}
        <ul className="grid gap-[var(--arcd-space-2)]">{[...docs].reverse().map(item=><li key={item.id} className="break-words">
          <strong>{MOVEMENT_DOCUMENT_KINDS[item.kind]}</strong>
          <p>{item.actorName} · <time dateTime={item.at}>{new Date(item.at).toLocaleString('pt-BR',{timeZone:'America/Bahia'})}</time></p>
          {item.kind==='review'&&item.positionVersion!==Number(transaction.version||0)&&<p>O movimento foi alterado após esta conferência.</p>}
          {item.comment&&<p>{item.comment}</p>}
          {item.file&&<p>{item.file.name}</p>}
          {(item.file||item.noteId)&&<Button variant="outline" size="sm" onClick={()=>open(item)}>{item.noteId?'Consultar nota vinculada':'Preparar arquivo para abrir'}</Button>}
          {preview?.id===item.id&&preview.url&&<p><a href={preview.url} target="_blank" rel="noopener noreferrer">Abrir arquivo protegido (nova aba)</a></p>}
          {preview?.id===item.id&&preview.noteId&&(linkedInvoice
            ?<DocumentEvidence documents={linkedInvoice.documentos||[]} origin={invoiceLabel(linkedInvoice)} title="Anexos da nota vinculada"/>
            :<p>Nota fiscal indisponível para consulta.</p>)}
        </li>)}</ul>
      </section>
    </div>
  </Dialog>;
}
