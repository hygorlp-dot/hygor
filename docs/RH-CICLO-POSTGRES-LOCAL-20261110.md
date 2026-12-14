# Ciclo RH → Ponto → Folha → Conciliação → DRE

Validação local em 10/11/2026. Nenhuma publicação, acesso à produção, envio de mensagem, compilação Android ou alteração de pagamento real.

## Candidato e execução

- Checkout: `C:/dev/rh-ciclo-postgres-20261110`.
- Branch local: `codex/rh-ciclo-postgres-20261110`.
- Base compatível: `3e7adda818b1dd8ee4d0d1d2e5be48acdf8a1bd5`, consolidação local do tratamento RH e exceções de jornada no AEJ.
- Comando reproduzível: `npm run rh:teste:integrado:local`.
- Requer Node/dependências já instaladas, Docker local e imagem `postgres:17-alpine` já disponível. No Windows, usa Docker no WSL Ubuntu. `--pull=never`: não baixa imagens ou contrata serviços.

O comando cria uma empresa, banco e contêiner exclusivos, com nome aleatório e dados sintéticos. Não carrega `.env`, não aceita URL de banco fornecida pelo ambiente e não herda segredos operacionais. O PostgreSQL é exposto apenas em `127.0.0.1`. O ensaio recusa banco sem prefixo de teste e bloqueia chamadas HTTP para fora de loopback.

Ao terminar, para somente seu contêiner e preserva o banco de teste. O nome está em `artifacts/rh-acceptance/container.json`. Serviços permanentes de WhatsApp, assinatura e outros bancos não são interrompidos.

## O que foi efetivamente exercitado

O servidor HTTP local chama o handler real `api/data.js`. Autenticação PIN, autorização por perfil, comandos de domínio, locks/transações, auditoria, roteamento do ponto por obra, conciliação, materialização do DRE e funções SQL usam o código existente.

O transporte `supabase-js/PostgREST` é substituído pelo adaptador de consultas SQL já utilizado nos testes do registrador, ligado ao PostgreSQL 17 real. A conexão transacional do handler é ligada ao mesmo banco, com TLS desativado exclusivamente nesse transporte local de teste. Não há respostas de negócio predefinidas nem persistência em variável JavaScript. Objetos JSON são vinculados como `jsonb`, evitando dupla serialização no driver PostgreSQL.

São aplicadas as migrations versionadas de razão, auditoria, fechamento, conciliação, ARP, apropriações, histórico fiscal e limite de autenticação. Os registros entram pela função real `ponto_arp_registrar`; não há instalação ou uso de APK.

## Resultado: 11 cenários integrados

| Cenário | Evidência verificada |
|---|---|
| Cadastro | PIN incorreto recusado; cadastro pelo comando real e auditoria SQL; releitura após reconectar. |
| Ponto e ocorrência | 40 batidas iniciais, 10 jornadas e uma falta confirmada pelo RH em 11 dias úteis. Duas obras, dois dispositivos sintéticos. |
| Intervalo e origem | Jornada de 540 minutos seg–qui e 480 na sexta, descontando o intervalo. `pontoReview.eventIds` corresponde exatamente às batidas consultadas. |
| Permissões | Engenharia não altera o registro biométrico conferido nem fecha folha/efetua a conciliação testada. Direitos existentes dos demais perfis preservados. |
| Registro tardio antes do fechamento | Conferência antiga recusada. Nova revisão do RH conserva os horários escolhidos e vincula os cinco eventos, com justificativa e incremento da revisão. |
| Quinzena | Adiantamento de R$ 100,00; fechamento autorizado pelo RH, obrigação única, rateio por obra e repetição idempotente. |
| D01 — cancelamento | Cancelar adiantamento com desconto em quinzena fechada retorna 409 e não altera desconto ou título. |
| D01 — criação | Criar novo desconto retroativo em quinzena fechada retorna 409 sem gravação parcial. |
| Pagamento e DRE | Extrato exclusivamente sintético, pagamento de R$ 1.100,00, liquidação única e conciliação idempotente. Gestor financeiro retorna saldo pendente zero. DRE de cada obra consultado pela API e conferido no `financial_events`. |
| Falhas e fechamento | Erros injetados na gravação do pagamento e na auditoria de cadastro revertem os dados. A mesma intenção de pagamento pode ser repetida após rollback sem duplicação. Folha paga não reabre; competência fechada impede alterar ponto/adiantamento. |
| Tardio após pagamento e reinício | Nova batida permanece na ARP; revisão antiga é recusada sem mudar título, liquidação, ponto ou transação. NSRs e hashes existentes são preservados e a cadeia fiscal passa. Reinício do contêiner e novo processo recuperam todo o estado, inclusive pela API, sem seed/migration na segunda fase. |

