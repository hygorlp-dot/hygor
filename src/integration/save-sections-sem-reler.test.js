import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// save-sections trava a core e a linha de orçamentos (FOR UPDATE). A leitura
// sem lock do topo do handler já decodificou essas linhas, então o lock pede
// só o carimbo e reaproveita a fatia quando ele é EXATAMENTE o lido. Se outra
// gravação passou entre a leitura e o lock, o valor novo é baixado na mesma
// transação e a mesclagem de três vias o preserva.
const CORE = "arced_ponto_v1";
const ORC = `${CORE}__orcamentos`;
const T0 = "2026-10-26T12:00:00.123456+00:00";
const T_CONCORRENTE = "2026-10-26T12:00:05.654321+00:00";

const estado = vi.hoisted(() => ({ rows: {}, sql: [], aoLerSemLock: null, seq: 0 }));

const pgTexto = iso => iso.replace("T", " ").replace("+00:00", "+00");
const proximoCarimbo = () => `2026-10-26T12:01:${String(10 + (++estado.seq)).padStart(2, "0")}.000001+00:00`;

const queryFor = () => {
  let modo = "";
  let chave = "";
  const query = {
    select() { return query; },
    eq(campo, valor) { if (campo === "key") chave = valor; return query; },
    in() { modo = "separadas"; return query; },
    like() { modo = "pontoObra"; return query; },
    order() { return query; },
    update() { return query; },
    upsert: async () => ({ error: null }),
    maybeSingle: async () => {
      const linha = estado.rows[chave];
      return { data: linha ? { value: linha.value, updated_at: linha.updated_at } : null, error: null };
    },
    then(resolve, reject) {
      const dados = modo === "separadas"
        ? Object.values(estado.rows).filter(l => l.key !== CORE && !l.key.includes("__ponto__obra__"))
          .map(l => ({ key: l.key, value: l.value, updated_at: l.updated_at }))
        : [];
      const resposta = { data: JSON.parse(JSON.stringify(dados)), error: null };
      if (modo === "separadas" && estado.aoLerSemLock) { const gancho = estado.aoLerSemLock; estado.aoLerSemLock = null; gancho(); }
      return Promise.resolve(resposta).then(resolve, reject);
    },
  };
  return query;
};

const bancoFalso = vi.hoisted(() => ({
  auth: { getUser: vi.fn(async () => ({ data: { user: { id: "auth-admin", email: "admin@arcd.test" } }, error: null })) },
  from: vi.fn(() => queryFor()),
  rpc: vi.fn(async () => ({ data: null, error: null })),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => bancoFalso }));

// Fiel ao driver: FOR UPDATE devolve updated_at como Date (só milissegundos) e
// o carimbo exato em texto; o valor só vem num SELECT à parte.
const PG_JSON = Symbol("pg-json");
const jsonb = v => (v && typeof v === "object" && PG_JSON in v ? v[PG_JSON] : v);
const transacao = () => Object.assign(async (strings, ...valores) => {
  const sql = strings.join("?").replace(/\s+/g, " ").trim();
  estado.sql.push(sql);
  if (sql.includes("for update")) {
    const linha = estado.rows[valores[1]];
    return linha ? [{ updated_at: new Date(linha.updated_at), carimbo_exato: pgTexto(linha.updated_at) }] : [];
  }
  if (sql.startsWith("select value from company_app_data")) return [{ value: estado.rows[valores[1]].value }];
  if (sql.startsWith("insert into company_app_data")) {
    const [, key, valor] = valores;
    estado.rows[key] = { ...(estado.rows[key] || {}), key, company_id: "arcd", value: jsonb(valor), updated_at: proximoCarimbo() };
    return [];
  }
  if (sql.startsWith("update company_app_data set updated_at=clock_timestamp()")) {
    const linha = estado.rows[valores[1]];
    linha.updated_at = proximoCarimbo();
    return [{ updated_at: new Date(linha.updated_at) }];
  }
  if (sql.startsWith("insert into audit_events")) return [];
  throw new Error(`Query inesperada: ${sql.slice(0, 90)}`);
}, { json: valor => ({ [PG_JSON]: valor }) });

vi.mock("postgres", () => ({
  default: vi.fn(() => ({ begin: async trabalho => trabalho(transacao()), end: async () => {} })),
}));

let handler;
const chamar = async body => {
  let status = 200, json;
  const cabecalhos = {};
  const res = { headersSent: false, setHeader(k, v) { cabecalhos[k] = v; }, status(c) { status = c; return res; }, json(v) { json = v; return v; } };
  await handler({ body: { accessToken: "token", ...body }, query: {}, headers: { "x-forwarded-for": "127.0.0.1" } }, res);
  return { status, body: json, cabecalhos };
};

const orc = (id, nome = id) => ({ id, obraId: "obra-a", nome, versionStatus: "rascunho", itens: [] });
const idsDeOrcamentos = () => estado.rows[ORC].value.orcamentos.map(o => o.id);
const buscasDeValor = () => estado.sql.filter(s => s.startsWith("select value from company_app_data"));

