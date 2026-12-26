import { contar } from "../../../design-system/copy.js";
import { confirmar } from "../../../design-system/confirmacao.js";
import {Alert,AlertDescription} from "../../../components/ui/alert.jsx";
import {EmptyState} from "../../../design-system/patterns/FeedbackState.jsx";
import {FilterBar} from "../../../design-system/patterns/FilterBar.jsx";
import {Checkbox} from "../../../design-system/primitives/Checkbox.jsx";
import {Input} from "../../../design-system/primitives/Input.jsx";
import {PageHeader} from "../../../design-system/patterns/PageHeader.jsx";
import {WorkspaceNavigation} from "../../../design-system/patterns/WorkspaceNavigation.jsx";
import {Button as SharedButton} from "../../../design-system/primitives/Button.jsx";
import {Select} from "../../../design-system/primitives/Select.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWorkspaceState } from "../../../navigation/workspace-session.jsx";
import { useSyncedWorkObra } from "../../../features/workflow/work-context.js";
import { getPlanningBudget } from "../../orcamentos/calculations";
import {
  buildBudgetMaterialDemand, cancelled, createAbcSnapshot, createSupplyPlan, defaultSupplySettings,
  DEFAULT_LEAD_PROFILES,
} from "../calculations";

const now = () => new Date().toISOString();
const id = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const money = value => Number(value || 0).toLocaleString("pt-BR", { style:"currency", currency:"BRL" });
const date = value => value ? new Intl.DateTimeFormat("pt-BR", { timeZone:"UTC" }).format(new Date(`${value}T00:00:00Z`)) : "—";
const colorRisk = risk => ({ critico:"var(--arcd-danger-text)", alto:"var(--arcd-warning-text)", medio:"var(--arcd-warning-text)" }[risk] || "var(--arcd-text-secondary)");
const nomeRisco = risk => ({ critico:"Crítico", alto:"Alto", medio:"Médio", baixo:"Baixo" }[risk] || risk || "—");
const quantidade = value => Number(value || 0).toLocaleString("pt-BR");
const semComposicao = budget => (budget?.itens || []).filter(item => item?.tipo !== "titulo" && !cancelled(item)).length;
const canApprove = user => ["admin", "engenheiro_auditor"].includes(user?.role);

const chave = value => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const celula = { padding:"var(--arcd-space-2)", fontSize:"var(--arcd-type-label)" };
const COLUNAS = [
  ["Valor",(item,curva) => money(curva?.custoTotal),"end"],
  ["Comprar",item => <b>{quantidade(item.quantidadeAComprar)}</b>,"end"],
  ["Início recomendado",item => date(item.dataInicioSugerido)],
  ["Dias de sobra",item => item.folgaDias ?? "—","end"],
];

// Todo item planejado é da Curva A; o que não é A pelo custo entrou por ser estratégico.
const pesoNoCusto = curva => !curva?.classeFinanceira || curva.classeFinanceira === "A" ? "Classe A" : `Classe ${curva.classeFinanceira}, incluído por ser estratégico`;

