// O recurso pertence ao runtime, não à montagem de uma tela. Compartilha
// também a promessa em andamento; falha libera uma nova tentativa.
export function carregamentoUnico(carregar) {
  let pendente;
  return () => {
    if (!pendente) {
      pendente = Promise.resolve().then(carregar).catch(erro => {
        pendente = undefined;
        throw erro;
      });
    }
    return pendente;
  };
}
