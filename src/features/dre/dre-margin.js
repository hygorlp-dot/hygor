import { pct1 } from "../../legacy/format.js";

// Margem só faz sentido com base positiva; sem base, a tela diz "Não aplicável".
export const dreMargin = (base, value) => base > 0 && Number.isFinite(value) ? pct1(value) : "Não aplicável";
