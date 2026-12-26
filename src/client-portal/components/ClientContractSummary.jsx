import {portalMoney,portalDate,portalPercent,portalDaysLate,PORTAL_FINANCE_CONTACT} from "../format.js";
import {contar} from "../../design-system/copy.js";
import {Badge} from "../../design-system/primitives/Badge.jsx";
import {Button} from "../../design-system/primitives/Button.jsx";
// Os dois percentuais de uma medição, com o mesmo rótulo no Início e no Financeiro.
export const measurementShare=(period,accumulated)=>[period!=null&&`Esta medição: ${portalPercent(period)} do contrato`,accumulated!=null&&`Acumulado até ela: ${portalPercent(accumulated)}`].filter(Boolean).join(" · ");
export function ClientContractSummary({position,onViewContract}){
  if(!position)return <p className="arcd-client-muted">A equipe ainda não liberou a posição do contrato e das cobranças.</p>;
  const next=position.openInstallments?.[0];
  const due=(position.openInstallments||[]).filter(item=>item.dueDate===next?.dueDate);
  const sum=key=>due.reduce((total,item)=>total+item[key],0);
  const late=next&&sum("balance")>0?portalDaysLate(next.dueDate,position.asOf):0;
  const share=due.length===1&&measurementShare(next.periodPercentage,next.accumulatedPercentage);
  const when=portalDate(next?.dueDate,"");
  return <section className="arcd-client-stack" aria-label="Contrato e cobrança do período"><h3>Pagamentos do contrato</h3><div className="arcd-client-financial-grid">
    <article data-late={late?"true":undefined}><span>{late?"Você tem um pagamento vencido":"Você tem a pagar"}</span>{late>0&&<Badge tone="danger">{`Vencido há ${contar(late,"dia","dias")}`}</Badge>}<strong>{next?portalMoney(sum("balance")):"Nada a pagar agora"}</strong><small>{next?`${next.description} · ${late?`venceu em ${when}`:when?`vence em ${when}`:"vencimento a confirmar"}`:"A equipe avisa quando emitir a próxima cobrança."}</small>{next&&<><small>Valor da cobrança {portalMoney(sum("amount"))} · você pagou {portalMoney(sum("paid"))}{share&&` · ${share}`}</small><small>Dúvidas sobre o pagamento: {PORTAL_FINANCE_CONTACT}.</small></>}{onViewContract&&<Button variant="secondary" onClick={onViewContract}>Ver contrato e pagamentos</Button>}</article>
    <article><span>Percentual acumulado do contrato</span><strong>{position.accumulatedPercentage===null?(position.measurementKind==="valor"?"Contrato por valor":"Aguardando medição"):portalPercent(position.accumulatedPercentage)}</strong><small>Valor correspondente: {portalMoney(position.accumulatedAmount)}</small><p>{position.measurementKind==="valor"?"As medições cadastradas são por valor, sem percentual acumulado informado.":"Percentual das medições emitidas do contrato. É diferente do avanço físico da obra."}</p></article>
  </div><p className="arcd-client-muted">Contrato vigente: {portalMoney(position.contractCurrent)} · posição em {portalDate(position.asOf)}.</p></section>;
}
