import { useEffect, useState } from "react";
import { registrarConfirmacao } from "../confirmacao.js";
import { ConfirmDialog } from "./ConfirmDialog.jsx";

// Um só por aplicação, montado na raiz: mostra as perguntas de confirmacao.js.
export function ConfirmacaoHost() {
  const [fila, setFila] = useState([]);
  useEffect(() => registrarConfirmacao(pedido => setFila(atual => [...atual, pedido])), []);
  const [pedido] = fila;
  if (!pedido) return null;
  const { resolver, ...opcoes } = pedido;
  const responder = resposta => {
    setFila(atual => atual.filter(item => item !== pedido));
    resolver(resposta);
  };
  return <ConfirmDialog {...opcoes} open onConfirm={responder} onOpenChange={aberto => { if (!aberto) responder(null); }} />;
}
