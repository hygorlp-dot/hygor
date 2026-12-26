import { useEffect, useRef, useState } from "react";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import { SelectControl } from "../../../design-system/primitives/Select.jsx";
import { TaskDisclosure } from "../../../design-system/patterns/TaskDisclosure.jsx";
import { contar } from "../../../design-system/copy.js";
import { COM_ETAPAS, comDias } from "../legacy-model.js";
import { ETAPAS_FORA_DO_PAINEL, ETAPA_ANTIGA, SEM_PROXIMA_ACAO, gruposDoPipeline, nomeDaEtapa } from "../commercial-overview.js";
import { fmt, fmtDateFull } from "../../../legacy/format.js";
import { Alert } from "../../../components/ui/alert.jsx";
import { useScrollEdges } from "../../../hooks/useScrollEdges.js";
import "./pipeline-board.css";

/**
 * Mudança de etapa comum ao quadro e à lista: nada acontece com gravação em andamento
 * nem quando a etapa de destino é a atual. O aviso oferece Desfazer, que é a mesma
 * mudança no sentido contrário, enquanto o lead continuar na etapa para onde foi.
 */
export function useMoverLead(leads, onMove, busy) {
  const [moved, setMoved] = useState(null), moving = useRef(false);
  const mover = async (lead, etapa, voltando) => {
    if (busy || moving.current || !lead || etapa === lead.etapa) return false;
    moving.current = true;
    try {
      const ok = await onMove(lead, etapa);
      const semVolta = voltando === true || nomeDaEtapa(lead.etapa) === ETAPA_ANTIGA || [lead.etapa, etapa].some(id => ETAPAS_FORA_DO_PAINEL.includes(id));
      if (ok) setMoved({ id:lead.id, etapa, de:semVolta ? "" : lead.etapa, texto:`${lead.nome} movido para ${nomeDaEtapa(etapa)}.` });
      return ok;
    } finally { moving.current = false; }
  };
  const atual = moved?.de && leads.find(lead => lead.id === moved.id && lead.etapa === moved.etapa);
  const aviso = <div className={moved ? "pipeline-board__notice" : "sr-only"}>
    <div role="status">{moved && <Alert role="none">{moved.texto}</Alert>}</div>
    {atual && <Button variant="secondary" size="sm" disabled={busy} onClick={() => mover(atual, moved.de, true).catch(() => {})}>Desfazer</Button>}
  </div>;
  return { mover, moved, aviso };
}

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
    try { await onMove(lead, target); } catch { setError("Não foi possível confirmar a mudança. Confira a conexão e tente de novo."); }
    finally { inFlight.current = false; setMoving(false); }
  };
  return <li className="pipeline-board__card" draggable onDragStart={event => event.dataTransfer.setData("leadId", lead.id)}>
    <div className="pipeline-board__card-head">
      <RecordAction ref={nameRef} onClick={() => onOpen(lead)}>{lead.nome}</RecordAction>
      <span className="pipeline-board__value">{fmt(lead.orcamentoEstimado)}</span>
    </div>
    <p>{[lead.servico, owner || "Sem responsável"].filter(Boolean).join(" · ")}</p>
    <p data-tone={atrasada ? "danger" : undefined}>{atrasada && "Atrasada: "}{lead.proximaAtividade || (lead.proximaAtividadeEm ? "sem descrição" : SEM_PROXIMA_ACAO)}{lead.proximaAtividadeEm ? ` · ${fmtDateFull(lead.proximaAtividadeEm.slice(0, 10))}` : ""}</p>
    {dias >= 5 && <p data-tone="warning">Há {contar(dias, "dia", "dias")} nesta etapa</p>}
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
 * nas mesmas seis fases do painel do Comercial (gruposDoPipeline). As fases sem
 * oportunidade ficam recolhidas no fim e se abrem quando um cartão é arrastado até elas. Rola na horizontal dentro da própria região;
 * cada cartão move de etapa por botão (teclado e toque) e continua aceitando
 * arrastar e soltar. `fase` mostra só a fase escolhida no filtro.
 */
