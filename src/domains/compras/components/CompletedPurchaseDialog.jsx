import {useRef,useState} from 'react';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {Input} from '../../../design-system/primitives/Input.jsx';
import {Select} from '../../../design-system/primitives/Select.jsx';
import {HelpButton} from '../../../features/help/HelpButton.jsx';
import {useHelpTopic} from '../../../features/help/HelpContext.jsx';
import {useUnsavedChanges} from '../../../features/workflow/useUnsavedChanges.js';
import UnsavedChangesPrompt from '../../../features/workflow/UnsavedChangesPrompt.jsx';
import {dispatchConfirmedAttempt,UNCONFIRMED_COMMAND} from '../../../features/workflow/command-attempt.js';
import {activeCompany} from '../../../lib/company-scope.js';
import {fmt,today,uid} from '../../../legacy/format.js';
import {Modal} from '../../../legacy/ui.jsx';
import {podeAcessarAba} from '../../administracao/abas-acesso.js';
import {D4_ACTION,isD4Restricted} from '../../administracao/d4-action-restrictions.js';
import {sumOrder} from '../../financeiro/ledger.js';
import {paymentBankDebitAvailable} from '../../financeiro/payable-payment-commands.js';
import {OPERATIONAL_COMMAND} from '../../sync/operational-commands.js';
import {quantidadeDigitada} from '../quantidade-digitada.js';
import {FilePicker} from '../../../design-system/patterns/FilePicker.jsx';
import {PROOF_ACCEPT,PROOF_TOO_LARGE,proofFits,uploadPaymentProof} from '../../../features/financeiro/payment-proof-upload.js';

// Dinheiro segue a máscara dos campos (até 2 casas, sem milhar); quantidade aceita milhar.
const decimal=value=>/^\d+(?:[,.]\d+)?$/.test(value.trim())?Number(value.replace(',','.')):0;
const lidoComo=texto=>texto.includes('.')&&quantidadeDigitada(texto)>0?'Lido como '+quantidadeDigitada(texto).toLocaleString('pt-BR',{maximumFractionDigits:6}):undefined;
const line=()=>({key:uid(),materialId:'',quantity:'',price:''});
const options=(rows,label)=>[{value:'',label:'Selecione…'},...rows.map(row=>({value:row.id,label:label(row)}))];
const Row=({children})=><div className="mrc-dialog-fields__row">{children}</div>;
function Section({number,title,hint,children}){
 return <section className="purchase-request-section">
  <header><span>{number}</span><div><h3>{title}</h3>{hint&&<p>{hint}</p>}</div></header>
  {children}
 </section>;
}

