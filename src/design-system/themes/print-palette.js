// Paleta dos documentos impressos e PDFs (F19). Os documentos abrem em janela própria,
// sem as variáveis do app; esta paleta leva os valores do registro de temas para dentro
// do documento, para que o CSS dele use var(--arcd-print-*) em vez de cores soltas.
// Impressão é sempre clara, em qualquer tema (os tokens --arcd-print-* são compartilhados).
import { DEFAULT_THEME, themeRegistry } from "./themeRegistry.js";

const tokens = themeRegistry[DEFAULT_THEME].tokens;

export const PRINT_TOKEN_NAMES = Object.freeze([
  ...Object.keys(tokens).filter(name => name.startsWith("--arcd-print-")),
  // Identidade da marca: dourado, azul-marinho e areia oficiais.
  "--mrc-gold", "--mrc-navy", "--mrc-sand",
]);

export const PRINT_PALETTE = Object.freeze(Object.fromEntries(PRINT_TOKEN_NAMES.map(name => [name, tokens[name]])));

/** Bloco CSS que declara a paleta de impressão no documento: `:root{--arcd-print-surface:#ffffff;...}`. */
export function printPaletteCss() {
  return `:root{${PRINT_TOKEN_NAMES.map(name => `${name}:${PRINT_PALETTE[name]}`).join(";")}}`;
}
