# Plano de teste da revisão de Obras

| Caso | Verificação |
| --- | --- |
| F01-H1 | Resumo inicial, foco por seta, ativação por Enter e campo Valor do contrato |
| F01-E1 | Um único painel ativo e largura da página sem rolagem horizontal |
| F02-H1 | Atualizações selecionada na primeira obra, Resumo inicial na segunda e restauração ao voltar |
| F02-E1 | Aba restaurada fica dentro da faixa em desktop de 1440 px e celular de 390 px |
| F03-H1 | Revisão do rótulo e da fonte dos dados em comparação com o guia público da Vobi |

Automação em e2e/plataforma-theme.spec.js, com APIs interceptadas e dados de demonstração. Evidência em artifacts/tema-plataforma/. A checagem semântica de abas e teclado é específica deste fluxo. Axe, perfis distintos e integrações externas estão fora da cobertura executada.

## Orçamento da obra

F04: entrar pela ficha da obra, abrir o rascunho e conferir o total. F05: recolher todas, abrir só a primeira etapa e abrir Colunas. Ambos verificados em desktop e celular no mesmo teste, com tema Plataforma. Ver [revisão e evidências](orcamento.md).
