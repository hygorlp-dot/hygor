import { contar, UI_TEXT } from "../../design-system/copy.js";
import { confirmar } from "../../design-system/confirmacao.js";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { useEffect, useRef, useState } from "react";
import { Plus, RefreshCw, ArrowLeft, Pause } from "lucide-react";
import { Button } from "../../components/ui/button.jsx";
import { Alert, AlertDescription } from "../../components/ui/alert.jsx";
import { Input } from "../../design-system/primitives/Input.jsx";
import { Select } from "../../design-system/primitives/Select.jsx";
import { Badge } from "../../design-system/primitives/Badge.jsx";
import {FilterBar} from "../../design-system/patterns/FilterBar.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { PageHeader } from "../../design-system/patterns/PageHeader.jsx";
import { EmptyState } from "../../design-system/patterns/FeedbackState.jsx";
import ProjectDetail from "./ProjectDetail.jsx";
import { deadlineProps } from "./date-labels.js";
import { ProjectForm } from "./ProjectForms.jsx";
import { ENGINEERING_COMMAND as CMD } from "./commands.js";
import KanbanBoard from "./KanbanBoard.jsx";
import { orderedProjects, projectColumn } from "./kanban-model.js";
import { PROJECT_STAGES, PROJECT_STATUSES, activeProjectSession, formatDuration, projectSeconds } from "./model.js";
import "./projetos.css";

// Gestos sem formulário: repetir pelo aviso não deixa texto preenchido para trás.
const RETRYABLE = new Set([CMD.ENG_PROJECT_MOVED, CMD.ENG_TASK_MOVED, CMD.ENG_TIMER_STARTED, CMD.ENG_TIMER_STOPPED, CMD.ENG_CHECKLIST_TOGGLED]);
// Formulário aberto: reenvia o que está na tela agora; sem mudança, segue com a mesma chave.
const resubmit = () => document.querySelector(".engineering-form")?.requestSubmit();
// O que cada gravação substitui. Depois de um conflito, só repete se isto continua como a pessoa viu.
const taskOf = (project, id) => project.tasks?.find(task => task.id === id);
const REPLACED = {
  [CMD.ENG_PROJECT_SAVED]: project => [...["name", "client", "responsibleId", "discipline", "stage", "status", "deadline", "plannedHours", "description", "requireApprovedDeliveries"].map(field => project[field]), project.kanbanLimits?.em_andamento, project.kanbanLimits?.em_revisao],
  [CMD.ENG_PROJECT_MOVED]: project => [project.stage, project.status],
  [CMD.ENG_TASK_MOVED]: (project, { taskId }) => taskOf(project, taskId)?.status,
  [CMD.ENG_CHECKLIST_TOGGLED]: (project, { taskId, itemId }) => { const item = taskOf(project, taskId)?.checklist?.find(entry => entry.id === itemId); return [item?.text, item?.done]; },
  [CMD.ENG_TASK_SAVED]: (project, { task }) => task.id && [Boolean(taskOf(project, task.id)), taskOf(project, task.id)?.updatedAt],
  [CMD.ENG_TIME_ADJUSTED]: (project, { sessionId }) => project.sessions?.find(session => session.id === sessionId)?.adjustedSeconds,
};
const SAVED_MESSAGES = {
  [CMD.ENG_PROJECT_SAVED]: "Projeto salvo.", [CMD.ENG_PROJECT_MOVED]: "Etapa do projeto atualizada.",
  [CMD.ENG_TIMER_STARTED]: "Cronômetro iniciado.", [CMD.ENG_TIMER_STOPPED]: "Cronômetro pausado.",
  [CMD.ENG_LINK_ADDED]: "Link adicionado.", [CMD.ENG_REVISION_ADDED]: "Revisão enviada.",
  [CMD.ENG_REVISION_REVIEWED]: "Parecer registrado.", [CMD.ENG_TASK_SAVED]: "Atividade salva.", [CMD.ENG_TIME_ADJUSTED]: "Horas ajustadas.",
};

