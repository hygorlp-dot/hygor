import { contar } from "../../../design-system/copy.js";
import {Tabs,TabsContent,TabsList,TabsTrigger} from "../../../components/ui/tabs";
import {Button} from "../../../design-system/primitives/Button";
import {mapaDaCotacao} from "../quote-map";
import {purchaseUnitOf} from "../unit-conversion";
import {SUPPLIER_RESPONSE_LABELS,supplierResponseQueue} from "../quote-review";
import SupplierQuotePanel from "./SupplierQuotePanel";
import QuotePriceReference from "./QuotePriceReference";
import {CostComparison} from "./PurchaseFinalCost";
import {fmtDate} from "../../../legacy/format.js";
import {Badge} from "../../../design-system/primitives/Badge.jsx";
import {estaIndisponivel} from "../quote-availability.js";
import {participantesVisiveis,ROTULOS_ESTADO_PARTICIPANTE,TOM_ESTADO_PARTICIPANTE} from "../quote-participants.js";
import "./quote-workspace.css";
import "./quote-matrix.css";
const money=v=>Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
// Zero gravado em cotações antigas é item não ofertado; campo vazio ainda aguarda o fornecedor.
const zeroGravado=(p,itemId)=>{const v=itemId==="__item"?p.precoUnit:p.precos?.[itemId];return v!=null&&String(v).trim()!==""&&Number(v)===0;};
export default function QuoteComparisonWorkspace({quote,data,canManage,dispatchCommand,currentUser,onOpenOrder,documents,supplierRating,actions}){
 const map=mapaDaCotacao(quote),participants=participantesVisiveis(quote),responses=supplierResponseQueue([quote]),review=(quote.respostasFornecedor||[]).filter(r=>r.status==="pendente").length;
 const supplier=id=>(data.fornecedores||[]).find(f=>f.id===id)?.nome||"Fornecedor";
 const work=(data.obras||[]).find(w=>w.id===quote.obraId),request=(data.solicitacoesCompra||[]).find(s=>s.id===quote.solicitacaoId);
 return <section className="quote-workspace" aria-label={`Análise da cotação ${quote.numero||quote.id}`}><header className="quote-workspace-heading"><div><h3>{quote.numero||quote.id} · Comparação de propostas</h3><p>{work?.name||"Obra não informada"} · {contar(map.totalPendente,"item pendente","itens pendentes")} · Necessidade: {request?.necessidade?fmtDate(request.necessidade):"não informada"} · {contar(review,"resposta","respostas")} para revisar</p></div>{actions&&<div className="quote-workspace-heading__actions">{actions}</div>}</header>
 <Tabs defaultValue={review?"suppliers":"comparison"}><TabsList aria-label="Análise da cotação" className="quote-workspace-tabs"><TabsTrigger value="comparison">Comparativo</TabsTrigger><TabsTrigger value="suppliers">Fornecedores{review?` (${review})`:""}</TabsTrigger><TabsTrigger value="history">Histórico de preços</TabsTrigger><TabsTrigger value="documents">Documentos</TabsTrigger></TabsList>
 <TabsContent value="comparison"><div className="quote-comparison-scroll" role="region" aria-label="Mapa de propostas por item" tabIndex={0}><table className="arcd-data-table__table"><thead className="arcd-sticky-table-header-cells"><tr><th scope="col">Item / quantidade</th>{participants.map(p=><th key={p.id} scope="col">{supplier(p.fornecedorId)}<Badge tone={TOM_ESTADO_PARTICIPANTE[p.estado]||"neutral"}>{ROTULOS_ESTADO_PARTICIPANTE[p.estado]||"Sem estado"}</Badge><small>{p.participante.prazoDias==null||p.participante.prazoDias===""?"Prazo não informado":contar(Number(p.participante.prazoDias),"dia","dias")} · Nota {supplierRating?.(p.fornecedorId)||"sem histórico"}</small><small>{SUPPLIER_RESPONSE_LABELS[responses.find(r=>r.proposal.id===p.id)?.status]||"Proposta encerrada"}</small><small>{contar(p.contagens.ofertados,"ofertado","ofertados")} · {contar(p.contagens.indisponiveis,"indisponível","indisponíveis")} · {p.contagens.semResposta.toLocaleString("pt-BR")} sem resposta</small>{map.totalPendente>0&&map.coberturaPorProposta[p.id]!=null&&<small>{map.coberturaPorProposta[p.id]} de {contar(map.totalPendente,"item pendente cotado","itens pendentes cotados")}</small>}</th>)}</tr></thead><tbody>{map.linhas.map(l=><tr key={l.item.id}><th scope="row">{(data.materiais||[]).find(m=>m.id===l.item.materialId)?.descricao||l.item.descricaoRef||"Material"}<small>{l.qtd} {purchaseUnitOf(l.item)}{l.decisao?" · pedido gerado":""}</small></th>{participants.map(p=>{const offer=l.ofertas.find(o=>o.proposta.id===p.id),mark=quote.indisponiveis?.[p.id]?.[l.item.id];return <td key={p.id}>{p.emRevisao?"Aguardando revisão":estaIndisponivel(quote,p.id,l.item.id)?<><strong>Indisponível</strong>{mark?.motivo&&<small>Motivo: {mark.motivo}</small>}{mark?.origem==="fornecedor"&&<small>Informado pelo fornecedor</small>}</>:offer?<><strong>{money(offer.precoUnit)}</strong><small>{money(offer.total)} no item</small>{l.melhorPropostaId===p.id&&<small>Menor preço</small>}</>:<><span aria-hidden="true">—</span><small>{zeroGravado(p.participante,l.item.id)?"Não ofertado":"Aguardando preço"}</small></>}</td>})}</tr>)}</tbody></table></div><p>O mapa mostra todos os fornecedores da cotação e o preço por unidade de compra, incluindo rateio quando os adicionais estão documentados. Indisponível e traço não entram no menor preço. Confira o custo final abaixo antes de decidir.</p><CostComparison quote={quote} supplierName={supplier}/></TabsContent>
 <TabsContent value="suppliers"><SupplierQuotePanel quote={quote} data={data} canManage={canManage} dispatchCommand={dispatchCommand} currentUser={currentUser}/></TabsContent>
 <TabsContent value="history"><QuotePriceReference data={data} quote={quote} workIds={work?[work.id]:[]} onOpen={onOpenOrder}/></TabsContent>
 <TabsContent value="documents">{documents||<p>Nenhum documento nesta cotação.</p>}<Button variant="secondary" onClick={()=>document.getElementById(`purchase-record-${quote.id}`)?.focus()}>Voltar à cotação</Button></TabsContent>
 </Tabs></section>;
}
