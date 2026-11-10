# Conciliação local da sequência fiscal — MARCELL

## Resultado aplicado à cópia local

Em 10/11/2026, conforme pedido do usuário, a base cadastral privada passou a ter **um único estabelecimento ativo** para MARCELL ENGENHARIA LTDA, CNPJ 69.946.654/0001-09. B2-04 e P1-08 apontam para esse mesmo identificador local. As duas referências anteriores permanecem no banco como inativas e constam do diário de auditoria; o cadastro anterior à conciliação também foi guardado em arquivo separado.

Foi criada uma única referência de sequência de preparação para esse CNPJ, ligada ao estabelecimento comum. Seu estado é **inativo**, sem qualquer novo registro. O valor zero nesse contador local significa que não foram gerados eventos nesta preparação: não é reinício das sequências antigas nem atribuição do primeiro NSR oficial para a futura instalação.

A [FAQ do MTE, item 41](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP) identifica a sequência de NSR pelo estabelecimento/CNPJ completo. O modelo local separa, portanto, os vínculos das obras de uma única identidade fiscal. Não se concatenaram arquivos antigos para simular uma cadeia unificada.

## Preservação

O snapshot histórico de 05/11 contém as duas cadeias antigas:

| Obra | Eventos no snapshot | NSR inicial | NSR final |
| --- | --- | --- | --- |
| P1-08 | 2 | 1 | 2 |
| B2-04 | 56 | 1 | 56 |

O arquivo original e a cópia arquivada em `origem_historica` mantiveram exatamente o mesmo SHA-256. Os hashes finais das duas cadeias foram registrados no relatório privado, sem alterar qualquer hash individual. O fato de ambas começarem em 1 foi preservado, não corrigido por renumeração.

Os 58 eventos não foram inseridos na sequência comum, reatribuídos ao novo UUID nem reapresentados como novas marcações. O diário local é um registro de preparação, não um evento fiscal tipo 2 e não uma evidência de ativação oficial. Os aparelhos antigos continuam fora desta base local; nenhum token, pareamento, fila, motor facial ou APK foi modificado.

Este é o snapshot disponível de 05/11. Não é uma nova extração completa de produção em 10/11; os registros posteriores em produção não foram consultados nem alterados nesta operação.

## Ferramentas e controles

Executar da raiz do checkout:

```powershell
node scripts/conciliar-sequencia-marcell-local.mjs
```

O comando trabalha somente no diretório privado `C:/Users/hygor/.codex/private-config/repp-tecnico-20261110/cadastro-marcell/`. Não lê `.env`, aceita URL de banco remoto ou chama API. Precisa da origem histórica privada conferida antes de executar DDL.

O módulo `scripts/lib/conciliar-sequencia-local.mjs` realiza a alteração em uma transação:

1. Confere o hash da origem e os cadastros/vínculos inventariados.
2. Mantém as referências anteriores inativas e cria o estabelecimento comum.
3. Redireciona exclusivamente os vínculos cadastrais locais das duas obras.
4. Cria uma única sequência inativa, registra a conciliação e acrescenta o diário.

Um índice único impede duas inscrições ativas iguais na base de preparação. A referência de conciliação é protegida contra edição/exclusão; as constraints do contador de preparação proíbem sua ativação e a geração de NSRs. Ele não é usado pelo runtime da ARP. Uma eventual ativação operacional exigirá procedimento próprio, não um UPDATE para contornar essas constraints.

Reexecutar o comando devolve o mesmo estabelecimento e não duplica o plano ou o diário. Origem, escopo ou configuração divergente são recusados. Conflito de inscrição ativa ou obra fora do inventário provoca rollback integral.

## Arquivos para revisão

No diretório privado:

- `CONCILIACAO-SEQUENCIA-RESULTADO.json`: estado atual, estabelecimento comum, vínculos e resumos das cadeias preservadas.
- `CADASTRO-ATUAL-CORRIGIDO.json`: exportação atual, com ambas as obras sob a mesma identidade local.
- `CADASTRO-ANTES-DA-CONCILIACAO.json`: checkpoint anterior, preservado sem sobrescrever.
- `pglite/`: banco local persistente, reaberto e conferido após a operação.

Os arquivos `RESULTADO.json` e `REPRODUZIR-CORRECAO-LOCAL.mjs` da correção cadastral anterior continuam como evidências daquele checkpoint; não representam o estado conciliado atual. Para esta etapa, usar o comando de conciliação acima, sem reexecutar a preparação antiga.

## Ensaios

Os testes do módulo usam somente dados sintéticos e PostgreSQL embarcado: identidade única, preservação de cadeias com NSRs coincidentes, idempotência, rollback em conflito, obra não inventariada, arquivo adulterado, ausência da origem privada, normalização da chave CNPJ, imutabilidade e recusa de ativação do contador de preparação.

Um teste separado usa os componentes reais de captura/sincronização simulada, tratador do servidor e funções SQL da ARP, com duas obras e dois aparelhos simulados sob um mesmo estabelecimento sintético. Quatro eventos recebem NSRs 1–4; cada aparelho conserva localSequence 1–2; os payloads originais são comparados com os armazenados e uma nova tentativa não duplica eventos. Não é ensaio físico ou de biometria, alteração de APK, validação de ICP-Brasil ou solução normativa do AFD misto.

**Oito testes aprovados, sem falhas ou ignorados.** Lint, TypeScript, sincronização do manual e `git diff --check` aprovados. Os arquivos APK18/21 tiveram SHA-256 novamente conferido, sem alteração. Não foi repetida a suíte financeira nem a rodada PostgreSQL com múltiplas conexões: não houve mudança no SQL operacional ou em pagamentos; o ensaio novo de ARP usa PostgreSQL embarcado, com as limitações descritas acima.

Resultados quantitativos e hashes: `docs/evidencias/REP-P-CONCILIACAO-SEQUENCIA-LOCAL-20261110.json`.

## Antes de instalar ou liberar documentos

É necessário inventariar o estado completo do destino e estabelecer o corte efetivo, sem supor ausência de outros registros MARCELL a partir desta cópia. As filas dos aparelhos vinculados às identidades anteriores precisam ser conferidas e preservadas antes de qualquer mudança de vínculo ou novo pareamento. Eventos atrasados não podem receber outra identidade por conveniência da migração.

Não houve ativação operacional, geração de marcação real, atualização da configuração do worker, emissão de PDF oficial ou retirada dos bloqueios de AFD misto, documentação e evidências da infraestrutura. Nenhum pagamento real foi lido ou alterado. Não houve push, deploy ou escrita de produção.

**Continuação autorizada:** a [preparação e validação do corte de ativação](REP-P-ATIVACAO-CORTE-LOCAL-20261110.md) exercita filas pendentes e recebimento tardio em banco sintético separado. O plano real continua sem corte e sem inventário atual confirmado; o contador de preparação permanece inativo. A inatividade das referências cadastrais antigas não deve ser copiada para a ingestão operacional antes de tratar suas filas.

Ajuda/manual revisados quanto ao escopo: o aplicativo não recebeu controle ou comportamento novo; a orientação vigente de conferir pendências fiscais permanece aplicável. Esta ferramenta de preparação está documentada aqui e não aparece como recurso instalado ao usuário.
