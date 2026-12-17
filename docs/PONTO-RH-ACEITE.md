# Aceite integrado Ponto → RH → Financeiro

## Situação em 05/11/2026

Aceite completo ainda pendente. Este registro documenta uma validação parcial nova e não substitui o ensaio integrado com componentes reais e persistência de teste.

- Branch exclusivamente local: `codex/ponto-rh-aceite`.
- Base: `63dc929eb29cc4c69eae43471ab2fb7f3f5bf311`.
- Entrega Android informada: `C:/dev/inpi-repp-preparacao`, mesma base, alterações preparatórias INPI ainda sem commit. A base não identifica essas alterações locais.
- Retorno RH em 06/11/2026 UTC: candidato local `04bcd0180414eb47e9be626076775b8efe838d49`, checkout `C:/dev/ponto-repp-apk19-local`, branch `fix/ponto-repp-apk19-local`. Conferidos HEAD, árvore limpa e ancestralidade da base `63dc929e`. Relatório: `docs/PONTO-APK19-VALIDACAO-LOCAL.md` nesse checkout. Pacote Android separado `br.com.arcd.pontoobra.piloto.repp19`, versão 1.1.4 (19).
- O RH confirmou que a entrega cobre ponto/fiscal e não inclui harness nem execução do fluxo integrado RH → financeiro → custo. Os resultados específicos do relatório do candidato são evidência do autor, ainda não reexecutados neste aceite. Não foi efetuada integração automática dessa branch.
- Os bancos descartáveis relatados validam a ARP; não estabelecem por si só um ambiente com componentes reais e persistência para todo o ERP. O roteiro/harness integrado e a confirmação desse ambiente permanecem pendentes.

## Resultado novo: concorrência ARP com PostgreSQL real

Execução concluída em `2026-11-05T23:09:51Z`, código de saída zero: **5 testes passaram**, sem testes ignorados neste arquivo.

Comando no checkout Android: `node node_modules/vitest/vitest.mjs run server/ponto-eletronico/arp/arp-concorrencia.pg.test.js`.

Foi usado PostgreSQL 17 Alpine já disponível localmente, imagem `sha256:5d9ee39acd134b44f52fc49ca3b88fc651f0560b0db93292fcd37ff150c71d3a`. Contêiner dedicado `marcell-k110-pg-20261105-4f9ac9`, acesso por loopback na porta 15439, banco sintético em tmpfs, credenciais efêmeras. O contêiner foi interrompido e removido após o teste. Não foram acessados dados de produção nem alterados serviços permanentes.

Cobertura dos cinco casos:

1. Registros simultâneos de múltiplos aparelhos, sequência NSR e cadeia fiscal.
2. Retentativas simultâneas do mesmo evento, sem duplicação de NSR/hash.
3. Sequências independentes por estabelecimento.
4. Rollback sem consumo indevido de NSR.
5. Resposta perdida e reenvio preservando o NSR original.

Evidências locais privadas, sem credenciais no relatório: `C:/Users/hygor/.codex/private-config/ponto-k110-local/resultado-arp-postgres.json` e `arp-postgres-testes.log` no mesmo diretório. A execução usa as migrations 016/017 e a função real `ponto_arp_registrar`; não valida uma implantação Supabase de homologação.

## Pendências para o aceite completo

### Entrega REP-P de 06/11/2026

Candidato local `298e78bae69b774b7ff664de1f4c0c9eed3aace5`, checkout `C:/dev/inpi-repp-integrado-20261106`, base `04bcd0180414eb47e9be626076775b8efe838d49`. HEAD e árvore limpa conferidos. Relatórios do candidato: `docs/PONTO-INPI-REP-P-ENSAIO-INTEGRADO-20261106.md` e `docs/PONTO-INPI-REP-P-REVISAO-DOCUMENTAL-20261106.md`.

Reexecução independente neste aceite: `PONTO_INTEGRACAO_PYTHON=C:/dev/inpi-repp-python-local/Scripts/python.exe`, comando `npm run ponto:teste:integrado`, **8 testes passaram**, exit 0, duração 15,48 s. Cobre lógica real coletor → handler → ARP/PGlite → snapshot/auditoria → conferência/comando → AFD/AEJ → HTTP para worker Python temporário com assinatura sintética. Comprovados nos cenários: duas batidas com 480 minutos na sexta-feira, O/P/P/O, preservação de `eventIds`, multiobra A/B com revisão explícita, retentativa sem novo NSR, chegada tardia invalidando conferência, restauração local, recusa de certificado sintético como oficial/cofre, autenticação/rotação/revogação e queda do worker.

Limites: coletor e grade RH em memória; relógio/captura controlados por fixture; ARP em PGlite; sem biometria/aparelho físico, infraestrutura operacional ou acesso real de 48 h. Multiobra não comprova rateio financeiro. **Pagamento, conciliação e custo não foram exercitados nesta entrega.** Os totais amplos declarados pelo Android (732 JS, 35 Python e 6 Playwright) permanecem evidência do autor; a reexecução independente aqui foi somente dos oito integrados. Os cinco PG ignorados nessa rodada não anulam nem se somam à execução PostgreSQL separada registrada acima.

