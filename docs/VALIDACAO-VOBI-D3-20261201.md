# D3 — medição, faturamento e recebimento sem retenções

## Entrega local consolidada em 01/12/2026

**Aceite local concluído para o fluxo sem retenções.** O boletim dá acesso à cobrança vinculada. Na conciliação, uma baixa já registrada exige conferência da origem em **Comparar e buscar**. O saldo da parcela aparece inteiro abaixo do seletor e o crédito vinculado diretamente à medição aparece como **Recebimento de medição**.

| Conferência | Resultado no cenário sintético |
| --- | --- |
| DRE | O faturamento reconheceu R$ 1.000 de receita uma vez. A projeção gravada no PostgreSQL coincidiu com o razão. |
| Caixa e saldo a receber | Com a baixa inicial, R$ 400 em caixa e R$ 600 a receber. A tentativa duplicada e o vínculo da baixa existente preservaram esses valores. Só o crédito legítimo levou o caixa a R$ 1.000 e o saldo a zero. |
| Persistência e auditoria | A tentativa duplicada retornou `409`. A repetição da importação, do vínculo e do crédito legítimo preservou o registro e a contagem de eventos de auditoria. |
| UI/UX | Quatro jornadas em Chromium, nos temas Preciso e Noite, a 390 e 1440 px. Conferidos saldo, foco, descrição acessível, rótulo e retorno à obra. |
| Qualidade local | Rodada final com 189 testes aprovados em 15 arquivos, sem falhas ou pulos. `validate:local` aprovado. |

