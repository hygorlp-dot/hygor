import { isDeepStrictEqual } from "node:util";
import { buildRequestedDreProjectionRows } from "../../server/dre-projection.js";
import { closedCompanyDreBySourceId, closedCompanyDreFor } from "../../server/financial-closing-read.js";

const revision = "20261201-mrc-equipment-ownership";

// Plano offline. A origem fornece os IDs conferidos, sem correspondência por nome.
export function prepareMrcEquipmentOwnership(data, {companyId, transferOwnerIds, protectedOwnerIds, at}) {
  if (companyId !== "mrc") throw new Error("A correção pertence à MRC.");
  const transferred = new Set(transferOwnerIds);
  const protectedOwners = new Set(protectedOwnerIds);
  const registered = new Set((data.proprietariosEquip || []).map(row => row.id));
  if (!transferred.size || !protectedOwners.size || !Number.isFinite(Date.parse(at)) ||
    [...transferred, ...protectedOwners].some(id => !id || !registered.has(id)) ||
    [...transferred].some(id => protectedOwners.has(id))) {
    throw new Error("Confira os proprietários aprovados e protegidos na captura.");
  }

  const changes = [];
  const update = (records, collection, ownerField) => records.map(record => {
    const owner = record[ownerField];
    if (!transferred.has(owner)) return record;
    if (!record.id) throw new Error("Equipamento ou unidade sem identidade.");
    const version = Number(record.version || 0);
    if (!Number.isSafeInteger(version) || version < 0) throw new Error("Versão de cadastro inválida.");
    const next = {...record, [ownerField]:"", version:version + 1, updatedAt:at};
    changes.push({collection,id:record.id,previousOwnerId:owner,nextOwnerId:"",expectedVersion:version});
    return next;
  });
  const after = {
    ...data,
    equipamentos:update(data.equipamentos || [], "equipamentos", "proprietarioId"),
    ...(Array.isArray(data.equipmentUnits) && {
      equipmentUnits:update(data.equipmentUnits, "equipmentUnits", "ownerId"),
    }),
  };
  if (new Set(changes.map(change => `${change.collection}:${change.id}`)).size !== changes.length) {
    throw new Error("Identidade de equipamento duplicada na captura.");
  }
  return {revision, companyId, after, changes};
}

export function checkMrcOwnershipDre(before, after, canonicalEvents = []) {
  const requested = [{year:2026, month:10, period:"mes", scope:"company_dre", includeMemorial:true}];
  const readNovember = data => closedCompanyDreFor(data, 2026, 10)?.payload ||
    buildRequestedDreProjectionRows(data, requested, canonicalEvents)[0].payload;
  const beforeDre = readNovember(before);
  const afterDre = readNovember(after);
  const closed = closedCompanyDreBySourceId(before);
  if (!isDeepStrictEqual(closed, closedCompanyDreBySourceId(after))) {
    throw new Error("A correção alteraria um fechamento financeiro.");
  }
  const preserved = ["faturamentoTotal", "receitaLocacoes", "entradasCaixa", "saidasCaixa"];
  if (preserved.some(field => beforeDre[field] !== afterDre[field])) {
    throw new Error("Receita ou caixa de novembro mudaria com a titularidade.");
  }
  const summarize = dre => ({
    rentalRevenue:dre.receitaLocacoes,
    repasses:dre.repasseEquipamentosTerceiros,
    netResult:dre.lucroLiquido,
  });
  return {closedMonths:closed.size, novemberClosed:Boolean(closedCompanyDreFor(before,2026,10)),
    before:summarize(beforeDre), after:summarize(afterDre)};
}
