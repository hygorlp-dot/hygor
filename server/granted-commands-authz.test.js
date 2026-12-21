import { describe, expect, it, vi } from "vitest";
import { D4_ACTION } from "../src/domains/administracao/d4-action-restrictions.js";
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import {
  authorizeFinancialCommand,
  authorizeOperationalCommand,
} from "./command-role-policy.js";
import { validateOperationalCommandScope } from "./operational-command-policy.js";
import { createOperationalCommandRoute } from "./operational-command-route.js";

const key = "granted-cmd-test-key-0001";
const works = [{ id: "obra-a", name: "Obra A" }, { id: "obra-b", name: "Obra B" }];
const baseData = usuarios => ({
  obras: works,
  usuarios,
  notasFiscais: [
    { id: "nf-a", obraId: "obra-a", status: "pendente", valorBruto: 500 },
    { id: "nf-b", obraId: "obra-b", status: "pendente", valorBruto: 700 },
  ],
  fornecedores: [],
});

const makeRoute = () => createOperationalCommandRoute({
  db: {},
  secret: "test-secret",
  executarComandoOperacionalBloqueado: vi.fn(async ({ command }) => ({
    kind: "save",
    basePayload: { obras: works },
    data: { obras: works, lastCommand: command.type },
    updatedAt: "t2",
  })),
  salvarComAuditoria: vi.fn(),
  salvarFinanceiroComAuditoria: vi.fn(),
  sincronizarComprasAlteradas: vi.fn(async () => {}),
  sincronizarSolicitacaoCompraAoVivo: vi.fn(),
  sincronizarCotacaoAoVivo: vi.fn(),
  sincronizarPedidoAoVivo: vi.fn(),
  lerLinha: vi.fn(),
  keyForDomain: () => "core",
  linhaEfetivaParaEscrita: domain => domain,
  validarImportacaoAutomatica: vi.fn(),
  indicePerfisMudou: () => false,
  atualizarIndicePerfisSeguro: vi.fn(),
  excludedSections: [],
  hasTransactionalDb: () => true,
});

const approveInvoice = invoiceId => ({
  type: OPERATIONAL_COMMAND.INVOICE_APPROVED,
  idempotencyKey: key,
  payload: { invoiceId },
});

const saveSupplier = () => ({
  type: OPERATIONAL_COMMAND.SUPPLIER_SAVED,
  idempotencyKey: key,
  payload: { supplier: { id: "sup-1", nome: "Fornecedor Teste" } },
});

