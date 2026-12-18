// O que o botão voltar do Android faz em cada lugar. Puro.
// O aparelho fica na parede: na tela de ponto e no modo Encarregado o voltar
// nunca fecha o aplicativo. Fora dali (parear, erro, carregando, revogado)
// vale o comportamento padrão do Android, para ninguém ficar preso.
export function acaoDoVoltar({ fase, autenticado = false, tela = "menu" } = {}) {
  if (fase === "encarregado") return autenticado && tela !== "menu" ? "menu" : "ponto";
  if (fase === "ponto") return "ficar";
  return "sair";
}
