# Revisão de Obras — 19/11/2026

Escopo: comparar a navegação da ficha de uma obra nas versões web da Vobi e do MARCELL. O fluxo atende quem consulta obras no ERP da empresa. A comparação usa o [guia público da aba Geral da Vobi](https://ajuda.vobi.com.br/pt-br/articles/6437604-como-utilizar-a-aba-geral-do-meu-projeto) e a hierarquia observada na aba aberta na revisão anterior. Os testes usam somente dados de demonstração no MARCELL local.

| Tela | Vobi | MARCELL |
| --- | --- | --- |
| S01 · Geral | Cabeçalho da obra, navegação por assunto, resumo com detalhes, atividade, cliente, tarefas, pagamentos e arquivos | Cabeçalho da obra, grupos operacionais, faixa Informações da obra e um painel selecionado |
| S02 · Detalhes | Consulta dos dados do projeto na aba Geral | Detalhes gerais reúne contrato, datas, endereço e edição |
| S03 · Atividade | Resumo recente com eventos do projeto | Atualizações da obra reúne os eventos disponíveis no ERP |
| S04 · Financeiro | O guia descreve parcelas a pagar a fornecedores no bloco Próximos pagamentos | O bloco homônimo exibe medições do cliente ainda a receber |

- F01 · Abrir obra → Resumo → Detalhes gerais. Um acionamento a partir do resumo, com clique ou teclado.
- F02 · Abrir Atualizações da obra → voltar à lista → abrir outra obra → reabrir a primeira. Cada obra restaura sua própria seleção durante a sessão.
- F03 · Distinguir o sentido de uma pendência financeira. O rótulo precisa deixar claro se o usuário paga ou recebe.

A obra é o contexto comum para os painéis de cadastro, atividade, tarefas, arquivos e medições. No MARCELL, obra e aba selecionada usam a chave de sessão da interface. Os testes não exigem alterar vínculo, permissão, API ou banco. O ajuste de rolagem é visual e não interfere em previsão, compromissos, estoque, custos, pagamentos ou DRE.

Revisão complementar da aba Orçamento: veja [inventário, comparação e prioridades](orcamento.md).
