// Quem recebe o pedido de liberação do ponto. Nunca há endereço fixo no código:
// vale o e-mail aprovador das Configurações; sem ele, o e-mail do primeiro
// administrador ativo cadastrado; sem nenhum dos dois, fica vazio e a tela pede
// para configurar antes de enviar.
const valid = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());

/** @returns {{email:string, source:"config"|"admin"|"none"}} */
export function resolveApproverEmail(data = {}) {
  const configured = String(data?.config?.approverEmail || "").trim();
  if (valid(configured)) return { email: configured, source: "config" };
  const admin = (data?.usuarios || []).find(user => user?.role === "admin" && user.active !== false && valid(user.email));
  if (admin) return { email: String(admin.email).trim(), source: "admin" };
  return { email: "", source: "none" };
}
