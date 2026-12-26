import {portalDate,portalPercent,portalPeriod} from "../format.js";
import {Button} from "../../design-system/primitives/Button.jsx";
import "../styles/portal.css";

const percent = value => Math.max(0, Math.min(100, Number(value || 0)));
const date = value => portalDate(value,"A confirmar");

function WeeklyCard({ update }) {
  return <article className="arcd-client-record">
    <p className="arcd-client-record__eyebrow">{!update.period?"Atualização":/^\d{4}-\d{2}-\d{2}$/.test(update.period)?portalDate(update.period):portalPeriod(update.period)}</p>
    <h3>{update.summary || "A equipe ainda não publicou um resumo."}</h3>
    {update.completed?.length > 0 && <p><b>Concluído:</b> {update.completed.join(" · ")}</p>}
    {update.inProgress?.length > 0 && <p><b>Em andamento:</b> {update.inProgress.join(" · ")}</p>}
    {update.nextSteps?.length > 0 && <p><b>Próximo:</b> {update.nextSteps.join(" · ")}</p>}
  </article>;
}

export function ClientProgressPage({ data = {}, onOpenDiary }) {
  const timeline = data.timeline || [];
  // Com acesso ao Diário, ficam os três relatos mais recentes e o atalho para os demais.
  const updates = (data.weeklyUpdates || []).slice(0, onOpenDiary ? 3 : undefined);
  return <div className="arcd-client-page">
    <header className="arcd-client-page__header"><p>Obra</p><h2>Avanço físico</h2><span>O cronograma abaixo mostra somente marcos compartilhados pela equipe.</span></header>
    <section className="arcd-client-section"><h2>Linha do tempo</h2>{timeline.length ? <div className="arcd-client-timeline">{timeline.map(item => <article className="arcd-client-record" key={item.id}><div className="arcd-client-record__heading"><div><p className="arcd-client-record__eyebrow">{item.status || "Em atualização"}</p><h3>{item.phase || "Etapa da obra"}</h3></div><b>{portalPercent(percent(item.progress))}</b></div><div className="arcd-client-progressbar" aria-label={`${portalPercent(percent(item.progress))} concluído`} role="progressbar" aria-valuenow={percent(item.progress)} aria-valuemin="0" aria-valuemax="100"><i style={{ width:`${percent(item.progress)}%` }} /></div><p>Planejado: {date(item.plannedStart)} — {date(item.plannedEnd)}</p>{item.actualStart && <p>Iniciado em: {date(item.actualStart)}</p>}{item.variance && <p>{item.variance}</p>}{item.justification && <p>{item.justification}</p>}</article>)}</div> : <p className="arcd-client-muted">Ainda não há marcos publicados para esta obra.</p>}</section>
    <section className="arcd-client-section"><h2>Atualizações da equipe</h2>{updates.length ? <><div className="arcd-client-stack">{updates.map(update => <WeeklyCard key={update.id} update={update} />)}</div>{onOpenDiary && <div className="arcd-client-actions"><Button variant="secondary" onClick={onOpenDiary}>Ver diário da obra</Button></div>}</> : <p className="arcd-client-muted">A próxima atualização será publicada pela equipe responsável.</p>}</section>

  </div>;
}
