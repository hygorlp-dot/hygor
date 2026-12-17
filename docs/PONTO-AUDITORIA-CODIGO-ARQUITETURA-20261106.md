# Auditoria local de código, arquitetura e prontidão de comprovantes

Data: 06/11/2026, America/Bahia. Solicitada pelo usuário antes de prosseguir com documentos/assinatura. Não é atestado técnico, certificação, parecer jurídico ou declaração de conformidade integral.

## Conclusão

**Não está pronto para declarar conformidade integral REP-P nem liberar a emissão/entrega oficial automática.** A base compila e passa nos testes discriminados abaixo; persistem lacunas arquiteturais, operacionais, cadastrais e formais. Aprovação de testes e registro INPI não substituem a demonstração de todos os requisitos do sistema em operação.

O protocolo de registro do programa no INPI e a liberação operacional do REP-P são etapas distintas. Não se deve afirmar que o INPI homologou o sistema de ponto nem presumir que o ensaio financeiro completo seja um requisito genérico de envio de comprovantes. O material do pedido precisa identificar a versão efetiva, autoria/titularidade e hash definitivo, com a DV oficial devidamente conferida.

## Versões e escopo

- Candidato no início da revisão: `02dae504f5a6c6b5fce0faf3404389add7585602`, checkout `C:/dev/inpi-repp-integrado-20261106`, árvore inicialmente limpa. Inclui o código `b1465a8eddfcabc0e35ee008cbd02eb1dd2bf957` e atualização documental.
- Candidato final com a correção de prontidão: `a770478c7389241a6ff1deac2323b61fcdf546b2`, mesmo checkout, HEAD e árvore limpa conferidos. Suíte fiscal e verificações específicas repetidas após a alteração, conforme adendo.
- Produção confirmada pela evidência de implantação existente: `63dc929eb29cc4c69eae43471ab2fb7f3f5bf311`. Os aperfeiçoamentos posteriores não foram publicados nesta revisão.
- Auditoria por leitura do código, testes reais locais, documentos oficiais, consulta autenticada de prontidão e conexão HTTPS somente leitura. Nenhuma batida, cadastro, cadeia fiscal ou pagamento real foi alterado.
- Os bancos de teste e certificados são sintéticos e isolados. Não houve pareamento do APK19 em produção nem uso de dados fictícios em conta real.

## Achados que impedem liberação

| Prioridade | Achado e efeito | Evidência e encaminhamento |
|---|---|---|
| Alta | ARP não contém o histórico administrativo fiscal completo | A migration 017 registra `ponto`/`acesso_terceiro`; NSR fiscal é atribuído às batidas. Não há cadeia transacional completa de cadastro do empregador/empregado, ajuste de relógio e eventos sensíveis. `registrosAfdDoSnapshot` extrai apenas tipo 7. Gerador/validador mantêm `CADEIA_AFD_MISTA_REQUER_VALIDACAO`. Exige implementação prospectiva e tratamento auditável do legado; não inventar eventos antigos, renumerar NSR ou alterar hashes. |
| Alta | Comprovante individual está acoplado ao fechamento/tratamento AEJ | `scripts/ponto-assinatura/processador.py:30` exige todos os requisitos, incluindo AEJ, e verifica todos os estabelecimentos antes da emissão. Uma entrada com jornada ainda aberta pode não possuir tratamento completo e ficar sem comprovante. Não basta retirar a condição: é necessário distinguir prontidão do REP/emissão individual e do PTRP/exportação AEJ, conservando autenticação, assinatura, integridade e demais barreiras. |
| Alta | Alta disponibilidade e restauração operacional não demonstradas | Assinador e cofre dependem deste computador, login Windows, WSL, internet e túnel. `worker.py:106` usa `HTTPServer` serial; o SQLite local não comprova redundância da infraestrutura. Startup, conexão e restauração de PGlite não demonstram failover/retentividade/disponibilidade reais. Não foi feito teste destrutivo ou queda dos serviços permanentes. |
| Alta | Evidências HLB/coletor/acesso individual de 48 h não concluídas em operação | Há lógica, NTP, fila offline e rota individual com token; os testes usam relógio/captura controlados e não são validação de aparelho físico, biometria ou acesso real contínuo às últimas 48 h. Configuração de NTP e marcador de evidência não substituem ensaio observado. |
| Alta | Dados e formalização ainda bloqueiam a produção | Prontidão real mantém INPI, ATESTADO, AFD, AEJ, ACESSO_TRABALHADOR, HLB, ARP e COLETOR pendentes nos dois estabelecimentos. O diagnóstico anterior de CPF/empregador/modo legado precisa de tratamento próprio com originais preservados; não foi recenseado de novo nesta rodada. Pagamento da GRU apresentado não é certificado INPI nem atestado. |
| Média, corrigida localmente | Prontidão AEJ divergente da exportação, com possibilidade de falso negativo e falso positivo | Reproduzido em fixture: conferência RH válida, AEJ estruturalmente válido, mas consulta informava pendente porque não utilizava a mesma validação; configuração de tratamento apenas presente também não demonstrava validade. O responsável reproduziu e corrigiu os dois casos em `a770478c`; coordenação retestou a suíte fiscal. Produção ainda não recebeu essa correção. O acoplamento do comprovante ao AEJ permanece achado separado. |
| Operacional | Telefone do ERP não equivale a destinatário confirmado | O serviço exige confirmação individual no cofre. A última leitura local encontrou quatro contatos confirmados e nenhum comprovante oficial/envio. Não assumir cobertura de toda a equipe, nem inferir telefone de CPF. |

