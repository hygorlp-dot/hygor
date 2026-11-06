# Revisão documental — 06/11/2026

**Conclusão: a documentação ainda não está completa nem liberada para declarar conformidade integral INPI/REP-P.** Existem documentos de preparação e evidências locais úteis, mas faltam conferências, documentos formais e provas operacionais. Esta revisão não é atestado técnico, perícia de autoria, protocolo ou certificado.

## O que foi conferido

Leitura dos arquivos `ANDAMENTO.json`, `ATUALIZACAO-REGULARIZACAO-20261105.json`, `FICHA-PARA-PREENCHIMENTO.json` e `VERIFICACAO-PREPARACAO.json` do dossiê `C:/dev/MARCELL-INPI/MARCELL-PONTO-pedido-20261105`. O PDF `02-documentacao-tecnica/DOSSIE-PREPARACAO-MARCELL-PONTO.pdf` foi aberto com Poppler, renderizado e revisado nas três páginas. O original e os arquivos de acompanhamento não foram alterados.

Também foram conferidos o relatório do candidato Android 19 (`04bcd0180414eb47e9be626076775b8efe838d49`) e a preparação local anterior (`63dc929` mais alterações registradas). Nenhuma conta governamental foi acessada nesta revisão. “Não confirmado” significa falta de evidência no conjunto examinado, não prova de que o documento inexiste em outro lugar.

## Estado dos documentos

| Documento/evidência | Situação encontrada | O que impede o aceite final |
|---|---|---|
| Dossiê PDF de preparação | Existe e está legível; identifica-se como documento de trabalho | Referencia web `e9b1fbc5` e coletor `ab25bbe7`, anteriores ao candidato 19. Na página 3 constam reprovações antigas de testes/Expo Doctor, que não descrevem os resultados atuais. Deve ser atualizado quando o objeto definitivo for fechado. |
| Ficha do pedido | Preparada para conferência | Datas de criação e publicação em aberto; material identificado antigo; sem hash final. Há campos locais vazios de GRU/DV apesar de o andamento relatar emissão/obtenção. Conciliar com os arquivos oficiais, sem presumir quitação ou assinatura. |
| Inventário de código/dependências | Seleção anterior preservada | Não corresponde integralmente ao candidato atual. Escopo do dossiê é REP-P/PTRP; o congelamento amplo do checkout inclui outros módulos do ERP e não deve substituí-lo automaticamente. |
| Material técnico/hash definitivo | Pacotes preparatórios verificáveis existem | Falta fechar seleção, versão, autoria/terceiros e material definitivo do pedido. Hash correto de um pacote preparatório não o torna automaticamente o objeto adequado do registro. |
| Titularidade / eventual cessão | Esclarecimento posterior: sem cessão conhecida | Segundo atualização da coordenação em 06/11, o usuário desenvolve sozinho com IA desde o início para a MARCELL, é sócio-administrador autorizado e deseja o registro no CNPJ. Analisar o vínculo e a documentação de titularidade antes de concluir se uma cessão é necessária. Não presumir documento existente nem obrigação já estabelecida. |
| Declaração de Veracidade — DV | Andamento informa obtenção, mas não localização no disco | Conferir o arquivo oficial e dados; assinatura qualificada ainda não comprovada. Não substituir a DV por PDF criado por esta sessão. |
| GRU | Comprovante apresentado e conferido pela coordenação | Em 06/11/2026 às 12:03 (Bahia), comprovante Mercado Pago de R$ 210 ao INPI; a coordenação informa correspondência do beneficiário, CNPJ e linha digitável com a guia oficial. Portal ainda indica aguardando pagamento: compensação não confirmada. Não pagar novamente. |
| Procuração | Aplicabilidade não demonstrada | Conferir se haverá representante e, se aplicável, instrumento e assinatura. Não tratar como obrigatória em qualquer modalidade de pedido. |
| Protocolo/certificado INPI | Não confirmados; andamento marca pedido não protocolado e registro não concedido | Dependem de finalizar o pedido e do processamento do INPI. Guia ou protocolo não substituem certificado. |
| Atestado Técnico e Termo de Responsabilidade | Modelo/requisitos referenciados | Documento da versão efetiva ainda sem conferência e assinaturas comprovadas dos responsáveis técnico e legal. Requisitos técnicos pendentes não podem ser declarados atendidos. |
| Relatórios de teste | Preparação anterior e rodada integrada atual documentadas | São evidência local, com limites explícitos; não substituem assinatura ICP-Brasil real ou ensaio físico/infraestrutura de operação. |
| Hora, armazenamento e acesso do trabalhador | Testes de lógica, restauração local e acesso HTTP de teste | Falta evidência no ambiente real: HLB, redundância/retentividade/restauração, disponibilidade de comprovantes após cada marcação e últimas 48 horas. |

