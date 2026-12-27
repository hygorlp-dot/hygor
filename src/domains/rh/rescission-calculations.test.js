import { describe, expect, it } from "vitest";
import { calculateRescission } from "./rescission-calculations.js";

const form = overrides => ({
  admissao:"2024-01-10", demissao:"2024-07-15", valorMensal:3000,
  diasNoMes:15, tipo:"sem_justa_causa", incluirSaldo:true, incluir13:true,
  incluirFerias:true, incluirAviso:false, descAdiantamento:0, descOutros:0,
  ...overrides,
});

describe("calculateRescission - avos de 13º e férias", () => {
  it("não passa de 12 avos e distingue os dois períodos aquisitivos para tenure de 18 meses", () => {
    // Admitido 2024-01-10, demitido 2025-07-15: 18 meses e 5 dias de casa.
    // Achado de bug de 18/08/2026: a fórmula antiga usava o total de meses
    // desde a admissão como avos de 13º E de férias, sem limite de 12 -
    // este funcionário teria avos13=avosFerias=18, quando o correto é dois
    // números diferentes, cada um dentro do período aquisitivo em aberto.
    const result = calculateRescission(form({ admissao:"2024-01-10", demissao:"2025-07-15" }));
    expect(result.totalMeses).toBe(18); // tempo de casa continua correto (informativo)
    // 13º: do início do ano civil da rescisão (2025-01-10, já que a
    // admissão é anterior) até 2025-07-15 = 6 meses e 5 dias -> 6 avos.
    expect(result.avos13).toBe(6);
    // Férias: do aniversário de admissão mais recente (2025-01-10, início
    // do 2º período aquisitivo) até 2025-07-15 = 6 meses e 5 dias -> 6 avos.
    expect(result.avosFerias).toBe(6);
    expect(result.avos13).toBeLessThanOrEqual(12);
    expect(result.avosFerias).toBeLessThanOrEqual(12);
  });

  it("mantém 13º e férias corretos para tenure de 24 meses (exatamente 2 anos)", () => {
    // Exatamente 2 períodos aquisitivos completos de férias (24 meses, 0
    // dias) - a fração do 3º período em aberto é 0 avos (não modela férias
    // vencidas dos períodos completos anteriores, decisão de produto).
    const result = calculateRescission(form({ admissao:"2023-03-05", demissao:"2025-03-05" }));
    expect(result.totalMeses).toBe(24);
    // 13º: do início do ano civil (2025-01-01) até 2025-03-05 = 2 meses e 4 dias -> 2 avos.
    expect(result.avos13).toBe(2);
    // Férias: aniversário de admissão em 2025 é exatamente a data de
    // demissão -> 0 meses no período em aberto.
    expect(result.avosFerias).toBe(0);
  });

  it("respeita o limite de 12 avos para tenure de 36+ meses", () => {
    // Demitido quase no fim do ano civil e quase no fim do período
    // aquisitivo de férias - os dois avos devem ficar em 12, nunca acima.
    const result = calculateRescission(form({ admissao:"2021-01-01", demissao:"2024-12-20" }));
    expect(result.totalMeses).toBe(47);
    expect(result.avos13).toBe(12); // ano civil 2024 quase inteiro trabalhado
    expect(result.avosFerias).toBe(12); // período aquisitivo aberto quase completo
    expect(result.avos13).toBeLessThanOrEqual(12);
    expect(result.avosFerias).toBeLessThanOrEqual(12);
  });

  it("calcula 13º e férias com a mesma base para tenure de 13 meses (dentro do 2º período)", () => {
    const result = calculateRescission(form({ admissao:"2024-06-01", demissao:"2025-07-10" }));
    expect(result.totalMeses).toBe(13);
    // 13º: do início do ano civil 2025 (2025-01-01, posterior à admissão)
    // até 2025-07-10 = 6 meses e 9 dias -> 6 avos.
    expect(result.avos13).toBe(6);
    // Férias: aniversário de admissão em 2025 é 2025-06-01, até 2025-07-10
    // = 1 mês e 9 dias -> 1 avo.
    expect(result.avosFerias).toBe(1);
  });

  it("13º do ano de admissão conta a partir da admissão, não de 1º de janeiro, quando contratado durante o ano", () => {
    const result = calculateRescission(form({ admissao:"2025-09-01", demissao:"2025-12-20" }));
    // Admitido e demitido no mesmo ano civil: 13º conta da admissão, não de
    // 1º de janeiro (o funcionário não trabalhou os meses anteriores).
    expect(result.avos13).toBe(4); // set->dez = 3 meses e 19 dias -> 4 avos
    expect(result.avosFerias).toBe(4); // primeiro período aquisitivo = mesma janela
  });

  it("não altera o modo acordo_interno (valor fixo x tempo ativo)", () => {
    const result = calculateRescission(form({
      admissao:"2023-01-01", demissao:"2024-07-15", tipo:"acordo_interno", valorFixoAcordo:500,
    }));
    expect(result.isAcordoInterno).toBe(true);
    expect(result.avos13).toBe(0);
    expect(result.avosFerias).toBe(0);
    expect(result.totalMeses).toBe(18);
  });
});

