// Campo de alíquota escrito como no Brasil: vírgula decimal ("0,65").
// O valor gravado continua sendo número (0.65); só a digitação muda.

/** Texto do campo a partir do número salvo. Zero ou vazio deixa o campo vazio. */
export function formatAliquotaInput(value) {
  const number = Number(value);
  if (value === "" || value == null || !Number.isFinite(number) || number === 0) return "";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 10, useGrouping: false }).format(number);
}

/**
 * Número a partir do texto digitado. Aceita vírgula ou ponto como separador
 * decimal e ignora espaços e o símbolo de porcentagem. Texto vazio vale 0.
 * Retorna NaN para o que não é número, para o servidor recusar.
 */
export function parseAliquotaInput(text) {
  const clean = String(text ?? "").replace(/[\s%]/g, "");
  if (!clean) return 0;
  if (!/^\d+([.,]\d+)?$/.test(clean)) return Number.NaN;
  return Number(clean.replace(",", "."));
}

export const ALIQUOTA_FIELDS = Object.freeze(["aliquotaISS", "aliquotaPIS", "aliquotaCOFINS", "aliquotaIR", "aliquotaCSLL"]);
