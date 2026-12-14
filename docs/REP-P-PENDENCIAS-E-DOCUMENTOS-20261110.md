# REP-P/PTRP — correções locais e documentos faltantes

Revisão de 10/11/2026. Candidato exclusivamente local, baseado em `b2d0dd573490516ead459210c560e69d30728443`.

Este documento registra a rodada do checkpoint `7d673d43`. A continuação posterior, com consulta efetivamente enviada ao MTE, ensaio de assinatura real e conferência adicional da empregadora, está em [consulta enviada e fechamento local](REP-P-ENVIOS-E-FECHAMENTO-20261110.md). As afirmações abaixo sobre ausência de envio/assinatura referem-se àquela rodada anterior.

**Não constitui atestado de conformidade ou liberação de emissão oficial.** Nenhum push, deploy, instalação de serviço, alteração de APK, assinatura com certificado real, envio de mensagem ou edição de batida/pagamento real foi executado.

## Correções concluídas nesta rodada

### AEJ separado por estabelecimento

Reproduzido bloqueio indevido: a grade global do RH contém presenças, meios dias e afastamentos de outras obras. A exportação do estabelecimento escolhido tentava exigir originais dessas linhas estrangeiras e falhava.

O tratamento agora deixa fora do AEJ uma linha com obra explicitamente externa ao estabelecimento, desde que não haja originais do trabalhador/dia naquele snapshot. Origem não identificada continua pendente; a lotação atual não é usada para inventar o estabelecimento histórico. Registros, pagamentos e decisões do RH não são modificados. Cinco testes novos verificam inclusão/exclusão, preservação e recusa de origem ambígua. Três cenários falhavam antes da correção.

### Identidade do PDF protegida pela assinatura

Reproduzida uma falha na fronteira do cofre: após a validação criptográfica, os identificadores do manifesto externo não eram confrontados com identificadores protegidos dentro do PDF. Um arquivo considerado válido podia ser atribuído a outro funcionário ou evento por metadados externos inconsistentes.

Agora a emissão insere, antes de assinar, um vínculo versionado no PDF: empresa, funcionário, evento, estabelecimento, NSR, instante e fuso. O cofre exige igualdade desse conteúdo com o manifesto, além da verificação PAdES/ICP-Brasil e cobertura integral já exigidas. Divergência ou vínculo ausente recusa nova gravação. Não há inclusão de senha, chave privada ou dado biométrico.

Cinco testes novos cobrem HTTP/SQLite real, alterações dos campos, formato e assinatura sintética real com pyHanko. O ensaio criptográfico declara `icpBrasil=false`; o dublê de validação nos testes HTTP serve somente para isolar a verificação do vínculo e não é aceito como prova de certificado oficial.

Consulta de recibos antigos permanece disponível: não foram alterados PDFs ou manifestos existentes. A regra nova vale para novas entradas pela rota de armazenamento. API e worker precisam ser publicados conjuntamente em uma etapa futura autorizada; não instalar apenas metade da alteração. A API exige confirmação do vínculo na renderização e da versão na gravação; worker antigo ou resposta com identidade divergente é recusado. Certificado válido continua obrigatório, e os demais bloqueios fiscais permanecem.

## Documentos já disponíveis — não solicitar novamente

| Item | Evidência encontrada |
|---|---|
| Cartão CNPJ da MARCELL | `C:/Users/hygor/OneDrive/MRC/CNPJ.pdf`, uma página; razão social e CNPJ da desenvolvedora conferidos. |
| Alteração contratual | `C:/Users/hygor/OneDrive/Desktop/ALTERAÇÃO CONTRATUAL Nº 01.pdf`, dez páginas; referência à MARCELL e ao mesmo CNPJ. A conferência nesta rodada não é autenticação do registro societário. |
| Empregadora dos dois estabelecimentos | Usuário confirmou em 10/11/2026: MARCELL ENGENHARIA LTDA, CNPJ 69.946.654/0001-09. Proposta de configuração e hash do cartão guardados em arquivo privado, sem aplicação e sem retroagir cadastro. |
| Protocolo INPI | Processo `512026010318-5`, protocolo `870260115149`; recibo existente em `C:/dev/MARCELL-INPI/06-protocolo-certificado/`. Não substitui o certificado de registro. |
| Certificados digitais | e-CNPJ A1 já disponibilizado e e-CPF A3 já informado/localizado em etapa anterior. Não é necessário enviar novamente PFX, senha ou PIN pelo chat. Não foram abertos ou usados para assinatura nesta rodada. |

## Exatamente o que ainda fornecer ou concluir

1. **Identificação documental de três trabalhadores:** documento oficial com nome e CPF correto (RG/CNH/comprovante de CPF), ou ficha de registro/eSocial conferida, das três pessoas sinalizadas no diagnóstico histórico de 05/11. A lista nominal foi entregue em arquivo privado ao usuário, fora do repositório. A documentação servirá para conferir o cadastro e preparar correção prospectiva; não autoriza mudar CPF dentro de eventos antigos. Esta rodada não reconsultou produção para afirmar que o cadastro atual ainda está errado.
2. **CNO/CAEPF, caso seja informado:** conferir a inscrição aplicável e a obra correspondente antes de preencher. A FAQ oficial do MTE, item 47, informa que esses campos são opcionais; sua ausência, isoladamente, não impede o comprovante. Não criar número nem preencher por suposição. Esta atualização corrige a orientação anterior que tratava a identificação da inscrição como pendência impeditiva.
3. **Certificado de Registro de Programa de Computador emitido pelo INPI** para o MARCELL Ponto, quando disponibilizado no processo acima. Não foi localizado certificado PDF no diretório do dossiê examinado. O que está presente é o recibo do protocolo.
4. **Atestado Técnico e Termo de Responsabilidade do REP-P e do PTRP, em PDF com assinatura PAdES dos responsáveis nas funções técnica e legal.** Hygor já foi indicado para ambas. Esta é uma assinatura a concluir com o e-CPF A3 disponível, na interface local e somente depois de fechar as pendências técnicas e identificar a versão efetiva. Não é correto assinar agora uma declaração irrestrita de conformidade para contornar os bloqueios.

