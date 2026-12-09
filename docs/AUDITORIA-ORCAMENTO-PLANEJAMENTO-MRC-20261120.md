# Auditoria de Orçamento e Planejamento da MRC

Consulta de 20/11/2026 no ERP publicado, em uma sessão autenticada, no navegador nativo com largura de 783 px. O recorte foi MRC, com K1-10 como caso de rastreio e I-8 como verificação de cobertura. Nenhuma alteração de cadastro, preço, quantidade, data, compra ou aprovação foi submetida.

## K1-10

| Evidência | Resultado observado |
| --- | --- |
| Orçamento V1 | 273 itens, rascunho, R$ 903.112,06 com BDI |
| Orçamento V2, revisão R02 | 286 itens, rascunho, R$ 869.560,77 de custo direto, R$ 192.346,84 de BDI, R$ 1.061.907,61 de total parcial |
| Diferença de total entre versões | R$ 158.795,55, ou 17,58% sobre V1. A origem da diferença exige comparação linha a linha. |
| Conferência e auditoria técnica | 62 serviços a medir e 2 itens sem preço na tela de diagnóstico. A interface apresenta 75 ocorrências na conferência e 43 pendências no checklist técnico. Esses contadores não devem ser somados. |
| Planejamento | R$ 739.528,42 planejados, R$ 91.034,27 exibidos como Executado e 11% de evolução informada. A cobertura aparece como 100% e a faixa avisa que a base é um rascunho. |
| Linha de base e SPI | Nenhuma versão registrada. Preparar proposta está bloqueado até haver orçamento de controle aprovado e bloqueado. |
| Marcos e Curva A | Fonte explícita V1, com 15 insumos analíticos identificados. Planos dos itens A indisponíveis no estado observado. |
| DRE por obra, novembro de 2026 | R$ 0,00 no indicador Total de custos. O recorte consultado foi o mês completo em K1-10. |

O código local usa a mesma regra de seleção em Planejamento e Marcos e Curva A. A base ativa tem prioridade, seguida pela versão já vinculada ao plano e, por fim, pelo rascunho mais recente. O vínculo escolhido não deve migrar automaticamente só porque surgiu uma revisão. A interface do cronograma precisa informar a versão usada e facilitar a comparação com a revisão. A diferença entre o planejado do cronograma e o custo direto da R02 é de R$ 130.032,35. Esse comparativo não apura desvio real de custo.

O resumo do cronograma calcula Executado pela soma do custo de cada tarefa multiplicado pelo avanço informado. O percentual geral pondera avanço pela duração. Cobertura divide o total das tarefas pelo custo direto e limita o resultado a 100%. Nenhum desses indicadores comprova por si só medição aprovada, apropriação de todos os itens ou custo incorrido no razão. Não foi localizada evidência suficiente para reconciliar os R$ 91.034,27 como custo de novembro.

Em I-8, Marcos e Curva A mostrou ausência de orçamento e geração desabilitada. O seletor da tela de Planejamento abriu com K1-10 como única opção. O código local inclui obras com orçamento disponível ou plano já existente. A limitação merece revisão para obras em anteprojeto que precisem programar marcos preliminares.

## Prioridades de correção

1. Fechar os quantitativos da R02 com indicação de prancha, revisão, unidade e memória. Tratar primeiro as duplicidades e incompatibilidades já sinalizadas em armação, muros e impermeabilização. Fechar preços pendentes e conferir a composição do BDI e eventual remuneração contratual de administração.
2. Conciliar V1 e V2 por item e etapa, separando quantidade, preço, BDI e escopo. Mostrar a versão em uso no Planejamento e em Suprimentos. Revisar vínculos e tarefas afetadas antes de adotar uma nova base.
3. Validar predecessoras, tipos de dependência, folgas, calendário e marcos das fundações até a supraestrutura. Depois, aprovar o orçamento de controle e a linha de base pelo fluxo existente.
4. Exibir avanço informado, medição aprovada, valor do avanço e custo incorrido com origem e competência. Expor itens sem tarefa e duplicidades separadamente do percentual agregado. Testar a cadeia com uma medição aprovada e pelo menos uma despesa rastreável no DRE.
5. Revisar a cobertura analítica dos insumos críticos e acompanhar necessidade, prazo de contratação, pedido e recebimento na mesma trilha.

As observações de quantitativo e preço são sinais do diagnóstico disponível no ERP. A auditoria não foi uma conferência integral com pranchas, composições de referência, propostas comerciais, contrato, boletins e perfis distintos.

Como verificação complementar, 81 testes locais de versões, cálculo do orçamento, motor do cronograma, linha de base e rastreio do DRE passaram. Esses testes usam cenários controlados e não homologam as aprovações da MRC.
