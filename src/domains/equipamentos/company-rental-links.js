// Locais de cliente são endereços de locação, não obras próprias da locadora.
// O ID `rental-site:<empresa>:<obra>` não colide com a obra da outra empresa,
// e a guarda de escopo entre empresas continua recusando IDs crus estrangeiros.
const SITE_PREFIX = "rental-site:";

// Clientes de fora (nem obra própria nem obra da ARCD): prefixo próprio, que
// parseRentalSiteId não reconhece, para a ponte de custo nunca projetá-los.
export const RENTAL_CLIENT_PREFIX = "rental-client:";

export const rentalSiteId = (companyId, projectId) => `${SITE_PREFIX}${companyId}:${projectId}`;

export const parseRentalSiteId = id => {
  const match = /^rental-site:([a-z]+):(.+)$/.exec(String(id || ""));
  return match ? { sourceCompanyId: match[1], sourceProjectId: match[2] } : null;
};

const activeWork = work => work && !work.deletedAt && work.status !== "done" && work.status !== "paused";

// Obras ativas da empresa cliente, montadas pelo servidor na leitura da locadora.
// Nunca são gravadas: só repetem o cadastro da origem (ID e nome).
export const clientWorksFrom = (companyId, works = []) => works.filter(activeWork).map(work => ({
  id: rentalSiteId(companyId, work.id), sourceCompanyId: companyId, sourceProjectId: String(work.id),
  label: work.name || work.nome || String(work.id),
}));

const asOption = site => ({
  ...site, id: site.id, name: `${site.sourceCompanyId?.toUpperCase() || "Cliente"} · ${site.label}`,
  status: "active", externalRentalSite: true,
});

// Obras próprias, depois os locais já usados em contratos (rentalClientSites,
// inclusive obras que deixaram de estar ativas), as obras ativas do cliente
// e os clientes externos da locadora (rentalExternalClients).
export const rentalProjectOptions = data => {
  const seen = new Set((data?.obras || []).map(work => String(work.id)));
  const sites = [];
  for (const site of [...(data?.rentalClientSites || []), ...(data?.rentalClientWorks || []), ...(data?.rentalExternalClients || [])]) {
    if (site.active === false || seen.has(String(site.id))) continue;
    seen.add(String(site.id));
    sites.push(asOption(site));
  }
  return [...(data?.obras || []), ...sites];
};

// Projeções recebidas pelo servidor. Não constituem contratos nem receita.
export function counterpartCostRecords(data) {
  const records = [], seen = new Set();
  for (const fact of data?.equipmentRentalCostFacts || []) {
    if (!fact.sourceCompanyId || !fact.sourceRentalId || !fact.obraId) continue;
    const identity = `${fact.sourceCompanyId}:${fact.sourceRentalId}`;
    if (seen.has(identity)) continue;
    seen.add(identity); records.push(fact);
  }
  return records;
}
