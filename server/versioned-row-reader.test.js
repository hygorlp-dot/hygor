import { expect, it, vi } from "vitest";
import { createVersionedRowReader } from "./versioned-row-reader.js";

const row = (key, value, updated_at = "v1") => ({ key, value, updated_at });

function fixture() {
  let clock = 1_000;
  const records = new Map([["mrc", [row("budget", "a"), row("attendance", "b")]], ["arcd", [row("budget", "historic")]]]);
  const full = vi.fn(async company => ({ data: records.get(company), error: null }));
  const versions = vi.fn(async company => ({ data: records.get(company).map(({ key, updated_at }) => ({ key, updated_at })), error: null }));
  const changed = vi.fn(async (company, keys) => ({ data: records.get(company).filter(r => keys.includes(r.key)), error: null }));
  const read = createVersionedRowReader({ full, versions, changed, maxAgeMs: 100, now: () => clock });
  return { records, full, versions, changed, read, advance: n => { clock += n; } };
}

it("transfere apenas metadados em leitura sem alterações; busca somente o conteúdo alterado", async () => {
  const { records, full, versions, changed, read } = fixture();
  await read("mrc");
  expect(await read("mrc")).toEqual({ data: records.get("mrc"), error: null });
  expect(full).toHaveBeenCalledTimes(1);
  expect(versions).toHaveBeenCalledTimes(1);
  expect(changed).not.toHaveBeenCalled();
  records.set("mrc", [row("attendance", "b"), row("budget", "novo", "v2")]);
  expect((await read("mrc")).data).toEqual(records.get("mrc"));
  expect(changed).toHaveBeenCalledExactlyOnceWith("mrc", ["budget"]);
  expect(full).toHaveBeenCalledTimes(1);
});

it("separa empresas, respeita a ordem atual e não reutiliza linhas removidas", async () => {
  const { records, full, changed, read } = fixture();
  await read("mrc");
  expect((await read("arcd")).data).toEqual([row("budget", "historic")]);
  records.set("mrc", [row("attendance", "b")]);
  expect((await read("mrc")).data).toEqual(records.get("mrc"));
  expect(full).toHaveBeenCalledTimes(2);
  expect(changed).not.toHaveBeenCalled();
});

it("usa a leitura normal se uma linha muda ou some enquanto os conteúdos são consultados", async () => {
  const { records, full, changed, read } = fixture();
  await read("mrc");
  records.set("mrc", [row("budget", "a2", "v2")]);
  changed.mockImplementationOnce(async () => {
    records.set("mrc", [row("budget", "a3", "v3")]);
    return { data: records.get("mrc"), error: null };
  });
  expect((await read("mrc")).data).toEqual([row("budget", "a3", "v3")]);
  expect(full).toHaveBeenCalledTimes(2);
});

it("não responde com dados em cache se a API restringe o acesso; renovação por idade é independente das consultas", async () => {
  const { records, full, versions, read, advance } = fixture();
  await read("mrc");
  advance(50);
  await read("mrc");
  versions.mockResolvedValueOnce({ data: null, error: { status: 402 } });
  expect(await read("mrc")).toEqual({ data: null, error: { status: 402 } });
  advance(51);
  records.set("mrc", [row("budget", "fresh")]);
  expect((await read("mrc")).data).toEqual([row("budget", "fresh")]);
  expect(full).toHaveBeenCalledTimes(2);
});

it("divide uma atualização grande em consultas de até 50 chaves", async () => {
  const { records, changed, read } = fixture();
  records.set("mrc", []);
  await read("mrc");
  records.set("mrc", Array.from({length: 123}, (_, i) => row("item_" + i, i)));
  expect((await read("mrc")).data).toEqual(records.get("mrc"));
  expect(changed.mock.calls.map(([, keys]) => keys.length)).toEqual([50, 50, 23]);
});