export function PipelineBoard({ leads, users = [], onOpen, onMove, busy = false, onStageSummary, fase = "", now = Date.now() }) {
  const [alvo, setAlvo] = useState("");
  const { mover, moved, aviso } = useMoverLead(leads, onMove, busy);
  const grupos = gruposDoPipeline(leads, { incluirEncerradas:true }).filter(grupo => !fase || (grupo.id === fase && grupo.qtd));
  const owner = id => users.find(user => user.id === id)?.nome;
  const leadById = id => leads.find(lead => lead.id === id);
  const comLeads = grupos.filter(grupo => grupo.qtd), semLeads = grupos.filter(grupo => !grupo.qtd);
  // Bordas esmaecidas só do lado em que ainda há fase escondida (mesmo padrão das abas de fluxo).
  const quadro = useRef(null);
  useScrollEdges(quadro, [grupos.map(grupo => `${grupo.id}:${grupo.qtd}`).join("|")]);
  const coluna = etapa => <div key={etapa.id} className="pipeline-board__column" data-empty={!etapa.qtd || undefined} data-drop={alvo === etapa.id && alvo ? true : undefined}
    onDragOver={event => { if (!etapa.id) return; event.preventDefault(); if (alvo !== etapa.id) setAlvo(etapa.id); }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setAlvo(""); }}
    onDrop={event => { event.preventDefault(); setAlvo(""); if (etapa.id) mover(leadById(event.dataTransfer.getData("leadId")), etapa.id); }}>
    <div className="pipeline-board__column-head">
      <h3>{etapa.label}</h3>
      {onStageSummary && etapa.qtd > 0
        ? <RecordAction aria-label={`Resumo de ${etapa.label}: ${contar(etapa.qtd, "oportunidade", "oportunidades")}`} onClick={() => onStageSummary({ label:etapa.label, leads:etapa.leads })}>{etapa.qtd}</RecordAction>
        : <span aria-label={contar(etapa.qtd, "oportunidade", "oportunidades")}>{etapa.qtd}</span>}
    </div>
    {etapa.qtd > 0 && <ul>{etapa.leads.map(lead => <PipelineCard key={`${lead.id}:${lead.etapa}`} lead={lead} owner={owner(lead.responsavelId)} onOpen={onOpen} onMove={mover} busy={busy} now={now} focusOnMount={moved?.id === lead.id && moved?.etapa === lead.etapa}/>)}</ul>}
  </div>;
  const secao = grupo => { const cheias = grupo.etapas.filter(etapa => etapa.qtd); return <section key={grupo.id} className="pipeline-board__group" aria-labelledby={`pipeline-fase-${grupo.id}`}>
    <header className="pipeline-board__group-head">
      <h2 id={`pipeline-fase-${grupo.id}`}>{grupo.label}</h2>
      {grupo.qtd > 0 && <p>{contar(grupo.qtd, "oportunidade", "oportunidades")}{grupo.valor > 0 ? ` · ${fmt(grupo.valor)}` : ""}</p>}
    </header>
    {cheias.length > 0 && <div className="pipeline-board__columns">{cheias.map(coluna)}</div>}
    <div className="pipeline-board__empties">{grupo.etapas.filter(etapa => !etapa.qtd).map(coluna)}</div>
  </section>; };
  return <>{comLeads.length > 1 && <nav className="pipeline-board__jump" aria-label="Ir para a fase">{comLeads.map(grupo => <Button key={grupo.id} variant="secondary" size="sm" onClick={() => document.getElementById(`pipeline-fase-${grupo.id}`)?.closest("section").scrollIntoView({ inline:"start", block:"nearest" })}>{grupo.label} ({grupo.qtd})</Button>)}</nav>}
    {aviso}{grupos.length > 0 && <div ref={quadro} className="pipeline-board mrc-scroll-edges" role="region" aria-label="Quadro do Pipeline por fase e etapa" tabIndex={0}>
    {comLeads.map(secao)}
    {semLeads.length > 0 && <div className="pipeline-board__idle" onDragEnter={event => { event.currentTarget.querySelector("details").open = true; }}><TaskDisclosure summary={contar(semLeads.length, "fase sem oportunidade", "fases sem oportunidade")}>{semLeads.map(secao)}</TaskDisclosure></div>}
  </div>}</>;
}
