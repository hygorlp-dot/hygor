import { SAVE_QUEUE_STATE } from "../../domains/sync/save-queue.js";

const hora = (/** @type {Date} */ data) => data.toLocaleTimeString("pt-BR", { hour:"2-digit", minute:"2-digit" });

/**
 * Textos do estado de salvamento. `label` é o texto completo (computador e leitor de tela);
 * `short` é o texto curto do celular, para o estado continuar escrito e não virar só um ponto colorido.
 * @param {string} state
 * @param {{lastSavedAt?: Date|null, recoveryAvailable?: boolean}} [opcoes]
 */
export function saveStatusText(state, { lastSavedAt = null, recoveryAvailable = false } = {}) {
  if (state === SAVE_QUEUE_STATE.IDLE) {
    if (recoveryAvailable) return { label:"Edição protegida pendente", short:"Pendente", tone:"warning" };
    if (lastSavedAt) return { label:`Salvo às ${hora(lastSavedAt)}`, short:`Salvo ${hora(lastSavedAt)}`, tone:"success" };
    return { label:"Dados sincronizados", short:"Salvo", tone:"success" };
  }
  return {
    [SAVE_QUEUE_STATE.SAVING]:{ label:"Salvando alterações...", short:"Salvando…", tone:"info" },
    [SAVE_QUEUE_STATE.RETRY_SCHEDULED]:{ label:"Tentando salvar novamente...", short:"Tentando…", tone:"warning" },
    [SAVE_QUEUE_STATE.OFFLINE]:{ label:"Sem conexão · não salvo", short:"Sem conexão", tone:"warning" },
    [SAVE_QUEUE_STATE.CONFLICT]:{ label:"Conflito de salvamento", short:"Conflito", tone:"danger" },
    [SAVE_QUEUE_STATE.FAILED]:{ label:"Alterações ainda não salvas", short:"Não salvo", tone:"danger" },
  }[state] || { label:"Verificando salvamento...", short:"Verificando…", tone:"neutral" };
}

const TONE_COLOR = {
  success:"var(--arcd-success-text)", warning:"var(--arcd-warning-text)", danger:"var(--arcd-danger-text)",
  info:"var(--arcd-info-text)", neutral:"var(--arcd-text-secondary)",
};

/** Estado de salvamento do topo: texto completo no computador e curto no celular (CSS), sempre com role=status. */
export function SaveStatus({ state, lastSavedAt = null, recoveryAvailable = false }) {
  const texto = saveStatusText(state, { lastSavedAt, recoveryAvailable });
  return <div className="app-save-status" data-testid="save-status" data-state={state} data-tone={texto.tone} role="status" aria-live="polite"
    title={texto.label} style={{ "--save-status-color":TONE_COLOR[texto.tone] }}>
    <span aria-hidden="true" className="app-save-status-dot"/>
    <span className="app-save-status-label">{texto.label}</span>
    <span aria-hidden="true" className="app-save-status-short">{texto.short}</span>
  </div>;
}
