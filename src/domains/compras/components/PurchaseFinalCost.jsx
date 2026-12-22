import { Inp } from "../../../legacy/ui.jsx";
import { fmt } from "../../../legacy/format.js";
import { CAMPOS_CUSTO_FINAL, custoFinalDaProposta } from "../final-cost";
import "./purchase-dossier.css";
import { contar } from "../../../design-system/copy.js";
import { menoresCustosFinais, participantesVisiveis, ROTULOS_ESTADO_PARTICIPANTE } from "../quote-participants.js";
import {OrderTermsFields} from "./OrderConditions";

export function CommercialTerms({proposal,onChange,disabled=false}){
  return <fieldset disabled={disabled} className="purchase-commercial-terms"><legend>Custo final da proposta</legend>
    <p>Valores em reais para todos os itens cotados. Informe 0 se não houver cobrança. Impostos já incluídos no preço não devem ser repetidos.</p>
    {Object.entries(CAMPOS_CUSTO_FINAL).map(([key,label])=><Inp key={key} label={`${label} (R$)`} type="number" value={proposal.custoFinal?.[key]??""} onChange={value=>onChange("custoFinal",{...(proposal.custoFinal||{}),[key]:value})} placeholder="Não informado"/>)}
    <Inp label="Condições de pagamento" value={proposal.condicoesPagamento||""} onChange={value=>onChange("condicoesPagamento",value)} placeholder="Ex.: 30/60 dias, sem juros"/>
    <OrderTermsFields value={proposal} onChange={onChange} includePayment={false}/>
  </fieldset>;
}

// Mostra todos os participantes visíveis. Só propostas aptas (sem revisão
// pendente e com preço) entram no custo e no destaque; os demais aparecem com
// o estado por extenso e traço nas colunas que não se aplicam.
const Dash=({label})=><><span aria-hidden="true">—</span><span className="sr-only">{label}</span></>;
export function CostComparison({quote,supplierName}){
  const participants=participantesVisiveis(quote);
  const rows=participants.map(p=>{const compared=!p.emRevisao&&p.contagens.ofertados>0;return {p,proposal:p.participante,compared,...(compared?custoFinalDaProposta(quote,p.participante):{})};});
  const cheapest=menoresCustosFinais(quote);
  return <section className="purchase-cost-comparison"><h3>Comparativo de custo final</h3>
    <p>Frete, desconto e despesas entram no custo dos itens por rateio proporcional. Itens indisponíveis ficam fora do subtotal e do rateio. Proposta com adicionais é comprada inteira; a tabela mostra o valor dela. No saldo da cotação, o frete entra inteiro e os demais custos na proporção dos itens. Só propostas completas para a mesma cesta recebem destaque.</p>
    {!rows.length&&<p>Nenhuma proposta cadastrada para comparar.</p>}
    <div className="purchase-cost-scroll" role="region" aria-label="Valores das propostas" tabIndex={0}><table className="arcd-data-table__table"><thead><tr><th scope="col">Fornecedor</th><th scope="col">Itens</th><th scope="col">Frete</th><th scope="col">Desconto</th><th scope="col">Impostos adicionais</th><th scope="col">Despesas</th><th scope="col">Custo final</th><th scope="col">Entrega / pagamento</th></tr></thead><tbody>
      {rows.map(r=><tr key={r.p.id}><th scope="row">{supplierName(r.proposal.fornecedorId)}<small>{ROTULOS_ESTADO_PARTICIPANTE[r.p.estado]||"Sem estado"} · {contar(r.p.contagens.ofertados,"item ofertado","itens ofertados")}{r.p.contagens.indisponiveis?` · ${contar(r.p.contagens.indisponiveis,"indisponível","indisponíveis")}`:""}</small></th>
        {!r.compared?<><td data-label="Itens">{r.p.emRevisao?"Aguardando revisão":<Dash label="Sem oferta"/>}</td>{Object.keys(CAMPOS_CUSTO_FINAL).map(key=><td key={key} data-label={CAMPOS_CUSTO_FINAL[key]}><Dash label="Não se aplica"/></td>)}<td className="purchase-cost-total" data-label="Custo final"><Dash label="Não se aplica"/></td></>
        :<><td data-label="Itens">{fmt(r.subtotal)}{!r.coberturaCompleta&&<small>Cesta incompleta</small>}</td>
        {Object.keys(CAMPOS_CUSTO_FINAL).map(key=><td key={key} data-label={CAMPOS_CUSTO_FINAL[key]}>{r.missing.includes(key)?"Não informado":r.invalid.includes(key)?"Valor inválido":fmt(Number(r.proposal.custoFinal[key]))}</td>)}
        <td className="purchase-cost-total" data-label="Custo final"><strong>{r.complete?fmt(r.total):"A revisar"}</strong>{cheapest.has(r.p.id)&&<small>Menor custo final</small>}</td></>}
        <td data-label="Entrega / pagamento">{!r.compared&&!r.p.emRevisao&&!r.proposal.prazoDias&&!r.proposal.condicoesPagamento?<Dash label="Não se aplica"/>:<>{r.proposal.prazoDias==null||r.proposal.prazoDias===""?"Prazo não informado":contar(Number(r.proposal.prazoDias),"dia","dias")}<small>{r.proposal.condicoesPagamento||"Pagamento não informado"}</small></>}</td></tr>)}
    </tbody></table></div>
  </section>;
}
