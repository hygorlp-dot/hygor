# Complemento local — correções do AEJ e validação administrativa do AFD

Esta rodada complementa a preparação `298e78b`, baseada no candidato Android 19. Não altera o dossiê oficial, serviços privados, APKs existentes ou produção. Não comprova conformidade integral.

## Correções implementadas

- O AEJ pode reaproveitar correções explícitas já conferidas pelo RH em jornadas inequívocas de duas batidas com intervalo pré-assinalado ou quatro batidas identificadas. Conserva a original como desconsiderada (D, fonte O) e acrescenta o horário tratado (fonte I), com motivo, responsável e data. Exige conferência atual, identificação das originais, horários ordenados e cálculo consistente. A justificativa deve ter de 5 a 150 caracteres. Não altera ARP, NSR, hash, pagamentos ou a conferência de origem.
- O validador AFD passou a rejeitar dados administrativos inválidos mesmo quando o CRC confere: identificação, operação de cadastro, datas, nome/local e códigos de eventos. Também rejeita cadeia mista sem validação demonstrada, em coerência com o bloqueio do gerador.
- Ajuda e manual atualizados. Não houve mudança de layout ou controles.

## Limites que permanecem

O armazenamento atual atribui NSR às batidas, mas não constitui histórico fiscal completo dos eventos administrativos. AFD misto exige desenho e validação de um registro transacional prospectivo, captura dos fatos administrativos reais e confirmação da regra de encadeamento entre tipos. Não se pode inventar histórico, renumerar batidas ou preencher uma configuração para suprir a ausência de evidência.

Ausências, batidas faltantes, duplicidades, jornadas ambíguas e demais exceções continuam bloqueadas quando não há tratamento fiscal específico demonstrado. Esta correção não declara o espelho ou todas as exceções concluídos.

Infraestrutura real de hora legal, retenção/restauração, acesso do trabalhador, assinaturas qualificadas e ensaio físico do coletor permanecem sujeitos às evidências próprias. O aceite financeiro não é requisito genérico de envio de comprovantes por WhatsApp.

## Documentação

A revisão documental permanece em `PONTO-INPI-REP-P-REVISAO-DOCUMENTAL-20261106.md`: pacote técnico e inventário precisam refletir a versão definitiva; DV oficial e assinaturas do atestado ainda precisam de conferência. Atualização posterior da coordenação em 06/11: comprovante da GRU apresentado e conferido, com compensação ainda pendente no portal; não pagar novamente. O usuário informou não conhecer cessão existente. A necessidade de cessão depende de examinar o vínculo e os documentos de titularidade, sem pressupor obrigatoriedade. A busca anterior sem localizar comprovante foi superada por essa nova evidência.

## Referências

- [Leiaute oficial AEJ](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-eletronico-de-jornada-aej.pdf): registros de marcação, fontes, desconsideração e motivo.
- [Leiaute oficial AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf): campos dos registros administrativos, CRC e SHA-256.

## Validação

Os testes de regressão foram executados antes das correções: seis casos positivos de ajuste AEJ e doze casos de validação AFD falharam. Depois das correções, os quatro arquivos focados passaram: 81 testes, incluindo 27 novos. A rodada ampliada concluiu com 759 testes aprovados e 5 ignorados (PostgreSQL real sem PONTO_PG_URL), em 75 arquivos aprovados e um ignorado. Inclui os oito ensaios integrados com worker Python real e certificado sintético. Evidência: output/ponto-fiscal/ensaio-20261106/vitest-integrado-complemento.json. Lint, design:check, manual:check, typecheck e git diff --check passaram; detector Impeccable sem ocorrências. Não houve novo ensaio visual da ajuda nesta rodada, nem ensaio físico ou assinatura oficial.
