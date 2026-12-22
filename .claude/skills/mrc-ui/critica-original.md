# Crítica do design system MARCELL

22 de dez. de 2026 · @Hygor

## Resumo executivo

O design system MARCELL recebe **24 de 40** na escala de Nielsen do Impeccable. A base é sólida: tokens semânticos, contraste de texto acima de 4,5:1 nos 7 temas e nenhuma violação do axe em 138 combinações de componente, tema e largura. O que derruba a nota é a **consistência**. Há três APIs de botão, duas famílias de CSS para o mesmo botão, três valores de raio e 875 `!important`. Além disso, o catálogo do Storybook não aplica tema nenhum.

**As 5 falhas que o usuário mais sente**

1. **O rótulo do botão quebra no meio da palavra** em espaço estreito (“Co / nfe / rir”). A causa é `overflow-wrap: anywhere` no contrato do botão.
2. **O Storybook não mostra os temas MARCELL.** O decorator só marca `data-theme` e não grava os tokens. Toda revisão visual feita nele avalia uma tela que não existe no app.
3. **Botão carregando parece desabilitado.** Os dois ficam cinza, com opacidade de 56%. O usuário não sabe se o clique pegou.
4. **O select no celular usa fonte de 13 px.** Abaixo de 16 px, o iPhone dá zoom na tela ao tocar no campo.
5. **A tela de erro é idêntica à tela vazia.** As duas usam a mesma caixa tracejada cinza, e só o leitor de tela distingue as duas.

**As melhorias de maior retorno**

- Corrigir o contrato do botão: sem quebra no meio da palavra, carregamento com a cor do papel e um aviso quando a variante não existe.
- Pôr o `ThemeProvider` no Storybook e fotografar Preciso, Noite e Vidro a cada PR.
- Unificar o botão numa única API, com `@layer` no CSS para aposentar os `!important`.
- Subir os rótulos de controle para 14 px no desktop, o padrão de shadcn/ui, Carbon e Material 3.
- Reduzir os 7 temas para os 3 que de fato se usam e se testam.

## Método e escopo

A análise usou o código da `main` do repositório `hygorlp-dot/hygor` em 22/12/2026 (commit `bf49f7e`) e o artefato do design system MARCELL. O código é a fonte da verdade, porque o artefato está desatualizado (ver Documentação).

- **Impeccable `critique`, v4.13.20.** Avaliação A (revisão de design) feita à mão. Avaliação B (detector `impeccable detect --json`) rodou em `src/design-system`, `src/client-portal`, `src/features` e `src/domains/compras`. O método pede dois subagentes isolados; aqui as duas avaliações rodaram no mesmo contexto. Por isso a crítica é **degradada** no sentido do Impeccable: a revisão viu o resultado do detector só depois de concluída.
- **Navegador.** O Storybook foi compilado e fotografado no Chromium com Playwright: 23 histórias, nos temas Preciso, Noite e Vidro, em 1440 px e 390 px. O axe rodou em cada combinação e as alturas, fontes e raios de cada controle foram medidos.
- **Contraste.** Os pares de cor dos 7 temas foram calculados direto do `themeRegistry.js`, com a transparência composta sobre a superfície.
- **UI UX Pro Max.** Consultas às diretrizes de UX sobre botões, estados de carregamento, alvo de toque, fonte no celular, estado de erro e cor como único sinal. O gerador de design system do UI UX Pro Max, para um ERP de obras, recomenda “App Shell com barra lateral, tabela filtrável e painel de detalhe” em estilo suíço minimalista, que é o rumo que o MARCELL já segue.
- **Referências externas.** O botão e os controles foram comparados com shadcn/ui, Carbon (IBM), Material Design 3 e Primer (GitHub). Os links estão em Fontes.

Ficou de fora: telas do ERP com login real, impressão e PDF, e os temas Cristal, Operacional, Claro e Plataforma no navegador. O contraste desses quatro foi conferido só por cálculo.

