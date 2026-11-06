# AFD misto — questão técnica para validação externa

Rascunho local. Não enviado a terceiros e não constitui pedido de homologação.

## Dúvida delimitada

O [leiaute oficial AFD 004](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf) define SHA-256 no registro tipo 7, CRC nos tipos administrativos aplicáveis e nenhum campo SHA-256 nos tipos 2/4/5/6. A descrição do cálculo do tipo 7 menciona o hash do registro anterior, caso exista.

Considerando NSR 1 = tipo 7 com hash H1, NSR 2 = tipo 5 com CRC e NSR 3 = tipo 7, qual entrada deve seguir os campos 1 a 7 no cálculo do hash do NSR 3?

1. H1, o campo SHA-256 da marcação tipo 7 anterior (interpretação atualmente implementada e testada);
2. nenhum hash, pois o registro imediatamente anterior não possui campo SHA-256;
3. SHA-256 calculado sobre o registro administrativo anterior; nesse caso, quais bytes exatos, incluindo ou excluindo CRC e CRLF, e qual regra recursiva?

Solicita-se referência técnica que resolva o caso e, se disponível, um vetor de bytes/hash esperado. Incluir também o caso de primeira marcação precedida por cadastro administrativo e o contexto exigido quando o filtro por período omite registros anteriores.

## Evidência disponível

A implementação possui vetor sintético e dois verificadores independentes (JavaScript e Python), descritos em `PONTO-AFD-OPERACAO-VALIDACAO-20261106.md`. Ambos adotam a primeira interpretação. Concordância entre eles não resolve a interpretação normativa. A pesquisa no leiaute e na FAQ oficial, retomada em 06/11/2026, não localizou esclarecimento suficiente sobre esse caso.

Não se solicita ao usuário escolher um algoritmo nem atestar sua correção. Esta é uma pendência técnica para resposta documentada de fonte competente ou revisão especializada com fundamento verificável. Não há contratação ou custo autorizado.

## Critério para retirar o bloqueio

Confrontar a resposta com a versão aplicável do leiaute; registrar sua procedência; acrescentar vetores independentes para 2/7/5/7, 7/4/7 e 7/6/7 e filtros; comparar os hashes dos comprovantes com o arquivo completo e recortado; testar transição e assinatura destacada. Se a regra escolhida mudar, versionar a implementação e identificar o novo candidato, sem reescrever os hashes internos da ARP ou o pacote INPI já congelado. Somente então reavaliar `INTERPRETACAO_AFD_MISTO_PENDENTE`.
