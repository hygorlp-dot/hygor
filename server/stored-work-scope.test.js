import { describe, expect, it } from "vitest";
import { OPERATIONAL_COMMAND as C, applyOperationalCommand } from "../src/domains/sync/operational-commands.js";
import { validateOperationalCommandScope } from "./operational-command-policy.js";
import { authorizeSectionChanges } from "./section-authorizations.js";

const eng = { id: "eng-a", role: "engenheiro", obraId: "obra-a", active: true };
const rh = { id: "rh-a", role: "rh", obraId: "obra-a", active: true };
const data = {
  usuarios: [eng, rh],
  obras: [{ id: "obra-a" }, { id: "obra-b" }],
  equipamentos: [
    { id: "eq-a", nome: "Betoneira", ativo: true, obraAtualId: "obra-a", quantidadeTotal: 1 },
    { id: "eq-b", nome: "Andaime", ativo: true, obraAtualId: "obra-b", quantidadeTotal: 5 },
    { id: "eq-c", nome: "Serra", ativo: true, obraAtualId: "obra-b", quantidadeTotal: 1 },
    { id: "eq-livre", nome: "Serra", ativo: true, obraAtualId: "", quantidadeTotal: 1 },
  ],
  locacoesEquip: [{ id: "loc-a", equipamentoId: "eq-a", obraId: "obra-a" }, { id: "loc-b", equipamentoId: "eq-b", obraId: "obra-b" }],
  manutencoesEquip: [{ id: "man-a", equipamentoId: "eq-a", obraId: "obra-a" }, { id: "man-b", equipamentoId: "eq-b", obraId: "obra-b" }, { id: "man-mudou", equipamentoId: "eq-b", obraId: "obra-a" }],
  rdos: [{ id: "rdo-b", obraId: "obra-b" }],
  equipmentUnavailability: [{ id: "ind-b", equipmentId: "eq-b", workId: "obra-b" }, { id: "ind-geral", equipmentId: "eq-livre", workId: "" }],
  rentalChargeItems: [{ id: "cob-b", rentalId: "loc-b", workId: "obra-b" }],
  employees: [{ id: "func-a", obra: "obra-a" }, { id: "func-b", obra: "obra-b" }, { id: "func-adm", obra: "" }],
};
const allowed = (user, type, payload, source = data) => validateOperationalCommandScope({ user, data: source, command: { type, payload } }).ok;

