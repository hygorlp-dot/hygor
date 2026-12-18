# Histórico fiscal automático — implementação local

Base `a770478c7389241a6ff1deac2323b61fcdf546b2`. Branch exclusivamente local `codex/ponto-historico-fiscal-20261106`, checkout `C:/dev/ponto-historico-fiscal-20261106`.

## Resultado entregue

O histórico prospectivo está implementado. A gravação de batidas usa o algoritmo e as tabelas existentes; eventos administrativos entram numa tabela própria, usando **o mesmo contador NSR e a mesma trava transacional por estabelecimento**. Hashes administrativos possuem uma versão interna identificada. Nenhum hash, NSR, horário, CPF ou payload de batidas antigas é recalculado pela transição.

| Evento | Origem da captura | Limite explícito |
|---|---|---|
| Inclusão/alteração do estabelecimento, tipo 2 | Trigger do banco, com contexto do usuário autenticado na operação da API | CPF/local ausentes ficam pendentes; escrita SQL sem contexto não recebe CPF inventado. |
| Inclusão/alteração/exclusão de trabalhador, tipo 5 | Projeção fiscal mínima sincronizada no mesmo salvamento transacional do ERP | Mantém ID, nome, CPF, lotação e situação; não copia telefone, remuneração, documentos ou biometria. |
| Troca de obra/estabelecimento | Alteração de vínculo e sincronização do cadastro; troca automática de lotação pelo ponto integrada à mesma transação | Uma transferência entre estabelecimentos gera saída na origem e entrada no destino, sem mover batidas antigas. |
| Disponibilidade observada, tipo 6 | Consulta autenticada bem-sucedida do coletor e função de observação de estado | Repetição do mesmo estado não gera eventos. Uma consulta NTP malsucedida ou falta de rede do aparelho não é declarada como indisponibilidade do REP. |
| Ajuste de relógio, tipo 4; retorno de energia/indisponibilidade, tipo 6 | Operação administrativa autenticada para receber evidência do mecanismo que realizou/observou o evento | A aplicação não ajusta o relógio do Windows/Vercel nem instala um monitor externo nesta entrega. Captura automática desses eventos do sistema operacional ainda requer integração operacional; a API de registro não é prova de que o evento ocorreu. |

A migration não converte marcações formato 1 em registros fiscais nem transfere seus números locais para NSR fiscal. O legado fica preservado e explicitamente pendente.

## Transição segura

1. A migration `023_ponto_historico_fiscal.up.sql` instala as tabelas/funções **sem ativar empresas** e sem inserir eventos fiscais retroativos. Foi integrada à rotina futura de migrations, com checagens de seis tabelas protegidas e sete funções de entrada.
2. Somente a operação `ponto-historico-fiscal-ativar`, autenticada como administrador global, ativa a empresa. Não há botão novo nesta entrega; a operação é administrativa no servidor.
3. O servidor lê o cadastro completo do ERP. A ativação guarda data observada, responsável, último NSR/hash, quantidade de batidas/legados anteriores e estado atual do estabelecimento. O cadastro observado na abertura é marcado como observação inicial.
4. Empresa/estabelecimento já existente antes da ativação ou com registros anteriores mantém `lacuna_anterior=true`. A ativação não significa que o histórico antigo ficou completo.
5. Repetir a ativação não muda o marco nem renumera registros. Requisição repetida de evento conserva o resultado; reutilizar sua chave com conteúdo divergente é recusado.
6. O contador, o cadastro ERP e o histórico são confirmados juntos nos caminhos transacionais integrados. Conflito de versão ou falha provoca rollback, sem NSR consumido indevidamente.

A publicação e a ativação real **não foram feitas**. Uma publicação futura exige revisão/backup e versão compatível primeiro; só depois se executa a ativação administrativa autorizada. Após começar a sequência mista, voltar ao auditor antigo, que conhece somente batidas, não é um rollback compatível. Preservar o banco e avançar com correção compatível.

## Auditoria e proteção

