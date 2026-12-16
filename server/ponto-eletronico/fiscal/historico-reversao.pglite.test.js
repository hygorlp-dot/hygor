// @vitest-environment node
//
// Migration 029 sobre Postgres real (PGlite): a reversão (.down) e o caminho de
// salvamento idempotente (024) com o cadastro fiscal na mesma transação.
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { novoPglite, lerMigration } from "../banco-pglite.test-helper.js";
import { EMPRESA as C, ESTAB as E, CPF } from "./fixtures.test-helper.js";
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });

let db;
const ator = { id: "rh", cpf: CPF };
const q = async (sql, p = []) => (await db.query(sql, p)).rows;
const empregado = (extra = {}) => ({ id: "sintetico-1", name: "PESSOA SINTETICA", cpf: CPF, obra: "obra-sintetica", ...extra });
const objetos027 = async () => ({
  tabelas: (await q("select count(*)::int n from pg_class where relnamespace='public'::regnamespace and relkind='r' and (relname like 'ponto_fiscal_%' or relname like 'ponto_operacao_%')"))[0].n,
  funcoes: (await q("select count(distinct proname)::int n from pg_proc where pronamespace='public'::regnamespace and (proname like 'ponto_fiscal_%' or proname like 'ponto_operacao_%' or proname in ('ponto_company_save_with_audit','ponto_save_legacy_operation_with_audit','ponto_arp_registrar_operacional'))"))[0].n,
  gatilhos: (await q("select count(*)::int n from pg_trigger where tgname in ('ponto_fiscal_estabelecimento','ponto_fiscal_inicio_batida','ponto_fiscal_vinculo')"))[0].n,
});

beforeEach(async () => {
  db = await novoPglite();
  await q("insert into ponto_estabelecimentos(company_id,id,nome,tipo_inscricao,numero_inscricao,criado_por) values($1,$2,'EMPRESA SINTETICA','cnpj','11222333000181','rh')", [C, E]);
  await q("insert into ponto_estabelecimento_obras(company_id,obra_id,estabelecimento_id,vinculado_por) values($1,'obra-sintetica',$2,'rh')", [C, E]);
  await db.exec(lerMigration("029_ponto_historico_fiscal.up.sql"));
});
afterEach(async () => { await db?.close(); });

describe("migration 029: reversão", () => {
  it("instalada e nunca ativada: a reversão remove tudo o que a subida criou e a 017 segue funcionando", async () => {
    expect(await objetos027()).toEqual({ tabelas: 9, funcoes: 17, gatilhos: 3 });
    const contadorAntes = await q("select * from ponto_arp_contadores");
    await db.exec(lerMigration("029_ponto_historico_fiscal.down.sql"));
    expect(await objetos027()).toEqual({ tabelas: 0, funcoes: 0, gatilhos: 0 });
    // Nada da ARP foi tocado e o estabelecimento continua editável sem o gatilho.
    expect(await q("select * from ponto_arp_contadores")).toEqual(contadorAntes);
    await q("update ponto_estabelecimentos set nome='EMPRESA SINTETICA 2' where company_id=$1 and id=$2", [C, E]);
    expect((await q("select count(*)::int n from pg_proc where proname='ponto_arp_registrar'"))[0].n).toBe(1);
    // Subir de novo depois de reverter funciona (idempotência nos dois sentidos).
    await db.exec(lerMigration("029_ponto_historico_fiscal.up.sql"));
    expect(await objetos027()).toEqual({ tabelas: 9, funcoes: 17, gatilhos: 3 });
  });

  it("empresa ativada: a reversão é recusada e nada é removido", async () => {
    await q("select ponto_fiscal_ativar($1,$2::jsonb,'[]'::jsonb)", [C, JSON.stringify(ator)]);
    await expect(db.exec(lerMigration("029_ponto_historico_fiscal.down.sql"))).rejects.toThrow(/REVERSAO_RECUSADA/);
    expect(await objetos027()).toEqual({ tabelas: 9, funcoes: 17, gatilhos: 3 });
  });

  it("com registro administrativo gravado (NSR consumido): a reversão é recusada", async () => {
    await q("select ponto_fiscal_ativar($1,$2::jsonb,'[]'::jsonb)", [C, JSON.stringify(ator)]);
    await q("select ponto_fiscal_sincronizar_cadastro($1,$2::jsonb,$3::jsonb)", [C, JSON.stringify(ator), JSON.stringify([empregado()])]);
    expect((await q("select count(*)::int n from ponto_fiscal_administrativos"))[0].n).toBeGreaterThan(0);
    await expect(db.exec(lerMigration("029_ponto_historico_fiscal.down.sql"))).rejects.toThrow(/REVERSAO_RECUSADA/);
    expect((await q("select count(*)::int n from ponto_fiscal_administrativos"))[0].n).toBeGreaterThan(0);
  });
});

