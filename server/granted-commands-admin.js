import crypto from "node:crypto";
import { ROLE_TABS } from "../src/domains/administracao/abas-acesso.js";
import { d4RestrictionsFor } from "../src/domains/administracao/d4-action-restrictions.js";
import {
  canManageGrantedCommands,
  GRANTED_COMMANDS_AUDIT,
  grantedCommandsFor,
  normalizeGrantedCommands,
} from "../src/domains/administracao/granted-commands.js";
import {
  buildGrantableCommandCatalog,
  COMMAND_CATALOG_BY_TYPE,
} from "./command-catalog.js";
import {
  GRANTABLE_FINANCIAL_COMMANDS,
  GRANTABLE_OPERATIONAL_COMMANDS,
} from "./command-role-policy.js";

export { GRANTED_COMMANDS_AUDIT };

const GRANTABLE_SET = new Set([
  ...GRANTABLE_OPERATIONAL_COMMANDS,
  ...GRANTABLE_FINANCIAL_COMMANDS,
]);
const VALID_NON_ADMIN_TABS = new Set(ROLE_TABS.admin.filter(tab => tab !== "config"));

const failure = (status, error) => ({ kind: "error", status, error });
const sameList = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const isValidGrantList = value =>
  Array.isArray(value) &&
  value.every(item => typeof item === "string" && GRANTABLE_SET.has(item)) &&
  new Set(value).size === value.length;

const publicCatalogItem = ({ readSections: _readSections, ...item }) => item;

export function grantedCommandsAccess(data, actorId, targetId) {
  const users = data?.usuarios || [];
  if (!canManageGrantedCommands(users.find(user => user.id === actorId))) {
    return failure(403, "Somente o administrador com acesso geral na empresa pode gerenciar ações liberadas.");
  }
  const target = users.find(user => user.id === targetId);
  if (!target) return failure(404, "Membro não encontrado nesta empresa.");
  return {
    kind: "profile",
    profile: {
      id: target.id,
      name: target.nome,
      role: target.role,
      obraId: target.obraId || "",
      active: target.active !== false,
      tabs: Array.isArray(target.accessTabs) ? [...target.accessTabs].sort() : null,
      grantedCommands: grantedCommandsFor(target, GRANTABLE_SET),
      d4Restrictions: d4RestrictionsFor(target),
    },
    catalog: buildGrantableCommandCatalog().map(publicCatalogItem),
  };
}

export function applyGrantedCommands(data, actorId, {
  targetUserId,
  expected,
  grantedCommands,
  enableRequiredTabs = false,
  reason,
}) {
  const access = grantedCommandsAccess(data, actorId, targetUserId);
  if (access.kind === "error") return access;
  const { profile } = access;
  const motive = typeof reason === "string" ? reason.trim() : "";
  if (!isValidGrantList(grantedCommands) || !isValidGrantList(expected?.grantedCommands) || !motive || motive.length > 500) {
    return failure(400, "Confira as ações liberadas e informe um motivo de até 500 caracteres.");
  }
  if (expected.role !== profile.role || expected.obraId !== profile.obraId || expected.active !== profile.active ||
    !sameList(expected.tabs, profile.tabs)) {
    return failure(409, "O perfil ou o escopo do membro mudou. Recarregue a configuração antes de confirmar.");
  }
  const next = normalizeGrantedCommands(grantedCommands, GRANTABLE_SET);
  const expectedCurrent = normalizeGrantedCommands(expected.grantedCommands, GRANTABLE_SET);
  const added = next.filter(item => !profile.grantedCommands.includes(item));
  const removed = profile.grantedCommands.filter(item => !next.includes(item));

  let nextTabs = profile.tabs;
  if (enableRequiredTabs && profile.role !== "admin" && added.length) {
    const baseTabs = new Set(profile.tabs ?? (ROLE_TABS[profile.role] || ["home"]));
    for (const commandType of added) {
      const entry = COMMAND_CATALOG_BY_TYPE.get(commandType);
      for (const tab of entry?.requiredTabs || []) {
        if (VALID_NON_ADMIN_TABS.has(tab)) baseTabs.add(tab);
      }
    }
    nextTabs = [...baseTabs].filter(tab => VALID_NON_ADMIN_TABS.has(tab)).sort();
  }

  const tabsChanged = !sameList(nextTabs, profile.tabs);
  const grantsChanged = !sameList(next, profile.grantedCommands);
  if (!grantsChanged && !tabsChanged) return { kind: "unchanged", profile };
  if (!sameList(expectedCurrent, profile.grantedCommands)) {
    return failure(409, "As ações liberadas mudaram. Recarregue a configuração antes de confirmar.");
  }

  return {
    kind: "save",
    profile: { ...profile, grantedCommands: next, tabs: nextTabs },
    data: {
      ...data,
      usuarios: data.usuarios.map(user => user.id === profile.id
        ? { ...user, grantedCommands: next, ...(tabsChanged ? { accessTabs: nextTabs } : {}) }
        : user),
    },
    before: { userId: profile.id, grantedCommands: profile.grantedCommands, tabs: profile.tabs },
    after: { userId: profile.id, grantedCommands: next, added, removed, tabs: nextTabs, reason: motive },
  };
}

const REVOCATION_REASON_LABELS = {
  role_changed: "alteração de perfil",
  obra_changed: "alteração de vínculo de obra",
  reactivated: "reativação do membro",
};

export function revokeGrantedCommandsOnProfileChange(beforeUsers = [], afterUsers = []) {
  const previous = new Map((beforeUsers || []).map(item => [item?.id, item]));
  const revocations = [];
  const usuarios = (afterUsers || []).map(user => {
    const old = previous.get(user?.id);
    if (!old) return user;
    const prevGrants = normalizeGrantedCommands(old.grantedCommands);
    if (!prevGrants.length) return user;
    const roleChanged = String(old.role || "") !== String(user.role || "");
    const obraChanged = String(old.obraId || "") !== String(user.obraId || "");
    const reactivated = old.active === false && user.active !== false;
    if (!roleChanged && !obraChanged && !reactivated) return user;
    const reasons = [
      ...(roleChanged ? ["role_changed"] : []),
      ...(obraChanged ? ["obra_changed"] : []),
      ...(reactivated ? ["reactivated"] : []),
    ];
    revocations.push({
      userId: user.id,
      removed: prevGrants,
      reasons,
      previousRole: old.role || "",
      nextRole: user.role || "",
      previousObraId: old.obraId || "",
      nextObraId: user.obraId || "",
    });
    const { grantedCommands: _removed, ...rest } = user;
    return rest;
  });
  return { usuarios, revocations };
}

export async function recordGrantedCommandRevocations(transaction, { companyId, aggregateId, actor, revocations = [] }) {
  for (const item of revocations) {
    const label = item.reasons.map(code => REVOCATION_REASON_LABELS[code] || code).join(", ");
    await transaction`
      insert into audit_events(
        company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,
        correlation_id,before_snapshot,after_snapshot,source
      ) values (
        ${companyId},'company_app_data',${aggregateId},${GRANTED_COMMANDS_AUDIT},
        ${String(actor?.id || "system")},${String(actor?.nome || actor?.email || "Sistema")},
        ${crypto.randomUUID()},
        ${transaction.json({ userId: item.userId, grantedCommands: item.removed })}::jsonb,
        ${transaction.json({
          userId: item.userId,
          grantedCommands: [],
          added: [],
          removed: item.removed,
          reasons: item.reasons,
          reason: `Revogação automática por ${label}.`,
        })}::jsonb,
        'api/data'
      )
    `;
  }
}
