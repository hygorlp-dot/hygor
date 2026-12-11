// @ts-check
// Endereço da tela no trecho "#/..." da URL: permite voltar/avançar pelo navegador,
// recarregar na mesma tela e enviar o link a um colega. Formatos:
//   #/<tela>                         ex.: #/cmp
//   #/<tela>/<obra>                  ex.: #/obras/o1
//   #/<tela>/<obra>/pedido/<pedido>  ex.: #/cmp/o1/pedido/p9
// O endereço só escolhe o que abrir; a permissão continua sendo conferida por quem
// navega (abas permitidas e restrição de obra do usuário).

/** @typedef {{ tabId: string, obraId: string, record: null | { type: "pedido", id: string } }} ScreenAddress */

const clean = (/** @type {string} */ part) => { try { return decodeURIComponent(part); } catch { return ""; } };

/** @param {string} hash @returns {ScreenAddress | null} */
export function parseScreenAddress(hash) {
  const text = String(hash || "");
  if (!text.startsWith("#/")) return null;
  const [tabId, obraId = "", kind = "", id = ""] = text.slice(2).split("/").map(clean);
  if (!/^[a-z0-9_]+$/i.test(tabId)) return null;
  return { tabId, obraId, record: kind === "pedido" && id ? { type: "pedido", id } : null };
}

/** @param {{ tabId: string, obraId?: string, record?: ScreenAddress["record"] }} address */
export function formatScreenAddress({ tabId, obraId = "", record = null }) {
  const parts = [tabId, ...(obraId || record ? [obraId] : []), ...(record ? [record.type, record.id] : [])];
  return `#/${parts.map(encodeURIComponent).join("/")}`;
}

/** Link completo para colar numa mensagem. @param {Parameters<typeof formatScreenAddress>[0]} address */
export const screenLink = address => `${window.location.origin}${window.location.pathname}${formatScreenAddress(address)}`;
