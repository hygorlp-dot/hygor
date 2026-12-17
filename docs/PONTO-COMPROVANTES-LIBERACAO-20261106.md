# Comprovantes automáticos — lista de liberação

Conferência de 06/11/2026, America/Bahia. Nenhuma emissão, envio, pagamento ou nova publicação foi executado nesta conferência.

## Estado comprovado

- Produção → HTTPS → assinador acessível nos dois estabelecimentos. TLS conferido; credencial incorreta recusada com HTTP 403 e correta aceita com HTTP 200.
- Correção de integridade já publicada em `63dc929eb29cc4c69eae43471ab2fb7f3f5bf311`; integridade aprovada nos dois estabelecimentos na nova consulta.
- WhatsApp pareado: sessão `marcell-test`, estado `WORKING`. Quatro inicializadores locais presentes (WhatsApp, assinatura, HTTPS e comprovantes). Inicialização ocorre no login Windows; disponibilidade depende do computador ligado, sessão iniciada e internet.
- Cofre consultado em modo somente leitura: quatro contatos confirmados, zero comprovantes oficiais e zero envios. Telefone no cadastro ERP e contato confirmado no cofre de entrega são estados distintos; a cobertura dos demais trabalhadores precisa ser conciliada antes da liberação individual.
- Política vigente: prontidão fiscal obrigatória; habilitação apenas por rodada elegível; desde 06/11, batidas do próprio dia. Histórico de dias anteriores não será recuperado após a liberação.
- Oito bloqueios ainda apontados pela produção: INPI, ATESTADO, AFD, AEJ, ACESSO_TRABALHADOR, HLB, ARP e COLETOR. Não foram preenchidas evidências artificiais para removê-los.
- Ensaio local REP-P `298e78bae69b774b7ff664de1f4c0c9eed3aace5`: oito integrados reexecutados e aprovados. Cinco testes PostgreSQL reais aprovados em rodada separada. São testes locais com dados sintéticos, sem declaração de conformidade operacional.
- Reexecução de 06/11: 35 testes Python do assinador/cofre/entrega aprovados em venv de teste separado, incluindo filtro temporal, bloqueio de histórico, destinatário e resultado incerto. Sem usar certificado real ou enviar mensagens.

## O que fornecer agora

Atualização de pagamento em 06/11: usuário apresentou comprovante Mercado Pago de R$ 210,00 ao INPI, datado de 06/11/2026 às 12:03. Beneficiário, CNPJ, valor e linha digitável conferem com a GRU oficial `29409192367341018`, recuperada na sessão autenticada `marcelleng`. Imagem preservada somente no diretório privado, SHA-256 `a96740ea833282eeb83e79c8fa935708ce71da13299daf6eeba70699a19dd0cc`. O item de fornecer comprovante foi atendido; **compensação/baixa pelo INPI ainda não confirmada**: a tela consultada continua em “Aguardando pagamento”. Não pagar novamente nem confundir o recibo bancário com protocolo/certificado.

Esclarecimento posterior do usuário em 06/11: deseja titularidade no CNPJ da MARCELL e informa que desenvolve sozinho com ferramentas de IA, sem outros programadores, sócios ou empresas participando da criação do código. Assim, a referência anterior a uma cessão já assinada não deve ser tratada como fato confirmado nem como arquivo obrigatoriamente existente. A necessidade de instrumento de titularidade pessoa física → empresa ainda deve ser apurada conforme o vínculo e as circunstâncias da criação. Não há cessão a solicitar da ferramenta de IA. A declaração do usuário não é, por si só, análise definitiva de autoria ou titularidade de todo o código, inclusive dependências de terceiros.

Complemento informado diretamente pelo usuário: o programa foi criado desde o início para uso nas atividades da MARCELL ENGENHARIA LTDA; o usuário é sócio-administrador e declara poder assinar pela empresa. São informações declaradas para preparar o pedido, não validação do contrato social, da representação ou conclusão jurídica automática sobre cessão. Próxima etapa documental: recuperar a GRU já emitida e a DV oficial, conferir titular e situação de pagamento, sem nova guia, pagamento automático ou assinatura antes da conferência final do material.

