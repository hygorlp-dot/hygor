# Deploy: envio de arquivos em lote

Data: 15/11/2026.

- Producao: https://marcellapp.vercel.app/
- Implantacao READY: `dpl_55aoLKcgg4PwsCsqKMj5xG4YoPzS`.
- URL imutavel: https://mrc-da99qzol8-hygor-s-projects1.vercel.app/
- Commit local: `dad428bc97de2f1bc3b9153e6106196bebb93947`.
- Base preservada: `cd584b1d1871cfac0f59d9071bec0be7f4230233`, implantacao `dpl_3R2AxxuaZiqgLvkRNaxcbQ17SbcE`.
- Checkout: C:/dev/releases/arquivos-lote-20261115.
- Espelho publicado: C:/dev/releases/arquivos-lote-upload-20261115.

## Escopo

Arrastar de 2 a 20 arquivos para a pasta abre uma conferencia unica. No celular ou teclado, Adicionar arquivos e Selecionar arquivos permitem selecionar varios. Enviar arquivos envia para o OneDrive e registra um unico lote. Cada arquivo mantem limite de 3 MiB, nome como titulo e revisao R01. O envio individual e Nova revisao continuam disponiveis.

Permissoes de obra/pasta e regras de documento sao reutilizadas. IDs proprios, validacao atomica da central e chave idempotente impedem gravacoes parciais e duplicatas em novas tentativas. Documentos e revisoes existentes nao sao substituidos. A retomada reaproveita uploads confirmados nesta sessao; cancelar nao apaga arquivos ja enviados ao OneDrive. A fila nao sobrevive ao fechamento/recarregamento, conforme ajuda atualizada.

Somente seis arquivos existentes e o novo BatchFileForm.jsx mudaram no manifesto de 1.329 fontes. API, integracoes anteriores e demais fontes da producao foram mantidas byte a byte. Outras alteracoes locais no checkout principal nao foram sobrescritas nem publicadas. Ajuda e manual foram revisados; o manual fica no checkout e e excluido do pacote pela regra vigente.

## Otimizacao e validacao

O usuario recusou elevar o teto. Todos os limites permaneceram inalterados. A folha compartilhada de estilos reduz repeticao de compressao e dispensa CSS separado por rota; modelo/permissoes documentais foram isolados sem efeitos de inicializacao. Nenhuma dependencia foi adicionada. Experimentos descartados nao entraram no manifesto.

- Build local: 1.897.414 bytes JS/CSS gzip, teto 1.908.736 bytes; folga 11.322 bytes. Limites individuais aprovados.
- Build remoto: 1.852,94 KiB, mesmo total arredondado do local; gate aprovado.
- 49 testes passaram. Lint, tipos, design e manual (117 guias/65 abas) passaram; arquitetura sem violacoes em 1.635 modulos.
- 75 chunks iniciaram em sessoes novas, sem falhas. SINAPI e ORSE processaram dados sinteticos em DEV e build, sem erros.
- Navegador 1440/390 px: arraste e selecao multipla, falha simulada no segundo upload, retomada, um unico comando e persistencia apos recarregar; documento anterior preservado. Capturas revisadas visualmente.
- Uma implantacao e um build remoto (23 segundos), via conector Vercel autenticado. Nenhum push, PR ou preview intermediario.
- Alias principal confirmado na nova implantacao. Checagem publica: HTTP 200 e titulo MARCELL em desktop/celular, sem overflow, pageerror ou JS/CSS ausente. Endpoints de dados e OneDrive recusaram chamadas sem autenticacao com HTTP 401.

Os fluxos autenticados usam arquivos e armazenamento sinteticos localmente. Nao foi realizado upload operacional real em producao; capacidade, credenciais e gravacao real no OneDrive nao sao comprovadas por esses testes. Nao houve migracao nem alteracao de plano ou permissao real.

## DRE

Sem efeito no resultado realizado. O lote modifica a central documental e recibos de auditoria. Testes comparam os demais dados. Nao cria previsao, compromisso, estoque fisico, custo reconhecido ou pagamento e nao duplica custo ao anexar documentos.

Evidencias no checkout: artifacts/final-tests.log, final-lint.log, final-types.log, final-cycles.log, final-browser.log, final-workers.log, release-cold-chunks.json, remote-build-events.json, production-check.json e files-batch-390.png / files-batch-1440.png. Manifesto e relatorio final de bundle ficam em artifacts do espelho publicado.

## Validacao real e correcao complementar

Dois TXT tecnicos (138 bytes cada) foram enviados pela sessao real do app para K1-10, pasta logica CONTRATO. Os dois apareceram fisicamente no OneDrive em App/K1-10/03 - Documentos/Central de arquivos. A central rejeitou inicialmente o registro com Chave idempotente operacional invalida: o prefixo files-batch: usava dois-pontos, recusado pelo contrato da API. Os testes anteriores de navegador usavam adaptador local que nao verificava esse contrato; essa lacuna foi reproduzida por teste vermelho e corrigida.

A interface agora gera files-batch- seguido de UUID. A API normaliza somente o formato historico exato desse comando para a mesma chave canonica, preservando as permissoes, o validador e a retomada de sessoes antigas sem repetir uploads. Outros comandos ou chaves malformadas nao recebem compatibilidade. O navegador de teste agora verifica explicitamente o contrato real da chave; o adaptador local tambem aplica o validador. 92 testes de arquivos, permissoes, escopo e acesso OneDrive passaram; lint, tipos e auditoria de ciclos passaram. Build continua dentro do teto. Ajuda e manual revisados: correcao interna sem alteracao das instrucoes de uso ou impacto no DRE.

O lote original permanece aberto para confirmar somente os registros, reaproveitando os arquivos ja enviados. Resultado da retomada real sera registrado apos a publicacao corretiva.
