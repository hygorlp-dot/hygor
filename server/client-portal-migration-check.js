// Conferência das funções administrativas do Portal do Cliente depois da
// migration: existem, o servidor (service_role) executa e o público não.
export const CLIENT_PORTAL_FUNCTIONS = Object.freeze(["client_portal_manage","client_portal_change_password"]);

/** @param {{name:string,service:boolean,anon:boolean,authenticated:boolean,definer?:boolean}[]} rows */
export function clientPortalFunctionIssues(rows = []) {
  const issues = [];
  for (const name of CLIENT_PORTAL_FUNCTIONS) {
    const found = rows.filter(row => row.name === name);
    if (!found.length) { issues.push(`função ausente: ${name}`); continue; }
    if (found.length > 1) issues.push(`mais de uma versão de ${name}`);
    for (const row of found) {
      if (!row.service) issues.push(`${name} sem permissão para service_role`);
      if (row.anon || row.authenticated) issues.push(`${name} acessível a anon/authenticated`);
    }
  }
  return issues;
}
