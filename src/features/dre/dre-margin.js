import { pct1 } from "../../legacy/format.js";

// Margem só faz sentido com base positiva; sem base, a tela diz "Não aplicável".
export const dreMargin = (base, value) => base > 0 && Number.isFinite(value) ? pct1(value) : "Não aplicável";
// Por extenso: sem base positiva, diz o que faltou.
export const textoMargem = (base, value, falta = "faturamento") => base > 0 ? `Margem ${dreMargin(base, value).toLowerCase()}` : `Sem ${falta} para calcular a margem`;
