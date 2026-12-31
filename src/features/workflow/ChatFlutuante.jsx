// @ts-check
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  apagarMensagemChat, dessilenciarUsuarioChat, enviarMensagemChat, listarMensagensChat,
  silenciarUsuarioChat, subirAnexoChat,
} from "../../api.js";
import { CompanyAssetImage, CompanyAssetLink } from "../../components/CompanyAsset.jsx";
import { Input } from "../../components/ui/input.jsx";
import { confirmar } from "../../design-system/confirmacao.js";
import { contar } from "../../design-system/copy.js";
import { Button as DesignSystemButton } from "../../design-system/primitives/Button.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { resolveMentionsInText, splitMentionText } from "../../domains/chat/mentions.js";
import { playChatMentionSound, playChatMessageSound } from "../../domains/chat/notification-sounds.js";
import { criarPollingAdaptativo } from "../../domains/sync/polling.js";
import { useBreakpoint } from "../../hooks/useBreakpoint.js";
import { arquivoComoDataUrl, comprimirImagem } from "../../legacy/files.js";
import { fmtDateFull } from "../../legacy/format.js";
import { Btn, Ic } from "../../legacy/ui.jsx";
import { ABRIR_CHAT_EVENT } from "./chat-events.js";

/** @typedef {import("../../domains/chat/contracts").ChatAttachment} ChatAttachment */
/** @typedef {import("../../domains/chat/contracts").ChatMessage} ChatMessage */
/** @typedef {import("../../domains/chat/contracts").ChatParticipant} ChatParticipant */
/** @typedef {import("../../domains/chat/contracts").ChatMute} ChatMute */

// O lançador usa o espaço do cabeçalho quando disponível. O chat acompanha toda a área autenticada.
// Cores do tema (F19, decisão do responsável em 23/12/2026): o chat deixou a paleta fixa do
// WhatsApp e acompanha os temas, inclusive o Noite.
export const CHAT_TONES = Object.freeze({
  // Cabeçalho na cor do menu do tema: azul-marinho no Preciso, azul-noite no Noite.
  header: "var(--arcd-nav-surface)",
  headerText: "var(--arcd-nav-brand-text)",
  accent: "var(--arcd-action-primary)",
  bubbleMine: "var(--arcd-action-primary-subtle)",
  bubbleTheirs: "var(--arcd-surface-elevated)",
  bg: "var(--arcd-surface-muted)",
  mentionBg: "color-mix(in srgb, var(--arcd-action-primary) 14%, transparent)",
  fileIcon: "var(--arcd-text-secondary)",
  downloadIcon: "var(--arcd-text-muted)",
});
const WA = CHAT_TONES;

/** @param {string} data */
const diaDaMensagem = data => {
  const dia = new Date(data), ontem = new Date();
  if (dia.toDateString() === ontem.toDateString()) return "Hoje";
  ontem.setDate(ontem.getDate() - 1);
  return dia.toDateString() === ontem.toDateString() ? "Ontem" : fmtDateFull(dia.toLocaleDateString("sv-SE"));
};

function IconeChat({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2C6.48 2 2 6.02 2 11c0 2.4 1.05 4.58 2.77 6.2L4 22l5.1-1.53C10.03 20.8 11 21 12 21c5.52 0 10-4.02 10-9s-4.48-10-10-10z" fill="currentColor"/>
    </svg>
  );
}

