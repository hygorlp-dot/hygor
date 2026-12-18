import { contar } from "../../../design-system/copy.js";
import { useMemo, useRef, useState } from "react";
import { Modal } from "../../../legacy/ui.jsx";
import { fmt, fmtDate, today } from "../../../legacy/format.js";
import { Button } from "../../../design-system/primitives/Button";
import { totalPedido } from "../calculations";
import { fichaDaCompra } from "../purchase-dossier";
import { CostComparison } from "./PurchaseFinalCost";
import {purchaseDossierPending,purchaseOrderEvidence,purchaseStockReceipts} from "../purchase-dossier-status";
import {purchasePaymentTrace} from "../purchase-payment-trace.js";
import OrderConditions from "./OrderConditions";
import PurchaseConference from "./PurchaseConference.jsx";
import {PurchaseOriginTrace} from "./PurchaseOriginTrace.jsx";
import PurchasePaymentTrace from "./PurchasePaymentTrace.jsx";
import PurchaseDreEvidence from "./PurchaseDreEvidence.jsx";
import PurchaseIdentityCheck from "./PurchaseIdentityCheck.jsx";
import DocumentEvidence from '../../../features/financeiro/DocumentEvidence.jsx';
import FinancialDocumentLink from '../../../features/financeiro/FinancialDocumentLink.jsx';
import {documentEvidenceInfo} from '../../financeiro/document-evidence.js';
import {podeAcessarAba} from '../../administracao/abas-acesso.js';
import {active} from '../../financeiro/facts.js';
import {useWorkflow} from '../../../features/workflow/WorkflowNavigation.jsx';
import {usePaymentProofAttach} from './usePaymentProofAttach.js';
import "./purchase-dossier.css";

function DossierFrame({inline,onClose,children}){
  return inline ? <section aria-label="Ficha completa da compra conjunta"><header><h3>Ficha completa da compra conjunta</h3><Button variant="ghost" onClick={onClose}>Fechar ficha da compra</Button></header>{children}</section>
    : <Modal title="Ficha completa da compra conjunta" wide onClose={onClose}>{children}</Modal>;
}

function OrderEvidence({data,order,trace,goTo}){
  const evidence=purchaseOrderEvidence(data,order,trace?.payments||[]);
  const clientPayments=evidence.payments.filter(payment=>payment.origin==="cliente_direto");
  const allClientPayments=clientPayments.length>0&&clientPayments.length===evidence.payments.length;
  return <section aria-label="Situação do pedido">
    <h3>Pedido {order.numero||order.id}</h3>
    <dl className="purchase-conference__amounts purchase-order-evidence">
      <div>
        <dt>Entrega física</dt>
        <dd>{evidence.pendingItems?contar(evidence.pendingItems,"item a receber","itens a receber"):evidence.deliveryStatus}</dd>
        <dd className="purchase-order-evidence-actions">
          <p>{evidence.deliveryProof?"Anexo do recebimento disponível para conferência.":"Sem comprovante de entrega vinculado."}</p>
          <Button variant="ghost" onClick={()=>goTo("orders",order.id)}>Ver recebimentos do pedido</Button>
        </dd>
      </div>
      <div>
        <dt>Documento fiscal</dt>
        <dd>{evidence.fiscalStatus}</dd>
        <dd className="purchase-order-evidence-actions"><Button variant="ghost" onClick={()=>goTo("invoices")}>Ver notas fiscais da compra</Button></dd>
      </div>
      {trace&&<div>
        <dt>Pagamento registrado</dt>
        <dd>{evidence.payments.length?fmt(evidence.payments.reduce((sum,payment)=>sum+payment.amountCents,0)/100):"Nenhum pagamento registrado"}</dd>
        <dd className="purchase-order-evidence-actions">
          {clientPayments.length>0&&<p>Pagamento direto pelo cliente{!allClientPayments&&` · ${fmt(clientPayments.reduce((sum,payment)=>sum+payment.amountCents,0)/100)}`}</p>}
          <Button variant="ghost" onClick={()=>goTo("payments")}>Ver pagamentos da compra</Button>
        </dd>
      </div>}
    </dl>
  </section>;
}