[Ensaios com PostgreSQL](#verificação-com-postgresql) · [Testes, logs e capturas da rodada final](#ajustes-de-interface-e-revalidação).

O aceite se limita ao cenário sintético em PostgreSQL descartável, com login simulado e adaptador local. O banco foi encerrado. A D2 segue aguardando a Contabilidade para definir o tratamento, o recolhimento e o estorno dos valores retidos. A próxima etapa disponível é o inventário da D4, em leitura, conforme o roteiro D0. Nenhuma publicação ocorreu. [Próxima etapa no roadmap](ROADMAP-ATUALIZACOES-VOBI-20261113.md#d4--perfis-por-ação-com-negação-no-servidor).

## Primeiro recorte local

Primeiro recorte local de 01/12/2026. O boletim faturado agora oferece **Ver cobrança** a quem tem acesso a **Medições a faturar**. A navegação usa a obra e o ID da parcela já vinculada, abre **Origem, documento e recebimentos** e posiciona o foco nesse controle. **Voltar a Avanço físico** retorna ao contexto da obra. A prévia de faturamento usa os componentes compartilhados, com avanço físico no formato português e valor calculado pelo contrato. Ajuda e manual foram atualizados.

## Verificação por etapa

Foram usados um contrato sintético de R$ 10.000, um boletim já aprovado com avanço de 10% e uma cobrança sem retenção. Os valores abaixo coincidiram no razão e na projeção mensal da obra no servidor, antes e depois da mudança de navegação.

| Etapa | Receita no DRE | Entradas de caixa | Saldo a receber | Conferência de interface |
| --- | ---: | ---: | ---: | --- |
| Boletim aprovado | R$ 0 | R$ 0 | R$ 0 | O boletim oferece Gerar faturamento, com valor previsto de R$ 1.000 na prévia. |
| Faturamento gerado | R$ 1.000 | R$ 0 | R$ 1.000 | A parcela abre na obra vinculada, com contrato, boletim e vencimento. Uma nova tentativa de faturar o mesmo boletim foi recusada. |
| Referência do documento informada | R$ 1.000 | R$ 0 | R$ 1.000 | A referência aparece nos detalhes da cobrança e a retenção permanece sem valor. |
| Recebimento de R$ 400 | R$ 1.000 | R$ 400 | R$ 600 | O formulário antecipa o saldo e a parcela mostra Recebimento parcial com a baixa no histórico. |
| Recebimento dos R$ 600 restantes | R$ 1.000 | R$ 1.000 | R$ 0 | A ação de registrar recebimento deixa de aparecer. Voltar ao boletim mantém a obra e não aciona gravação. |

## Evidências

- Revisão-base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e` e cópia isolada `C:/Users/hygor/AppData/Local/Temp/marcell-d3-medicao-20261201/checkout`. Os seis arquivos alterados de interface, tipos, ajuda e manual têm o mesmo SHA-256 na cópia e no checkout. [Hashes](../artifacts/vobi-d3-20261201/hashes-alteracoes.json).
- 242 testes direcionados aprovados em seis arquivos, sem falhas ou pulos. [Comando](../artifacts/vobi-d3-20261201/testes-final-result.json) · [Log](../artifacts/vobi-d3-20261201/testes-final.log).
- `npm run validate:local` aprovado no estado final, com lint, arquitetura, tipos e compilação. O manual permanece sincronizado. [Comando](../artifacts/vobi-d3-20261201/validar-ajuste-result.json) · [Log](../artifacts/vobi-d3-20261201/validar-ajuste.log).
- Quatro jornadas no Chromium antes e depois, em 1440 px e 390 px nos temas Preciso e Noite. O roteiro usa API simulada, autorização e comandos reais do domínio, sem banco. Confirmou abertura pelo teclado, foco na parcela, retorno à obra e ausência de gravações na navegação. [Roteiro](../artifacts/vobi-d3-20261201/browser-d3.mjs) · [Antes](../artifacts/vobi-d3-20261201/navegador-antes-3.log) · [Depois](../artifacts/vobi-d3-20261201/navegador-final.log) · [Prévia móvel](../artifacts/vobi-d3-20261201/final-marcell-390-previa.png) · [Cobrança desktop](../artifacts/vobi-d3-20261201/final-marcell-1440-cobranca.png) · [Baixa parcial móvel](../artifacts/vobi-d3-20261201/final-noite-390-parcial.png).
- O primeiro build ficou 236 bytes acima do limite do pacote. A prévia foi simplificada com componentes existentes e os textos da ajuda foram condensados. O build final passou com 1.891.207 bytes gzip, 121 abaixo do limite vigente. [Primeira medição](../artifacts/vobi-d3-20261201/d3-final-metrics.json) · [Medição final](../artifacts/vobi-d3-20261201/d3-ajuste-metrics.json).

O piloto parte de um boletim já aprovado. Persistência real, conciliação bancária e homologação de outros tipos de contrato ficam fora deste recorte. A D2 continua aguardando a Contabilidade. A implementação e a validação ficaram locais, sem publicação.

## Conciliação bancária sem retenções

Rodada de 01/12/2026 com uma cobrança sintética de R$ 1.000, uma baixa manual de R$ 400 e dois créditos bancários sintéticos. A primeira entrada corresponde à baixa existente. A segunda, de R$ 600, corresponde ao saldo ainda em aberto. Todos os valores foram conferidos no razão e na projeção mensal no servidor.

| Operação simulada | Baixas ativas | Receita no DRE | Caixa da obra no período | Saldo a receber |
| --- | ---: | ---: | ---: | ---: |
| Antes de conciliar, já com baixa manual | 1 | R$ 1.000 | R$ 400 | R$ 600 |
| Vincular o crédito de R$ 400 à baixa existente | 1 | R$ 1.000 | R$ 400 | R$ 600 |
| Confirmar o crédito novo de R$ 600 na parcela | 2 | R$ 1.000 | R$ 1.000 | R$ 0 |
| Desfazer somente o vínculo dos R$ 400 | 2 | R$ 1.000 | R$ 1.000 | R$ 0 |
| Desfazer também a baixa criada pelo extrato de R$ 600 | 1 | R$ 1.000 | R$ 400 | R$ 600 |

Repetir o vínculo de R$ 400 com a mesma chave foi idempotente. Tentar lançar nova baixa com um movimento já conciliado ou usar outro movimento para consumir a mesma baixa completa foi recusado. **Limite observado:** antes do vínculo, o comando que classifica o mesmo crédito de R$ 400 como entrada nova aceita uma segunda baixa, porque ainda há saldo de R$ 600. Nesse controle separado, o caixa chegou a R$ 800 e o saldo caiu para R$ 200, com receita de R$ 1.000. O caso depende de distinguir a baixa existente de um crédito novo. Valor e data compatíveis só orientam a conferência.

Em Preciso e Noite, a revisão apresentou o movimento, a baixa existente e o saldo restante antes de confirmar. A confirmação ficou indisponível até selecionar o registro. A ação **Ver na Conciliação** abriu os dois movimentos já vinculados e pausou a automação. O retorno restaurou a obra. No celular, o rótulo da parcela selecionada pode ficar truncado no seletor. Os valores do movimento e do vínculo aparecem nas outras áreas da tela. [Vínculo no Preciso desktop](../artifacts/vobi-d3-20261201/conciliacao/conc-final-marcell-1440-vinculo.png) · [Entrada nova no Preciso móvel](../artifacts/vobi-d3-20261201/conciliacao/conc-final-marcell-390-entrada.png) · [Origem no Noite desktop](../artifacts/vobi-d3-20261201/conciliacao/conc-final-noite-1440-origem.png) · [Vínculo no Noite móvel](../artifacts/vobi-d3-20261201/conciliacao/conc-final-noite-390-vinculo.png).

- **Verificações locais.** 111 testes direcionados aprovados em nove arquivos, zero falhas ou pulos. Quatro jornadas com Chromium, em 1440 e 390 px, executaram os comandos e a política do servidor por API simulada. Os dois desfazimentos e o controle negativo foram verificados diretamente nos comandos, em estados sintéticos separados. [Testes](../artifacts/vobi-d3-20261201/conciliacao/testes.log) · [Roteiro](../artifacts/vobi-d3-20261201/conciliacao/browser-conc.mjs) · [Log de navegador e verificações financeiras](../artifacts/vobi-d3-20261201/conciliacao/navegador-final.log).
- **Build e validação.** `npm run build:local` e `npm run validate:local` aprovados na cópia. [Build](../artifacts/vobi-d3-20261201/conciliacao/build-result.json) · [Validação](../artifacts/vobi-d3-20261201/conciliacao/validate.log).
- **Snapshot.** Base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`; cópia em `C:/Users/hygor/AppData/Local/Temp/marcell-d3-conciliacao-20261201/checkout`. Os 2.268 arquivos selecionados conservaram os hashes da captura até a atualização do roadmap. A rodada adicionou somente documentação e evidências. [Revisão e cópia](../artifacts/vobi-d3-20261201/conciliacao/plan.json) · [Comparação de hashes](../artifacts/vobi-d3-20261201/conciliacao/comparacao-snapshot.json).

A API simulada não verifica persistência sob bloqueio transacional nem importação de extrato. O caminho de nova entrada com baixa já existente ficou aberto naquela rodada. A D2 segue aguardando a Contabilidade. Nenhuma publicação ocorreu.

## Proteção contra baixa duplicada

Em 01/12/2026, a validação passou a recusar a criação de recebimento bancário de uma parcela com baixa ativa ainda sem vínculo integral. A mesma proteção cobre confirmação direta e rateio para a parcela. A decisão usa a identidade do registro e os vínculos ativos. O valor vinculado serve apenas para verificar se o próprio registro foi coberto. O sistema não associa por coincidência de valor ou data.

Na tela **Validar entrada bancária**, escolher a parcela afetada desativa **Confirmar entrada** e orienta a abrir **Comparar e buscar**. A escolha do lançamento continua com o operador. Após o vínculo integral, outro crédito pode ser confirmado até o saldo da parcela. Isso também vale para dois créditos legítimos com o mesmo valor e a mesma data. A ajuda de Conciliação e o manual foram atualizados.

| Etapa no cenário sintético | Receita no DRE | Caixa da obra no período | Saldo a receber |
| --- | ---: | ---: | ---: |
| Baixa existente de R$ 400 | R$ 1.000 | R$ 400 | R$ 600 |
| Tentativa de criar outra baixa para o mesmo fato, recusada | R$ 1.000 | R$ 400 | R$ 600 |
| Vínculo escolhido para a baixa de R$ 400 | R$ 1.000 | R$ 400 | R$ 600 |
| Crédito legítimo de R$ 600 confirmado | R$ 1.000 | R$ 1.000 | R$ 0 |

O razão e a projeção mensal da obra coincidiram. Também foram conferidos vínculo parcial, baixa legada, reuso de crédito, reversão do vínculo e reversão da baixa do extrato. A proteção identifica a parcela selecionada. A classificação genérica de uma entrada sem parcela continua sendo uma operação distinta.

Validação local sobre `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`, na cópia `C:/Users/hygor/AppData/Local/Temp/marcell-d3-antiduplicacao-20261201/checkout`. O navegador usou API simulada com a política e os comandos do servidor. A rodada não verificou persistência com banco real nem publicação. D2 segue aguardando a Contabilidade.

- **Regressão.** Três casos falharam antes da correção: baixa direta, rateio e criação com vínculo parcial. A suíte direcionada final teve 115 aprovações em nove arquivos, sem falhas ou pulos. [Antes](../artifacts/vobi-d3-20261201/protecao-baixa/regressao-antes.log) · [Testes finais](../artifacts/vobi-d3-20261201/protecao-baixa/testes-final.log).
- **Navegador.** Quatro jornadas com Chromium em Preciso e Noite, a 1440 e 390 px. O botão desativado impediu o envio, o operador escolheu a baixa por identidade e o crédito legítimo pôde ser registrado depois. O saldo dentro do rótulo do seletor continua sujeito a truncamento no celular. [Roteiro](../artifacts/vobi-d3-20261201/protecao-baixa/browser-conc.mjs) · [Log](../artifacts/vobi-d3-20261201/protecao-baixa/navegador-compacto.log) · [Bloqueio no celular](../artifacts/vobi-d3-20261201/protecao-baixa/compacto-marcell-390-bloqueio.png) · [Crédito novo no Noite](../artifacts/vobi-d3-20261201/protecao-baixa/compacto-noite-390-entrada.png).
- **Cópia e build.** Os oito arquivos alterados de código, teste, ajuda e manual têm hashes iguais na cópia e no checkout. `npm run validate:local` aprovou lint, arquitetura, tipos e compilação. O pacote gerado ficou em 1.891.288 bytes gzip, 40 abaixo do teto. [Comparação](../artifacts/vobi-d3-20261201/protecao-baixa/comparacao-snapshot.json) · [Validação](../artifacts/vobi-d3-20261201/protecao-baixa/validate-final.log) · [Métricas](../artifacts/vobi-d3-20261201/protecao-baixa/d3-validado-metrics.json).

## Verificação com PostgreSQL

Em 01/12/2026, quatro jornadas usaram Chromium, o handler real de `/api/data`, o driver do projeto e PostgreSQL 17.12 com TLS e escuta em `127.0.0.1`. Cada jornada partiu de um banco vazio próprio. Login e renovação do token foram simulados. O adaptador local traduziu as leituras e a materialização da projeção para SQL no PostgreSQL. Os comandos de faturamento, baixa, importação e conciliação usaram o caminho transacional da API. [Plano e revisão](../artifacts/vobi-d3-20261201/postgres/plan.json) · [Roteiro](../artifacts/vobi-d3-20261201/postgres/postgres-journey.mjs) · [Adaptador](../artifacts/vobi-d3-20261201/postgres/pg-adapter.mjs).

| Etapa persistida | Receita no DRE | Caixa da obra no período | Saldo a receber | Baixas |
| --- | ---: | ---: | ---: | ---: |
| Boletim aprovado | R$ 0 | R$ 0 | R$ 0 | 0 |
| Faturamento com referência do documento e retenção zero | R$ 1.000 | R$ 0 | R$ 1.000 | 0 |
| Baixa inicial e extrato OFX importado e repetido | R$ 1.000 | R$ 400 | R$ 600 | 1 |
| Baixa duplicada recusada, inclusive na repetição e no rateio | R$ 1.000 | R$ 400 | R$ 600 | 1 |
| Vínculo da baixa existente gravado e repetido | R$ 1.000 | R$ 400 | R$ 600 | 1 |
| Crédito legítimo gravado e repetido | R$ 1.000 | R$ 1.000 | R$ 0 | 2 |

- **Persistência e retentativa.** O OFX foi importado pela interface e conferido byte a byte no registro gravado. A recusa da duplicata retornou 409 sem alterar o hash, o carimbo do registro ou a contagem dos eventos de auditoria. A mesma chave retornou sucesso idempotente para a importação, o vínculo e o crédito legítimo, incluindo duas retentativas concorrentes desse crédito após a gravação. Nova chave para o movimento já conciliado retornou 409. O PostgreSQL manteve um vínculo ativo de 40.000 centavos e somente uma gravação auditada para o vínculo e uma para a baixa bancária. O DRE da API e sua projeção persistida coincidiram com o razão do snapshot. [OFX sintético](../artifacts/vobi-d3-20261201/postgres/extrato.ofx) · [Log de API, DRE e SQL](../artifacts/vobi-d3-20261201/postgres/pg-caso-1.log).
- **UI/UX.** Passaram os temas Preciso e Noite em 1440 e 390 px. A prévia listou os dois créditos. A parcela com baixa sem vínculo desativou **Confirmar entrada** e mostrou a orientação. O operador selecionou a baixa, confirmou o crédito legítimo e conferiu os dois movimentos pelo atalho da parcela. A volta manteve a obra. O saldo no seletor móvel ainda pode truncar. Na lista, o crédito já conciliado de R$ 600 conserva o rótulo de categoria **Recebimento de cliente a vincular**, embora o movimento apareça em **Conciliados**. [Prévia](../artifacts/vobi-d3-20261201/postgres/final-marcell-1440-extrato.png) · [Bloqueio móvel](../artifacts/vobi-d3-20261201/postgres/final-marcell-390-bloqueio.png) · [Vínculos no tema Noite](../artifacts/vobi-d3-20261201/postgres/final-noite-1440-vinculos.png) · [Quarto cenário](../artifacts/vobi-d3-20261201/postgres/pg-caso-4.log).
- **Isolamento.** Base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`, cópia em `C:/Users/hygor/AppData/Local/Temp/marcell-d3-postgres-20261201/checkout`. A primeira preparação precisou incluir a migration de auditoria append-only. O ensaio final aplicou o subconjunto versionado do motor financeiro, sincronização legada, projeção, vínculos de caixa e auditoria. O PostgreSQL foi encerrado e a porta deixou de escutar. O diretório de dados e as evidências foram preservados. [Schema](../artifacts/vobi-d3-20261201/postgres/schema.log) · [Auditoria](../artifacts/vobi-d3-20261201/postgres/schema-auditoria.log) · [Encerramento](../artifacts/vobi-d3-20261201/postgres/postgres-encerrado.txt).

A rodada validou o modo local de persistência em sombra com auditoria. Supabase Auth, PostgREST, o schema completo de implantação e produção ficam fora do recorte. O código do ERP permaneceu igual. A D2 segue aguardando a Contabilidade. Nenhuma publicação ocorreu.

## Verificação complementar com ECC

O plugin ECC 2.2.3 foi instalado no Codex pelo marketplace oficial. A skill `verification-loop` orientou a revisão na mesma cópia isolada. `npm run validate:local` aprovou lint, arquitetura, tipos e compilação. O primeiro recorte do Vitest teve 115 testes aprovados e ficou abaixo dos mínimos de cobertura de linhas e instruções. A rodada ampliada incluiu outros caminhos existentes do comando de conciliação. Foram 180 testes aprovados em 13 arquivos, sem falhas ou pulos. Nos dois módulos medidos, a cobertura atingiu 87,64% das linhas e 77,49% das instruções, acima dos limites configurados. [Instalação](../artifacts/vobi-d3-20261201/postgres/ecc-instalacao.json) · [Validação local](../artifacts/vobi-d3-20261201/postgres/ecc-validate.log) · [Primeiro recorte](../artifacts/vobi-d3-20261201/postgres/ecc-testes.log) · [Comando ampliado](../artifacts/vobi-d3-20261201/postgres/ecc-testes-ampliados-result.json) · [Testes ampliados](../artifacts/vobi-d3-20261201/postgres/ecc-testes-ampliados.log) · [Cobertura por módulo](../artifacts/vobi-d3-20261201/postgres/ecc-coverage-ampliada.json).

## Ajustes de interface e revalidação

Em 01/12/2026, o saldo da parcela selecionada foi movido para a descrição acessível do campo **Parcela ou medição**. Em **Conciliados**, a entrada registrada diretamente em uma medição passou a mostrar **Recebimento de medição**. A categoria de recebimentos ainda sem vínculo de origem mantém seu rótulo. A orientação foi atualizada na ajuda e no manual gerado. [Cópia isolada e revisão-base](../artifacts/vobi-d3-20261201/ajustes-interface/plan.json) · [Hashes do código, teste, ajuda e manual](../artifacts/vobi-d3-20261201/ajustes-interface/comparacao.json).

- **DRE, caixa e persistência.** Quatro jornadas com extrato OFX sintético e PostgreSQL 17 local repetiram importação, bloqueio de duplicata e rateio, vínculo da baixa e crédito legítimo. A receita ficou em R$ 1.000 durante a conciliação. O caixa permaneceu em R$ 400 e o saldo a receber em R$ 600 após o bloqueio e o vínculo. Só a baixa legítima levou o caixa a R$ 1.000 e o saldo a zero. Repetições idempotentes conservaram o registro e a auditoria. Foi reutilizado o adaptador local com login simulado. O banco foi encerrado e os dados foram preservados. [Roteiro](../artifacts/vobi-d3-20261201/ajustes-interface/postgres-journey.mjs) · [Log de API e SQL](../artifacts/vobi-d3-20261201/ajustes-interface/pg-ui-2.log) · [Encerramento](../artifacts/vobi-d3-20261201/ajustes-interface/postgres-encerrado.txt).
- **UI/UX.** Chromium aprovou Preciso e Noite a 390 e 1440 px. Verificou visibilidade, encaixe do texto, foco e descrição acessível do seletor, além do rótulo correto do crédito. A crítica independente atribuiu 24/40 antes e 27/40 depois no recorte. O detector Impeccable saiu com código 0 e zero ocorrências. A rodada conferiu o foco do campo e a descrição programática. Ficam fora do recorte a navegação integral por teclado, o leitor de tela e a medição de contraste. [Preciso 390](../artifacts/vobi-d3-20261201/ajustes-interface/ajuste-marcell-390-bloqueio.png) · [Noite 390](../artifacts/vobi-d3-20261201/ajustes-interface/ajuste-noite-390-vinculos.png) · [Preciso 1440](../artifacts/vobi-d3-20261201/ajustes-interface/ajuste-marcell-1440-vinculos.png) · [Noite 1440](../artifacts/vobi-d3-20261201/ajustes-interface/ajuste-noite-1440-bloqueio.png).
- **ECC.** Dois testes reproduziram os defeitos antes da correção. A rodada final aprovou 189 testes em 15 arquivos, sem falhas ou pulos. A cobertura dos dois módulos financeiros acompanhados ficou em 87,64% de linhas e 77,49% de instruções. `validate:local` aprovou lint, arquitetura, tipos e build. A busca por indicadores de segredos e depuração no diff dos quatro arquivos retornou zero. [Antes](../artifacts/vobi-d3-20261201/ajustes-interface/regressao-antes.log) · [Comando dos testes](../artifacts/vobi-d3-20261201/ajustes-interface/ecc-testes-confirmados-result.json) · [Resultado](../artifacts/vobi-d3-20261201/ajustes-interface/ecc-testes-confirmados.log) · [Cobertura](../artifacts/vobi-d3-20261201/ajustes-interface/coverage-summary.json) · [Validação local](../artifacts/vobi-d3-20261201/ajustes-interface/validate.log).

As regras financeiras e o bloqueio de duplicatas foram preservados. A D2 segue aguardando a Contabilidade. Nenhuma publicação ocorreu.