## Resultado dos testes e verificações desta rodada

| Verificação | Resultado e alcance |
|---|---|
| JavaScript/REP-P ampliado | 759 aprovados, zero reprovados e cinco PostgreSQL ignorados na suíte ampla; inclui oito integrados com HTTP Python real e CA sintética. JSON: `C:/Users/hygor/.codex/private-config/ponto-k110-local/auditoria-20261106-vitest.json`. |
| PostgreSQL real, separado | Os mesmos cinco casos de concorrência foram executados e aprovados com a base candidata atual em contêiner dedicado, PostgreSQL 17 já disponível, loopback 15439 e armazenamento tmpfs. Nenhuma conexão de produção. Relatório `auditoria-20261106-postgres.json` no diretório privado anterior. Não contar os cinco ignorados como falha nem somar de novo casos já executados. |
| Python | 35 testes aprovados em venv separado, cobrindo assinador, cofre, destinatários, recorte temporal, revogação de acesso, prontidão e resultado incerto. Nenhum certificado oficial foi usado no ensaio. |
| Navegador | Seis testes locais desktop/celular aprovados: duas batidas e duplicidades. São cenários de UI controlados; não equivalem a APK físico ou persistência de todo ERP. |
| Arquitetura de imports | 871 arquivos e 2.840 arestas analisados, nenhum ciclo estático ou geral detectado por `audit-import-cycles.mjs`. Isso não elimina as lacunas funcionais/operacionais descritas. |
| Lint, design/manual e tipos | Aprovados; manual sincronizado com 116 guias/65 abas. |
| Build | Vite compilou 3.393 módulos com sucesso em saída local separada `output/auditoria-20261106/bundle`. Executado diretamente, sem prebuild de migrations remotas, preview ou deploy. Há avisos de chunks grandes e externalização de `fs` do ExcelJS; não foram apresentados como reprovação fiscal nem eliminados por configuração para ocultá-los. |
| Dependências Node de produção | `npm audit --omit=dev --json`: zero vulnerabilidades reportadas no momento. Não cobre dependências de desenvolvimento, Python, Android, todos os riscos de terceiros nem substitui auditoria de segurança. Nenhum upgrade automático foi feito. |
| Runtime permanente | Os seis arquivos Python instalados conferem por SHA-256 com os equivalentes auditados; venv operacional resolve `America/Bahia`, `tzdata=2026.6` e `pip check` sem dependências quebradas. Nenhum pacote do runtime foi alterado. |
| Produção/HTTPS | Consulta de 06/11 às 12:10 Bahia: worker acessível, integridade aprovada nos dois estabelecimentos, emissão não liberada; TLS válido, segredo incorreto HTTP 403 e correto HTTP 200. Cofre sem envios. Nenhum PDF foi emitido. |

