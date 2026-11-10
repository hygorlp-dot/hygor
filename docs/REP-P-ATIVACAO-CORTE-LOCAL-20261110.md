# Preparação e ensaio local de ativação — MARCELL

Atualização: o [inventário somente leitura de 10/11](REP-P-INVENTARIO-CORTE-REAL-20261110.md) registra quatro cadastros e novos topos recebidos. O plano histórico abaixo foi preservado; o novo plano condicional está em diretório privado separado, ainda sem corte efetivo.

## Resultado e limite

Foi preparado o plano local da MARCELL e exercitada a ativação em banco descartável com dados sintéticos. O plano real continua **bloqueado**, sem corte efetivo definido, sem conferência atual das filas e sem confirmação do topo da sequência no destino. Não houve ativação de produção nem alteração do contador privado de preparação.

O snapshot de 05/11 identifica três aparelhos: um na referência da P1-08 e dois na B2-04. Isso não comprova que sejam todos os aparelhos atuais ou que suas filas estejam vazias. A preparação conserva campos desconhecidos como `null`, sem transformá-los em zero.

## Artefatos preparados

Executar da raiz do checkout:

```powershell
node scripts/preparar-ativacao-marcell-local.mjs
```

O comando não lê `.env`, não abre banco remoto, não modifica banco cadastral e não chama API. Confere a origem preservada e a conciliação anterior, identifica os aparelhos do snapshot e grava no diretório privado:

`C:/Users/hygor/.codex/private-config/repp-tecnico-20261110/cadastro-marcell/ativacao-preparada/`

- `PLANO-REAL-PENDENTE.json`: destino comum, origens, aparelhos de referência, corte nulo e campos que exigem conferência atual.
- `VALIDACAO-PLANO-REAL.json`: motivos objetivos do bloqueio. Uma reexecução não substitui um plano que tenha sido preenchido ou modificado.

Pendências reais identificadas:

1. `CORTE_EFETIVO_NAO_DEFINIDO` — não foi escolhido um horário operacional pelo ensaio.
2. `INVENTARIO_ATUAL_DO_DESTINO_PENDENTE` — não se presume inventário atual a partir de 05/11.
3. `TOPO_DA_SEQUENCIA_DESTINO_NAO_CONFERIDO` — o zero da preparação não prova inexistência de registros no destino real.
4. `FILA_REAL_DO_APARELHO_NAO_CONFERIDA` — falta conferir no aparelho a sequência local, o hash e a fila, além do estado aceito pelo servidor.

O plano inclui intenção de preservar os caminhos antigos de recebimento; isso não é evidência de que o ambiente instalado já tenha a política configurada.

## Regra de corte validada

O avaliador local exige inventário completo, sem dispositivos duplicados ou origem trocada. A fila precisa ter quantidade e sequências consistentes; os payloads pendentes passam pela validação do evento e por recálculo do hash local. Se o coletor antigo não informou o estabelecimento no payload, é necessário conferir o vínculo original do aparelho, sem acrescentar o campo ao evento.

O NSR fiscal e a sequência local do aparelho são conferências diferentes. Não se usa um para adivinhar o outro. Um topo de destino não zero pode ser informado e deve ser preservado; o avaliador não reinicia contadores.

| Situação | Tratamento no ensaio |
| --- | --- |
| Evento da origem antiga capturado antes e recebido depois do corte | Receber na própria origem, preservando payload, instante e cadeia; o NSR é acrescentado à cadeia correspondente no recebimento. |
| Evento ainda capturado na identidade antiga após o corte | Preservar e receber na origem, sinalizando conferência; não convertê-lo em evento da sequência comum nem liberá-lo como PDF canônico. |
| Evento de aparelho novo, vinculado ao destino comum, a partir do corte | Seguir pela sequência comum no ensaio, sujeito às validações fiscais existentes. |
| Evento do destino comum com captura anterior ao corte | Manter pendente para conferência, sem atribuir NSR pelo avaliador local e sem editar o evento. |
| Payload antigo apresentado com credencial/vínculo novo | Recusar a troca de identidade; a fila original continua necessária. |
| Resposta perdida após gravação | Repetição conserva o evento e seu NSR, sem duplicação. |

O critério não usa a data de recebimento para reatribuir uma captura antiga à MARCELL. As funções não liberam PDFs oficiais. A classificação é parte do ensaio; não foi conectada como novo filtro da API de produção.

## Risco reproduzido: desativar a origem cedo demais

O SQL operacional atual retorna `estabelecimento_inativo` para uma batida ainda não recebida quando sua origem está inativa. O teste reproduziu a permanência da fila no aparelho e o recebimento após restaurar a origem **apenas no banco sintético**.

As referências antigas foram inativadas no banco cadastral de preparação para representar um único cadastro corrente. Esse estado não pode ser simplesmente copiado para a ingestão operacional enquanto houver filas antigas. O procedimento instalado precisará distinguir o cadastro corrente do caminho que ainda recebe eventos dos aparelhos antigos. Não revogar, limpar ou reaparelhar um coletor com fila pendente.

