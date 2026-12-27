// @ts-check
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adicionarAjusteRanking, listarAjustesRanking, removerAjusteRanking } from "../../api.js";
import { confirmar } from "../../design-system/confirmacao.js";
import { contar } from "../../design-system/copy.js";
import { EmptyState, ErrorState } from "../../design-system/patterns/FeedbackState.jsx";
import { FormSection } from "../../design-system/patterns/FormSection.jsx";
import { Button } from "../../design-system/primitives/Button.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { getObraAttendanceSummary } from "../../domains/ponto/attendance-engine.js";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { fmtDateFull, today } from "../../legacy/format.js";
import { chaveDaTentativa } from "../../lib/tentativa.js";
import { Btn, Ic, Inp, LoadingState, Modal, PageHero, TabRow } from "../../legacy/ui.jsx";
import { SectorTasks } from "./SectorTasks.jsx";
import { useWorkflow } from "./WorkflowNavigation.jsx";
import { ABRIR_CHAT_EVENT } from "./chat-events.js";

/** @typedef {import("./communication-contract").RankingAdjustment} RankingAdjustment */
/** @typedef {import("./communication-contract").CommunicationUser} CommunicationUser */

/** @param {{role?: string}|null|undefined} user */
const ehAdminDe = user => user?.role === "admin";

