import { useEffect, useRef, useState } from "react";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import { SelectControl } from "../../../design-system/primitives/Select.jsx";
import { TaskDisclosure } from "../../../design-system/patterns/TaskDisclosure.jsx";
import { contar } from "../../../design-system/copy.js";
import { COM_ETAPAS, comDias } from "../legacy-model.js";
import { SEM_PROXIMA_ACAO, gruposDoPipeline, nomeDaEtapa } from "../commercial-overview.js";
import { fmt, fmtDateFull } from "../../../legacy/format.js";
import { Alert } from "../../../components/ui/alert.jsx";
import { useScrollEdges } from "../../../hooks/useScrollEdges.js";
import "./pipeline-board.css";

const TEMPERATURA = { frio:"Frio", morno:"Morno", quente:"Quente" };

// Agrupa etapas vizinhas pela presença de oportunidades, sem mudar a ordem da jornada.
const trechos = etapas => etapas.reduce((lista, etapa) => {
  const vazio = !etapa.qtd, ultimo = lista.at(-1);
  if (ultimo && ultimo.vazio === vazio) ultimo.etapas.push(etapa);
  else lista.push({ vazio, etapas:[etapa] });
  return lista;
}, []);

function PipelineCard({ lead, owner, onOpen, onMove, busy, now, focusOnMount }) {
  const [target, setTarget] = useState(COM_ETAPAS.some(([etapa]) => etapa === lead.etapa) ? lead.etapa : "");
  const [moving, setMoving] = useState(false), [error, setError] = useState(""), inFlight = useRef(false);
  const nameRef = useRef(null);
  // Depois de "Mover", o cartão nasce na coluna de destino: o foco volta para ele.
  useEffect(() => { if (focusOnMount) nameRef.current?.focus(); }, [focusOnMount]);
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
      <RecordAction ref={nameRef} onClick={() => onOpen(lead)}>{lead.nome}</RecordAction>
      <span className="pipeline-board__value">{fmt(lead.orcamentoEstimado)}</span>
    </div>
    {lead.servico && <p className="pipeline-board__service">{lead.servico}</p>}
    <dl className="pipeline-board__facts">
      <div><dt>Responsável</dt><dd>{owner || "Não informado"}</dd></div>
      <div><dt>Probabilidade</dt><dd>{Number(lead.probabilidade) || 0}%{lead.temperatura && ` · ${TEMPERATURA[lead.temperatura] || lead.temperatura}`}</dd></div>
      <div><dt>Tempo na etapa</dt><dd data-tone={dias >= 5 ? "warning" : undefined}>{dias ? `Há ${contar(dias, "dia", "dias")}` : "Hoje"}</dd></div>
      <div className="pipeline-board__fact--wide"><dt>Próxima ação</dt><dd data-tone={atrasada ? "danger" : undefined}>
        {atrasada && "Atrasada: "}{lead.proximaAtividade || (lead.proximaAtividadeEm ? "sem descrição" : SEM_PROXIMA_ACAO)}{lead.proximaAtividadeEm ? ` · ${fmtDateFull(lead.proximaAtividadeEm.slice(0, 10))}` : ""}
      </dd></div>
    </dl>
    <TaskDisclosure summary="Mover etapa"><div className="pipeline-board__move">
      <SelectControl aria-label={`Nova etapa de ${lead.nome}`} value={target} disabled={busy || moving} onChange={event => setTarget(event.target.value)}>
        {!target && <option value="" disabled>Escolha uma etapa</option>}
        {COM_ETAPAS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectControl>
      <Button variant="secondary" size="sm" disabled={busy || moving || !target || target === lead.etapa} onClick={move}>{moving ? "Movendo…" : "Mover"}</Button>
    </div></TaskDisclosure>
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
  const [alvo, setAlvo] = useState(""), [moved, setMoved] = useState(null), [aviso, setAviso] = useState(""), moving = useRef(false);
  // Mesma guarda para o botão e para arrastar: nada acontece com gravação em
  // andamento nem quando a etapa de destino é a atual (não grava histórico à toa).
  const mover = async (lead, etapa) => {
    if (busy || moving.current || !lead || etapa === lead.etapa) return false;
    moving.current = true;
    try {
      const ok = await onMove(lead, etapa);
      if (ok) { setMoved({ id: lead.id, etapa }); setAviso(`${lead.nome} movido para ${nomeDaEtapa(etapa)}.`); }
      return ok;
    } finally { moving.current = false; }
  };
  const grupos = gruposDoPipeline(leads, { incluirEncerradas:true });
  const owner = id => users.find(user => user.id === id)?.nome;
  const leadById = id => leads.find(lead => lead.id === id);
  const comLeads = grupos.filter(grupo => grupo.qtd);
  // Bordas esmaecidas só do lado em que ainda há fase escondida (mesmo padrão das abas de fluxo).
  const quadro = useRef(null);
  useScrollEdges(quadro, [grupos.map(grupo => `${grupo.id}:${grupo.etapas.map(etapa => etapa.qtd).join(",")}`).join("|")]);
  const coluna = etapa => <div key={etapa.id} className="pipeline-board__column" title={etapa.qtd ? undefined : `${etapa.label}: nenhuma oportunidade`} data-empty={!etapa.qtd || undefined} data-drop={alvo === etapa.id && alvo ? true : undefined}
    onDragOver={event => { if (!etapa.id) return; event.preventDefault(); if (alvo !== etapa.id) setAlvo(etapa.id); }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setAlvo(""); }}
    onDrop={event => { event.preventDefault(); setAlvo(""); if (etapa.id) mover(leadById(event.dataTransfer.getData("leadId")), etapa.id); }}>
    <div className="pipeline-board__column-head">
      <h3>{etapa.label}</h3>
      {onStageSummary && etapa.qtd > 0
        ? <RecordAction aria-label={`Resumo de ${etapa.label}: ${contar(etapa.qtd, "oportunidade", "oportunidades")}`} onClick={() => onStageSummary({ label:etapa.label, leads:etapa.leads })}>{etapa.qtd}</RecordAction>
        : <span aria-label={contar(etapa.qtd, "oportunidade", "oportunidades")}>{etapa.qtd}</span>}
    </div>
    {etapa.valor > 0 && <p className="pipeline-board__column-sum">{fmt(etapa.valor)}</p>}
    {etapa.qtd > 0 && <ul>{etapa.leads.map(lead => <PipelineCard key={`${lead.id}:${lead.etapa}`} lead={lead} owner={owner(lead.responsavelId)} onOpen={onOpen} onMove={mover} busy={busy} now={now} focusOnMount={moved?.id === lead.id && moved?.etapa === lead.etapa}/>)}</ul>}
  </div>;
  return <>{comLeads.length > 1 && <nav className="pipeline-board__jump" aria-label="Ir para a fase">{comLeads.map(grupo => <Button key={grupo.id} variant="secondary" size="sm" onClick={() => document.getElementById(`pipeline-fase-${grupo.id}`)?.closest("section").scrollIntoView({ inline:"start", block:"nearest" })}>{grupo.label} ({grupo.qtd})</Button>)}</nav>}
    <div role="status" className={aviso ? undefined : "sr-only"}>{aviso && <Alert role="none">{aviso}</Alert>}</div><div ref={quadro} className="pipeline-board mrc-scroll-edges" role="region" aria-label="Quadro do Pipeline por fase e etapa" tabIndex={0}>
    {grupos.map(grupo => <section key={grupo.id} className="pipeline-board__group" aria-labelledby={`pipeline-fase-${grupo.id}`}>
      <header className="pipeline-board__group-head">
        <h2 id={`pipeline-fase-${grupo.id}`}>{grupo.label}</h2>
        <p>{contar(grupo.etapas.length, "etapa", "etapas")} · {contar(grupo.qtd, "oportunidade", "oportunidades")}{grupo.valor > 0 ? ` · ${fmt(grupo.valor)}` : ""}</p>
      </header>
      <div className="pipeline-board__columns">
        {/* Etapas vazias seguidas ficam recolhidas numa faixa, com o nome na horizontal e na ordem da
            jornada; cada uma continua recebendo o cartão solto. */}
        {trechos(grupo.etapas).map(trecho => trecho.vazio
          ? <div key={`vazias-${trecho.etapas[0].id}`} className="pipeline-board__empty" role="group" aria-label={`Etapas sem oportunidade: ${trecho.etapas.map(etapa => etapa.label).join(", ")}`}>{trecho.etapas.map(coluna)}</div>
          : trecho.etapas.map(coluna))}
      </div>
    </section>)}
  </div></>;
}
