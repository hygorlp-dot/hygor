// @vitest-environment node
//
// Carga das tabelas em sombra de caixa (027) e notas (028) pelo botão da
// Central do administrador: SQL real das migrations em PGlite, acessado por um
// adaptador com a mesma forma do cliente Supabase usado pela API.
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { encodeAppData } from "./data-codec.js";
import { handleRelationalShadowLoad, loadRelationalShadow } from "./core-relational-shadow-load.js";

vi.setConfig({ testTimeout: 30000 });
const sqlFile = name => fs.readFileSync(path.resolve(process.cwd(), "migrations", name), "utf8");

let pg;
// Adaptador mínimo: from(...).select(...).eq(...)[.maybeSingle()] e rpc(nome, args).
const adapter = () => ({
  from(table) {
    const filters = [];
    let columns = "*";
    const run = async single => {
      const where = filters.map((_, i) => `${filters[i][0]} = $${i + 1}`).join(" and ");
      const { rows } = await pg.query(`select ${columns} from ${table}${where ? ` where ${where}` : ""}`, filters.map(item => item[1]));
      return { data: single ? rows[0] || null : rows, error: null };
    };
    const query = {
      select(cols) { columns = cols; return query; },
      eq(column, value) { filters.push([column, value]); return query; },
      range(from, to) { return run(false).then(({ data }) => ({ data: data.slice(from, to + 1), error: null })); },
      maybeSingle: () => run(true),
      // Como o Supabase: sem range, no máximo 1000 linhas por consulta.
      then: (resolve, reject) => run(false).then(r => ({ ...r, data: r.data.slice(0, 1000) })).then(resolve, reject),
    };
    return query;
  },
  async rpc(name, args) {
    try {
      const values = Object.values(args).map(value => typeof value === "object" ? JSON.stringify(value) : value);
      const casts = Object.values(args).map((value, i) => typeof value === "object" ? `$${i + 1}::jsonb` : `$${i + 1}`);
      const { rows } = await pg.query(`select public.${name}(${casts.join(",")}) as result`, values);
      return { data: rows[0].result, error: null };
    } catch (error) { return { data: null, error }; }
  },
});

const blob = () => ({
  obras: [{ id: "obra-1" }],
  caixaObra: [
    { id: "cx-aporte", obraId: "obra-1", tipo: "aporte", data: "2026-11-01", valor: 1000, naturezaEntrada: "entrada_caixa_obra" },
    { id: "cx-nf", obraId: "obra-1", tipo: "despesa", data: "2026-11-03", valor: 120, notaFiscalId: "nf-1" },
  ],
  notasFiscais: [
    { id: "nf-1", obraId: "obra-1", numero: "10", status: "aprovada", categoria: "material", emissao: "2026-11-03",
      competencia: "2026-11", valorBruto: 120, rateios: [{ obraId: "obra-1", percentual: 100 }],
      pagamentos: [{ valor: 120, data: "2026-11-03" }] },
  ],
});

beforeEach(async () => {
  pg = new PGlite();
  await pg.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $$;
    create table company_app_data (company_id text, key text, value jsonb);`);
  await pg.exec(sqlFile("027_core_work_cash_entries.up.sql"));
  await pg.exec(sqlFile("028_core_supplier_invoices.up.sql"));
  await pg.query("insert into company_app_data values ('arcd', 'arced_ponto_v1', $1::jsonb)", [JSON.stringify(encodeAppData(blob()))]);
});
afterEach(async () => { await pg.close(); });

it("copia caixa e notas da empresa e confere a cópia com o original", async () => {
  const report = await loadRelationalShadow({ db: adapter(), companyId: "arcd" });
  expect(report.ok).toBe(true);
  expect(report.sections.map(item => [item.section, item.divergences])).toEqual([["caixaObra", 0], ["notasFiscais", 0]]);
  expect(report.sections[0].result).toMatchObject({ workCashEntries: 2, changed: 2 });
  expect(report.sections[1].result).toMatchObject({ supplierInvoices: 1, supplierInvoiceAllocations: 1, supplierInvoicePayments: 1 });
  const { rows } = await pg.query("select count(*)::int as n from core_work_cash_entries where company_id = 'arcd'");
  expect(rows[0].n).toBe(2);
  // Repetir não regrava nada.
  const again = await loadRelationalShadow({ db: adapter(), companyId: "arcd" });
  expect(again.sections.map(item => item.result.changed)).toEqual([0, 0]);
});

it("confere mais de 1000 lançamentos de caixa sem divergência falsa", async () => {
  const data = blob();
  data.caixaObra = Array.from({ length: 1001 }, (_, i) => ({ id: `cx-${i}`, obraId: "obra-1", tipo: "despesa", data: "2026-11-03", valor: 1 }));
  await pg.query("update company_app_data set value = $1::jsonb", [JSON.stringify(encodeAppData(data))]);
  const report = await loadRelationalShadow({ db: adapter(), companyId: "arcd" });
  expect(report.sections[0]).toMatchObject({ section: "caixaObra", divergences: 0 });
});

it("só copia a empresa pedida", async () => {
  const report = await loadRelationalShadow({ db: adapter(), companyId: "mrc" });
  expect(report).toMatchObject({ ok: true, sections: [] });
  const { rows } = await pg.query("select count(*)::int as n from core_work_cash_entries");
  expect(rows[0].n).toBe(0);
});

it("recusa quem não é administrador sem gravar nada", async () => {
  const res = { code: 0, body: null, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  await handleRelationalShadowLoad({ usuario: { role: "engenheiro" }, res, db: adapter(), companyId: "arcd" });
  expect(res.code).toBe(403);
  const { rows } = await pg.query("select count(*)::int as n from core_work_cash_entries");
  expect(rows[0].n).toBe(0);
});

it("recusa administrador preso a uma obra, porque a carga cobre a empresa inteira", async () => {
  const res = { code: 0, body: null, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  await handleRelationalShadowLoad({ usuario: { role: "admin", obraId: "obra-1" }, res, db: adapter(), companyId: "arcd" });
  expect(res.code).toBe(403);
  const { rows } = await pg.query("select count(*)::int as n from core_work_cash_entries");
  expect(rows[0].n).toBe(0);
});

it("erro do banco não chega cru ao navegador", async () => {
  const banco = { ...adapter(), rpc: async () => ({ data: null, error: { code: "23503", message: 'insert or update on table "core_x" violates foreign key constraint "core_x_fkey"' } }) };
  const erros = vi.spyOn(console, "error").mockImplementation(() => {});
  const res = { code: 0, body: null, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  await handleRelationalShadowLoad({ usuario: { role: "admin" }, res, db: banco, companyId: "arcd" });
  expect(res.code).toBe(503);
  expect(res.body.error).toMatch(/Referência: [0-9a-f-]{36}\./);
  expect(JSON.stringify(res.body)).not.toMatch(/core_x|constraint/);
  expect(erros).toHaveBeenCalled();
  erros.mockRestore();
});

it("nota sem id recusa a cópia inteira, sem gravar o caixa", async () => {
  const data = blob(); data.notasFiscais.push({ numero: "sem id" });
  await pg.query("update company_app_data set value = $1::jsonb", [JSON.stringify(encodeAppData(data))]);
  const res = { code: 0, body: null, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  await handleRelationalShadowLoad({ usuario: { role: "admin" }, res, db: adapter(), companyId: "arcd" });
  expect(res.code).toBe(422);
  expect(res.body.ok).toBe(false);
  const { rows } = await pg.query("select count(*)::int as n from core_work_cash_entries");
  expect(rows[0].n).toBe(0);
});
