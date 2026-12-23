import { useState } from "react";
import { Button } from "../primitives/Button.jsx";
import { Input } from "../primitives/Input.jsx";

export default { title: "Primitivos/Button", component: Button, tags: ["autodocs"], args: { children: "Salvar" } };
export const Default = {};
export const Loading = { args: { loading: true, children: "Salvando" } };
export const Disabled = { args: { disabled: true } };
export const Danger = { args: { variant: "destructive", children: "Excluir" } };
export const DestrutivoCheio = { args: { variant: "destructive-solid", children: "Excluir definitivamente" } };
export const IndisponivelComMotivo = { args: { disabled: true, disabledReason: "Conclua a conferência antes de aprovar.", children: "Aprovar" } };
// Todos os papéis e tamanhos lado a lado, prontos e indisponíveis (F14, F16, F22).
export const Papeis = {
  render: () => <div style={{ display: "grid", gap: "var(--arcd-space-3)" }}>
    {["md", "sm"].map(size => <div key={size} style={{ display: "flex", flexWrap: "wrap", gap: "var(--arcd-space-2)", alignItems: "center" }}>
      {["primary", "secondary", "quiet", "destructive", "destructive-solid", "link"].map(variant => <Button key={variant} size={size} variant={variant}>{variant}</Button>)}
      <Button size={size} disabled>Indisponível</Button>
      <Button size={size} variant="secondary" disabled>Indisponível</Button>
    </div>)}
  </div>,
};

// F1: rótulo em coluna estreita quebra só entre palavras, nos quatro papéis.
export const ColunaEstreita = {
  render: () => (
    <table style={{ width: 200 }}>
      <tbody><tr>{["primary", "secondary", "quiet", "destructive"].map(variant => <td key={variant} style={{ width: "1%" }}><Button variant={variant}>Conferir registro</Button></td>)}</tr></tbody>
    </table>
  ),
};

// F4: ao enviar, o botão passa de pronto a ocupado sem perder o foco e não aceita
// nova ação: nem clique, nem Enter no campo (envio implícito do formulário).
function FormularioEmEnvio() {
  const [submits, setSubmits] = useState(0);
  const [loading, setLoading] = useState(false);
  return (
    <form onSubmit={event => { event.preventDefault(); setSubmits(value => value + 1); setLoading(true); }} style={{ display: "grid", gap: "0.75rem", maxWidth: "20rem" }}>
      <Input label="Observação" name="observacao" defaultValue="Conferido" />
      <Button type="submit" loading={loading} loadingLabel="Salvando…">Salvar</Button>
      <Button type="button" variant="secondary" onClick={() => setLoading(value => !value)}>{loading ? "Concluir envio" : "Iniciar envio"}</Button>
      <output data-testid="envios">Envios: {submits}</output>
    </form>
  );
}
export const FormularioCarregando = { render: () => <FormularioEmEnvio /> };
