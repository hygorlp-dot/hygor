// @vitest-environment node
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const auditCompany = "native-closing-fixture";
const operator = "financial-operator";
const rpc = "public.financial_execute_command(text,text,jsonb)";
const priorMigration = "021_financial_reversal_status_integrity.up.sql";
const migration = "025_financial_command_closing_serialization";
const readMigration = filename => readFile(new URL(`../migrations/${filename}`, import.meta.url), "utf8");
const command = (type, idempotencyKey, payload) => ({ type, idempotencyKey, payload });

describe("serialização do motor financeiro nativo com o fechamento", () => {
  let db;
  const apply = async filename => db.exec(await readMigration(filename));
  const call = async (request, { connection = db, company = auditCompany, actor = operator } = {}) => (
    await connection.query("select public.financial_execute_command($1,$2,$3::jsonb) as result",
      [company, actor, JSON.stringify(request)])
  ).rows[0].result;

  beforeAll(async () => {
    db = await PGlite.create({ extensions: { pgcrypto } });
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create table public.company_app_data (
        company_id text, key text, value jsonb, updated_at timestamptz, updated_by uuid,
        primary key (company_id,key)
      );`);
    for (const filename of [
      "20260725_financial_engine.sql", "20260725_append_only_audit.sql", "003_accounting_period_enforcement.up.sql",
      "20261023144434_api_reconciliation_integrity.up.sql", priorMigration,
    ]) await apply(filename);
  }, 30000);
  afterAll(async () => { await db?.close(); });

  it("retoma a baixa persistida após o fechamento, rejeita alteração da solicitação e preserva a trilha", async () => {
    const title = await call(command("CREATE_FINANCIAL_TITLE", "migration-native-title", {
      originType: "fixtura", originId: "cobranca-1", direction: "receivable", financialKind: "revenue",
      amount: 70.01, competence: "2026-02-04", dueDate: "2026-03-20",
    }));
    const { id: bankTransactionId } = (await db.query(`insert into bank_transactions(company_id,booking_date,direction,amount)
      values($1,'2026-03-10','in',40.01) returning id`, [auditCompany])).rows[0];
    const payment = command("REGISTER_SETTLEMENT", "migration-native-payment", {
      titleId: title.titleId, amount: 40.01, date: "2026-03-09", bankTransactionId,
    });
    const saved = await call(payment);
    const closing = command("CLOSE_ACCOUNTING_PERIOD", "migration-native-close", {
      startsOn: "2026-03-01", endsOn: "2026-03-31",
    });
    const savedClosing = await call(closing);
    await expect(call(payment)).rejects.toThrow(/Período contábil fechado/);

    await apply(`${migration}.up.sql`);
    await expect(call(closing)).resolves.toEqual({ ...savedClosing, idempotent: true });
    await expect(call(closing, { actor: "different-operator" })).rejects.toThrow(/chave já foi usada/);
    await expect(call({ ...closing, payload: { ...closing.payload,
      documentException: { reason: "Tentativa diferente da aprovada" },
    } })).rejects.toThrow(/chave já foi usada/);
    await expect(call(payment)).resolves.toEqual({ ...saved, idempotent: true });
    await expect(call({ ...payment, payload: { ...payment.payload, amount: 30.01 } })).rejects.toThrow(/chave já foi usada/);
    await expect(call(payment, { actor: "different-operator" })).rejects.toThrow(/chave já foi usada/);
    await expect(call(payment, { company: "different-company" })).rejects.toThrow(/Título indisponível/);
    await expect(call({ ...payment, idempotencyKey: "migration-native-payment-2" })).rejects.toThrow(/Período contábil fechado/);
    await expect(call(command("REVERSE_SETTLEMENT", "migration-native-late-reversal", {
      settlementId: saved.settlementId,
    }))).rejects.toThrow(/Período contábil fechado/);

    const counts = await db.query(`select
      (select count(*)::int from settlements where company_id=$1 and status='active') as settlements,
      (select count(*)::int from reconciliation_links where company_id=$1 and status='active') as links,
      (select count(*)::int from audit_events where company_id=$1) as audits,
      (select count(*)::int from integration_outbox where company_id=$1) as outbox`, [auditCompany]);
    expect(counts.rows[0]).toEqual({ settlements: 1, links: 1, audits: 3, outbox: 3 });

    await apply(`${migration}.up.sql`);
    await apply(priorMigration);
    await apply(`${migration}.up.sql`);
    await expect(call(payment)).resolves.toEqual({ ...saved, idempotent: true });

    await apply(`${migration}.down.sql`);
    await apply(`${migration}.down.sql`);
    await expect(call(payment)).rejects.toThrow(/Período contábil fechado/);
    const { rows } = await db.query("select response from idempotency_records where company_id=$1 and command_key=$2",
      [auditCompany, payment.idempotencyKey]);
    expect(rows[0].response).toEqual(saved);
    await apply(`${migration}.up.sql`);
    await expect(call(payment)).resolves.toEqual({ ...saved, idempotent: true });
  });

  it("usa a trava do fechamento e mantém as funções internas fora dos papéis da API após a migration 019", async () => {
    await apply("019_fechar_acesso_publico.up.sql");
    const { rows } = await db.query(`select
      has_function_privilege('anon',$1,'execute') as anon,
      has_function_privilege('authenticated',$1,'execute') as authenticated,
      has_function_privilege('service_role',$1,'execute') as service_role,
      has_function_privilege('service_role','public.financial_execute_command_period_checked(text,text,jsonb)','execute') as period_checked,
      has_function_privilege('service_role','public.financial_execute_command_unchecked(text,text,jsonb)','execute') as unchecked`, [rpc]);
    expect(rows[0]).toEqual({ anon: false, authenticated: false, service_role: true, period_checked: false, unchecked: false });

    await db.transaction(async connection => {
      const company = "native-lock-fixture";
      await connection.exec("set local role service_role");
      const input = command("CREATE_FINANCIAL_TITLE", "migration-native-lock", {
        originType: "fixtura", originId: "cobranca-2", direction: "receivable", financialKind: "revenue",
        amount: 0.01, competence: "2026-06-15",
      });
      await expect(call(input, { connection, company })).resolves.toMatchObject({ ok: true });
      const { rows: locks } = await connection.query(`select
        (((classid::bigint << 32) | objid::bigint) = hashtextextended($1,0)) as shared,
        (((classid::bigint << 32) | objid::bigint) = hashtextextended($2,0)) as command
        from pg_locks where pid=pg_backend_pid() and granted and locktype='advisory'`,
      [`${company}:financial-shadow-sync`, `${company}:${input.idempotencyKey}`]);
      expect(locks).toEqual(expect.arrayContaining([{ shared: true, command: false }, { shared: false, command: true }]));
    });
  });
});