Busca solicitada pelo usuário em `C:/dev`: enumerados 452 documentos PDF/Word/assinaturas, 317 conteúdos únicos. Pesquisa por nomes e conteúdo localizou apenas o dossiê preparatório de três páginas, que foi conferido visualmente e identifica-se como documento de trabalho, não como DV, cessão assinada, atestado ou protocolo. **Não foram localizados os três arquivos oficiais pedidos (cessão assinada, DV oficial e comprovante da GRU).** Isso não comprova inexistência fora da busca. O andamento registra GRU emitida e DV obtida, mas não confirma pagamento/assinatura nem fornece o arquivo.

Limites: excluídos diretórios de dependências/build, não foram abertos ZIPs de backup nem pesquisado fora de `C:/dev`; 21 documentos sem texto extraível (normas/fixtures) não receberam OCR e 57 PDFs com mais de 20 páginas tiveram primeiras cinco e última examinadas. Não houve erro de abertura dos demais. Inventários completos e limites em `C:/Users/hygor/.codex/private-config/ponto-k110-local/busca-documentos-dev-20261106.json` e `busca-conteudo-documentos-dev-20261106.json`. Não se deve emitir outra GRU ou reconstruir uma DV a partir deste resultado.

| Entrega | Conteúdo necessário | Observação |
|---|---|---|
| Cessão de direitos já assinada | Caminho do arquivo, com autores, titular e escopo para conferência | Não precisa produzir outra cessão antes de verificarmos a existente. |
| GRU já emitida | Arquivo da guia e comprovante de pagamento, se pago | Se não pagou, informar. Nenhum pagamento ou segunda guia está autorizado por esta tarefa. |
| DV oficial INPI | Caminho do PDF oficial obtido no sistema, indicando se já foi assinado | Conferir dados e assinatura qualificada; não enviar senha/certificado pelo chat. Documento de preparação não substitui a DV. |
| Pedido/registro, caso já concluído | Protocolo e certificado INPI, número e identificação do programa | Se ainda não existe, informar a etapa atual. A configuração de liberação exige certificado; guia/protocolo não o substituem. |
| Identificação do programa | Autor(es), titular, data real de criação e data de primeira publicação, ou confirmação de que não houve publicação | Não inferir essas datas de commits, CNPJ ou deploy. São dados para concluir o material definitivo. |
| Responsáveis pelo atestado | Nome do responsável técnico e do representante legal; confirmar disponibilidade de assinatura ICP-Brasil pessoal | O documento final só será levado à assinatura depois da validação técnica. Não é preciso enviar chave ou senha; o certificado da empresa não substitui automaticamente as assinaturas pessoais. |
| Aparelho de campo | Marca/modelo, versão do Android, versão do app instalada e disponibilidade do aparelho para ensaio acompanhado | Não usar o APK19 que aponta para produção com dados fictícios. Preparar endpoint isolado antes do ensaio. |
| Cadastro real | Identificação fiscal correta do empregador/estabelecimento; conferência dos CPFs apontados pelo RH e telefones WhatsApp dos trabalhadores com DDD, vínculo correto e responsável/data da conferência | Usar arquivo restrito ou tela de cadastro; não publicar documentos pessoais no relatório técnico. |

Os números antigos (28 registros com CPF inválido em três funcionários, um estabelecimento com inscrição inválida e 58 eventos sem modo de captura) vêm do diagnóstico de 05/11. Não foram apresentados como contagem atualizada de toda a base; cabe ao RH conciliar a situação atual. Conferir cadastro atual não autoriza reescrever os originais protegidos.

## Trabalho técnico que não é documento a pedir ao usuário

Auditoria posterior solicitada antes de prosseguir com o INPI: ver `docs/PONTO-AUDITORIA-CODIGO-ARQUITETURA-20261106.md`. Confirmou lacunas estruturais de histórico administrativo, acoplamento do comprovante ao AEJ e disponibilidade operacional. A falsa prontidão AEJ foi corrigida localmente em `a770478c7389241a6ff1deac2323b61fcdf546b2`, com 125 testes fiscais reexecutados pela coordenação e aprovados; isso não resolve os demais bloqueios nem constitui publicação.

