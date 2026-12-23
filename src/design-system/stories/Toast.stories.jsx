import { Toast, useToast } from "../primitives/Toast.jsx";
import { Button } from "../primitives/Button.jsx";

// Aviso temporário do resultado de uma gravação (showToast do app). Pausa com
// ponteiro ou foco, tem Fechar; erro fica mais tempo e é anunciado como alerta.
function Exemplo() {
  const { toast, showToast, dismiss, pause, resume } = useToast();
  return <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--arcd-space-2)" }}>
    <Button onClick={() => showToast("Pedido salvo.")}>Sucesso</Button>
    <Button variant="secondary" onClick={() => showToast("Confira a obra antes de enviar.", "warn")}>Atenção</Button>
    <Button variant="secondary" onClick={() => showToast("Envio na fila; termina quando a conexão voltar.", "info")}>Informação</Button>
    <Button variant="destructive" onClick={() => showToast("Não foi possível salvar o pedido. Tente de novo.", "error")}>Erro</Button>
    <Toast toast={toast} onDismiss={dismiss} onPause={pause} onResume={resume}/>
  </div>;
}
export default { title: "Feedback/Toast", component: Toast, tags: ["autodocs"] };
export const Default = { render: () => <Exemplo/> };
