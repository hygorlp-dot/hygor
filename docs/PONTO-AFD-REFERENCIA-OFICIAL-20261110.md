# AFD misto — pesquisa oficial e validação local em 10/11/2026

## Resultado

A pesquisa não resolveu a interpretação normativa do encadeamento entre marcações separadas por registros administrativos. O perfil `sha256_tipo7_anterior_v1` foi mantido para os ensaios; o bloqueio `INTERPRETACAO_AFD_MISTO_PENDENTE` continua ativo para AFD e comprovante. Nenhuma regra de geração, assinatura ou liberação foi alterada nesta retomada.

Não há homologação ou resposta do Ministério neste relatório. A concordância entre verificadores comprova execução consistente do perfil escolhido, não a intenção normativa.

## Fontes oficiais verificadas

| Fonte | Localização relevante | Resultado da consulta |
| --- | --- | --- |
| [Página REP do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/rep) | Link AFD identificado com data de 31/07/2026 | Encaminha ao mesmo leiaute abaixo. |
| [Leiaute oficial AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf) | Página 1, itens 8/9; páginas 3/4, tipos 4/5/6; página 5, tipo 7 | Define os campos e algoritmos, mas não fornece exemplo que discrimine o encadeamento misto. |
| [Perguntas e Respostas do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP) | Página apresentada como atualizada em 28/04/2025 | Não foi localizado esclarecimento específico para o caso 7/5/7. |

O leiaute foi baixado novamente: 205.070 bytes, SHA-256 `0e7d6c5a967c8e7b211b17e5930a25f26db4db3155a7ed36eac94561bf537cbd`. Corresponde ao documento anteriormente preservado; não se identificou mudança de bytes que resolva a questão. Cópias locais de pesquisa e metadados estão em `artifacts/repp-tecnico/afd-misto-20261110/`, fora dos pacotes definitivos INPI.

Também foram pesquisadas referências oficiais indexadas para AFD, SHA-256, registro anterior, registros administrativos e validador. Não foi encontrado vetor oficial discriminante. Referências antigas do DOU não foram usadas para substituir o leiaute separado indicado atualmente pelo MTE; conteúdo comercial não foi tratado como orientação oficial.

## O que está definido e o que falta definir

Os tipos 2/4/5 possuem CRC-16/KERMIT. O tipo 6 possui 36 posições, sem campo CRC ou SHA. O tipo 7 possui 73 posições de dados e 64 de SHA-256. A descrição do cálculo menciona o SHA-256 do registro anterior, caso exista.

Em 7/5/7, o tipo 5 intermediário não possui campo SHA. O texto consultado não explicita se o último tipo 7 deve fornecer o hash, se não se deve acrescentar hash nesse caso ou se há cálculo adicional sobre a linha administrativa. Essa última hipótese ainda precisaria definir os bytes abrangidos, CRC, terminador e recursão. Usar CRC como substituto de SHA tampouco está especificado.

Inferência técnica mantida apenas como candidato: encadear o campo SHA do último tipo 7. Não foi promovida a regra oficialmente confirmada. O contexto externo usado em recortes também é mecanismo de validação local; não se afirma que um arquivo auxiliar de âncoras seja exigido ou reconhecido pelo MTE.

## Ensaios acrescentados

Em `server/ponto-eletronico/fiscal/afd-misto-independente.test.js`, foram acrescentados 14 casos aos cinco existentes:

- Primeira marcação precedida por cada tipo 2/4/5/6, com prefixo de 73 bytes construído diretamente dos campos, sem o formatador do gerador.
- Sequências 7/2/7, 7/4/7, 7/5/7 e 7/6/7; hashes fixados por `hashlib`/Python e comparação com verificadores JS e Python.
- Duas hipóteses alternativas produzem hashes distintos, rejeitados pelos verificadores do perfil atual. Essa rejeição não constitui julgamento normativo das alternativas.
- Recortes por período preservam o hash do arquivo completo, exigem contexto e não alteram os objetos de entrada.
- Sequência 2/7/5/7 preserva NSR, ordem e contagens.
- Snapshot sintético com cadeia interna íntegra continua impedido de exportar AFD misto, mantém a pendência no comprovante e não bloqueia indevidamente o AEJ. Snapshot antes/depois idêntico.

Os testes anteriores continuam cobrindo adulteração de SHA/CRC/NSR e demonstrando que CRC recalculado não substitui a assinatura destacada. Os verificadores de bytes declaram expressamente que não verificam CAdES. Este ensaio não usou certificado real nem emitiu documento oficial.

### Reprodução

```powershell
$env:PONTO_INTEGRACAO_PYTHON='C:/dev/inpi-repp-python-local/Scripts/python.exe'
node node_modules/vitest/vitest.mjs run server/ponto-eletronico/fiscal --maxWorkers=2 --reporter=json --outputFile=artifacts/repp-tecnico/afd-misto-20261110/testes-fiscal.json
node scripts/testar-repp-postgres-local.mjs
npm run lint
git diff --check
```

A execução fiscal teve 222 casos aprovados e cinco dependentes de PostgreSQL não executados nessa rodada. Os cinco foram executados no PostgreSQL 17 local isolado, junto com cinco casos de concorrência da ARP: dez aprovados. São **232 casos únicos aprovados** no conjunto; os 19 da matriz mista estão incluídos nos 222 e não devem ser somados novamente. Resultados brutos: `artifacts/repp-tecnico/afd-misto-20261110/testes-fiscal.json` e `artifacts/repp-tecnico/postgres.json`.

## Próximo critério objetivo

A [consulta técnica delimitada](PONTO-AFD-CONSULTA-TECNICA-20261106.md) foi posteriormente enviada em 10/11/2026 para a Coordenação-Geral de Normatização e Registros, conforme autorização expressa do usuário. O envio está confirmado, mas não há confirmação de recebimento nem protocolo MTE. É necessário obter orientação técnica documentada que discrimine os casos, com procedência e aplicabilidade verificáveis, preferencialmente com vetor oficial. Não foi aberta solicitação adicional no [Facilita do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/servicos/facilita).

Depois da orientação: fixar os vetores normativos, confrontar arquivos completos, recortes e hashes dos comprovantes, verificar assinatura destacada e somente então reavaliar o bloqueio. Se houver mudança de regra, identificar nova versão sem reescrever ARP nem pacotes já preservados para INPI.

## Preservação e orientação ao usuário

No checkpoint `681a958c`, somente testes e documentação foram alterados, sem mensagens ou assinatura real naquela rodada. A continuação autorizada incluiu a consulta ao MTE, assinatura de um documento explícito de ensaio e uma trava de conferência do empregador, descritas em [continuação e pendências](REP-P-ENVIOS-E-FECHAMENTO-20261110.md). Não houve acesso de escrita à produção, alteração de pagamentos ou batidas reais, edição de APK, push ou deploy. O PostgreSQL usado contém apenas fixtures sintéticas e seu contêiner é parado pelo executor após os testes. Os arquivos INPI selados não foram reempacotados.

Ajuda e manual revisados quanto ao escopo: nenhuma tela, controle, regra operacional ou permissão mudou. A orientação vigente de consultar as pendências fiscais continua aplicável; não é necessário regenerar o manual por esta alteração de testes/documentação.
