# Auditoria UI/UX do ERP MARCELL — 02/12/2026

A [reanálise de 03/12/2026](padronizacao-visual.md#reanálise-de-03122026) complementou a matriz e corrigiu rótulos, dimensões, rolagem e retorno de foco em Cadastros → Composições.

Checkout local em `cc4463f5` com alterações de outras tarefas preservadas. React 18, Vite, componentes MARCELL e ponte shadcn/Radix. A escala vem de [fundamentos](../../src/design-system/foundations.js), [densidade](../../src/design-system/tokens/density.css), [espaçamentos](../../src/design-system/tokens/spacing.css) e [tipografia](../../src/design-system/tokens/typography.css). O [registro de temas](../../src/design-system/themes/themeRegistry.js) fornece as cores semânticas. O [padrão de interface](../PADRAO-INTERFACE.md#verificação-no-navegador) define as medições e tolerâncias.

## Correções e evidências

Os nomes abaixo correspondem aos arquivos de captura em `artifacts/auditoria-ui-20261202`. `antes` e `validado` usam Chromium e dados equivalentes. As capturas `home-teclado-*` mostram o estado após a primeira tecla Tab. Os detalhes dos controles também foram capturados em `detalhes-antes` e `detalhes-depois`.

| Prioridade · categoria | Local, cenário e causa | Correção | Evidência |
| --- | --- | --- | --- |
| Alta · acesso por teclado | No primeiro Tab, o ERP entra nos controles do cabeçalho ou do menu. Contornar blocos repetidos exige percorrer a navegação. | Adicionado o atalho Ir para o conteúdo principal no shell. Enter entrega o foco ao conteúdo ativo e o próximo Tab segue nessa área. | `home-teclado-{marcell,noite}-{390,1440}.png`. Testes de foco e preservação da URL. |
| Alta · recuperação de erro | `/aceite-pedido#%E0%A4%A` chega à tela genérica de falha. A decodificação lançava `URI malformed` na renderização. | A página apresenta o estado de link inválido e informa como pedir outro link. | `aceite-invalido-390.png` em `antes` e `aceite-invalido-marcell-390.png` em `validado`. Testes com fragmento malformado, válido e falha recuperável. |
| Média · nome acessível | No resumo do DRE em 390 px, o nome programático sobrescrevia o lucro e a margem visíveis no cartão. | O botão mantém o nome da obra e os valores visíveis no nome acessível. Conserva o prefixo de ação para identificar o destino. | `dre-{marcell,noite}-390.png`, regra axe `label-content-name-mismatch` e teste da abertura da obra com o período selecionado. |
| Média · área de interação | No Licenciamento desktop, as caixas nativas têm 18 × 18 px e ficavam próximas demais. O axe mediu 20 px de espaço clicável seguro. | A receita de `ChoiceControl` garante altura mínima de 24 px no rótulo associado. O mínimo de toque continua na densidade móvel. | `licenca-{marcell,noite}-1440.png` e regra axe `target-size`. Fluxo de edição verificado em 320, 390 e 1440 px. |
| Média · contraste | No Orçamento Preciso, os selos de rascunho mediam 4,36:1. O selo legado combinava marrom fixo com fundo translúcido. | Os selos de versão usam o Badge semântico. A identificação é textual, com caixa de frase. | `orc-marcell-{390,768,1440}.png` e regra axe `color-contrast`. |
| Média · responsividade e teclado | Em 390 px, a legenda de Gestão do ponto tinha faixa com rolagem horizontal sem destino por teclado. | A legenda quebra em linhas e mantém as situações visíveis, com rolagem localizada na matriz de ponto abaixo. | `ponto_geral-{marcell,noite}-390.png`, regra axe `scrollable-region-focusable` e teste da troca de obra. |
| Média · semântica | Os itens do Modo TV perderam a relação programática entre termo e valor porque `role="region"` sobrescrevia a lista de descrições. | Restaurada a semântica nativa do `dl`. | `tv-{marcell,noite}-1440.png` e regra axe `dlitem`. |
| Média · alinhamento | Em Compras a 1440 px, os campos da barra mediam 36 px e as ações 32 px. A borda inferior coincidia, mas a superior variava 4 px. Duas regras legadas de altura incidiam sobre os controles da base. | Os campos comuns usam a receita compartilhada de densidade. Os sete controles medidos em desktop ficaram com 32 px no mesmo eixo em Preciso e Noite. | Teste de Compras em `layout-antes.log`, reteste de alinhamento e posições dos controles na matriz final. |
| Média · contraste | No portal legado publicado, marca, dados de avanço e cronograma usavam cores fixas ou pares inadequados de superfície e texto. O menor contraste medido foi 1,03:1 no Noite. | Cabeçalho, apresentação da obra e indicadores usam superfícies e texto semânticos. Valores regulares estão em cor neutra e o monograma acompanha o tratamento já usado no ERP no tema Noite. | Antes em `legado/cliente-legado-publicado-*`. Depois em `monograma/cliente-legado-publicado-*`. O caso publicado usa a implementação local do servidor com obra de teste. |

A crítica de interface se concentrou nos defeitos reproduzidos, no contexto visual e nos fluxos afetados. Os principais padrões preservados foram a hierarquia de ações, as receitas da área de trabalho e a rolagem localizada das matrizes. O detector do Impeccable foi executado nos quatro arquivos JSX alterados. As ocorrências remanescentes estão em `impeccable-final.json`.

## Reprodução local

1. Execute `npm run build:local` e inicie `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4482 --strictPort`.
2. Rode `node tests/visual/audit-workspace.mjs artifacts/auditoria-ui-local`. Acrescente IDs de abas depois do diretório para limitar o recorte. O script bloqueia tráfego externo e intercepta as APIs. `MARCELL_UI_PORT` permite usar outra porta local.
3. Rode `node node_modules/@playwright/test/cli.js test --config tests/visual/playwright.config.mjs` para os fluxos de atalho e aceite.
4. Rode `node node_modules/@playwright/test/cli.js test --config playwright.client-portal.config.mjs` para testar o portal com PGlite e dados semeados. O ambiente de teste é descartável.
5. Execute lint, arquitetura, tipos, build local e os testes de comportamento do módulo. Já existiam verificadores de tokens, submenus e contratos, acionados por `npm run design:check`.

O [inventário detalhado](coverage.md) indica o perfil, o estado e as larguras de cada medição. O axe cobre regras automatizáveis de [WCAG 2.2](https://www.w3.org/TR/WCAG22/) no DOM atual. As verificações manuais se concentram em teclado, rótulos, responsividade e continuidade nos fluxos testados.

## Integrações e DRE

O resumo do DRE usa os mesmos nomes de obras, cálculos, valores, período e comando de navegação. O teste do fluxo confirmou a preservação do recorte e a ausência de gravações ao consultar a obra. O aceite usa a mesma consulta e confirmação quando o código é válido. Fragmento malformado termina na página pública sem chamar a API. Nenhum fato de estoque, compromisso, custo reconhecido ou pagamento é gerado pelas correções.

## Falhas técnicas e limites

- A suíte Vitest completa registrou 5.900 testes aprovados, 25 pulados e 7 falhas. Ela começou na linha de base e alcançou o teste do manual durante a edição. Após gerar o manual, esse teste passou. O reteste dos sete arquivos registrou 31 aprovados e reproduziu as seis falhas restantes. Os logs são `artifacts/ui-ux-baseline-vitest-20261202.log` e `vitest-reteste.log`.
- O cenário de locações na projeção empresarial esperava receita de R$ 180 e repasse de R$ 80. A fixture retornou zero nesses dois campos. Os demais casos de reteste envolvem a versão de projeção e a invalidação de snapshots, o bloqueio do salvamento após fechamento, o comando de adiantamento e o rateio do desconto sindical. São verificações de negócio e persistência fora da correção de interface. A execução com dados fictícios não estabelece o impacto nos saldos reais.
- Os testes de perfis de Equipes usavam a busca antes de o shell terminar de carregar e o botão antigo Detalhes. Foram ajustados para esperar a área de trabalho e exercer Consultar e o menu atual. Engenharia, RH e Administrador passaram em desktop e celular. As permissões continuam exercitadas com a projeção do perfil de teste.
- A prévia de link legado retorna 404 de propósito para exercitar o estado indisponível. A entrada sem sessão do portal usa 401, conforme o contrato. Os estados auditados estão na matriz de cobertura.
- Os 143 apontamentos mecânicos do Impeccable abrangem principalmente literais de cor e tipografia em trechos legados e relatórios. O registro associa cada apontamento ao arquivo e à linha. O trabalho verificou os recortes corrigidos e manteve Inter, fonte oficial da interface.

## Verificações concluídas

| Verificação | Resultado | Evidência |
| --- | --- | --- |
| Lint, design e manual | Aprovados. Manual gerado com 156 guias. | `lint-entrega.log` |
| Arquitetura e tipos | Aprovados. 1.994 módulos e 7.375 dependências analisados. | `npm run architecture:check` e `npm run typecheck` |
| Compilação local | Aprovada. Vite registrou a externalização de `fs` porque o ExcelJS também inclui APIs de Node. | `build-monograma.log` |
| Navegador, regressões adicionadas | 8 aprovados na versão corrigida. A verificação do atalho e a do fragmento malformado falharam nas duas provas na linha de base. | `regressao-antes.log`, `tests/visual/navigation-acceptance.spec.js` |
| Navegador, fluxos existentes | 17 em navegação, Licenciamento, ponto, busca do Orçamento e texto ampliado. 5 em continuidade. 6 de perfis. 2 de cotação. 12 em alinhamento, DRE anual e exportação. | `fluxos.log`, `contexto`, `perfis-reteste.log`, `complementar.log`, `layout-validado.log` |
| Portal do Cliente | 8 testes aprovados, incluindo abertura direta das 13 páginas por obra em 390 e 1440 px. | `portal-report.json` |
| Varredura de abertura | 368 combinações no ERP e nas entradas públicas, com 304 aplicações do axe. O Portal do Cliente acrescentou 26 combinações, todas com axe. Os resultados medidos ficaram sem violações automatizadas ou rolagem horizontal da página. 401 e 404 foram respostas deliberadas dos cenários de erro. | `validado/matrix.json`, `portal-report.json` e `monograma/matrix.json` para o reteste visual do portal legado |
| Testes unitários direcionados | 29 aprovados em ajuda, navegação, temas e acesso por aba. | Vitest nos quatro arquivos correspondentes |
| Zoom real de 200% | 10 cenários aprovados no Chromium, nos temas Preciso e Noite. | `zoom/matrix.json` e capturas |

Uma execução auxiliar no servidor Vite de desenvolvimento expirou ao aguardar a área de trabalho em Compras. O teste passou em desktop e celular na prévia compilada, usada para as medições finais.

## Validação complementar na prévia local

Os seis testes antigos voltaram a falhar na execução direcionada, com 27 aprovados nos mesmos arquivos. A investigação executou as verificações a seguir com dados fictícios. As regras e os testes financeiros de produção foram preservados.

| Falhas reproduzidas | O que foi verificado | Evidência |
| --- | --- | --- |
| Uma sobre receita e repasse de locações | A expectativa anterior calculava R$ 180 brutos e R$ 10 de desconto a partir de locações encerradas. O [reconhecimento atual](../../server/company-dre-rental-receipts.js) usa baixas confirmadas e eventos conciliados elegíveis. No ensaio com as mesmas locações, os contratos encerrados e as faturas sem baixa geraram R$ 0 de receita de locação. Com baixas de R$ 90 e R$ 80, a receita foi R$ 170, o repasse foi R$ 80 e o total líquido, incluindo R$ 1.000 da obra, foi R$ 1.170. | `prova-locacoes-dre.json` |
| Duas sobre adiantamento e desconto sindical | Os testes procuram as expressões diretamente na tela. [FolhaView](../../src/domains/ponto/components/FolhaView.jsx) chama [payrollRowCalculator](../../src/domains/ponto/payroll-rows.js), que aplica desconto por período, rateio de adiantamento, desconto sindical e rateio por obra. Passaram os testes comportamentais existentes da Folha, de alocação e de desconto sindical. | `diagnostico-negocio.log` e execução de 47 testes direcionados |
| Duas sobre a versão da projeção | Os testes procuram a expressão anterior em `api/data.js`. A rota hoje compara a versão e a revisão de origem em `projectionIsCurrent`. Em PGlite, alterei apenas a versão da projeção aberta de teste e inseri um valor sentinela no cache. A consulta refez a projeção de R$ 150 e substituiu o cache antigo. | `provas-diagnostico-api.log` |
| Uma sobre salvamento completo após fechamento | O teste de texto procura uma chamada antiga. O handler atual rejeitou o salvamento de snapshot completo com HTTP 409 e código `CLOSED_DRE_GRANULAR_REQUIRED` tanto no período fechado quanto após reabertura. A fotografia persistida em PGlite ficou idêntica nos dois casos. | `provas-diagnostico-api.log` |

As provas da API rodaram em uma cópia descartável da suíte [financial-closing-read.api](../../server/financial-closing-read.api.test.js), reaproveitando o handler e a infraestrutura PGlite. Os resultados explicam as falhas locais e a divergência dos testes estáticos. O efeito em dados reais exige conferência das fontes e lançamentos da empresa.

O PDF contábil passou em desktop e celular. As duas exportações geraram quatro páginas A4 em paisagem. O PDF da Folha, exercitado em 1440 × 900 com 41 funcionários fictícios, gerou quatro páginas A3 em paisagem. O teste conferiu a marca d'água, a ausência da assinatura antiga, a largura das células, a persistência dos ajustes na sessão local e a chamada de impressão. O primeiro ensaio da Folha expirou quando o teste enviou o atalho antes de a área autenticada carregar. A cópia descartável passou ao aguardar a área de trabalho antes do atalho. A evidência está em `pdf-folha-reteste.log` e `pdf-folha-complementar/mrc-folha-a3-teste.pdf`.

## Correção das verificações

- [Locações no DRE](../../src/dre-projection.test.js). O teste compara faturas sem baixa com baixas confirmadas. Confere receita líquida de R$ 170, custo de repasse de R$ 80 e R$ 1.170 de receita líquida total no cenário de teste.
- [Folha](../../src/domains/ponto/components/FolhaView.test.jsx). O teste renderiza a quinzena de um funcionário que trabalhou em duas obras. O bruto de R$ 300 resulta em líquido de R$ 240 após R$ 40 de adiantamento e R$ 20 de desconto sindical. A consulta de cada obra mostra R$ 120. Um adiantamento de outro ciclo faz parte do cenário.
- [API de DRE](../../server/financial-closing-read.api.test.js). A checagem de versões usa PGlite e verifica a atualização da projeção aberta com a mesma revisão de origem. A proteção de salvamento completo usa dois casos, fechamento e reabertura, ambos com HTTP 409 e comparação do estado persistido.
- [PDF](../../e2e/pdf-mrc.spec.js). O teste espera a área autenticada antes de usar a busca por teclado. Os PDFs gerados ficam no diretório da execução do Playwright.

Os 54 testes direcionados passaram. O comando `npm test -- --maxWorkers 8` concluiu com 5.909 testes aprovados, 25 pulados e zero falhas em 4 min 19 s. O relatório da execução está em `vitest-completo-corrigido.log`. O lint, incluindo design e manual, também passou. As alterações ficaram nas verificações de teste e na documentação.

A prova A4 inicialmente expirou ao abrir a página de teste no Vite de desenvolvimento e passou em um servidor HTTP auxiliar. O teste permanente agora usa a prévia compilada e serve a página de teste, os módulos reais, as fontes e a marca pelo próprio Playwright. Folha A3 e relatório A4 passaram juntos no projeto `pdf-mrc`. Os arquivos em `pdf-final` têm quatro páginas A3 em paisagem e duas páginas A4 em retrato, respectivamente.

## Reteste de fluxos na prévia compilada

| Verificação | Resultado | Evidência |
| --- | --- | --- |
| Recuperação e salvamento | 56 aprovados em desktop e celular. Incluem restauração de rascunho, resposta perdida, conflito, renovação de sessão e alteração de perfil. | `fluxos-finais.log`, projetos `pilot-recovery-desktop` e `pilot-recovery-mobile` |
| Isolamento por empresa | 6 aprovados em desktop e celular com dados semeados e API interceptada. | `fluxos-finais.log`, projetos `company-isolation-desktop` e `company-isolation-mobile` |
| Tabela e quadro | 6 aprovados em desktop e celular. A primeira rodada reproduziu duas falhas de teste no Financeiro por seletores de controles movidos. O teste atualizado usa a área de planejamento e o painel Filtros. Confere prazos, saldos, contagem e preferências após recarga. | `filas-finais`, projetos `queue-views-desktop` e `queue-views-mobile` |
| Navegação complementar | 11 aprovados e 1 pulado. O cenário de chat em paisagem é exclusivo de celular e passou nesse projeto. A seleção também conferiu acesso, mudança de senha e atalhos da DRE. | `navegacao-final.log` |

A rodada conjunta final de PDF, recuperação, isolamento e filas teve 70 aprovados e zero falhas em 2 min 54 s, registrada em `aceite-final.log`. Lint, design e manual passaram novamente em `lint-aceite-final.log`.

```powershell
$env:PLAYWRIGHT_PORT='4490'
node node_modules/@playwright/test/cli.js test --project pdf-mrc --project pilot-recovery-desktop --project pilot-recovery-mobile --project company-isolation-desktop --project company-isolation-mobile --project queue-views-desktop --project queue-views-mobile --workers 4 --output artifacts/auditoria-ui-20261202/aceite-final
```

As provas de navegação, filas, recuperação e PDF usam dados fictícios e interceptação de API. As alterações desta etapa ficaram em testes e documentação. A revisão da ajuda confirmou que os controles e os passos do operador continuam os mesmos, sem necessidade de nova geração do manual. Nenhum dado financeiro de operação foi gravado.

## Limites da validação

- Os 83 destinos web inventariados renderizaram com dados de teste. A matriz registra o estado e o perfil efetivamente exercitados. Combinações adicionais de estados, tamanhos e permissões seguem com a cobertura indicada no inventário.
- As 25 provas Vitest puladas da suíte completa dependem de PostgreSQL descartável com `PONTO_PG_URL`, indisponível no ambiente desta execução.
- Integrações reais, hardware de ponto e impressão física exigem ambiente, credenciais ou equipamento próprio. A auditoria confirmou os PDFs gerados e os fluxos explicitados nas tabelas.

## Skills no checkout

UI/UX Pro Max, Web Design Guidelines e Vercel React Best Practices foram instaladas para Codex em `.agents/skills`. Impeccable e shadcn foram usadas a partir das instalações do ambiente. A [MARCELL UI/UX Guardian](../../.agents/skills/marcell-ui-ux-guardian/SKILL.md) versiona o roteiro do projeto. A dependência `@axe-core/playwright` é usada somente nos testes.

Para preparar outro checkout Codex, execute os comandos na raiz do projeto.

```powershell
npx --yes skills@latest add nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max --agent codex --yes
npx --yes skills@latest add vercel-labs/agent-skills --skill web-design-guidelines --skill vercel-react-best-practices --agent codex --yes
node node_modules/@playwright/test/cli.js install chromium
```

## Ampliação da cobertura de subfluxos

A revisão de [subfluxos por tela](subfluxos.md) documenta 205 testes aprovados no navegador, um caso exclusivo de celular pulado no desktop e o tratamento dos alertas do Impeccable. Em Compras, foi corrigido o retorno da análise para a ficha rápida da solicitação. Os testes reproduziram a perda da ficha em desktop e celular antes do ajuste e confirmaram a restauração da busca, da paginação, da rolagem e do foco após o ajuste. A ajuda de Compras foi revisada e o manual de 156 guias foi regenerado.

A rodada também corrigiu o plural do prazo de Compras, a mensagem e a rolagem na Gestão do Ponto, as entradas sem obra em Licenciamento, Avanço físico e Diário, e o contraste dos textos de apoio do Modo TV. A varredura cobriu 260 combinações das 65 abas sem cadastros operacionais e 40 combinações com cadastros nas áreas alteradas. A prova final acrescentou 20 retestes de fluxo e seis combinações do Modo TV com imagens claras e escuras. [Resultados por tela e limites](subfluxos.md)

O build de aceite revalidou as 368 combinações de abertura do ERP e das entradas públicas, sem falhas de abertura, rolagem horizontal indevida ou violações automatizadas. O coletor registrou oito ocorrências de console correspondentes às respostas deliberadas 401 do portal sem sessão e 404 do link legado indisponível. Lint, design e manual passaram. A primeira rodada Vitest coincidiu com a geração do manual após a atualização da ajuda de tela cheia. O reteste da ajuda passou após a geração e a suíte completa foi repetida no estado estabilizado com 5.909 aprovados, 25 pulados e zero falhas. [Varredura final](../../artifacts/auditoria-ui-20261202/matriz-final-ampliada/matrix.json) · [Vitest final](../../artifacts/auditoria-ui-20261202/vitest-completo-aceite-ampliado.log)

O Portal do Cliente passou nos oito testes com PGlite e dados semeados, incluindo as 26 aberturas diretas das 13 páginas por obra. A subida inicial excedeu a janela de 60 segundos. O reteste começou com o servidor descartável em escuta e terminou em 2 min 25 s. O Vite de desenvolvimento registrou avisos sobre a importação do monograma em `public`. A prévia final do ERP está em `http://127.0.0.1:4494/`. [Portal do Cliente](../../artifacts/auditoria-ui-20261202/portal-recuperado-report.json) · [Lint final](../../artifacts/auditoria-ui-20261202/lint-aceite-ampliado.log)