## Pontuação por heurística

Na escala do Impeccable, que vai de 0 a 4 por heurística, o MARCELL soma **24/40**: aceitável, com dívida de consistência. A maioria das interfaces reais fica entre 20 e 32. A coluna “Próximo ponto” diz quais achados, se corrigidos, sobem a nota daquela heurística.

| # | Heurística | Nota | Problema principal | Próximo ponto |
| --- | --- | --- | --- | --- |
| 4 | Consistência e padrões | 1 | Três APIs de botão, dois CSS, raio de 6, 8 ou 0 px, 875 `!important` | F3, F9, F10 → 2 |
| 1 | Visibilidade do estado do sistema | 2 | Carregando parece desabilitado; erro parece vazio | F4, F5 → 3 |
| 8 | Estética e minimalismo | 2 | Escala de tipos comprimida (12 a 22 px); botão discreto sem afordance | F8, F14 → 3 |
| 9 | Recuperação de erros | 2 | Estado de erro sem cor nem ícone de erro | F5 → 3 |
| 10 | Ajuda e documentação | 2 | Storybook sem tema; artefato com metade dos componentes | F2, F18 → 3 |
| 2 | Correspondência com o mundo real | 3 | Textos em português do domínio, bons; 13 apelidos de variante confundem quem programa | F3 → 4 |
| 3 | Controle e liberdade | 3 | ConfirmDialog e Drawer cobrem; falta um destrutivo cheio para confirmar | F15 → 4 |
| 5 | Prevenção de erros | 3 | Papel destrutivo existe; desabilitado sem explicação | F16 → 4 |
| 6 | Reconhecer em vez de lembrar | 3 | Rótulos sempre visíveis; faltam Tooltip e ícone em alertas | F17, F21 → 4 |
| 7 | Flexibilidade e eficiência | 3 | Três densidades e contexto de obra; o tamanho `sm` não muda nada | F22 → 4 |
|  | **Total** | **24/40** |  |  |

**Carga cognitiva:** baixa. O catálogo agrupa bem e mantém uma ação principal por tela. A única falha do checklist é a hierarquia visual fraca, que vem da escala de tipos comprimida (F8).

**Especificidade do design:** o sistema é coerente, mas pouco autoral. Inter, azul-marinho e raio de 6 px são a combinação padrão de qualquer SaaS. O dourado da marca aparece só no botão principal do tema Noite. O detector do Impeccable marcou a Inter como “fonte batida” 4 vezes nas telas.

## Fundamentos

O texto tem contraste folgado em todos os temas. Os problemas dos fundamentos são três: a escala de tipos está comprimida demais, há várias fontes de verdade para o mesmo token e existem mais temas do que a equipe consegue testar.

### Cor, temas e contraste

Razão de contraste calculada sobre o cartão ou a página de cada tema. Pela WCAG, texto pede 4,5:1 e borda de campo pede 3:1.

| Tema | Texto secundário | Texto mudo | Borda do campo | Borda do cartão | Anel de foco |
| --- | --- | --- | --- | --- | --- |
| Preciso (marcell) | 7,11 | 5,72 | 3,39 | 1,30 | 5,59 |
| Noite | 10,02 | 7,96 | 4,27 | 1,51 | 11,68 |
| Vidro (portal) | 10,05 | 9,45 | 3,48 | **1,05** | 6,41 |
| Cristal | 9,16 | 8,26 | 3,60 | 1,31 | 6,37 |
| Operacional | 9,15 | 6,21 | 3,35 | 1,41 | 5,89 |
| Claro (saas) | 6,32 | 4,71 | **3,04** | 1,32 | 6,13 |
| Plataforma | 6,20 | 5,10 | 3,24 | 1,30 | 5,39 |

