# Empregadora corrigida na base local — B2-04 e P1-08

## Resultado aplicado localmente

Conforme pedido expresso do usuário em 10/11/2026, os dois cadastros da cópia local passaram a identificar:

| Obra | Razão social | Tipo | CNPJ |
| --- | --- | --- | --- |
| B2-04 | MARCELL ENGENHARIA LTDA | CNPJ | 69.946.654/0001-09 |
| P1-08 | MARCELL ENGENHARIA LTDA | CNPJ | 69.946.654/0001-09 |

Isso é uma correção efetivamente persistida na **base cadastral local de preparação**, não apenas um overlay proposto. Não é uma instalação operacional do ERP/REP-P e não altera cadastros em produção.

Diretório privado: `C:/Users/hygor/.codex/private-config/repp-tecnico-20261110/cadastro-marcell/`.

- `pglite/`: banco PostgreSQL embarcado persistente, sem rede.
- `CADASTRO-ATUAL-CORRIGIDO.json`: exportação dos dois cadastros corrigidos.
- `RESULTADO.json`: verificação da alteração e da preservação.
- `REPRODUZIR-CORRECAO-LOCAL.mjs`: comando local reproduzível, executável a partir da raiz deste checkout; não lê `.env`, não usa API nem URL de banco remoto.

O banco contém apenas a preparação cadastral, os vínculos de obra já conhecidos, a auditoria local da correção e o arquivo histórico preservado. Não contém instalação de captura, fila operacional, folha ou pagamentos. As identidades de obra/estabelecimento foram conservadas nesta cópia para rastreabilidade, sem remapear payloads de aparelhos.

## Preservação comprovada

O cadastro anterior foi conservado no diário `auditoria_cadastro_local`, junto com o novo e a autorização. O snapshot privado de 05/11, com 58 eventos e seus registros fiscais, foi arquivado byte a byte em `origem_historica`, com SHA-256. O arquivo de origem permaneceu intacto.

Foram conferidos:

1. Os dois cadastros passam no validador de estabelecimento existente do aplicativo.
2. A correção permanece após fechar e reabrir o banco local.
3. A repetição do comando não duplica as duas entradas de auditoria.
4. DELETE da origem e do diário é recusado pelos respectivos gatilhos.
5. O arquivo histórico arquivado e o original possuem exatamente o mesmo hash.
6. Os snapshots históricos, auditados sem trocar sua identificação original, continuam sujeitos à trava de empregadora divergente; não foram liberados retroativamente pelo novo cadastro.

Nenhum NSR foi criado, alterado, reiniciado ou renumerado. A auditoria cadastral local não é um evento fiscal tipo 2 nem um atestado técnico. A data de execução não foi apresentada como início do vínculo empregatício ou como vigência jurídica retroativa.

## CNO/CAEPF: orientação corrigida

A [FAQ oficial do MTE, item 47](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP) informa que CNO e CAEPF são opcionais nos arquivos, comprovantes e espelho. Logo, **a ausência dessas inscrições, isoladamente, não é motivo para impedir o PDF**. A orientação anterior foi corrigida no checklist, na ajuda e no manual.

O código já permitia ausência; não foi removida uma barreira de segurança nem inventado número. Dois testes explícitos foram acrescentados para CNO/CAEPF ausentes ou nulos: a preparação do comprovante continua elegível com as demais evidências completas, e o campo permanece como não informado. As fixtures e as evidências desses testes são sintéticas; não representam liberação real.

Caso a inscrição seja preenchida futuramente, deve corresponder à obra e respeitar o formato previsto. Sem documento ou número confirmado, os campos locais foram mantidos nulos.

## Limite antes de qualquer instalação

O [item 41 da FAQ do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP) vincula a sequência de NSR ao estabelecimento identificado pelo CNPJ completo/CPF. Manter duas referências históricas na cópia cadastral **não autoriza criar duas sequências fiscais independentes para o mesmo CNPJ**.

Antes de eventual aplicação operacional, conciliar a identidade do estabelecimento fiscal e o vínculo das duas obras com a sequência adequada. Não fundir ou renumerar cadeias antigas. Os aparelhos devem conservar sua fila e a identidade protegida dos eventos já capturados; nenhuma mudança de pareamento foi feita nesta tarefa. A cópia local não pode ser usada para emitir PDFs antigos como se as batidas tivessem outra origem.

**Continuação posterior autorizada:** a [conciliação local da sequência](REP-P-CONCILIACAO-SEQUENCIA-LOCAL-20261110.md) foi aplicada à base de preparação. Agora há um único estabelecimento ativo para as duas obras e uma sequência comum inativa; as referências anteriores e suas cadeias permanecem preservadas. Os resultados abaixo registram o checkpoint da correção cadastral anterior, não a ativação de um REP-P operacional.

## Pendências dos PDFs oficiais

- Continua pendente a referência técnica discriminante do AFD misto. A consulta já enviada ao MTE não apresentou resposta ou devolução na pesquisa dirigida desta rodada; não houve reenvio ou novo protocolo.
- Continuam pendentes a documentação dos trabalhadores já apontados, o certificado INPI e o atestado técnico verdadeiro da versão efetiva.
- Permanecem necessários os ensaios da infraestrutura instalada e do coletor definitivo. Os resultados locais anteriores de assinatura, cofre e acesso não foram convertidos em aceite de produção.

Não foram modificados pagamentos reais, arquivos APK, snapshots originais ou pacotes INPI selados. Não houve push, deploy, mensagem a trabalhador ou escrita de produção.

Regressão desta rodada: **264 testes JavaScript de fiscal, tempo e ajuda aprovados**, incluindo os dois novos casos de CNO/CAEPF opcionais. Cinco testes dependentes de PostgreSQL não foram executados nessa invocação; foram aprovados na rodada anterior do checkpoint `bf442e2e`. Não houve alteração de SQL operacional que exigisse repetir aquela rodada. A correção cadastral persistente foi verificada separadamente no PGlite local conforme os seis critérios acima.

Lint, TypeScript, detector do texto e `git diff --check` passaram. Ajuda e manual sincronizados; texto mantém o sistema visual existente. Resultados e hashes: `docs/evidencias/REP-P-CADASTRO-MARCELL-LOCAL-20261110.json`.
