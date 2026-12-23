// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { camadaSupabase, lerMigration, PAPEIS_SUPABASE } from "./ponto-eletronico/banco-pglite.test-helper.js";
import { encodeAppData } from "./data-codec.js";
import { OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { projectDataForUser } from "./data-projection.js";
import { INTER_STATEMENT_READ_AUDIT } from "./inter-statement-access.js";

const state = vi.hoisted(() => ({ supabase: null, connection: null, user: null, auditFails: false, bankStatus: 200 }));
vi.mock("./pg-conexao.js", () => ({ comSql: async callback => {
  if (state.auditFails) throw new Error("banco indisponível");
  return callback(state.connection);
} }));
vi.mock("./inter-bank-statement.js", () => ({ prepareInterStatement: async () => ({
  status: state.bankStatus, body: state.bankStatus !== 200 ? { error: "Confira o extrato." } : { checked: 3, duplicates: 1, imported: 2, fingerprint: "fp" }, command: null,
}) }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => new Proxy({}, {
    get: (_, key) => key === "auth"
      ? { getUser: async () => ({ data: { user: { id: state.user.authUserId, email: state.user.email } }, error: null }) }
      : state.supabase[key],
  }),
}));

const company = "arcd";
const granted = { id: "u-eng", nome: "Engenheiro", authUserId: "auth-eng", email: "eng@teste.invalid", role: "engenheiro", obraId: "",
  active: true, accessTabs: ["obras", "conc"], grantedCommands: [OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED] };
const finance = { id: "u-fin", nome: "Financeiro", authUserId: "auth-fin", email: "fin@teste.invalid", role: "financeiro", active: true, accessTabs: ["fin", "conc"] };
const accounts = [{ id: "inter", nome: "Conta Inter", banco: "Banco Inter", tipo: "corrente", ativa: true,
  agencia: "0001", conta: "99887766", titular: "SEGREDO", documentoTitular: "12345678000195", pixKey: "SEGREDO", saldoInicial: 5000 }];

describe("consulta ao extrato do Inter (ADM-02)", () => {
  let pg;
  let handler;
  const makeTag = db => Object.assign(async (strings, ...values) => (await db.query(
    strings.reduce((text, part, index) => text + (index ? `$${index}` : "") + part, ""), values,
  )).rows, { json: JSON.stringify });
  const preview = async user => {
    state.user = user;
    let status = 200;
    let body;
    const res = { setHeader() {}, status(code) { status = code; return res; }, json(value) { body = value; return value; } };
    await handler({ method: "POST", query: {}, headers: { "x-forwarded-for": "127.0.0.1" }, body: {
      action: "financial-inter-statement-preview", accessToken: "fixture", accountId: "inter", start: "2026-11-01", end: "2026-11-02",
    } }, res);
    return { status, body };
  };
  const audits = async actorId => (await pg.query(
    "select * from audit_events where action=$1 and actor_id=$2", [INTER_STATEMENT_READ_AUDIT, actorId],
  )).rows;

  beforeAll(async () => {
    vi.stubEnv("SUPABASE_URL", "https://fixture.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture-service");
    vi.stubEnv("COMPANY_ID", company);
    vi.stubEnv("POSTGRES_URL_NON_POOLING", "postgres://fixture.invalid/local");
    pg = new PGlite({ extensions: { pgcrypto } });
    await pg.exec(PAPEIS_SUPABASE);
    await pg.exec("create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by text,primary key(company_id,key));");
    for (const name of ["20260725_financial_engine.sql", "20260725_append_only_audit.sql"]) await pg.exec(lerMigration(name));
    state.supabase = camadaSupabase(pg);
    state.connection = Object.assign(makeTag(pg), { begin: callback => pg.transaction(tx => callback(makeTag(tx))) });
    await pg.query("insert into company_app_data(company_id,key,value,updated_at) values ($1,'arced_ponto_v1',$2::jsonb,now())",
      [company, JSON.stringify(encodeAppData({ usuarios: [granted, finance], obras: [], contasBancarias: accounts, config: {} }))]);
    ({ default: handler } = await import("../api/data.js"));
  }, 60000);
  beforeEach(() => { state.auditFails = false; state.bankStatus = 200; });
  afterAll(async () => { await pg?.close(); vi.unstubAllEnvs(); });

  it.each([["ação liberada", granted, "grant"], ["perfil financeiro", finance, "role"]])("registra quem leu por %s", async (_label, user, access) => {
    expect(await preview(user)).toMatchObject({ status: 200, body: { checked: 3 } });
    const [row, ...rest] = await audits(user.id);
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ company_id: company, aggregate_type: "bank_account", aggregate_id: "inter", actor_id: user.id,
      after_snapshot: { access, start: "2026-11-01", end: "2026-11-02", checked: 3, duplicates: 1, imported: 2 } });
  });

  it("registra também a consulta que terminou em erro", async () => {
    state.bankStatus = 409;
    expect((await preview(granted)).status).toBe(409);
    expect((await audits(granted.id)).at(-1).after_snapshot).toMatchObject({ status: 409, checked: 0 });
  });

  it("sem registro não responde a quem lê por ação liberada; o financeiro continua atendido", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    state.auditFails = true;
    const blocked = await preview(granted);
    expect(blocked.status).toBe(503);
    expect(blocked.body.checked).toBeUndefined();
    expect((await preview(finance)).status).toBe(200);
    log.mockRestore();
  });

  it("envia só o necessário para escolher a conta, e apenas com a ação, a aba e sem obra", () => {
    const read = user => projectDataForUser({ usuarios: [user], obras: [], contasBancarias: accounts }, user).contasBancarias;
    expect(read(granted)).toEqual([{ id: "inter", nome: "Conta Inter", banco: "Banco Inter", tipo: "corrente", ativa: true }]);
    for (const change of [{ grantedCommands: [] }, { accessTabs: ["obras"] }, { obraId: "obra-a" }]) {
      expect(read({ ...granted, ...change })).toBeUndefined();
    }
  });
});