A revisão documental registra material preparatório com referências antigas e pendências de versão definitiva, autoria/datas, cessão, DV, confirmação de GRU, protocolo/certificado e atestado. Essas observações não liberam emissão oficial; não foram alterados bloqueios fiscais, produção ou serviços permanentes.

### Itens ainda abertos

Auditoria de código/arquitetura de 06/11: documentada em `docs/PONTO-AUDITORIA-CODIGO-ARQUITETURA-20261106.md`. Base ampla `02dae504`, correção de prontidão no candidato final `a770478c7389241a6ff1deac2323b61fcdf546b2`; 125 fiscais reexecutados após correção. Na base ampla passaram 759 JS, cinco PG reais em execução separada, 35 Python e seis testes de navegador, lint/tipos/build/ciclos. Esses resultados não foram tratados como ensaio RH/financeiro nem como conformidade integral REP-P. Novos achados de arquitetura mantêm a liberação pendente; produção não alterada.

Complemento REP-P entregue e conferido: commit local `b1465a8eddfcabc0e35ee008cbd02eb1dd2bf957`, mesma árvore Android, limpa. Corrige exportação AEJ de ajustes explícitos do RH preservando originais e reforça validação administrativa AFD sem liberar cadeia mista. Reexecução independente: 42 testes focados e oito integrados aprovados; arquivos de implementação idênticos aos do commit por SHA-256. Relatório do autor: `docs/PONTO-INPI-REP-P-COMPLEMENTO-20261106.md`. Não valida D01, pagamento, conciliação ou custo; nenhuma publicação. Pendências documentais/operacionais e busca em `C:/dev` discriminadas em `docs/PONTO-COMPROVANTES-LIBERACAO-20261106.md` nesta branch.

- Confirmar os commits compatíveis RH/Android e o ambiente isolado do ensaio integrado.
- Executar cadastro → ponto → ocorrência → quinzena → aprovação → pagamento fictício → conciliação → custo, com componentes reais e persistência exclusivamente de teste.
- Retestar D01 (adiantamento fechado), origem `eventIds`, multiobra e eventos tardios, incluindo papéis/permissões e idempotência.
- Registrar modelo/versão e teste físico Android; responsável informado: Hygor.
- Recuperar evidências anteriores, se existentes; resultados antigos não foram presumidos nem reconstituídos.

Nenhuma aprovação de custo foi solicitada novamente. Nenhum pagamento real, custo novo, envio de histórico ou liberação fiscal foi efetuado. Esta validação técnica não remove os bloqueios documentais de envio automático dos comprovantes.

## Nova depuração completa em 06/11/2026

Relatório independente: `docs/PONTO-DEBUG-POR-ETAPAS-20261106.md`. No SHA final `a770478c7389241a6ff1deac2323b61fcdf546b2`, foram executados 5.028 testes JS da suíte completa e, separadamente em PostgreSQL descartável, todos os 15 inicialmente ignorados: **5.043 casos distintos aprovados**. O segundo grupo PG incluiu um teste estático repetido, excluído desse total. Também passaram 28 verificações adicionais ACL/RLS, 35 testes Python existentes, 11 diagnósticos Python adversariais e seis de navegador; lint, tipos, build e ciclos foram reexecutados. PDFs sintéticos renderizados/inspecionados e assinatura/tamper testados; APK19 conferido por hash, modelos, assinatura v2 e alinhamento. Nada disso substitui teste físico ou o fluxo financeiro completo.

Produção consultada somente por leitura às 12:38 Bahia: conexão e integridade aprovadas, emissão bloqueada pelos mesmos oito requisitos. Cofre às 12:39: quatro contatos, zero comprovantes, 63 tarefas. Sem deploy, envio, histórico, alteração de batidas ou eliminação de bloqueios. Lacunas de ARP/AFD, emissão individual acoplada ao AEJ e disponibilidade operacional mantêm o aceite aberto. Não houve nova solicitação de aprovação de custo ao Android.

Ajuda e manual: sem alteração de comportamento do app nesta etapa; apenas execução de teste existente e registro de evidência.

## Histórico fiscal prospectivo — entrega local de 06/11/2026

Por solicitação explícita do usuário, foi implementado e testado o histórico automático em checkout separado `C:/dev/ponto-historico-fiscal-20261106`, branch local `codex/ponto-historico-fiscal-20261106`, commit `927c2fab`, base `a770478c`. Não houve alteração da árvore RH/Android de origem, publicação ou envio.

A migration 023 preserva batidas/NSRs/hashes anteriores e instala a estrutura inativa. Ativação administrativa separada registra o marco e as lacunas anteriores; cadastros/transferências integram a sequência fiscal em transação. Auditoria da cadeia mista interna e interfaces de observação implementadas. Registro de energia/ajuste/indisponibilidade ainda depende de observação operacional real; AFD misto continua bloqueado até validação independente do encadeamento oficial. Relatório: `docs/PONTO-HISTORICO-FISCAL-VALIDACAO-20261106.md` no novo checkout.