Comandos principais reproduzíveis no checkout candidato:

```powershell
$env:PONTO_INTEGRACAO_PYTHON='C:/dev/inpi-repp-python-local/Scripts/python.exe'
node node_modules/vitest/vitest.mjs run apps/ponto-obra src/domains/ponto-eletronico server/ponto-eletronico server/attendance-biometric-sync.test.js server/attendance-review.test.js server/attendance-review-source.test.js server/attendance-review-transaction.test.js src/domains/ponto/timekeeping.test.js scripts/lib/material-inpi.test.js
C:/dev/inpi-repp-python-local/Scripts/python.exe -m unittest discover -s scripts/ponto-assinatura -p 'test_*.py'
node node_modules/@playwright/test/cli.js test --config playwright.duas-batidas.config.mjs --reporter=line
node scripts/audit-import-cycles.mjs
npm run lint
npm run typecheck
```

O PostgreSQL é disparado pelo runner privado `auditar-postgres-20261106.py`; suas credenciais são efêmeras e não constam no relatório. O runner usa somente contêiner dedicado com label de teste e o remove ao terminar.

## Proteções verificadas no código

- Separação entre captura, persistência ARP, auditoria/exportação, assinatura privada, cofre e consumidor WhatsApp.
- Chaves/certificado fora do navegador/repositório; comunicação privada com bearer próprio; testes recusam credenciais e empresas indevidas.
- Assinador distingue CA sintética de ICP-Brasil e exige cadeia, titularidade, integridade, cobertura e revogação; o ensaio sintético é recusado como documento oficial.
- NSR e hash com travas transacionais e retentativas idempotentes; alterações/destruição comuns das tabelas protegidas são barradas pelos mecanismos ensaiados. Isso não comprova resistência a administrador privilegiado nem política real de retenção/backup.
- Correção explícita do RH preserva a original; documentação de teste não autoriza reescrever histórico.
- Entrega exige PDF validado, correspondência com origem, confirmação do destinatário e remetente, reserva antes do POST e retenção de resultado incerto. Recorte por dia de Bahia preservado; a liberação futura não recupera dias anteriores.

## Matriz de requisitos

| Área | Situação |
|---|---|
| Identificação do empregador/trabalhador | Implementação existente; cadastros reais pendentes de conferência RH. |
| Relógio com segundos e limite HLB | Lógica e testes existentes; evidência operacional pendente. |
| Offline e sincronização ao reconectar | Testes lógicos aprovados; aparelho físico/ambiente isolado pendentes. |
| ARP, NSR e imutabilidade | Proteções de batidas testadas; eventos administrativos, redundância e restauração operacional incompletos. |
| AFD | Tipo 7 e validações ensaiados; extração administrativa/mista e histórico completo pendentes. |
| AEJ | Jornadas inequívocas e correções explícitas ensaiadas; demais exceções e espelho completo não demonstrados. |
| PDF PAdES / CAdES dos arquivos | Implementação e certificado sintético testados; ensaio de emissão oficial real ainda não efetuado. |
| Acesso após cada marcação / últimas 48 h | Rota individual e controles presentes; disponibilidade real e acoplamento AEJ a resolver. |
| INPI / DV / atestado | Comprovante da GRU apresentado, baixa do INPI não confirmada; DV/hash final/certificado e atestado ainda não concluídos. |
| WhatsApp sem histórico | Política testada e mantida; envio oficial continua desabilitado pela prontidão. |

## Ordem técnica para prosseguir