export function PurchaseDossier({data,selection,onClose,inline=false,currentUser,onReviewInvoice,dispatchCommand}){
  const {navigate}=useWorkflow();
  const f=useMemo(()=>fichaDaCompra(data,selection),[data,selection]),[selected,setSelected]=useState(null);
  const canReadTitles=['admin','financeiro'].includes(currentUser?.role)&&podeAcessarAba(currentUser,'fin')&&(!currentUser.obraId||f.orders.every(order=>String(order.obraId)===String(currentUser.obraId)));
  const canReadBank=canReadTitles&&navigate&&podeAcessarAba(currentUser,'conc');
  const canReadDre=canReadTitles&&podeAcessarAba(currentUser,'dre');
  const canReadStock=podeAcessarAba(currentUser,'est')&&(!currentUser?.obraId||f.orders.every(order=>String(order.obraId)===String(currentUser.obraId)));
  const stockReceipt=useMemo(()=>canReadStock?purchaseStockReceipts(data.movEstoque,f.orders):null,[canReadStock,data.movEstoque,f.orders]);
  const budgetOrigin=f.request?.budgetOrigin;
  const canOpenBudget=budgetOrigin&&navigate&&podeAcessarAba(currentUser,'orc')&&
    (!currentUser?.obraId||currentUser.obraId===f.request.obraId);
  const openBudget=()=>{
    onClose?.();
    navigate('orc',{obraId:f.request.obraId},{action:'review-budget-request-origin',record:budgetOrigin});
  };
  const asOf=today();
  const trace=useMemo(()=>canReadTitles?purchasePaymentTrace(data,f,asOf):null,[data,f,asOf,canReadTitles]);
  const proofAttach=usePaymentProofAttach({data,user:currentUser,dispatch:dispatchCommand});
  const currentOrder=f.orders.find(order=>String(order.id)===String(selection.pedidoId))||(f.orders.length===1?f.orders[0]:null);
  const driveId=data.config?.oneDriveFolder?.driveId;
  const documents=canReadTitles?f.documents:f.documents.filter(doc=>!doc.restricted);
  const dossierRef=useRef(null);
  const status=purchaseDossierPending({...f,documents,driveId});
  const goTo=(key,orderId)=>{
    const section=dossierRef.current?.querySelector(`[data-section="${key}"]`);
    const target=orderId?[...(section?.querySelectorAll("[data-dossier-order]")||[])].find(el=>el.dataset.dossierOrder===String(orderId))||section:section;
    target?.scrollIntoView({block:"start"});
    target?.focus({preventScroll:true});
  };
  const name=id=>(data.fornecedores||[]).find(p=>String(p.id)===String(id))?.nome||"Fornecedor não informado";
  const material=id=>(data.materiais||[]).find(p=>String(p.id)===String(id))?.descricao||"Material";
  return <DossierFrame inline={inline} onClose={onClose}>
    <div className="purchase-dossier" ref={dossierRef}>
      {currentOrder&&<OrderEvidence data={data} order={currentOrder} trace={trace} goTo={goTo}/>}
      <PurchaseIdentityCheck data={data} dossier={f} canReadPix={canReadTitles} canReadBank={canReadBank}/>
      <nav className="purchase-dossier-nav" aria-label="Seções da compra">{[["conference","Conferência"],["origin","Origem"],["trace","Itens e orçamento"],["cost","Custos"],["orders",`Pedidos (${f.orders.length})`],["invoices",`Notas fiscais (${f.invoices.length})`],["payments","Pagamentos"],...(canReadDre?[["dre","DRE e caixa"]]:[]),["documents",`Anexos (${documents.length})`]].filter(([key])=>key!=="cost"||f.quote).map(([key,label])=><Button key={key} variant="ghost" onClick={()=>goTo(key)}>{label}</Button>)}</nav>
      {f.quote&&<p>Pedidos agrupados pela cotação de origem. Pendências de aprovação ficam sinalizadas sem impedir o andamento.</p>}
      <section aria-label="Pendências da compra"><h3>Pendências para conferência</h3><p>{contar(status.orders,"pedido ativo","pedidos ativos")} · {status.deliveries} com entrega pendente · {status.missingInvoices} sem nota vinculada · {contar(documents.length,"anexo","anexos")}</p>{status.pending.length?<ul>{status.pending.map(p=><li key={p.label}><Button variant="ghost" onClick={()=>goTo(p.key)}>{p.label}</Button></li>)}</ul>:<p>Nenhuma pendência detectada nos recebimentos, notas e endereços de anexos desta ficha.</p>}<p>As indicações orientam a conferência; não substituem a aprovação nem autorizam pagamentos.</p></section>
      <div data-section="conference" tabIndex={-1}><PurchaseConference data={data} dossier={f} asOf={asOf} canReadTitles={canReadTitles} initialOrderId={currentOrder?.id}
        onOpenReceipts={id=>goTo('orders',id)}
        onOpenInvoice={canReadTitles?(onReviewInvoice||(navigate?invoice=>navigate('fin',{obraId:invoice.obraId},{action:'review-purchase-invoice',record:{invoiceId:invoice.id,obraId:invoice.obraId}}):undefined)):undefined}/></div>
      <section data-section="origin" tabIndex={-1}><h3>Origem e aprovação</h3>
        <p>Solicitação: {f.request?.numero||f.request?.id||"Sem solicitação vinculada"} · Cotação: {f.quote?.numero||f.quote?.id||"Sem cotação vinculada"}</p>
        {budgetOrigin&&<>
          <p>{budgetOrigin.budgetName} · {budgetOrigin.stageName} · {budgetOrigin.itemName}</p>
          {canOpenBudget&&<Button type="button" variant="secondary" onClick={openBudget}>Abrir item no Orçamento</Button>}
        </>}
        <p>Aprovação: {f.approval?.status||"Sem instância vinculada"} · Solicitante: {f.request?.solicitanteNome||f.request?.solicitadoPor||f.request?.criadoPor||"Não informado"}</p>
        {f.request?.observacao&&<p>{f.request.observacao}</p>}
        {f.request?.necessidade&&<p>Necessidade: {fmtDate(f.request.necessidade)} · Prioridade: {f.request.prioridade||"normal"}</p>}
        {f.decisions.map(d=><p key={d.id}>{fmtDate(d.data?.slice(0,10))} · {d.aprovadorNome} · {d.decisao}{d.justificativa?` · ${d.justificativa}`:""}</p>)}
        {f.quote?.decididoEm&&<p>Decisão: {fmtDate(f.quote.decididoEm.slice(0,10))} · {f.quote.decididoPorNome||"Autor não informado"}</p>}
      </section>
      {f.quote&&<div data-section="cost" tabIndex={-1}><CostComparison quote={f.quote} supplierName={name}/></div>}
      <section data-section="trace" tabIndex={-1}><PurchaseOriginTrace data={data} dossier={f}/></section>
      <section data-section="orders" tabIndex={-1}><h3>Pedidos e recebimentos · {f.orders.length}</h3>
        {!f.orders.length&&<p>Nenhum pedido vinculado nesta ficha.</p>}
        {f.orders.map(p=><article key={p.id} data-dossier-order={p.id} tabIndex={-1}><h4>{p.numero} · {p.historicoCondicoesPedido?.at(-1)?.fornecedor?.nome||name(p.fornecedorId)} · {p.status}</h4>
          <p>Obra do pedido: {(data.obras||[]).find(obra=>obra.id===p.obraId)?.name||"Não identificada"}</p>
          <p>{fmt(totalPedido(p))} · Emissão {fmtDate(p.data)} · Entrega {p.previsao?fmtDate(p.previsao):"não informada"}</p>
          <p>Pagamento: {p.condicoesPagamento||"Condições não informadas"}</p>
          <OrderConditions order={p}/>
          {p.custoFinal&&<p>O valor dos itens já inclui o rateio de frete, desconto e despesas da proposta.</p>}
          <ul>{(p.itens||[]).map(i=>{
            const receipts=(i.recebimentos||[]).filter(r=>r&&active(r));
            return <li key={i.id}>{material(i.materialId)} · comprado {i.qtd} · recebido {i.qtdRecebida||0} · a receber {Math.max(0,Number(i.qtd||0)-Number(i.qtdRecebida||0))} {i.unidadeCompra||i.unidadeRef||""} · unitário {fmt(i.precoUnit)}
            {receipts.length>0&&<ul>{receipts.map((r,index)=>{
              const entry=stockReceipt?.(p,i,r);
              return <li key={r.id||index}>{fmtDate(r.data)} · {r.qtd??r.quantidade??"Quantidade a conferir"} {i.unidadeCompra||i.unidadeRef||""}{r.responsavel?` · ${r.responsavel}`:""}
                {stockReceipt&&(entry?` · Entrada no estoque: ${Number(entry.qtd).toLocaleString('pt-BR')} ${entry.unidadeRef}`:" · Entrada no estoque a conferir")}</li>;
            })}</ul>}</li>;
          })}</ul>
          {p.aceiteFornecedor&&<p>Aceite: {p.aceiteFornecedor.nome} · {fmtDate(p.aceiteFornecedor.data)} · {p.aceiteFornecedor.canal}</p>}
          {(p.ajustes||[]).map((a,index)=><p key={a.id||index}>Ajuste: {a.usuario||"Operador"} · {a.motivo} · {fmtDate(a.criadoEm?.slice(0,10))}</p>)}
          {p.obs&&<p>{p.obs}</p>}
        </article>)}
      </section>
      <section data-section="invoices" tabIndex={-1}><h3>Notas fiscais · {f.invoices.length}</h3>
        {!f.invoices.length&&<p>Nenhuma nota fiscal vinculada aos pedidos desta compra.</p>}
        {f.invoices.map(n=><article key={n.id}><h4>NF {n.numero} · {n.status}</h4><p>Emissão {fmtDate(n.emissao)} · Vencimento {fmtDate(n.vencimento)} · {fmt(n.valorBruto)} · Pedido {f.orders.find(p=>p.id===n.pedidoId)?.numero}</p>{(n.chave||n.chaveAcesso)&&<p className="purchase-document-key">Chave: {n.chave||n.chaveAcesso}</p>}<p>Valor líquido: {fmt(n.valorLiquido??n.valorBruto)} · Fornecedor: {name(n.fornecedorId)}</p>
          {(n.itensNota||[]).length>0&&<ul>{n.itensNota.map((item,index)=><li key={item.nItem||index}>{item.descricao} · {item.qtd} {item.unidade} · {fmt(item.valorTotal)}</li>)}</ul>}
          {(n.rateios||[]).map((r,index)=><p key={r.id||index}>Rateio: {(data.obras||[]).find(o=>o.id===r.obraId)?.name||r.obraId} · {fmt(r.valor)}</p>)}
          {n.obs&&<p>{n.obs}</p>}</article>)}
      </section>
      <section data-section="payments" tabIndex={-1}>
        {trace?<PurchasePaymentTrace data={data} trace={trace} date={asOf} {...proofAttach}
          onOpenTitle={navigate?invoice=>{if(onReviewInvoice)onClose();navigate('fin',{obraId:invoice.obraId},{action:'review-purchase-payments',record:{invoiceId:invoice.id}});}:undefined}
          onOpenBank={canReadBank?(row,transaction)=>{navigate('conc',{obraId:row.order.obraId},{action:'review-financial-origin',
            record:{label:`Pedido ${row.order.numero||row.order.id}`,transactionIds:[transaction.id],accountId:transaction.contaBancariaId||''}});}:undefined}/>
        :<><h3>Pagamentos e conciliação</h3>
          {!f.payments.length&&<p>Nenhum pagamento registrado.</p>}
          {f.payments.map((p,index)=><p key={`${p.origem}-${p.id||index}`}>{p.origem} · {fmtDate(p.data)} · {fmt(p.valor)} · {p.status||"Registrado"}</p>)}
          {f.transactions.map(t=><p key={t.id}>Extrato · {fmtDate(t.data)} · {fmt(t.valor)} · {t.status}</p>)}
        </>}
      </section>
      {canReadDre&&<section data-section="dre" tabIndex={-1}>
        <PurchaseDreEvidence data={data} dossier={f} onlyWork={currentUser.obraId} onOpenDre={navigate?cost=>{
          const [year,month]=cost.competence.split('-').map(Number);
          navigate('dre',{obraId:cost.obraId,year,month:month-1,period:'mes'},{action:'review-purchase-dre',record:{invoiceIds:cost.invoiceIds}});
        }:undefined}/>
      </section>}
      <section data-section="documents" tabIndex={-1}><h3>Notas e demais anexos · {documents.length}</h3>
        {!documents.length&&<p>Nenhum arquivo anexado aos registros desta compra.</p>}
        {documents.map((d,index)=>{
          const evidence=documentEvidenceInfo(d,driveId);
          return <div className="purchase-document-row" key={`${d.origem}-${d.id||index}-${index}`}><span>{d.kind} · {d.origem} · {d.legenda||d.nome||"Documento"}</span>{evidence.resolvable?<><Button variant="secondary" onClick={()=>setSelected(d)}>Visualizar</Button>{evidence.url&&<FinancialDocumentLink href={evidence.url}>Abrir arquivo ↗</FinancialDocumentLink>}</>:<span>Arquivo sem endereço válido</span>}</div>;
        })}
      </section>
      {selected&&documents.some(doc=>doc===selected)&&<section aria-label="Visualização do anexo"><DocumentEvidence documents={[selected]} origin={selected.origem} driveId={driveId}/><Button variant="ghost" onClick={()=>setSelected(null)}>Fechar visualização</Button></section>}
    </div>
  </DossierFrame>;
}
