import crypto from "node:crypto";
import { RENTAL_CLIENT_PREFIX, parseRentalSiteId } from "../src/domains/equipamentos/company-rental-links.js";
import { rentalWorkId } from "../src/domains/equipamentos/rental-invoices.js";

export const EQUIPMENT_REGISTRY_SCHEMA_VERSION = 1;

const array = value => Array.isArray(value) ? value : [];
const text = value => String(value ?? "").trim();
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(text(value)) ? text(value) : "";
// Mesmo achado de 18/09/2026 de server/core-registry-shadow.js: um
// registro legado com endDate anterior ao startDate (erro de digitação)
// viola o check de migrations/009_create_equipment_registry_projection.up.sql
// e derruba o prebuild inteiro. Filtra antes de gravar, nunca confia que o
// dado de origem já está são.
const hasValidDateRange = row => !row.endDate || row.endDate >= row.startDate;
const version = value => Number.isInteger(Number(value)) && Number(value) >= 0
  ? Number(value)
  : 0;
const stable = value => {
  if (Array.isArray(value)) return value.map(stable);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, stable(value[key])]),
  );
};
const hash = value => crypto
  .createHash("sha256")
  .update(JSON.stringify(stable(value)))
  .digest("hex");
const withHash = row => ({ ...row, sourceHash:hash(row.payload) });

// CORE-002 (24/08/2026, ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): projeta
// data.equipamentos - a fonte canônica ainda editada via EQUIPAMENTO_SALVO
// (src/domains/equipamentos/commands.js) - não a normalização interna
// (equipmentModels/Lots/Units, derivada e re-derivável a qualquer momento
// por migrateLegacyEquipmentRegistry, src/domains/equipamentos/registry.js).
const equipmentRow = equipment => withHash({
  id:text(equipment?.id),
  name:text(equipment?.nome),
  category:text(equipment?.categoria),
  assetTag:text(equipment?.patrimonio),
  status:text(equipment?.status || "disponivel"),
  active:equipment?.ativo !== false,
  ownerId:text(equipment?.proprietarioId),
  currentProjectId:text(equipment?.obraAtualId),
  acquisitionValue:Number(equipment?.valorAquisicao) || 0,
  sourceVersion:version(equipment?.version),
  payload:equipment || {},
});

const ownerRow = owner => withHash({
  id:text(owner?.id),
  name:text(owner?.nome),
  ownerType:text(owner?.tipo || "terceiro"),
  active:owner?.ativo !== false,
  payload:owner || {},
});

// "Locação" já É o vínculo equipamento-obra no código - não existe um
// conceito de alocação separado (ver comentário no topo da migration 009).
// `active` é uma simplificação de consulta (== "ativa"); o estado completo
// do ciclo de vida (lifecycleState, tarifas, descontos, checkpoints...)
// fica preservado inteiro em `payload`.
// Onde a locação está: obra própria (projectId) ou local de cliente
// (externalSiteId = "rental-site:<empresa>:<obra>"). A linha Codex gravou o
// local em obraId; a main grava obraId vazio e o local em rentalSiteReferences
// (rentalWorkId lê os dois). Cliente de fora ("rental-client:") não cabe na
// tabela da migration 030 e fica fora (decisão do responsável, 18/12/2026).
const localDe = (record, companyId = "") => {
  const workId = rentalWorkId(record);
  const site = parseRentalSiteId(workId);
  // Local "rental-site:<a própria empresa>:<obra>" é obra própria: a tabela da
  // 030 exige company_id <> source_company_id e derrubaria a transação.
  if (site && companyId && site.sourceCompanyId === companyId) return { projectId:site.sourceProjectId, externalSiteId:null };
  if (site) return { projectId:null, externalSiteId:workId };
  if (workId.startsWith(RENTAL_CLIENT_PREFIX)) return { projectId:null, externalSiteId:null, clienteDeFora:true };
  return { projectId:workId || null, externalSiteId:null };
};

const allocationRow = (allocation, companyId) => withHash({
  id:text(allocation?.id),
  equipmentId:text(allocation?.equipamentoId),
  ...localDe(allocation, companyId),
  startDate:date(allocation?.inicio),
  endDate:date(allocation?.fim),
  status:text(allocation?.status || "ativa"),
  active:text(allocation?.status) === "ativa",
  sourceVersion:version(allocation?.version),
  payload:allocation || {},
});

const maintenanceEventRow = (event, companyId) => withHash({
  id:text(event?.id),
  equipmentId:text(event?.equipamentoId),
  ...localDe(event, companyId),
  startDate:date(event?.inicio || event?.data),
  endDate:date(event?.fim || event?.dataConclusao),
  cost:Number(event?.custo) || 0,
  description:text(event?.descricao),
  status:text(event?.status || "programada"),
  payload:event || {},
});