- Snapshot lê administrativos e marco de transição e continua conferindo consistência do topo durante a extração.
- Auditoria confere a cadeia inteira, escopo de empresa/estabelecimento, conteúdo administrativo, NSR, hashes, horário material e vínculo com as batidas.
- A antiga configuração `historicoAdministrativoCompleto=true` deixou de ser usada como prova. Dados ausentes, lacuna anterior e transição divergente mantêm pendências explícitas.
- Seis tabelas novas com RLS; sem acesso direto de `anon`/`authenticated`; `service_role` lê, mas não recebe INSERT/UPDATE/DELETE direto nessas tabelas. Funções privilegiadas usam `search_path` fixado e EXECUTE restrito ao backend.
- Diários, ativação, instalação e transição são protegidos contra UPDATE/DELETE/TRUNCATE. As projeções atuais são mutáveis somente pelas funções internas.
- Dados do responsável vêm da identidade autenticada; CPF inválido/ausente fica pendente. A API não usa CPF declarado pelo corpo da requisição como identidade do operador.
- Ajustes e disponibilidade não entram na cadeia local do aparelho e não alteram o instante da captura. O cursor de comprovantes continua selecionando somente batidas; lacunas numéricas ocupadas por eventos administrativos não representam novos comprovantes.

## Ensaios específicos

Foram exercitados com dados exclusivamente sintéticos:

- Migration sobre batida já aceita; comparação integral das linhas de evento e registro fiscal antes/depois.
- Marco de transição idempotente, lacuna anterior e instalação sem ativação.
- Inclusão/alteração/exclusão/reinclusão; mudanças de telefone e salário sem evento fiscal indevido.
- Mudança de vínculo de obra e transferência entre estabelecimentos, conservando a batida original.
- Sequência compartilhada entre nova batida e administrativos; cadeia local do aparelho permanece independente.
- Retry e chave conflitante; rollback do cadastro/contador; salvamento ERP e diário na mesma transação.
- Identidade autenticada contra CPF forjado no corpo; restrições de acesso, RLS e bloqueio de mutação.
- Adulteração/omissão no snapshot; flag antiga incapaz de liberar emissão.
- Concorrência em PostgreSQL real: dois aparelhos com oito batidas e doze administrativos concorrentes, além do registro inicial do empregador, formando NSRs 1–21; dezesseis retries simultâneos gerando um único registro; oito sincronizações iguais sem duplicar inclusão.

Os bancos PostgreSQL são descartáveis, em tmpfs e loopback 15439, base `k110_isolado`, imagem local PostgreSQL 17 Alpine. Credenciais efêmeras fora do Git; nenhum banco ou serviço permanente foi alterado.

As fixtures antigas de exportação exclusivamente tipo 7 continuam identificadas como sintéticas e anteriores à 023. Seu marco inicial é controlado pelo teste; **não são evidência de transição real ou liberação de AFD misto**. A transição real é verificada separadamente nos testes SQL novos. Mocks dos consumidores ERP foram atualizados para reconhecer a nova fronteira transacional; não substituem os testes reais da migration.

## Verificações da entrega

Os resultados finais e os caminhos dos relatórios de execução são registrados no adendo ao fim deste documento. Nenhum resultado de uma rodada com falhas foi usado como aprovação da entrega.

Ajuda e manual revisados, mantendo a linguagem e os componentes existentes; sem nova tela ou estilo. Skills aplicadas: brainstorming, systematic-debugging, Supabase, PostgreSQL best practices, verification-before-completion; Impeccable/shadcn consultadas para a orientação da ajuda. Detector mecânico do texto alterado sem apontamentos. Isso não equivale a uma revisão visual nova de todo o ERP.

## O que continua pendente

**A exportação AFD com cadeia mista permanece bloqueada.** A extração já reúne os tipos administrativos, mas o gerador/validador não adota uma interpretação presumida do hash anterior quando existem tipos sem campo SHA-256. É necessária validação técnica independente suficiente desse caso antes de liberar a exportação/assinatura. Essa limitação foi mantida e comunicada durante a implementação.

Também permanecem: evidências reais dos períodos anteriores, cadastros/responsáveis incompletos, integração operacional de relógio/energia/indisponibilidade, disponibilidade/backup, aparelho físico e acesso de 48 horas, separação entre comprovante individual e AEJ, INPI/documentos e primeira emissão oficial. A entrega não certifica conformidade integral do REP-P e não conclui o ensaio RH → pagamento → conciliação → custo.