export default function CompletedPurchaseDialog({data,obras,obraId,user,dispatch,onClose,onSaved}){
 useHelpTopic('cmp','cmp_realizada',20);
 const [form,setForm]=useState(()=>({obraId:obraId||(obras.length===1?obras[0].id:''),fornecedorId:'',date:'',
  items:[line()],delivery:'pendente',received:'',number:'',series:'',issued:'',due:'',amount:'',
  status:'pendente',paidAt:'',paid:'',origin:'empresa',transaction:'',reference:'',proof:null}));
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(false);
 const attempt=useRef({}),formRef=useRef(null),sent=useRef({});
 const guard=useUnsavedChanges(form,onClose,{busy});
 const fiscal=user.role==='admin',paying=form.status!=='pendente',received=form.delivery==='recebido';
 const canPay=!isD4Restricted(user,D4_ACTION.REGISTER_PAYMENT);
 const materials=(data.materiais||[]).filter(m=>m.ativo!==false&&!m.deletedAt);
 const items=form.items.map(i=>({materialId:i.materialId,qtd:quantidadeDigitada(i.quantity),precoUnit:decimal(i.price)}));
 const total=sumOrder({itens:items})/100,paid=form.status==='pago'?total:paying?decimal(form.paid):0;
 const canLink=paying&&form.origin==='empresa'&&!user.obraId&&podeAcessarAba(user,'conc');
 const debits=canLink?(data.transacoes||[]).filter(t=>paymentBankDebitAvailable(t)&&t.data===form.paidAt&&-Number(t.valor)===paid):[];
 // A opção Caixa da obra só existe para obra com caixa: ao trocar a obra, a
 // origem escolhida não pode continuar gravada por baixo do que a tela mostra.
 const edit=changes=>{setError('');setForm(old=>{
  const next={...old,transaction:'',...changes};
  return next.origin==='caixa_obra'&&!obras.find(o=>o.id===next.obraId)?.hasCaixa?{...next,origin:'empresa'}:next;
 });};
 const field=key=>({value:form[key],onChange:e=>edit({[key]:e.target.value})});
 const changeItem=(key,patch)=>edit({items:form.items.map(i=>i.key===key?{...i,...patch}:i)});
 const date={type:'date',max:today(),required:true};
 const currency={inputMode:'decimal',placeholder:'0,00',required:true,pattern:'[0-9]+([,.][0-9]{1,2})?'};

 async function submit(){
  if(busy||attempt.current.busy)return;
  if(!dispatch)return setError('Conecte-se ao servidor para registrar a compra.');
  if(!retry){
   if(!formRef.current.reportValidity())return;
   if(items.some(i=>!i.qtd||!i.precoUnit))return setError('Informe quantidade e preço maiores que zero.');
   if(decimal(form.amount)!==total)return setError('Confira o valor da nota e os preços dos materiais.');
   if(paying&&(!paid||paid>total||(form.status==='parcial'&&paid===total)))return setError('Informe um pagamento parcial menor que a nota.');
   if(paying&&form.origin==='caixa_obra'&&!obras.find(o=>o.id===form.obraId)?.hasCaixa)return setError('O caixa desta obra não está ativado. Escolha de novo quem pagou.');
   attempt.current={owner:user.id,context:{companyId:activeCompany(),pageId:'cmp',obraId:form.obraId,label:'Compra já realizada'}};
  }
  setBusy(true);
  // O arquivo sobe uma vez: corrigir um campo e confirmar de novo reaproveita o envio.
  const file=paying?form.proof:null;
  if(!retry&&file&&sent.current.file!==file){
   try{sent.current={file,...await uploadPaymentProof({file,work:obras.find(o=>o.id===form.obraId),folder:'NF '+form.number,date:form.paidAt})};}
   catch(e){setBusy(false);return setError((e.message||'Não foi possível salvar o comprovante.')+' A compra ainda não foi registrada.');}
  }
  const proof=file?sent.current:{};
  const result=await dispatchConfirmedAttempt(attempt.current,dispatch,()=>{
   const pedidoId=uid();
   return {type:OPERATIONAL_COMMAND.COMPLETED_PURCHASE_RECORDED,idempotencyKey:'compra-realizada-'+pedidoId,
    actorId:user.id,actorName:user.nome,actorRole:user.role,expectedVersion:0,
    payload:{pedidoId,obraId:form.obraId,fornecedorId:form.fornecedorId,data:form.date,itens:items,
     entrega:received?form.received:'',
     nota:{numero:form.number,serie:form.series,emissao:form.issued,vencimento:form.due,valor:total},
     ...(proof.workspace?{workspace:proof.workspace}:{}),
     pagamento:paying?{valor:paid,data:form.paidAt,origem:form.origin,referencia:form.reference,
      transacaoId:canLink?form.transaction:'',...(proof.document?{comprovante:proof.document}:{})}:null}};
  });
  setBusy(false);
  if(result?.ok){onSaved(result);return;}
  setRetry(Boolean(attempt.current.command));
  setError(attempt.current.command?UNCONFIRMED_COMMAND:result?.reason||'Confira os dados e tente novamente.');
 }
 return <>
  <Modal title="Registrar compra já realizada" guardEdits={false} onClose={guard.requestClose} wide panelClass="purchase-form-panel" footer={<>
   {error&&<p role="alert" className="arcd-dialog__error">{error}</p>}
   <Button variant="secondary" disabled={busy} onClick={guard.requestClose}>Cancelar</Button>
   <Button disabled={busy} onClick={submit}>{busy?'Registrando…':retry?'Reenviar registro':'Confirmar compra'}</Button>
  </>}>
   <form ref={formRef} className="purchase-request-flow" onSubmit={e=>e.preventDefault()}>
    <HelpButton pageId="cmp" allowedTabs={['cmp']}/>
    <fieldset className="purchase-request-fields" disabled={busy||retry}>
     <Section number="1" title="Compra" hint="Use a data original. Se já existe um pedido, abra a ficha dele.">
      <Row>
       <Select required label="Obra da compra" {...field('obraId')} options={options(obras,o=>o.name)}/>
       <Select required label="Fornecedor" {...field('fornecedorId')} options={options((data.fornecedores||[]).filter(f=>f.ativo!==false),f=>f.nome)}/>
      </Row>
      <Input label="Data da compra" {...date} {...field('date')}/>
     </Section>
     <Section number="2" title="Materiais e entrega" hint="Use a unidade do catálogo e o preço efetivo da compra.">
      {form.items.map((item,index)=>{
       const unit=materials.find(m=>m.id===item.materialId)?.unidade;
       return <div className="mrc-dialog-fields" key={item.key}>
        <Select label={'Material '+(index+1)} required value={item.materialId} onChange={e=>changeItem(item.key,{materialId:e.target.value})}
         options={options(materials,m=>[m.codigo,m.descricao,m.unidade].filter(Boolean).join(' · '))}/>
        <Row>
         <Input required label={'Quantidade '+(unit?'('+unit+')':'')+' · '+(index+1)} inputMode="decimal" value={item.quantity} description={lidoComo(item.quantity)}
          onChange={e=>changeItem(item.key,{quantity:e.target.value})}/>
         <Input label={'Preço unitário (R$) · '+(index+1)} {...currency} value={item.price} onChange={e=>changeItem(item.key,{price:e.target.value})}/>
        </Row>
        {form.items.length>1&&<Button type="button" variant="ghost" onClick={()=>edit({items:form.items.filter(i=>i!==item)})}>Remover material {index+1}</Button>}
       </div>;
      })}
      {!materials.length&&<p role="status">Cadastre o material no catálogo antes de registrar a compra.</p>}
      <Button type="button" variant="secondary" onClick={()=>edit({items:[...form.items,line()]})}>Adicionar material</Button>
      <strong aria-live="polite">Total dos materiais · {fmt(total)}</strong>
      <Row>
       <Select label="Entrega dos materiais" {...field('delivery')}>
        <option value="pendente">A receber</option><option value="recebido">Recebi todos os materiais</option>
       </Select>
       {received&&<Input label="Data da entrega" {...date} min={form.date} {...field('received')}/>}
      </Row>
      <p className="purchase-request-hint">{received?'Todos os itens entrarão no estoque da obra.':'Para uma entrega parcial, registre as quantidades depois em Receber.'}</p>
     </Section>
     <Section number="3" title="Nota fiscal" hint={fiscal?'A nota registra o custo pela data de emissão. A conferência fiscal continua pendente.':'O pedido guarda os dados da nota para o Financeiro lançar e conferir. Essa referência ainda não gera custo no DRE.'}>
      <Row>
       <Input required label="Número da nota" maxLength={40} {...field('number')}/>
       <Input label="Série" maxLength={20} {...field('series')}/>
      </Row>
      <Row>
       <Input label="Data de emissão" {...date} {...field('issued')}/>
       <Input label="Vencimento" type="date" min={form.issued} {...field('due')}/>
      </Row>
      <Input label="Valor da nota (R$)" {...currency} {...field('amount')} error={form.amount&&decimal(form.amount)!==total?'Os materiais somam '+fmt(total)+'. Confira a diferença.':''}/>
      <Button variant="secondary" type="button" disabled={!total} onClick={()=>edit({amount:total.toFixed(2).replace('.',',')})}>Usar total dos materiais</Button>
     </Section>
     <Section number="4" title="Pagamento" hint="Registre apenas valores já pagos. Esta ação não envia dinheiro.">
      <Select label="Pagamento da compra" {...field('status')} disabled={!canPay}>
       <option value="pendente">A pagar</option><option value="pago">Pago integralmente</option><option value="parcial">Pago em parte</option>
      </Select>
      {!canPay&&<p role="status">Seu perfil precisa do Financeiro para dar baixa.</p>}
      {paying&&<>
       <Row>
        <Input label="Data do pagamento" {...date} {...field('paidAt')}/>
        {form.status==='parcial'&&<Input label="Valor pago (R$)" {...currency} {...field('paid')}/>}
       </Row>
       <Select label="Quem pagou" {...field('origin')}>
        <option value="empresa">Conta da empresa</option>
        {obras.find(o=>o.id===form.obraId)?.hasCaixa&&<option value="caixa_obra">Caixa da obra</option>}
        <option value="cliente_direto">Cliente diretamente</option>
       </Select>
       {debits.length>0&&<Select label="Saída do extrato" {...field('transaction')}>
        <option value="">Sem vínculo agora</option>
        {debits.map(t=><option key={t.id} value={t.id}>{t.descricao} · {fmt(-t.valor)}</option>)}
       </Select>}
       <Input label="Referência do pagamento" {...field('reference')} maxLength={120}/>
       <FilePicker buttonLabel="Selecionar comprovante" accept={PROOF_ACCEPT} onChange={e=>{
        const file=e.target.files?.[0];e.target.value='';
        if(file)proofFits(file)?edit({proof:file,transaction:form.transaction}):setError(PROOF_TOO_LARGE);
       }}>{form.proof?.name||'Comprovante opcional · PDF ou imagem de até 5,5 MB'}</FilePicker>
       {form.proof&&<Button type="button" variant="ghost" onClick={()=>edit({proof:null,transaction:form.transaction})}>Remover comprovante</Button>}
       <p className="purchase-request-hint">{fiscal?'A baixa será vinculada à nota.':'O Financeiro deverá vincular o pagamento do pedido à nota.'} {form.origin==='empresa'&&!form.transaction&&'Na Conciliação, vincule a saída ao pagamento existente.'}</p>
      </>}
      <strong role="status">Total {fmt(total)} · Pago {fmt(paid)} · Saldo {fmt(total-paid)}</strong>
     </Section>
    </fieldset>
   </form>
  </Modal>
  <UnsavedChangesPrompt guard={guard}/>
 </>;
}
