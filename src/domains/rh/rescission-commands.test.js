import { describe, expect, it } from "vitest";
import {
  applyRescissionCommand,
  RESCISSION_COMMAND,
  rescissionCommandObraId,
} from "./rescission-commands.js";

const base = () => ({
  employees:[{ id:"emp-1", name:"José", obra:"obra-1" }],
  obras:[{ id:"obra-1", name:"Obra A" }],
  rescisoes:[],
  fechamentosFinanceiros:[],
});
const raw = overrides => ({
  id:"resc-1", empId:"emp-1", empName:"José", admissao:"2026-01-01",
  demissao:"2026-07-28", valorMensal:3000, diasNoMes:10,
  tipo:"sem_justa_causa", incluirSaldo:true, incluir13:true,
  incluirFerias:true, incluirAviso:false, descAdiantamento:0,
  descOutros:0, ...overrides,
});
const command = (type, payload, expectedVersion) => ({
  type, payload, expectedVersion,
  idempotencyKey:`rescission-command-${type}`,
  actorId:"rh-1", actorName:"RH",
});

describe("comandos de rescisão trabalhista", () => {
  it("recalcula e vincula a obra pelo funcionário no servidor", () => {
    const cmd = command(RESCISSION_COMMAND.PAYROLL_RESCISSION_CREATED, {
      rescission:raw({ totalLiquido:999999, obraId:"obra-inventada" }),
    });
    const result = applyRescissionCommand(base(), cmd, "2026-07-28T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.rescisoes[0]).toMatchObject({
      id:"resc-1", obraId:"obra-1", status:"ativa", version:1,
      createdById:"rh-1",
    });
    expect(result.data.rescisoes[0].totalLiquido).toBeCloseTo(5083.33, 2);
    expect(rescissionCommandObraId(base(), cmd)).toBe("obra-1");
  });

  it("bloqueia valores inválidos e períodos financeiros fechados", () => {
    const negative = applyRescissionCommand(base(), command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CREATED,
      { rescission:raw({ valorMensal:-1 }) },
    ));
    expect(negative.reason).toMatch(/não podem ser negativos/i);

    const closed = {
      ...base(),
      fechamentosFinanceiros:[{
        status:"fechado", dataInicio:"2026-07-01", dataFim:"2026-07-31",
      }],
    };
    const result = applyRescissionCommand(closed, command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CREATED,
      { rescission:raw() },
    ));
    expect(result.reason).toMatch(/período financeiro/i);
  });

  // Revisão de 26/12/2026: sem motivo válido não há 13º nem férias no cálculo, e o servidor recusa salvar.
  it("recusa motivo vazio e motivo fora da lista, sem gravar", () => {
    for (const tipo of ["", "motivo_legado"]) {
      const result = applyRescissionCommand(base(), command(
        RESCISSION_COMMAND.PAYROLL_RESCISSION_CREATED,
        { rescission:raw({ tipo }) },
      ));
      expect(result.ok).toBe(false);
      expect(result.reason).toMatch(/motivo da rescisão é inválido/i);
      expect(result.data).toBeUndefined();
    }
  });

  it("cancela sem apagar e exige a versão vigente", () => {
    const created = applyRescissionCommand(base(), command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CREATED,
      { rescission:raw() },
    ), "2026-07-28T12:00:00.000Z");
    const stale = applyRescissionCommand(created.data, command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CANCELLED,
      { rescissionId:"resc-1", reason:"Cadastro duplicado" },
      0,
    ));
    expect(stale.reason).toMatch(/alterada por outra pessoa/i);

    const cancelled = applyRescissionCommand(created.data, command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CANCELLED,
      { rescissionId:"resc-1", reason:"Cadastro duplicado" },
      1,
    ), "2026-07-28T13:00:00.000Z");
    expect(cancelled.ok).toBe(true);
    expect(cancelled.data.rescisoes).toHaveLength(1);
    expect(cancelled.data.rescisoes[0]).toMatchObject({
      status:"cancelada", version:2, motivoCancelamento:"Cadastro duplicado",
      canceladoPorId:"rh-1",
    });
  });

  it("impede criar uma segunda rescisão ativa para o mesmo funcionário", () => {
    const data = {
      ...base(),
      rescisoes:[{ ...raw(), obraId:"obra-1", status:"ativa", version:1 }],
    };
    const duplicate = applyRescissionCommand(data, command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CREATED,
      { rescission:raw({ id:"resc-2" }) },
    ));
    expect(duplicate).toMatchObject({ ok:false });
    expect(duplicate.reason).toMatch(/já tem uma rescisão ativa/i);

    // Depois de cancelar a original, uma nova rescisão para o mesmo
    // funcionário volta a ser permitida.
    const cancelled = applyRescissionCommand(data, command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CANCELLED,
      { rescissionId:"resc-1", reason:"Cadastro incorreto" },
      1,
    ), "2026-07-28T13:00:00.000Z");
    const recreated = applyRescissionCommand(cancelled.data, command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CREATED,
      { rescission:raw({ id:"resc-2" }) },
    ));
    expect(recreated.ok).toBe(true);
    expect(recreated.data.rescisoes).toHaveLength(2);
  });

  it("impede cancelamento conciliado", () => {
    const data = {
      ...base(),
      rescisoes:[{ ...raw(), obraId:"obra-1", status:"ativa", version:1, transacaoId:"pix-1" }],
    };
    const result = applyRescissionCommand(data, command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CANCELLED,
      { rescissionId:"resc-1", reason:"Correção" },
      1,
    ));
    expect(result.reason).toMatch(/desfaça a conciliação/i);
  });

  // Decisão do responsável em 26/12/2026: aviso de 30 dias + 3 por ano completo, editável.
  it("grava o aviso prévio proporcional calculado no servidor e aceita os dias editados", () => {
    const criar = overrides => applyRescissionCommand(base(), command(
      RESCISSION_COMMAND.PAYROLL_RESCISSION_CREATED,
      { rescission:raw({ incluirAviso:true, incluirSaldo:false, incluir13:false, incluirFerias:false, demissao:"2029-07-28", ...overrides }) },
    ));
    const sugerido = criar().data.rescisoes[0];
    expect(sugerido).toMatchObject({ anos:3, avisoDias:39, avisoSugerido:39 });
    expect(sugerido.avisoPrevio).toBeCloseTo(3900, 6);
    expect(sugerido.totalLiquido).toBeCloseTo(3900, 6);
    const editado = criar({ avisoDias:45 }).data.rescisoes[0];
    expect(editado).toMatchObject({ avisoDias:45, avisoSugerido:39 });
    expect(editado.totalLiquido).toBeCloseTo(4500, 6);
    expect(criar({ avisoDias:-1 }).reason).toMatch(/não podem ser negativos/i);
    expect(criar({ avisoDias:91 }).reason).toBe("O aviso prévio tem no máximo 90 dias.");
    expect(criar({ avisoDias:90 }).ok).toBe(true);
  });
});