- **F11 · P2. No Vidro, a borda do cartão some.** A `--arcd-border-default` é branca com 78% de opacidade sobre um cartão quase branco, e dá 1,05:1. No catálogo, as linhas divisórias do Vidro quase não aparecem. No mesmo tema, texto secundário e texto mudo têm o mesmo valor (`#2c414e`), então o terceiro nível de texto não existe. **Correção:** borda do cartão escura e translúcida, a 12–16% do azul-marinho, e um texto mudo próprio.
- **F12 · P2. Temas demais.** São 7 temas habilitados, e o `AGENTS.md` manda conferir só o Preciso e o Noite. Os outros cinco mudam sem que ninguém olhe; o Claro já está no limite de 3:1 na borda do campo. **Correção:** manter Preciso, Noite e Vidro (o do portal), mais o contexto de obra, e desligar os outros com `enabled:false`.
- **F13 · P2. Cor em dois lugares.** Os temas vivem no `themeRegistry.js` (JS) e também em `noite.css`, `marcell.css` e outros arquivos CSS. O detector do Impeccable achou 6 cores literais no design system fora da paleta do `DESIGN.md`: 5 em `noite.css` e 1 em `marcell.css`. O `[data-context="field"]` grava hex dentro do arquivo de densidade. **Correção:** uma única fonte (o registro) e CSS só com `var()`.

### Tipografia

- **F8 · P2. Escala comprimida.** Os tamanhos da interface são 12, 13, 14, 15, 18 e 22 px, um passo médio de cerca de 7%. Na densidade compacta do desktop, corpo, rótulo e controle viram 12 px. Título de seção (15 px) e título de cartão (14 px) se distinguem só pelo peso. O UI UX Pro Max pede escala modular consistente. shadcn/ui, Carbon e Material 3 usam 14 px nos rótulos de botão. **Correção:** piso de 13 px para corpo e 14 px para controles no desktop, e títulos numa razão de 1,2 (14, 17, 20, 24).
- **Duas escalas paralelas.** `--arcd-font-size-xs…xl` e `--arcd-type-*` convivem. Fica uma só, a `--arcd-type-*`, que é a semântica.
- **F6 · P1. Fonte de 13 px no select do celular.** O token `--arcd-type-mobile-compact-select` vale 0,8125rem, e o select mediu 13 px em 390 px. No iPhone, um campo com fonte menor que 16 px dá zoom na página ao receber foco. **Correção:** 16 px em todo campo de toque; o input já usa isso.

### Raio, espaço, sombra e movimento

- **F9 · P2. Três raios para o mesmo controle.** O `radius.css` diz 0,5rem (8 px), o `themeRegistry` sobrescreve para 0,375rem (6 px) e o botão traz 6 px como reserva. TabRow e cabeçalho ordenável da tabela têm raio 0. Com o tema aplicado, os controles saem com 6 px; sem tema, com 8 px. **Correção:** um valor em um lugar só.
- **F10 · P2. Guerra de especificidade.** São 463 `!important` nos 42 arquivos CSS do design system e mais 412 no `index.css`. `kpi-strip.css` tem 94, `noite.css` 81 e `marcell-workspaces.css` 69. O contrato do botão já precisa de uma “ponte” com `!important` para vencer a tipografia antiga. **Correção:** camadas `@layer` (reset, tokens, componentes, temas, legado) e remoção progressiva dos `!important`.
- **Bom:** o espaçamento segue a escala `--arcd-space-*`. O movimento é curto (120 ms) e respeita `prefers-reduced-motion`. O foco aparece com contorno de 2 px afastado 3 px.

## Componentes, ponto a ponto

O botão concentra os achados mais graves. Os campos estão bons no desktop e precisam de ajuste no toque. Faltam primitivos que as bibliotecas de referência têm.

### Botão (`Button`, `mrc-button`)

