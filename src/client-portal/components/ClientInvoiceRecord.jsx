import {portalDate,portalMoney} from "../format.js";

/** Nota fiscal liberada ao cliente, com os anexos disponíveis. `orderNumber` aparece na aba Notas fiscais, onde o título vem logo abaixo do h2 da página. */
export function ClientInvoiceRecord({invoice,orderNumber="",heading:Heading="h4"}) {
  return <article className="arcd-client-record"><Heading className="arcd-client-record__title">Nota fiscal {invoice.number} · {invoice.supplierName}</Heading>
    <p>{portalDate(invoice.issuedAt)} · {portalMoney(invoice.grossAmount)}{orderNumber?` · Pedido ${orderNumber}`:""}</p>
    {invoice.documents?.length?<ul>{invoice.documents.map(document=><li key={document.id}>{document.url?<a className="arcd-client-link" href={document.url} target="_blank" rel="noreferrer">{document.title||"Abrir nota fiscal"}</a>:<span>Anexo cadastrado sem endereço disponível</span>}</li>)}</ul>:<p className="arcd-client-muted">Nenhum anexo liberado para este acesso. Solicite à equipe o documento original.</p>}
  </article>;
}
