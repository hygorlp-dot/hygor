# K1-10 · Avanço, medição e custo reconhecido

Etapa 4 do roadmap de Orçamento e Planejamento. A conferência usou a empresa MRC e a obra K1-10 no ERP publicado, em sessão autorizada. Os filtros e detalhes foram consultados sem submeter alterações operacionais.

| Origem | Evidência |
| --- | --- |
| Planejamento | 11% de evolução informada, ponderada pela duração. O rótulo publicado “Executado” mostra R$ 91.034,27. A soma dos custos previstos das sete atividades com avanço multiplicados pelos percentuais visíveis resulta em R$ 91.034,26. O centavo residual é compatível com a precisão de exibição. |
| Avanço físico | 53 serviços na tela, 53 avanços de origem manual, nenhum medido pelo Diário, nenhum contrato de terceirizado por medição e nenhum boletim confirmado. O indicador agregado está sem base de valor. |
| Diário de obra | Nenhum relatório encontrado para K1-10. O progresso manual das atividades não tem RDO para confrontar neste recorte. |
| DRE por obra | Novembro de 2026, mês completo. Total de custos de R$ 0,00 e nenhum movimento no detalhe com todas as categorias. Os R$ 4.509,00 do consolidado MRC não aparecem como custo da K1-10. |
| Orçamento de controle e linha de base | Sem versão aprovada da linha de base na consulta da etapa 3. O percentual publicado de cobertura por valor tem teto de 100%, o que pode esconder custo contado em mais de uma atividade e itens sem tarefa. |

Os R$ 91.034,27 valorizam o avanço apontado aos custos previstos das tarefas. O DRE usa a competência do custo reconhecido. Com esses dados não se pode calcular desvio de custo, eficiência, economia nem projeção de estouro para a obra.

## Ajuste local

O Planejamento mostra evolução informada, valor do avanço, última medição aprovada com data e valor planejado. A conferência dos vínculos conta, entre os itens de valor positivo da versão em uso, os sem tarefa e os cujos valores aparecem em mais de uma atividade. A contagem segue as mesmas subetapas usadas pelo custo previsto e ignora títulos. O painel de consulta ao DRE usa o razão já existente no recorte mensal da obra e só aparece com a permissão de DRE por obra. A API continua verificando a permissão e o escopo da obra. A consulta autorizada pode atualizar a projeção derivada do razão quando ela estiver desatualizada, pelo comportamento já existente.

Os cálculos, comandos de medição, pagamentos, compras, apropriação e regras de reconhecimento contábil não receberam alterações. Nenhum vínculo foi criado por semelhança. A ajuda e o manual foram atualizados. A leitura dos novos contadores da K1-10 depende de validar a tela atualizada sobre a versão de orçamento correta.

## Validação local

- `npm run validate:local` aprovou lint, design, manual, arquitetura, tipos e compilação. O build foi repetido após corrigir a chave do painel para impedir que o custo da obra anterior permanecesse na interface.
- Passaram 80 testes Vitest e seis cenários Playwright no build local, com inspeção visual em Preciso a 1440 px e Noite a 390 px. Os cenários verificaram boletim aprovado, descarte de boletim cancelado, custo da competência e troca entre obras. O primeiro teste no servidor de desenvolvimento excedeu o tempo de carregamento. A repetição usou Vite Preview.
- A verificação de bundle reprovou. O controle do mesmo checkout com as alterações da etapa 4 retiradas apenas durante a compilação isolada mediu 1.895.021 bytes gzip para o teto de 1.891.328. O build final mediu 1.895.817, acréscimo de 796 bytes. O teto foi preservado e não houve publicação.

## Homologação real pendente

Depois da revisão técnica, homologar com Engenharia e Financeiro uma medição aprovada, pelo menos um documento de custo da mesma obra e a competência correspondente. Conferir o documento na origem e no razão pelo identificador, verificar que faturamento de medição usa seu próprio fluxo e que pagamento não duplica custo reconhecido. A K1-10 não apresentou os registros necessários para essa validação real. Não atribuir 9,5 antes de comprovar a trilha com os perfis autorizados.