- **F1 · P1. O rótulo quebra no meio da palavra.** Em 390 px, dentro de uma coluna estreita, “Conferir registro” virou “Co / nfe / rir / reg / istr / o”, e o botão chegou a 99 px de altura. A causa está na linha 2 de `button-contract.css`: `white-space:normal; overflow-wrap:anywhere; min-width:0`. **Correção:** `overflow-wrap:normal` e `white-space:nowrap` no tamanho padrão, como faz o shadcn/ui. Onde o texto precisa caber, o rótulo fica em duas linhas inteiras com `text-wrap:balance`, nunca cortado por letra.
- **F3 · P1. Três APIs e dois CSS para um botão.** Existem `components/ui/button.jsx`, `design-system/primitives/Button.jsx` e a classe legada `arcd-btn`. Além do contrato `mrc-button`, `primitives/styles.css` ainda define `.arcd-button` com peso 600, `line-height:1` e `--arcd-radius-md`. O `button-contract.js` aceita 13 nomes de variante e os reduz a 4 papéis sem avisar: `success`, `info` e `dark` viram azul-marinho primário, `warning` vira secundário e um nome desconhecido vira primário. **Correção:** um único `Button`, migração automática (codemod) dos apelidos e um `console.warn` em desenvolvimento para variante desconhecida.
- **F4 · P1. Carregando parece desabilitado.** Com `loading`, o botão recebe `disabled` e cai para 56% de opacidade, igual ao desabilitado. Ao lado, “Salvando…” e “Salvar conferência” (desabilitado) ficam idênticos, e o foco sai do botão. O Primer mantém a aparência, usa `aria-disabled` e preserva o foco. **Correção:** carregando com a cor do papel, spinner, `aria-disabled` e foco mantido; o clique continua bloqueado.
- **F14 · P2. O botão discreto não parece clicável.** O papel `quiet` é texto secundário de 12 px, sem borda nem sublinhado. No catálogo, a linha “quiet” se lê como texto solto. **Correção:** cor do texto principal, peso 500 e uso restrito a barras de ferramentas e ações de linha.
- **F15 · P3. Falta um destrutivo cheio.** O destrutivo é só contorno vermelho. Para a confirmação final de algo irreversível, shadcn/ui e Carbon usam fundo vermelho. **Correção:** uma variante `danger` cheia, usada só no `ConfirmDialog`.
- **F16 · P2. Desabilitado sem explicação.** A 56% de opacidade, o rótulo branco sobre azul claro fica difícil de ler no Vidro, e não há Tooltip para dizer o motivo. O Primer tem o estado “inativo”: parece desabilitado, mas mantém contraste acessível e pode abrir uma explicação.
- **F22 · P2. O tamanho `sm` não muda nada.** Na densidade compacta do desktop, `--arcd-button-height-sm` recebe o mesmo valor de `--arcd-control-height` (32 px). Fora do app, os dois medem 36 px.
- **Bom:** 44 px de altura no celular, foco visível, `aria-busy`, `asChild` via Radix Slot e spinner parado com movimento reduzido.

*Image: Botões com o rótulo "Conferir registro" quebrado letra a letra, em 390 px, tema Preciso*

F1 no catálogo “Padrões de trabalho” do Storybook, tema Preciso, 390 px: o mesmo rótulo quebra em até cinco linhas nas três APIs de botão.

### Campos (`Input`, `Select`, `Textarea`, `Field`)

- Borda do campo com contraste de 3:1 ou mais em todos os temas, por usar `--arcd-border-strong`. Erro com texto e `aria-invalid`. Altura de 44 px e fonte de 16 px no input do celular.
- **F6 · P1** (ver Fundamentos): o select do celular fica em 13 px.
- **F7 · P2. Alvos pequenos no toque.** A busca da `DataTable` tem 36 px no celular, o botão de ordenação do cabeçalho tem 24 px e a `TabRow` tem 32 px. **Correção:** `--arcd-touch-target` (44 px) abaixo de 768 px, como já vale para botões e campos.

### Feedback (`EmptyState`, `ErrorState`, `LoadingState`, alertas)