Validação final: 5.048 JS aprovados na suíte completa e todos os 18 casos PG dependentes aprovados em execuções separadas, total 5.066 casos distintos; seis testes de navegador, lint, tipos e build aprovados. Inclui 20 casos novos de projeção/transição e três novos PG concorrentes. Nenhuma emissão ou ativação real; política de não enviar histórico preservada. Essa entrega não encerra o aceite integrado RH → pagamento → conciliação → custo nem comprova D01.


## AFD misto e operacao auditavel — entrega local de 06/11/2026

Entrega `a54506437650e363a4a54ae03641b32baacda43d`, branch local `codex/ponto-afd-operacao-20261106`, checkout `C:/dev/ponto-historico-fiscal-20261106`, base `927c2fab`. Relatorio: `docs/PONTO-AFD-OPERACAO-VALIDACAO-20261106.md` nesse checkout. Nenhuma publicacao, migration em producao, instalacao de monitor permanente, emissao ou envio de historico.

AFD misto validado tecnicamente por implementacao Python independente: CRC, SHA, NSR, datas, contagens e contexto externo de filtro. Leiaute oficial MTE 004 obtido em 06/11, SHA-256 `0e7d6c5a967c8e7b211b17e5930a25f26db4db3155a7ed36eac94561bf537cbd`. Interpretacao de SHA apos administrativo sem hash ainda nao tem esclarecimento normativo/vetor oficial; bloqueio `INTERPRETACAO_AFD_MISTO_PENDENTE` preservado. Teste proprio nao equivale a homologacao.

Implementados ajuste logico versionado/atomico com responsavel e tipo 4, conflito de revisao no ingresso, prova operacional assinada com escopo fixo, disponibilidade 07/08 idempotente e fila SQLite do monitor. Falha de cofre e separada da ARP; timeout nao inventa indisponibilidade ou retorno de energia. Horas originais/hashes/NSRs anteriores preservados. Correlacao dos relogios API/banco, comparabilidade entre instancias e observacao fisica continuam pendentes no destino; nenhuma sincronizacao de Windows/PostgreSQL foi presumida.

Verificacoes: suite completa 5.080 JS aprovados, 20 dependentes PG aprovados em execucoes separadas descartaveis; apos ultimo reforco monotonico, 33 focados aprovados incluindo um caso novo. Python: 35 de assinatura e sete do monitor; seis de navegador; lint, tipos, build, manual e ciclos aprovados. Ensaio HTTP real local com agente Python, API JS e PGlite registrou saude/falha/retomada preservando batida antiga. Nao substitui o fluxo RH/financeiro, D01 ou teste fisico Android. Aceite integrado permanece aberto.


## Pacote tecnico INPI fechado — 06/11/2026

Material fonte `a54506437650e363a4a54ae03641b32baacda43d`, identificacao `2026.11.06-a5450643`. Pacote em `C:/dev/MARCELL-INPI/MARCELL-PONTO-definitivo-20261106-a5450643`, 448 arquivos e 1.407.814 bytes no ZIP. SHA-512 do ZIP: `d5ae1b267aad191214e12567cf514ae0de56ffdcf6ce8327f0e15e65ce29f4eee9f3eab07d44082f79d53e6a97487fb6c15c45c3c2ebb06bc2714381b87d8fb5`. Inventario por fonte, terceiros e dependencias preservados; Python/PowerShell conferiram o hash, teste de adulteracao recusado, copia local adicional identica. Fontes do app nao modificados, sem publicacao, protocolo, envio ou historico. Datas, DV/assinatura e baixa da GRU ainda dependem da conferencia propria; fechamento do material nao e conformidade REP-P nem encerra aceite financeiro. Relatorio no checkout de origem: `docs/PONTO-INPI-PACOTE-DEFINITIVO-20261106.md`.


## Candidato posterior por documento f03048c — conferência com ressalva

Recebido da sessão Android o commit local `f03048c93addd789505e5b7957ee5545a89899be`, branch `codex/ponto-afd-misto-20261106`, checkout `C:/dev/ponto-afd-misto-20261106`, sobre `a5450643`; HEAD e árvore limpa conferidos. Separa o contrato de prontidão do comprovante por marcação do AEJ diário, preservando os demais bloqueios fiscais. API e processador precisam de atualização coordenada futura. Relatório do autor: `docs/PONTO-LIBERACAO-PENDENCIAS-20261106.md`.

Reexecução independente em 06/11: `PONTO_INTEGRACAO_PYTHON=C:/dev/inpi-repp-python-local/Scripts/python.exe node scripts/testar-ponto-integrado.mjs`, sem serviços permanentes ou banco externo. **21 aprovados e um reprovado entre 22**: `integracao-local.test.js:162`, entrada com jornada aberta esperava `ASSINATURA_NAO_VALIDADA`, mas recebeu `INTEGRIDADE_REPROVADA`. Portanto não foi confirmado o avanço desse caso até o assinador. Evidência privada: `ponto-afd-operacao-20261106/verificacao-f03048c-integrada.log`. Falha encaminhada ao responsável; nenhum módulo Android/RH alterado pela coordenação e nenhuma flexibilização de integridade autorizada. Os demais totais reportados pelo autor não foram reexecutados nesta conferência nem somados.

