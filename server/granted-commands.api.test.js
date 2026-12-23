// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { camadaSupabase, lerMigration, PAPEIS_SUPABASE } from "./ponto-eletronico/banco-pglite.test-helper.js";
import { decodeAppData, encodeAppData } from "./data-codec.js";
import { OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { GRANTED_COMMANDS_AUDIT } from "../src/domains/administracao/granted-commands.js";

const state = vi.hoisted(() => ({ supabase: null, connection: null, authEmail: "admin@teste.invalid", authId: "auth-admin" }));
vi.mock("./pg-conexao.js", () => ({ comSql: callback => callback(state.connection) }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => new Proxy({}, {
    get: (_, key) => key === "auth"
      ? { getUser: async () => ({ data: { user: { id: state.authId, email: state.authEmail } }, error: null }) }
      : state.supabase[key],
  }),
}));

const company = "arcd";
const key = "arced_ponto_v1";
const adminUser = {
  id: "u-admin",
  nome: "Admin Geral",
  authUserId: "auth-admin",
  email: "admin@teste.invalid",
  role: "admin",
  active: true,
};
const engUser = {
  id: "u-eng",
  nome: "Engenheiro Obra A",
  authUserId: "auth-eng",
  email: "eng@teste.invalid",
  role: "engenheiro",
  obraId: "obra-a",
  active: true,
  accessTabs: ["obras"],
};
const generalEngUser = {
  id: "u-eng-geral",
  nome: "Engenheiro Geral",
  authUserId: "auth-eng-geral",
  email: "eng.geral@teste.invalid",
  role: "engenheiro",
  obraId: "",
  active: true,
  accessTabs: ["obras", "conc"],
};
const financeUser = {
  id: "u-fin",
  nome: "Financeiro",
  authUserId: "auth-fin",
  email: "fin@teste.invalid",
  role: "financeiro",
  active: true,
  accessTabs: ["fin"],
};
const scopedAdminUser = {
  id: "u-admin-obra",
  nome: "Admin Obra A",
  authUserId: "auth-admin-obra",
  email: "admin.obra@teste.invalid",
  role: "admin",
  obraId: "obra-a",
  active: true,
};

const basePayload = (extraUsers = [], extra = {}) => ({
  usuarios: [adminUser, engUser, generalEngUser, financeUser, scopedAdminUser, ...extraUsers],
  obras: [
    { id: "obra-a", name: "Obra A", status: "ativa" },
    { id: "obra-b", name: "Obra B", status: "ativa" },
  ],
  employees: [],
  outrasDesp: [],
  config: {},
  ...extra,
});

const makeTag = runner => Object.assign(
  async (parts, ...values) => (await runner.query(
    parts.reduce((query, part, index) => query + (index ? "$" + index : "") + part, ""),
    values,
  )).rows,
  { json: JSON.stringify },
);

