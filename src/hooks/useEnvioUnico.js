import { useRef, useState } from "react";

// Um envio por vez: o segundo clique é ignorado até a resposta do primeiro.
// `enviando` guarda o nome do envio em andamento, para o `loading` do botão certo.
/** @returns {[string, (nome: string, acao: () => any) => Promise<any>]} */
export function useEnvioUnico() {
  const trava = useRef(false);
  const [enviando, setEnviando] = useState("");
  const enviar = async (nome, acao) => {
    if (trava.current) return undefined;
    trava.current = true;
    setEnviando(nome);
    try { return await acao(); } finally { trava.current = false; setEnviando(""); }
  };
  return [enviando, enviar];
}