export default function ProjetosView({ data, currentUser, dispatchCommand, showToast, onRefresh }) {
  const [selectedId, setSelectedId] = useState("");
  const [portfolioView, setPortfolioView] = useWorkspaceState("projetos", "view", "board");
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useWorkspaceState("projetos", "search", "");
  const [order, setOrder] = useWorkspaceState("projetos", "order", "");
  const [status, setStatus] = useWorkspaceState("projetos", "status", "");
  const [obraId, setObraId] = useWorkspaceState("projetos", "obra", "");
  const [responsibleId, setResponsibleId] = useWorkspaceState("projetos", "responsible", "");
  const extra = [obraId, responsibleId].filter(Boolean).length;
  const [moreOpen] = useState(extra > 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const pending = useRef(false);
  // O aviso fica no topo; quem salvou no fim de um formulário precisa vê-lo.
  const errorAlert = useRef(null);
  useEffect(() => { if (error) errorAlert.current?.scrollIntoView?.({ block: "center" }); }, [error]);
  const retry = useRef(null), conflict = useRef(""), again = useRef(null);
  // Trocar de aba ou de projeto com um formulário preenchido pergunta antes; Cancelar e Salvar saem direto.
  const edited = useRef(false);
  const onEdited = () => { edited.current = true; };
  async function leaveForm(action, direct = false) {
    if (!direct && edited.current && !await confirmar(UI_TEXT.discardEdits)) return;
    edited.current = false;
    action();
  }
  const projects = data.engineeringProjects || [];
  const active = activeProjectSession(projects, currentUser.id);
  const hasRunning = projects.some(project => project.sessions?.some(session => !session.endedAt));
  const selected = projects.find(project => project.id === selectedId);
  useEffect(() => {
    if (!hasRunning) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasRunning]);

  async function send(type, projectId, payload = {}, seen) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true); setError("");
    // Recusado por versão antes: atualiza os dados e grava sobre a versão atual, sem reenviar a antiga.
    const target = `${type}:${projectId}`, stale = Boolean(seen) && conflict.current === target;
    const expectedVersion = seen === undefined ? undefined : seen?.version || 0;
    const signature = JSON.stringify({ type, projectId, payload, expectedVersion, stale });
    if (retry.current?.signature !== signature) retry.current = { signature, key: crypto.randomUUID() };
    const command = { type, idempotencyKey: retry.current.key, expectedVersion, payload: { ...payload, projectId }, actorId: currentUser.id, actorRole: currentUser.role, actorName: currentUser.nome };
    try {
      if (stale) { await onRefresh(); conflict.current = ""; }
      const result = await dispatchCommand(!stale ? command : latest => {
        const fresh = latest.engineeringProjects?.find(project => project.id === projectId), replaced = project => JSON.stringify(REPLACED[type]?.(project, payload));
        if (!fresh || replaced(fresh) !== replaced(seen)) throw Object.assign(new Error("Outra pessoa alterou este item e nada foi gravado. Confira a versão atual antes de repetir. Se o formulário estiver aberto, cancele e abra de novo."), { changed: true });
        return { ...command, expectedVersion: fresh.version };
      });
      if (!result?.ok) throw new Error(result?.reason || "O servidor não confirmou a alteração. Tente novamente ou atualize os dados.");
      retry.current = null;
      setNow(Date.now());
      showToast?.(SAVED_MESSAGES[type] || "Registro salvo.");
      return true;
    } catch (cause) {
      setError(cause.message || "Não foi possível salvar. Verifique a conexão e tente novamente.");
      if (/projeto foi alterado/i.test(cause.message)) conflict.current = target;
      again.current = cause.changed ? null : RETRYABLE.has(type) ? () => send(type, projectId, payload, seen) : type === CMD.ENG_TASK_COMMENT_ADDED ? null : resubmit;
      return false;
    } finally { pending.current = false; setBusy(false); }
  }
  async function refresh() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try { await onRefresh(); setNow(Date.now()); showToast?.("Dados atualizados."); }
    catch { again.current = refresh; setError("Não foi possível atualizar. Verifique a conexão e tente novamente."); }
    finally { pending.current = false; setBusy(false); }
  }
  async function saveProject(form) {
    const id = editing.id;
    if (await send(CMD.ENG_PROJECT_SAVED, id, { project: form }, editing.project)) leaveForm(() => { setEditing(null); setSelectedId(id); }, true);
  }
  const visible = projects.filter(project => (!status || project.status === status) && (!obraId || project.obraId === obraId) && (!responsibleId || project.responsibleId === responsibleId) && (!search || `${project.name} ${project.client} ${project.discipline}`.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR"))));
  if (order) visible.sort((a, b) => String(a[order] || "9999").localeCompare(String(b[order] || "9999"), "pt-BR"));
  const newProject = () => leaveForm(() => setEditing({ id: crypto.randomUUID(), project: null }));
  const createButton = <Button disabled={busy} onClick={newProject}><Plus data-icon="inline-start" size={16} />Novo projeto</Button>;
  const clearFilters = () => { setSearch(""); setStatus(""); setObraId(""); setResponsibleId(""); };
  const userNames = new Map((data.usuarios || []).map(user => [user.id, user.nome]));
  return <div className="engineering-workspace">
    <PageHeader title="Projetos" description="Engenharia e arquitetura: entregas, revisões e horas em um só lugar." primaryAction={projects.length>0&&createButton} secondaryActions={projects.length>0&&<Button variant="secondary" disabled={busy} onClick={refresh}><RefreshCw data-icon="inline-start" size={16} />Atualizar dados</Button>} />
    {error && <Alert ref={errorAlert} variant="destructive"><AlertDescription>{error}</AlertDescription>{again.current && <Button variant="secondary" className="mt-2" disabled={busy} onClick={() => again.current()}>Tentar de novo</Button>}</Alert>}
    {active && (!selected || active.project.id !== selected.id || editing) && <div className="engineering-active"><div><strong>Cronômetro ativo em {active.project.name}</strong><p>Pause antes de iniciar trabalho em outro projeto.</p></div><Button variant="secondary" disabled={busy} onClick={() => leaveForm(() => { setSelectedId(active.project.id); setEditing(null); })}>Abrir projeto ativo</Button><Button variant="secondary" disabled={busy} onClick={() => send(CMD.ENG_TIMER_STOPPED, active.project.id, { sessionId: active.session.id })}><Pause data-icon="inline-start" size={16} />Pausar cronômetro</Button></div>}
    {editing ? <ProjectForm key={`${editing.id}-${editing.project?.version || 0}`} project={editing.project} data={data} currentUser={currentUser} busy={busy} onEdited={onEdited} onSave={saveProject} onCancel={() => leaveForm(() => setEditing(null), true)} /> : selected ? <>
      <Button variant="quiet" onClick={() => leaveForm(() => setSelectedId(""))} disabled={busy}><ArrowLeft data-icon="inline-start" size={16} />Todos os projetos</Button>
      <ProjectDetail key={selected.id} project={selected} data={data} currentUser={currentUser} now={now} active={active} busy={busy} send={send} onEdited={onEdited} leaveForm={leaveForm} onEdit={() => leaveForm(() => setEditing({ id: selected.id, project: selected }))} />
    </> : <>
      {projects.length>0&&<FilterBar layout="grid" label="Filtros dos projetos" className="engineering-filters"><Input label="Buscar projetos" placeholder="Nome, cliente ou disciplina" value={search} onChange={event => setSearch(event.target.value)} /><Select label="Situação dos projetos" value={status} onChange={event => setStatus(event.target.value)}><option value="">Todas as situações</option>{Object.entries(PROJECT_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><div className="engineering-wide"><TaskDisclosure defaultOpen={moreOpen} summary={`Mais filtros${extra ? ` · ${contar(extra,"ativo","ativos")}` : ""}`}><div className="engineering-fields"><Select label="Obra dos projetos" value={obraId} onChange={event => setObraId(event.target.value)}><option value="">Todas as obras e escritório</option>{(data.obras || []).map(obra => <option key={obra.id} value={obra.id}>{obra.name}</option>)}</Select><Select label="Responsável dos projetos" value={responsibleId} onChange={event => setResponsibleId(event.target.value)}><option value="">Todos os responsáveis</option>{(data.usuarios || []).map(user => <option key={user.id} value={user.id}>{user.nome}</option>)}</Select></div></TaskDisclosure></div>
      <Select label="Visualização da carteira" value={portfolioView} onChange={event=>setPortfolioView(event.target.value)} options={[{value:"board",label:"Quadro por etapa"},{value:"list",label:"Lista"}]} />
      {portfolioView==="list"&&<Select label="Ordenar por" value={order} onChange={event=>setOrder(event.target.value)} options={[{value:"",label:"Ordem de cadastro"},{value:"deadline",label:"Prazo"},{value:"name",label:"Nome"},{value:"status",label:"Situação"}]} />}
      </FilterBar>}
      {projects.length>0&&<p className="engineering-help">{contar(visible.length,"projeto","projetos")} · {formatDuration(visible.reduce((total, project) => total + projectSeconds(project, now), 0))} de trabalho registrado</p>}
      {!visible.length ? <EmptyState title={projects.length ? "Nenhum projeto com estes filtros" : "Seu primeiro projeto começa aqui"} description={projects.length ? "Ajuste a busca ou os filtros para encontrar o projeto." : "Cadastre o projeto, organize os links e inicie o cronômetro quando começar a trabalhar."} action={projects.length ? <Button variant="secondary" onClick={clearFilters}>Limpar filtros</Button> : createButton} /> : portfolioView === "board" ? <KanbanBoard label="Quadro dos projetos" heading="h2" columns={PROJECT_STAGES.map(stage=>({id:stage,label:stage}))} items={orderedProjects(projects).filter(project=>visible.includes(project))} columnOf={projectColumn} titleOf={project=>project.name} busy={busy} canMove={project=>project.status!=="arquivado"} onMove={(project,stage,beforeId)=>send(CMD.ENG_PROJECT_MOVED,project.id,{stage,beforeId},project)} renderCard={project=><>
        <Button variant="link" className="engineering-card-title" onClick={()=>setSelectedId(project.id)}>{project.name}</Button>
        <p>{project.client||"Cliente não informado"} · {project.discipline}</p>
        <p>{userNames.get(project.responsibleId)||"Responsável indisponível"} · <span {...deadlineProps(project.deadline,project.status==="ativo")}/></p>
        <p className="engineering-duration">{formatDuration(projectSeconds(project,now))} / {Number(project.plannedHours||0).toLocaleString("pt-BR")} horas</p>
        <div className="engineering-card-badges"><Badge>{PROJECT_STATUSES[project.status]}</Badge><Badge>{(project.tasks||[]).filter(task=>task.status==="concluida").length}/{project.tasks?.length||0} atividades</Badge></div>
        <p>{contar(project.links?.length||0,"link","links")} · {contar(project.revisions?.length||0,"revisão","revisões")}</p>
      </>} /> : <div className="engineering-portfolio">{visible.map(project => <article key={project.id} className="engineering-project-row">
        <div className="engineering-project-name"><Button variant="link" onClick={() => setSelectedId(project.id)}>{project.name}</Button><p>{project.client || "Cliente não informado"} · {(data.obras || []).find(obra => obra.id === project.obraId)?.name || "Escritório"}</p></div>
        <div><span className="engineering-label">Disciplina / etapa</span><strong>{project.discipline}</strong><p>{project.stage}</p></div><div><span className="engineering-label">Responsável / prazo</span><strong>{userNames.get(project.responsibleId) || "Indisponível"}</strong><p {...deadlineProps(project.deadline,project.status==="ativo")}/></div><div><span className="engineering-label">Horas / situação</span><strong className="engineering-duration">{formatDuration(projectSeconds(project, now))} / {Number(project.plannedHours||0).toLocaleString("pt-BR")} horas</strong><Badge>{PROJECT_STATUSES[project.status]}</Badge></div>
      </article>)}</div>}
    </>}
  </div>;
}