- **F5 · P2. Erro igual a vazio.** O `ErrorState` usa `role="alert"`, o que é correto para leitor de tela, mas na tela é a mesma caixa tracejada cinza do `EmptyState`. O UI UX Pro Max classifica como grave o erro sinalizado de um jeito só. **Correção:** borda e fundo do tom de perigo, mais um ícone de alerta.
- **F21 · P3. Alerta sem ícone.** O aviso “Vencimento pendente” só tem cor e texto. O texto basta para entender, mas um ícone acelera a leitura de quem passa os olhos.
- **Bom:** `LoadingState` com `role="status"` e `aria-busy`; os textos dizem o que fazer (“Altere a situação ou limpe a busca”) e preservam o preenchimento.

### Dados e navegação (`DataTable`, `MobileRecordCard`, `TabRow`)

- A tabela vira cartões no celular e tem as variações em linhas (`layout:"rows"`) e alinhamento numérico à direita. A ordenação é um botão de verdade.
- **TabRow fora do padrão.** Fonte de 14 px enquanto os botões usam 12–13 px, raio 0, 32 px no celular. Ela vive em `stories`, não em `primitives`, e não está no artefato.

### Primitivos que faltam (F17 · P2)

shadcn/ui, Radix, Carbon e Material 3 têm peças que o MARCELL ainda não tem como primitivo: **Tooltip**, **Toast** (notificação temporária), **Tabs** acessível, **Combobox** (seleção com busca), **DatePicker**, **Skeleton**, **Progress**, **Breadcrumb**, **SegmentedControl** e **ButtonGroup/SplitButton**. O `Popover` existe só em `components/ui`. Para um ERP, os três de maior retorno são Combobox (fornecedor, insumo, obra), Tooltip (explicar um desabilitado) e Toast (confirmar uma gravação sem modal).

## Comparação com as bibliotecas de referência

No botão, o MARCELL está alinhado em altura e foco, mas destoa das quatro referências em três pontos: rótulo menor (12–13 px contra 14 px), quebra de texto permitida e carregamento que desabilita.

| Critério | MARCELL hoje | shadcn/ui | Carbon (IBM) | Material 3 | Primer (GitHub) |
| --- | --- | --- | --- | --- | --- |
| Altura padrão | 32 px desktop compacto, 44 px celular | 36 px | 48 px (40 px ao lado de campos) | 40 dp | médio é o padrão preferido |
| Escada de tamanhos | sm, md, lg, icon (sm igual a md) | xs 24, sm 32, padrão 36, lg 40, mais 4 de ícone | xs 24, sm 32, md 40, lg 48, xl 64, 2xl 80 | por tipo de botão | small, medium, large |
| Rótulo | 12–13 px, peso 500 | 14 px, peso 500 | 14 px | 14 px (label large) | não conferido |
| Quebra do rótulo | quebra em qualquer letra | não quebra (`whitespace-nowrap`) | não conferido | não conferido | não conferido |
| Carregando | desabilita, 56% de opacidade, perde foco | não tem estado próprio | não conferido | não conferido | spinner, `aria-disabled`, mantém o foco |
| Desabilitado | 56% de opacidade | 50%, sem clique | não conferido | não conferido | separa desabilitado de inativo, este com contraste acessível |
| Destrutivo | contorno vermelho | fundo vermelho | não conferido | não conferido | variante `danger` |
| Grupo de botões | sem componente | sem componente | não misturar tamanhos; nunca dois de alta ênfase | não conferido | não conferido |

“Não conferido” quer dizer que a página da biblioteca não foi aberta para aquele critério.

**O que adotar de cada uma**

