import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';
import {LoadingState} from '../../../design-system/patterns/LoadingState.jsx';
import {Button as StandardButton} from '../../../components/ui/button.jsx';
import { useCallback, useEffect, useMemo, useState } from "react";
import { setWorkContextObra, useSyncedWorkObra } from "../../../features/workflow/work-context.js";
import { Building2, RefreshCw, Wifi, WifiOff, AlertCircle } from "lucide-react";
import { useEquipeObras } from "../useEquipeObras";
import { Card } from "../../../components/ui/card";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { Input } from "../../../design-system/primitives/Input.jsx";
import { Select } from "../../../design-system/primitives/Select.jsx";
import { Dialog } from "../../../design-system/primitives/Dialog.jsx";
import { PageHeader } from "../../../design-system/patterns";
import { FilterBar } from "../../../design-system/patterns/FilterBar.jsx";
import { EmptyState, ErrorState } from "../../../design-system/patterns/FeedbackState.jsx";
import { UI_TEXT, contar as plural } from "../../../design-system/copy.js";
import { useWorkspaceState } from "../../../navigation/workspace-session.jsx";
import { filtrarEquipeObras, SITUACOES_EQUIPE } from "../equipe-obras";
import { TIPOS_EVENTO_JORNADA } from "../evento";
import "./equipe-obras.css";

const GRUPOS = ["falta", "sem_registro", "conferir", "sem_obra", "aguardando", "encerrada"];
const TITULOS = { falta: "Faltas confirmadas", sem_registro: "Sem registro: verificar ausência", conferir: "Registros pendentes de conferência", sem_obra: SITUACOES_EQUIPE.sem_obra, aguardando: SITUACOES_EQUIPE.aguardando, encerrada: SITUACOES_EQUIPE.encerrada };
const hora = (iso, fuso) => iso ? new Date(iso).toLocaleTimeString("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit" }) : "";

export function Avatar({ pessoa }) {
  const [falhou, setFalhou] = useState(false);
  const nomes = pessoa.nome.trim().split(/\s+/);
  const iniciais = `${nomes[0]?.[0] || ""}${nomes.length > 1 ? nomes.at(-1)[0] : ""}`.toUpperCase();
  useEffect(() => setFalhou(false), [pessoa.fotoUrl]);
  return pessoa.fotoUrl && !falhou ? <img className="equipe-obras__avatar" src={pessoa.fotoUrl} alt="" loading="lazy" onError={() => setFalhou(true)} />
    : <span className="equipe-obras__avatar" aria-hidden="true">{iniciais}</span>;
}
function Pessoa({ pessoa, fuso, onOpen }) {
  return <StandardButton variant="secondary" type="button" className="equipe-obras__pessoa" onClick={() => onOpen(pessoa.id)}>
    <Avatar pessoa={pessoa} /><strong>{pessoa.nome}</strong><span>{pessoa.funcao || "Função não informada"}</span>
    <span key={`${pessoa.situacao}:${pessoa.horario}`} className="equipe-obras__status" data-status={pessoa.situacao}>{SITUACOES_EQUIPE[pessoa.situacao]}</span>
    {pessoa.horario && <time dateTime={pessoa.horario}>{hora(pessoa.horario, fuso)}</time>}
    {pessoa.pendencias.length > 0 && <span><AlertCircle size={14} aria-hidden="true" /> Conferência pendente</span>}
  </StandardButton>;
}