As dez etapas de escrita rodam na primeira fase. A décima primeira verifica recuperação em outro processo após reinício real do PostgreSQL. Os testes da outra fase aparecem ignorados em cada invocação, por desenho; todos os 11 cenários são executados no comando completo.

### Valores sintéticos conferidos

| Valor | Obra A | Obra B | Total |
|---|---:|---:|---:|
| Custo de mão de obra por competência | R$ 720,00 | R$ 480,00 | R$ 1.200,00 |
| Líquido pago/conciliado | R$ 660,00 | R$ 440,00 | R$ 1.100,00 |

A diferença de R$ 100,00 é a dedução do adiantamento cadastrado. O cadastro do adiantamento não é uma transferência bancária executada neste ensaio. O pagamento da folha não reconhece novamente o custo das jornadas.

Os 42 eventos finais incluem duas chegadas tardias. Na última, o título já pago e a conferência anterior permanecem intactos; o RH precisa tratar a nova origem. Este cenário não presume que uma correção posterior já tenha sido aprovada ou liquidada.

## Correção D01

`src/domains/rh/advance-commands.js` agora recusa criação/cancelamento que alteraria desconto de título de quinzena ativo ou data/parcela em competência financeira fechada. A validação acontece dentro do comando executado com lock da empresa.

Títulos cancelados após reabertura não bloqueiam por si só. Outro funcionário ou outro período não gera bloqueio. Adiantamentos legados sem parcelas também são protegidos. A mudança não cancela adiantamentos existentes nem executa qualquer pagamento.

A regressão foi reproduzida antes da correção: a API retornava 200 ao cancelar desconto já fechado. Depois, retorna 409 e mantém o estado. A ajuda e o manual foram atualizados para orientar a reabertura e a conferência pelo responsável financeiro.

## Checagens complementares

- 120 testes aprovados, sem falhas ou ignorados, em 11 arquivos de RH, ponto, fechamento, permissões, folha, conciliação e DRE.
- `npm run lint` aprovado, incluindo fronteiras financeiras, nomes, interface e sincronização do manual.
- `npm run typecheck` aprovado no escopo configurado do projeto.
- `git diff --check` aprovado.

## Evidências locais

Diretório `artifacts/rh-acceptance/`:

- `tests.json` e `run.log`: primeira fase integrada.
- `tests-readback.json` e `readback.log`: segunda fase, outro processo/banco reiniciado.
- `evidence.json` e `evidence-readback.json`: verificações realizadas e IDs exclusivamente sintéticos.
- `regression.json`: 120 testes complementares.
- `environment.json`, `restart.json` e `container.json`: isolamento, porta após reinício e parada do contêiner, sem credenciais.

`QA_FINANCEIRO_ROLLBACK_FORCADO` e `QA_ROLLBACK_FORCADO` nos logs são falhas deliberadas do ensaio, seguidas de verificação de reversão integral; não são erros pendentes da execução final.

## Limites do aceite

- Aceite do ciclo backend de diária descrito acima. Não valida telas em navegador, biometria/aparelho físico, assinatura ICP-Brasil, entrega WhatsApp, cálculo mensal completo de CLT/CCT ou infraestrutura Supabase hospedada/RLS.
- Aprovação exercitada é o fechamento da quinzena por RH autorizado, seguido da conciliação pelo Financeiro. Não foi criado um novo processo independente de alçadas para folha.
- A obrigação de folha permanece em `titulosFolha`/liquidações no estado auditado; o DRE é calculado pelo motor existente e materializado em `financial_events`. O ensaio não afirma migração de cada título de folha para `financial_titles`/`settlements` nativos.
- O fechamento mensal final é uma fixture criada pelo construtor real e persistida no banco isolado para verificar as travas; não é aceite da tela/rotina completa de encerramento contábil.
- Folha calculada com funções reais de custo, descontos e rateio para esta fixture sem feriado/benefício/desconto sindical. Os valores não representam empregados ou pagamentos reais.
- Compatibilidade comprovada com a base local acima, não com uma produção consultada nesta etapa. Não constitui liberação regulatória nem encerra pendências REP-P/INPI de outras frentes.
