# AFD misto — questão técnica para validação externa

Consulta técnica preparada localmente e enviada ao MTE em 10/11/2026. Não constitui pedido de homologação. Envio confirmado no Gmail; recebimento e protocolo pelo destinatário ainda não confirmados.

## Dúvida delimitada

O [leiaute oficial AFD 004](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf) define SHA-256 no registro tipo 7, CRC nos tipos administrativos 2/4/5 e nenhum campo SHA-256 nos tipos 2/4/5/6. O tipo 6 também não possui campo CRC. A descrição do cálculo do tipo 7 menciona o hash do registro anterior, caso exista.

Considerando NSR 1 = tipo 7 com hash H1, NSR 2 = tipo 5 com CRC e NSR 3 = tipo 7, qual entrada deve seguir os campos 1 a 7 no cálculo do hash do NSR 3?

1. H1, o campo SHA-256 da marcação tipo 7 anterior (interpretação atualmente implementada e testada);
2. nenhum hash, pois o registro imediatamente anterior não possui campo SHA-256;
3. SHA-256 calculado sobre o registro administrativo anterior; nesse caso, quais bytes exatos, incluindo ou excluindo CRC e CRLF, e qual regra recursiva?

Solicita-se referência técnica que resolva o caso e, se disponível, um vetor de bytes/hash esperado. Incluir também o caso de primeira marcação precedida por cadastro administrativo e o contexto exigido quando o filtro por período omite registros anteriores.

## Evidência disponível

A implementação possui vetor sintético e dois verificadores independentes (JavaScript e Python), descritos em `PONTO-AFD-OPERACAO-VALIDACAO-20261106.md`. Ambos adotam a primeira interpretação. Concordância entre eles não resolve a interpretação normativa. A pesquisa no leiaute e na FAQ oficial, retomada em 06/11/2026, não localizou esclarecimento suficiente sobre esse caso.

Não se solicita ao usuário escolher um algoritmo nem atestar sua correção. Esta é uma pendência técnica para resposta documentada de fonte competente ou revisão especializada com fundamento verificável. Não há contratação ou custo autorizado.

## Retomada em 10/11/2026

O PDF foi novamente obtido diretamente do MTE: 205.070 bytes, SHA-256 `0e7d6c5a967c8e7b211b17e5930a25f26db4db3155a7ed36eac94561bf537cbd`, idêntico à referência de 06/11. A [página REP](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/rep) identifica o link do leiaute com data de 31/07/2026. A [FAQ oficial](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP), apresentada com atualização de 28/04/2025, também foi revisitada. Não foi localizado, nessas referências ou na pesquisa complementar, exemplo oficial que discrimine as hipóteses acima. Isso delimita o resultado da busca, sem afirmar inexistência de orientação não encontrada.

A consulta foi enviada em 10/11/2026, às 15h20 (Bahia), para `normatizacao.sit@trabalho.gov.br`, contato da Coordenação-Geral de Normatização e Registros na [página oficial da SIT](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/sit). Foi solicitado encaminhamento à unidade competente, se necessário, confirmação e referência para acompanhamento. Mensagem Gmail `1a1c6b08ca4512ce`, confirmada com rótulo `SENT`; ainda não há confirmação de recebimento nem número de protocolo MTE. Nenhuma batida, CPF, certificado, senha ou outro dado de trabalhador foi anexado. Texto integral e cabeçalhos de acompanhamento permanecem no arquivo privado `CONSULTA-MTE-ENVIADA.txt`.

O [Facilita do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/servicos/facilita) é o destino do link Fale Conosco da página REP; não foi aberto protocolo adicional nessa plataforma. Não usar respostas de fornecedores ou o resultado de nossos validadores como manifestação do Ministério. O envio não remove `INTERPRETACAO_AFD_MISTO_PENDENTE`.

Os vetores locais agora separam as primeiras marcações após 2/4/5/6, as sequências 7/2/7, 7/4/7, 7/5/7, 7/6/7 e 2/7/5/7, recortes com contexto externo e a manutenção do bloqueio mesmo com histórico íntegro. Duas hipóteses alternativas produzem resultados distintos e são rejeitadas pelo perfil implementado; essa rejeição caracteriza o perfil, não demonstra qual interpretação foi pretendida pelo MTE. Evidências e comandos: [relatório da retomada](PONTO-AFD-REFERENCIA-OFICIAL-20261110.md).

## Critério para retirar o bloqueio

Confrontar a resposta com a versão aplicável do leiaute; registrar sua procedência; acrescentar vetores independentes para 2/7/5/7, 7/4/7 e 7/6/7 e filtros; comparar os hashes dos comprovantes com o arquivo completo e recortado; testar transição e assinatura destacada. Se a regra escolhida mudar, versionar a implementação e identificar o novo candidato, sem reescrever os hashes internos da ARP ou o pacote INPI já congelado. Somente então reavaliar `INTERPRETACAO_AFD_MISTO_PENDENTE`.