describe("API de ações liberadas por pessoa (ADM-01)", () => {
  let pg;
  let handler;

  const seed = payload => pg.query(
    "insert into company_app_data(company_id,key,value,updated_at) values ($1,$2,$3::jsonb,$4)",
    [company, key, JSON.stringify(encodeAppData(payload)), "2026-12-20T12:00:00Z"],
  );
  const stored = async () => decodeAppData((await pg.query(
    "select value from company_app_data where company_id=$1 and key=$2",
    [company, key],
  )).rows[0].value);
  const auditRows = async () => (await pg.query(
    "select actor_id, actor_name, action, before_snapshot, after_snapshot from audit_events where company_id=$1 and action=$2 order by id",
    [company, GRANTED_COMMANDS_AUDIT],
  )).rows;
  const callAs = async (user, body) => {
    state.authId = user.authUserId;
    state.authEmail = user.email;
    let status = 200;
    let json;
    const res = {
      setHeader() {},
      status(code) { status = code; return res; },
      json(value) { json = value; return value; },
    };
    await handler({
      method: "POST",
      body: { accessToken: "fixture-token", ...body },
      headers: { "x-forwarded-for": "127.0.0.1" },
      query: {},
    }, res);
    return { status, body: json };
  };

  beforeAll(async () => {
    vi.stubEnv("SUPABASE_URL", "https://fixture.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture-service");
    vi.stubEnv("COMPANY_ID", company);
    vi.stubEnv("FINANCIAL_ENGINE_ENFORCE", "true");
    pg = new PGlite({ extensions: { pgcrypto } });
    await pg.exec(PAPEIS_SUPABASE);
    await pg.exec("create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by text,primary key(company_id,key));");
    for (const name of [
      "20260725_financial_engine.sql",
      "20260725_append_only_audit.sql",
      "001_sync_legacy_financial.up.sql",
      "002_financial_transactional_projection.up.sql",
      "008_skip_dre_snapshot_sync_on_write.up.sql",
      "20261023154632_dre_cash_allocations.up.sql",
    ]) {
      await pg.exec(lerMigration(name));
    }
    state.supabase = camadaSupabase(pg);
    state.connection = Object.assign(
      makeTag(pg),
      { begin: callback => pg.transaction(tx => callback(makeTag(tx))) },
    );
    ({ default: handler } = await import("../api/data.js"));
  }, 60000);

  beforeEach(async () => {
    vi.stubEnv("POSTGRES_URL_NON_POOLING", "postgres://fixture.invalid/local");
    await pg.exec("truncate company_app_data, audit_events, financial_titles, idempotency_records cascade");
  });

  afterAll(async () => {
    await pg?.close();
    vi.unstubAllEnvs();
  });

  it("recusa leitura e gravação para não-admin e para admin restrito a obra", async () => {
    await seed(basePayload());
    for (const actor of [financeUser, scopedAdminUser]) {
      const readRes = await callAs(actor, { action: "granted-commands-read", targetUserId: engUser.id });
      expect(readRes.status).toBe(403);
      const saveRes = await callAs(actor, {
        action: "granted-commands-save",
        targetUserId: engUser.id,
        expected: { role: engUser.role, obraId: engUser.obraId, active: true, tabs: engUser.accessTabs, grantedCommands: [] },
        grantedCommands: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
        enableRequiredTabs: false,
        reason: "Tentativa indevida",
      });
      expect(saveRes.status).toBe(403);
    }
    expect(await auditRows()).toEqual([]);
  });

  it("valida targetUserId e exige conexão transacional", async () => {
    await seed(basePayload());
    expect((await callAs(adminUser, { action: "granted-commands-read", targetUserId: "" })).status).toBe(400);
    vi.stubEnv("POSTGRES_URL_NON_POOLING", "");
    expect((await callAs(adminUser, { action: "granted-commands-read", targetUserId: engUser.id })).status).toBe(503);
    expect((await callAs(adminUser, {
      action: "granted-commands-save",
      targetUserId: engUser.id,
      expected: { role: engUser.role, obraId: engUser.obraId, active: true, tabs: engUser.accessTabs, grantedCommands: [] },
      grantedCommands: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
      reason: "Teste",
    })).status).toBe(503);
  });

  it("grava liberação, abas e auditoria na mesma transação, lista histórico e evita auditoria duplicada", async () => {
    await seed(basePayload());
    const initial = await callAs(adminUser, { action: "granted-commands-read", targetUserId: engUser.id });
    expect(initial.status).toBe(200);
    expect(initial.body.history).toEqual([]);
    expect(initial.body.catalog.some(item => item.type === "CLOSE_ACCOUNTING_PERIOD")).toBe(false);
    expect(initial.body.catalog.some(item => item.type === "ARQUIVOS_PERMISSAO_ALTERADA")).toBe(false);

    const saved = await callAs(adminUser, {
      action: "granted-commands-save",
      targetUserId: engUser.id,
      expected: initial.body.profile,
      grantedCommands: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
      enableRequiredTabs: true,
      reason: "Cobrir férias do financeiro na Obra A",
    });
    expect(saved.status).toBe(200);
    expect(saved.body.unchanged).toBe(false);
    expect(saved.body.profile.grantedCommands).toEqual([OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED]);
    expect(saved.body.profile.tabs).toContain("dre");
    expect(saved.body.profile.tabs).not.toContain("config");

    const updatedEng = (await stored()).usuarios.find(user => user.id === engUser.id);
    expect(updatedEng.grantedCommands).toEqual([OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED]);
    expect(updatedEng.accessTabs).toContain("dre");

    const audits = await auditRows();
    expect(audits).toHaveLength(1);
    expect(audits[0].after_snapshot).toMatchObject({
      userId: engUser.id,
      added: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
      removed: [],
      reason: "Cobrir férias do financeiro na Obra A",
    });

    // Repetir exatamente o mesmo estado retorna unchanged sem duplicar auditoria.
    const repeat = await callAs(adminUser, {
      action: "granted-commands-save",
      targetUserId: engUser.id,
      expected: saved.body.profile,
      grantedCommands: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
      enableRequiredTabs: false,
      reason: "Sem alteração real",
    });
    expect(repeat).toMatchObject({ status: 200, body: { ok: true, unchanged: true } });
    expect(await auditRows()).toHaveLength(1);

    // Leitura subsequente traz o histórico com added/removed/reason/actorName/createdAt.
    const reloaded = await callAs(adminUser, { action: "granted-commands-read", targetUserId: engUser.id });
    expect(reloaded.status).toBe(200);
    expect(reloaded.body.history).toHaveLength(1);
    expect(reloaded.body.history[0]).toMatchObject({
      actorName: adminUser.nome,
      added: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
      removed: [],
      reason: "Cobrir férias do financeiro na Obra A",
    });
    expect(reloaded.body.history[0].createdAt).toBeTruthy();

    // Fotografia antiga retorna 409.
    const stale = await callAs(adminUser, {
      action: "granted-commands-save",
      targetUserId: engUser.id,
      expected: initial.body.profile,
      grantedCommands: [],
      reason: "Tentativa desatualizada",
    });
    expect(stale.status).toBe(409);

    // Revogar remove a ação e preserva a aba já habilitada.
    const revoked = await callAs(adminUser, {
      action: "granted-commands-save",
      targetUserId: engUser.id,
      expected: reloaded.body.profile,
      grantedCommands: [],
      enableRequiredTabs: false,
      reason: "Retorno das férias",
    });
    expect(revoked.status).toBe(200);
    expect(revoked.body.profile.grantedCommands).toEqual([]);
    expect(revoked.body.profile.tabs).toContain("dre");
    expect((await auditRows())).toHaveLength(2);
  });

  it("reverte a liberação se a auditoria falhar", async () => {
    await seed(basePayload());
    const initial = await callAs(adminUser, { action: "granted-commands-read", targetUserId: engUser.id });
    await pg.exec(`alter table audit_events add constraint fixture_reject_grants check (action <> '${GRANTED_COMMANDS_AUDIT}')`);
    try {
      const res = await callAs(adminUser, {
        action: "granted-commands-save",
        targetUserId: engUser.id,
        expected: initial.body.profile,
        grantedCommands: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
        reason: "Deve reverter",
      });
      expect(res.status).toBe(500);
      expect((await stored()).usuarios.find(user => user.id === engUser.id).grantedCommands).toBeUndefined();
      expect(await auditRows()).toEqual([]);
    } finally {
      await pg.exec("alter table audit_events drop constraint fixture_reject_grants");
    }
  });

  it("libera comando operacional só na obra permitida: 403 sem liberação, 200 na obra-a, 403 na obra-b", async () => {
    const makeExpenseCommand = (id, obraId) => ({
      type: OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
      idempotencyKey: `fixture-granted-expense-${id}`,
      payload: {
        expense: { id, obraId, competencia: "2026-11", categoria: "outros", descricao: "Frete teste", valor: 150 },
      },
    });

    await seed(basePayload());
    const denied = await callAs(engUser, {
      action: "operational-command",
      command: makeExpenseCommand("exp-denied-0001", "obra-a"),
    });
    expect(denied.status).toBe(403);
    expect((await stored()).outrasDesp).toEqual([]);

    const readRes = await callAs(adminUser, { action: "granted-commands-read", targetUserId: engUser.id });
    const granted = await callAs(adminUser, {
      action: "granted-commands-save",
      targetUserId: engUser.id,
      expected: readRes.body.profile,
      grantedCommands: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
      enableRequiredTabs: true,
      reason: "Autorização pontual Obra A",
    });
    expect(granted.status).toBe(200);

    const allowed = await callAs(engUser, {
      action: "operational-command",
      command: makeExpenseCommand("exp-allowed-0001", "obra-a"),
    });
    expect(allowed.status).toBe(200);
    expect((await stored()).outrasDesp).toEqual([
      expect.objectContaining({ id: "exp-allowed-0001", obraId: "obra-a", valor: 150 }),
    ]);

    const otherWork = await callAs(engUser, {
      action: "operational-command",
      command: makeExpenseCommand("exp-other-0001", "obra-b"),
    });
    expect(otherWork.status).toBe(403);
    expect((await stored()).outrasDesp).toHaveLength(1);
  });

  it("usa o profile fresco em financial-command e em financial-inter-statement-import", async () => {
    const titleCommand = keySuffix => ({
      type: "CREATE_FINANCIAL_TITLE",
      idempotencyKey: `fixture-granted-title-${keySuffix}`,
      payload: {
        originType: "isolated",
        originId: `granted-${keySuffix}`,
        direction: "payable",
        amount: 100,
        financialKind: "cost",
        competence: "2026-11-01",
      },
    });

    await seed(basePayload());

    // Sem liberação: 403 em financial-command e 403 em financial-inter-statement-import.
    const finDenied = await callAs(generalEngUser, {
      action: "financial-command",
      command: titleCommand("0000000001"),
    });
    expect(finDenied.status).toBe(403);
    expect(finDenied.body.error).toMatch(/perfil não pode executar/i);

    const interDenied = await callAs(generalEngUser, {
      action: "financial-inter-statement-import",
      accountId: "inter-1",
      start: "2026-11-01",
      end: "2026-11-02",
      fingerprint: "fp-1",
    });
    expect(interDenied.status).toBe(403);
    expect(interDenied.body.error).toMatch(/perfil não pode executar/i);

    // Concede CREATE_FINANCIAL_TITLE e BANK_TRANSACTIONS_IMPORTED ao engenheiro geral, e CREATE_FINANCIAL_TITLE ao engenheiro da obra-a.
    const readGeneral = await callAs(adminUser, { action: "granted-commands-read", targetUserId: generalEngUser.id });
    const saveGeneral = await callAs(adminUser, {
      action: "granted-commands-save",
      targetUserId: generalEngUser.id,
      expected: readGeneral.body.profile,
      grantedCommands: ["CREATE_FINANCIAL_TITLE", OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED],
      enableRequiredTabs: false,
      reason: "Teste integração financeira",
    });
    expect(saveGeneral.status).toBe(200);

    const readScoped = await callAs(adminUser, { action: "granted-commands-read", targetUserId: engUser.id });
    const saveScoped = await callAs(adminUser, {
      action: "granted-commands-save",
      targetUserId: engUser.id,
      expected: readScoped.body.profile,
      grantedCommands: ["CREATE_FINANCIAL_TITLE"],
      enableRequiredTabs: false,
      reason: "Verificar bloqueio por obra",
    });
    expect(saveScoped.status).toBe(200);

    // Com liberação e sem obraId: financial-command executa (200) e grava o título canônico.
    const finAllowed = await callAs(generalEngUser, {
      action: "financial-command",
      command: titleCommand("0000000002"),
    });
    expect(finAllowed.status).toBe(200);
    expect((await pg.query("select count(*)::int as total from financial_titles where company_id=$1", [company])).rows[0].total).toBe(1);

    // Com liberação, mas com obraId: continua bloqueado (403).
    const finScoped = await callAs(engUser, {
      action: "financial-command",
      command: titleCommand("0000000003"),
    });
    expect(finScoped.status).toBe(403);
    expect(finScoped.body.error).toMatch(/sem restrição de obra/i);

    // Em financial-inter-statement-preview e financial-inter-statement-import,
    // passa authorizeOperationalCommand e a leitura do extrato do Inter pelo profile fresco
    // (sem conta Inter configurada no fixture, para em 409 de configuração — não mais em 403).
    const interPreview = await callAs(generalEngUser, {
      action: "financial-inter-statement-preview",
      accountId: "inter-1",
      start: "2026-11-01",
      end: "2026-11-02",
    });
    expect(interPreview.status).toBe(409);
    expect(interPreview.body.error).toBe("Selecione a conta ativa configurada para o Banco Inter.");

    const interAfterGrant = await callAs(generalEngUser, {
      action: "financial-inter-statement-import",
      accountId: "inter-1",
      start: "2026-11-01",
      end: "2026-11-02",
      fingerprint: "fp-1",
    });
    expect(interAfterGrant.status).toBe(409);
    expect(interAfterGrant.body.error).toBe("Selecione a conta ativa configurada para o Banco Inter.");

    // Com BANK_TRANSACTIONS_IMPORTED concedido mas sem aba conc ou com obraId: continua 403.
    const noConcEng = { id: "u-eng-noconc", nome: "Eng Sem Conc", authUserId: "auth-eng-noconc", email: "noconc@teste.invalid", role: "engenheiro", obraId: "", active: true, accessTabs: ["obras"] };
    const scopedWithConc = { id: "u-eng-scoped-conc", nome: "Eng Obra Conc", authUserId: "auth-eng-scoped-conc", email: "scopedconc@teste.invalid", role: "engenheiro", obraId: "obra-a", active: true, accessTabs: ["obras", "conc"] };
    await pg.query("truncate company_app_data");
    await seed(basePayload([
      { ...noConcEng, grantedCommands: [OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED] },
      { ...scopedWithConc, grantedCommands: [OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED] },
    ]));
    for (const blocked of [noConcEng, scopedWithConc]) {
      const res = await callAs(blocked, {
        action: "financial-inter-statement-preview",
        accountId: "inter-1",
        start: "2026-11-01",
        end: "2026-11-02",
      });
      expect(res.status).toBe(403);
      expect(res.body.error).toBe("Este perfil não tem acesso ao extrato do Inter.");
    }
  });
});