- **shadcn/ui:** `whitespace-nowrap` e `shrink-0` no rótulo; uma escada de tamanhos com altura fixa e um ícone para cada tamanho; `aria-invalid` estilizando a borda.
- **Carbon:** casar o tamanho do botão com o do campo ao lado (40 com 40) e a regra de nunca pôr dois botões de alta ênfase no mesmo grupo. O `AGENTS.md` já pede “uma ação principal por tela”; falta o componente que garante isso.
- **Primer:** separar “carregando” e “inativo” de “desabilitado”. O inativo mantém contraste e pode abrir uma explicação, útil no ERP para “Aprovar” sem permissão.
- **Material 3:** rótulo de 14 px e a variante tonal (fundo claro da cor do papel), que fica entre o primário e o secundário e cobre os “success” e “info” que hoje viram primário azul-marinho.

## Documentação e governança

A governança por código é forte: `design:check`, `check-ux-rules`, a linha de base do legado e o manual gerado da ajuda barram regressões no CI. O ponto fraco são as duas vitrines do sistema, o Storybook e o artefato, que não mostram o produto como ele é.

- **F2 · P1. O Storybook não aplica tema.** O decorator em `.storybook/preview.jsx` só grava `data-theme` no `<html>`. Quem aplica os tokens é o `ThemeProvider`, com `style.setProperty`. Resultado medido: página no fundo-padrão `#f3f0e9`, e o botão na fonte do próprio Storybook (Nunito Sans), não na Inter. Trocar o tema na barra não muda nada. **Correção:** envolver a história em `<ThemeProvider themeOverride={theme}>` e acrescentar um teste que falhe se `--arcd-surface-page` não mudar com o tema. As fotos deste relatório foram feitas injetando os tokens à mão.
- **F18 · P2. O artefato do design system está velho e pela metade.** Foi sincronizado em 16/12 a partir de `design/limpeza-residuos-visuais@2f21eea`; desde então a `main` recebeu o portal, a cotação e a conciliação. Ele tem 21 componentes; o código tem 43 entre primitivos, padrões e dados. Ficaram de fora TabRow, faixa de indicadores, RecordAction e RecordMore, WorkspaceCommandBar e WorkspaceNavigation, FilePicker, TaskDisclosure, WorkQueueBoard, paginação e menu de colunas. **Correção:** gerar o artefato a partir do Storybook já tematizado, por script, a cada merge na `main`.
- **F19 · P3. Deriva nas telas.** O detector do Impeccable achou, no portal, em `features` e em compras: 59 cores literais fora da paleta, 20 tamanhos de fonte fora da escala e 4 marcações de Inter como “fonte batida”. O `design:check` passa porque a linha de base congela o legado. **Correção:** meta trimestral de reduzir a linha de base, começando pelo portal, que o cliente vê.
- **Histórias sem estado.** O Button tem 4 histórias (padrão, carregando, desabilitado, perigo). Faltam secundário, discreto, ícone, tamanhos, rótulo longo e coluna estreita. Foi o caso da coluna estreita que revelou o F1.
- **Bom:** README em português com regras de uso, ajuda contextual com manual gerado e testes de contrato (`button-contract.test.jsx`, `touch-targets.test.js`).

## Plano de melhorias

São 21 achados: 5 de prioridade P1, 13 de P2 e 3 de P3, nenhum P0. Quatro dos P1 e cinco dos P2 são correções pequenas, que cabem em uma rodada e já levariam a nota de cerca de 24 para cerca de 28. Esforço: P = horas, M = alguns dias, G = uma ou mais semanas.