1. Encerrar correção local da prontidão AEJ e retestar os casos positivos e negativos, sem habilitar produção.
2. Especificar e implementar separação entre emissão individual e tratamento da jornada, com testes de entrada ainda aberta, atraso, multiobra e falha em outro estabelecimento; conservar as barreiras aplicáveis à emissão.
3. Completar registro administrativo prospectivo/AFD misto e decidir tratamento auditável do legado com responsáveis. Nenhum documento ou flag pode fabricar fatos antigos.
4. Validar disponibilidade/backup/restauração, HLB, acesso independente e coletor no ambiente realmente escolhido para operar; comparar a versão testada com a que será publicada.
5. Conciliar cadastros/destinatários, fechar a versão/material do registro e concluir documentos/assinaturas. A versão do material não pode ser trocada depois da assinatura sem nova conferência.
6. Somente após evidências válidas e publicação autorizada consolidada, reavaliar prontidão e validar a primeira entrega elegível, sem histórico nem pagamento real de teste.

## Fontes oficiais consultadas em 06/11/2026

- [Página REP do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/rep): disponibiliza os leiautes e orientações de atestado.
- [Portaria 671 compilada, Anexo IX e arts. 79–91](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/legislacao/portarias-1/portarias-vigentes-3/PDFPortarian671de8denovembrode2021compilada13.05.2025.pdf): requisitos de identificação, hora, coleta, ARP, disponibilidade e certificado do programa.
- [Leiaute oficial AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf) e [leiaute oficial AEJ](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-eletronico-de-jornada-aej.pdf), links publicados pelo MTE com referência de 31/07/2026: estruturas, codificação, tipos e tratamento.
- [FAQ REP do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP), item 40: acesso após cada marcação e extração das últimas 48 h.
- [Guia INPI](https://www.gov.br/inpi/pt-br/servicos/programas-de-computador/guia-basico): material/hash, DV, pagamento e protocolo são etapas próprias do registro.

## Adendo da correção de prontidão

Correção concluída pelo responsável Android em `a770478c7389241a6ff1deac2323b61fcdf546b2`. `gerarAejDoSnapshot`, em `server/ponto-eletronico/fiscal/aej-snapshot.js`, é compartilhado pela auditoria e pela exportação; efetua geração e validação estrutural reais, aproveitando conferência RH quando não há tratamento configurado e rejeitando configuração inválida. Relatório do autor: `docs/PONTO-INPI-REP-P-PRONTIDAO-AEJ-20261106.md`.

Reexecução independente no commit final: **125 testes fiscais aprovados, zero falhas e zero ignorados**, incluindo os oito integrados HTTP/Python; JSON privado `auditoria-20261106-pos-correcao-aej.json`. Ciclos reavaliados: 872 arquivos, 2.845 arestas, zero ciclos; lint/design/manual/typecheck aprovados. Os 759 amplos, cinco PG reais, 35 Python, seis navegador e build anteriores continuam identificados com a base inicial; não foram alegados como executados novamente no commit final. A mudança não altera a migration ARP nem o runtime Python. Não somar os 125 ao total amplo como se fossem casos distintos.

A reprodução inicial permanece preservada em `C:/Users/hygor/.codex/private-config/ponto-k110-local/auditoria-20261106-prontidao-aej.json`. A correção não resolve o acoplamento comprovante/AEJ: `handler.js:244` consulta dados do painel apenas em `emitir` e repassa somente empregados à automação; a prontidão automática não recebe a grade RH. Portanto, nem o novo adaptador de conferência deve ser presumido como fonte suficiente para liberar a automação. Trazer a grade inteira ou eliminar a condição sem separar as responsabilidades e testar os controles não foi adotado como correção improvisada.

O diagnóstico sem período considera as datas de eventos e lançamentos recebidos. A atribuição histórica de lançamentos entre estabelecimentos não foi redesenhada; é um limite adicional em cenários multiestabelecimento, distinto do multiobra já ensaiado. Nenhuma flag privada, bloqueio oficial ou serviço permanente foi alterado.

Ajuda/manual: revisados no candidato pelo responsável pelas correções. Este relatório não adiciona tela ou altera o fluxo de produção. Nenhum push, PR, build remoto ou deploy foi solicitado/executado nesta auditoria.
