import { describe, expect, it } from "vitest";
import { OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { FILE_COMMAND } from "../src/domains/arquivos/commands.js";
import { D4_ACTION } from "../src/domains/administracao/d4-action-restrictions.js";
import {
  buildGrantableCommandCatalog,
  hasCommandMetadata,
} from "./command-catalog.js";
import {
  GRANTABLE_FINANCIAL_COMMANDS,
  GRANTABLE_OPERATIONAL_COMMANDS,
} from "./command-role-policy.js";
import {
  applyGrantedCommands,
  grantedCommandsAccess,
} from "./granted-commands-admin.js";
import { authorizeSectionChanges } from "./section-authorizations.js";
import { projectDataForUser, publicUser } from "./data-projection.js";

const admin = { id: "admin", nome: "Admin Geral", role: "admin", active: true };
const scopedAdmin = { id: "scoped", nome: "Admin Obra", role: "admin", obraId: "obra-a", active: true };
const member = {
  id: "eng",
  nome: "Engenheiro QA",
  role: "engenheiro",
  obraId: "obra-a",
  active: true,
  accessTabs: ["obras"],
};
const baseData = () => ({
  obras: [{ id: "obra-a", name: "Obra A" }, { id: "obra-b", name: "Obra B" }],
  usuarios: [admin, scopedAdmin, member],
  notasFiscais: [{ id: "n1", obraId: "obra-a" }, { id: "n2", obraId: "obra-b" }],
  fornecedores: [{ id: "f1", nome: "Fornecedor 1" }],
  transacoes: [{ id: "tx1", valor: 100 }],
  despesasEmpresa: [{ id: "de1", valor: 200 }],
  employees: [{ id: "e1", obra: "obra-a", nome: "João", cpf: "11122233344", dailyRate: 150 }],
  rescisoes: [{ id: "r1", obraId: "obra-a", empCPF: "11122233344", totalLiquido: 900 }],
});

describe("ADM-01 — catálogo único derivado de command-role-policy.js", () => {
  it("cobre exatamente os comandos elegíveis, com metadados completos e sem comandos exclusivos de admin", () => {
    const catalog = buildGrantableCommandCatalog();
    const expected = new Set([...GRANTABLE_OPERATIONAL_COMMANDS, ...GRANTABLE_FINANCIAL_COMMANDS]);
    expect(new Set(catalog.map(item => item.type))).toEqual(expected);
    expect(catalog.length).toBe(expected.size);

    const forbidden = [
      OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED,
      OPERATIONAL_COMMAND.BANK_STATEMENT_ACCOUNT_LINKED,
      OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED,
      OPERATIONAL_COMMAND.PROJECT_DELETED,
      OPERATIONAL_COMMAND.PROJECT_COVER_REMOVED,
      OPERATIONAL_COMMAND.PROJECT_PHASES_SAVED,
      OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED,
      OPERATIONAL_COMMAND.CONTRACT_AMENDMENT_DECIDED,
      OPERATIONAL_COMMAND.EQUIPMENT_REGISTRY_MIGRATED,
      OPERATIONAL_COMMAND.EQUIPMENT_REGISTRY_CLASSIFIED,
      FILE_COMMAND.FOLDER_ACCESS_CHANGED,
      "CLOSE_ACCOUNTING_PERIOD",
      "COMERCIAL_INSTRUMENTO_DECIDIDO",
      "COMERCIAL_INSTRUMENTO_SITUACAO",
      "COMERCIAL_CONTRATADA_SALVA",
      "LOCACAO_EQUIPAMENTO_CONDICOES_COMERCIAIS_SUBSTITUIDAS",
    ];
    for (const command of forbidden) {
      expect(expected.has(command), `não deveria permitir conceder ${command}`).toBe(false);
      expect(catalog.some(item => item.type === command)).toBe(false);
    }

    for (const entry of catalog) {
      expect(hasCommandMetadata(entry.type), `falta metadado em português para ${entry.type}`).toBe(true);
      expect(entry.label.length).toBeGreaterThan(3);
      expect(entry.area.length).toBeGreaterThan(2);
      expect(entry.defaultRoles.length).toBeGreaterThan(0);
      expect(Array.isArray(entry.requiredTabs)).toBe(true);
    }
  });
});

describe("ADM-01 — administração de grantedCommands e auditoria", () => {
  it("concede e revoga ações extras preparando auditoria com added, removed e motivo", () => {
    const data = baseData();
    const initial = grantedCommandsAccess(data, admin.id, member.id);
    expect(initial.kind).toBe("profile");

    const granted = applyGrantedCommands(data, admin.id, {
      targetUserId: member.id,
      expected: initial.profile,
      grantedCommands: [OPERATIONAL_COMMAND.INVOICE_APPROVED, OPERATIONAL_COMMAND.SUPPLIER_SAVED],
      enableRequiredTabs: true,
      reason: " Cobertura de férias. ",
    });
    expect(granted.kind).toBe("save");
    expect(granted.before).toEqual({
      userId: member.id,
      grantedCommands: [],
      tabs: ["obras"],
    });
    expect(granted.after).toEqual({
      userId: member.id,
      grantedCommands: [OPERATIONAL_COMMAND.SUPPLIER_SAVED, OPERATIONAL_COMMAND.INVOICE_APPROVED],
      added: [OPERATIONAL_COMMAND.SUPPLIER_SAVED, OPERATIONAL_COMMAND.INVOICE_APPROVED],
      removed: [],
      tabs: ["fin", "fornecedores", "obras"],
      reason: "Cobertura de férias.",
    });
    expect(granted.data.usuarios.find(user => user.id === member.id).accessTabs).toEqual(["fin", "fornecedores", "obras"]);
    expect(granted.data.usuarios.find(user => user.id === member.id).accessTabs).not.toContain("config");
    expect(member.grantedCommands).toBeUndefined();

    // Repetição idêntica não gera novo registro de auditoria.
    expect(applyGrantedCommands(granted.data, admin.id, {
      targetUserId: member.id,
      expected: granted.profile,
      grantedCommands: [OPERATIONAL_COMMAND.INVOICE_APPROVED, OPERATIONAL_COMMAND.SUPPLIER_SAVED],
      reason: "Mesma lista.",
    }).kind).toBe("unchanged");

    // Revogação registra removed sem apagar abas existentes.
    const revoked = applyGrantedCommands(granted.data, admin.id, {
      targetUserId: member.id,
      expected: granted.profile,
      grantedCommands: [OPERATIONAL_COMMAND.SUPPLIER_SAVED],
      reason: "Retorno do titular.",
    });
    expect(revoked.kind).toBe("save");
    expect(revoked.after).toMatchObject({
      added: [],
      removed: [OPERATIONAL_COMMAND.INVOICE_APPROVED],
      tabs: ["fin", "fornecedores", "obras"],
      reason: "Retorno do titular.",
    });
  });

  it.each(["eng", "scoped", "ausente"])("recusa ator %s com 403 ao ler ou alterar ações liberadas", actorId => {
    const data = baseData();
    expect(grantedCommandsAccess(data, actorId, member.id).status).toBe(403);
    const profile = grantedCommandsAccess(data, admin.id, member.id).profile;
    expect(applyGrantedCommands(data, actorId, {
      targetUserId: member.id,
      expected: profile,
      grantedCommands: [OPERATIONAL_COMMAND.SUPPLIER_SAVED],
      reason: "Tentativa indevida.",
    }).status).toBe(403);
  });

  it("recusa admin inativo (403), membro inexistente (404), comando inválido/admin-only/duplicado (400) e conflito (409)", () => {
    const data = baseData();
    const profile = grantedCommandsAccess(data, admin.id, member.id).profile;

    expect(grantedCommandsAccess({ ...data, usuarios: [{ ...admin, active: false }, member] }, admin.id, member.id).status).toBe(403);
    expect(grantedCommandsAccess({ ...data, usuarios: [admin] }, admin.id, member.id).status).toBe(404);

    for (const patch of [
      { grantedCommands: [OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED] },
      { grantedCommands: ["CLOSE_ACCOUNTING_PERIOD"] },
      { grantedCommands: ["ARQUIVOS_PERMISSAO_ALTERADA"] },
      { grantedCommands: ["COMANDO_INEXISTENTE"] },
      { grantedCommands: [OPERATIONAL_COMMAND.SUPPLIER_SAVED, OPERATIONAL_COMMAND.SUPPLIER_SAVED] },
      { reason: " " },
      { reason: "a".repeat(501) },
      { expected: null },
    ]) {
      expect(applyGrantedCommands(data, admin.id, {
        targetUserId: member.id,
        expected: profile,
        grantedCommands: [OPERATIONAL_COMMAND.SUPPLIER_SAVED],
        reason: "Motivo válido.",
        ...patch,
      }).status).toBe(400);
    }

    for (const stale of [{ role: "financeiro" }, { obraId: "obra-b" }, { active: false }, { accessTabs: ["fin"] }]) {
      expect(applyGrantedCommands({
        ...data,
        usuarios: [admin, { ...member, ...stale }],
      }, admin.id, {
        targetUserId: member.id,
        expected: profile,
        grantedCommands: [OPERATIONAL_COMMAND.SUPPLIER_SAVED],
        reason: "Conflito.",
      }).status).toBe(409);
    }
  });

  it("bloqueia alteração direta de grantedCommands pela rota genérica de seções", () => {
    const before = baseData();
    const after = {
      ...before,
      usuarios: before.usuarios.map(user => user.id === member.id
        ? { ...user, grantedCommands: [OPERATIONAL_COMMAND.INVOICE_APPROVED] }
        : user),
    };
    expect(authorizeSectionChanges(member, { usuarios: after.usuarios }, { before, after })).toMatch(/administrador/i);
    expect(authorizeSectionChanges(scopedAdmin, { usuarios: after.usuarios }, { before, after })).toMatch(/administrador/i);
    expect(authorizeSectionChanges(admin, { usuarios: after.usuarios }, { before, after })).toMatch(/editor autorizado/i);
  });
});

describe("ADM-01 — projeção de dados e privacidade com grantedCommands", () => {
  it("expõe grantedCommands apenas no próprio perfil e entrega só seções seguras dentro do escopo e do D4", () => {
    const data = baseData();
    const grantedUser = {
      ...member,
      obraId: "obra-a",
      accessTabs: ["obras", "fin", "fornecedores", "resc"],
      grantedCommands: [
        OPERATIONAL_COMMAND.INVOICE_APPROVED,
        OPERATIONAL_COMMAND.SUPPLIER_SAVED,
        OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IGNORED,
        OPERATIONAL_COMMAND.PAYROLL_RESCISSION_CREATED,
        OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED,
      ],
    };
    const peerUser = {
      id: "peer",
      nome: "Colega Obra A",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      grantedCommands: [OPERATIONAL_COMMAND.INVOICE_APPROVED],
    };
    const payload = { ...data, usuarios: [admin, peerUser, grantedUser] };
    const projected = projectDataForUser(payload, grantedUser);

    // Somente no próprio perfil e sem comando proibido (ordem alfabética).
    expect(projected.usuarios.find(user => user.id === grantedUser.id).grantedCommands).toEqual([
      OPERATIONAL_COMMAND.SUPPLIER_SAVED,
      OPERATIONAL_COMMAND.INVOICE_APPROVED,
      OPERATIONAL_COMMAND.PAYROLL_RESCISSION_CREATED,
      OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IGNORED,
    ]);
    expect(projected.usuarios.find(user => user.id === peerUser.id).grantedCommands).toBeUndefined();
    expect(publicUser(grantedUser).grantedCommands).not.toContain(OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED);

    // Seção liberada filtrada por obra; seção corporativa bloqueada para usuário com obraId.
    expect(projected.notasFiscais.map(item => item.id)).toEqual(["n1"]);
    expect(projected.transacoes).toBeUndefined();
    expect(projected.despesasEmpresa).toBeUndefined();

    // PII de RH nunca vaza fora do papel rh.
    expect(projected.employees[0].cpf).toBeUndefined();
    expect(projected.employees[0].dailyRate).toBeUndefined();
    expect(projected.rescisoes[0].empCPF).toBeUndefined();

    // Trava D4 continua escondendo notas fiscais mesmo com comando concedido.
    const d4Blocked = projectDataForUser(payload, {
      ...grantedUser,
      d4ActionRestrictions: [D4_ACTION.READ_INVOICE],
    });
    expect(d4Blocked.notasFiscais).toBeUndefined();
  });

  it("não expõe readSections sem a aba obrigatória, protege documentosMovimentacoes/titulosFolha/rentalInvoices e projeta contratos comerciais concedidos", () => {
    const payload = {
      ...baseData(),
      documentosMovimentacoes: [
        { id: "dm-nf", movimentoId: "nota_fiscal:n1", tipo: "nota_fiscal", obraId: "obra-a", documentos: [{ name: "nf.pdf" }] },
        { id: "dm-med", movimentoId: "medicao:m1:revenue", tipo: "medicao", obraId: "obra-a", documentos: [{ name: "med.pdf" }] },
        { id: "dm-other", movimentoId: "outra_despesa:od1", tipo: "outra_despesa", obraId: "obra-a", documentos: [{ name: "recibo.pdf" }] },
      ],
      titulosFolha: [
        { id: "tf-a", obraId: "obra-a", rateiosPorObra: [{ obraId: "obra-a", valor: 100 }] },
        { id: "tf-multi", obraId: "obra-a", rateiosPorObra: [{ obraId: "obra-a", valor: 50 }, { obraId: "obra-b", valor: 50 }] },
      ],
      rentalInvoices: [
        { id: "ri-a", workId: "obra-a", number: "FAT-1", competence: "2026-11", status: "issued", netAmountCents: 1000, internalAudit: "segredo" },
      ],
      commercialContractRecords: [
        { id: "cc-a", obraId: "obra-a", status: "rascunho", anexos: [], revisions: [] },
        { id: "cc-b", obraId: "obra-b", status: "rascunho", anexos: [], revisions: [] },
      ],
      commercialContractCompany: { razaoSocial: "ARCD", cnpj: "00000000000191", history: [{ at: "2026-12-01" }] },
      materiais: [{ id: "m1", codigo: "C1", descricao: "Cimento", unidade: "sc", custoInterno: 99 }],
      rdos: [{ id: "rdo1", obraId: "obra-a", data: "2026-12-01", revisaoEngenheiro: { observacao: "interno", status: "ok" }, servicos: [{ obs: "privado", nome: "Alvenaria" }] }],
    };

    // Sem aba necessária: grantedCommands sozinho NÃO libera notasFiscais, despesasEmpresa nem rescisoes.
    const noTabs = {
      id: "eng-notab",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["obras"],
      grantedCommands: [
        OPERATIONAL_COMMAND.INVOICE_APPROVED,
        OPERATIONAL_COMMAND.COMPANY_EXPENSE_SAVED,
        OPERATIONAL_COMMAND.PAYROLL_RESCISSION_CREATED,
        OPERATIONAL_COMMAND.MOVEMENT_DOCUMENT_REGISTERED,
      ],
    };
    const projectedNoTabs = projectDataForUser(payload, noTabs);
    expect(projectedNoTabs.notasFiscais).toBeUndefined();
    expect(projectedNoTabs.despesasEmpresa).toBeUndefined();
    expect(projectedNoTabs.rescisoes).toBeUndefined();
    expect(projectedNoTabs.documentosMovimentacoes).toBeUndefined();

    // D4 READ_INVOICE e READ_MEASUREMENT filtram documentosMovimentacoes mesmo para financeiro geral.
    const financeD4 = {
      id: "fin-d4",
      role: "financeiro",
      active: true,
      accessTabs: ["fin", "conc"],
      d4ActionRestrictions: [D4_ACTION.READ_INVOICE, D4_ACTION.READ_MEASUREMENT],
    };
    expect(projectDataForUser(payload, financeD4).documentosMovimentacoes.map(item => item.id)).toEqual(["dm-other"]);

    // titulosFolha respeita rateiosPorObra para qualquer papel restrito a obra.
    const scopedFinancePayroll = {
      id: "eng-folha",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["obras", "folha"],
      grantedCommands: [OPERATIONAL_COMMAND.PAYROLL_FORTNIGHT_CLOSED],
    };
    expect(projectDataForUser(payload, scopedFinancePayroll).titulosFolha.map(item => item.id)).toEqual(["tf-a"]);

    // rentalInvoices sem equip_fin fica omitido (fail-closed pela aba obrigatória); com equip_fin é entregue.
    const scopedRentalNoTab = {
      id: "eng-loc",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["obras", "fin"],
      grantedCommands: [OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_ISSUED],
    };
    expect(projectDataForUser(payload, scopedRentalNoTab).rentalInvoices).toBeUndefined();
    const scopedRentalWithTab = {
      ...scopedRentalNoTab,
      accessTabs: ["obras", "equip_fin"],
    };
    expect(projectDataForUser(payload, scopedRentalWithTab).rentalInvoices).toHaveLength(1);

    // materiais e rdos são sanitizados também fora de financeiro quando concedidos a outro perfil.
    const visualizador = {
      id: "vis-1",
      role: "visualizador",
      obraId: "obra-a",
      active: true,
      accessTabs: ["est", "rdo"],
      grantedCommands: [OPERATIONAL_COMMAND.MATERIAL_SAVED, OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED],
    };
    const projectedVis = projectDataForUser(payload, visualizador);
    expect(projectedVis.materiais[0].custoInterno).toBeUndefined();
    expect(projectedVis.rdos[0].revisaoEngenheiro.observacao).toBeUndefined();
    expect(projectedVis.rdos[0].servicos[0].obs).toBeUndefined();

    // Comercial concedido com aba com_contratos entrega apenas contratos da obra permitida.
    const grantedContract = {
      id: "eng-com",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["obras", "com_contratos"],
      grantedCommands: [OPERATIONAL_COMMAND.SAVE],
    };
    const projectedContract = projectDataForUser(payload, grantedContract);
    expect(projectedContract.commercialContractRecords.map(item => item.id)).toEqual(["cc-a"]);
    expect(projectedContract.commercialContractCompany.history).toBeUndefined();
  });
});
