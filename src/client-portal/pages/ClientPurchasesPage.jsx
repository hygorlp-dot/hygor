import {useState} from "react";
import {ChevronDown} from "lucide-react";
import {PageHeader} from "../../design-system/patterns/PageHeader.jsx";
import {Input} from "../../design-system/primitives/Input.jsx";
import {EmptyState} from "../../design-system/patterns/FeedbackState.jsx";
import {Button} from "../../design-system/primitives/Button.jsx";
import {contar} from "../../design-system/copy.js";
import {ClientInvoiceRecord} from "../components/ClientInvoiceRecord.jsx";
import {portalDate,portalMoney,portalNumber} from "../format.js";

const quoteStatus=value=>({aberta:"Em cotação",decidida:"Decidida",pedido_gerado:"Pedido gerado",cancelada:"Cancelada"}[String(value||"").toLowerCase()]||"Situação não informada");
const matches=(text,query)=>text.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR"));

/** Aba Pedidos: pedidos de compra com itens, entregas e as notas vinculadas a cada um. */
export function ClientPurchasesPage({data,onNavigate}){
  const [query,setQuery]=useState(""),[limit,setLimit]=useState(20);
  const orders=(data.purchaseOrders||[]).filter(order=>matches(`${order.number} ${order.supplierName}`,query));
  const invoices=data.invoices||[];
  const standalone=invoices.filter(invoice=>!invoice.orderId||!(data.purchaseOrders||[]).some(order=>order.id===invoice.orderId)).length;
  return <section className="arcd-client-page"><PageHeader headingLevel={2} title="Pedidos" description="Consulte os pedidos de compra, seus itens, as entregas, as notas vinculadas e as cotações liberadas."/>
    <Input label="Pesquisar pedido ou fornecedor" type="search" value={query} onChange={event=>{setQuery(event.target.value);setLimit(20);}}/>
    {orders.length?orders.slice(0,limit).map(order=><details key={order.id} className="arcd-client-disclosure"><summary><div><strong>{order.number} · {order.supplierName}</strong><span>{portalDate(order.date)} · {String(order.status||"").replaceAll("_"," ")}</span></div><strong>{portalMoney(order.total)}</strong><span className="arcd-client-disclosure__action"><span className="arcd-client-disclosure__show">Ver itens e notas</span><span className="arcd-client-disclosure__hide">Recolher pedido</span><ChevronDown aria-hidden="true"/></span></summary><div className="arcd-client-disclosure__body"><ul>{order.items?.map((item,index)=><li key={index}>{item.description} · {portalNumber(item.quantity)} {String(item.unit).toUpperCase()==="SC"?"sacos (SC)":item.unit} · {portalMoney(item.unitPrice)} por unidade · recebido: {portalNumber(item.receivedQuantity)}</li>)}</ul><h3>Notas fiscais do pedido</h3>{invoices.some(invoice=>invoice.orderId===order.id)?invoices.filter(invoice=>invoice.orderId===order.id).map(invoice=><ClientInvoiceRecord key={invoice.id} invoice={invoice}/>):<p>Nenhuma nota fiscal vinculada e liberada para este pedido.</p>}</div></details>):<EmptyState title="Nenhum pedido neste recorte" description="Revise a busca ou aguarde a liberação pela equipe."/>}
    {orders.length>limit&&<Button variant="secondary" onClick={()=>setLimit(value=>value+20)}>Mostrar mais pedidos</Button>}
    {data.quotations?.length>0&&<section className="arcd-client-section"><h3>Cotações</h3>{data.quotations.map(quotation=><details key={quotation.id} className="arcd-client-disclosure"><summary><div><strong>{quotation.material||"Cotação"}</strong><span>{portalDate(quotation.date)} · {portalNumber(quotation.quantity)} {quotation.unit} · {quoteStatus(quotation.status)}</span></div><strong>{contar(quotation.proposals?.length||0,"proposta","propostas")}</strong><span className="arcd-client-disclosure__action"><span className="arcd-client-disclosure__show">Ver propostas</span><span className="arcd-client-disclosure__hide">Recolher cotação</span><ChevronDown aria-hidden="true"/></span></summary><div className="arcd-client-disclosure__body"><ul>{quotation.proposals?.map((proposal,index)=><li key={index}>{proposal.supplierName} · {portalMoney(proposal.total)} · prazo de {contar(proposal.leadTimeDays||0,"dia","dias")}{proposal.selected?" · proposta escolhida":""}</li>)}</ul></div></details>)}</section>}
    {standalone>0&&<p>{contar(standalone,"nota fiscal","notas fiscais")} sem pedido vinculado {standalone===1?"está":"estão"} em Notas fiscais.{onNavigate&&<> <Button variant="secondary" onClick={()=>onNavigate("invoices")}>Abrir Notas fiscais</Button></>}</p>}
    <p className="arcd-client-muted">Pedido representa compromisso de compra e não é somado como custo; consulte Gastos por categoria para o custo reconhecido.</p>
  </section>;
}

/** Aba Notas fiscais: todas as notas liberadas, com o pedido de origem quando houver vínculo. */
export function ClientInvoicesPage({data}){
  const [query,setQuery]=useState(""),[limit,setLimit]=useState(20);
  const orderNumbers=new Map((data.purchaseOrders||[]).map(order=>[order.id,order.number]));
  const invoices=(data.invoices||[]).filter(invoice=>matches(`${invoice.number} ${invoice.supplierName}`,query));
  return <section className="arcd-client-page"><PageHeader headingLevel={2} title="Notas fiscais" description="Consulte as notas fiscais liberadas pela equipe e abra os anexos disponíveis."/>
    <Input label="Pesquisar nota ou fornecedor" type="search" value={query} onChange={event=>{setQuery(event.target.value);setLimit(20);}}/>
    {invoices.length?<div className="arcd-client-stack">{invoices.slice(0,limit).map(invoice=><ClientInvoiceRecord key={invoice.id} heading="h3" invoice={invoice} orderNumber={orderNumbers.get(invoice.orderId)||""}/>)}</div>:<EmptyState title="Nenhuma nota fiscal neste recorte" description="Revise a busca ou aguarde a liberação pela equipe."/>}
    {invoices.length>limit&&<Button variant="secondary" onClick={()=>setLimit(value=>value+20)}>Mostrar mais notas</Button>}
    <p className="arcd-client-muted">A ausência de anexo não confirma ausência de compra. Notas não são somadas como custos; consulte Gastos por categoria para o custo reconhecido.</p>
  </section>;
}