const Shell = ({children}) => <div className="supply-workspace" style={{width:"100%",minWidth:0,color:"var(--arcd-text-primary)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{children}</div>;
const Panel = ({children,style={}}) => <section className="supply-panel" style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",...style}}>{children}</section>;
const Button = ({secondary=false,...props}) => <SharedButton variant={secondary?"secondary":"primary"} {...props}/>;

export default function MarcosCurvaASuprimentos({ data, update, showToast, currentUser, onAbrirOrcamento, obraIdFixo = "" }) {
  const works = data.obras || [];
  const [obraId, setObraId] = useState(() => obraIdFixo || works[0]?.id || "");
  useSyncedWorkObra(obraId, setObraId, { allowedIds: works.map(work => work.id), fixed: obraIdFixo });
  const [view, setView] = useWorkspaceState("plan_suprimentos", "view", "visao");
  const [selectedId, setSelectedId] = useWorkspaceState("plan_suprimentos", "item", "", obraId);
  const [busca, setBusca] = useWorkspaceState("plan_suprimentos", "busca", "", obraId);
  const [ordem, setOrdem] = useWorkspaceState("plan_suprimentos", "ordem", "inicio");
  const [atrasados, setAtrasados] = useWorkspaceState("plan_suprimentos", "atrasados", false);
  const [profileId, setProfileId] = useState("nacional");
  const [salvando, setSalvando] = useState("");
  const [falha, setFalha] = useState(null);
  const [limites, setLimites] = useState(null);
  const [erroLimite, setErroLimite] = useState("");
  // A obra também muda pela Obra em foco, no topo.
  useEffect(() => { setFalha(null); }, [obraId]);
  const plan = useMemo(() => (data.planos || []).find(item => item.obraId === obraId), [data.planos, obraId]);
  const planning = useMemo(() => getPlanningBudget(data, obraId, plan), [data, obraId, plan]);
  const tasks = plan?.tarefas || [];
  const settings = { ...defaultSupplySettings(), ...(data.suprimentosConfig || {}), abc:{ ...defaultSupplySettings().abc, ...(data.suprimentosConfig?.abc || {}) }, calendario:{ ...defaultSupplySettings().calendario, ...(data.suprimentosConfig?.calendario || {}) } };
  const profiles = Array.isArray(settings.perfisLeadTime) && settings.perfisLeadTime.length ? settings.perfisLeadTime : DEFAULT_LEAD_PROFILES;
  const demands = useMemo(() => buildBudgetMaterialDemand({ budget:planning.budget, materials:data.materiais || [], tasks }), [planning.budget, data.materiais, tasks]);
  const snapshots = useMemo(() => (data.curvaAbcSnapshots || []).filter(item => item.obraId === obraId).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))), [data.curvaAbcSnapshots, obraId]);
  const activeSnapshot = snapshots.find(item => item.status === "aprovado") || null;
  const supplyPlans = useMemo(() => (data.planosSuprimento || []).filter(item => item.obraId === obraId && item.snapshotId === activeSnapshot?.id && item.status !== "cancelado"), [data.planosSuprimento, obraId, activeSnapshot]);
  const selected = supplyPlans.find(item => item.id === selectedId) || supplyPlans[0] || null;
  const naCurva = item => (activeSnapshot?.itens || []).find(x => x.materialId === item.materialId);
  const summary = useMemo(() => {
    const value = supplyPlans.reduce((sum,item) => { const curva = naCurva(item); return sum + Number(item.quantidadeOrcada || 0) * curva?.custoTotal / Math.max(1, curva?.quantidade || 1); }, 0);
    return { value, risk:Object.fromEntries(["critico","alto","medio","baixo"].map(level => [level,supplyPlans.filter(item => item.risco === level).length])), withoutOrder:supplyPlans.filter(item => !item.pedidoIds?.length).length, pending:supplyPlans.filter(item => item.vinculo !== "confirmado").length };
  }, [supplyPlans, activeSnapshot]);

  const propostaRef = useRef({});
  // Só anuncia sucesso depois da resposta. A falha fica escrita na tela.
  const salvar = async (acao, mudar, sucesso) => {
    if (salvando) return false;
    setSalvando(acao); setFalha(null);
    try {
      const result = await update(mudar);
      if (!result?.ok) { setFalha({ acao, texto:result?.reason || "Ainda sem confirmação do servidor. A edição está guardada e será enviada; confira antes de repetir." }); return false; }
      showToast?.(sucesso);
      return true;
    } catch (error) { setFalha({ acao, texto:error?.message || "Não foi possível salvar." }); return false; }
    finally { setSalvando(""); }
  };
  // Repetir depois de uma resposta perdida reaproveita a mesma proposta.
  const generateProposal = async () => {
    let snapshot;
    if (propostaRef.current.obraId !== obraId) propostaRef.current = { obraId, id:id("abc") };
    try { snapshot = createAbcSnapshot({ id:propostaRef.current.id, obraId, budget:planning.budget, baselineVersionId:planning.baseline?.budgetVersionId || "", demands, limits:settings.abc, actor:currentUser, now:now() }); }
    catch (error) { setFalha({ texto:error?.message || "Confira os limites das classes em Configuração." }); return; }
    const salvo = await salvar("gerar", atual => (atual.curvaAbcSnapshots || []).some(item => item.id === snapshot.id) ? atual : { ...atual, curvaAbcSnapshots:[...(atual.curvaAbcSnapshots || []), snapshot] },
      `Proposta criada com ${contar(snapshot.itens.length,"material","materiais")}. Confira e aprove.`);
    if (salvo) propostaRef.current = {};
    return salvo;
  };
  const approve = async snapshot => {
    const itensA = (snapshot.itens || []).filter(item => item.classeFinal === "A").length;
    if (!await confirmar({ title:`Aprovar a Curva A de ${works.find(work => work.id === obraId)?.name || "esta obra"}?`, confirmLabel:"Aprovar proposta", tone:"primary",
      description:`${contar(snapshot.itens?.length,"material","materiais")}, ${money(snapshot.total)}, ${contar(itensA,"item","itens")} na classe A.${activeSnapshot ? " Ela substitui a curva aprovada hoje, que fica no histórico; os planos precisam ser gerados de novo." : ""}` })) return;
    const when = now();
    return salvar("aprovar", atual => {
      const lista = atual.curvaAbcSnapshots || [];
      if (lista.find(item => item.id === snapshot.id)?.status !== "proposta") throw new Error("Esta proposta já foi tratada em outra sessão. Confira a curva atual.");
      return { ...atual, curvaAbcSnapshots:lista.map(item => item.obraId !== obraId ? item : item.id === snapshot.id ? { ...item, status:"aprovado", approvedAt:when, approvedById:currentUser?.id || "", approvedBy:currentUser?.nome || "", updatedAt:when, version:Number(item.version || 0) + 1 } : item.status === "aprovado" ? { ...item, status:"substituido", replacedAt:when, replacedBySnapshotId:snapshot.id } : item) };
    }, "Curva A aprovada. Agora gere os planos dos itens A.");
  };
  const existentes = new Set((data.planosSuprimento || []).filter(item => item.obraId === obraId && item.snapshotId === activeSnapshot?.id).map(item => item.materialId));
  const aPlanejar = (activeSnapshot?.itens || []).filter(item => item.classeFinal === "A" && item.materialId && !existentes.has(item.materialId));
  const generatePlans = () => {
    const profile = profiles.find(item => item.id === profileId) || profiles[0];
    const created = aPlanejar.map(item => createSupplyPlan({ id:id("sup"), obraId, snapshot:activeSnapshot, item, tasks, movements:data.movEstoque || [], reservations:data.reservasEstoque || [], orders:data.pedidos || [], profile, calendar:settings.calendario, actor:currentUser, now:now() }));
    const milestones = created.flatMap(planItem => planItem.etapas.map(stage => ({ id:id("marco"), obraId, planoSuprimentoId:planItem.id, nome:`${planItem.codigo || planItem.descricao} · ${stage.nome}`, tipo:"suprimento", dataBaseline:stage.dataSugeridaFim, dataAtual:"", dataPrevista:stage.dataSugeridaFim, dataRealizada:"", status:"nao_iniciado", predecessoras:[], tarefaIds:planItem.tarefaIds, materialIds:[planItem.materialId], origem:"plano_suprimento", version:1, createdAt:now(), createdById:currentUser?.id || "", createdBy:currentUser?.nome || "" })));
    return salvar("planejar", atual => {
      const jaTem = new Set((atual.planosSuprimento || []).filter(item => item.obraId === obraId && item.snapshotId === activeSnapshot.id).map(item => item.materialId));
      const novos = created.filter(item => !jaTem.has(item.materialId)), ids = new Set(novos.map(item => item.id));
      return { ...atual, planosSuprimento:[...(atual.planosSuprimento || []), ...novos], marcosSuprimento:[...(atual.marcosSuprimento || []), ...milestones.filter(item => ids.has(item.planoSuprimentoId))] };
    }, "Planos dos itens A prontos. O cronograma da obra não mudou.");
  };
  const saveSettings = async () => {
    const novos = { limiteA:Number(limites.limiteA || 0), limiteB:Number(limites.limiteB || 0) };
    if (!(novos.limiteA > 0 && novos.limiteA < novos.limiteB && novos.limiteB <= 100)) {
      setErroLimite("O limite da classe A precisa ser maior que 0 e menor que o da classe B, que vai até 100.");
      requestAnimationFrame(() => document.querySelector('.supply-workspace [aria-invalid="true"]')?.focus());
      return;
    }
    if (await salvar("config", atual => ({ ...atual, suprimentosConfig:{ ...(atual.suprimentosConfig || {}), abc:{ ...settings.abc, ...(atual.suprimentosConfig?.abc || {}), ...novos } } }), "Parâmetros salvos.")) setLimites(null);
  };
  const mudarLimite = field => event => { const value = event.target.value; setErroLimite(""); setLimites(atual => ({ limiteA:settings.abc.limiteA, limiteB:settings.abc.limiteB, ...atual, [field]:value })); };
  // Sem planos, as abas de itens não teriam o que mostrar.
  const nav = [["visao","Visão geral"],...(supplyPlans.length ? [["insumos","Materiais A"],["gantt","Linha do tempo"],["detalhe","Detalhe"]] : []),["config",limites?"Configuração (não salva)":"Configuração"]];
  const area = nav.some(([key]) => key === view) ? view : "visao";
  const proposta = snapshots[0]?.status === "proposta" ? snapshots[0] : null;
  const passo = proposta ? 2 : activeSnapshot ? 3 : 1;
  const orientacao = proposta
    ? canApprove(currentUser) ? "Passo 2 de 3: confira a proposta e aprove." : "Passo 2 de 3: a proposta espera a aprovação do administrador ou do engenheiro auditor."
    : !demands.length && !activeSnapshot ? ""
    : !activeSnapshot ? "Passo 1 de 3: gere a proposta com os materiais do orçamento."
    : aPlanejar.length ? `Passo 3 de 3: escolha o perfil de fornecimento (o tempo entre pedir e receber) e gere os planos de ${contar(aPlanejar.length,"item A","itens A")}.`
    : supplyPlans.length ? "Curva aprovada e itens A planejados." : "A curva aprovada não tem item A ligado ao cadastro de materiais. Confira os códigos no Orçamento e gere nova proposta.";
  const abrirOrcamento = onAbrirOrcamento && <Button secondary={demands.length>0} onClick={() => onAbrirOrcamento(obraId)}>Abrir Orçamento</Button>;
  const nomeOrcamento = planning.budget?.nome || planning.budget?.codigo || "Orçamento sem nome";
  const fonte = planning.source === "baseline" ? "Orçamento de controle" : "Orçamento em rascunho";
  const hoje = new Date().toLocaleDateString("sv-SE");
  const atrasado = item => !!item.dataInicioSugerido && item.dataInicioSugerido < hoje && !item.pedidoIds?.length;
  const materiais = supplyPlans.filter(item => (!atrasados || atrasado(item)) && chave(`${item.codigo} ${item.descricao}`).includes(chave(busca).trim()))
    .sort((a,b) => ordem === "valor" ? Number(naCurva(b)?.custoTotal || 0) - Number(naCurva(a)?.custoTotal || 0)
      : ordem === "nome" ? String(a.descricao).localeCompare(String(b.descricao), "pt-BR")
      : String(a.dataInicioSugerido || "9").localeCompare(String(b.dataInicioSugerido || "9")));
  const abrirDetalhe = item => { setSelectedId(item.id); setView("detalhe"); };

  return <Shell>
    <PageHeader headingLevel={obraIdFixo?2:1} title="Marcos e Curva A" description="Curva A são os poucos materiais que somam a maior parte do custo. Aqui você decide quando começar a comprar cada um." secondaryActions={!obraIdFixo&&works.some(work=>work.status==="done")&&<Select label="Obra" value={obraId} onChange={event=>setObraId(event.target.value)} options={works.map(work=>({value:work.id,label:work.name}))}/>}/>
    <WorkspaceNavigation label="Áreas de Marcos e Curva A" active={area} onChange={setView} items={nav.map(([id,label])=>({id,label}))}/>
    {falha && <Alert variant="destructive"><AlertDescription>{falha.texto}</AlertDescription>{falha.acao && (falha.acao!=="aprovar"||proposta) && <Button secondary className="mt-2" onClick={()=>({ gerar:generateProposal, aprovar:()=>approve(proposta), planejar:generatePlans, config:saveSettings })[falha.acao]()}>Tentar de novo</Button>}</Alert>}
    {area === "visao" && <>
      {!demands.length && !activeSnapshot && <ol aria-label="Passos da Curva A" style={{ margin:0, paddingLeft:"var(--arcd-space-4)", listStyle:"decimal", fontSize:"var(--arcd-type-body)" }}><li>Gerar a proposta com os materiais do orçamento.</li><li>Aprovar a proposta (administrador ou engenheiro auditor).</li><li>Gerar os planos dos itens A, com as datas de compra.</li></ol>}
      {!planning.budget && <EmptyState title="Esta obra ainda não tem orçamento" description="Antes do passo 1, crie o orçamento: a Curva A é calculada com os materiais dele." action={abrirOrcamento}/>}
      {planning.budget && <><p style={{ margin:0, fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)" }}>{[fonte,chave(nomeOrcamento) !== chave(fonte) && nomeOrcamento,`Versão ${planning.budget.versionNumber || 1}`,demands.length > 0 && contar(demands.length,"material nas composições","materiais nas composições")].filter(Boolean).join(" · ")}</p>
      {!demands.length && <div id="abc-sem-insumos"><EmptyState title="Nenhum material para a Curva A" description={`Antes do passo 1, detalhe as composições no Orçamento: ${contar(semComposicao(planning.budget),"item do orçamento tem","itens do orçamento têm")} só preço unitário, e a Curva A soma os materiais de cada composição.`} action={abrirOrcamento}/></div>}
      {orientacao && <p style={{ margin:0, fontSize:"var(--arcd-type-body)" }}>{orientacao}</p>}
      <div className="supply-actions" style={{ display:"flex", gap:"var(--arcd-space-2)", flexWrap:"wrap", alignItems:"flex-end", marginBottom:"var(--arcd-space-3)" }}><Button secondary={passo!==1||!demands.length} loading={salvando==="gerar"} onClick={generateProposal} disabled={!demands.length} aria-describedby={!demands.length?"abc-sem-insumos":undefined}>{passo===1?"Gerar proposta da Curva A":"Gerar nova proposta"}</Button>{!demands.length && <span style={{ alignSelf:"center", fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)" }}>Faltam materiais nas composições do orçamento.</span>}{proposta && canApprove(currentUser) && <Button loading={salvando==="aprovar"} onClick={() => approve(proposta)}>Aprovar proposta</Button>}{aPlanejar.length>0 && <><Select label="Perfil de fornecimento" value={profileId} onChange={event=>setProfileId(event.target.value)} options={profiles.map(profile=>({value:profile.id,label:`${profile.nome} · ${profile.total} dias úteis`}))}/><Button secondary={passo!==3} loading={salvando==="planejar"} onClick={generatePlans}>Gerar planos dos itens A</Button></>}</div></>}
      {activeSnapshot && <div className="page-hero__stats" role="group" aria-label="Indicadores da Curva A">{[
        ["Valor Curva A",money(summary.value),"Itens A planejados"],
        ["Itens A",supplyPlans.length,summary.pending?contar(summary.pending,"vínculo pendente","vínculos pendentes"):"Sem vínculos pendentes"],
        ["Risco crítico ou alto",(summary.risk.critico||0)+(summary.risk.alto||0),`${contar(summary.risk.critico||0,"crítico","críticos")} · ${contar(summary.risk.alto||0,"alto","altos")}`,(summary.risk.critico||0)+(summary.risk.alto||0)>0],
        ["Sem pedido",summary.withoutOrder,"Itens A sem pedido de compra",summary.withoutOrder>0],
      ].map(([label,value,detail,alerta]) => <div className="page-hero__stat" key={label}><p className="page-hero__stat-label">{label}</p><p className="page-hero__stat-value" style={alerta?{color:"var(--arcd-warning-text)"}:undefined}>{value}</p><p className="page-hero__stat-detail">{detail}</p></div>)}</div>}
      {supplyPlans.length>0 && <Panel style={{ marginTop:"var(--arcd-space-3)", padding:"var(--arcd-space-3)" }}><b style={{ fontSize:"var(--arcd-type-body)" }}>Próximos marcos de suprimento</b>{supplyPlans.slice().sort((a,b) => String(a.dataInicioSugerido).localeCompare(String(b.dataInicioSugerido))).slice(0,6).map(item => <div key={item.id} style={{ display:"grid", gridTemplateColumns:"1fr auto", gap:"var(--arcd-space-3)", padding:"var(--arcd-space-2) 0", borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)" }}><span><b style={{ fontSize:"var(--arcd-type-label)" }}>{item.codigo || "Sem código"} · {item.descricao}</b><small style={{ display:"block", color:"var(--arcd-text-secondary)", marginTop:"var(--arcd-space-half)" }}>Início recomendado {date(item.dataInicioSugerido)} · necessidade {date(item.dataNecessidade)}</small></span><b style={{ fontSize:"var(--arcd-type-label)", color:colorRisk(item.risco) }}>Risco {nomeRisco(item.risco).toLowerCase()}</b></div>)}</Panel>}
    </>}
    {area === "insumos" && <><FilterBar label="Filtros dos materiais A"><Input label="Buscar material" type="search" value={busca} onChange={event=>setBusca(event.target.value)} placeholder="Nome ou código"/><Select label="Ordenar por" value={ordem} onChange={event=>setOrdem(event.target.value)} options={[{value:"inicio",label:"Início recomendado"},{value:"valor",label:"Maior valor"},{value:"nome",label:"Nome"}]}/><Checkbox label="Só atrasados, sem pedido" checked={atrasados} onChange={event=>setAtrasados(event.target.checked)}/></FilterBar>
      {!materiais.length ? <EmptyState title="Nenhum material neste filtro" description={`${contar(supplyPlans.length,"material A planejado","materiais A planejados")} nesta obra.`} action={<Button secondary onClick={() => { setBusca(""); setAtrasados(false); }}>Limpar filtros</Button>}/>
      : <Panel style={{ overflow:"auto" }}><table className="arcd-data-table__table" style={{ width:"100%", borderCollapse:"collapse", minWidth:680 }}><thead><tr style={{ background:"var(--arcd-surface-muted)", color:"var(--arcd-text-secondary)", textAlign:"left" }}><th scope="col" style={celula}>Material</th>{COLUNAS.map(([label,,fim]) => <th key={label} scope="col" data-align={fim} style={celula}>{label}</th>)}<th scope="col" style={celula}>Risco</th></tr></thead><tbody>{materiais.map(item => <tr key={item.id} onClick={() => abrirDetalhe(item)} style={{ cursor:"pointer", borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)" }}><td style={{ ...celula, maxWidth:240 }}><SharedButton variant="link" className="whitespace-normal text-left" onClick={event => { event.stopPropagation(); abrirDetalhe(item); }}>{item.descricao}</SharedButton><span style={{ display:"block", color:"var(--arcd-text-secondary)" }}>{item.codigo || "Sem código"}</span></td>{COLUNAS.map(([label,valor,fim]) => <td key={label} data-align={fim} style={celula}>{valor(item,naCurva(item))}</td>)}<td style={{ ...celula, color:colorRisk(item.risco), fontWeight:600 }}>{nomeRisco(item.risco)}</td></tr>)}</tbody></table></Panel>}</>}
    {area === "gantt" && <Panel style={{ padding:"var(--arcd-space-3)" }}><b style={{ fontSize:"var(--arcd-type-body)" }}>Linha do tempo das compras</b><p style={{ margin:"var(--arcd-space-1) 0 var(--arcd-space-3)", color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Datas sugeridas para cada compra. Elas não mudam o cronograma da obra nem as datas aprovadas.</p>{supplyPlans.map(item => <div key={item.id} style={{ borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)", padding:"var(--arcd-space-2) 0" }}><div style={{ display:"flex", justifyContent:"space-between", gap:"var(--arcd-space-2)" }}><b style={{ fontSize:"var(--arcd-type-label)" }}>{item.codigo || "—"} · {item.descricao}</b><span style={{ fontSize:"var(--arcd-type-label)", color:colorRisk(item.risco), fontWeight:600 }}>Risco {nomeRisco(item.risco).toLowerCase()}</span></div><div style={{ display:"flex", gap:"var(--arcd-space-1)", overflowX:"auto", marginTop:"var(--arcd-space-2)" }}>{item.etapas.map(stage => <div key={stage.id} style={{ minWidth:135, padding:"var(--arcd-space-2)", background:"var(--arcd-surface-muted)", borderLeft:"var(--arcd-border-width) solid var(--arcd-border-strong)", borderRadius:"var(--arcd-radius-control)" }}><b style={{ fontSize:"var(--arcd-type-caption)" }}>{stage.nome}</b><span style={{ display:"block", fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)", marginTop:"var(--arcd-space-half)" }}>{date(stage.dataSugeridaInicio)} → {date(stage.dataSugeridaFim)}</span></div>)}</div></div>)}</Panel>}
    {area === "detalhe" && <Panel style={{ padding:"var(--arcd-space-3)" }}>{selected && <><div style={{ display:"flex", justifyContent:"space-between", gap:"var(--arcd-space-3)", flexWrap:"wrap" }}><div>{supplyPlans.length>1&&<Select label="Material" value={selected.id} onChange={event=>setSelectedId(event.target.value)} options={supplyPlans.map(item=>({value:item.id,label:item.descricao||item.codigo||"Sem código"}))}/>}<h2 style={{ margin:"var(--arcd-space-1) 0", fontSize:"var(--arcd-type-section-title)" }}>{selected.codigo || "—"} · {selected.descricao}</h2><p style={{ margin:0, fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)" }}>Curva aprovada em {date(String(activeSnapshot?.approvedAt || "").slice(0,10))} · {selected.perfilLeadTimeNome}</p></div><b style={{ color:colorRisk(selected.risco), fontSize:"var(--arcd-type-body)" }}>Risco {nomeRisco(selected.risco).toLowerCase()}</b></div><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(155px,1fr))", gap:"var(--arcd-space-2)", marginTop:"var(--arcd-space-3)" }}>{[["Peso no custo",pesoNoCusto(naCurva(selected))],["Valor",money(naCurva(selected)?.custoTotal)],["Quantidade",quantidade(selected.quantidadeNecessaria)],["Necessidade",date(selected.dataNecessidade)],["Início recomendado",date(selected.dataInicioSugerido)],["Data combinada",date(selected.dataCompromissada)],["Estoque livre",quantidade(selected.estoqueDisponivel)],["Pedidos abertos",quantidade(selected.quantidadePedidosAbertos)],["Saldo a comprar",quantidade(selected.quantidadeAComprar)],["Dias de sobra",selected.folgaDias == null ? "Sem previsão" : contar(selected.folgaDias,"dia útil","dias úteis")]].map(([label,value]) => <div key={label} style={{ background:"var(--arcd-surface-muted)", padding:"var(--arcd-space-2)", borderRadius:"var(--arcd-radius-control)" }}><small style={{ color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-caption)" }}>{label}</small><b style={{ display:"block", marginTop:"var(--arcd-space-half)", fontSize:"var(--arcd-type-body)" }}>{value}</b></div>)}</div><h3 style={{ fontSize:"var(--arcd-type-body)", margin:"var(--arcd-space-4) 0 var(--arcd-space-1)" }}>De onde vem a data de necessidade</h3><p style={{ margin:0, fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)" }}>É o início da primeira tarefa que usa este material: {(selected.memoriaNecessidade?.tarefas || []).map(ref => tasks.find(task => task.id === ref)?.nome || ref).join(", ") || "nenhuma tarefa ligada ainda"}.</p><h3 style={{ fontSize:"var(--arcd-type-body)", margin:"var(--arcd-space-4) 0 var(--arcd-space-1)" }}>Marcos sugeridos</h3>{selected.etapas.map(stage => <div key={stage.id} style={{ display:"grid", gridTemplateColumns:"1fr auto", borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)", padding:"var(--arcd-space-2) 0", gap:"var(--arcd-space-2)" }}><span><b style={{ fontSize:"var(--arcd-type-label)" }}>{stage.nome}</b><small style={{ display:"block", color:"var(--arcd-text-secondary)" }}>{contar(stage.duracaoDias,"dia útil","dias úteis")} · sugestão {date(stage.dataSugeridaInicio)} a {date(stage.dataSugeridaFim)}</small></span><span style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)" }}>{stage.dataCompromissada ? `Combinado para ${date(stage.dataCompromissada)}` : "Sem data combinada"}</span></div>)}<h3 style={{ fontSize:"var(--arcd-type-body)", margin:"var(--arcd-space-4) 0 var(--arcd-space-1)" }}>Risco e causa</h3><p style={{ margin:0, fontSize:"var(--arcd-type-label)", color:colorRisk(selected.risco) }}>{selected.causas?.length ? selected.causas.join(" · ") : "Nenhum bloqueio encontrado."}</p></>}</Panel>}
    {area === "config" && <Panel style={{ padding:"var(--arcd-space-3)", maxWidth:760 }}><h2 style={{ margin:0, fontSize:"var(--arcd-type-card-title)" }}>Limites das classes</h2><p style={{ color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", lineHeight:1.5 }}>Valem para todas as obras. Curvas já aprovadas, pedidos e datas combinadas não mudam; os novos limites entram na próxima proposta.</p><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:"var(--arcd-space-2)" }}><Input label="Limite da classe A (%)" type="number" min="1" max="94" value={limites?.limiteA ?? settings.abc.limiteA} error={erroLimite} onChange={mudarLimite("limiteA")}/><Input label="Limite da classe B (%)" type="number" min="2" max="100" value={limites?.limiteB ?? settings.abc.limiteB} onChange={mudarLimite("limiteB")}/></div><div style={{ marginTop:"var(--arcd-space-3)" }}><Button loading={salvando==="config"} disabled={!limites} onClick={saveSettings}>Salvar parâmetros</Button>{limites && <span role="status" style={{ marginLeft:"var(--arcd-space-2)", fontSize:"var(--arcd-type-label)", color:"var(--arcd-warning-text)" }}>Alterações não salvas</span>}</div><h3 style={{ fontSize:"var(--arcd-type-body)", margin:"var(--arcd-space-4) 0 var(--arcd-space-2)" }}>Perfis de prazo de fornecimento</h3>{profiles.map(profile => <div key={profile.id} style={{ padding:"var(--arcd-space-2) 0", borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)", fontSize:"var(--arcd-type-label)" }}><b>{profile.nome}</b><span style={{ color:"var(--arcd-text-secondary)" }}> · engenharia {profile.engenharia} + compra {profile.compra} + fornecimento {profile.fornecimento} + logística {profile.logistica} + margem {profile.buffer} = {profile.total} dias úteis</span></div>)}<p style={{ marginTop:"var(--arcd-space-3)", color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>O perfil soma os dias úteis entre pedir e receber. Ele só calcula a data sugerida; data combinada, previsão e realizado ficam separados.</p></Panel>}
  </Shell>;
}