// Crítica de 26/12/2026: sem motivo, 13º e férias entravam no total do rascunho.
describe("calculateRescission - verbas que dependem do motivo", () => {
  it("sem motivo escolhido, 13º e férias ficam fora do total; o saldo continua", () => {
    const semMotivo = calculateRescission(form({ tipo:"" }));
    expect(semMotivo.dec13).toBe(0);
    expect(semMotivo.feriasTotal).toBe(0);
    expect(semMotivo.saldoSalario).toBe(1500);
    expect(semMotivo.totalBruto).toBe(1500);
    const comMotivo = calculateRescission(form({ tipo:"pedido_demissao" }));
    expect(comMotivo.dec13).toBeGreaterThan(0);
    expect(comMotivo.feriasTotal).toBeGreaterThan(0);
  });
});

// Decisão do responsável de 27/12/2026: aviso proporcional da Lei 12.506/2011.
describe("calculateRescission - aviso prévio proporcional", () => {
  const aviso = overrides => calculateRescission(form({
    admissao:"2025-03-01", demissao:"2026-03-01", incluirSaldo:false, incluir13:false,
    incluirFerias:false, incluirAviso:true, ...overrides,
  }));

  it("30 dias até 1 ano e 3 dias a mais por ano completo, até 90", () => {
    for (const [admissao, dias] of [["2025-03-02", 30], ["2025-03-01", 33], ["2021-03-01", 45], ["2006-03-01", 90], ["2001-03-01", 90]]) {
      const result = aviso({ admissao });
      expect(result.avisoDias).toBe(dias);
      expect(result.avisoPrevio).toBeCloseTo(100 * dias, 6);
      expect(result.totalLiquido).toBeCloseTo(100 * dias, 6);
    }
  });

  it("no acordo mútuo paga metade do aviso proporcional", () => {
    const result = aviso({ admissao:"2021-03-01", tipo:"acordo_mutuo" });
    expect(result.avisoDias).toBe(45);
    expect(result.avisoPrevio).toBeCloseTo(2250, 6);
  });

  it("justa causa, pedido de demissão e aviso desmarcado não têm aviso indenizado", () => {
    for (const tipo of ["justa_causa", "pedido_demissao"]) {
      const result = aviso({ admissao:"2021-03-01", tipo });
      expect(result.avisoDias).toBe(0);
      expect(result.avisoPrevio).toBe(0);
    }
    const desmarcado = aviso({ admissao:"2021-03-01", incluirAviso:false });
    expect(desmarcado.avisoDias).toBe(45); // o que caberia, mostrado na tela
    expect(desmarcado.avisoPrevio).toBe(0);
    expect(desmarcado.totalLiquido).toBe(0);
  });
});