ZIP INPI de `a5450643` rechecado por SHA-512: permanece `d5ae1b267aad191214e12567cf514ae0de56ffdcf6ce8327f0e15e65ce29f4eee9f3eab07d44082f79d53e6a97487fb6c15c45c3c2ebb06bc2714381b87d8fb5`. O novo candidato não integra esse material, que não foi substituído. Sem publicação, ativação, envio ou histórico; aceite financeiro/ensaio físico continuam abertos.


## Ressalva do ensaio de jornada aberta corrigida — a7ab515

Por solicitação direta do usuário para corrigir e reexecutar sem publicar, alinhada a correção com o responsável no checkout isolado `C:/dev/ponto-afd-misto-20261106`. SHA final `a7ab515676559ca897a08bd973f2fe54c95797c4`, sobre `f03048c9`; árvore limpa conferida. Alteração restrita a `integracao-local.test.js` e relatório, sem mudança no código operacional ou auditoria.

Causa: o ensaio truncava eventos ordenados por UUID e registros fiscais ordenados por NSR, podendo combinar marcação e registro de eventos diferentes. Agora o banco de teste recebe apenas uma entrada, sem saída/RH, com conferência explícita das identidades e da integridade antes da assinatura. A recusa de certificado sintético e a ausência de recibo oficial permanecem obrigatórias.

Reexecução independente: **22/22 integrados/focados aprovados** com worker HTTP Python e bancos sintéticos; **38/38 testes Python** do assinador/cofre/processador aprovados. Arquivo de teste SHA-256 idêntico antes e depois da execução: `7656f28703fb1cc3bc53d64fdc22fc95424e6fe934867467aa6695c52e33b470`. Logs privados `ponto-afd-operacao-20261106/reteste-candidato-jornada-aberta.log` e `reteste-candidato-python.log`. Ressalva específica do ensaio anterior superada; não equivale a liberação fiscal, teste físico ou aceite financeiro.

ZIP INPI e SHA-512 conferidos novamente e preservados: `d5ae1b267aad191214e12567cf514ae0de56ffdcf6ce8327f0e15e65ce29f4eee9f3eab07d44082f79d53e6a97487fb6c15c45c3c2ebb06bc2714381b87d8fb5`. Nenhum fechamento novo, publicação, ativação ou envio de histórico/comprovantes. A versão posterior por documento continua separada do material INPI a5450643.


## Novo pacote INPI autorizado — versão a7ab5156

Novo material fechado a pedido do usuário no commit `a7ab515676559ca897a08bd973f2fe54c95797c4`, em `C:/dev/MARCELL-INPI/MARCELL-PONTO-definitivo-20261106-a7ab5156`. ZIP com 454 arquivos e 1.425.734 bytes; 441 fontes/metadados inventariados, incluindo quatro evidências de teste sintéticas. SHA-512 do ZIP: `eda3eef779edc8b0ab0ba9daeecef72a9fe255bef482c86685cb46249b243be07729f69f6fc0e7d972bb883269213dd8bb5fc5cea59ade7f09fa865ce3c29514`. CRC/inventário/blobs Git, reconstrução, Python/PowerShell, verificador independente e recusa de adulteração aprovados. Fonte do ensaio corrigido confere com o commit.

ZIP/hash e todos os dez arquivos da entrega anterior a5450643 rechecados por hash antes/depois e preservados; cada versão tem diretório próprio. Cópia adicional local do novo material conferida em MARCELL-INPI-BACKUP. Relatório no diretório de entrega: `FECHAMENTO-DA-VERSAO.md`. Sem alteração de código, publicação, protocolo, pagamentos, ativação ou histórico; este fechamento não encerra o aceite financeiro/ensaio físico nem constitui conformidade REP-P.


## Corte prospectivo e protocolo INPI — conferência 18:40 Bahia

Coordenação documental concluída: INPI protocolado para a7ab5156, processo 512026010318-5 e protocolo 870260115149, em 06/11/2026 18:19. Recibo oficial em C:/dev/MARCELL-INPI/06-protocolo-certificado/, SHA-256 5b8e2efff5f2d562ade49e2a5b3bc0f1e800807c2401d6c07df9b1734837a325; assinatura INPI integral/confiável/revogação validada. Protocolo não substitui certificado de concessão.

Novo candidato local e884fc89b2ece28c143b033547ed70a5fb2ebdcb em C:/dev/ponto-repp-prontidao-20261106, branch codex/repp-prontidao-20261106, sobre a7ab5156. Exige versaoRecorte=2 e liberarAPartirDe explícito com fuso antes da automação: impede recuperar batidas anteriores ao corte inclusive no próprio dia, não descarta fila por política inválida e mantém consulta ao acervo. Validação nesta conversa: 45 Python de assinatura/cofre/processador, sete de monitor e 22 integrados JS aprovados; lint/manual/tipos aprovados. Não somar esses totais como novos testes distintos às rodadas anteriores.

