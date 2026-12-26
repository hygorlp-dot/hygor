import {PageHeader} from "../../design-system/patterns/PageHeader.jsx";
import {portalDate,portalMoney,portalPercent,portalDaysLate} from "../format.js";
import {contar} from "../../design-system/copy.js";
import {ClientContractSummary} from "../components/ClientContractSummary.jsx";
import {ClientStatementActions} from "../components/ClientStatementActions.jsx";
import {Badge} from "../../design-system/primitives/Badge.jsx";
import {Button} from "../../design-system/primitives/Button.jsx";
import "../styles/portal.css";
export function ClientDashboard({data,permissions={},onNavigate}){
 const project=data.project||{},progress=project.progress==null?null:Math.max(0,Math.min(100,Number(project.progress)||0));
 // Prazo vencido em relação à data da posição publicada, não ao relógio do aparelho.
 const late=progress===100?0:portalDaysLate(project.estimatedCompletion,project.lastUpdate);
 const cost=permissions.viewCosts&&data.costSummaries?.[0]?.available?data.costSummaries[0]:null;
 const paid=permissions.viewFinancial?data.financialSummary?.[0]?.paid:null,cash=permissions.viewProjectCash?data.projectCashSummary?.[0]?.balance:null;
 return <section className="arcd-client-dashboard"><PageHeader headingLevel={2} title="Acompanhamento da obra" description="Veja a evolução da obra e acompanhe os registros da equipe."/>
 <section className="arcd-client-progress"><h3>Avanço físico</h3><strong>{progress===null?"Avanço ainda não informado":portalPercent(progress)}</strong>{progress!==null&&<div role="progressbar" aria-label="Avanço físico da obra" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style={{width:`${progress}%`}}/></div>}{project.progressSource?.startsWith("cronograma")&&<p>Estimativa pelo cronograma; ainda sem medição confirmada.</p>}<p>{project.currentPhase||"Fase ainda não informada"}</p><p>Previsão de término: {portalDate(project.estimatedCompletion,"A confirmar")}</p>{late>0&&<Badge tone="warning">{`Prazo previsto vencido há ${contar(late,"dia","dias")}`}</Badge>}<p>Dados atualizados em {portalDate(project.lastUpdate)}</p>
 {(permissions.viewMedia||permissions.viewWeeklyUpdates)&&<div className="arcd-client-actions"><Button variant="secondary" onClick={()=>onNavigate?.("photos")}>Ver diário e fotos</Button></div>}</section>
 {permissions.viewFinancial&&<ClientContractSummary position={data.contractPositions?.[0]} onViewContract={()=>onNavigate?.("financial")}/>}
 {permissions.downloadDocuments&&permissions.viewCosts&&<ClientStatementActions compact projectId={project.id}/>}
 {data.weeklyUpdates?.[0]&&<section className="arcd-client-weekly"><h3>Última atualização da equipe</h3><p>{data.weeklyUpdates[0].summary}</p></section>}
 {(cost||paid!=null||cash!=null)&&<section className="arcd-client-financial-grid" aria-label="Valores da obra">
  {cost&&<article><span>Custo da obra</span><strong>{portalMoney(cost.recognized)}</strong><small>O que a obra já consumiu até {portalDate(cost.asOf)}, pago ou não. Inclui mão de obra: <b>{portalMoney(cost.laborToDate)}</b> e benefícios: {portalMoney(cost.laborBenefitsToDate)}.</small></article>}
  {paid!=null&&<article><span>Você pagou à construtora</span><strong>{portalMoney(paid)}</strong><small>Parcelas do contrato já pagas.</small></article>}
  {cash!=null&&<article><span>Saldo do caixa da obra</span><strong>{portalMoney(cash)}</strong><small>Entradas menos saídas do caixa da obra.</small></article>}
 </section>}
 </section>;
}
