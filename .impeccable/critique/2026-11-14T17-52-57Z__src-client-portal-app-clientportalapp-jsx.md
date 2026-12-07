---
target: Portal do cliente no computador e celular; interface amigável e fotos proporcionais
total_score: 28
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 1
target_identity: "file:C:\\dev\\repositorio-mrc\\src\\client-portal\\app\\ClientPortalApp.jsx"
target_fingerprint: "sha256:fc74a8e8a50bb8578255199edc9fb1773675b1b6afc6b3535b190c02441aa734"
target_path: "C:\\dev\\repositorio-mrc\\src\\client-portal\\app\\ClientPortalApp.jsx"
timestamp: 2026-11-14T17-52-57Z
slug: src-client-portal-app-clientportalapp-jsx
closed: true
---
Method: dual-agent (A: /root/portal_critique_design · B: /root/portal_critique_evidence)

# Crítica do Portal do Cliente MARCELL

Avaliação de 14/11/2026, em 1440×1000 e 390×844, com dados fictícios. Nota: **28/40 — boa base, com fragilidades relevantes na apresentação**. Nenhuma edição no app nesta crítica.

## Especificidade e impressão geral

As funções são próprias do acompanhamento de obras: diário, serviços, fotos, etapas, compras e notas fiscais vinculadas. Visualmente, o portal ainda se aproxima de um painel administrativo genérico. A primeira impressão prioriza cobrança e cartões financeiros antes da evolução concreta da obra. A principal oportunidade é responder primeiro “como está minha obra?” e depois apresentar a posição financeira com clareza, usando o mesmo padrão MARCELL.

## Heurísticas

| Heurística | Nota /4 | Evidência |
| --- | ---: | --- |
| Visibilidade do estado | 3 | Aba, datas e situação visíveis; expansão pouco evidente |
| Correspondência com o mundo real | 3 | Contexto de obra claro; termos financeiros exigem explicação |
| Controle e liberdade | 3 | Expansão reversível, foto fecha por Escape, ajuda preserva contexto |
| Consistência e padrões | 3 | Controles MARCELL coerentes; escala da galeria inconsistente |
| Prevenção de erros | 3 | Consulta distingue previsto, realizado e pago; grupo vazio gera dúvida |
| Reconhecimento sem memorização | 2 | Muitos destinos; ação de abrir detalhes pouco reconhecível |
| Flexibilidade e eficiência | 3 | Busca e filtros úteis; seletor móvel concentra muitas áreas |
| Estética e minimalismo | 2 | Limpeza de superfícies, mas foto gigante e hierarquia inicial inadequadas |
| Recuperação de erros | 3 | Mensagens orientadas e nova tentativa; falhas de rede não induzidas nesta revisão |
| Ajuda e documentação | 3 | Guia contextual completo; alguns tópicos genéricos de ERP |
| Total | 28/40 | Boa base |

## O que funciona

- Compras mantém itens, recebimento, nota e original próximos.
- O orçamento adapta tabelas a cartões no celular sem perder valores.
- Ajuda abre sem perder a compra expandida e o contexto da consulta.
- Nenhum overflow horizontal observado nos percursos revisados.

## Prioridades

1. **[P1] Escala e enquadramento das fotos.** Miniatura desktop 1176×882 px; móvel cerca de 123×92 px com meia linha vazia. A imagem fictícia é 3000×1019; 4:3 com cover corta aproximadamente 55% da extensão horizontal. O original não é deformado, mas seu recorte pode esconder informação. O diálogo desktop mostra a imagem a 598×203 px, menor que a miniatura. Corrigir a composição da galeria para limitar miniaturas no desktop, tratar um único item no celular e permitir ampliação útil preservando proporção. Origem: src/client-portal/styles/portal.css e pages/ClientPhotosPage.jsx. Comando recomendado: impeccable layout.
2. **[P2] Situação da obra abaixo da cobrança.** No celular, avanço físico começa perto de y=992, abaixo da primeira tela de 844 px. Trazer fase, avanço, previsão e última atualização ao primeiro bloco; manter vencimento e contrato na sequência. Somente apresentação, sem alterar cálculos. Origem: pages/ClientDashboard.jsx. Comando: impeccable layout.
3. **[P2] Expansão pouco evidente.** Diários e pedidos parecem estáticos. Inserir sinal reconhecível de abrir/recolher pelo padrão compartilhado e evitar relato duplicado no resumo e corpo quando idêntico. Origem: ClientPhotosPage.jsx, ClientPurchasesPage.jsx e estilos de disclosure. Comando: impeccable clarify.
4. **[P2] Leitura e linguagem financeira.** Cinco elementos small de 11,2 px: três em ClientContractSummary.jsx e dois em ClientDashboard.jsx. Destinos numerosos e termos como apropriação/custo reconhecido aumentam esforço. Aplicar a escala compartilhada de texto auxiliar, tornar clara a distinção entre medição contratual, avanço físico, custo e pagamento, e organizar destinos por necessidade. Comando: impeccable clarify/typeset.
5. **[P3] Grupo de notas vazio sem conclusão.** Mostrar uma mensagem de ausência ou ocultar “Notas sem pedido vinculado” quando não houver registros. Origem: ClientPurchasesPage.jsx. Comando: impeccable distill.

## Carga cognitiva e jornada

Carga moderada: muitos números antes da evolução física e mais de quatro opções de destino. Agrupamentos e detalhes progressivos ajudam; não há dependência crítica de memória entre pedido e documento. O login e a identificação da obra passam segurança. A chegada comunica cobrança antes de evolução. O diário aproxima da execução, mas a foto gigante interrompe o ritmo no computador. Compras encerra bem com documentos próximos; “Sem apropriação” precisa de explicação simples para não soar como irregularidade financeira.

## Personas

- Cliente leigo pelo celular: procura evolução e fotos, encontra primeiro valores e pode não perceber a expansão dos diários.
- Cliente conferindo cobrança: precisa distinguir os 40% contratuais dos 72% físicos do cenário fictício; não são indicadores equivalentes.
- Cliente com visão reduzida ou pouca familiaridade digital: texto auxiliar pequeno, miniatura móvel pequena e ausência de seta dificultam exploração.

## Evidência determinística e limites

CLI: zero ocorrências em src/client-portal. Navegador: cinco tiny-text únicos no início, repetidos nas duas larguras; um straggler de acabamento no diário móvel. Não houve pageerror autenticado. Os 401 iniciais de sessão deslogada são esperados. Controles móveis revisados mantiveram pelo menos 44px. Escape fechou a foto nos dois tamanhos.

As imagens são monogramas SVG fictícios. Isso comprova escala e corte, mas não permite aprovar retratos, fachadas ou detalhes fotográficos reais. Dados de elementos dentro de details fechado não representam elementos visíveis e não foram contados como defeito. A quebra de uma palavra isolada é acabamento, não bloqueio funcional.

## Observações menores

Pouca assinatura institucional no cabeçalho autenticado; manter o sistema existente em eventual reforço da marca. Campo de data exibiu dd/mm/yyyy no ambiente de teste. Unidade SC pode precisar ser explicada ao público leigo. Não há P0 observado.

## Questões para a próxima etapa

- Prioridade: fotos proporcionais / início orientado à evolução / clareza financeira.
- Escopo: três prioridades principais / cinco prioridades / somente galeria.

Fotos proporcionais e uma chegada orientada à evolução são a recomendação inicial; preservar todas as informações financeiras e regras existentes.