## O que depende do usuário

1. **Identificação/autoria:** confirmar as datas de criação e primeira publicação e conferir autor(es), titular e fundamento da titularidade da MARCELL, sem presumir cessão existente ou necessária. A data de um commit, do CNPJ ou do deploy não prova essas datas.
2. **Arquivos existentes:** localizar a DV oficial e os documentos que sustentem a titularidade. O comprovante da GRU já foi apresentado à coordenação; não é necessário solicitá-lo novamente. A compensação no INPI permanece pendente. Não enviar senhas ou chaves pelo chat. Esta revisão não pediu novo pagamento.
3. **Assinaturas:** identificar quem assume as responsabilidades técnica e legal e disponibilizar o procedimento de assinatura qualificada apropriado quando o documento estiver pronto. O e-CNPJ do assinador de comprovantes não substitui automaticamente as assinaturas pessoais do atestado.
4. **Dados reais do empregador/trabalhadores:** o RH deve conferir as identificações apontadas no diagnóstico histórico. Esta sessão não acessou produção para atualizar contagens nem alterou CPF/CNPJ de batidas originais.
5. **Ensaio físico:** disponibilizar o aparelho e a participação no ensaio de câmera, identificação, relógio, offline/reinício e atualização. O APK19 existente aponta para produção; não pode receber dados fictícios de homologação nesse endpoint.
6. **Etapa externa posterior:** após revisão final e autorização compatível, concluir o pedido/assinaturas e acompanhar o certificado. Não há nova autorização de custo ou publicação nesta tarefa.

## O que continua sendo trabalho técnico, não uma pendência sua

- Atualizar a seleção de fontes e o dossiê à versão escolhida, conciliar ficha/inventário e produzir o material definitivo depois da conferência do objeto e autoria. A correção local de seleção nesta rodada inclui configurações/plugins do Android antes omitidos.
- Completar e validar histórico administrativo/AFD misto; o bloqueio `CADEIA_AFD_MISTA_REQUER_VALIDACAO` permanece. Não inventar eventos históricos ou reiniciar NSR.
- Validar tratamento fiscal de exceções, ajustes, ausências e desconsiderações, além do cenário O/P/P/O já ensaiado, e o espelho completo.
- Preparar ensaio Android com endpoint realmente isolado e validar a infraestrutura operacional, restauração e acesso aos comprovantes. A autorização local não permite mudar silenciosamente o destino de um APK já produzido ou pareá-lo em produção.
- Concluir, em escopo próprio, o fluxo RH → pagamento/conciliação/custo. Os testes REP-P não constituem aceite financeiro.

## Requisitos oficiais usados na revisão

O [guia do INPI](https://www.gov.br/inpi/pt-br/servicos/programas-de-computador/guia-basico) orienta a preparação do hash do material, DV assinada e procuração quando aplicável, com assinatura digital qualificada. Esta sessão não autenticou assinaturas reais nem formalizou o pedido.

A [FAQ oficial do MTE, itens 40, 44 e 45](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP) distingue acesso aos comprovantes, certificado da desenvolvedora e assinaturas pessoais dos responsáveis no atestado. A avaliação depende também dos requisitos técnicos e leiautes oficiais publicados na [página REP](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/rep).

Os arquivos examinados estão corretamente identificados como preparação. O problema é sua incompletude e divergência de versão; não seria correto apresentá-los como documentação final conforme.

## Atualização recebida da coordenação — 06/11/2026

As alterações sobre GRU e titularidade acima decorrem do relato da conversa de coordenação `01a17445-d58d-7451-b675-2f55ffceeb50`, posterior à revisão inicial. Esta sessão não reabriu o portal nem autenticou independentemente o comprovante. Evidência de pagamento mantida no armazenamento privado da coordenação, sem copiar dados bancários para o repositório. A atualização não altera o dossiê oficial, não comprova compensação, não formaliza titularidade e não libera requisitos fiscais.
