import { contar } from "../../../design-system/copy.js";
import {activeCompany,companyIsolationActive} from '../../../lib/company-scope.js';
import {useState} from "react";
import {Button} from "../../../design-system/primitives/Button";
import {Input} from "../../../design-system/primitives/Input";
import {gerarLinkRespostaCotacao} from "../../../api";
import {OPERATIONAL_COMMAND} from "../../sync/operational-commands";
import {participantesDaCotacao,responseItems,quoteResponseOpen} from "../supplier-quote-response";
import {SUPPLIER_RESPONSE_LABELS} from "../quote-review";
import "./supplier-quote.css";
import QuoteDispatchPanel,{QuoteDispatchHistory} from "./QuoteDispatchPanel";
const money=v=>Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
// Em branco (a informar) e zero (não fornece) não são preço de R$ 0,00.
const precoOfertado=(v,unidade)=>v==null||v===""?"Preço a informar":Number(v)>0?`${money(v)} / ${unidade}`:"Não fornece este item";
export default function SupplierQuotePanel({quote,data,canManage,dispatchCommand,currentUser}){
 const [links,setLinks]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(""),[aviso,setAviso]=useState(""),[reasons,setReasons]=useState({});
 const nomeItem=i=>i?.descricaoRef||(data.materiais||[]).find(m=>m.id===i?.materialId)?.descricao||"Material";
 const supplier=id=>(data.fornecedores||[]).find(f=>f.id===id)?.nome||"Fornecedor";
 const generate=async p=>{setBusy(true);setError("");try{const r=await gerarLinkRespostaCotacao(quote.id,p.id);if(!r.ok)throw Error(r.error||"Não foi possível gerar o link.");setLinks(old=>({...old,[p.id]:{url:`${window.location.origin}/responder-cotacao${companyIsolationActive()?`?empresa=${activeCompany()}`:''}#${r.token}`,expires:r.expiraEm}}));}catch(e){setError(e.message)}finally{setBusy(false)}};
 // Diz o que a resposta aceita não mudou, para ninguém decidir com um total que não viu.
 const avisoDaRevisao=(r,summary)=>{
  const itens=r.itens||responseItems(quote),nomes=ids=>ids.map(id=>nomeItem(itens.find(i=>i.id===id))).join(", ");
  const mantidos=summary?.itensMantidosIndisponiveis||[],anteriores=summary?.itensComPrecoAnterior||[];
  if(!mantidos.length&&!anteriores.length)return "";
  return ["Resposta aceita.",
   mantidos.length&&`${contar(mantidos.length,"item continua indisponível","itens continuam indisponíveis")} por marcação de Compras, mesmo com preço na resposta: ${nomes(mantidos)}. Para usar o preço, desfaça a marca no mapa.`,
   anteriores.length&&`${contar(anteriores.length,"item veio em branco e ficou","itens vieram em branco e ficaram")} com o preço anterior: ${nomes(anteriores)}. Confirme com o fornecedor antes de decidir.`,
   summary.totalNoMapa!=null&&`Total respondido: ${money(summary.totalRespondido)}. Total no mapa: ${money(summary.totalNoMapa)}, com os mesmos encargos e desconto.`,
  ].filter(Boolean).join(" ");
 };
 const review=async(r,decision)=>{setBusy(true);setError("");setAviso("");try{if(!dispatchCommand)throw Error("A revisão exige conexão com o servidor.");const result=await dispatchCommand(()=>({type:OPERATIONAL_COMMAND.QUOTE_SUPPLIER_RESPONSE_REVIEWED,idempotencyKey:`supplier-review-${crypto.randomUUID()}`,expectedVersion:Number(quote.version||0),actorId:currentUser.id,actorRole:currentUser.role,actorName:currentUser.nome,payload:{quoteId:quote.id,responseId:r.id,decision,reason:reasons[r.id]||""}}));if(!result?.ok)throw Error(result?.reason||"A revisão não foi confirmada.");setAviso(avisoDaRevisao(r,result.summary));}catch(e){setError(e.message)}finally{setBusy(false)}};
 return <section className="supplier-quote-panel" aria-label="Respostas de fornecedores"><h3>Portal de resposta dos fornecedores</h3><p>Links individuais válidos por sete dias. O fornecedor não vê propostas concorrentes. Aceitar a resposta apenas atualiza o mapa; a aprovação da compra continua nas alçadas existentes.</p>
 {error&&<p role="alert">{error}</p>}
 {aviso&&<p role="status">{aviso}</p>}
 {participantesDaCotacao(quote).map(p=><QuoteDispatchPanel key={p.id} quote={quote} proposal={p} supplier={(data.fornecedores||[]).find(f=>f.id===p.fornecedorId)} canManage={canManage} dispatchCommand={dispatchCommand} currentUser={currentUser}/>)}
 <QuoteDispatchHistory quote={quote} data={data}/>
 {canManage&&quoteResponseOpen(quote)&&participantesDaCotacao(quote).map(p=><div key={p.id}><Button variant="secondary" disabled={busy} onClick={()=>generate(p)}>Gerar link de cotação · {supplier(p.fornecedorId)}</Button>{links[p.id]&&<><Input label={`Link para ${supplier(p.fornecedorId)}`} readOnly value={links[p.id].url}/><p>Validade: {new Date(links[p.id].expires).toLocaleString("pt-BR")}. Copie e envie ao fornecedor pelo canal escolhido.</p></>}</div>)}
 {!(quote.respostasFornecedor||[]).length&&<p>Nenhuma resposta recebida pelo portal.</p>}
 {(quote.respostasFornecedor||[]).map(r=><article key={r.id}><h4>{supplier(r.fornecedorId)} · {SUPPLIER_RESPONSE_LABELS[r.status]||r.status}</h4><p>{r.nome} · {new Date(r.recebidaEm).toLocaleString("pt-BR")} · entrega em {contar(r.offer.prazoDias,"dia","dias")}</p><ul>{(r.itens||responseItems(quote)).map(i=><li key={i.id}>{nomeItem(i)} · {precoOfertado(r.offer.precos?.[i.id],i.unidadeCompra||i.unidadeRef||"unidade")}</li>)}</ul><p>Frete: {money(r.offer.custoFinal.frete)} · Desconto: {money(r.offer.custoFinal.desconto)} · Impostos adicionais: {money(r.offer.custoFinal.impostos)} · Despesas: {money(r.offer.custoFinal.despesas)}</p><p>Total ofertado: <strong>{money(r.total)}</strong></p><p>Pagamento: {r.offer.condicoesPagamento}</p>{r.offer.obs&&<p>{r.offer.obs}</p>}{r.offer.documentos.map(d=><p key={d.id}><a href={d.url} target="_blank" rel="noopener noreferrer">{d.nome}</a></p>)}
 {r.status==="pendente"&&canManage&&<><Input label={`Motivo da revisão · ${supplier(r.fornecedorId)}`} description="Informe ao menos 3 caracteres para aceitar ou rejeitar." value={reasons[r.id]||""} onChange={e=>setReasons(old=>({...old,[r.id]:e.target.value}))}/><div className="supplier-quote-actions"><Button disabled={busy||!(reasons[r.id]?.trim().length>=3)} onClick={()=>review(r,"aceita")}>Aceitar resposta no mapa</Button><Button variant="secondary" disabled={busy||!(reasons[r.id]?.trim().length>=3)} onClick={()=>review(r,"rejeitada")}>Rejeitar resposta</Button></div></>}
 {r.revisadaEm&&<p>Revisão: {r.revisadaPor||r.revisadaPorId} · {r.motivo}</p>}</article>)}
 </section>;
}