// Locais de cliente: os gravados em rentalClientSites e, para locações feitas
// depois de 08/12 em obras escolhidas da lista viva (rentalClientWorks, nunca
// gravada), o local montado a partir do próprio ID. Sem isso a FK
// core_equipment_allocations_external_site_fk da 030 recusaria a sincronização.
const siteRow = site => withHash({
  id:text(site.id), label:text(site.label) || text(site.sourceProjectId) || text(site.id),
  sourceCompanyId:text(site.sourceCompanyId), sourceProjectId:text(site.sourceProjectId),
  payload:site,
});
const externalSitesFrom = (data, rows, companyId = "") => {
  const deOutraEmpresa = id => { const site = parseRentalSiteId(id); return Boolean(site) && site.sourceCompanyId !== companyId; };
  const conhecidos = new Map();
  for (const site of [...array(data?.rentalClientSites), ...array(data?.rentalClientWorks)]) {
    const id = text(site?.id);
    if (deOutraEmpresa(id) && !conhecidos.has(id)) conhecidos.set(id, site);
  }
  const usados = new Set(array(data?.rentalClientSites).map(site => text(site?.id)).filter(deOutraEmpresa));
  rows.forEach(row => row.externalSiteId && usados.add(row.externalSiteId));
  return [...usados].map(id => siteRow(conhecidos.get(id) || { id, ...parseRentalSiteId(id) }));
};

export const buildEquipmentRegistrySnapshot = (data, { companyId = "" } = {}) => {
  const equipment=array(data?.equipamentos).map(equipmentRow).filter(row => row.id && row.name);
  const equipmentIds=new Set(equipment.map(row => row.id));
  const owners=array(data?.proprietariosEquip).map(ownerRow).filter(row => row.id && row.name);
  const todasAlocacoes=array(data?.locacoesEquip).map(row => allocationRow(row, companyId));
  const base = row => row.id && row.equipmentId && row.startDate && equipmentIds.has(row.equipmentId) && hasValidDateRange(row);
  const allocations=todasAlocacoes.filter(row => base(row) && (row.projectId || row.externalSiteId));
  // Manutenção pode não ter local (a 030 permite e a linha Codex gravou assim).
  const maintenanceEvents=array(data?.manutencoesEquip).map(row => maintenanceEventRow(row, companyId)).filter(base);
  const snapshot={
    schemaVersion:EQUIPMENT_REGISTRY_SCHEMA_VERSION,
    complete:true,
    equipment,owners,allocations,maintenanceEvents,
    externalSites:externalSitesFrom(data, [...allocations, ...maintenanceEvents], companyId),
  };
  return {
    ...snapshot,
    externalClientsSkipped:todasAlocacoes.filter(row => row.clienteDeFora).length,
    counts:Object.fromEntries(
      Object.entries(snapshot)
        .filter(([, value]) => Array.isArray(value))
        .map(([key, value]) => [key, value.length]),
    ),
  };
};

const keyFor = {
  externalSites:row => text(row.id),
  equipment:row => text(row.id),
  owners:row => text(row.id),
  allocations:row => text(row.id),
  maintenanceEvents:row => text(row.id),
};

export const compareEquipmentRegistrySnapshot = (snapshot, canonical = {}) => {
  const divergences=[];
  Object.entries(keyFor).forEach(([section, getKey]) => {
    const expected=new Map(array(snapshot?.[section]).map(row => [getKey(row), row.sourceHash]));
    const actualRows=array(canonical?.[section]).filter(row => !row.archived_at);
    const actual=new Map(actualRows.map(row => [getKey(row), text(row.source_hash ?? row.sourceHash)]));
    expected.forEach((sourceHash, key) => {
      if (!actual.has(key)) divergences.push({ section, key, reason:"missing" });
      else if (actual.get(key) !== sourceHash) divergences.push({ section, key, reason:"hash_mismatch" });
    });
    actual.forEach((_, key) => {
      if (!expected.has(key)) divergences.push({ section, key, reason:"unexpected" });
    });
  });
  return divergences;
};

// Recusa a sincronização que arquivaria alocações/manutenções em local de
// cliente ainda ativas no banco (a função da 030 arquiva o que falta no
// snapshot). Recebe os IDs ativos com external_site_id lidos do banco.
export function externalArchiveBlocker(idsExternosAtivos, snapshot) {
  const noSnapshot = new Set([...array(snapshot?.allocations), ...array(snapshot?.maintenanceEvents)].map(row => text(row.id)));
  const perdidos = array(idsExternosAtivos).map(text).filter(id => !noSnapshot.has(id));
  return perdidos.length
    ? `CORE-002: a sincronização arquivaria ${perdidos.length} locação(ões)/manutenção(ões) em local de cliente ainda ativa(s) (ex.: ${perdidos.slice(0, 5).join(", ")}). Sincronização recusada; confira antes.`
    : "";
}

// Ordem obrigatória ao (re)aplicar o cadastro de equipamentos: a 009 cria a
// função original e a 030 a substitui pela versão com locais externos, que é a
// que está em produção desde 02/12/2026. Rodam juntas, numa transação.
export const EQUIPMENT_REGISTRY_MIGRATIONS = Object.freeze([
  "009_create_equipment_registry_projection.up.sql",
  "030_rental_external_sites.up.sql",
]);
