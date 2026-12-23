// Apelidos antigos de variante do botão, escritos como literal na abertura da tag.
// Usado pela catraca (check-ux-rules.mjs) e pela migração (codemod-button-variants.mjs).
// Só converte literais: v="ghost" ou variant="outline". Expressões ficam como estão,
// porque podem comparar o mesmo texto com outra coisa (status === "danger").

// Btn (src/legacy/ui.jsx) usa a propriedade v; "ghost" ali sempre foi o secundário.
const LEGACY = { ghost: 'secondary', success: 'primary', info: 'primary', dark: 'primary', warning: 'secondary', danger: 'destructive', default: 'primary' };
// Button de components/ui ou do design system, com qualquer nome de importação.
const CORE = { outline: 'secondary', ghost: 'quiet', success: 'primary', info: 'primary', dark: 'primary', warning: 'secondary', danger: 'destructive', default: 'primary' };

const TAG = /<(Btn|Button|StandardButton|DesignSystemButton|SharedButton|SharedUiButton|UiButton|CoreButton)(?=[\s/>])/g;

/** Fim da tag de abertura que começa em `start`, ignorando > dentro de {...} e de strings. */
function openingTagEnd(source, start) {
  let depth = 0, quote = '';
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) { if (ch === quote && source[i - 1] !== '\\') quote = ''; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    else if (ch === '>' && depth === 0) return i;
  }
  return -1;
}

/** Lista os apelidos literais e o nome canônico de cada um. */
export function findButtonVariantAliases(source) {
  const found = [];
  for (const match of source.matchAll(TAG)) {
    const end = openingTagEnd(source, match.index + match[0].length);
    if (end < 0) continue;
    const legacy = match[1] === 'Btn';
    const table = legacy ? LEGACY : CORE;
    const attr = legacy ? 'v' : 'variant';
    const head = source.slice(match.index, end);
    // Atributo de nível da tag: precedido de espaço e fora de {...} (aproximação suficiente
    // para a catraca; a migração confere de novo antes de trocar).
    for (const prop of head.matchAll(new RegExp(`(\\s)${attr}=(["'])([a-z]+)\\2`, 'g'))) {
      const canonical = table[prop[3]];
      if (canonical) found.push({ index: match.index + prop.index + prop[1].length, attr, from: prop[3], to: canonical, quote: prop[2] });
    }
  }
  return found;
}

/** Troca os apelidos literais pelo nome canônico, de trás para frente para não mexer nos índices. */
export function migrateButtonVariants(source) {
  let out = source;
  const found = findButtonVariantAliases(source);
  for (const item of [...found].reverse()) {
    const before = `${item.attr}=${item.quote}${item.from}${item.quote}`;
    if (out.slice(item.index, item.index + before.length) !== before) continue;
    out = out.slice(0, item.index) + `${item.attr}=${item.quote}${item.to}${item.quote}` + out.slice(item.index + before.length);
  }
  return { source: out, changed: found.length };
}
