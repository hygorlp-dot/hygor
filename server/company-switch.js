import { assertCompanyReady, COMPANIES, currentCompany, isolationEnabled, runWithCompany } from "./company-context.js";
import { findLinkedOperator } from "./auth-user-match.js";

// Decide só se o seletor de empresa aparece para quem não é administrador. Não
// autoriza nada: a carga pedida na outra empresa volta a autenticar a pessoa na
// lista de usuários de lá. Por isso basta o índice de login (leve) e qualquer
// falha apenas esconde o seletor, sem derrubar o acesso à empresa atual.
export function createCompanySwitchCheck({ db, lerIndicePerfis }) {
  return async function canSwitchCompany(identity) {
    if (!isolationEnabled() || !identity) return false;
    const other = COMPANIES.find(company => company.id !== currentCompany()).id;
    try {
      return await runWithCompany(other, async () => {
        await assertCompanyReady(other, db);
        const index = await lerIndicePerfis();
        return Boolean(findLinkedOperator(index?.usuarios, identity));
      });
    } catch (error) {
      if (error?.code !== "COMPANY_NOT_READY") console.error("Não foi possível conferir o vínculo na outra empresa:", error?.message || error);
      return false;
    }
  };
}