Avanço local concluído no checkout Android `C:/dev/inpi-repp-integrado-20261106`, commit `b1465a8eddfcabc0e35ee008cbd02eb1dd2bf957` sobre `298e78bae69b774b7ff664de1f4c0c9eed3aace5`, HEAD e árvore limpa conferidos. AEJ conserva a marcação original como desconsiderada e insere a tratada somente quando há correção explícita do RH, motivo/responsável/data, vínculos de eventos e cálculo consistentes. O validador AFD confere campos administrativos e mantém a recusa da cadeia mista sem validação. Reexecução independente: **42 testes passaram** nos arquivos `tratamento-ajuste.test.js`, `tratamento-intervalo.test.js` e `afd-administrativo.test.js`; **oito integrados passaram novamente**. Os hashes dos dois arquivos de implementação do commit final conferem com os reexecutados. Não se trata de recuperação do histórico administrativo ausente; produção continua na versão publicada e com bloqueios. Relatório: `docs/PONTO-INPI-REP-P-COMPLEMENTO-20261106.md` no checkout Android; rodada ampliada do autor: 759 aprovados e cinco PG ignorados, lint/manual/typecheck aprovados. Os totais ampliados não foram reexecutados pela coordenação nem somados aos demais.

1. Encerrar validação de histórico administrativo/AFD misto e tratamentos AEJ, conservando NSR, hashes e eventos antigos. Os oito integrados não comprovam todos os cenários fiscais.
2. Definir tratamento auditável dos eventos legados sem modo de captura, sem inventar online/offline retroativamente, ocultar dados ou reiniciar a cadeia do mesmo estabelecimento.
3. Fechar material e dossiê da versão efetiva (escopo, inventário, dependências, hash e referências). O dossiê preparatório antigo não é documento definitivo do candidato 19.
4. Validar em infraestrutura de operação a Hora Legal Brasileira, falha/desvio, armazenamento/redundância/restauração e acesso individual aos comprovantes após cada marcação e às últimas 48 horas. Fixtures e restauração de PGlite não comprovam esses requisitos reais.
5. Preparar e executar ensaio físico Android isolado e conferir sincronização, offline/reinício, relógio e captura.
6. Conciliar telefones ERP com contatos confirmados no serviço de entrega, sem adivinhar números ou destinatários; conferir um número por funcionário antes de permitir seu envio.
7. Após os documentos e ensaios válidos, registrar evidências verdadeiras na configuração, validar assinatura real, reconsultar prontidão e conferir o primeiro comprovante elegível antes de confirmar a operação normal. Novas mudanças de código/configuração de produção exigem o fluxo de publicação autorizado, sem builds intermediários.

O aceite RH → pagamento/conciliação/custo é trabalho separado. Não é um documento a fornecer para o comprovante nem deve ser apresentado como dependência do envio sem vínculo técnico demonstrado.

## O que não precisa fornecer novamente

Nova instalação WhatsApp, novo número remetente, novo token ngrok ou senha do certificado: a infraestrutura já está conectada. Eventuais assinaturas pessoais do atestado são outra finalidade, realizada por seus responsáveis. Não enviar segredos pelo chat.

## Evidências e referências

Provas operacionais privadas: `C:/Users/hygor/.codex/private-config/ponto-whatsapp/producao-validacao.json` (13:50:07 UTC) e `https-validacao.json` (13:51:12 UTC). Não contêm autorização para emissão nem substituem documentos.

Requisitos documentais conferidos no [guia oficial INPI](https://www.gov.br/inpi/pt-br/servicos/programas-de-computador/guia-basico) e na [FAQ oficial REP do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP), especialmente itens 40 e 45. Esta lista distingue requisitos da configuração atual, trabalhos técnicos e documentos externos; não é certificado ou atestado de conformidade.

Ajuda/manual: revisão documental e verificações de leitura, sem mudança de comportamento ou controles do aplicativo nesta etapa.
