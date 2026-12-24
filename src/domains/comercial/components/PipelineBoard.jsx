import { useRef, useState } from "react";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import { SelectControl } from "../../../design-system/primitives/Select.jsx";
import { contar } from "../../../design-system/copy.js";
import { COM_ETAPAS, comDias } from "../legacy-model.js";
import { SEM_PROXIMA_ACAO, gruposDoPipeline } from "../commercial-overview.js";
import { fmt, fmtDateFull } from "../../../legacy/format.js";
import "./pipeline-board.css";

const TEMPERATURA = { frio:"Frio", morno:"Morno", quente:"Quente" };

function PipelineCard({ lead, owner, onOpen, onMove, busy, now }) {
  const [target, setTarget] = useState(lead.etapa);
  const [moving, setMoving] = useState(false), [error, setError] = useState(""), inFlight = useRef(false);
  const dias = comDias(lead.etapaDesde);
  const atrasada = !!lead.proximaAtividadeEm && Date.parse(lead.proximaAtividadeEm) < now;
  const move = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setMoving(true); setError("");
    try { await onMove(lead, target); } catch { setError("Não foi possível confirmar a mudança. Confira a conexão e tente novamente."); }
    finally { inFlight.current = false; setMoving(false); }
  };
  return <li className="pipeline-board__card" draggable onDragStart={event => event.dataTransfer.setData("leadId", lead.id)}>
    <div className="pipeline-board__card-head">
      <RecordAction onClick={() => onOpen(lead)}>{lead.nome}</RecordAction>
      <span className="pipeline-board__value">{fmt(lead.orcamentoEstimado)}</span>
    </div>
    {lead.servico && <p className="pipeline-board__service">{lead.servico}</p>}
    <dl className="pipeline-board__facts">
      <div><dt>Responsável</dt><dd>{owner || "Não informado"}</dd></div>
      <div><dt>Probabilidade</dt><dd>{Number(lead.probabilidade) || 0}%</dd></div>
      {lead.temperatura && <div><dt>Temperatura</dt><dd>{TEMPERATURA[lead.temperatura] || lead.temperatura}</dd></div>}
      <div><dt>Tempo na etapa</dt><dd data-tone={dias >= 5 ? "warning" : undefined}>Há {contar(dias, "dia", "dias")}</dd></div>
      <div className="pipeline-board__fact--wide"><dt>Próxima ação</dt><dd data-tone={atrasada ? "danger" : undefined}>
        {atrasada && "Atrasada: "}{lead.proximaAtividade || SEM_PROXIMA_ACAO}{lead.proximaAtividadeEm ? ` · ${fmtDateFull(lead.proximaAtividadeEm.slice(0, 10))}` : ""}
      </dd></div>
    </dl>
    <div className="pipeline-board__move">
      <SelectControl aria-label={`Nova etapa de ${lead.nome}`} value={target} disabled={busy || moving} onChange={event => setTarget(event.target.value)}>
        {COM_ETAPAS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectControl>
      <Button variant="secondary" size="sm" disabled={busy || moving || target === lead.etapa} onClick={move}>{moving ? "Movendo…" : "Mover"}</Button>
    </div>
    {error && <p role="alert" className="pipeline-board__error">{error}</p>}
  </li>;
}

/**
 * Quadro do Pipeline: as etapas seguem da esquerda para a direita, agrupadas
 * nas mesmas seis fases do painel do Comercial (gruposDoPipeline). Rola na
 * horizontal dentro da própria região; cada cartão move de etapa por botão
 * (teclado e toque) e continua aceitando arrastar e soltar.
 */
export function PipelineBoard({ leads, users = [], onOpen, onMove, busy = false, onStageSummary, now = Date.now() }) {
  const grupos = gruposDoPipeline(leads, { incluirEncerradas:true });
  const owner = id => users.find(user => user.id === id)?.nome;
  const leadById = id => leads.find(lead => lead.id === id);
  return <div className="pipeline-board" role="region" aria-label="Quadro do Pipeline por fase e etapa" tabIndex={0}>
    {grupos.map(grupo => <section key={grupo.id} className="pipeline-board__group" aria-labelledby={`pipeline-fase-${grupo.id}`}>
      <header className="pipeline-board__group-head">
        <h2 id={`pipeline-fase-${grupo.id}`}>{grupo.label}</h2>
        <p>{contar(grupo.etapas.length, "etapa", "etapas")} · {contar(grupo.qtd, "oportunidade", "oportunidades")}{grupo.valor > 0 ? ` · ${fmt(grupo.valor)}` : ""}</p>
      </header>
      <div className="pipeline-board__columns">
        {grupo.etapas.map(etapa => <div key={etapa.id} className="pipeline-board__column" data-empty={!etapa.qtd || undefined}
          onDragOver={event => event.preventDefault()}
          onDrop={event => { const lead = leadById(event.dataTransfer.getData("leadId")); if (lead) onMove(lead, etapa.id); }}>
          <div className="pipeline-board__column-head">
            <h3>{etapa.label}</h3>
            {onStageSummary && etapa.qtd > 0
              ? <RecordAction aria-label={`Resumo de ${etapa.label}: ${contar(etapa.qtd, "oportunidade", "oportunidades")}`} onClick={() => onStageSummary({ label:etapa.label, leads:etapa.leads })}>{etapa.qtd}</RecordAction>
              : <span aria-label={contar(etapa.qtd, "oportunidade", "oportunidades")}>{etapa.qtd}</span>}
          </div>
          {etapa.valor > 0 && <p className="pipeline-board__column-sum">{fmt(etapa.valor)}</p>}
          {etapa.qtd
            ? <ul>{etapa.leads.map(lead => <PipelineCard key={`${lead.id}:${lead.etapa}`} lead={lead} owner={owner(lead.responsavelId)} onOpen={onOpen} onMove={onMove} busy={busy} now={now}/>)}</ul>
            : <p className="pipeline-board__empty">Nenhuma oportunidade</p>}
        </div>)}
      </div>
    </section>)}
  </div>;
}
