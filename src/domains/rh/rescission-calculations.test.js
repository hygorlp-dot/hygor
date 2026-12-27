import { describe, expect, it } from "vitest";
import { calculateRescission, rescissionBase } from "./rescission-calculations.js";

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

// Decisão do responsável em 26/12/2026: CLT usa o salário do cadastro e o aviso
// prévio soma 3 dias por ano completo (Lei 12.506/2011), até 90.
describe("rescissionBase - base mensal sugerida", () => {
  const clt = { startDate:"2025-01-10", dailyRate:100, remunerationMode:"clt", monthlySalary:3100 };
  it("CLT com salário no cadastro usa o salário, não a diária × 26", () => {
    expect(rescissionBase(clt, "2026-12-26")).toEqual({ valor:3100, origem:"Salário CLT do cadastro" });
  });
  it("CLT sem salário mantém a diária × 26 e diz de onde veio", () => {
    expect(rescissionBase({ ...clt, monthlySalary:0 }, "2026-12-26")).toEqual({ valor:2600, origem:"CLT sem salário no cadastro: diária × 26" });
  });
  it("diarista usa a diária × 26, mesmo com um salário mensal preenchido", () => {
    expect(rescissionBase({ ...clt, remunerationMode:"daily" }, "2026-12-26")).toEqual({ valor:2600, origem:"Diária × 26" });
  });
  it("segue a modalidade vigente na data da rescisão, como a folha", () => {
    const depois = { ...clt, remunerationEffectiveFrom:"2026-06-01" };
    expect(rescissionBase(depois, "2026-05-31").valor).toBe(2600);
    expect(rescissionBase(depois, "2026-06-01").valor).toBe(3100);
  });
});

describe("calculateRescission - aviso prévio proporcional", () => {
  const aviso = (admissao, demissao, extra) => calculateRescission(form({ admissao, demissao, incluirAviso:true, ...extra }));
  it.each([
    ["2026-01-10", "2026-12-26", 0, 30, 3000],
    ["2025-12-26", "2026-12-26", 1, 33, 3300],
    ["2023-06-01", "2026-12-26", 3, 39, 3900],
    ["2007-12-26", "2026-12-26", 19, 87, 8700],
    ["2006-12-26", "2026-12-26", 20, 90, 9000],
    ["2001-03-01", "2026-12-26", 25, 90, 9000],
  ])("admitido em %s e desligado em %s: %i anos completos, %i dias", (admissao, demissao, anos, dias, valor) => {
    const result = aviso(admissao, demissao);
    expect(result.anos).toBe(anos);
    expect(result.avisoSugerido).toBe(dias);
    expect(result.avisoDias).toBe(dias);
    expect(result.avisoPrevio).toBeCloseTo(valor, 6);
  });
  it("o ano só conta no aniversário de admissão", () => {
    expect(aviso("2023-03-10", "2026-03-09").avisoDias).toBe(36);
    expect(aviso("2023-03-10", "2026-03-10").avisoDias).toBe(39);
  });
  it("no acordo mútuo o aviso é metade dos mesmos dias", () => {
    const result = aviso("2023-06-01", "2026-12-26", { tipo:"acordo_mutuo" });
    expect(result.avisoDias).toBe(39);
    expect(result.avisoPrevio).toBeCloseTo(1950, 6);
  });
  it("dias informados à mão prevalecem sobre a sugestão", () => {
    const result = aviso("2023-06-01", "2026-12-26", { avisoDias:"45" });
    expect(result.avisoSugerido).toBe(39);
    expect(result.avisoDias).toBe(45);
    expect(result.avisoPrevio).toBeCloseTo(4500, 6);
  });
  it("não cria aviso para motivo que não o libera nem com a caixa desmarcada", () => {
    expect(aviso("2023-06-01", "2026-12-26", { tipo:"pedido_demissao" }).avisoPrevio).toBe(0);
    expect(aviso("2023-06-01", "2026-12-26", { incluirAviso:false }).avisoPrevio).toBe(0);
  });
  it("com menos de um ano o aviso continua exatamente um valor mensal", () => {
    expect(aviso("2026-01-10", "2026-12-26", { valorMensal:2600 }).avisoPrevio).toBe(2600);
  });
});