/** @param {import("./communication-contract").CommunicationProps} props */
export function Comunicacao({ data, currentUser, showToast }) {

  const {navigate}=/** @type {{navigate: null | ((tabId: string, scope: object, options?: object) => void)}} */ (useWorkflow());
  const [aba, setAba] = useWorkspaceState("chat", "aba", "notificacoes");
  const podeCadastrarUsuario = ehAdminDe(currentUser) && podeAcessarAba(currentUser, "admin_central");
  const ehAdmin = currentUser?.role === "admin";

  //  Notificações: checklist de prioridades por engenheiro de campo
  const engenheiros = useMemo(() => (data.usuarios || []).filter(u => u.active !== false && u.role === "engenheiro"), [data.usuarios]);
  const hoje = today();
  /** @type {{obraId: string, hasTeam: boolean, completed: boolean}[]} */
  const resumoAtendimento = useMemo(() => getObraAttendanceSummary(data, hoje), [data, hoje]);

  const checklistPorUsuario = useMemo(() => engenheiros.map(u => {
    const obrasDele = (data.obras || []).filter(o => o.engineerId === u.id && o.status !== "done");
    // A primeira obra pendente vai junto no atalho, para a tela abrir já nela.
    const obraSemPonto = obrasDele.find(o => {
      const s = resumoAtendimento.find(x => x.obraId === o.id);
      return s?.hasTeam && !s.completed;
    })?.id;
    const obraSemDiario = obrasDele.find(o => !(data.rdos || []).some(r => r.obraId === o.id && r.data === hoje))?.id;
    const conferenciasAbertas = (data.conferencias || []).filter(c=>c.status!=="cancelada").flatMap(c => (c.pendencias || [])
      .filter(p => !["resolvida","cancelada"].includes(p.status) && p.responsavelAjusteId === u.id).map(() => c.obraId));
    return { usuario: u, semObra: !obrasDele.length, pontoOk: !obraSemPonto, diarioOk: !obraSemDiario, conferenciasOk: !conferenciasAbertas.length, pendenciasAbertas: conferenciasAbertas.length, obraSemPonto, obraSemDiario, obraConferencia: conferenciasAbertas[0] };
  }), [engenheiros, data.obras, data.rdos, data.conferencias, resumoAtendimento, hoje]);

  //  Ranking
  const [ajustes, setAjustes] = useState(/** @type {RankingAdjustment[] | null} */ (null));
  const [ajusteModal, setAjusteModal] = useState(/** @type {{usuario: CommunicationUser} | null} */ (null));
  const [pontosForm, setPontosForm] = useState("");
  const [motivoForm, setMotivoForm] = useState("");
  const [erros, setErros] = useState(/** @type {{pontos?: string, motivo?: string}} */ ({}));
  const pontosRef = useRef(/** @type {HTMLInputElement | null} */ (null)), motivoRef = useRef(/** @type {HTMLTextAreaElement | null} */ (null));
  const [erroRanking, setErroRanking] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const enviando = useRef(false), tentativa = useRef(null);

  const carregarRanking = useCallback(async () => {
    /** @type {import("./communication-contract").RankingListResult} */
    const r = await listarAjustesRanking();
    setErroRanking(!r.ok);
    if (r.ok) setAjustes(r.ajustes || []);
  }, []);

  useEffect(() => { if (aba === "ranking") carregarRanking(); }, [aba, carregarRanking]);

  const ranking = useMemo(() => checklistPorUsuario.map(c => {
    const meusAjustes = (ajustes || []).filter(a => a.userId === c.usuario.id);
    const pontosManual = meusAjustes.reduce((s, a) => s + Number(a.pontos || 0), 0);
    const pontosAutomaticos = (c.pontoOk ? 10 : 0) + (c.diarioOk ? 10 : 0) + (c.conferenciasOk ? 10 : 0);
    return { ...c, pontosManual, pontosAutomaticos, total: pontosAutomaticos + pontosManual };
  }).sort((a, b) => b.total - a.total), [checklistPorUsuario, ajustes]);

  const salvarAjuste = async () => {
    if (!ajusteModal || enviando.current) return;
    const pts = Number(pontosForm);
    const faltas = { ...(!pts && { pontos: "Informe os pontos, diferentes de zero." }), ...(!motivoForm.trim() && { motivo: "Justifique o ajuste." }) };
    setErros(faltas);
    if (faltas.pontos || faltas.motivo) { (faltas.pontos ? pontosRef : motivoRef).current?.focus(); return; }
    enviando.current = true; setSalvando(true);
    /** @type {import("./communication-contract").RankingWriteResult} */
    const r = await adicionarAjusteRanking(ajusteModal.usuario.id, pts, motivoForm.trim(), chaveDaTentativa(tentativa, "ajuste", [ajusteModal.usuario.id, pts, motivoForm.trim()])).finally(() => { enviando.current = false; setSalvando(false); });
    if (!r.ok) { showToast(r.error || "Não foi possível salvar.", "error"); return; }
    tentativa.current = null; setAjusteModal(null);
    carregarRanking();
    showToast("Ajuste registrado.");
  };

  /** @param {number} pontos */
  const comSinal = pontos => `${pontos > 0 ? "+" : ""}${contar(pontos, "ponto", "pontos")}`;

  /** @param {RankingAdjustment} ajuste @param {string} nome */
  const removerAjuste = async ({ id, pontos, motivo }, nome) => {
    if (!await confirmar({ title: `Remover o ajuste de ${nome}?`, description: `${comSinal(Number(pontos))} · ${motivo}\nO total do ranking muda e o ajuste não volta.`, confirmLabel: "Remover ajuste", tone: "danger" })) return;
    /** @type {import("./communication-contract").RankingWriteResult} */
    const r = await removerAjusteRanking(id);
    if (!r.ok) { showToast(r.error || "Não foi possível remover.", "error"); return; }
    carregarRanking();
    showToast("Ajuste removido.");
  };

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHero
        title="Comunicação"
        description="Conversa da equipe, prioridades do dia e tarefas de conferência."
      />
      <TabRow tabs={[["notificacoes", "Conversa e prioridades"], ["ranking", "Ranking"]]} active={aba} onChange={setAba}/>

      {aba === "notificacoes" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)" }}>
          {/* A tela abre na conversa (VG-6); as tarefas de conferência vêm depois, como seção secundária. */}
          <FormSection title="Conversa da equipe" description="O chat abre sem sair desta tela. Uma mensagem não aprova nem valida nada: registre a decisão na área responsável.">
            <span><Button variant="primary" onClick={() => window.dispatchEvent(new CustomEvent(ABRIR_CHAT_EVENT))}>Abrir conversa da equipe</Button></span>
          </FormSection>
          <FormSection title="Prioridades da equipe" description="Situação de hoje por engenheiro de campo: ponto, diário de obra e conferências.">
          {!checklistPorUsuario.length && <EmptyState inset headingLevel={3} title="Nenhum engenheiro de campo cadastrado"
            description={podeCadastrarUsuario?"Cadastre o usuário com o perfil Engenheiro e escolha as obras dele para acompanhar o ponto, o diário e as conferências aqui.":"Peça ao administrador para cadastrar os engenheiros de campo na Central do administrador."}
            action={podeCadastrarUsuario&&navigate?<Button variant="secondary" onClick={() => navigate("admin_central", {}, { action: "open-users" })}>Cadastrar engenheiro</Button>:null}/>}
          {checklistPorUsuario.map(c => (
            <div key={c.usuario.id} style={{ padding: "var(--arcd-space-2) 0", borderBlockStart: "var(--arcd-border-width) solid var(--arcd-border-subtle)" }}>
              <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:600, color: "var(--arcd-text-primary)" }}>{c.usuario.nome}</p>
              {c.semObra && <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-1)" }}>Sem obra vinculada: não há ponto nem diário para conferir.</p>}
              <div style={{ display: "flex", alignItems: "center", gap: "var(--arcd-space-3)", marginTop: "var(--arcd-space-1)", flexWrap: "wrap" }}>
                {/** @type {const} */ ([["Ponto", c.pontoOk, "ponto", c.obraSemPonto], ["Diário de obra", c.diarioOk, "rdo", c.obraSemDiario], ["Conferências", c.conferenciasOk, "conferencia", c.obraConferencia]]).filter(([, , tela]) => !c.semObra || tela === "conferencia").map(([l, ok, tela, obraId]) => ok
                  ? <span key={l} style={{ display: "inline-flex", alignItems: "center", gap: "var(--arcd-space-1)", fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}><Ic n="check" s={12}/>{l} em dia</span>
                  : navigate && podeAcessarAba(currentUser, tela)
                    ? <Button key={l} size="sm" variant="secondary" onClick={() => navigate(tela, { obraId })}><Ic n="alert" s={12} color="var(--arcd-danger-text)"/>{l}: abrir pendência</Button>
                    : <span key={l} style={{ display: "inline-flex", alignItems: "center", gap: "var(--arcd-space-1)", fontSize:"var(--arcd-type-label)", color: "var(--arcd-danger-text)", fontWeight:600 }}><Ic n="alert" s={12} color="var(--arcd-danger-text)"/>{l} pendente</span>)}
              </div>
              {!c.conferenciasOk && <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-1)" }}>{contar(c.pendenciasAbertas,"pendência","pendências")} de conferência em aberto.</p>}
            </div>
          ))}
          </FormSection>
          <SectorTasks data={data} user={currentUser}/>
        </div>
      )}

      {aba === "ranking" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)" }}>
          <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Cada item em dia hoje (ponto, diário de obra e conferências) vale 10 pontos. O administrador pode somar ou descontar pontos, sempre com justificativa.</p>
          {erroRanking && <ErrorState headingLevel={2} title="Os ajustes do ranking não carregaram" description="Os totais abaixo podem estar sem os pontos dados ou descontados pelo administrador." action={<Button variant="secondary" onClick={carregarRanking}>Tentar de novo</Button>}/>}
          {!ranking.length && <EmptyState headingLevel={2} title="Ninguém no ranking ainda" description="O ranking reúne os engenheiros de campo ativos. Quando houver um cadastrado, os pontos do dia aparecem aqui."/>}
          {!ajustes && !erroRanking && ranking.length > 0 ? <LoadingState label="o ranking"/> : ranking.map((r, idx) => (
            <div key={r.usuario.id} className="mrc-box mrc-box--padded flex items-center justify-between gap-2">
              <div style={{ display: "flex", alignItems: "center", gap: "var(--arcd-space-2)", minWidth: 0 }}>
                <span style={{ fontSize: "var(--arcd-type-body)", fontWeight:600, color: "var(--arcd-text-secondary)", width: 20 }}>{idx + 1}º</span>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:600, color: "var(--arcd-text-primary)" }}>{r.usuario.nome}</p>
                  <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>{contar(r.pontosAutomaticos, "ponto", "pontos")} de hoje{r.pontosManual ? ` · ${comSinal(r.pontosManual)} de ajuste` : ""}</p>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--arcd-space-2)", flexShrink: 0 }}>
                <b style={{ fontSize: "var(--arcd-type-card-title)", color: "var(--arcd-text-primary)" }}>{r.total}</b>
                {ehAdmin && <Btn size="sm" v="ghost" onClick={() => { tentativa.current = null; setErros({}); setPontosForm(""); setMotivoForm(""); setAjusteModal({ usuario: r.usuario }); }}><Ic n="edit" s={11} /> Ajustar</Btn>}
              </div>
            </div>
          ))}
          {ehAdmin && !!ajustes?.length && (
            <div style={{ marginTop: "var(--arcd-space-2)" }}>
              <h2 style={{ fontSize:"var(--arcd-type-card-title)", marginBottom: "var(--arcd-space-1)" }}>Histórico de ajustes</h2>
              {ajustes.map(a => {
                const nome = (data.usuarios || []).find(x => x.id === a.userId)?.nome || "Usuário";
                return (
                  <div key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: "var(--arcd-space-2)", alignItems: "center", padding: "var(--arcd-space-2) 0", borderTop: `var(--arcd-border-width) solid var(--arcd-border-subtle)` }}>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize:"var(--arcd-type-label)" }}><b>{nome}</b> {comSinal(Number(a.pontos))} · {a.motivo}</p>
                      <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>{a.criadoPor} · {fmtDateFull(String(a.criadoEm || "").slice(0, 10))}</p>
                    </div>
                    <RecordMore label={`Mais ações do ajuste de ${nome}`}><Btn size="sm" v="danger" onClick={() => removerAjuste(a, nome)}>Remover ajuste</Btn></RecordMore>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {ajusteModal && (
        <Modal title={`Ajustar ranking · ${ajusteModal.usuario.nome}`} onClose={() => setAjusteModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)" }}>
            <Inp label="Pontos (use negativo para descontar) *" type="number" inputRef={pontosRef} error={erros.pontos} value={pontosForm} onChange={setPontosForm} placeholder="Ex.: 10 ou -5" />
            <Inp label="Justificativa *" inputRef={motivoRef} error={erros.motivo} value={motivoForm} onChange={setMotivoForm} multiline placeholder="Ex.: Entregou o diário atrasado três vezes na semana." />
            <div style={{ display: "flex", gap: "var(--arcd-space-2)" }}>
              <Btn v="ghost" disabled={salvando} onClick={() => setAjusteModal(null)} full>Cancelar</Btn>
              <Btn onClick={salvarAjuste} full loading={salvando && "Salvando…"}>Salvar ajuste</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