describe("migration 029: salvamento idempotente com cadastro fiscal", () => {
  const salvar = (lista, { operacao = "op-1", hash = "h1", esperado = "2026-11-06T00:00:00Z", atorFiscal = ator } = {}) => q(
    `select * from ponto_save_legacy_operation_with_audit($1,'core',$2,'{"employees":[]}','rh','RH',
       '55555555-5555-4555-8555-555555555555','teste','{}','{}','save',$3,$4,$5::jsonb,$6::jsonb)`,
    [C, esperado, operacao, hash, JSON.stringify(atorFiscal), JSON.stringify(lista)]);
  const administrativos = async () => (await q("select count(*)::int n from ponto_fiscal_administrativos"))[0].n;

  beforeEach(async () => {
    await db.exec("create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by uuid,primary key(company_id,key));");
    await db.exec(lerMigration("20260725_append_only_audit.sql"));
    await db.exec(lerMigration("024_legacy_save_receipts.up.sql"));
    await q("insert into company_app_data values($1,'core','{}','2026-11-06T00:00:00Z',null)", [C]);
    await q("select ponto_fiscal_ativar($1,$2::jsonb,'[]'::jsonb)", [C, JSON.stringify(ator)]);
  });

  it("grava o cadastro e o registro fiscal juntos; a repetição da mesma operação não registra de novo", async () => {
    const primeira = (await salvar([empregado()]))[0];
    expect(primeira).toMatchObject({ applied: true, replayed: false });
    const depois = await administrativos();
    expect(depois).toBeGreaterThan(0);
    // Mesma operação e mesmo conteúdo: resposta repetida, sem novo NSR.
    const repetida = (await salvar([empregado()]))[0];
    expect(repetida).toMatchObject({ applied: true, replayed: true });
    expect(await administrativos()).toBe(depois);
    expect((await q("select count(*)::int n from audit_events"))[0].n).toBe(1);
  });

  it("mesma identidade com outro conteúdo é recusada e não gera fato fiscal", async () => {
    await salvar([empregado()]);
    const antes = await administrativos();
    await expect(salvar([empregado({ name: "OUTRO" })], { hash: "h2" })).rejects.toThrow(/outro conte/i);
    expect(await administrativos()).toBe(antes);
  });

  it("ator fiscal diferente do ator do salvamento desfaz tudo: nem cadastro nem registro", async () => {
    await expect(salvar([empregado()], { atorFiscal: { id: "outro", cpf: CPF } })).rejects.toThrow("ATOR_FISCAL_DIVERGENTE");
    expect((await q("select value from company_app_data"))[0].value).toEqual({});
    expect(await administrativos()).toBe(0);
    expect((await q("select count(*)::int n from legacy_save_receipts"))[0].n).toBe(0);
  });

  it("empresa que não ativou o histórico salva normalmente e não gera registro", async () => {
    const outra = "empresa-inativa";
    await q("insert into company_app_data values($1,'core','{}','2026-11-06T00:00:00Z',null)", [outra]);
    const r = (await q(`select * from ponto_save_legacy_operation_with_audit($1,'core','2026-11-06T00:00:00Z','{"employees":[]}','rh','RH',
       '66666666-6666-4666-8666-666666666666','teste','{}','{}','save','op-x','hx',$2::jsonb,$3::jsonb)`, [outra, JSON.stringify(ator), JSON.stringify([empregado()])]))[0];
    expect(r.applied).toBe(true);
    expect((await q("select count(*)::int n from ponto_fiscal_administrativos where company_id=$1", [outra]))[0].n).toBe(0);
  });
});
