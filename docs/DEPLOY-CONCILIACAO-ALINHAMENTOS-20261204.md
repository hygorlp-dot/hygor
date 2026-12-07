# ConciliaÃ§Ã£o e filas financeiras â€” consolidaÃ§Ã£o de 04/12/2026

## AutorizaÃ§Ã£o e preservaÃ§Ã£o

O usuÃ¡rio autorizou consolidar ConciliaÃ§Ã£o, A pagar e A receber no checkout principal, preservar as alteraÃ§Ãµes recentes, validar e publicar em produÃ§Ã£o. Solicitou tambÃ©m texto de entrada verde e saÃ­da vermelho. O checkout Ã© C:/dev/repositorio-mrc, branch local codex/company-isolation-final-20261119, HEAD cc4463f52955f1e0c6b5a1762c4bee7f1878b88e, com alteraÃ§Ãµes locais anteriores preservadas. NÃ£o houve reset, troca de branch ou substituiÃ§Ã£o por outro workspace.

A publicaÃ§Ã£o usa o projeto existente MRC, prj_t7UJ797nm3uYPRSSTlFWWZc42tn7, equipe team_poBZ5I1rwStzhvD73ar22b7v. A versÃ£o de produÃ§Ã£o anterior identificada Ã© dpl_CGMhDSKTHPqQZDD8SYYELQrhkaPg. NÃ£o criar previews intermediÃ¡rios.

## AlteraÃ§Ãµes consolidadas

- Filtros e aÃ§Ãµes de ConciliaÃ§Ã£o consomem os componentes compartilhados; consultas auxiliares ficam recolhidas, mantendo estado da automaÃ§Ã£o e falhas visÃ­veis.
- BotÃµes equivalentes conservam os eixos e a escala comum de 32/44 px. Outras aÃ§Ãµes usa Button compartilhado, com identificaÃ§Ã£o acessÃ­vel.
- A pagar e A receber mantÃªm as colunas estÃ¡veis, com a aÃ§Ã£o antes da orientaÃ§Ã£o.
- DescriÃ§Ã£o e rÃ³tulo dos movimentos usam os tokens semÃ¢nticos de sucesso e perigo. RÃ³tulos e sinal dos valores permanecem; a cor nÃ£o confirma conciliaÃ§Ã£o.
- Ajuda e manual revisados, com 158 guias cobrindo 65 abas.
- A publicaÃ§Ã£o passa pela migration versionada 019 e sua conferÃªncia de fechamento do acesso pÃºblico, antes do build dos ativos. Nenhuma configuraÃ§Ã£o de enforcement financeiro foi ativada.

## ValidaÃ§Ã£o

As evidÃªncias atuais ficam em artifacts/consolidacao-financeiro-20261204. NÃ£o usar relatÃ³rios anteriores como prova deste checkout.

- validate:local aprovado: lint, design, manual, arquitetura, tipos e build local.
- Chromium sobre dist do checkout: 12 estados de ConciliaÃ§Ã£o MRC e 48 estados financeiros, nos temas Preciso e Noite; cores computadas, eixos com tolerÃ¢ncia de 1 CSS px, dimensÃµes, teclado e axe aprovados.
- Gate funcional de publicaÃ§Ã£o e auditoria de ciclos aprovados.
- A suÃ­te geral detectou expectativas antigas em quatro arquivos: mock sem upsert das linhas de domÃ­nio; contagem exata de 11 funÃ§Ãµes anterior ao cron Inter, mantendo o teto de 12; comparaÃ§Ã£o literal do JSX do DRE anterior Ã  propriedade update; nome antigo da variÃ¡vel command anterior Ã  normalizaÃ§Ã£o requestedCommand. Os contratos de autoria, limite de funÃ§Ãµes, domÃ­nio de bloqueio e persistÃªncia nÃ£o foram relaxados. Os quatro arquivos passaram no reteste, com 38 testes.
- SuÃ­te completa: 797 arquivos, 6.097 casos; execuÃ§Ã£o inicial com 6.066 aprovados, quatro falhas e 27 pulados. Os quatro arquivos com falha foram corrigidos e reexecutados: 38 testes aprovados. Cobertura agregada apÃ³s o reteste: 6.070 casos aprovados, 27 pulados; nÃ£o se declara que o primeiro comando teve exit 0. PublicaÃ§Ã£o ainda em acompanhamento.

## DRE e limites

As alteraÃ§Ãµes de apresentaÃ§Ã£o preservam IDs, handlers, permissÃµes, valores, datas e comandos. NÃ£o alteram reconhecimento de custos ou receitas, pagamentos, recebimentos nem conciliaÃ§Ã£o. Os ajustes dos testes nÃ£o modificam a API. A migration 019 fecha permissÃµes pÃºblicas de tabelas e funÃ§Ãµes, sem reclassificar dados financeiros. NÃ£o hÃ¡ novo efeito no resultado realizado nem duplicaÃ§Ã£o de custo.

