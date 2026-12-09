# D4 — aceite local de permissões por ação

## Fechamento local

**Concluída localmente em 01/12/2026** no recorte de recebimentos e pagamentos de fornecedores sem retenções. A revisão-base dos ensaios foi `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e` com alterações locais em cópias distintas. O aceite reúne resultados já executados. A revisão de fechamento conferiu links, saídas e hashes, sem repetir testes. Os arquivos registrados nos manifestos mais recentes de administração e locações coincidiram com o checkout atual. A integração anterior permanece como evidência dos dois fluxos completos no snapshot daquela rodada.

| Entrega | Resultado verificado | Evidências |
| --- | --- | --- |
| Matriz e ensaio de migração | 378 decisões equivalentes em 42 combinações de perfil e empresa, com variações de obra e aba. O ensaio em PGlite conservou a autorização herdada e testou restrição e reversão. | [Matriz](C:/Users/hygor/AppData/Local/Temp/marcell-d4-matriz-20261201-153437/MATRIZ-D4-20261201.md) · [Relatório do ensaio](C:/Users/hygor/AppData/Local/Temp/marcell-d4-matriz-20261201-153437/RELATORIO-D4-MATRIZ-20261201.md) |
| Servidor, consulta e pilotos | A restrição reduz a autorização vigente. A API retornou 403 para ações restritas e 409 para estorno com vínculo ativo. A consulta e os retornos incrementais respeitaram o escopo. A desvinculação preservou a baixa. O estorno autorizado guardou o histórico. | [Integração e jornadas](C:/Users/hygor/AppData/Local/Temp/marcell-d4-integracao-20261201/RELATORIO-D4-INTEGRACAO-20261201.md) |
| Administração | Em **Minha equipe → Ações do membro → Restrições por ação**, Administrador com acesso geral configura nove ações. A confirmação exige motivo. O histórico guarda autor, horário e configuração anterior e atual. Voltar à herança preservou papel, empresa, obra, abas e o evento anterior. Repetição idêntica não duplicou a auditoria. | [Tela e histórico](C:/Users/hygor/AppData/Local/Temp/marcell-d4-admin-20261201/RELATORIO-D4-ADMIN-20261201.md) |
| Revalidação de locações | O teste passou a distinguir a leitura da fatura da obra da leitura dos recebimentos bancários, reservada ao Financeiro geral com acesso à Conciliação. A única edição dessa rodada foi no teste. | [Reprodução, correção e jornadas](C:/Users/hygor/AppData/Local/Temp/marcell-d4-locacoes-20261201/RELATORIO-D4-PROJECAO-LOCACOES-20261201.md) |

**DRE e caixa.** No piloto de recebimentos, o DRE manteve R$ 1.000 de receita. No de fornecedores, manteve R$ 1.000 de custo. Em ambos, desfazer o vínculo preservou a baixa de R$ 400. O estorno levou a entrada ou saída correspondente a R$ 0 e reabriu o saldo de R$ 1.000. Na administração, restringir e restaurar ações preservou receita e custo de R$ 1.000 cada, entradas e saídas de R$ 400 cada e saldos de R$ 600 a receber e a pagar. Em locações, a revisão de desconto alterou o saldo da fatura sintética de R$ 203 para R$ 280 e manteve DRE e caixa.

**UI/UX e ECC.** Cada fluxo foi conferido em Preciso e Noite, a 390 e 1440 px. A integração registrou oito jornadas dos dois fluxos financeiros. A rodada mais recente registrou oito jornadas da administração e de locações, além de `validate:local` e 268 testes direcionados em 15 arquivos, sem falhas ou pulos. As rodadas anteriores têm cobertura sobreposta. A ajuda e o manual foram atualizados. [Recebimento Noite móvel](C:/Users/hygor/AppData/Local/Temp/marcell-d4-integracao-20261201/evidence/d4-final-noite-390-restricao-recebimentos.png) · [Fornecedor Preciso desktop](C:/Users/hygor/AppData/Local/Temp/marcell-d4-integracao-20261201/evidence/fornecedor-marcell-1440a-restricao-aprovacao.png) · [Administração Noite móvel](C:/Users/hygor/AppData/Local/Temp/marcell-d4-locacoes-20261201/evidence/noite-390-4-editor.png) · [Locações Preciso móvel](C:/Users/hygor/AppData/Local/Temp/marcell-d4-locacoes-20261201/evidence/locacao-final-marcell-390-historico.png) · [Log ECC](C:/Users/hygor/AppData/Local/Temp/marcell-d4-locacoes-20261201/evidence/ecc.log).

O aceite abrange os cenários sintéticos exercitados no modo de persistência compatível. Adiantamentos de pedido, liquidação pelo motor nativo, retenções, avaliação completa de acessibilidade e homologação em produção ficaram fora do recorte. As instâncias PostgreSQL dos ensaios foram encerradas. Tudo ficou local. **D2 aguarda a Contabilidade** para definir o tratamento, o recolhimento e o estorno dos valores retidos.

