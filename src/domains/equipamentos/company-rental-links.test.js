import { describe, expect, it } from "vitest";
import { clientWorksFrom, counterpartCostRecords, parseRentalSiteId, rentalProjectOptions } from "./company-rental-links.js";

describe("obras da ARCD como clientes da locadora", () => {
  it("lista só obras ativas, com ID que não colide com a obra da ARCD", () => {
    const works = clientWorksFrom("arcd", [
      { id: "a", name: "K1-04", status: "active" }, { id: "b", name: "Concluída", status: "done" },
      { id: "c", name: "Pausada", status: "paused" }, { id: "d", name: "Excluída", deletedAt: "2026-12-01" }, { id: "e", name: "Sem status" },
    ]);
    expect(works.map(work => work.id)).toEqual(["rental-site:arcd:a", "rental-site:arcd:e"]);
    expect(parseRentalSiteId(works[0].id)).toEqual({ sourceCompanyId: "arcd", sourceProjectId: "a" });
    expect(parseRentalSiteId("a")).toBeNull();
  });

  it("une obras próprias, locais já usados e obras ativas sem repetir", () => {
    const options = rentalProjectOptions({
      obras: [{ id: "own", name: "K1-10" }],
      rentalClientSites: [{ id: "rental-site:arcd:a", label: "P1-08", sourceCompanyId: "arcd", sourceProjectId: "a" }],
      rentalClientWorks: clientWorksFrom("arcd", [{ id: "a", name: "P1-08 renomeada" }, { id: "b", name: "Nova" }]),
      rentalExternalClients: [{ id: "rental-client:c1", label: "Construtora Alfa" }, { id: "rental-client:c2", label: "Inativo", active: false }],
    });
    expect(options.map(option => [option.id, option.name])).toEqual([
      ["own", "K1-10"], ["rental-site:arcd:a", "ARCD · P1-08"], ["rental-site:arcd:b", "ARCD · Nova"],
      ["rental-client:c1", "Cliente · Construtora Alfa"],
    ]);
    expect(parseRentalSiteId("rental-client:c1")).toBeNull();
  });

  it("conta cada projeção de custo uma única vez", () => {
    const fact = { sourceCompanyId: "mrc", sourceRentalId: "r", obraId: "a" };
    expect(counterpartCostRecords({ equipmentRentalCostFacts: [fact, { ...fact }, { sourceCompanyId: "mrc", obraId: "a" }] })).toHaveLength(1);
  });
});