Não foi identificada necessidade de pedir novamente GRU, comprovante de pagamento, DV ou um novo certificado A1 para repetir etapas do pedido já protocolado. Autoria/titularidade deve continuar documentada no dossiê do INPI; nenhum novo instrumento de cessão foi presumido ou assinado nesta rodada.

## Trabalho técnico/operacional ainda aberto — não são documentos que o usuário deva inventar

| Pendência | Estado e próximo critério de conclusão |
|---|---|
| Interpretação do AFD misto | A fonte oficial ainda não esclarece por vetor o hash após um administrativo sem SHA-256. A consulta foi retomada em 10/11 sem nova evidência que elimine a ambiguidade. Manter `INTERPRETACAO_AFD_MISTO_PENDENTE`. Conferir com fonte competente, sem pedir ao usuário que escolha algoritmo e sem reescrever hashes internos. |
| História fiscal antiga | O diagnóstico de 05/11 contém 58 eventos sem modo de captura protegido e registros com identificação incompleta. São lacunas históricas, não informação extraível com certeza de outro campo. Não completar online/offline por inferência, renumerar NSR ou recalcular a cadeia para apagar a lacuna. Preparar transição prospectiva auditável e preservar o acervo. |
| Hora no destino | Windows local informou sincronismo com `a.st1.ntp.br`, estrato 2, em 10/11. Isso não prova o relógio da API hospedada, do banco e dos coletores, nem o comportamento sob falha. Ainda exige correlação e ensaio na infraestrutura efetiva. Nenhum relógio foi ajustado nesta rodada. |
| Infraestrutura ARP | Concorrência local passou; restauração sintética já documentada foi preservada. Falta comprovar retenção, redundância independente, disponibilidade e recuperação no destino oficial. |
| Acesso do trabalhador | Testes locais de acesso individual, isolamento e 48 horas passaram. Falta ensaio no ambiente instalado com comprovante oficialmente assinado. WhatsApp não substitui o acesso individual. |
| Coletor definitivo | Ensaios físicos anteriores do APK21 são parciais. Não foram repetidos, substituídos ou convertidos em aceite integral nesta rodada. Continua necessária a conclusão da matriz física/configuração definitiva, preservando os APKs atuais. |
| Publicação | Continua proibida nesta tarefa. As correções não estão instaladas em produção. Após uma futura autorização, API/worker/política precisam ser conciliados e o destino validado antes de liberar somente novas marcações. |

Casos de ausência/intervalo já existentes na base foram revalidados. Alterações em andamento no checkout de outra sessão não foram sobrescritas ou incluídas como se fossem fontes congeladas deste candidato. A aprovação não se estende a toda exceção ou classificação possível.

## Validação local

- 267 testes JavaScript aprovados; cinco dependentes de PostgreSQL aparecem ignorados nessa invocação e foram executados na rodada SQL abaixo.
- 10 testes PostgreSQL 17 aprovados, sem ignorados: cinco de ARP e cinco de histórico fiscal/concorrência, em contêiner novo exclusivo, imagem local e porta loopback.
- 55 testes Python de assinatura/cofre/worker/política aprovados, incluindo os cinco novos de vínculo PDF.
- 7 testes Python do monitor aprovados.
- Lint, verificação de manual, TypeScript e `git diff --check` aprovados.
- SHA-256 do APK18 preservado: `c44704a3be2cd3a98f82f9a09009ad68a7b3bc1251a9dde4bba113ac30a64e51`.
- SHA-256 do APK21 preservado: `a473ba8f5f3dc29cf2b10a3c89352d8b870bcace6979011102de0d5bc3c3d628`.
- Os dois ZIPs definitivos anteriores (`a5450643` e `a7ab5156`) tiveram SHA-512 conferido contra os arquivos de hash preservados. Não foram modificados, reempacotados ou substituídos por esta versão local.

Relatórios brutos em `artifacts/repp-tecnico/`. O comando `node scripts/testar-repp-postgres-local.mjs` reproduz a rodada PostgreSQL, para somente o contêiner criado por ele e conserva o banco sintético. Não lê `.env`, não recebe URL de produção e usa `--pull=never`.

Ajuda/manual revisados: não há novo controle ou ação do usuário; os bloqueios e a orientação de conferência continuam válidos. Mudança do contrato privado do PDF está documentada aqui, sem incluir detalhes de infraestrutura no fluxo do trabalhador.

## Fontes oficiais conferidas

- [Portaria MTP 671/2021, compilada em 21/07/2026](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/legislacao/portarias-1/portarias-vigentes-3/WORDPortarian671de8denovembrode2021compilada21.07.2026.pdf): arts. 78/79/89/91 e Anexo IX; requisitos documentais, acesso, assinaturas e operação do REP-P.
- [MTE — perguntas e respostas REP](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP).
- [Leiaute oficial do AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf): cadastro do empregador/obra e hash do registro tipo 7.

As verificações locais são evidências técnicas delimitadas. Não substituem certificado INPI, atestado verdadeiro, dados documentados ou demonstração da operação instalada.