**Aceite local dos dois pilotos em 01/12/2026.** Baixa parcial, desvinculação e estorno foram conferidos em **Medições a faturar** e **Financeiro → Pagamentos**. Os ensaios usaram o handler da API, PostgreSQL descartável, dados sintéticos sem retenções, login simulado e transporte PostgREST adaptado localmente. Revisão-base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e` com alterações locais. As evidências permanecem na área temporária desta máquina. Nada foi publicado.

## Recebimentos em Medições a faturar

| Operação | API | Receita no DRE | Caixa | Saldo a receber |
| --- | ---: | ---: | ---: | ---: |
| Parcela faturada, ainda sem baixa | Consulta 200 | R$ 1.000 | R$ 0 | R$ 1.000 |
| Financeiro sem a aba tenta registrar baixa | 403 | R$ 1.000 | R$ 0 | R$ 1.000 |
| Financeiro autorizado registra R$ 400 | 200 | R$ 1.000 | R$ 400 | R$ 600 |
| Financeiro sem a aba tenta estornar | 403 | R$ 1.000 | R$ 400 | R$ 600 |
| Financeiro com a aba tenta estornar com vínculo ativo | 409 | R$ 1.000 | R$ 400 | R$ 600 |
| Financeiro desfaz o vínculo na Conciliação | 200 | R$ 1.000 | R$ 400 | R$ 600 |
| Financeiro conclui o estorno | 200 | R$ 1.000 | R$ 0 | R$ 1.000 |

A consulta do Financeiro restrito à obra Alfa retornou somente Alfa. Na segunda empresa, sem cadastro ativo para esse usuário, retornou `401` sem dados. Engenharia e Visualizador ficaram sem a opção de registrar ou estornar na interface. A rodada final verificou que a outra obra e a segunda empresa preservaram os valores. O `403` sem a aba e o `409` por vínculo ativo conservaram o registro e a auditoria. [Inventário](C:/Users/hygor/AppData/Local/Temp/marcell-d4-inventario-20261201-171339/INVENTARIO-D4-20261201.md) · [Primeiro piloto](C:/Users/hygor/AppData/Local/Temp/marcell-d4-piloto-20261201-171625/RELATORIO-D4-PILOTO-20261201.md) · [Permissão na API](C:/Users/hygor/AppData/Local/Temp/marcell-d4-aba-20261201-172209/RELATORIO-D4-PERMISSAO-20261201.md) · [Estorno sem vínculo](C:/Users/hygor/AppData/Local/Temp/marcell-d4-estorno-20261201-172859/RELATORIO-D4-ESTORNO-20261201.md).

O erro `500` anterior foi reproduzido em PostgreSQL. A regressão em PGlite falhou antes da correção e passou depois. Após remover o vínculo, o movimento voltou a **Pendente**. O estorno retirou a baixa do caixa e preservou o vínculo revertido no PostgreSQL, com o mesmo valor, motivo, responsável e datas. O recebimento ficou identificado como **Estornado** no histórico da parcela. O razão, a API e a projeção persistida coincidiram. [Falha original](C:/Users/hygor/AppData/Local/Temp/marcell-d4-vinculo-20261201-173434/RELATORIO-D4-ESTORNO-VINCULADO-20261201.md) · [Correção e pós-validação](C:/Users/hygor/AppData/Local/Temp/marcell-d4-vinculo-fix-20261201-174147/RELATORIO-D4-CORRECAO-ESTORNO-20261201.md).

### Interface e verificação de recebimentos

As quatro jornadas finais passaram em Chromium, Preciso e Noite, a 390 e 1440 px. Conferidos o aviso de bloqueio, o motivo obrigatório, a confirmação da desvinculação e a reabertura do saldo com o histórico visível. O ECC registrou `validate:local` aprovado e 270 testes direcionados em 21 arquivos, sem falhas ou pulos. A cobertura foi de 91,07% das linhas e 83,53% das instruções nos três módulos medidos. Os bancos descartáveis foram encerrados. A revisão de consolidação conferiu saídas, hashes e links das evidências existentes, sem repetir os testes. [Captura Preciso](C:/Users/hygor/AppData/Local/Temp/marcell-d4-vinculo-fix-20261201-174147/evidence/corrigido-marcell-1440-desfazer-vinculo.png) · [Captura Noite](C:/Users/hygor/AppData/Local/Temp/marcell-d4-vinculo-fix-20261201-174147/evidence/corrigido-noite-390-depois-do-estorno.png) · [Testes ECC](C:/Users/hygor/AppData/Local/Temp/marcell-d4-vinculo-fix-20261201-174147/evidence/ecc-testes-final.log).

## Pagamentos de fornecedores

| Operação | API | Custo no DRE | Saída de caixa | Saldo a pagar |
| --- | ---: | ---: | ---: | ---: |
| Nota recebida, antes da aprovação | Consulta 200 | R$ 1.000 | R$ 0 | R$ 1.000 |
| Financeiro conclui a conferência fiscal | 200 | R$ 1.000 | R$ 0 | R$ 1.000 |
| Financeiro registra baixa de R$ 400 vinculada ao extrato | 200 | R$ 1.000 | R$ 400 | R$ 600 |
| Financeiro tenta estornar com vínculo ativo | 409 | R$ 1.000 | R$ 400 | R$ 600 |
| Administrador desfaz o vínculo | 200 | R$ 1.000 | R$ 400 | R$ 600 |
| Financeiro confirma o estorno na ficha | 200 | R$ 1.000 | R$ 0 | R$ 1.000 |

Compras, Financeiro sem a aba e Financeiro de outra obra receberam `403` na aprovação e na baixa. No estorno da nota, esses perfis e o Visualizador receberam `403`. O Financeiro recebeu `403` ao tentar desfazer a conciliação. As negativas mantiveram hash, revisão e auditoria. A nota ficou fora da consulta da outra obra e a segunda empresa sem cadastro ativo retornou `401` sem dados. [Piloto inicial](C:/Users/hygor/AppData/Local/Temp/marcell-d4-fornecedor-20261201-175652/RELATORIO-D4-PAGAMENTOS-FORNECEDOR-20261201.md) · [Permissão e estorno pela ficha](C:/Users/hygor/AppData/Local/Temp/marcell-d4-pag-fix-20261201-181037/RELATORIO-D4-ESTORNO-FORNECEDOR-CORRIGIDO-20261201.md).

A desvinculação devolveu a saída à condição **Pendente** e preservou o pagamento e seu identificador. O histórico bancário guardou autor e motivo. O estorno posterior preservou o pagamento como **Estornado**, com valor, responsável, data e motivo. O razão, a consulta da API e a projeção persistida concordaram. A correção do aviso passou a informar **Vínculo desfeito. A baixa foi mantida.** A ajuda e o manual foram atualizados. [Estorno vinculado](C:/Users/hygor/AppData/Local/Temp/marcell-d4-fornecedor-vinculo-20261201-181655/RELATORIO-D4-ESTORNO-FORNECEDOR-VINCULADO-20261201.md) · [Aviso corrigido e revalidação](C:/Users/hygor/AppData/Local/Temp/marcell-d4-aviso-20261201-182430/RELATORIO-D4-AVISO-DESVINCULACAO-20261201.md).

### Interface e verificação de pagamentos

As quatro jornadas finais em Chromium passaram em Preciso e Noite, a 390 e 1440 px. Foram conferidos a orientação com vínculo ativo, o campo e a confirmação desabilitados nesse estado, o aviso de desvinculação, o motivo obrigatório e a reabertura do saldo com histórico. O ECC aprovou `validate:local` e 587 testes em 29 arquivos na rodada final, sem falhas ou pulos. Essa rodada e a de 270 testes de recebimentos são evidências distintas, com testes em comum. Os bancos descartáveis foram encerrados. [Notificação Noite 390](C:/Users/hygor/AppData/Local/Temp/marcell-d4-aviso-20261201-182430/evidence/fornecedor-noite-390-aviso-vinculo-desfeito.png) · [Histórico Preciso 1440](C:/Users/hygor/AppData/Local/Temp/marcell-d4-aviso-20261201-182430/evidence/fornecedor-marcell-1440-saldo-apos-estorno.png) · [Testes finais](C:/Users/hygor/AppData/Local/Temp/marcell-d4-aviso-20261201-182430/evidence/ecc-ampliado.log).

O aceite cobre os cenários sintéticos dos dois pilotos no modo de persistência compatível, com projeção financeira em PostgreSQL. O fluxo de fornecedores cobriu uma nota sem retenções com pagamento comum, incluindo vínculo direto a uma saída de extrato. Adiantamentos de pedido, tabelas de liquidação do motor financeiro nativo e a configuração geral de permissões continuam fora desse aceite. A consolidação conferiu resultados, hashes e links existentes. As versões anteriores de ajuda e manual têm hashes diferentes porque a rodada final incluiu a orientação da desvinculação. Os hashes da rodada final coincidem com os arquivos atuais.

## Roteiro anterior dos perfis configuráveis por ação

Usar as ações já verificadas nos dois pilotos para montar a matriz inicial de permissões e ensaiar a migração de perfis existentes em cópia isolada. O primeiro recorte pode se limitar a consultar, aprovar, registrar baixa, desfazer vínculo e estornar. Comparar a permissão efetiva antes e depois por papel, empresa e obra, incluindo chamadas diretas à API. A migração deve conservar a autorização vigente quando uma configuração estiver ausente e impedir concessões involuntárias. Registrar autoria da alteração de perfil e testar a reversão da configuração.

Na interface administrativa, o roteiro previa conferir permissões herdadas e explícitas, resumo antes de confirmar e bloqueios nos dois temas. A revisão financeira deveria provar que atualizar um perfil ou negar uma ação preserva registros, DRE e caixa. Os resultados estão no [fechamento local](#fechamento-local).