describe("obra gravada prevalece sobre a obra enviada", () => {
  it.each([
    ["equipamento de outra obra", C.EQUIPMENT_SAVED, { equipment: { id: "eq-b", obraAtualId: "obra-a" } }, false],
    ["equipamento sem lotação", C.EQUIPMENT_SAVED, { equipment: { id: "eq-livre", obraAtualId: "obra-a" } }, false],
    ["equipamento da própria obra", C.EQUIPMENT_SAVED, { equipment: { id: "eq-a", obraAtualId: "obra-a" } }, true],
    ["manutenção gravada em outra obra", C.EQUIPMENT_MAINTENANCE_SAVED, { maintenance: { id: "man-b", equipamentoId: "eq-a", obraId: "obra-a" } }, false],
    ["manutenção nova de equipamento de outra obra", C.EQUIPMENT_MAINTENANCE_SAVED, { maintenance: { id: "nova", equipamentoId: "eq-b", obraId: "obra-a" } }, false],
    ["manutenção da própria obra", C.EQUIPMENT_MAINTENANCE_SAVED, { maintenance: { id: "man-a", equipamentoId: "eq-a", obraId: "obra-a" } }, true],
    ["reserva gravada em outra obra", C.EQUIPMENT_RESERVATION_SAVED, { unavailability: { id: "ind-b", workId: "obra-a" } }, false],
    ["indisponibilidade corporativa", C.EQUIPMENT_UNAVAILABILITY_SAVED, { unavailability: { id: "ind-geral", workId: "obra-a" } }, false],
    ["reserva nova para a própria obra", C.EQUIPMENT_RESERVATION_SAVED, { unavailability: { id: "nova", equipmentId: "eq-livre", workId: "obra-a" } }, true],
    ["cobrança gravada em outra obra", C.EQUIPMENT_RENTAL_CHARGE_ITEM_SAVED, { chargeItem: { id: "cob-b", rentalId: "loc-a" } }, false],
    ["cobrança nova da própria obra", C.EQUIPMENT_RENTAL_CHARGE_ITEM_SAVED, { chargeItem: { id: "nova", rentalId: "loc-a" } }, true],
    ["manutenção antiga da obra, equipamento já em outra", C.EQUIPMENT_MAINTENANCE_SAVED, { maintenance: { id: "man-mudou", equipamentoId: "eq-b", obraId: "obra-a" } }, true],
    ["locação de equipamento único que está em outra obra", C.EQUIPMENT_RENTAL_SAVED, { rental: { id: "nova", equipamentoId: "eq-c", obraId: "obra-a" } }, false],
    ["locação de equipamento livre", C.EQUIPMENT_RENTAL_SAVED, { rental: { id: "nova", equipamentoId: "eq-livre", obraId: "obra-a" } }, true],
    ["edição da locação da própria obra", C.EQUIPMENT_RENTAL_SAVED, { rental: { id: "loc-a", equipamentoId: "eq-a", obraId: "obra-a" } }, true],
    ["diário de outra obra", C.FIELD_REPORT_CHANGED, { report: { id: "rdo-b", obraId: "obra-a" } }, false],
    ["diário novo da própria obra", C.FIELD_REPORT_CHANGED, { report: { id: "novo", obraId: "obra-a" } }, true],
    ["transferência a partir de outra obra", C.EQUIPMENT_TRANSFERRED, { transfer: { equipamentoId: "eq-b", paraObraId: "obra-a" } }, false],
    ["transferência a partir do depósito", C.EQUIPMENT_TRANSFERRED, { transfer: { equipamentoId: "eq-livre", paraObraId: "obra-a" } }, true],
  ])("%s", (_label, type, payload, expected) => {
    // Rental charge é do financeiro; o papel não interessa aqui, só a obra.
    const roles = [eng, { ...eng, role: "financeiro" }];
    expect(roles.some(user => allowed(user, type, payload))).toBe(expected);
    expect(allowed({ ...eng, id: "adm", role: "admin", obraId: "" }, type, payload)).toBe(true);
  });

  it("identificador numérico não esconde a obra de origem da transferência", () => {
    const source = { ...data, equipamentos: [{ id: 7, ativo: true, obraAtualId: "obra-b" }] };
    expect(allowed(eng, C.EQUIPMENT_TRANSFERRED, { transfer: { equipamentoId: "7", paraObraId: "obra-a" } }, source)).toBe(false);
  });

  it("equipamento com várias unidades aceita manutenção da obra que o tem locado", () => {
    const source = { ...data, locacoesEquip: [...data.locacoesEquip, { id: "loc-a2", equipamentoId: "eq-b", obraId: "obra-a" }] };
    expect(allowed(eng, C.EQUIPMENT_MAINTENANCE_SAVED, { maintenance: { id: "nova", equipamentoId: "eq-b", obraId: "obra-a" } }, source)).toBe(true);
  });

  it("RH de uma obra só lança adiantamento de funcionário dela", () => {
    const run = empId => allowed(rh, C.PAYROLL_ADVANCE_CREATED, { advance: { id: "ad", empId } });
    expect(["func-a", "func-b", "func-adm", " func-b "].map(run)).toEqual([true, false, false, false]);
    expect(allowed({ ...rh, obraId: "" }, C.PAYROLL_ADVANCE_CREATED, { advance: { id: "ad", empId: "func-b" } })).toBe(true);
  });
});

