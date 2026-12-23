// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { camadaSupabase, lerMigration, PAPEIS_SUPABASE } from "./ponto-eletronico/banco-pglite.test-helper.js";
import { decodeAppData, encodeAppData } from "./data-codec.js";
import { GRANTED_COMMANDS_AUDIT } from "../src/domains/administracao/granted-commands.js";
import { OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";

const state = vi.hoisted(() => ({ admin: null, supabase: null, connection: null, authId: "auth-admin", authEmail: "admin@teste.invalid" }));
vi.mock("./pg-conexao.js", () => ({ comSql: callback => callback(state.connection) }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => new Proxy({}, {
    get: (_, key) => key === "auth"
      ? { getUser: async () => ({ data: { user: { id: state.authId, email: state.authEmail } }, error: null }), admin: state.admin }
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
const targetUser = (extra = {}) => ({
  id: "u-target",
  nome: "Membro Alvo",
  authUserId: "auth-target",
  email: "alvo@teste.invalid",
  role: "engenheiro",
  obraId: "obra-a",
  active: true,
  grantedCommands: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
  ...extra,
});
const makeTag = runner => Object.assign(
  async (parts, ...values) => (await runner.query(
    parts.reduce((query, part, index) => query + (index ? "$" + index : "") + part, ""),
    values,
  )).rows,
  { json: JSON.stringify },
);

describe("SEC-02 A4 — revogação automática de grantedCommands em save-sections", () => {
  let pg;
  let handler;

  const seed = user => pg.query(
    "insert into company_app_data(company_id,key,value,updated_at) values ($1,$2,$3::jsonb,$4)",
    [company, key, JSON.stringify(encodeAppData({
      usuarios: [adminUser, user],
      obras: [{ id: "obra-a", name: "Obra A" }, { id: "obra-b", name: "Obra B" }],
      config: {},
    })), "2026-12-22T12:00:00Z"],
  );
  const storedUsers = async () => decodeAppData((await pg.query(
    "select value from company_app_data where company_id=$1 and key=$2",
    [company, key],
  )).rows[0].value).usuarios;
  const grantAudits = async () => (await pg.query(
    "select action, after_snapshot from audit_events where company_id=$1 and action=$2 order by id",
    [company, GRANTED_COMMANDS_AUDIT],
  )).rows;
  const saveUsers = async (beforeUser, afterUser) => {
    let status = 200;
    let body;
    const res = { setHeader() {}, status(code) { status = code; return res; }, json(value) { body = value; return value; } };
    await handler({
      method: "POST",
      body: {
        action: "save-sections",
        accessToken: "fixture-token",
        sections: { usuarios: [adminUser, afterUser] },
        baseSections: { usuarios: [adminUser, beforeUser] },
        expectedUpdatedAt: "2026-12-22T12:00:00Z",
      },
      headers: { "x-forwarded-for": "127.0.0.1" },
      query: {},
    }, res);
    return { status, body };
  };

  beforeAll(async () => {
    vi.stubEnv("SUPABASE_URL", "https://fixture.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture-service");
    vi.stubEnv("COMPANY_ID", company);
    pg = new PGlite({ extensions: { pgcrypto } });
    await pg.exec(PAPEIS_SUPABASE);
    await pg.exec("create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by text,primary key(company_id,key));");
    for (const name of ["20260725_financial_engine.sql", "20260725_append_only_audit.sql"]) {
      await pg.exec(lerMigration(name));
    }
    state.supabase = camadaSupabase(pg);
    state.connection = Object.assign(makeTag(pg), { begin: callback => pg.transaction(tx => callback(makeTag(tx))) });
    ({ default: handler } = await import("../api/data.js"));
  }, 60000);

  beforeEach(async () => {
    vi.stubEnv("POSTGRES_URL_NON_POOLING", "postgres://fixture.invalid/local");
    await pg.exec("truncate company_app_data, audit_events cascade");
  });

  afterAll(async () => {
    await pg?.close();
    vi.unstubAllEnvs();
  });

  it.each([
    ["troca de role", targetUser(), targetUser({ role: "compras" }), "role_changed"],
    ["alteração de obraId", targetUser(), targetUser({ obraId: "obra-b" }), "obra_changed"],
    ["reativação", targetUser({ active: false }), targetUser({ active: true }), "reactivated"],
  ])("limpa grantedCommands e grava auditoria em %s", async (_label, beforeUser, afterUser, reasonCode) => {
    await seed(beforeUser);
    const res = await saveUsers(beforeUser, afterUser);
    expect(res.status).toBe(200);
    const updated = (await storedUsers()).find(u => u.id === "u-target");
    expect(updated.grantedCommands).toBeUndefined();
    const audits = await grantAudits();
    expect(audits).toHaveLength(1);
    expect(audits[0].after_snapshot).toMatchObject({
      userId: "u-target",
      added: [],
      removed: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
      reasons: [reasonCode],
    });
  });

  it("preserva grantedCommands ao editar apenas nome ou ao inativar", async () => {
    const initial = targetUser();
    await seed(initial);
    expect((await saveUsers(initial, { ...initial, nome: "Outro Nome" })).status).toBe(200);
    expect((await storedUsers()).find(u => u.id === "u-target").grantedCommands).toEqual([OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED]);
    expect(await grantAudits()).toHaveLength(0);

    expect((await saveUsers({ ...initial, nome: "Outro Nome" }, { ...initial, nome: "Outro Nome", active: false })).status).toBe(200);
    expect((await storedUsers()).find(u => u.id === "u-target").grantedCommands).toEqual([OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED]);
    expect(await grantAudits()).toHaveLength(0);
  });

  it("administrador de obra não redefine PIN nem ativa conta fora da própria obra", async () => {
    const scoped = { id: "u-adm-a", nome: "Admin A", authUserId: "auth-adm-a", email: "a@teste.invalid", role: "admin", obraId: "obra-a", active: true };
    const own = { id: "u-own", nome: "Da obra", email: "own@teste.invalid", role: "engenheiro", obraId: "obra-a", active: true };
    const twin = { ...own, id: "u-twin", email: adminUser.email };
    await pg.query(
      "insert into company_app_data(company_id,key,value,updated_at) values ($1,$2,$3::jsonb,$4)",
      [company, key, JSON.stringify(encodeAppData({
        usuarios: [adminUser, scoped, own, twin, targetUser({ obraId: "obra-b" })],
        obras: [{ id: "obra-a", name: "Obra A" }, { id: "obra-b", name: "Obra B" }], config: {},
      })), "2026-12-22T12:00:00Z"],
    );
    const call = async (action, targetUserId) => {
      let status = 200;
      const res = { setHeader() {}, status(code) { status = code; return res; }, json(value) { return value; } };
      await handler({ method: "POST", headers: { "x-forwarded-for": "127.0.0.1" }, query: {},
        body: { action, accessToken: "fixture-token", targetUserId, newPin: "482913", password: "senha-de-teste" } }, res);
      return status;
    };
    Object.assign(state, { authId: scoped.authUserId, authEmail: scoped.email });
    try {
      for (const action of ["auth-pin-set", "auth-provision"]) {
        for (const id of [adminUser.id, "u-target", "u-twin"]) expect([action, id, await call(action, id)]).toEqual([action, id, 403]);
      }
      expect((await storedUsers()).some(user => user.pin)).toBe(false);
      expect(await call("auth-pin-set", own.id)).toBe(200);
      expect((await storedUsers()).filter(user => user.pin).map(user => user.id)).toEqual([own.id]);
    } finally {
      Object.assign(state, { authId: adminUser.authUserId, authEmail: adminUser.email });
    }
  });

  it("ativação de conta não toma a conta de outro operador nem de fora da empresa", async () => {
    const scoped = { id: "u-adm-a", nome: "Admin A", authUserId: "auth-adm-a", email: "a@teste.invalid", role: "admin", obraId: "obra-a", active: true };
    const own = { id: "u-own", nome: "Da obra", email: "own@teste.invalid", role: "engenheiro", obraId: "obra-a", active: true };
    const hijack = { ...own, id: "u-hijack", email: "hijack@teste.invalid", authUserId: adminUser.authUserId };
    await pg.query(
      "insert into company_app_data(company_id,key,value,updated_at) values ($1,$2,$3::jsonb,$4)",
      [company, key, JSON.stringify(encodeAppData({ usuarios: [adminUser, scoped, own, hijack], obras: [{ id: "obra-a" }], config: {} })), "2026-12-22T12:00:00Z"],
    );
    const updated = [];
    state.admin = {
      updateUserById: async id => { updated.push(id); return { error: null }; },
      listUsers: async () => ({ data: { users: [{ id: "auth-portal", email: own.email, user_metadata: {} }] }, error: null }),
    };
    const provision = async targetUserId => {
      let status = 200;
      const res = { setHeader() {}, status(code) { status = code; return res; }, json(value) { return value; } };
      await handler({ method: "POST", headers: { "x-forwarded-for": "127.0.0.1" }, query: {},
        body: { action: "auth-provision", accessToken: "fixture-token", targetUserId, password: "senha-de-teste" } }, res);
      return status;
    };
    expect(await provision(hijack.id)).toBe(409);
    Object.assign(state, { authId: scoped.authUserId, authEmail: scoped.email });
    try {
      expect(await provision(hijack.id)).toBe(409);
      expect(await provision(own.id)).toBe(403);
      expect(updated).toEqual([]);
    } finally {
      Object.assign(state, { authId: adminUser.authUserId, authEmail: adminUser.email });
    }
  });
});