Consulta de prontidão em produção sem emissão/envio confirma worker conectado e integridade aprovada nos dois estabelecimentos; oito pendências fiscais permanecem. Backup/restauração consistente do cofre real ensaiado com zero recibos, quatro contatos e 68 tarefas; não comprova redundância externa ou ARP PostgreSQL. Windows sem sincronização confirmada; script elevado preparado, usuário informou que executaria, execução ainda não comprovada. Hygor confirmou responsabilidade técnica e legal e e-CPF A3; certificado válido localizado, nenhum atestado assinado.

Snapshots RH/Android: sem candidato novo compatível para o ciclo financeiro completo. Android confirma APK19 1.1.4(19) apontando à produção; não há build atual comprovado isolado. Modelo informado anteriormente SM-A057M/Android15 não substitui conferência da instalação nem ensaio físico. Nenhuma nova aprovação de custo solicitada. Preservados pacotes/SHAs INPI, módulos RH/Android e serviços permanentes; sem publicação, ativação ou histórico. D01, eventIds financeiros, multiobra/rateio, tardios e o ciclo cadastro→pagamento fictício→conciliação→custo continuam sem novo ensaio integral. Monitoramento permanece aberto, sem nova notificação repetitiva ao usuário.


## Relogio Windows — complemento 095a4a7e

Candidato local 095a4a7e446dec45489c428d7dd097d012810df5 sobre e884fc89, mesmo checkout de prontidao. Por solicitacao do usuario com dificuldade para executar, script Windows executado via confirmacao UAC; configuracao anterior/gatilhos exportados e guardados em diretorio privado. Corrigida parada de W32Time em workgroup segundo orientacao Microsoft. Servico automatico e ativo, NTP.br a.st1.ntp.br, indicador de salto 0, estrato 2. Tres amostras posteriores tiveram desvios -1,13/-2,14/-0,56 ms. Conferencia deste heartbeat confirma sincronizacao mantida, ultima sincronizacao 06/11/2026 19:35:58 Bahia. Sem reinicio ou falha de referencia ensaiados; correlacao API/PostgreSQL/coletor e evidencia global HLB permanecem pendentes. Nenhum envio/ativacao de comprovantes ou modificacao de batidas.

Snapshots RH/Android sem mudanca, cursores :26/:29. Sem novo candidato/ambiente isolado para executar o ciclo financeiro integral. Nenhuma repeticao de pedido de custo nem notificacao ao usuario sobre resultado ja informado.

## Snapshot de 09/11/2026 — consolidação de entregas já informadas

Snapshots compactos de RH e Android não trouxeram novo candidato financeiro: últimas mensagens permanecem as de 06/11. A reinicialização dos cursores para :1/notLoaded não é nova entrega nem falha de implementação. Novos cursores locais: RH 0ce33a4a-1554-4cbd-86a0-10cd2bacabcd:1; Android fe495a57-3f5f-4305-8e85-5cebf43c7dc9:1.

Correção de contexto do acompanhamento: APK21 1.1.5(21), pacote br.com.arcd.pontoobra.homologacao.repp20, foi instalado separadamente no Samsung S25 Ultra SM-S938B/Android 17. Motor facial preservado; cadastro/reconhecimento confirmados pelo usuário, fila offline, force-stop/reabertura e atualização 20→21 com cadastro/batida preservados; posterior sincronização com filas zero. Ensaio parcial, sem aprovação integral do checklist. SHA-256 APK21 a473ba8f5f3dc29cf2b10a3c89352d8b870bcace6979011102de0d5bc3c3d628. Commits do checkout coordenador C:/dev/ponto-apk20-isolado: 1ec08f02 e 04f279cba423898e62904a574cacb63f3c06dcee; snapshot Linux efetivamente compilado 419b6493ac966571e5a0c216731f2bea5e6b3f90. Relatório docs/APK20-ENSAIO-ISOLADO-20261106.md nesse checkout. Não confundir com APK19 apontando à produção.

Outra entrega já relatada ao usuário: 9353d057406ff35fee5e6efe91c0ed8e1edb5299, branch local codex/repp-prontidao-20261106, C:/dev/ponto-repp-prontidao-20261106. Acesso individual HTTP com SQLite/PDF de teste, 48 horas, isolamento, revogação/expiração e paginação; corrigidos identificador vazio no download e oito falhas de validação dos bytes AEJ. Validação: 182 JavaScript e 50 Python aprovados, cinco PG não executados nessa rodada; lint/manual/tipos aprovados. Relatório docs/PONTO-ACESSO-AFD-AEJ-VALIDACAO-20261106.md. Assinatura de fixture não prova emissão ICP-Brasil ou acesso instalado em produção; bloqueio AFD misto e pendências documentais mantidos. ZIPs/hashes INPI preservados.

