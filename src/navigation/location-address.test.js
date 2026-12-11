import { describe, expect, it } from "vitest";
import { formatScreenAddress, parseScreenAddress } from "./location-address.js";

describe("endereço da tela na URL", () => {
  it("vai e volta para tela, obra e pedido", () => {
    for (const address of [
      { tabId: "cmp", obraId: "", record: null },
      { tabId: "obras", obraId: "o 1/á", record: null },
      { tabId: "cmp", obraId: "o1", record: { type: "pedido", id: "p9" } },
    ]) expect(parseScreenAddress(formatScreenAddress(address))).toEqual(address);
    expect(formatScreenAddress({ tabId: "cmp" })).toBe("#/cmp");
    expect(formatScreenAddress({ tabId: "obras", obraId: "o1" })).toBe("#/obras/o1");
  });

  it("recusa endereço que não é de tela", () => {
    for (const hash of ["", "#", "#secao", "#/", "#/<script>", "#/%E0%A4%A"]) expect(parseScreenAddress(hash)).toBeNull();
    expect(parseScreenAddress("#/cmp/o1/outro/x")).toEqual({ tabId: "cmp", obraId: "o1", record: null });
  });
});