export default function EquipeObrasView({ onTab, allowedTabs = [] }) {
  const { snapshot, erro, carregando, online, carregar } = useEquipeObras();
  const [busca, setBusca] = useWorkspaceState("equipe_obras", "busca", "");
  const [obraId, setObraId] = useState("");
  useSyncedWorkObra(obraId, setObraId, { allowedIds: (snapshot?.obras || []).map(o => o.id), allValue: "" });
  const [situacao, setSituacao] = useWorkspaceState("equipe_obras", "situacao", "");
  // A consulta aberta em Equipes: o painel já abre na pessoa escolhida aqui.
  const [, setFichaEquipe] = useWorkspaceState("equipe", "selectedEmployee", null);
  const [, setDiaPonto] = useWorkspaceState("ponto_app", "dia", "");
  const [, setAbaPonto] = useWorkspaceState("ponto_app", "aba", "batidas");
  const [selecionado, setSelecionado] = useState(null);
  const filtrado = useMemo(() => filtrarEquipeObras(snapshot?.pessoas || [], snapshot?.obras || [], { busca, obraId, situacao }), [snapshot, busca, obraId, situacao]);
  // Os indicadores filtram por situação, por isso contam sem esse filtro.
  const recorte = useMemo(() => filtrarEquipeObras(snapshot?.pessoas || [], snapshot?.obras || [], { busca, obraId, situacao: "" }).pessoas, [snapshot, busca, obraId]);
  const porObra = useMemo(() => {
    const mapa = new Map();
    for (const p of filtrado.pessoas) if (p.obraId) { if (!mapa.has(p.obraId)) mapa.set(p.obraId, []); mapa.get(p.obraId).push(p); }
    return mapa;
  }, [filtrado]);
  const detalhe = snapshot?.pessoas.find(p => p.id === selecionado);
  const detalheAberto = !!detalhe;
  useEffect(() => {
    if (!detalheAberto) return;
    const dialog = document.querySelector(".equipe-obras__dialog");
    const conterFoco = e => {
      if (e.key !== "Tab") return;
      const alvos = [...(dialog?.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"]') || [])];
      const primeiro = alvos[0], ultimo = alvos.at(-1);
      if (!primeiro) { e.preventDefault(); dialog?.focus(); }
      else if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === dialog)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    };
    dialog?.addEventListener("keydown", conterFoco);
    return () => dialog?.removeEventListener("keydown", conterFoco);
  }, [detalheAberto]);
  const nomeObra = id => snapshot?.obras.find(o => o.id === id)?.name || "Não identificada";
  const vazias = filtrado.obras.filter(o => obraId !== o.id && !porObra.has(o.id));
  const abrirCadastro = allowedTabs.includes("equipe") && <Button variant="secondary" onClick={() => onTab?.("equipe")}>Abrir Equipes</Button>;
  // Leva a obra da pessoa e o dia de hoje: a consulta abre onde a batida dela deve estar.
  const consultarPonto = pessoa => {
    setWorkContextObra(pessoa.obraRegistradaId || pessoa.obraPrevistaId);
    setDiaPonto(""); setAbaPonto("batidas");
    onTab?.("ponto_app");
  };
  const abrir = id => setSelecionado(id);
  const limpar = (busca || obraId || situacao) && <Button variant="secondary" onClick={() => { setBusca(""); setObraId(""); setSituacao(""); }}>Limpar filtros</Button>;
  const mudarDetalhe = useCallback(aberto => { if (!aberto) setSelecionado(null); }, []);
  const data = snapshot ? new Date(`${snapshot.dia}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: snapshot.fuso, weekday: "long", day: "2-digit", month: "long", year: "numeric" }) : erro ? "Quem está em cada obra, pelos registros de ponto" : "Carregando data do servidor";
  return <div className="equipe-obras">
    <PageHeader title="Equipe nas obras" description={data} primaryAction={!snapshot && erro ? undefined : <Button variant="secondary" onClick={carregar} loading={carregando} disabled={!online}><RefreshCw size={16} /> Atualizar</Button>} />
    {/* Sem consulta válida, o erro é o único estado da tela: sem indicadores "—" nem avisos repetidos. */}
    {!snapshot && erro ? <ErrorState title="Não foi possível consultar a equipe nas obras" description={online ? `${erro} As batidas continuam guardadas; só a consulta falhou. Se continuar, avise o administrador.` : "Sem conexão. As batidas continuam guardadas; conecte-se e tente de novo."}
      action={<Button variant="secondary" onClick={carregar} loading={carregando} disabled={!online}>{UI_TEXT.actions.retry}</Button>} /> : <>
    {erro ? <div role="alert" className="equipe-obras__erro"><WifiOff size={16} aria-hidden="true" /><span>{erro} Mostrando a consulta das {hora(snapshot.servidorMs, snapshot.fuso)}.</span><Button variant="secondary" onClick={carregar} loading={carregando} disabled={!online}>{UI_TEXT.actions.retry}</Button></div>
      : <div className="equipe-obras__conexao" role="status">{online ? <Wifi size={16} /> : <WifiOff size={16} />}<span>{!online ? "Sem conexão — os dados podem estar desatualizados" : "Consulta automática a cada 20 segundos"}{snapshot && ` · Atualizado às ${hora(snapshot.servidorMs, snapshot.fuso)}`}</span></div>}
    <FilterBar layout="grid" label="Filtros da equipe nas obras">
      <Input label="Buscar funcionário ou obra" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome do funcionário ou da obra" type="search" />
      <Select label="Obra" value={obraId} onChange={e => setObraId(e.target.value)} options={[{ value: "", label: "Todas as obras" }, ...(snapshot?.obras || []).map(o => ({ value: o.id, label: o.name }))]} />
      <Select label="Situação" value={situacao} onChange={e => setSituacao(e.target.value)} options={[{ value: "", label: "Todas as situações" }, ...Object.entries(SITUACOES_EQUIPE).map(([value, label]) => ({ value, label }))]} />
      {!!filtrado.pessoas.length && limpar}
    </FilterBar>
    {snapshot && <div className="mrc-kpi-strip mrc-kpi-strip--summary" role="group" aria-label="Filtrar por situação">
      {[["atividade", "Em atividade", `Em ${plural(new Set(recorte.filter(p => p.situacao === "atividade").map(p => p.obraId)).size, "obra", "obras")}`],
        ["intervalo", "Em intervalo", "Fora da equipe em atividade"],
        ["sem_registro", "Sem registro", "Verificar ausência"],
        ["falta", "Faltas confirmadas", "Confirmadas na gestão do ponto"]].map(([id, rotulo, detalheKpi]) => <StandardButton key={id} variant="quiet" className="mrc-kpi__action" aria-pressed={situacao === id} onClick={() => setSituacao(situacao === id ? "" : id)}>
        <span className="mrc-kpi__label">{rotulo}</span><strong className="mrc-kpi__value">{recorte.filter(p => p.situacao === id).length}</strong><span className="mrc-kpi__detail">{detalheKpi}</span></StandardButton>)}
    </div>}
    {!snapshot && (online&&carregando?<LoadingState label="obras e jornadas"/>:<p role="status">{online?"Consultando a equipe…":"Conecte-se para carregar a equipe."}</p>)}
    {snapshot && <>
      {(!snapshot.obras.length || !snapshot.pessoas.length) && <EmptyState title={snapshot.obras.length ? "Nenhum funcionário disponível" : "Nenhuma obra disponível"}
        description="Seu acesso mostra só as obras e pessoas liberadas. Confira o cadastro ou peça acesso ao administrador." action={abrirCadastro} />}
      {!!snapshot.pessoas.length && !filtrado.pessoas.length && <EmptyState title="Nenhum funcionário com estes filtros" description="Confira a busca, a obra e a situação."
        action={limpar} />}
      <div className="equipe-obras__grade">{filtrado.obras.filter(o => !vazias.includes(o)).map(o => {
        const equipe = porObra.get(o.id) || [];
        return <Card key={o.id} className="equipe-obras__obra">
          <header>{o.fotoUrl ? <img src={o.fotoUrl} alt="" className="equipe-obras__capa" /> : <Building2 size={28} aria-hidden="true" />}<div><h2>{o.name}</h2>{o.complemento && <p>{o.complemento}</p>}<p>{equipe.filter(p => p.situacao === "atividade").length} em atividade · {equipe.filter(p => p.situacao === "intervalo").length} em intervalo</p></div></header>
          {equipe.length ? <div className="equipe-obras__pessoas">{equipe.map(p => <Pessoa key={p.id} pessoa={p} fuso={snapshot.fuso} onOpen={abrir} />)}</div> : <p className="equipe-obras__vazio">Sem funcionários em atividade</p>}
        </Card>;
      })}</div>
      {vazias.length > 0 && <TaskDisclosure summary={`Obras vazias neste filtro · ${vazias.length}`}><ul>{vazias.map(o => <li key={o.id}>{o.name}</li>)}</ul></TaskDisclosure>}
      <section className="equipe-obras__fora"><h2>Ausências e funcionários fora das obras</h2>
        {GRUPOS.map(grupo => {
          const pessoas = filtrado.pessoas.filter(p => p.situacao === grupo);
          if (!pessoas.length) return null;
          return <details key={grupo} open={["falta", "sem_registro", "conferir", "sem_obra"].includes(grupo)}><summary>{TITULOS[grupo]} <span>· {pessoas.length}</span></summary><div className="equipe-obras__pessoas">{pessoas.map(p => <div key={p.id}><Pessoa pessoa={p} fuso={snapshot.fuso} onOpen={abrir} />{p.obraPrevistaId && <p className="equipe-obras__nota">Obra prevista: {nomeObra(p.obraPrevistaId)}</p>}{grupo === "sem_registro" && allowedTabs.includes("ponto_app") && <Button variant="secondary" size="sm" aria-label={`Abrir ponto de ${p.nome}`} onClick={() => consultarPonto(p)}>Abrir ponto</Button>}</div>)}</div></details>;
        })}
        {!filtrado.pessoas.some(p => !p.obraId) && <p>Nenhum funcionário fora das obras nos filtros atuais.</p>}
      </section>
      <details className="equipe-obras__limites"><summary>Como este painel interpreta os registros</summary><ul><li>A posição vem da obra dos registros de ponto recebidos. Batidas sem internet aparecem depois da sincronização.</li>{snapshot.limitacoes.map(l => <li key={l}>{l}</li>)}</ul></details>
    </>}
    </>}
    <Dialog className="equipe-obras__dialog" open={detalheAberto} onOpenChange={mudarDetalhe} title={detalhe?.nome || "Jornada"}>
      {detalhe && <div className="equipe-obras__detalhe"><Avatar pessoa={detalhe} /><p>{detalhe.funcao}</p><strong>{SITUACOES_EQUIPE[detalhe.situacao]}</strong><p>Obra registrada: {nomeObra(detalhe.obraRegistradaId)}</p>
        {detalhe.pendencias.length > 0 && <ul>{detalhe.pendencias.map(p => <li key={p}>{p}</li>)}</ul>}
        <h3>Registros da jornada</h3>{!detalhe.eventos.length ? <p>Sem batidas recebidas nesta jornada.</p> : <ol>{detalhe.eventos.map(m => <li key={m.eventId}><strong>{TIPOS_EVENTO_JORNADA[m.tipoEvento] || "Tipo não informado"}</strong><br /><time dateTime={m.marcadoEm}>{new Date(m.marcadoEm).toLocaleString("pt-BR", { timeZone: snapshot.fuso })}</time> · {nomeObra(m.obraId)}</li>)}</ol>}
        <div className="equipe-obras__acoes">{allowedTabs.includes("equipe") && <Button variant="secondary" onClick={() => { setFichaEquipe(detalhe.id); onTab?.("equipe"); }}>Abrir cadastro de {detalhe.nome}</Button>}{allowedTabs.includes("ponto_app") && <Button variant="secondary" onClick={() => consultarPonto(detalhe)}>Consultar ponto eletrônico</Button>}</div>
      </div>}
    </Dialog>
  </div>;
}