Esses resultados não executam cadastro→pagamento fictício→conciliação→custo, não demonstram D01 e não autorizam tratar o ciclo financeiro completo como aprovado. Continua faltando candidato/ambiente integrado para esse ciclo. Automação atualizada apenas para retirar pendências já resolvidas de modelo/versão/ensaio parcial, preservando frequência, escopo e restrições. Sem novas mensagens de cobrança, publicação, pagamentos, envios ou custos. Nenhuma nova notificação ao usuário por resultados já informados.

## Snapshot de 09/11/2026 — complemento Android

A sessão Android relatou 43 verificações locais aprovadas (18 AFD/administrativos e 25 prontidão/acesso/AEJ), duas puladas, em checkouts distintos; esses totais não comprovam um candidato integrado nem devem ser somados como novos casos aos totais anteriores. RH sem nova entrega.

A matriz do S25 foi ampliada pelo responsável Android: reinício físico via ADB com modo avião em 09/11; operador informou 20 pendentes antes/depois, aviso de hora e fila de 21 após nova marcação. A leitura do banco relatada no chat encontrou 17 eventos no dia, 14 recebidos em lote na reconexão (NSRs 5–18) e NSRs 19–21 posteriores. Filas finais no aparelho em zero. A relação entre essas contagens ainda não está conciliada por eventId; isso NÃO comprova perda de batidas nem aprovação de um lote offline de 21. Preservado o status ensaio parcial. Evidência de referência: C:/dev/ponto-apk20-isolado/apps/ponto-obra/docs/device-matrix.md, em alteração sob responsabilidade Android.

Solicitada à sessão Android somente a identificação da evidência privada, SHA, pacote/build/ambiente, data/fuso, procedência da contagem 21 e mapa eventId/NSR já existente. Sem repetição de teste físico, uso de fictícios em produção, publicação, alteração de originais ou solicitação de custo. O usuário já recebeu a pendência no chat Android; não duplicar notificação. A discrepância não altera o resultado anterior do pequeno lote APK20→21, mas impede tratar o novo lote maior como comprovado. O ciclo financeiro/D01 permanece aberto.

Cursores atualizados: RH 7ded5741-0da1-42b1-bb46-d18906bef34e:1; Android 19820fbb-f843-404f-be0c-1e195b67134f:1.

## Snapshot de 09/11/2026 — resposta documental Android

A resposta de coordenação delimitou que 21 pendentes foi relato do usuário, não captura pré-reconexão exportada. A confirmação USB preservada é posterior: zero batidas e fotos pendentes. Consulta do banco local cruzou eventos e registros fiscais por empresa/event_id, conservando sequência, NSR e horários, mas não exportou os UUIDs individuais. Confirmou 4 registros anteriores de 06/11 (NSRs 1–4), 14 recebidos na reconexão de 09/11 às 16:39:31 Bahia (NSRs/sequências 5–18) e três marcações posteriores às 16:40:23/30/34 (NSRs/sequências 19–21). Total do dia: 17 eventos e NSRs distintos. A divergência permanece não conciliada, sem prova de perda de batidas e sem aprovação do lote de 21 offline.

Cópia privada da consulta: C:/Users/hygor/.codex/private-config/ponto-apk20/consulta-nsr-20261109.json. SHA-256 conferido nesta rodada: 6cf9b342387d83bf2311ff8ac38af6d040aed24af082a7f564a20a0c506c31a9. Pacote/build/ambiente confirmados pela sessão Android: homologacao.repp20, APK21 1.1.5(21), S25 SM-S938B/Android17, PGlite local via USB. Sem nova execução física, alteração de originais ou uso de produção. O relato já foi apresentado ao usuário no chat Android; sem notificação duplicada. Nenhuma nova entrega financeira/RH, D01 ou ciclo integral.

Cursores: RH 7ded5741-0da1-42b1-bb46-d18906bef34e:1; Android 19820fbb-f843-404f-be0c-1e195b67134f:3.

## Snapshot de 10/11/2026 — tratamento local de intervalo parcial

A sessão Android relatou novo tratamento RH de jornadas com duas batidas que cruzam apenas parte do almoço previsto. Intervalo efetivamente usufruído ou ausência de intervalo exigem decisão/justificativa, preservando entrada e saída originais com fonte O e inclusões do RH com fonte I. Exemplos relatados: 07h–12h30 com 12h05–12h20 = 5h15, sem intervalo = 5h30; 12h30–16h com 12h40–12h55 = 3h15, sem intervalo = 3h30. Foram relatados 236 testes aprovados e 16 pulados, sem publicação/custo. Não é resultado deste coordenador nem prova do ciclo financeiro.

Conferência local de C:/dev/ponto-repp-prontidao-20261106: HEAD permanece 9353d057406ff35fee5e6efe91c0ed8e1edb5299, com alterações não commitadas em RH, tratamento/validação AEJ e UI. Nenhum SHA novo consolidado foi entregue até este snapshot. Não stagear, restaurar, modificar ou testar como se fossem fontes congeladas de outra sessão.