/** @param {import("../../domains/chat/contracts").FloatingChatProps} props */
export function ChatFlutuante({ currentUser, usuarios, showToast, bottomOffset=20, onUnread }) {
  const {bp}=useBreakpoint();
  // O botão mora no topo, ao lado de Ajuda. Sem o topo (ex.: Modo TV), volta a flutuar.
  const [launcherTarget,setLauncherTarget]=useState(/** @type {Element | null} */ (null));
  useLayoutEffect(()=>setLauncherTarget(document.querySelector('[data-chat-launcher-slot]')),[bp]);
  const [aberto, setAberto] = useState(false);
  const [gestaoAberta, setGestaoAberta] = useState(false);
  const [mensagens, setMensagens] = useState(/** @type {ChatMessage[]} */ ([]));
  const [mutados, setMutados] = useState(/** @type {ChatMute[]} */ ([]));
  // Falha de leitura não pode parecer conversa vazia: "carregando" → "" ou "erro".
  const [carga, setCarga] = useState(/** @type {"carregando" | "erro" | ""} */ ("carregando"));
  const [erroEnvio, setErroEnvio] = useState("");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [naoLidas, setNaoLidas] = useState(0);
  // O topo do celular guarda o Chat em "Mais opções" e mostra ali o aviso de mensagem não lida.
  useEffect(()=>{onUnread?.(naoLidas);},[naoLidas,onUnread]);
  const [temMencaoNaoLida, setTemMencaoNaoLida] = useState(false);
  const [mencaoParaAbrirId, setMencaoParaAbrirId] = useState(/** @type {string | null} */ (null));
  const [mencaoDestacadaId, setMencaoDestacadaId] = useState(/** @type {string | null} */ (null));
  const [mencaoQuery, setMencaoQuery] = useState(/** @type {string | null} */ (null));
  const [anexoPendente, setAnexoPendente] = useState(/** @type {ChatAttachment | null} */ (null));
  const [subindoAnexo, setSubindoAnexo] = useState(false);
  const scrollRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const inputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const fileInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const ultimoIdRef = useRef(/** @type {string | null} */ (null));
  const primeiraCargaRef = useRef(true);
  const abertoRef = useRef(false);
  const pollingRef = useRef(/** @type {ReturnType<typeof criarPollingAdaptativo>|null} */ (null));

  const ehAdmin = currentUser?.role === "admin";
  const usuariosMencionaveis = (usuarios || []).filter(u => u.active !== false && u.id !== currentUser?.id);

  /** @param {string} t */
  const mencoesNoTexto = t => resolveMentionsInText(t, usuariosMencionaveis);

  const carregarChat = useCallback(async () => {
    /** @type {import("../../domains/chat/contracts").ChatListResult} */
    const r = await Promise.resolve(listarMensagensChat()).catch(() => ({ ok: false }));
    setCarga(r.ok ? "" : "erro");
    if (!r.ok) return;
    const lista = r.mensagens || [];
    setMensagens(lista);
    setMutados(r.mutados || []);

    const ultima = lista[lista.length - 1];
    if (ultima && ultima.id !== ultimoIdRef.current) {
      const novas = ultimoIdRef.current
        ? lista.slice(lista.findIndex(m => m.id === ultimoIdRef.current) + 1)
        : [];
      const novasDeOutros = novas.filter(m => m.userId !== currentUser?.id && !m.deletedAt);
      if (novasDeOutros.length && !primeiraCargaRef.current) {
        const mencaoRecebida = novasDeOutros.find(m => (m.mentions || []).some(mm => mm.id === currentUser?.id));
        if (mencaoRecebida) {
          playChatMentionSound();
          showToast?.(`${mencaoRecebida.userName} mencionou você no chat.`, "info");
          if (!abertoRef.current) { setNaoLidas(n => n + novasDeOutros.length); setTemMencaoNaoLida(true); }
          setMencaoParaAbrirId(mencaoRecebida.id);
        } else {
          playChatMessageSound();
          if (!abertoRef.current) setNaoLidas(n => n + novasDeOutros.length);
        }
      }
      ultimoIdRef.current = ultima.id;
    }
    primeiraCargaRef.current = false;
  }, [currentUser?.id, showToast]);

  // 8 s com chat aberto, 30 s minimizado, 60 s com a aba oculta.
  useEffect(() => {
    if (!currentUser) return undefined;
    const polling = criarPollingAdaptativo({ tarefa: carregarChat, visivelMs: () => abertoRef.current ? 8000 : 30000, ocultoMs: 60000 });
    pollingRef.current = polling;
    polling.iniciar();
    return () => { pollingRef.current = null; polling.parar(); };
  }, [carregarChat, currentUser]);

  // Só desce quando chega mensagem nova: a consulta periódica não tira a pessoa do que está lendo.
  const ultimaId = mensagens[mensagens.length - 1]?.id;
  useEffect(() => {
    if (aberto && scrollRef.current && !mencaoParaAbrirId) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [ultimaId, aberto, mencaoParaAbrirId]);

  // Ao abrir o painel com uma menção pendente, pula direto para ela em vez de
  // rolar para o fim - é o motivo de o usuário ter clicado no sino.
  useEffect(() => {
    if (!aberto || !mencaoParaAbrirId) return;
    const el = scrollRef.current?.querySelector(`[data-msg-id="${mencaoParaAbrirId}"]`);
    el?.scrollIntoView({ block: "center" });
    setMencaoDestacadaId(mencaoParaAbrirId);
    setMencaoParaAbrirId(null);
    const t = setTimeout(() => setMencaoDestacadaId(null), 2400);
    return () => clearTimeout(t);
  }, [aberto, mencaoParaAbrirId, mensagens]);

  const abrirPainel = () => {
    const jaAberto = abertoRef.current;
    abertoRef.current = true; setAberto(true); setNaoLidas(0); setTemMencaoNaoLida(false);
    if (!jaAberto && !primeiraCargaRef.current) pollingRef.current?.atualizarAgora();
    else if (!jaAberto) pollingRef.current?.reagendar();
  };
  const fecharPainel = () => {
    abertoRef.current = false; setAberto(false); pollingRef.current?.reagendar();
  };
  // Outras telas (Comunicação) pedem para abrir a conversa sem duplicar o chat.
  // Ao abrir assim, o foco vai para o campo Mensagem (V-06), para a pessoa já poder escrever.
  const focarMensagem = useRef(false);
  useEffect(() => {
    const abrir = () => { focarMensagem.current = true; abrirPainel(); };
    window.addEventListener(ABRIR_CHAT_EVENT, abrir);
    return () => window.removeEventListener(ABRIR_CHAT_EVENT, abrir);
  }, []);
  useEffect(() => {
    if (!aberto || !focarMensagem.current) return;
    focarMensagem.current = false;
    inputRef.current?.focus();
  }, [aberto]);

  const euEstouMutado = mutados.some(m => m.userId === currentUser?.id);

  /** @param {string} valor */
  const aoDigitar = valor => {
    setTexto(valor); setErroEnvio("");
    const m = /@([^\s@]*)$/.exec(valor);
    setMencaoQuery(m ? m[1] : null);
  };

  /** @param {ChatParticipant} u */
  const escolherMencao = u => {
    setTexto(t => t.replace(/@([^\s@]*)$/, `@${u.nome} `));
    setMencaoQuery(null);
    inputRef.current?.focus();
  };

  const sugestoesMencao = mencaoQuery === null ? [] : usuariosMencionaveis
    .filter(u => String(u.nome || "").toLowerCase().includes(mencaoQuery.toLowerCase()))
    .slice(0, 6);

  /** @param {import("react").ChangeEvent<HTMLInputElement>} e */
  const escolherArquivo = async e => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setSubindoAnexo(true);
    try {
      const ehImagem = String(file.type || "").startsWith("image/");
      if (!ehImagem && file.size > 4 * 1024 * 1024) throw new Error("Arquivo muito grande (máx. 4 MB).");
      const dataUrl = ehImagem ? await comprimirImagem(file) : await arquivoComoDataUrl(file);
      const ext = (file.name.split(".").pop() || "").slice(0, 8);
      /** @type {import("../../domains/chat/contracts").ChatUploadResult} */
      const r = await subirAnexoChat({ dataUrl, ext });
      if (!r.ok || !r.url) throw new Error(r.error || "Falha ao enviar o arquivo.");
      setAnexoPendente({ url: r.url, name: file.name, type: file.type || "", size: file.size || 0 });
    } catch (err) {
      showToast?.(/** @type {Error} */ (err).message || "Falha ao enviar o arquivo.", "error");
    } finally {
      setSubindoAnexo(false);
    }
  };

  const enviar = async () => {
    const t = texto.trim();
    if (enviando || (!t && !anexoPendente)) return;
    setEnviando(true); setErroEnvio("");
    /** @type {import("../../domains/chat/contracts").ChatWriteResult} */
    const r = await Promise.resolve(enviarMensagemChat(t, { mentions: mencoesNoTexto(t), attachment: anexoPendente })).catch(() => ({ ok: false }));
    setEnviando(false);
    if (!r.ok) { setErroEnvio(r.error || "Não foi possível confirmar o envio. Confira a conversa antes de tentar de novo."); return; }
    setTexto(""); setAnexoPendente(null); setMencaoQuery(null);
    carregarChat();
  };

  /** @param {string} id @param {string} [conteudo] */
  const apagar = async (id, conteudo) => {
    if (!await confirmar({ title: "Apagar esta mensagem para todos?", description: conteudo ? `“${conteudo.slice(0, 120)}${conteudo.length > 120 ? "…" : ""}”` : undefined, confirmLabel: "Apagar mensagem", tone: "danger" })) return;
    /** @type {import("../../domains/chat/contracts").ChatWriteResult} */
    const r = await apagarMensagemChat(id);
    if (!r.ok) { showToast?.(r.error || "Não foi possível apagar.", "error"); return; }
    carregarChat();
  };

  /** @param {string} userId @param {boolean} mutadoAgora */
  const alternarMudo = async (userId, mutadoAgora) => {
    /** @type {import("../../domains/chat/contracts").ChatWriteResult} */
    const r = mutadoAgora ? await dessilenciarUsuarioChat(userId) : await silenciarUsuarioChat(userId);
    if (!r.ok) { showToast?.(r.error || "Não foi possível atualizar.", "error"); return; }
    carregarChat();
  };

  if (!currentUser) return null;
  const tentarDeNovo = <DesignSystemButton variant="secondary" size="sm" onClick={() => { setCarga("carregando"); carregarChat(); }}>Tentar de novo</DesignSystemButton>;
  const launcher=(
      <DesignSystemButton variant="secondary" size="icon" onClick={() => (aberto ? fecharPainel() : abrirPainel())} title="Comunicação da equipe" aria-label={aberto?"Fechar chat da equipe":"Abrir chat da equipe"} aria-expanded={aberto}
        className={["arcd-chat-launcher",launcherTarget?"":"arcd-chat-launcher--floating",temMencaoNaoLida?"chat-mention-pulse":""].filter(Boolean).join(" ")}>
        <IconeChat size={20} />
        <span className="app-header-action__label">Chat</span>
        {naoLidas > 0 && <span className="arcd-chat-launcher__count">{naoLidas > 99 ? "99+" : naoLidas}</span>}
      </DesignSystemButton>
  );

  return (
    <div className="no-print arcd-team-chat" style={/** @type {import("react").CSSProperties & {"--chat-bottom": string}} */ ({ "--chat-bottom":typeof bottomOffset==="number"?`${bottomOffset}px`:bottomOffset,position: "fixed", right: 20, bottom: bottomOffset, zIndex: 1300, display: "flex", flexDirection: "column", alignItems: "flex-end", fontFamily: "var(--arcd-font-sans)" })}>
      {aberto && (
        <div onKeyDown={e => {
          if (e.key !== "Escape" || e.defaultPrevented) return;
          fecharPainel();
          const lancador=/** @type {HTMLElement | null} */ (document.querySelector(".arcd-chat-launcher"));
          // No celular o botão fica dentro de "Mais opções": com o menu fechado, o foco volta ao botão do menu.
          (/** @type {HTMLElement | null} */ (lancador?.closest("details:not([open])")?.querySelector("summary"))||lancador)?.focus();
        }} style={{
          width: "min(360px, calc(100vw - 32px))", height: "min(520px, calc(100dvh - var(--chat-bottom) - 88px))",
          background: WA.bg, borderRadius: "var(--arcd-box-radius)", overflow: "hidden", marginBottom: "var(--arcd-space-3)",
          boxShadow: "var(--arcd-shadow-hairline)", display: "flex", flexDirection: "column",
          border: "var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-border-strong) 8%, transparent)",
        }}>
          {/* Cabeçalho estilo WhatsApp */}
          <div style={{ background: WA.header, color: WA.headerText, padding: "var(--arcd-space-3) var(--arcd-space-3)", display: "flex", alignItems: "center", gap: "var(--arcd-space-2)", flexShrink: 0 }}>
            <div style={{ width: 34, height: 34, borderRadius: "var(--arcd-radius-pill)", background: "color-mix(in srgb, var(--arcd-surface-elevated) 18%, transparent)", display: "grid", placeItems: "center", flexShrink: 0 }}>
              <IconeChat size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Comunicação da equipe</p>
              <p style={{ fontSize:"var(--arcd-type-label)", opacity: .8 }}>{contar((usuarios || []).filter(u => u.active !== false).length,"participante","participantes")}</p>
            </div>
            {ehAdmin && (
              <button onClick={() => setGestaoAberta(v => !v)} title="Gerenciar grupo" aria-label="Gerenciar grupo"
                style={{ background: "transparent", border: 0, color: WA.headerText, opacity: .85, cursor: "pointer", padding: "var(--arcd-space-1)" }}>
                <Ic n="settings" s={16} />
              </button>
            )}
            <button onClick={fecharPainel} title="Minimizar" aria-label="Minimizar"
              style={{ background: "transparent", border: 0, color: WA.headerText, cursor: "pointer", padding: "var(--arcd-space-1)" }}>
              <Ic n="chevron" s={16} />
            </button>
          </div>

          {gestaoAberta ? (
            <div style={{ flex: 1, overflowY: "auto", background: "var(--arcd-surface-elevated)", padding: "var(--arcd-space-3)" }}>
              <Btn size="sm" v="quiet" onClick={() => setGestaoAberta(false)}><Ic n="chevL" /> Voltar para a conversa</Btn>
              <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:600, color: "var(--arcd-text-secondary)", marginBottom: "var(--arcd-space-2)" }}>Silenciar participantes</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-1)" }}>
                {(usuarios || []).filter(u => u.active !== false && u.id !== currentUser?.id).map(u => {
                  const mutado = mutados.some(m => m.userId === u.id);
                  return (
                    <div key={u.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)", padding: "var(--arcd-space-2) 0", borderTop: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                      <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-primary)" }}>{u.nome}</span>
                      <Btn size="sm" v={mutado ? "secondary" : "ghost"} onClick={() => alternarMudo(u.id, mutado)}>{mutado ? "Voltar a ouvir" : "Silenciar"}</Btn>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {carga === "erro" && mensagens.length > 0 && <div role="alert" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--arcd-space-2)", padding: "var(--arcd-space-2)", background: "var(--arcd-surface-elevated)", color: "var(--arcd-text-primary)", fontSize: "var(--arcd-type-label)" }}>As mensagens pararam de atualizar.{tentarDeNovo}</div>}
              <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--arcd-space-1)", padding: "var(--arcd-space-2) var(--arcd-space-2)" }}>
                {!mensagens.length && <div role={carga === "erro" ? "alert" : "status"} style={{ display: "grid", justifyItems: "center", gap: "var(--arcd-space-2)", fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", textAlign: "center", marginTop: "var(--arcd-space-5)" }}>
                  {carga === "carregando" ? "Carregando as mensagens…" : carga === "erro" ? <>Não foi possível carregar as mensagens. Confira a internet.{tentarDeNovo}</> : "Nenhuma mensagem ainda. Comece a conversa."}
                </div>}
                {mensagens.map((m, i) => {
                  const dia = diaDaMensagem(m.createdAt);
                  const minha = m.userId === currentUser?.id;
                  const apagada = !!m.deletedAt;
                  const destacada = mencaoDestacadaId === m.id;
                  return (
                    <Fragment key={m.id}>
                    {(!i || dia !== diaDaMensagem(mensagens[i - 1].createdAt)) && <p style={{ alignSelf: "center", fontSize: "var(--arcd-type-caption)", color: "var(--arcd-text-secondary)" }}>{dia}</p>}
                    <div data-msg-id={m.id} style={{ alignSelf: minha ? "flex-end" : "flex-start", maxWidth: "82%", display: "flex", alignItems: "flex-end", gap: "var(--arcd-space-1)" }}>
                      <div className={destacada ? "chat-msg-flash" : ""} style={{
                        padding: "var(--arcd-space-1) var(--arcd-space-2)", borderRadius: "var(--arcd-box-radius)", background: apagada ? "var(--arcd-surface-subtle)" : (minha ? WA.bubbleMine : WA.bubbleTheirs),
                        boxShadow: "var(--arcd-shadow-hairline)",
                      }}>
                        {!minha && !apagada && <p style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, color: "var(--arcd-info-text)", marginBottom: 1 }}>{m.userName}</p>}
                        {!apagada && m.attachment && (
                          m.attachment.type?.startsWith("image/") ? (
                            <CompanyAssetLink href={m.attachment.url} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginBottom: m.text ? "var(--arcd-space-1)" : "var(--arcd-space-half)" }}>
                              <CompanyAssetImage src={m.attachment.url} alt={m.attachment.name} style={{ maxWidth: "100%", maxHeight: 180, borderRadius: "var(--arcd-radius-control)", display: "block" }} />
                            </CompanyAssetLink>
                          ) : (
                            <CompanyAssetLink href={m.attachment.url} target="_blank" rel="noopener noreferrer" style={{
                              display: "flex", alignItems: "center", gap: "var(--arcd-space-1)", padding: "var(--arcd-space-1) var(--arcd-space-2)", borderRadius: "var(--arcd-radius-control)",
                              background: "color-mix(in srgb, var(--arcd-surface-inverse) 5%, transparent)", marginBottom: m.text ? "var(--arcd-space-1)" : "var(--arcd-space-half)", textDecoration: "none",
                            }}>
                              <Ic n="file" s={16} color={WA.fileIcon} />
                              <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-primary)", fontWeight:600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{m.attachment.name}</span>
                              <Ic n="download" s={13} color={WA.downloadIcon} />
                            </CompanyAssetLink>
                          )
                        )}
                        {(m.text || apagada) && <p style={{ fontSize: "var(--arcd-type-body)", color: apagada ? "var(--arcd-text-secondary)" : "var(--arcd-text-primary)", fontStyle: apagada ? "italic" : "normal", lineHeight: 1.35, wordBreak: "break-word" }}>
                          {apagada ? "Mensagem apagada pelo administrador" : splitMentionText(m.text, m.mentions).map((part, index) => part.mentioned
                            ? <b key={index} style={{ color: WA.accent, background: WA.mentionBg, borderRadius:"var(--arcd-radius-control)", padding:"0 var(--arcd-space-half)" }}>{part.text}</b>
                            : <span key={index}>{part.text}</span>)}
                        </p>}
                        <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", textAlign: "right", marginTop: "var(--arcd-space-half)" }}>
                          {new Date(m.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                      {ehAdmin && !apagada && <RecordMore label={`Mais ações da mensagem de ${m.userName}`}>
                        <Btn size="sm" v="destructive" onClick={() => apagar(m.id, m.text || m.attachment?.name)}>Apagar mensagem</Btn>
                      </RecordMore>}
                    </div>
                    </Fragment>
                  );
                })}
              </div>
              <div style={{ padding: "var(--arcd-space-2)", background: "var(--arcd-surface-subtle)", flexShrink: 0, position: "relative" }}>
                {sugestoesMencao.length > 0 && (
                  <div style={{
                    position: "absolute", left: 8, right: 8, bottom: "100%", marginBottom: "var(--arcd-space-1)", background: "var(--arcd-surface-elevated)",
                    borderRadius: "var(--arcd-box-radius)", boxShadow: "var(--arcd-shadow-hairline)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", overflow: "hidden", zIndex: 2,
                  }}>
                    {sugestoesMencao.map(u => (
                      <button key={u.id} onClick={() => escolherMencao(u)} style={{
                        display: "flex", alignItems: "center", gap: "var(--arcd-space-2)", width: "100%", padding: "var(--arcd-space-2) var(--arcd-space-2)",
                        border: 0, background: "transparent", cursor: "pointer", textAlign: "left",
                      }}>
                        <span style={{
                          width: 24, height: 24, borderRadius: "var(--arcd-radius-pill)", background: WA.header, color: WA.headerText,
                          fontSize:"var(--arcd-type-label)", fontWeight:600, display: "grid", placeItems: "center", flexShrink: 0,
                        }}>{(u.nome || "?").slice(0, 1).toUpperCase()}</span>
                        <span style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-primary)", fontWeight:600 }}>{u.nome}</span>
                      </button>
                    ))}
                  </div>
                )}
                {anexoPendente && (
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--arcd-space-2)", marginBottom: "var(--arcd-space-2)", padding: "var(--arcd-space-1) var(--arcd-space-2)", background: "var(--arcd-surface-elevated)", borderRadius: "var(--arcd-box-radius)", border: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                    {anexoPendente.type?.startsWith("image/")
                      ? <img src={anexoPendente.url} alt="" style={{ width: 32, height: 32, objectFit: "cover", borderRadius: "var(--arcd-radius-control)" }} />
                      : <Ic n="file" s={16} color={WA.fileIcon} />}
                    <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-primary)", fontWeight:600, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{anexoPendente.name}</span>
                    <button onClick={() => setAnexoPendente(null)} title="Remover anexo" aria-label="Remover anexo"
                      style={{ background: "transparent", border: 0, color: "var(--arcd-text-secondary)", cursor: "pointer", padding: "var(--arcd-space-half)" }}>
                      <Ic n="x" s={13} />
                    </button>
                  </div>
                )}
                {erroEnvio && <p role="alert" style={{ fontSize: "var(--arcd-type-label)", color: "var(--arcd-danger-text)", marginBottom: "var(--arcd-space-1)" }}>{erroEnvio}</p>}
                <div style={{ display: "flex", gap: "var(--arcd-space-2)" }}>
                  <input ref={fileInputRef} type="file" onChange={escolherArquivo} style={{ display: "none" }}
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,audio/*" />
                  <DesignSystemButton variant="quiet" size="icon" onClick={() => fileInputRef.current?.click()} disabled={euEstouMutado} loading={subindoAnexo}
                    title="Anexar arquivo (até 4 MB; fotos são reduzidas)" aria-label="Anexar arquivo">{!subindoAnexo && <Ic n="attach" s={16} />}</DesignSystemButton>
                  <Input ref={inputRef} aria-label="Mensagem" value={texto} onChange={e => aoDigitar(e.target.value)} disabled={euEstouMutado || enviando}
                    onKeyDown={e => {
                      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); }
                      if (e.key === "Escape" && mencaoQuery !== null) { e.preventDefault(); setMencaoQuery(null); }
                    }}
                    placeholder={euEstouMutado ? "Você foi silenciado" : "Mensagem · use @ para marcar alguém"}
                    style={{ flex:1 }} />
                  <DesignSystemButton size="icon" onClick={enviar} disabled={euEstouMutado || (!texto.trim() && !anexoPendente)} loading={enviando} title="Enviar" aria-label="Enviar">{!enviando && <Ic n="chevR" s={15} />}</DesignSystemButton>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {launcherTarget?createPortal(launcher,launcherTarget):launcher}
    </div>
  );
}
