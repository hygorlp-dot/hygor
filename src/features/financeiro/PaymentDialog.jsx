import {UI_TEXT} from '../../design-system/copy.js';
import {PAYABLE_PAYMENT_COMMAND as CMD,checkPaymentPix,paymentBankDebitAvailable} from '../../domains/financeiro/payable-payment-commands.js';
import {availableOrderPayments} from '../../domains/financeiro/order-payment-links.js';
import {active} from '../../domains/financeiro/facts.js';
import AdvanceAllocation from './AdvanceAllocation.jsx';
import {FUTURE_PAYMENT_DATE_ERROR,isFinancialDate,isFuturePaymentDate,paymentBusinessDate} from '../../domains/financeiro/dates.js';
import {canRecordPayable} from '../../domains/financeiro/payable-access.js';
import {PAYABLE_ORIGINS,isPayableOrigin,payableOriginSuggestion} from '../../domains/financeiro/payable-origin.js';
import {D4_ACTION,isD4Restricted} from '../../domains/administracao/d4-action-restrictions.js';
import {useEffect,useRef,useState} from 'react';
import {Modal,Inp,Sel} from '../../legacy/ui.jsx';
import {Button} from '../../components/ui/button.jsx';
import {Input} from '../../design-system/primitives/Input.jsx';
import {FilePicker} from '../../design-system/patterns/FilePicker.jsx';
import {ScopeNote} from '../../design-system/patterns/ScopeNote.jsx';
import {HelpButton} from '../help/HelpButton.jsx';
import {useHelpTopic} from '../help/HelpContext.jsx';
import {useUnsavedChanges} from '../workflow/useUnsavedChanges.js';
import UnsavedChangesPrompt from '../workflow/UnsavedChangesPrompt.jsx';
import {attemptStore} from '../workflow/attempt-store.js';
import {dispatchConfirmedAttempt,UNCONFIRMED_COMMAND} from '../workflow/command-attempt.js';
import {totalPedido,saldoPagamentoPedido,situacaoCaixaObra} from '../../domains/compras/calculations.js';
import {saldoPagamentoNota,valorPagamentoNota} from '../../domains/financeiro/payables.js';
import {validatePurchasePayment} from '../../domains/financeiro/purchase-payment-validation.js';
import {UNALLOCATED_ORDER_PAYMENT} from '../../domains/financeiro/workspace.js';
import {arquivoComoDataUrl} from '../../legacy/files.js';
import {enviarArquivoOneDrive} from '../../api.js';
import {uid,fmt} from '../../legacy/format.js';
import './payment-dialog.css';
const initial=(target,origin)=>({valor:String((target.type==='nota'?saldoPagamentoNota(target.record):saldoPagamentoPedido(target.record)).toFixed(2)),data:paymentBusinessDate(),origem:origin,transacaoId:'',referencia:'',observacao:'',motivoAdiantamento:'',comprovanteFile:null,comprovanteLegenda:''});
export default function PaymentDialog({data,user,type,id,pageId='fin',dispatch,onClose,onSaved}){
 const record=(data[type==='nota'?'notasFiscais':'pedidos']||[]).find(r=>String(r.id)===String(id)),target={type,record};
 const suggestion=payableOriginSuggestion(data,type,record);
 const [form,setForm]=useState(()=>record?initial(target,suggestion.value):{}),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[draftStatus,setDraftStatus]=useState(''),[otherPending,setOtherPending]=useState(false);
 const [allocationPending,setAllocationPending]=useState(false);
 const [serverDateError,setServerDateError]=useState(false);
 const dateInput=useRef(null);
 const attempt=useRef({owner:user.id}),dirty=useRef(false),lock=useRef(false),done=useRef(false);
 useHelpTopic(pageId,pageId==='cmp'?'cmp_pagamento':'fin_pagamentos',20);
 useEffect(()=>{let active=true;(async()=>{try{const saved=await attemptStore.draft(user.id,type,id);const pending=(await attemptStore.pending(user.id)).find(p=>p.command.payload.targetType===type&&p.command.payload.targetId===id);if(!active)return;if(pending&&pending.command.type!==CMD.PAYABLE_PAYMENT_RECORDED){setOtherPending(true);setMessage('Confirmação pendente. Feche a ficha e use Retomar trabalho salvo.');}else if(pending){attempt.current={owner:user.id,command:pending.command,context:pending.context};const p=pending.command.payload.payment;setForm({...initial(target,p.origem),...p,valor:String(p.valor),motivoAdiantamento:pending.command.payload.motivoAdiantamento||'',comprovanteFile:null});setMessage(UNCONFIRMED_COMMAND);}else if(saved){setForm(saved);dirty.current=true;setDraftStatus('Rascunho recuperado. Confira os dados.');}setReady(true);}catch{if(active)setMessage('Armazenamento local indisponível. Libere-o e reabra a ficha. Envio bloqueado.');}})();return()=>{active=false;};},[user.id,type,id]);
 useEffect(()=>{if(!ready||!dirty.current||done.current)return;let active=true;attemptStore.draft(user.id,type,id,form,{pageId,obraId:record?.obraId,obra:(data.obras||[]).find(w=>w.id===record?.obraId)?.name,label:`Pagamento · ${record?.numero||id}`}).then(()=>{if(active)setDraftStatus('Rascunho salvo neste navegador.');}).catch(()=>{if(active)setDraftStatus('Rascunho não salvo. Confira o armazenamento local.');});return()=>{active=false;};},[form,ready,user.id,type,id]);
 const close=useUnsavedChanges(form,onClose,{identity:`${type}:${id}`,busy});
 const patch=(key,value)=>{dirty.current=true;setForm(f=>({...f,[key]:value}));};
 if(!record)return <Modal title={UI_TEXT.feedback.recordUnavailable} onClose={onClose}><p>Confira a obra e o acesso antes de registrar um pagamento.</p></Modal>;
 const work=(data.obras||[]).find(w=>w.id===record.obraId),balance=type==='nota'?saldoPagamentoNota(record):saldoPagamentoPedido(record),total=type==='nota'?valorPagamentoNota(record):totalPedido(record),value=Number(String(form.valor||'').replace(',','.'));
 const canPay=canRecordPayable(user,type,record.obraId,pageId)&&(type!=='nota'||!isD4Restricted(user,D4_ACTION.REGISTER_PAYMENT));
 const validation=validatePurchasePayment(data,{type,target:record,value,motivo:form.motivoAdiantamento,actorRole:user.role});
 const pix=checkPaymentPix(data,{e2eId:form.e2eId,transacaoId:form.origem==='empresa'?form.transacaoId:''});
 const usedTransactions=new Set([...(data.pedidos||[]),...(data.notasFiscais||[])].flatMap(r=>r.pagamentos||[]).filter(active).map(p=>p.transacaoId));
 const cash=situacaoCaixaObra(data,record.obraId);
 const hasEvidence=Boolean(form.comprovanteFile||form.comprovantes?.length||(form.origem==='empresa'&&form.transacaoId));
 const paymentBlocked=otherPending||allocationPending;
 const origin=isPayableOrigin(form.origem)?PAYABLE_ORIGINS[form.origem]:null;
 const latestPaymentDate=paymentBusinessDate();
 const dateError=!attempt.current.command&&(serverDateError||isFinancialDate(form.data)&&form.data>latestPaymentDate)?FUTURE_PAYMENT_DATE_ERROR:'';
 const save=async()=>{
  if(lock.current||busy||!canPay||!ready||paymentBlocked)return;
  if(!attempt.current.command&&(serverDateError||isFuturePaymentDate(form.data))){
   setServerDateError(true);
   dateInput.current?.focus();
   return;
  }
  lock.current=true;setBusy(true);setMessage('');
  try{
   if(!attempt.current.command&&(pix.error||validation.error||!isFinancialDate(form.data)))throw Error(pix.error||validation.error||'Informe a data do pagamento.');
   if(!attempt.current.command&&!origin)throw Error('Selecione a origem real do pagamento.');
   await attemptStore.draft(user.id,type,id,form,{pageId,obraId:record?.obraId,obra:(data.obras||[]).find(w=>w.id===record?.obraId)?.name,label:`Pagamento · ${record?.numero||id}`});
   let docs=[],workspace=null;
   if(form.comprovanteFile&&!attempt.current.command){const file=form.comprovanteFile;const response=await enviarArquivoOneDrive({dataUrl:await arquivoComoDataUrl(file),obraName:work?.name||'Obra',driveId:work?.oneDriveDriveId,folderId:work?.oneDriveFolderId,folders:work?.oneDriveFolders,category:'financeiro',subfolder:`Pagamentos/${record.numero||id}`,date:form.data,fileName:file.name});if(!response.ok&&!response.url)throw Error(response.error||'Não foi possível salvar o comprovante.');docs=[{id:response.item?.id||uid(),nome:file.name,legenda:form.comprovanteLegenda||file.name,url:response.item?.webUrl||response.url,driveId:response.item?.id?(response.item?.parentReference?.driveId||response.workspace?.driveId):undefined,tipo:file.type,tamanho:file.size}];workspace=response.workspace||null;}
   attempt.current.context={pageId,obraId:record.obraId,obra:work?.name,label:`Pagamento · ${record.numero||id}`,valor:value};
   const result=await dispatchConfirmedAttempt(attempt.current,dispatch,current=>({type:CMD.PAYABLE_PAYMENT_RECORDED,idempotencyKey:`payment-${uid()}`,expectedVersion:Number((current[type==='nota'?'notasFiscais':'pedidos']||[]).find(r=>String(r.id)===String(id))?.version||0),actorId:user.id,actorName:user.nome,payload:{targetType:type,targetId:id,payment:{id:uid(),valor:value,data:form.data,origem:form.origem,transacaoId:form.origem==='empresa'?form.transacaoId:'',...(pix.id?{e2eId:pix.id}:{}),referencia:form.referencia,observacao:form.observacao,comprovantes:docs},workCashMovementId:form.origem==='caixa_obra'?uid():'',workspace,motivoAdiantamento:form.motivoAdiantamento}}));
   if(!result?.ok&&result?.reason===FUTURE_PAYMENT_DATE_ERROR){setServerDateError(true);return;}
   if(!result?.ok)throw Error(result?.reason||UNCONFIRMED_COMMAND);
   done.current=true;onSaved?.(result);onClose();
  }catch(error){setMessage(attempt.current.command?UNCONFIRMED_COMMAND:error.message||UNCONFIRMED_COMMAND);}finally{lock.current=false;setBusy(false);}
 };
 return <><Modal title={`Pagamento · ${record.numero||id}`} onClose={close.requestClose} panelClass="mrc-payment-dialog" footer={<>
  {message&&<p className="arcd-dialog__error" role="alert">{message}</p>}
  <Button variant="outline" disabled={busy} onClick={close.requestClose}>Cancelar</Button>
  <Button disabled={busy||!ready||paymentBlocked||!canPay} onClick={save}>{busy?'Registrando pagamento…':'Registrar pagamento'}</Button>
 </>}><div className="mrc-payment-dialog__body">
 <HelpButton pageId={pageId} allowedTabs={[pageId]}/>
 <ScopeNote title="Obra da obrigação">{work?.name||'Não informada'}</ScopeNote>
 <p>Fornecedor: {record.fornecedorNome||(data.fornecedores||[]).find(f=>f.id===record.fornecedorId)?.nome||'Não informado'}</p>
 <p>Valor da obrigação <strong>{fmt(total)}</strong> · Saldo a pagar <strong>{fmt(balance)}</strong></p>
 <p>Registre um pagamento já realizado e confira quem pagou antes de confirmar.</p>
 {!canPay&&<p role="status">Seu perfil não pode registrar pagamentos desta obrigação.</p>}
 {draftStatus&&<p role="status">{draftStatus}</p>}
 {type==='nota'&&availableOrderPayments(data,record).length>0&&<p role="status">{UNALLOCATED_ORDER_PAYMENT}</p>}
 {type==='nota'&&canPay&&<AdvanceAllocation data={data} note={record} user={user} dispatch={dispatch} busy={busy||!ready||otherPending||!!attempt.current.command} onBusy={setBusy} onPending={setAllocationPending} onSaved={result=>{done.current=true;onSaved?.(result);onClose();}}/>}
 {!ready?(!message&&<p role="status">Preparando rascunho local…</p>):<fieldset className="mrc-command-fields" aria-label="Dados do pagamento" disabled={busy||!!attempt.current.command||paymentBlocked||!canPay}>
 <Sel label="Origem real do pagamento *" value={form.origem} onChange={v=>{patch('origem',v);patch('transacaoId','');}} options={Object.entries(PAYABLE_ORIGINS).map(([v,item])=>({v,l:item.label}))}/>
 {suggestion.orderLabel&&<p>Origem prevista no pedido {suggestion.orderLabel} · {PAYABLE_ORIGINS[suggestion.value].label}. Confira a origem real nesta baixa.</p>}
 {origin&&<div aria-label="Efeito da baixa" role="status"><ScopeNote title="Efeito da baixa">{origin.impact} O custo da nota segue a competência do documento.</ScopeNote></div>}
 {form.origem==='caixa_obra'&&<p role="status">Saldo do caixa: {fmt(cash.saldo)} · após este pagamento: {fmt(cash.saldo-value)}. {!work?.hasCaixa?'Caixa não ativado. ':''}{cash.saldo-value<0?'O caixa ficará negativo. Confira a origem real.':''}</p>}
 <div className="mrc-dialog-fields__row"><Inp label="Valor pago *" type="number" min="0.01" value={form.valor} onChange={v=>patch('valor',v)}/><Inp label="Data do pagamento *" type="date" max={latestPaymentDate} value={form.data} inputRef={dateInput} error={dateError} onChange={v=>{setServerDateError(false);patch('data',v);}}/></div>
 {Number.isFinite(value)&&value>0&&!validation.error&&!dateError&&<p>Saldo após esta baixa <strong>{fmt(Math.max(0,balance-value))}</strong>.</p>}
 {validation.campos?.tipo==='adiantamento'&&<><p role="status">Este valor será registrado como adiantamento. Entrega e nota continuam independentes.</p><Inp label="Motivo do adiantamento (recomendado)" value={form.motivoAdiantamento} onChange={v=>patch('motivoAdiantamento',v)}/></>}
 {type==='nota'&&validation.warnings?.filter(w=>w.code!=='ORDER_PAYMENTS_TO_REVIEW').map(w=><p key={w.code} role="status">{w.message} {w.resolution}</p>)}
 {form.origem==='empresa'&&<Sel label="Vincular à transação bancária (opcional)" value={form.transacaoId} onChange={v=>patch('transacaoId',v)} options={[{v:'',l:'Sem transação vinculada'},...(data.transacoes||[]).filter(t=>paymentBankDebitAvailable(t)&&!usedTransactions.has(t.id)).map(t=>({v:t.id,l:`${t.data} · ${fmt(Math.abs(t.valor))} · ${t.descricao||'Saída bancária'}`}))]}/>}
 <Inp label="Referência do pagamento" value={form.referencia} onChange={v=>patch('referencia',v)}/>
 <Input label="ID do Pix (opcional)" value={form.e2eId||''} onChange={event=>patch('e2eId',event.target.value)}
   maxLength={40} autoComplete="off" spellCheck={false}
   description="Copie o identificador de ponta a ponta do comprovante."
   error={attempt.current.command?undefined:pix.error}/>
 <p>{hasEvidence?'O comprovante ou movimento selecionado ficará associado à baixa.':'Sem comprovante ou movimento bancário informado nesta baixa.'}</p>
 <FilePicker buttonLabel="Selecionar comprovante" accept=".pdf,image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>5.5*1024*1024){setMessage('O comprovante deve ter no máximo 5,5 MB.');return;}patch('comprovanteFile',file);}}>{form.comprovanteFile?.name||'PDF ou imagem do comprovante'}</FilePicker>
 {form.comprovanteFile&&<Button variant="outline" onClick={()=>patch('comprovanteFile',null)}>Remover comprovante</Button>}{form.comprovanteFile&&<Inp label="Legenda do comprovante" value={form.comprovanteLegenda} onChange={v=>patch('comprovanteLegenda',v)}/>}<Inp label="Observação" multiline value={form.observacao} onChange={v=>patch('observacao',v)}/>
 </fieldset>}

 </div></Modal><UnsavedChangesPrompt guard={{...close,discard:async()=>{done.current=true;if(!attempt.current.command){try{await attemptStore.draft(user.id,type,id,null);}catch{done.current=false;setMessage('Rascunho não descartado. Confira o armazenamento local.');close.continueEditing();return;}}close.discard();}}} description={attempt.current.command?'Fechar mantém a confirmação pendente neste navegador; não cancela uma operação já enviada.':'Descartar remove o rascunho deste formulário do navegador.'} confirmLabel={attempt.current.command?'Fechar e manter confirmação':'Descartar alterações'}/></>;
}