Solicitado ao Android SHA local/base/escopo consolidado e identificação dos ensaios com persistência; solicitado ao RH commit compatível e ambiente local isolado para ocorrência→quinzena→aprovação→pagamento fictício→conciliação→custo e D01/eventIds/multiobra/tardios, ou bloqueio exato. Sem solicitação de publicação, custos ou repetição física. O novo resultado parcial já foi informado ao usuário no chat de origem; não duplicar notificação. Automação continua aguardando o conjunto reproduzível para o ensaio integral.

Cursores deste recebimento: RH 7ded5741-0da1-42b1-bb46-d18906bef34e:2; Android 19820fbb-f843-404f-be0c-1e195b67134f:5.

## Aceite parcial independente de 10/11/2026 — candidato 3e7adda

Entregue pela sessão Android e conferido no Git: 3e7adda818b1dd8ee4d0d1d2e5be48acdf8a1bd5, branch codex/aej-rh-candidato-20261110, pai 9353d057406ff35fee5e6efe91c0ed8e1edb5299. Commit contém os 13 arquivos declarados de tratamento RH/AEJ. O checkout original permanece sob responsabilidade do autor; suas mudanças locais não foram stageadas/restauradas por este coordenador.

Criado checkout destacado e limpo C:/dev/ponto-rh-aceite-candidato-20261110 exatamente no commit entregue, reutilizando dependências locais já disponíveis, sem instalação remota/publicação/custos. Reexecutadas quatro suítes: attendance-review-transaction.test.js, historico.pglite.test.js, tratamento-intervalo.test.js e tratamento-ausencias.test.js. Resultado conferido: 54 aprovados, zero falhas e zero pulados. Inclui persistência SQL via PGlite nas duas primeiras suítes e transformação/bytes de AEJ nas demais; não confundir todos os 54 com persistência ponta a ponta.

Relatório bruto privado: C:/Users/hygor/.codex/private-config/ponto-rh-aceite-20261110/candidato-3e7adda-focado.json. SHA-256 9f528f639313284dbebc404dd09f45ec9e5172b4b8336b1326353539248d18dd. Árvore do checkout de ensaio permaneceu limpa antes e depois.

RH respondeu que não há evidência de commit aprovado para o ciclo financeiro completo. O payroll-closing.spec.js intercepta API e usa memória, não demonstra a persistência de cadastro→ponto→folha→pagamento→conciliação→custo. Assim, a condição de ambiente/commit integrados ainda não foi entregue: D01 adiantamento fechado, eventIds financeiros, multiobra e tardios continuam sem o novo aceite completo. Não usar a entrega parcial como aprovação fiscal ou financeira.

Sem alteração de produção, pagamentos, batidas, APKs, pacotes INPI ou política de não enviar histórico. Sem nova solicitação de custo. Cursores: RH 7ded5741-0da1-42b1-bb46-d18906bef34e:5; Android 19820fbb-f843-404f-be0c-1e195b67134f:7. Acompanhamento continua aberto para o candidato/ambiente do ciclo restante.

## Aceite integrado local concluído — 10/11/2026, candidato 681a958

Este resultado supera a pendência de candidato/ambiente financeiro do snapshot anterior. Executado independentemente `node scripts/testar-rh-postgres-local.mjs`, saída 0, no checkout destacado C:/dev/ponto-rh-aceite-candidato-20261110, SHA 681a958c39c2c370277dda5b108400d855150efd. Ancestralidade conferida: 7d673d4394526b3fa2dbcfa5804814ddf33be747 → b2d0dd573490516ead459210c560e69d30728443 → 3e7adda818b1dd8ee4d0d1d2e5be48acdf8a1bd5 → 9353d057406ff35fee5e6efe91c0ed8e1edb5299. b2d0dd5 contém o ensaio persistente e correção D01; 7d673d4 consolida vínculo PDF/escopo AEJ; 681a958 acrescenta teste/documentação AFD misto, sem liberar o bloqueio interpretativo.

Ambiente exclusivo PostgreSQL 17 Alpine, imagem local reutilizada com --pull=never, portas apenas loopback, empresa/banco/credenciais sintéticos e bloqueio de HTTP externo. API real api/data.js, comandos de domínio, autorização por perfil/PIN, transações SQL, auditoria e função ponto_arp_registrar executados; adaptador local substitui o transporte Supabase/PostgREST por SQL contra esse banco. Não equivale a execução em Supabase hospedado ou sua RLS. Fontes versionadas não foram alteradas pelo coordenador; após o ensaio existe somente artifacts/rh-acceptance/ não rastreado nesse checkout.

