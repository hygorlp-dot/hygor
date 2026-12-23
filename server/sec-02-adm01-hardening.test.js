// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  applyEmployeeCommand,
  EMPLOYEE_COMMAND,
  employeeCommandObraId,
} from "../src/domains/rh/employee-commands.js";
import { OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { projectDataForUser } from "./data-projection.js";
import { retryLegacySave } from "./legacy-save-retry.js";
import { isGrantableCommand } from "./command-role-policy.js";
import { validateOperationalCommandScope } from "./operational-command-policy.js";
import { authorizeSectionChanges } from "./section-authorizations.js";

const empA = {
  id: "emp-a",
  name: "Operário A",
  role: "Pedreiro",
  workArea: "campo",
  obra: "obra-a",
  startDate: "2026-01-10",
  active: true,
  cpf: "529.982.247-25",
  rg: "1234567",
  phone: "71999990000",
  email: "a@empresa.invalid",
  banco: "077",
  agencia: "0001",
  conta: "123456-7",
  pixTipo: "CPF",
  pixKey: "52998224725",
  pixHolder: "Operário A",
  dailyRate: 150,
  vtDaily: 12,
  vrDaily: 25,
  overtimeAdditionalPercent: 50,
  remunerationMode: "daily",
  remunerationEffectiveFrom: "2026-01-10",
  workdayHours: 8,
  workStart: "07:00",
  version: 1,
};

const empB = {
  ...empA,
  id: "emp-b",
  name: "Operário B",
  obra: "obra-b",
  pixKey: "99988877766",
};

const empAdmin = {
  ...empA,
  id: "emp-adm",
  name: "Analista ADM",
  workArea: "administrativo",
  obra: "",
};

const baseData = () => ({
  obras: [
    { id: "obra-a", name: "Obra A", status: "ativa" },
    { id: "obra-b", name: "Obra B", status: "ativa" },
  ],
  employees: [empA, empB, empAdmin],
  usuarios: [
    { id: "u-eng-a", role: "engenheiro", obraId: "obra-a", active: true, accessTabs: ["obras", "equipe"], grantedCommands: [EMPLOYEE_COMMAND.EMPLOYEE_SAVED] },
    { id: "u-rh-a", role: "rh", obraId: "obra-a", active: true, accessTabs: ["equipe"] },
    { id: "u-admin-a", role: "admin", obraId: "obra-a", active: true },
    { id: "u-admin", role: "admin", active: true },
  ],
});

describe("SEC-02 A1 — escopo de obra em comandos de funcionário", () => {
  it("prioriza a obra gravada sobre raw.obra e bloqueia edição de outra obra, transferência e ADM sem obra", () => {
    const data = baseData();
    const spoofedEdit = {
      type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED,
      payload: { employee: { ...empB, obra: "obra-a", pixKey: "atacante" } },
    };
    expect(employeeCommandObraId(data, spoofedEdit)).toBe("obra-b");

    const spoofedTrimmedEdit = {
      type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED,
      payload: { employee: { ...empB, id: " emp-b ", obra: "obra-a", pixKey: "atacante" } },
    };
    expect(employeeCommandObraId(data, spoofedTrimmedEdit)).toBe("obra-b");

    for (const user of [data.usuarios[0], data.usuarios[1]]) {
      // Bypass por espaço em id (" emp-b ") forjando obra: "obra-a".
      expect(validateOperationalCommandScope({ user, data, command: spoofedTrimmedEdit }).ok).toBe(false);
      // Editar funcionário da obra-b forjando obra: "obra-a".
      expect(validateOperationalCommandScope({ user, data, command: spoofedEdit }).ok).toBe(false);
      // Editar funcionário da obra-b informando obra: "obra-b".
      expect(validateOperationalCommandScope({
        user,
        data,
        command: { type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED, payload: { employee: empB } },
      }).ok).toBe(false);
      // Editar funcionário administrativo sem obra forjando obra: "obra-a".
      expect(validateOperationalCommandScope({
        user,
        data,
        command: { type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED, payload: { employee: { ...empAdmin, obra: "obra-a" } } },
      }).ok).toBe(false);
      // Transferir funcionário da obra-a para obra-b ou desvincular.
      expect(validateOperationalCommandScope({
        user,
        data,
        command: { type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED, payload: { employee: { ...empA, obra: "obra-b" } } },
      }).ok).toBe(false);
      expect(validateOperationalCommandScope({
        user,
        data,
        command: { type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED, payload: { employee: { ...empA, obra: "" } } },
      }).ok).toBe(false);
      // Omitir obra em FUNCIONARIO_SALVO na própria obra também não pode desvincular.
      const { obra: _omitted, ...empANoObra } = empA;
      expect(validateOperationalCommandScope({
        user,
        data,
        command: { type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED, payload: { employee: empANoObra } },
      }).ok).toBe(false);
      // Criar funcionário direto em obra-b.
      expect(validateOperationalCommandScope({
        user,
        data,
        command: { type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED, payload: { employee: { id: "emp-new-b", obra: "obra-b" } } },
      }).ok).toBe(false);
      // Operação legítima na própria obra-a continua permitida.
      expect(validateOperationalCommandScope({
        user,
        data,
        command: { type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED, payload: { employee: { ...empA, role: "Mestre" } } },
      }).ok).toBe(true);
    }

    // Pay mode sem campo obra mantém obra gravada e respeita escopo.
    expect(validateOperationalCommandScope({
      user: data.usuarios[1],
      data,
      command: { type: EMPLOYEE_COMMAND.EMPLOYEE_PAY_MODE_SET, payload: { employeeId: " emp-b ", mode: "clt" } },
    }).ok).toBe(false);
    expect(validateOperationalCommandScope({
      user: data.usuarios[1],
      data,
      command: { type: EMPLOYEE_COMMAND.EMPLOYEE_PAY_MODE_SET, payload: { employeeId: empB.id, mode: "clt" } },
    }).ok).toBe(false);
    expect(validateOperationalCommandScope({
      user: data.usuarios[1],
      data,
      command: { type: EMPLOYEE_COMMAND.EMPLOYEE_PAY_MODE_SET, payload: { employeeId: empA.id, mode: "clt" } },
    }).ok).toBe(true);
    // O alvo é sempre employeeId; um employee da própria obra não serve de disfarce.
    for (const employee of [{ id: empA.id, obra: "obra-a" }, {}, { obra: "obra-a" }]) {
      expect(validateOperationalCommandScope({
        user: data.usuarios[1],
        data,
        command: { type: EMPLOYEE_COMMAND.EMPLOYEE_PAY_MODE_SET, payload: { employee, employeeId: empB.id, mode: "clt" } },
      }).ok).toBe(false);
    }
  });

  it("modalidade de pagamento não é ação liberável e recusa quem não é RH ou administrador", () => {
    expect(isGrantableCommand(EMPLOYEE_COMMAND.EMPLOYEE_PAY_MODE_SET)).toBe(false);
    const complete = { ...empA, monthlySalary: 3000, examExpiresAt: "2027-12-01",
      pixType: "cpf", cltPayroll: { profile: { registration: "1", cbo: "715210", category: "professional" } } };
    const command = actorRole => ({
      type: EMPLOYEE_COMMAND.EMPLOYEE_PAY_MODE_SET, expectedVersion: 1, actorId: "u", actorRole,
      payload: { employeeId: empA.id, mode: "clt", effectiveFrom: "2026-12-01", reason: "Contrato mensal formalizado" },
    });
    const run = role => applyEmployeeCommand({ ...baseData(), employees: [complete] }, command(role), "2026-12-22T12:00:00Z");
    expect(run("rh")).toMatchObject({ ok: true });
    expect(run("engenheiro")).toMatchObject({ ok: false, reason: expect.stringContaining("RH") });
  });
});

describe("SEC-02 A2 — preservação de PII oculta de RH em FUNCIONARIO_SALVO", () => {
  it("preserva CPF, PIX, titular, banco, agência, conta e remuneração quando não-RH salva o cadastro", () => {
    const data = baseData();
    const projected = projectDataForUser(data, data.usuarios[0]);
    const sanitized = projected.employees.find(item => item.id === empA.id);
    expect(sanitized.cpf).toBeUndefined();
    expect(sanitized.pixKey).toBeUndefined();
    expect(sanitized.pixHolder).toBeUndefined();
    expect(sanitized.banco).toBeUndefined();
    expect(sanitized.dailyRate).toBeUndefined();

    // Mesmo sem campos sensíveis (e tentando injetar PIX/CPF falsos), o servidor preserva before.
    const edited = applyEmployeeCommand(data, {
      type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED,
      expectedVersion: 1,
      actorId: "u-eng-a",
      actorName: "Engenheiro A",
      actorRole: "engenheiro",
      payload: {
        employee: {
          ...sanitized,
          role: "Mestre de Obras",
          pixKey: "pix-atacante",
          cpf: "000.000.000-00",
        },
      },
    }, "2026-12-22T12:00:00Z");

    expect(edited.ok).toBe(true);
    const saved = edited.data.employees.find(item => item.id === empA.id);
    expect(saved.role).toBe("Mestre de Obras");
    expect(saved.cpf).toBe(empA.cpf);
    expect(saved.rg).toBe(empA.rg);
    expect(saved.phone).toBe(empA.phone);
    expect(saved.email).toBe(empA.email);
    expect(saved.banco).toBe(empA.banco);
    expect(saved.agencia).toBe(empA.agencia);
    expect(saved.conta).toBe(empA.conta);
    expect(saved.pixTipo).toBe(empA.pixTipo);
    expect(saved.pixKey).toBe(empA.pixKey);
    expect(saved.pixHolder).toBe(empA.pixHolder);
    expect(saved.dailyRate).toBe(empA.dailyRate);
    expect(saved.vtDaily).toBe(empA.vtDaily);
    expect(saved.vrDaily).toBe(empA.vrDaily);
    expect(saved.remunerationMode).toBe(empA.remunerationMode);

    // Sem actorRole (fail-closed), também preserva PII existente.
    const omittedRoleEdit = applyEmployeeCommand(data, {
      type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED,
      expectedVersion: 1,
      actorId: "u-eng-a",
      actorName: "Sem Papel",
      payload: { employee: { ...sanitized, role: "Encarregado", pixKey: "forjado" } },
    }, "2026-12-22T12:00:00Z");
    expect(omittedRoleEdit.ok).toBe(true);
    expect(omittedRoleEdit.data.employees.find(item => item.id === empA.id).pixKey).toBe(empA.pixKey);

    // RH nativo continua alterando CPF/PIX normalmente.
    const rhEdit = applyEmployeeCommand(data, {
      type: EMPLOYEE_COMMAND.EMPLOYEE_SAVED,
      expectedVersion: 1,
      actorId: "u-rh-a",
      actorName: "RH",
      actorRole: "rh",
      payload: { employee: { ...empA, pixKey: "nova-chave-pix" } },
    }, "2026-12-22T12:00:00Z");
    expect(rhEdit.ok).toBe(true);
    expect(rhEdit.data.employees.find(item => item.id === empA.id).pixKey).toBe("nova-chave-pix");
  });
});

describe("SEC-02 A2 — projeção do cadastro por perfil", () => {
  it("financeiro vê só o titular do PIX; provisões e simulações ficam com RH", () => {
    const employee = { ...empA, laborProvisions: { "2026-11": { total: 900 } }, payModeSimulations: { "2026-11": { total: 800 } } };
    const data = { ...baseData(), employees: [employee] };
    const read = role => projectDataForUser(data, { id: "x", role, active: true }).employees[0];
    expect(read("financeiro").pixHolder).toBe("Operário A");
    for (const field of ["pixKey", "cpf", "dailyRate", "laborProvisions", "payModeSimulations"]) {
      expect(read("financeiro")[field]).toBeUndefined();
      expect(read("rh")[field]).toBeDefined();
    }
    expect(read("engenheiro").pixHolder).toBeUndefined();
  });
});

describe("SEC-02 A3 — projeção mínima para leituras concedidas via grantedCommands", () => {
  const payload = {
    obras: [{ id: "obra-a", name: "Obra A" }],
    titulosFolha: [{
      id: "tf-1",
      employeeId: "emp-a",
      funcionarioNome: "Operário A",
      documentoFuncionario: "529.982.247-25",
      obraId: "obra-a",
      periodKey: "2026-11-Q1",
      competencia: "2026-11",
      periodoInicio: "2026-11-01",
      periodoFim: "2026-11-15",
      vencimento: "2026-11-20",
      bruto: 2000,
      adiantamentos: 300,
      descontos: 100,
      liquido: 1600,
      valorPago: 500,
      saldo: 1100,
      liquidacoes: [{ id: "liq-1", valor: 500 }],
      rateiosPorObra: [{ obraId: "obra-a", valor: 1600 }],
      status: "em_aberto",
      origem: "quinzena",
    }],
    terceirizados: [{
      id: "terc-1",
      obraId: "obra-a",
      name: "Prestador Alpha",
      specialty: "eletricista",
      tipoContrato: "medicao",
      contractValue: 5000,
      active: true,
      cpf: "529.982.247-25",
      cnpj: "12.345.678/0001-95",
      documento: "12.345.678/0001-95",
      pixKey: "prestador@banco.invalid",
      banco: "341",
      agencia: "1234",
      conta: "56789-0",
      phone: "71988887777",
      email: "prestador@alpha.invalid",
      endereco: "Rua X, 100",
      cep: "40000-000",
    }],
    transacoes: [{
      id: "tx-1",
      data: "2026-11-10",
      valor: -450,
      status: "pendente",
      descricao: "Pix enviado CPF 529.982.247-25 / 52998224725 CNPJ 12.345.678/0001-95 / 12345678000195",
      chavePix: "52998224725",
      cpf: "52998224725",
      cnpj: "12345678000195",
    }],
  };

  it("omite CPF/líquido em titulosFolha, CPF/PIX/banco em terceirizados e mascara CPF/CNPJ em transacoes concedidas", () => {
    const grantedFolha = projectDataForUser(payload, {
      id: "eng-f",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      accessTabs: ["obras", "folha"],
      grantedCommands: [OPERATIONAL_COMMAND.PAYROLL_FORTNIGHT_CLOSED],
    });
    expect(grantedFolha.titulosFolha).toHaveLength(1);
    expect(grantedFolha.titulosFolha[0].id).toBe("tf-1");
    expect(grantedFolha.titulosFolha[0].documentoFuncionario).toBeUndefined();
    expect(grantedFolha.titulosFolha[0].liquido).toBeUndefined();
    expect(grantedFolha.titulosFolha[0].bruto).toBeUndefined();
    expect(grantedFolha.titulosFolha[0].saldo).toBeUndefined();
    expect(grantedFolha.titulosFolha[0].liquidacoes).toBeUndefined();
    expect(grantedFolha.titulosFolha[0].rateiosPorObra).toEqual([{ obraId: "obra-a" }]);

    // RH e Financeiro nativos mantêm valores originais.
    const nativeFinance = projectDataForUser(payload, { id: "fin", role: "financeiro", active: true });
    expect(nativeFinance.titulosFolha[0].liquido).toBe(1600);
    expect(nativeFinance.terceirizados[0].pixKey).toBe("prestador@banco.invalid");
    expect(nativeFinance.transacoes[0].descricao).toContain("529.982.247-25");

    const grantedTerc = projectDataForUser(payload, {
      id: "vis-t",
      role: "visualizador",
      obraId: "obra-a",
      active: true,
      accessTabs: ["terc"],
      grantedCommands: [OPERATIONAL_COMMAND.THIRD_PARTY_MEASUREMENT_RECORDED],
    });
    expect(grantedTerc.terceirizados).toHaveLength(1);
    expect(grantedTerc.terceirizados[0].name).toBe("Prestador Alpha");
    for (const secret of ["cpf", "cnpj", "documento", "pixKey", "banco", "agencia", "conta", "phone", "email", "endereco", "cep"]) {
      expect(grantedTerc.terceirizados[0][secret]).toBeUndefined();
    }

    const grantedTx = projectDataForUser(payload, {
      id: "eng-tx",
      role: "engenheiro",
      active: true,
      accessTabs: ["obras", "conc"],
      grantedCommands: [OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IGNORED],
    });
    expect(grantedTx.transacoes).toHaveLength(1);
    expect(grantedTx.transacoes[0].descricao).not.toContain("529.982.247-25");
    expect(grantedTx.transacoes[0].descricao).not.toContain("52998224725");
    expect(grantedTx.transacoes[0].descricao).not.toContain("12.345.678/0001-95");
    expect(grantedTx.transacoes[0].descricao).not.toContain("12345678000195");
    expect(grantedTx.transacoes[0].chavePix).toBeUndefined();
    expect(grantedTx.transacoes[0].cpf).toBeUndefined();
    expect(grantedTx.transacoes[0].cnpj).toBeUndefined();
  });
});

describe("SEC-02 A3 — nenhum CPF ou CNPJ sai em leitura por ação liberada", () => {
  const cpf = "52998224725", cnpj = "12345678000195";
  const dirty = `Pix JOAO52998224725 / 529 982 247 25 / 123456789 09 / 123.456.789 - 09 / 12345678 0001 95 / 12.345.678/0001-95 / x${cnpj}`;
  const leaks = item => ["52998224725", "529.982.247-25", "529 982 247 25", "123456789 09", "123.456.789 - 09", "12345678 0001 95", cnpj, "12.345.678/0001-95", "SEGREDO"]
    .filter(value => JSON.stringify(item).includes(value));

  it.each([
    ["transacoes", ["conc"], OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IGNORED, {
      id: "tx-1", data: "2026-11-10", valor: -450, status: "pendente", version: 2, descricao: dirty, descricaoOriginal: dirty,
      descricaoNormalizada: dirty, importStamp: dirty, chave: dirty, obs: dirty, contraparteNome: "SEGREDO", contraparteConta: "SEGREDO",
      metadadosImportacao: { linha: dirty }, recebedorMaoObra: { pixHolder: "SEGREDO" },
      vinculo: { tipo: "funcionario", id: "e", nome: "SEGREDO" }, rateios: [{ obraId: "obra-a", valor: 450, obs: "SEGREDO" }],
    }, { id: "tx-1", data: "2026-11-10", valor: -450, status: "pendente", version: 2, vinculo: { tipo: "funcionario", id: "e" }, rateios: [{ obraId: "obra-a", valor: 450 }] }],
    ["terceirizados", ["terc"], OPERATIONAL_COMMAND.THIRD_PARTY_MEASUREMENT_RECORDED, {
      id: "terc-1", obraId: "obra-a", name: `Alpha ${cpf}`, razaoSocial: `Alpha ${cpf}`, notes: "SEGREDO", responsavel: "SEGREDO",
      contractValue: 5000, documentos: [{ id: "d", tipo: "CND", numero: cnpj, validade: "2027-01-01" }],
      etapas: [{ id: "e1", nome: "Etapa", valor: 5000, ordem: 0, obs: "SEGREDO" }], campoNovo: cpf,
    }, { id: "terc-1", obraId: "obra-a", contractValue: 5000, documentos: [{ id: "d", tipo: "CND", validade: "2027-01-01" }], etapas: [{ id: "e1", nome: "Etapa", valor: 5000, ordem: 0 }] }],
    ["titulosFolha", ["folha"], OPERATIONAL_COMMAND.PAYROLL_FORTNIGHT_CLOSED, {
      id: "tf-1", employeeId: "emp-a", obraId: "obra-a", periodKey: "2026-11-Q1", status: "em_aberto", titularPix: "SEGREDO",
      beneficios: "SEGREDO", snapshotCalculo: { cpf }, rateiosPorObra: [{ obraId: "obra-a", valor: "SEGREDO" }],
    }, { id: "tf-1", employeeId: "emp-a", periodKey: "2026-11-Q1", rateiosPorObra: [{ obraId: "obra-a" }] }],
  ])("%s", (section, tabs, command, record, expected) => {
    const [projected] = projectDataForUser({ obras: [{ id: "obra-a" }], [section]: [record] }, {
      id: "g", role: "visualizador", active: true, accessTabs: tabs, grantedCommands: [command],
    })[section];
    expect(projected).toMatchObject(expected);
    expect(leaks(projected)).toEqual([]);
  });
});

describe("SEC-02 A4 — revogação automática no retryLegacySave", () => {
  it("limpa grantedCommands e registra grantedCommandRevocations ao reexecutar merge em corrida de versão", async () => {
    const adminActor = { id: "adm-geral", role: "admin", obraId: "" };
    const beforeUser = {
      id: "u-target",
      nome: "Alvo",
      role: "engenheiro",
      obraId: "obra-a",
      active: true,
      grantedCommands: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
    };
    const afterUser = { ...beforeUser, role: "compras" };
    let capturedAttempt = null;
    const result = await retryLegacySave({
      readCurrent: async () => ({
        payload: { usuarios: [adminActor, beforeUser], obras: [] },
        updatedAt: "2026-12-22T12:00:01Z",
        rowVersions: {},
      }),
      base: { usuarios: [adminActor, beforeUser] },
      incoming: { usuarios: [adminActor, afterUser] },
      keys: ["usuarios"],
      sections: { usuarios: [adminActor, afterUser] },
      merge: current => ({ ...current, usuarios: [adminActor, afterUser] }),
      save: async attempt => {
        capturedAttempt = attempt;
        return { applied: true, updatedAt: "2026-12-22T12:00:02Z" };
      },
      actor: adminActor,
      action: "save_sections",
    });

    expect(result.ok).toBe(true);
    expect(result.value.usuarios.find(user => user.id === "u-target").grantedCommands).toBeUndefined();
    expect(capturedAttempt?.after?.grantedCommandRevocations).toEqual([
      expect.objectContaining({
        userId: "u-target",
        removed: [OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED],
        reasons: ["role_changed"],
      }),
    ]);
  });
});

describe("SEC-02 A5 — admin restrito a obra não remove obraId nem se autopromove", () => {
  it("bloqueia admin com obraId alterando o próprio ou outro obraId ou criando admin geral", () => {
    const before = {
      usuarios: [
        { id: "adm-a", nome: "Admin Obra A", role: "admin", obraId: "obra-a", active: true },
        { id: "eng-a", nome: "Eng A", role: "engenheiro", obraId: "obra-a", active: true },
      ],
    };
    const scopedAdmin = before.usuarios[0];

    // Remover o próprio obraId.
    const selfUnscope = { usuarios: [{ ...scopedAdmin, obraId: "" }, before.usuarios[1]] };
    expect(authorizeSectionChanges(scopedAdmin, { usuarios: selfUnscope.usuarios }, { before, after: selfUnscope })).not.toBe("");

    // Trocar obraId de outro usuário.
    const otherUnscope = { usuarios: [scopedAdmin, { ...before.usuarios[1], obraId: "" }] };
    expect(authorizeSectionChanges(scopedAdmin, { usuarios: otherUnscope.usuarios }, { before, after: otherUnscope })).not.toBe("");

    // Criar novo admin geral sem obraId.
    const newGeneralAdmin = { usuarios: [...before.usuarios, { id: "fake-adm", nome: "Fake", role: "admin", obraId: "", active: true }] };
    expect(authorizeSectionChanges(scopedAdmin, { usuarios: newGeneralAdmin.usuarios }, { before, after: newGeneralAdmin })).not.toBe("");

    // Editar apenas o nome na própria obra continua liberado.
    const rename = { usuarios: [{ ...scopedAdmin, nome: "Admin A Atualizado" }, before.usuarios[1]] };
    expect(authorizeSectionChanges(scopedAdmin, { usuarios: rename.usuarios }, { before, after: rename })).toBe("");

    const check = usuarios => authorizeSectionChanges(scopedAdmin, { usuarios }, { before: company, after: { usuarios } });
    const general = { id: "adm-geral", nome: "Geral", role: "admin", obraId: "", active: true, email: "geral@teste.invalid" };
    const engB = { id: "eng-b", nome: "Eng B", role: "engenheiro", obraId: "obra-b", active: true };
    const company = { usuarios: [...before.usuarios, general, engB] };
    const novo = { id: "novo", nome: "Novo", role: "engenheiro", obraId: "obra-a", active: true, email: "novo@teste.invalid" };
    // Criar e desativar gente da própria obra é o trabalho dele.
    expect(check([...company.usuarios, novo])).toBe("");
    expect(check([scopedAdmin, { ...before.usuarios[1], active: false }, general, engB])).toBe("");
    // Fora da obra, nada: criar sem obra, mexer no administrador geral, em outra obra ou tomar o e-mail dele.
    expect(check([...company.usuarios, { ...novo, obraId: "" }])).not.toBe("");
    expect(check([...before.usuarios, { ...general, active: false }, engB])).not.toBe("");
    expect(check([...before.usuarios, { ...general, email: "x@teste.invalid" }, engB])).not.toBe("");
    expect(check([...before.usuarios, general, { ...engB, nome: "Outro" }])).not.toBe("");
    expect(check([...before.usuarios, general, { ...engB, obraId: "obra-a" }])).not.toBe("");
    expect(check([...company.usuarios, { ...novo, email: "GERAL@teste.invalid" }])).not.toBe("");

    // Admin geral (sem obraId) pode alterar obraId normalmente.
    const generalAdmin = { id: "adm-geral", role: "admin", obraId: "", active: true };
    expect(authorizeSectionChanges(generalAdmin, { usuarios: otherUnscope.usuarios }, { before, after: otherUnscope })).toBe("");
  });
});