Os testes visuais usam dados sintÃ©ticos e nÃ£o executam operaÃ§Ãµes financeiras reais. A compilaÃ§Ã£o local nÃ£o executa prebuild nem migrations. A migration 019 Ã© conferida no fluxo autorizado de produÃ§Ã£o. A publicaÃ§Ã£o e o smoke test serÃ£o registrados apÃ³s a conclusÃ£o, sem declarar validaÃ§Ã£o de operaÃ§Ãµes reais do banco.


## Bloqueio de publicação

A tentativa dpl_2aAUw3wnxNC7NdTf7KxwKSN59LVS aplicou e conferiu a migration 019, mas terminou em ERROR no orçamento de bundle: 1.894.726 bytes gzip para teto de 1.891.328 bytes. O domínio de produção não foi atualizado por essa tentativa. A verificação do novo CSS em produção permanece pendente.

Provas locais adicionais: variantes textuais do minificador economizaram 11 bytes; recompressão final preservando nomes economizou 98 bytes; agrupamento operacional com 1.250.000 bytes economizou 525 bytes e continuou reprovado. O agrupamento foi revertido ao valor original 1.110.000. Experimentos de compactação da Ajuda preservaram o conteúdo nos roundtrips, mas não atingiram a redução necessária. Nenhuma dessas alternativas foi adotada no código da aplicação.

Proposta concreta, ainda não aplicada: teto total de 1.851 KiB, acréscimo de 4 KiB (4.096 bytes), para acomodar o build validado com 698 bytes de margem. Limites individuais e de mídia permaneceriam inalterados. Patch e cálculo em artifacts/consolidacao-financeiro-20261204/bundle-budget-proposal.*. Em 04/12/2026, o usuário escolheu manter o teto e não publicar. A proposta não foi aplicada e nenhuma nova tentativa de deploy está autorizada. As correções permanecem locais. A tentativa anterior falhou antes da atualização da versão do app em produção; a migration 019 já havia sido aplicada e conferida.


## Redução validada localmente em 04/12/2026

A compilação local com a configuração de produção mediu **1.891.069 bytes gzip** no verificador padrão, ante **1.894.726** na tentativa anterior. A redução foi de **3.657 bytes**, com **259 bytes de folga** no teto de **1.891.328**. O orçamento total, os limites individuais e os limites de mídia são os mesmos. O relatório de tamanho está em [verified-bundle.json](../artifacts/reducao-bundle-local-20261204/verified-bundle.json).

A redução compartilha cópias idênticas de utilitários do Radix, compacta a representação dos guias com verificação de igualdade durante o build e reaproveita textos idênticos nos chunks gerados. Mantém o pré-carregamento da entrada e simplifica as listas de pré-carregamento dentro dos grupos operacionais. As importações ES carregam as dependências restantes ao abrir esses módulos. O empacotamento não altera as regras financeiras, a persistência ou o DRE.

Os cinco arquivos que concentram as correções visuais da Conciliação e das filas financeiras mantiveram os mesmos hashes do snapshot aprovado. As alterações recentes de Compras e da Ajuda foram incluídas no build. A navegação da Ajuda foi exercitada no desktop e no celular. As instruções operacionais existentes continuam aplicáveis. O manual gerado foi conferido.

Foram executados lint, arquitetura, tipos, gate financeiro em memória, auditoria de ciclos, 50 testes selecionados e dez jornadas no Chromium. As provas visuais cobriram 60 estados nos temas Preciso e Noite. Conferiram as cores de Entrada e Saída, as dimensões dos controles, os alinhamentos, o teclado e verificações automatizadas de acessibilidade. Um build intermediário foi descartado após o navegador detectar uma fronteira de token incorreta depois de `return`. A correção foi coberta por um teste e revalidada no build final. A suíte geral não foi repetida nesta rodada.

Para reproduzir, use `VERCEL_ENV=production` somente no processo local, rode `npm run build:local -- --outDir artifacts/reducao-bundle-local-20261204/verified-dist` e execute `node scripts/bundle-metrics.mjs` com `BUNDLE_DIST_DIR` apontando para esse diretório. O pipeline local usa a configuração de artefatos de produção sem chamar o prebuild, migrations ou serviços de publicação. Não houve deploy.

## Publicação em 04/12/2026

O novo pedido de deploy autorizou a publicação do build reduzido. Foi criada uma única implantação de produção no projeto MRC, `dpl_4acAwfq6anNLecNHEjS9B2Q7jvQZ`. O build remoto passou no teto original com 1.846,75 KiB gzip. O gate funcional, a auditoria de ciclos e a conferência de acesso público da migration 019 passaram no build remoto.

A implantação ficou pronta sem atribuição automática do domínio. A promoção ativou o mesmo build, sem recompilar. Por consulta à Vercel, `erp.marcelleng.com.br` passou a resolver para a nova implantação. O teste de leitura retornou HTTP 200 no ERP e confirmou os ativos da candidata local, as cores de Entrada e Saída da Conciliação e a regra de colunas das filas financeiras. A API respondeu 405 a GET sem autenticação. Nenhuma operação financeira real foi executada no teste.

A implantação que atendia o domínio antes da promoção era `dpl_CxBcNqt1kuo2cuNM7U2c5JicKVon`. Os logs e o resultado da leitura pública estão em `artifacts/reducao-bundle-local-20261204/`.