Resultado: 11 casos distintos aprovados, zero falhas. Primeira fase: 10 aprovados e leitura pós-reinício adiada; segunda fase: um aprovado e os dez casos de escrita já executados não repetidos. A união dos nomes aprovados cobre os 11 casos, sem pendência de teste decorrente dessas seleções. PostgreSQL foi reiniciado e a leitura ocorreu em novo processo Node, sem reseed. Container marcell-rh-aceite-1794331622037-6d25f8 parado e preservado ao término; portas locais 32789/32790 antes/depois do reinício. Mensagens QA_FINANCEIRO_ROLLBACK_FORCADO e QA_ROLLBACK_FORCADO são injeções negativas esperadas, com recuperação validada.

Ciclo exercitado: cadastro persistente → 40 marcações iniciais → ocorrência/falta confirmada e revisão RH → quinzena 06–20/08/2026 → fechamento autorizado → pagamento e extrato fictícios → conciliação → custo/DRE. Fixture de diarista com dez dias trabalhados e uma ausência em onze datas úteis. Bruto R$ 1.200, adiantamento R$ 100, pagamento líquido conciliado R$ 1.100. Duas obras: custos R$ 720/R$ 480 e caixa R$ 660/R$ 440; dois snapshots DRE persistidos em financial_events.

| Requisito | Evidência e limite |
| --- | --- |
| D01 adiantamento fechado | Cancelamento de adiantamento já descontado e criação retroativa após fechamento retornam 409, sem mudar título/adiantamentos ou persistir alteração parcial. |
| Origem eventIds | Revisão diária confrontada com UUIDs reais do ARP; revisão obsoleta recusada e novo conjunto conferido. Não demonstra uma lista integral desses UUIDs em cada título financeiro. |
| Multiobra | Rateio bruto e líquido conferido nas duas obras; custo canônico sem duplicação em retentativa de conciliação. |
| Tardios | Chegada anterior ao fechamento invalida revisão antiga; chegada posterior ao pagamento exige novo tratamento RH e não reescreve folha, transações ou attendance. Total final 42 eventos, UUID/NSR/hash dos anteriores preservados e cadeia fiscal íntegra; tentativa de UPDATE rejeitada. |
| Aprovação e restrições | Perfil Engenharia bloqueado; fechamento por RH autorizado e conciliação por Financeiro; reabertura paga e mutações de competência fechada recusadas. Não foi criado fluxo adicional de aprovação em múltiplos níveis. |
| Atomicidade e persistência | Falhas forçadas revertem cadastro/pagamento/conciliação/auditoria, com retentativa segura; leitura por API após reinício em novo processo recupera estado existente sem semeadura. |

Evidências próprias em C:/dev/ponto-rh-aceite-candidato-20261110/artifacts/rh-acceptance/:

| Arquivo | SHA-256 |
| --- | --- |
| tests.json | f5bade968dcaccc891494f95ef484abaa6dc31cd767fe4f4780acf2268b274d6 |
| tests-readback.json | 5f68b8ef878fb0c310d8d5b84d7a11f44a277717274dcdd1e9b2dfe343a766d6 |
| evidence.json | 367ea7c8c2b1b1ccbfb838b02eb2c4e0ba37a112144bdff891b0c85314b7816b |
| evidence-readback.json | 875e484c8d310aae81fb88f8e38e1df8c34944bd4e3ddb07dd9792debe98d9b1 |

Complementos: run.log, readback.log, environment.json, restart.json e container.json. Flags registradas syntheticOnly=true e productionAccess=false. Sem publicação, pagamentos reais, custos operacionais novos, WhatsApp, assinatura oficial ou envio de histórico. Módulos dos responsáveis, produção, aplicativos e ZIPs/hashes INPI preservados.

### Limites e pendências de início

O aceite do ciclo backend está concluído no escopo demonstrado acima. Não é aceite integral CLT/CCT, benefícios/feriados/descontos sindicais, UI de fechamento mensal ou captura facial Android nesta execução. Marcações foram inseridas pela função ARP real com dispositivos sintéticos; aprovação não significa nova instância independente de autorização. Obrigações de folha/liquidações permanecem no estado auditado titulosFolha; não se afirma migração de todos os títulos para financial_titles/settlements. Fixture de competência fechada verifica os bloqueios com construtor real, sem testar todo o fluxo de encerramento mensal.

Para início operacional continuam separados: certificado de registro INPI (protocolo não é concessão); Atestado Técnico assinado com e-CPF e comprovação documental de identidades/cadastros; interpretação oficial do AFD misto (INTERPRETACAO_AFD_MISTO_PENDENTE); acesso instalado a comprovantes oficiais/48 horas; correlação de relógios API/banco/coletor e falha/recuperação; retenção/redundância independente do ARP; checklist físico integral e conciliação por eventId do relato de 21 pendentes de 09/11; futura publicação coordenada explicitamente autorizada com corte prospectivo persistente. Cadastro/reconhecimento e preservação de fila no pequeno ensaio APK20→21/S25 Ultra Android17 já foram demonstrados e não voltam a ser pendência.

Conforme instrução do acompanhamento, ensaio integrado e pendências de início registrados: encerra-se este monitoramento específico. Isso não libera REP-P, envio automático ou histórico e não encerra as pendências regulatórias/documentais acima.