describe("/api/data save-sections · reaproveita as linhas já lidas dentro da transação", () => {
  beforeAll(async () => {
    process.env.SUPABASE_URL = "https://sem-reler.test";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
    process.env.POSTGRES_URL_NON_POOLING = "postgres://user:pass@localhost:5432/app";
    vi.resetModules();
    ({ default: handler } = await import("../../api/data.js"));
  }, 30000);
  afterAll(() => { delete process.env.POSTGRES_URL_NON_POOLING; vi.resetModules(); });

  beforeEach(() => {
    estado.sql.length = 0; estado.aoLerSemLock = null; estado.seq = 0;
    estado.rows = {
      [CORE]: { key: CORE, company_id: "arcd", updated_at: T0, value: {
        usuarios: [{ id: "admin", nome: "Admin", role: "admin", email: "admin@arcd.test", authUserId: "auth-admin", active: true }],
        obras: [{ id: "obra-a", name: "Obra A" }],
      } },
      [ORC]: { key: ORC, company_id: "arcd", updated_at: T0, value: { orcamentos: [orc("orc-a")] } },
    };
  });

  const salvar = novo => chamar({
    action: "save-sections", sections: {}, baseSections: {},
    sectionDeltas: { orcamentos: { changed: [novo], original: [], removed: [] } },
    expectedUpdatedAt: T0,
  });

  it.each([
    [{ action: "save" }, "Nada para salvar."],
    [{ action: "save-sections", sections: [] }, "Nenhuma seção para salvar."],
    [{ action: "save-sections", sectionDeltas: { orcamentos: { changed: false } } },
      "Alteração da seção orcamentos em formato inválido."],
  ])("recusa a entrada inválida antes de escrever (%j)", async (request, error) => {
    const r = await chamar(request);
    expect(r).toMatchObject({ status: 400, body: { error } });
    expect(estado.sql).toEqual([]);
    expect(idsDeOrcamentos()).toEqual(["orc-a"]);
  });

  it("preserva o contrato do save completo com versão equivalente e correlação gerada no servidor", async () => {
    const payload = { ...estado.rows[CORE].value, ...estado.rows[ORC].value };
    const savedAt = new Date().toISOString();
    bancoFalso.rpc.mockResolvedValueOnce({ data: [{ applied: true, updated_at: savedAt }], error: null });
    const r = await chamar({
      action: "save", payload, expectedUpdatedAt: new Date(T0).toISOString(),
      correlationId: "valor-do-cliente",
    });
    expect(r.status, r.body?.error).toBe(200);
    expect(r.body).toMatchObject({ ok: true, updatedAt: savedAt });
    expect(bancoFalso.rpc).toHaveBeenLastCalledWith("company_save_with_audit", expect.objectContaining({
      p_expected_updated_at: T0,
      p_action: "save_blob",
      p_correlation_id: expect.stringMatching(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i),
    }));
  });

  // Histórico fiscal do ponto (migration 029): só com a chave ligada o cadastro
  // de trabalhadores entra pela função que registra o fato fiscal na mesma
  // transação. Desligada (padrão), o salvamento é o de sempre (teste acima).
  describe("histórico fiscal do ponto", () => {
    const funcionario = { id: "e1", name: "Pessoa Sintética", cpf: "529.982.247-25", obra: "obra-1", active: true };
    const salvarCadastro = async extra => {
      const payload = { ...estado.rows[CORE].value, ...estado.rows[ORC].value, employees: [funcionario] };
      bancoFalso.rpc.mockResolvedValueOnce({ data: [{ applied: true, updated_at: new Date().toISOString() }], error: null });
      return chamar({ action: "save", payload, expectedUpdatedAt: new Date(T0).toISOString(), ...extra });
    };
    const ultimaRpc = () => bancoFalso.rpc.mock.calls.at(-1);
    afterEach(() => { vi.unstubAllEnvs(); });

    it("chave desligada: mesmo com funcionários, usa a função original e não manda dados fiscais", async () => {
      vi.stubEnv("PONTO_HISTORICO_FISCAL", "");
      expect((await salvarCadastro()).status).toBe(200);
      expect(ultimaRpc()[0]).toBe("company_save_with_audit");
      expect(ultimaRpc()[1]).not.toHaveProperty("p_fiscal_empregados");
    });

    it("chave ligada: usa a função do histórico fiscal, com o ator do salvamento e só os campos fiscais", async () => {
      vi.stubEnv("PONTO_HISTORICO_FISCAL", "1");
      expect((await salvarCadastro()).status).toBe(200);
      const [nome, args] = ultimaRpc();
      expect(nome).toBe("ponto_company_save_with_audit");
      expect(args.p_fiscal_ator.id).toBe(args.p_actor_id);
      expect(args.p_fiscal_empregados).toEqual([{ id: "e1", name: "Pessoa Sintética", cpf: "529.982.247-25", obra: "obra-1", active: true }]);
    });

    it("chave ligada com operação idempotente: preserva a identidade do salvamento e acrescenta o cadastro fiscal", async () => {
      vi.stubEnv("PONTO_HISTORICO_FISCAL", "1");
      expect((await salvarCadastro({ operationId: "op-fiscal-1" })).status).toBe(200);
      const [nome, args] = ultimaRpc();
      expect(nome).toBe("ponto_save_legacy_operation_with_audit");
      expect(args).toMatchObject({ p_operation: "save", p_operation_id: "op-fiscal-1", p_request_hash: expect.stringMatching(/^[a-f0-9]{64}$/) });
      expect(args.p_fiscal_empregados).toHaveLength(1);
    });
  });

  it("com as linhas inalteradas, trava só pelo carimbo e não baixa o valor de novo", async () => {
    const r = await salvar(orc("orc-c"));
    expect(r.status).toBe(200);
    expect(buscasDeValor()).toEqual([]);
    expect(estado.sql.filter(s => s.includes("for update"))).toHaveLength(2); // core + orçamentos
    expect(idsDeOrcamentos()).toEqual(["orc-a", "orc-c"]);
  });

  it("devolve o tempo de cada fase do salvamento em Server-Timing", async () => {
    const r = await salvar(orc("orc-c"));
    const fases = r.cabecalhos["Server-Timing"].split(", ").map(p => p.split(";")[0]);
    expect(fases).toEqual(["auth", "leitura", "conexao", "locks", "validacao", "gravacao", "commit", "acao", "total"]);
    r.cabecalhos["Server-Timing"].split(", ").forEach(p => expect(p).toMatch(/^[a-z]+;dur=\d+\.\d$/));
  });

  it("trava a core antes da linha de orçamentos e seleciona só o carimbo", async () => {
    await salvar(orc("orc-c"));
    const locks = estado.sql.filter(s => s.includes("for update"));
    locks.forEach(s => expect(s.startsWith("select updated_at,updated_at::text as carimbo_exato")).toBe(true));
  });

  it("se outra gravação alterou os orçamentos entre a leitura e o lock, baixa o valor novo e preserva ambas as mudanças", async () => {
    estado.aoLerSemLock = () => {
      estado.rows[ORC] = { ...estado.rows[ORC], updated_at: T_CONCORRENTE, value: { orcamentos: [orc("orc-a"), orc("orc-b")] } };
    };
    const r = await salvar(orc("orc-c"));
    expect(r.status).toBe(200);
    expect(buscasDeValor()).toHaveLength(1); // só a linha que mudou
    expect(idsDeOrcamentos().sort()).toEqual(["orc-a", "orc-b", "orc-c"]);
  });

  it("diferença só de microssegundos também força a releitura", async () => {
    estado.aoLerSemLock = () => {
      estado.rows[ORC] = { ...estado.rows[ORC], updated_at: "2026-10-26T12:00:00.123457+00:00", value: { orcamentos: [orc("orc-a"), orc("orc-b")] } };
    };
    const r = await salvar(orc("orc-c"));
    expect(r.status).toBe(200);
    expect(buscasDeValor()).toHaveLength(1);
    expect(idsDeOrcamentos().sort()).toEqual(["orc-a", "orc-b", "orc-c"]);
  });

  it('salva orçamento da própria obra por engenharia restrita em empresa com mais de uma obra',async()=>{
    Object.assign(estado.rows[CORE].value.usuarios[0],{role:'engenheiro',obraId:'obra-a'});
    estado.rows[ORC].value.orcamentos.push({...orc('orc-b'),obraId:'obra-b'});
    const result=await salvar(orc('orc-c'));
    expect(result.status,result.body?.error).toBe(200);
    expect(idsDeOrcamentos()).toEqual(['orc-a','orc-b','orc-c']);
  });

  it.each(['alterar','mover','remover'])('recusa %s orçamento de outra obra pela rota de salvamento',async(action)=>{
    Object.assign(estado.rows[CORE].value.usuarios[0],{role:'engenheiro',obraId:'obra-a'});
    const other={...orc('orc-b'),obraId:'obra-b'};
    estado.rows[ORC].value.orcamentos.push(other);
    const changed=action==='remover'?[]:[{...other,nome:'Revisão externa',obraId:action==='mover'?'obra-a':'obra-b'}];
    const r=await chamar({action:'save-sections',sections:{},baseSections:{},expectedUpdatedAt:T0,
      sectionDeltas:{orcamentos:{changed,original:[other],removed:action==='remover'?[other.id]:[]}}});
    expect(r.status,r.body?.error).toBe(403);
    expect(estado.rows[ORC].value.orcamentos[1]).toEqual(other);
  });

  it.each([{role:'financeiro'},{role:'engenheiro',accessTabs:['home']}])('recusa salvar orçamento sem permissão de edição (%j)',async profile=>{
    Object.assign(estado.rows[CORE].value.usuarios[0],profile);
    const r=await salvar(orc('orc-c'));
    expect(r.status,r.body?.error).toBe(403);
    expect(idsDeOrcamentos()).toEqual(['orc-a']);
  });
});
