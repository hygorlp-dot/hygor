// Contrato único do botão: papéis visuais primary, secondary, quiet, destructive e
// destructive-solid (só na confirmação final de algo irreversível), mais o link. Os demais nomes são apelidos antigos, aceitos para compatibilidade; código
// novo usa só os canônicos (scripts/check-ux-rules.mjs barra aumento de apelidos e
// scripts/codemod-button-variants.mjs converte os literais).
export const BUTTON_ROLES = ['primary', 'secondary', 'quiet', 'destructive', 'destructive-solid'];
export const BUTTON_VARIANTS = [...BUTTON_ROLES, 'link'];

const ROLE_BY_VARIANT = {
  primary: 'primary', secondary: 'secondary', quiet: 'quiet', destructive: 'destructive', 'destructive-solid': 'destructive-solid', link: 'quiet',
  // Apelidos antigos.
  default: 'primary', success: 'primary', info: 'primary', dark: 'primary',
  outline: 'secondary', warning: 'secondary', ghost: 'quiet', danger: 'destructive',
};

const warned = new Set();
function warnUnknown(kind, value) {
  if (!import.meta.env?.DEV || import.meta.env?.MODE === 'test' || warned.has(`${kind}:${value}`)) return;
  warned.add(`${kind}:${value}`);
  console.warn(`[Button] ${kind} desconhecido "${value}". Use ${kind === 'variante' ? BUTTON_VARIANTS.join(', ') : 'sm, md, lg ou icon'}.`);
}

/** Papel visual de uma variante; desconhecida vira primary com aviso em desenvolvimento. */
export const buttonRole = (variant = 'primary') => {
  const role = ROLE_BY_VARIANT[variant];
  if (!role) warnUnknown('variante', variant);
  return role || 'primary';
};
/** Btn legado: "ghost" sempre foi o botão secundário de contorno. */
export const legacyButtonRole = variant => variant === 'ghost' ? 'secondary' : buttonRole(variant);
export const buttonSize = (size = 'md') => {
  const value = { default: 'md', md: 'md', sm: 'sm', lg: 'lg', icon: 'icon' }[size];
  if (!value) warnUnknown('tamanho', size);
  return value || 'md';
};
