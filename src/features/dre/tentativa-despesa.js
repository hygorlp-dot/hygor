import { uid } from "../../legacy/format.js";

// A mesma gravação repetida (resposta perdida, novo clique) reenvia a mesma chave, e o servidor
// não lança duas vezes; se um campo mudou, é outro comando. Zere a ref ao abrir o formulário.
export const chaveDaTentativa = (ref, prefixo, conteudo) => {
  const texto = JSON.stringify(conteudo);
  if (ref.current?.texto !== texto) ref.current = { texto, chave:`${prefixo}-${uid()}` };
  return ref.current.chave;
};
