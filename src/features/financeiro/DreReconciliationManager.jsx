import { ChevronDown } from "lucide-react";
import {Button as StandardButton} from '../../components/ui/button.jsx';
import {Input as StandardInput} from '../../components/ui/input.jsx';
import {SelectControl} from '../../design-system/primitives/Select.jsx';
import { Fragment, useCallback, useEffect, useId, useRef, useState } from "react";
import { consultarGestaoDre, executarComandoConciliacao } from "../../api.js";
import { findReconciliationCategory, normalizeCategorySearch } from "../../domains/conciliacao/categories.js";
import CategoryCombobox from "../conciliacao/CategoryCombobox.jsx";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { D4_ACTION, isD4Restricted } from "../../domains/administracao/d4-action-restrictions.js";
import AnnualDre from "./AnnualDre.jsx";
import DreIdentityLookup from "./DreIdentityLookup.jsx";
import { fmtDateFull, fullMonth } from "../../legacy/format.js";
import "./dre-reconciliation-manager.css";

const money = cents => (Number(cents || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const normalized = normalizeCategorySearch;
const matches = (value, query) => normalized(query).split(/\s+/).every(word => normalized(value).includes(word));

export default function DreReconciliationManager({ data, currentUser, update, obraId = "" }) {
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [note, setNote] = useState(null);
  const [bankSearch, setBankSearch] = useState("");
  const [direction, setDirection] = useState("");
  const [category, setCategory] = useState("");
  const [bankId, setBankId] = useState("");
  const [eventId, setEventId] = useState("");
  const [amount, setAmount] = useState("");
  const [reverseId, setReverseId] = useState("");
  const [reason, setReason] = useState("");
  const id = useId();
  const retry = useRef(null);
  const linkForm = useRef(null);
  const saving = useRef(false);
  const request = useRef(0);
  const allowed = ["admin", "financeiro"].includes(currentUser?.role) && !currentUser?.obraId;
  const load = useCallback(async () => {
    const version=++request.current;
    setLoading(true);setError("");
    try {
      const result=await consultarGestaoDre();
      if(version!==request.current)return;
      if(!result.ok)throw new Error(result.error||"Não foi possível consultar os saldos do DRE.");
      setReport(result);
    } catch(cause) { if(version===request.current)setError(cause.message); }
    finally { if(version===request.current)setLoading(false); }
  },[]);
  useEffect(()=>{
    if(open&&allowed)load();
    return ()=>{request.current+=1;};
  },[open,allowed,data,load]);
  if(!allowed)return null;
  const workName=obraId=>(data.obras||[]).find(work=>work.id===obraId)?.name||"Empresa";
  const matchesWork=item=>!obraId||String(item.obraId||"")===String(obraId);
  const entries=(report?.entries||[]).filter(matchesWork);
  const allBanks=report?.banks||[];
  const banks=allBanks.filter(item=>!item.obraId||matchesWork(item));
  const bank=banks.find(item=>item.id===bankId);
  const entry=entries.find(item=>item.id===eventId);
  const categoryInfo=item=>{
    const rawCategory=item.category||"outros";
    const categoryId=["faturamento","recebimento_avulso"].includes(rawCategory)?"receita":rawCategory;
    return findReconciliationCategory(data,{direction:item.effect==="cash_in"?"entrada":"saida",destination:item.obraId?"obra":"empresa",category:categoryId})
      ||{id:rawCategory,label:rawCategory,groupLabel:item.effect==="cash_in"?"Entradas":"Saídas"};
  };
  const categoryOptions=[...new Map(entries.filter(item=>(!direction||item.effect===(direction==="in"?"cash_in":"cash_out")))
    .map(item=>[item.category||"outros",{...categoryInfo(item),id:item.category||"outros"}])).values()];
  const eligibleEntries=entries.filter(item=>!item.metadata?.native&&!item.transactionId&&item.remainingCents>0);
  const candidates=eligibleEntries.filter(item=>
    (!bank||item.effect===(bank.direction==="in"?"cash_in":"cash_out"))
    &&(!direction||item.effect===(direction==="in"?"cash_in":"cash_out"))
    &&(!category||(item.category||"outros")===category)
    &&(!note||["nota_fiscal","pagamento_nota"].includes(item.sourceType)&&String(item.sourceId)===String(note.id))
    &&matches(`${item.date} ${fmtDateFull(item.date)} ${item.description} ${workName(item.obraId)} ${item.sourceId} ${item.category} ${categoryInfo(item).label} ${categoryInfo(item).groupLabel}`,search));
  const eligibleBanks=banks.filter(item=>["pendente","parcial"].includes(item.status)&&item.remainingCents>0&&!item.hold&&!item.canonicalSettlementLinked);
  const available=eligibleBanks.filter(item=>
    (!direction||item.direction===direction)
    &&matches(`${item.date} ${fmtDateFull(item.date)} ${item.description} ${workName(item.obraId)}`,bankSearch));
  const allocations=(report?.allocations||[]).filter(item=>item.status==="active"&&matchesWork(item));
  const held=banks.filter(item=>item.hold);
  const save = async (type,payload) => {
    if(saving.current)return;
    if(obraId)payload={...payload,workScopeId:obraId};
    saving.current=true;setBusy(true);setError("");setStatus("Salvando…");
    const intent=JSON.stringify({type,payload});
    if(retry.current?.intent!==intent)retry.current={intent,key:`dre_${globalThis.crypto.randomUUID()}`};
    try {
      const sync=await update({__aguardarFila:true});
      if(!sync?.ok)throw new Error("Conclua o salvamento pendente antes de vincular.");
      const result=await executarComandoConciliacao({type,payload,idempotencyKey:retry.current.key});
      if(!result.ok)throw new Error(result.error||"O vínculo não foi confirmado. Tente novamente.");
      if(result.sections)await update({__adotarServidorPatch:true,sections:result.sections,updatedAt:result.updatedAt});
      else await update({__adotarServidor:true,data:result.data,updatedAt:result.updatedAt});
      retry.current=null;setStatus("Salvo. Pagamentos e valores do DRE preservados.");
      linkForm.current?.reset();
      setAmount("");setBankId("");setEventId("");setReverseId("");setReason("");
      await load();
    } catch(cause) {setError(cause.message);setStatus("Falha ao salvar");}
    finally {saving.current=false;setBusy(false);}
  };
  return <section className="dre-reconciliation" aria-label="Gestor de conciliação do DRE">
    <StandardButton variant="secondary" type="button" className="dre-reconciliation__toggle" onClick={()=>setOpen(value=>!value)} aria-expanded={open} aria-controls={`${id}-panel`}>
      <span><strong>Conciliação integrada ao DRE</strong><small>Ligue um movimento do extrato a registros que já estão no DRE, inteiro ou em partes. Não cria pagamento, receita nem custo.</small></span><ChevronDown className="dre-reconciliation__chevron" data-open={open||undefined} aria-hidden="true" focusable="false"/>
    </StandardButton>
    {open&&<div id={`${id}-panel`} className="dre-reconciliation__body">
      {obraId&&<p><strong>Obra {workName(obraId)}</strong></p>}
      <p>O vínculo comprova a origem do caixa. Ele não cria pagamentos nem reconhece receita ou custo novamente. Aportes permanecem como entrada de caixa.</p>
      <div className="dre-reconciliation__actions"><StandardButton variant="secondary" type="button" className="arcd-btn" data-size="sm" disabled={loading||busy} onClick={load}>Atualizar saldos</StandardButton><span role="status">{loading?"Consultando saldos…":status}</span></div>
      {error&&<p role="alert" className="dre-reconciliation__error">{error}</p>}
      {obraId&&<DreIdentityLookup data={data} obraId={obraId} entries={eligibleEntries} banks={eligibleBanks}
        busy={busy} loading={loading||!report}
        onNote={selected=>{setNote(selected);setSearch("");setCategory("");setEventId("");setAmount("");}}
        onBank={selected=>{setBankSearch("");setDirection(selected.direction);setCategory("");setBankId(selected.id);setEventId("");setAmount("");}}/>}
      {held.map(item=><div key={item.id} className="dre-reconciliation__hold"><strong>{money(item.amountCents)} · Pendente de composição</strong><p>{item.hold}</p></div>)}
      {report&&<>
        <div className="dre-reconciliation__totals"><span>Movimentos parciais <strong>{banks.filter(item=>item.status==="parcial").length}</strong></span><span>Vínculos ativos <strong>{allocations.length}</strong></span><span>Saldo bancário a vincular <strong>{money(banks.filter(item=>item.status!=="ignorado").reduce((sum,item)=>sum+item.remainingCents,0))}</strong></span></div>
        <div className="dre-reconciliation__filters">
          <label className="dre-reconciliation__field">Buscar movimento bancário<StandardInput type="search" value={bankSearch} onChange={event=>{setBankSearch(event.target.value);setBankId("");setEventId("");setAmount("");}} placeholder="Descrição, obra ou data no extrato"/></label>
          <label className="dre-reconciliation__field">Buscar registro no DRE<StandardInput type="search" value={search} onChange={event=>{setSearch(event.target.value);setEventId("");setAmount("");}} placeholder="Descrição, obra, categoria ou data"/></label>
          <label className="dre-reconciliation__field">Tipo de movimento<SelectControl value={direction} onChange={event=>{setDirection(event.target.value);setBankId("");setEventId("");setAmount("");setCategory("");}}><option value="">Entradas e saídas</option><option value="in">Entradas</option><option value="out">Saídas</option></SelectControl></label>
          <CategoryCombobox label="Categoria do registro" value={category} options={categoryOptions} onChange={value=>{setCategory(value);setEventId("");setAmount("");}} clearable/>
        </div>
        {note&&<div className="dre-reconciliation__actions"><p>Registros da NF-e {note.numero||note.id}</p><StandardButton type="button" variant="quiet" onClick={()=>{setNote(null);setEventId("");setAmount("");}}>Remover filtro da NF-e</StandardButton></div>}
        <form ref={linkForm} onSubmit={event=>{event.preventDefault();save("LINK_PARTIAL_CASH",{transactionId:bankId,eventId,amount:Number(amount)});}}>
          <div className="dre-reconciliation__grid">
            <label className="dre-reconciliation__field">1. Movimento bancário<SelectControl required disabled={busy||loading} value={bankId} onChange={event=>{setBankId(event.target.value);setEventId("");setAmount("");}}><option value="">Selecione uma entrada ou saída</option>{available.map(item=><option key={item.id} value={item.id}>{fmtDateFull(item.date)} · {item.direction==="in"?"Entrada":"Saída"} · {item.description} · saldo {money(item.remainingCents)}</option>)}</SelectControl></label>
            <label className="dre-reconciliation__field">2. Registro existente no DRE<SelectControl required disabled={!bank||busy||loading} value={eventId} onChange={event=>{setEventId(event.target.value);setAmount("");}}><option value="">Selecione um registro já lançado</option>{candidates.map(item=><option key={item.id} value={item.id}>{workName(item.obraId)} · {fmtDateFull(item.date)} · {item.description} · {categoryInfo(item).label} · {item.funding?"Aporte · ":""}saldo {money(item.remainingCents)}</option>)}</SelectControl></label>
            <label className="dre-reconciliation__field">3. Valor a vincular (R$)<StandardInput required type="number" min="0.01" step="0.01" max={bank&&entry?Math.min(bank.remainingCents,entry.remainingCents)/100:undefined} disabled={!entry||busy||loading} value={amount} onChange={event=>setAmount(event.target.value)}/></label>
          </div>
          {bank&&entry&&<p className="dre-reconciliation__preview">{workName(entry.obraId)} → {entry.description}<br/>{categoryInfo(entry).label} · competência {entry.competence?`${fullMonth(Number(entry.competence.slice(5,7))-1)} ${entry.competence.slice(0,4)}`:"do lançamento original"}<br/>Disponível no banco: <strong>{money(bank.remainingCents)}</strong> · disponível no registro: <strong>{money(entry.remainingCents)}</strong><br/>O vínculo preserva a categoria, a competência e os valores já registrados.</p>}
          {bank&&!candidates.length&&<p className="dre-reconciliation__preview">Nenhum registro disponível neste filtro. Ajuste a categoria ou a busca para localizar o pagamento existente.</p>}
          <StandardButton variant="secondary" className="arcd-btn" data-size="sm" type="submit" disabled={!entry||!bank||busy||loading} disabledReason={busy||loading?"":"Escolha o movimento bancário e o registro do DRE."}>{busy?"Salvando…":"Confirmar vínculo"}</StandardButton>
        </form>
        {allocations.length>0&&<div className="dre-reconciliation__history"><h3>Vínculos confirmados</h3>{allocations.map(link=>{
          const target=entries.find(item=>item.id===link.eventId),movement=allBanks.find(item=>item.id===link.transactionId);
          const action=link.sourceType==="medicao"?D4_ACTION.UNLINK_RECEIPT:link.sourceType==="nota_fiscal"?D4_ACTION.UNLINK_PAYMENT:undefined;
          return <Fragment key={link.id}><div className="dre-reconciliation__link"><div><strong>{money(link.amountCents)} · {workName(link.obraId)}</strong><p>{movement?`${fmtDateFull(movement.date)} · ${movement.description||"Movimento sem descrição"}`:"Movimento não disponível"}</p><small>→ {target?.description||"Registro sem descrição"}</small></div>{!isD4Restricted(currentUser,action)&&<StandardButton variant="secondary" type="button" className="arcd-btn" data-size="sm" disabled={busy} onClick={()=>{setReverseId(link.id);setReason("");}}>Desfazer vínculo</StandardButton>}</div>
        {reverseId===link.id&&<form className="dre-reconciliation__reverse" onSubmit={event=>{event.preventDefault();save("REVERSE_PARTIAL_CASH",{transactionId:link.transactionId,allocationId:link.id,reason});}}><label className="dre-reconciliation__field">Motivo para desfazer<StandardInput required autoFocus value={reason} onChange={event=>setReason(event.target.value)} maxLength={500}/></label><p>O pagamento original será preservado.</p><StandardButton variant="secondary" type="submit" className="arcd-btn" data-size="sm" disabled={busy}>Confirmar remoção do vínculo</StandardButton><StandardButton variant="secondary" type="button" className="arcd-btn" data-size="sm" disabled={busy} onClick={()=>setReverseId("")}>Cancelar</StandardButton></form>}</Fragment>;
        })}</div>}
        {(report.issues||[]).filter(item=>item.code==="NATIVE_TITLE_WITHOUT_DRE_CLASSIFICATION"&&matchesWork(item)).map(item=><p key={item.sourceId} className="dre-reconciliation__hold">{item.description} Referência: {item.sourceId}</p>)}
      </>}
    </div>}
  </section>;
}

export function DreReconciliationMirror({currentUser,update}) {
  const [mirrorOpen, setMirrorOpen] = useState(false);
  const id = useId();
  if (!["admin","financeiro"].includes(currentUser?.role) || currentUser?.obraId || !podeAcessarAba(currentUser,"dre_emp")) return null;
  return <section className="dre-reconciliation" aria-label="Consulta ao demonstrativo">
    <StandardButton variant="secondary" type="button" className="dre-reconciliation__toggle" onClick={()=>setMirrorOpen(value=>!value)} aria-expanded={mirrorOpen} aria-controls={`${id}-mirror`}>
      <span><strong>Espelho do DRE</strong><small>Confira todas as linhas do DRE da empresa por mês.</small></span>
    </StandardButton>
    <div id={`${id}-mirror`} hidden={!mirrorOpen}>{mirrorOpen&&<AnnualDre mirror currentUser={currentUser} update={update}/>}</div>
  </section>;
}