Não se bloqueia a captura do trabalhador para mascarar esse problema. Capturas que continuarem na identidade antiga precisam ser preservadas e tratadas como pendências, sem alteração do payload ou promessa de regularização fiscal automática.

## Executor transacional de ensaio

`scripts/lib/executar-ativacao-ensaio-local.mjs` executa somente planos marcados como `ensaio_sintetico` em banco com marcador exclusivo de fixtures. Banco privado de preparação ou banco operacional sem o marcador é recusado antes de DDL. Não há rota de ativação publicada.

A transação confere novamente o destino, origens receptoras, topo do contador, vínculos e cabeças de sequência dos aparelhos. Inventário que ficou desatualizado é recusado com rollback. No primeiro ensaio, o corte precisa corresponder ao instante controlado de execução; não se altera o horário para recuperar capturas anteriores. As rotas de obra são então alteradas e a política/corte são registrados juntos, sem alterar dispositivos, eventos ou contadores existentes.

A repetição com a mesma política é idempotente, mesmo depois de novos eventos. Uma política com outro corte é recusada. A tabela do corte de ensaio rejeita UPDATE/DELETE/TRUNCATE. O checksum vincula o arquivo de política ao conteúdo: não é assinatura digital ou prova de que um inventário declarado corresponde a aparelho real.

Não remover o marcador para improvisar uma ativação de produção. Uma futura instalação exige procedimento administrativo autenticado e compatível com os controles da API. A rota atual de troca de obra continua protegida e devolve conflito para aparelhos vinculados; essa proteção foi testada e não foi removida.

## Cenário integrado executado

O cenário usa captura e sincronização simuladas, tratador real do servidor e SQL real da ARP em PostgreSQL embarcado. Não usa certificado, conta, pagamento, GPS físico ou aparelho de funcionário. Os horários fixos das fixtures não representam o corte efetivo da MARCELL.

- Duas origens antigas, cada uma com uma batida aceita e outra na fila.
- Plano de corte e inventário obtido das filas simuladas e das cabeças aceitas pelo servidor.
- Banco sem marcador, corte divergente, inventário desatualizado e escopo errado recusados; a troca de rotas não fica pela metade.
- Duas obras mudam para um destino comum no ensaio e recebem aparelhos simulados com filas novas, sem reaparelhar os antigos.
- Duas batidas novas recebem NSRs 1–2 na sequência comum.
- As duas pendentes antigas chegam depois do corte e recebem NSR 2 nas respectivas origens, com captura anterior e gravação posterior ao corte.
- Perda real de resposta no adaptador simulado deixa a fila pendente; retry conserva o NSR e elimina a pendência sem duplicar o evento.
- Uma captura posterior feita na identidade antiga permanece nessa cadeia, com sinalização de conferência.
- Payloads armazenados são comparados integralmente com as capturas; linhas e hashes das primeiras batidas são preservados. Repetições e reexecução da ativação não reiniciam a sequência comum.

Esse banco tem uma conexão PGlite. O ensaio não prova corrida distribuída, Hora Legal Brasileira no destino, pareamento físico ou conformidade do AFD misto. Não houve alteração de migrations operacionais ou de arquivos do APK.

Validação final: **23 testes aprovados, sem falhas ou ignorados**, reunindo avaliação do plano, conciliação anterior e dois cenários integrados de ARP. Lint, TypeScript, manual sincronizado e `git diff --check` aprovados. Não somar as reexecuções focais. SHA-256 de APK18 e APK21 novamente conferidos, sem alteração. Uma consulta somente SELECT ao banco privado confirmou o contador de preparação ainda inativo, zero NSRs novos e a origem histórica com hash idêntico.

Manifesto versionado: `docs/evidencias/REP-P-ATIVACAO-CORTE-LOCAL-20261110.json`. Relatório bruto: `artifacts/repp-tecnico/ativacao-corte-local-20261110-final.json`. Não foi repetida a suíte financeira ou o teste PostgreSQL com múltiplas conexões; o código financeiro e o SQL operacional não foram alterados.

## Antes da ativação efetiva

Conferir inventário atual de estabelecimentos/aparelhos, cabeças do servidor e filas reais, mantendo os vínculos de origem. Definir o corte no procedimento efetivo, após essa conferência, e registrar a política. Não usar os horários ou os eventos de teste como informação real. Preservar as vias antigas necessárias para receber pendências e retries; liberar o uso de nova identidade somente após a transição segura dos aparelhos.

O contador privado de preparação permanece inativo. Os 58 eventos do snapshot, os pagamentos reais, os APKs e os pacotes INPI foram preservados. AFD misto, documentos e demais evidências dos PDFs oficiais continuam pendentes. Sem push, deploy, assinatura real ou envio de mensagens nesta etapa.

Ajuda e manual revisados: não foi introduzida ação de ativação nas telas; as instruções operacionais vigentes não foram substituídas por passos de um ensaio não instalado. Esta preparação está documentada aqui.