Não alterar o arquivo da política de entrega para contornar essas pendências. Não houve emissão/envio, liberação fiscal, push, PR, preview ou deploy. O bloqueio de envio de histórico permanece preservado.

## Referências

- [Leiaute oficial AFD do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf).
- [Supabase — triggers PostgreSQL](https://supabase.com/docs/guides/database/postgres/triggers).
- Desenho local: `docs/PONTO-HISTORICO-FISCAL-DESENHO-20261106.md`.

## Adendo — resultados finais verificados

- **665 arquivos, 5.048 testes JS aprovados, zero falhas e 18 casos PostgreSQL ignorados somente nessa execução ampla.** Todos os 18 foram executados e aprovados separadamente em PostgreSQL descartável: cinco ARP anteriores, dez adicionais anteriores e três novos de concorrência mista. O grupo adicional executa também um teste estático JSONB já contado; não somar esse caso repetido. Total efetivamente coberto: **5.066 testes JS distintos aprovados**.
- Novos testes específicos: **17 casos SQL/PGlite de histórico/transição e três de projeção/identidade**, todos aprovados; estão contidos no total amplo. Conferência final adicional das seis tabelas confirma RLS, ausência de SELECT para anon/authenticated e ausência de escrita direta para service_role.
- Regressões de consumidores ERP e integração com worker Python: 52 testes focados aprovados. Caminho de troca automática de lotação e transição reavaliado em grupo de 31 casos aprovado. São subconjuntos, não totais adicionais.
- Navegador desktop/celular: seis aprovados. Lint/design/manual e TypeScript aprovados; build local do Vite aprovado. Arquitetura: 874 arquivos, 2.851 arestas, nenhum ciclo detectado. `git diff --cached --check` aprovado antes do commit.
- Migrations exercitadas somente nos bancos descartáveis. O executável de migration também foi chamado sem ambiente de produção e confirmou que a aplicação automática foi ignorada. Remoção dos três contêineres das execuções finais confirmada; árvore do checkout candidato de origem permanece limpa.
- Ambiente de teste deste worktree compartilha `node_modules` por junction. A primeira execução ampla final encontrou restrição de leitura do worker PDF fora da raiz (sem teste de produto reprovado nessa rodada); foi usada uma configuração **privada**, permitindo somente o checkout e o diretório real dessas dependências. Reexecução completa: sucesso, sem falhas de coleta ou casos reprovados. A configuração versionada/produção não foi alterada para contornar isso. O carregamento dessa configuração privada emitiu aviso de dependência opcional de DevTools; build continua com avisos anteriores de chunks/ExcelJS. Não foram ocultados com upgrades ou mudanças de limites.

Evidências privadas em `C:/Users/hygor/.codex/private-config/ponto-debug-etapas-20261106`: `historico-validacao-final.json`/`.log`, `historico-seguranca-final.log`, `historico-transicao-final.log`, `historico-regressoes.log`, `historico-postgres.log`, `historico-postgres-ambiente.json`, `historico-legado-arp.log`/`.json`, `historico-legado-extra.log`/`.json`, `historico-playwright.log`, `historico-lint-final.log`, `historico-build-final.log`, `historico-ajuda-detect.json`, `historico-containers-removidos.json` e `historico-fontes.json`. Nenhuma credencial faz parte do commit.

Comandos de referência: `node node_modules/vitest/vitest.mjs run --maxWorkers=4` (com `PONTO_INTEGRACAO_PYTHON` apontando para o venv de teste e o adaptador privado acima quando houver junction); `npm run lint`; `npm run typecheck`; `node node_modules/vite/bin/vite.js build --outDir output/build-local`; `node node_modules/@playwright/test/cli.js test --config playwright.duas-batidas.config.mjs --reporter=line`. Não usar `npm run build` nesta validação isolada: o prebuild inclui rotinas remotas. PostgreSQL exige os runners isolados ou conexão local descartável explicitamente conferida.