describe("salvamento por seção confere o registro gravado", () => {
  const check = (section, before, after, user = eng) =>
    authorizeSectionChanges(user, { [section]: after }, { before: { [section]: before }, after: { [section]: after } });
  const mine = { id: "1", obraId: "obra-a", valor: 1 }, other = { id: "2", obraId: "obra-b", valor: 1 };

  it.each(["locacoesEquip", "terceirizados", "medicoesTerc", "planos", "rdos"])("%s", section => {
    expect(check(section, [mine, other], [{ ...mine, valor: 2 }, other])).toBe("");
    expect(check(section, [mine, other], [mine, { ...other, obraId: "obra-a" }])).toMatch(/outra obra/);
    expect(check(section, [mine, other], [mine])).toMatch(/outra obra/);
    expect(check(section, [mine, { id: "3" }], [mine, { id: "3", obraId: "obra-a" }])).toMatch(/vinculados/);
    expect(check(section, [mine, other], [{ ...other, obraId: "obra-a" }, mine])).toMatch(/outra obra/);
    expect(check(section, [mine, other], [mine, { ...other, obraId: "obra-a" }], { ...eng, obraId: "" })).toBe("");
  });

  it.each([
    ["employees", rh, { id: "n", obraId: "obra-a", obra: "obra-b" }],
    ["titulosFolha", { ...eng, role: "financeiro" }, { id: "n", obraId: "obra-a", rateiosPorObra: [{ obraId: "obra-b", valor: 1 }] }],
    ["transacoes", { ...eng, role: "financeiro" }, { id: "n", obraId: "obra-a", rateios: [{ obraId: "obra-b" }] }],
    ["equipamentos", eng, { id: "n", obraId: "obra-a", obraAtualId: "obra-b" }],
  ])("%s não aceita registro que aponta para outra obra", (section, user, record) => {
    expect(check(section, [], [record], user)).toMatch(/outra obra/);
  });

  it("lista de membros: recusa id repetido e troca do vínculo de acesso", () => {
    const chief = { id: "chefe", role: "admin", obraId: "", active: true, authUserId: "auth-chefe" };
    const scoped = { id: "adm-a", role: "admin", obraId: "obra-a", active: true, authUserId: "auth-a" };
    const own = { id: "eng-a", role: "engenheiro", obraId: "obra-a", active: true };
    const users = [chief, scoped, own];
    for (const user of [scoped, chief]) {
      expect(check("usuarios", users, [chief, { ...scoped, obraId: "" }, scoped, own], user)).toMatch(/repetida/);
      expect(check("usuarios", users, [{ ...chief, pin: "x" }, chief, scoped, own], user)).toMatch(/repetida/);
      expect(check("usuarios", users, [chief, scoped, { ...own, authUserId: "auth-chefe" }], user)).toMatch(/conta de acesso/);
      expect(check("usuarios", users, [chief, scoped, own, { ...own, id: "novo", authUserId: "auth-chefe" }], user)).toMatch(/conta de acesso/);
      expect(check("usuarios", users, [chief, scoped, { ...own, nome: "Outro" }], user)).toBe("");
    }
  });

  it("funcionário de outra obra não muda de lotação pelo salvamento geral", () => {
    const a = { id: "a", obra: "obra-a" }, b = { id: "b", obra: "obra-b" };
    expect(check("employees", [a, b], [{ ...a, name: "X" }, b], rh)).toBe("");
    expect(check("employees", [a, b], [a, { ...b, obra: "obra-a" }], rh)).toMatch(/outra obra/);
  });
});

describe("registro excluído não volta a valer", () => {
  const now = "2026-12-23T12:00:00Z";
  const run = (source, type, payload, expectedVersion) => applyOperationalCommand(source, {
    type, payload, expectedVersion, idempotencyKey: `excluido-${type}`, actorId: "u", actorRole: "admin" }, now);
  it("locação reativada no passado ainda pode receber o término", () => {
    const rental = { id: "loc-x", equipamentoId: "eq-a", obraId: "obra-a", inicio: "2026-12-01", quantidade: 1, version: 2, status: "ativa", lifecycleState: "cancelled" };
    expect(run({ ...data, locacoesEquip: [rental] }, C.EQUIPMENT_RENTAL_SAVED, { rental: { ...rental, fim: "2026-12-10" } }, 2)).toMatchObject({ ok: true });
  });
  it.each([{ status: "cancelada" }])("locação %o", state => {
    const rental = { id: "loc-x", equipamentoId: "eq-a", obraId: "obra-a", inicio: "2026-12-01", quantidade: 1, version: 2, ...state };
    const source = { ...data, locacoesEquip: [rental] };
    expect(run(source, C.EQUIPMENT_RENTAL_SAVED, { rental }, 2)).toMatchObject({ ok: false, reason: expect.stringContaining("excluída") });
    expect(run(source, C.EQUIPMENT_RENTAL_CLOSED, { rentalId: "loc-x", endDate: "2026-12-20" }, 2)).toMatchObject({ ok: false, reason: expect.stringContaining("excluída") });
  });
  it("manutenção", () => {
    const maintenance = { id: "man-x", equipamentoId: "eq-a", obraId: "obra-a", inicio: "2026-12-01", custo: 100, status: "cancelada", version: 2 };
    expect(run({ ...data, manutencoesEquip: [maintenance] }, C.EQUIPMENT_MAINTENANCE_SAVED, { maintenance: { ...maintenance, status: "programada" } }, 2))
      .toMatchObject({ ok: false, reason: expect.stringContaining("excluída") });
  });
});