describe("ADM-01 — autorização em tempo de execução com grantedCommands", () => {
  it("devolve 403 sem grantedCommands e 200 com grantedCommands na obra permitida", async () => {
    const route = makeRoute();
    const withoutGrant = { id: "eng", role: "engenheiro", obraId: "obra-a", active: true, accessTabs: ["obras", "fin"] };
    const withGrant = { ...withoutGrant, grantedCommands: [OPERATIONAL_COMMAND.INVOICE_APPROVED] };

    const denied = await route({
      rawCommand: approveInvoice("nf-a"),
      usuario: withoutGrant,
      atual: baseData([withoutGrant]),
      updatedAt: "t1",
      rowVersions: {},
    });
    expect(denied.status).toBe(403);

    const allowed = await route({
      rawCommand: approveInvoice("nf-a"),
      usuario: withGrant,
      atual: baseData([withGrant]),
      updatedAt: "t1",
      rowVersions: {},
    });
    expect(allowed.status).toBe(200);
  });

  it("mantém 403 para usuário restrito à obra-a mesmo com grantedCommands ao agir na obra-b ou em comando corporativo", async () => {
    const route = makeRoute();
    const scopedUser = {
      id: "eng",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["obras", "fin", "fornecedores"],
      grantedCommands: [OPERATIONAL_COMMAND.INVOICE_APPROVED, OPERATIONAL_COMMAND.SUPPLIER_SAVED],
    };
    const data = baseData([scopedUser]);

    const otherWork = await route({
      rawCommand: approveInvoice("nf-b"),
      usuario: scopedUser,
      atual: data,
      updatedAt: "t1",
      rowVersions: {},
    });
    expect(otherWork.status).toBe(403);

    const companyWide = await route({
      rawCommand: saveSupplier(),
      usuario: scopedUser,
      atual: data,
      updatedAt: "t1",
      rowVersions: {},
    });
    expect(companyWide.status).toBe(403);

    // Sem restrição de obra, o comando corporativo concedido funciona.
    const unrestricted = { ...scopedUser, obraId: "" };
    const allowedCompany = await route({
      rawCommand: saveSupplier(),
      usuario: unrestricted,
      atual: baseData([unrestricted]),
      updatedAt: "t1",
      rowVersions: {},
    });
    expect(allowedCompany.status).toBe(200);
  });

  it("respeita travas D4, falta de aba necessária e usuário inativo mesmo com grantedCommands", async () => {
    const route = makeRoute();
    const base = {
      id: "eng",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["obras", "fin"],
      grantedCommands: [OPERATIONAL_COMMAND.INVOICE_APPROVED],
    };

    const d4Blocked = { ...base, d4ActionRestrictions: [D4_ACTION.APPROVE_INVOICE] };
    expect((await route({
      rawCommand: approveInvoice("nf-a"),
      usuario: d4Blocked,
      atual: baseData([d4Blocked]),
      updatedAt: "t1",
      rowVersions: {},
    })).status).toBe(403);

    const noTab = { ...base, accessTabs: ["obras"] };
    expect((await route({
      rawCommand: approveInvoice("nf-a"),
      usuario: noTab,
      atual: baseData([noTab]),
      updatedAt: "t1",
      rowVersions: {},
    })).status).toBe(403);

    const inactive = { ...base, active: false };
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.INVOICE_APPROVED, "engenheiro", inactive).status).toBe(403);
    expect(validateOperationalCommandScope({ user: inactive, data: baseData([inactive]), command: approveInvoice("nf-a") }).ok).toBe(false);
  });

  it("nunca libera comandos exclusivos de administrador mesmo se presentes em grantedCommands", () => {
    const forged = {
      id: "eng",
      role: "engenheiro",
      active: true,
      obraId: "",
      accessTabs: ["conc", "arquivos", "fin"],
      grantedCommands: [
        OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED,
        OPERATIONAL_COMMAND.BANK_STATEMENT_ACCOUNT_LINKED,
        OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED,
        "ARQUIVOS_PERMISSAO_ALTERADA",
        "CLOSE_ACCOUNTING_PERIOD",
        "CREATE_FINANCIAL_TITLE",
      ],
    };
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED, "engenheiro", forged).status).toBe(403);
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.BANK_STATEMENT_ACCOUNT_LINKED, "engenheiro", forged).status).toBe(403);
    expect(authorizeOperationalCommand(OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED, "engenheiro", forged).status).toBe(403);
    // ARQUIVOS_PERMISSAO_ALTERADA tem FILE_ROLES na tabela geral, mas nunca é
    // concedível via grantedCommands e exige admin na política de escopo.
    expect(authorizeOperationalCommand("ARQUIVOS_PERMISSAO_ALTERADA", "visualizador", { ...forged, role: "visualizador" }).status).toBe(403);
    expect(validateOperationalCommandScope({
      user: forged,
      data: baseData([forged]),
      command: { type: "ARQUIVOS_PERMISSAO_ALTERADA", payload: { obraId: "obra-a" } },
    }).ok).toBe(false);
    expect(authorizeFinancialCommand("CLOSE_ACCOUNTING_PERIOD", "engenheiro", forged).status).toBe(403);
    expect(authorizeFinancialCommand("CREATE_FINANCIAL_TITLE", "engenheiro", forged).ok).toBe(true);
  });

  it("permite contrato comercial concedido dentro de applyOperationalCommand e bloqueia profile com obraId ou inativo", () => {
    const grantedUser = {
      id: "eng",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["obras", "com_contratos"],
      grantedCommands: [OPERATIONAL_COMMAND.SAVE, OPERATIONAL_COMMAND.DECIDE],
    };
    const data = baseData([grantedUser]);
    const saveCmd = {
      type: OPERATIONAL_COMMAND.SAVE,
      idempotencyKey: "contract-grant-key-0001",
      expectedVersion: 0,
      actorId: "eng",
      actorRole: "engenheiro",
      actorObraId: "obra-a",
      actorName: "Engenheiro QA",
      now: "2026-12-21T12:00:00Z",
      payload: {
        id: "cc-1",
        record: {
          titulo: "Contrato obra A",
          obraId: "obra-a",
          partes: [],
          testemunhas: [],
          dados: { obra: {}, prazos: {}, comercial: {} },
          confirmacoes: {},
        },
      },
    };
    const saved = applyOperationalCommand(data, saveCmd);
    expect(saved.ok, saved.reason).toBe(true);

    const decideCmd = {
      ...saveCmd,
      type: OPERATIONAL_COMMAND.DECIDE,
      idempotencyKey: "contract-decide-key-0002",
      payload: { id: "cc-1", approve: true },
    };
    expect(applyOperationalCommand(saved.data, decideCmd).ok).toBe(false);

    // profile.obraId no cadastro bloqueia comando corporativo mesmo se user.obraId vier vazio.
    const profileScoped = {
      id: "eng",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["fornecedores"],
      grantedCommands: [OPERATIONAL_COMMAND.SUPPLIER_SAVED],
    };
    expect(validateOperationalCommandScope({
      user: { ...profileScoped, obraId: "" },
      data: baseData([profileScoped]),
      command: saveSupplier(),
    }).ok).toBe(false);
  });
});
