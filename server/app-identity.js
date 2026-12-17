// Aceita apenas o sujeito retornado pelo autenticador do projeto configurado.
// Vínculos são criados pelo fluxo administrativo; e-mail é só identificador.
export function findLinkedAppUser(payload, authUser) {
  if (typeof authUser?.id !== "string" || !authUser.id) return null;
  const links = (payload?.usuarios || []).filter(user => user?.authUserId === authUser.id);
  return links.length === 1 && links[0].active !== false ? links[0] : null;
}
