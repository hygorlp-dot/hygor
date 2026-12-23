import { Tooltip } from "../primitives/Tooltip.jsx";
import { Button } from "../primitives/Button.jsx";

// Dica curta: abre com foco e ponteiro, fecha com Escape, não recebe foco.
// Use para explicar um comando só de ícone ou um botão indisponível (disabledReason).
export default { title: "Sobreposições/Tooltip", component: Tooltip, tags: ["autodocs"] };
export const Default = {
  render: () => <Tooltip content="Exporta só a obra em foco, no período escolhido."><Button variant="secondary">Exportar</Button></Tooltip>,
};
// No botão indisponível, o motivo vira dica também no toque (toque no botão).
export const BotaoIndisponivel = {
  render: () => <Button disabled disabledReason="Conclua a conferência antes de aprovar.">Aprovar</Button>,
};
// Perto das bordas a dica fica dentro da tela (confira em 390 px).
export const NasBordas = {
  render: () => <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--arcd-space-2)" }}>
    <Tooltip content="Dica junto à borda esquerda, com texto mais longo para quebrar em duas linhas."><Button variant="secondary">Esquerda</Button></Tooltip>
    <Tooltip content="Dica junto à borda direita, com texto mais longo para quebrar em duas linhas."><Button variant="secondary">Direita</Button></Tooltip>
  </div>,
};
