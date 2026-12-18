// Liga a sessão do Supabase Auth a um operador do ArcD.
// O vínculo por authUserId vence sempre. O e-mail só identifica operador que
// ainda não tem conta vinculada (contas antigas): um operador já ligado a outra
// conta nunca é encontrado pelo e-mail, senão quem cria uma conta com o e-mail
// dele entra no lugar de outra pessoa — e, com a descoberta de empresa, em outra
// empresa. E-mail vazio nunca casa (achado de 24/08/2026).
export function findLinkedOperator(usuarios, authUser) {
  if (!authUser) return null;
  const todos = (usuarios || []).filter(Boolean);
  const ativos = todos.filter(u => u.active !== false);
  // Conta vinculada a operador desativado não entra por outro cadastro com o mesmo e-mail.
  const vinculado = authUser.id ? todos.find(u => u.authUserId === authUser.id) : null;
  if (vinculado) return vinculado.active !== false ? vinculado : null;
  const email = String(authUser.email || "").trim().toLowerCase();
  if (!email) return null;
  return ativos.find(u => !u.authUserId && String(u.email || "").trim().toLowerCase() === email) || null;
}
