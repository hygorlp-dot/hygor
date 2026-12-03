import { expect, it } from "vitest";
import { runWithCompany } from "./company-context.js";
import { createCompanyDataReader } from "./company-data-reader.js";
import { decodeAppData, isEncodedAppData } from "./data-codec.js";

it("compacta o núcleo legado na empresa e versão lidas, mantendo o conteúdo e o carimbo", async () => {
  const updatedAt = "2026-11-24T12:00:00.123456Z";
  const value = {notes: "dados fictícios ".repeat(5000)};
  const operations = [];
  const db = {
    from(table) {
      const operation = {table, filters: []};
      operations.push(operation);
      const query = {
        select(columns) { operation.columns = columns; return query; },
        update(patch) { operation.patch = patch; return query; },
        eq(field, match) { operation.filters.push([field, match]); return query; },
        maybeSingle: async () => ({data: {value, updated_at: updatedAt}, error: null}),
        then(resolve) { resolve({error: null}); },
      };
      return query;
    },
  };
  const reader = createCompanyDataReader({
    db, coreKey: "core-test", attendanceKey: "ponto-test", splitRowKeys: {},
  });
  const core = await runWithCompany("mrc", () => reader.lerNucleo());
  expect(core).toEqual({data: {value, updated_at: updatedAt}, payload: value, updatedAt});
  expect(operations).toHaveLength(2);
  expect(operations[0]).toEqual({
    table: "company_app_data", columns: "value, updated_at",
    filters: [["company_id", "mrc"], ["key", "core-test"]],
  });
  expect(operations[1]).toEqual({
    table: "company_app_data", patch: {value: expect.any(Object)},
    filters: [["company_id", "mrc"], ["key", "core-test"], ["updated_at", updatedAt]],
  });
  expect(isEncodedAppData(operations[1].patch.value)).toBe(true);
  expect(decodeAppData(operations[1].patch.value)).toEqual(value);
});

it("só reaproveita os blocos auxiliares na leitura explícita; gravações continuam lendo o banco", async () => {
  const rows = [
    {key: "core-test__orcamentos", updated_at: "v1", value: {orcamentos: [{id: "novo"}]}},
    {key: "ponto-test__obra__alpha", updated_at: "v1", value: {attendance: {}}},
  ];
  const calls = [];
  const db = {
    from() {
      const op = {filters: []};
      calls.push(op);
      const q = {
        select(columns) { op.columns = columns; return q; },
        eq(field, x) { op.filters.push(["eq", field, x]); return q; },
        in(field, x) { op.filters.push(["in", field, x]); return q; },
        like(field, x) { op.filters.push(["like", field, x]); return q; },
        order() { return q; },
        then(resolve) {
          const list = rows.filter(row => op.filters.every(([kind, field, x]) => field !== "key" || (kind === "in" ? x.includes(row.key) : row.key.startsWith(x.slice(0,-1)))));
          resolve({data: list.map(row => op.columns.includes("value") ? row : {key: row.key, updated_at: row.updated_at}), error: null});
        },
      };
      return q;
    },
  };
  const reader = createCompanyDataReader({ db, coreKey: "core-test", attendanceKey: "ponto-test", splitRowKeys: {orcamentos: "core-test__orcamentos"} });
  const nucleo = {data: {updated_at: "v1"}, payload: {attendance: {}}};
  await runWithCompany("mrc", async () => {
    const inicial = await reader.completarLinha(nucleo, {readOnly: true});
    expect(inicial.payload.orcamentos).toEqual([{id: "novo"}]);
    expect(await reader.completarLinha(nucleo, {readOnly: true})).toEqual(inicial);
    expect(calls.map(call => call.columns)).toEqual(["key, value, updated_at", "key, value, updated_at", "key, updated_at", "key, updated_at"]);
    rows[0] = {...rows[0], updated_at: "v2", value: {orcamentos: [{id: "editado"}]}};
    expect((await reader.completarLinha(nucleo, {readOnly: true})).payload.orcamentos).toEqual([{id: "editado"}]);
    expect(calls.slice(4).map(call => call.columns)).toEqual(["key, updated_at", "key, updated_at", "key, value, updated_at"]);
    await reader.completarLinha(nucleo);
    expect(calls.slice(-2).map(call => call.columns)).toEqual(["key, value, updated_at", "key, value, updated_at"]);
    expect(calls.every(call => call.filters.some(([kind, field, x]) => kind === "eq" && field === "company_id" && x === "mrc"))).toBe(true);
  });
});