| ID | Prioridade | Achado | Correção | Esforço | Onde |
| --- | --- | --- | --- | --- | --- |
| F1 | P1 | Rótulo do botão quebra no meio da palavra | `overflow-wrap:normal`, `nowrap` no padrão, duas linhas inteiras quando precisar | P | `button-contract.css` |
| F2 | P1 | Storybook não aplica tema | `ThemeProvider` no decorator e teste de token | P | `.storybook/preview.jsx` |
| F4 | P1 | Carregando igual a desabilitado | Cor do papel, `aria-disabled`, foco mantido | P | `components/ui/button.jsx` |
| F6 | P1 | Select de 13 px no celular dá zoom | 16 px em todo campo de toque | P | `tokens/typography.css`, `density.css` |
| F3 | P1 | Três APIs e dois CSS de botão; 13 apelidos | Um `Button`, codemod, aviso de variante desconhecida | G | `primitives/`, `components/ui/` |
| F5 | P2 | Erro igual a vazio | Tom de perigo e ícone no `ErrorState` | P | `FeedbackState.jsx` |
| F7 | P2 | Alvos de 24–36 px no toque | 44 px abaixo de 768 px | P | `data/styles.css`, TabRow |
| F22 | P2 | Tamanho `sm` igual ao `md` | Escada fixa: 28, 32, 40 px | P | `density.css` |
| F9 | P2 | Raio em três lugares (6, 8, 0 px) | Um valor no registro | P | `radius.css`, `themeRegistry.js` |
| F11 | P2 | Borda invisível e texto mudo duplicado no Vidro | Borda translúcida escura e mudo próprio | P | `themeRegistry.js` (vidro) |
| F14 | P2 | Botão discreto sem afordance | Texto principal, peso 500, uso restrito | P | `button-contract.css` |
| F8 | P2 | Escala de tipos comprimida, 12 px no compacto | Piso de 13 e 14 px, títulos em razão de 1,2 | M | `typography.css`, `density.css` |
| F12 | P2 | 7 temas, 2 testados | Manter Preciso, Noite e Vidro | M | `themeRegistry.js` |
| F13 | P2 | Cor no JS e no CSS; 6 cores fora da paleta | Registro como fonte única | M | `themes/*.css` |
| F16 | P2 | Desabilitado sem motivo | Estado inativo e Tooltip | M | Button, novo Tooltip |
| F18 | P2 | Artefato de 16/12 com 21 de 43 componentes | Sincronizar por script a cada merge | M | artefato MARCELL |
| F10 | P2 | 875 `!important` | `@layer` e remoção progressiva | G | `src/design-system`, `index.css` |
| F17 | P2 | Faltam Combobox, Tooltip, Toast e outros | Começar por Combobox, Tooltip e Toast | G | `primitives/` |
| F15 | P3 | Falta destrutivo cheio | Variante `danger` só no `ConfirmDialog` | P | `button-contract.css` |
| F21 | P3 | Alerta sem ícone | Ícone por tom | P | alertas |
| F19 | P3 | 59 cores e 20 fontes fora da escala nas telas | Reduzir a linha de base por trimestre | G | portal, `features`, compras |

**Ordem sugerida**

1. **Rodada 1, horas:** F1, F4, F6, F2, F5, F7, F22, F9 e F11. São correções de CSS e de um decorator, cada uma com teste que falha antes.
2. **Rodada 2, dias:** F3, F14, F15 e F16 (fechar o botão), mais F8 e F12. Mexer na escala de tipos exige conferir as telas nos temas mantidos.
3. **Rodada 3, semanas:** F10, F13, F17, F18 e F19, em PRs pequenos, um arquivo CSS por vez.

Tudo segue as regras do `AGENTS.md`: ajuda e manual revisados, Preciso e Noite em 1440 px e 390 px, nota do Impeccable registrada no PR.

## Fontes

- [shadcn/ui, código do botão (new-york v4)](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/button.tsx)
- [Carbon, Button: estilo e tamanhos](https://carbondesignsystem.com/components/button/style)
- [Carbon v10, Button: uso e grupos](https://v10.carbondesignsystem.com/components/button/usage/)
- [Material Design 3, especificações de botão (resumo)](https://skills.sh/shelbeely/shelbeely-agent-skills/material-design-3-components)
- [Primer, Button](https://primer.style/components/button)
- [Primer, Button (estado inativo)](https://www.primer.style/react/Button)
- [Impeccable, crítica e detector](https://github.com/pbakaus/impeccable)
- [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)
