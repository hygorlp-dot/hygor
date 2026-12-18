---
name: marcell-ui-ux-guardian
description: Aplica e fiscaliza o padrão visual, a usabilidade e a acessibilidade do ERP MARCELL em mudanças de interface, componentes compartilhados e auditorias no navegador.
---

# MARCELL UI/UX Guardian

1. Leia o [AGENTS.md da raiz](../../../AGENTS.md), o do diretório afetado e a [referência de verificação](../../../docs/PADRAO-INTERFACE.md#verificação-no-navegador). Use UI/UX Pro Max para avaliar arquitetura visual e responsividade, Impeccable para acabamento e crítica, Web Design Guidelines para inspeção técnica e shadcn para composição. A escala e a linguagem visual vêm do MARCELL.
2. Identifique a entrada normal do fluxo, os perfis, os estados e todos os consumidores dos componentes compartilhados afetados. Leia as fontes do layout e dos dados. Aplique a correção onde a causa ocorre.
3. Use a linha de base do checkout em execução. Reproduza o defeito com dados de teste. Registre largura, altura, tema, perfil, estado e, quando aplicável, posições em CSS px. Preserve as permissões, o recorte de dados, os cálculos e a identidade.
4. Valide os resultados no Chromium com Playwright, axe e teclado. Execute `npm run validate:local` e os testes pertinentes. O [roteiro local](../../../docs/VALIDACAO-LOCAL.md) orienta a seleção e os destinos seguros.
5. Revise a ajuda e gere o manual se os passos ou controles mudarem. Registre a cobertura por rota e estado, as exceções justificadas e os bloqueios concretos. Em auditorias amplas, a [varredura local](../../../tests/visual/audit-workspace.mjs) coleta resultados e capturas agregáveis.
6. Para fluxos de gravação, acompanhe os identificadores de origem até o resultado reaberto e o módulo consumidor. Teste confirmação rejeitada e resposta perdida com dados descartáveis. Registre o perfil, a etapa, os efeitos no estoque, caixa ou DRE e o comportamento de retorno. Para pares de campos, use a [prova geométrica](../../../tests/visual/field-alignment.spec.js) e exercite o formulário real no navegador.
