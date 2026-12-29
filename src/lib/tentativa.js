import { uid } from "../legacy/format.js";

// A mesma gravação repetida (resposta perdida, novo clique) reenvia a mesma chave, e o servidor
// não lança duas vezes; se um campo ou o id (no prefixo) mudou, é outro comando. Zere a ref ao abrir o formulário.
// Enquanto o prefixo é o mesmo (mesmo registro, mesma janela), a ref guarda as chaves das tentativas anteriores.
export const chaveDaTentativa = (ref, prefixo, conteudo) => {
  const texto = prefixo + JSON.stringify(conteudo), antes = ref.current;
  if (antes?.texto !== texto) ref.current = { texto, prefixo, chave:`${prefixo}-${uid()}`,
    anteriores:antes?.prefixo === prefixo ? [...antes.anteriores, antes.chave].slice(-20) : [] };
  return ref.current.chave;
};

// Registro novo cuja resposta se perdeu: a correção segue com as chaves das tentativas anteriores, e o servidor
// atualiza o registro que esta janela criou em vez de recusar por versão (ver domains/compras/command-retry.js).
// Chame depois de `chaveDaTentativa`.
export const tentativasAnteriores = ref => ref.current?.anteriores?.length ? { retryOf:ref.current.anteriores } : {};
