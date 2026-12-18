# Conciliação, edição e receitas de locação — validação local

Data: 24/11/2026. Implementação local, sem push, PR, migração ou implantação. Nenhuma consulta ou gravação na nuvem nesta rodada.

## Comportamento implementado

- Em **Conciliados**, **Editar classificação** carrega o lançamento financeiro existente: categoria do DRE, descrição, competência e obra quando aplicável. A gravação altera a mesma origem e mantém identificadores, valor, vínculo e data de caixa. A data e o valor originais do banco são somente leitura.
- Recebimentos manuais podem trocar destino Empresa/Obra dentro da empresa atual. Despesas mantêm a coleção/destino de origem; documentos vinculados a medições, contratos, folha ou locações continuam sendo corrigidos na origem, evitando criar outro fato financeiro.
- Entradas pendentes oferecem **Recebimento de locação**. **Vincular recebimento** baixa uma fatura emitida existente e registra o caixa, sem reconhecer outra vez a receita já apurada pelo contrato de locação.
- **Registrar receita nova de locação** prepara o formulário existente com Empresa e **Receita de locação / aluguel**. Essa opção reconhece uma receita que ainda não existe no ERP, na competência informada.
- Faturas de locação são disponibilizadas ao financeiro com acesso à conciliação e sem restrição de obra. Comandos conferem perfil, escopo, versão/estado da origem, fechamento, valor e data no servidor. Nenhuma opção permite transferir registros entre ARCD e MRC.
- Recebimentos já usados por locações bloqueiam outros comandos, inclusive transferências e suas contrapartes. A reversão preserva recebimentos operacionais preexistentes; só desfaz automaticamente o recebimento criado por essa conciliação.
- Formulários bloqueiam campos durante envio, conservam o rascunho em falha e confirmam descarte ao sair. Obra vazia é explícita e impede o envio.

## Origem e impacto no DRE

O catálogo de conciliação reaproveita as categorias do DRE. A receita de locação nova usa o recebimento financeiro já existente (`payments`), com categoria específica. A receita dos equipamentos cadastrados continua vindo dos contratos/dias de locação. A baixa da fatura cria um único espelho de caixa ligado à origem e com reconhecimento de receita desativado.

O DRE do servidor e seu memorial apresentam receita nova na linha de locações, sem somá-la novamente à receita corporativa. A versão da projeção passa para `2026-11-conciliacao-locacoes-v15`, para renovar projeções antigas quando o código for implantado futuramente.

Não foram alteradas as regras de mão de obra, limpeza anterior da ARCD ou dados reais de nenhuma empresa. As conferências financeiras desta rodada usaram cenários sintéticos em memória e PostgreSQL local PGlite. Não representam uma nova auditoria dos saldos de produção.

## Verificações

- `npm run validate:local`: aprovado na árvore isolada e no checkout integrado. Inclui lint, design, regras de UX/UI, manual, arquitetura, tipos e compilação local; não executa o prebuild de banco.
- `npm run manual:generate`: manual atualizado com 149 guias. Ajuda inclui edição e os dois caminhos de receita de locação.
- Grupo financeiro selecionado: **123 testes aprovados em 7 arquivos**, incluindo 3 testes PostgreSQL reais que executam as migrations existentes.
- Testes SQL conferem os mesmos IDs de título, liquidação, vínculo e movimento bancário antes/depois; mudança de categoria/competência conserva valor e data de caixa. Uma empresa sentinela MRC com IDs legados iguais permanece integralmente igual ao editar a ARCD.
- Cenário de locação: contrato de R$ 1.000 + receita nova de R$ 600 = DRE de R$ 1.600; recebimento de fatura de R$ 500 + receita nova de R$ 600 = entradas de caixa de R$ 1.100. Repetição da sincronização não duplica eventos.
- Prova de regressão: os testes novos contra o comando anterior falharam em 14 cenários; após a implementação, os 22 testes do arquivo passaram.
- Fluxos exercitados no navegador local com APIs interceptadas e dados sintéticos: vínculo de fatura, nova receita e edição da despesa de R$ 275. Evidência registra zero gravações remotas.
- A suíte ampla da árvore isolada teve 5.614 testes aprovados, 15 ignorados e uma falha de carregamento do worker de PDF pelo caminho do `node_modules` compartilhado. O teste de PDF passou separadamente no checkout principal.
- Suíte completa no checkout integrado: **5.630 testes aprovados, 15 ignorados e nenhuma falha**, com código de saída 0. Comando: `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=C:/dev/marcell-reconciliation-review-20261124/root-tests.json --maxWorkers=4`. Os testes ignorados permanecem explicitamente registrados no JSON; não foram considerados aprovados.

## Revisão de interface

Impeccable e shadcn foram aplicados em conjunto com os componentes existentes. Avaliações independentes A/B autorizadas pelo usuário. A revisão A passou de 28/40 para 30/40 após correções; não identificou P0/P1 visual remanescente no material analisado. O detector B retornou `[]`; o retorno não informa quantidade de arquivos examinados e o código de saída nativo não foi preservado pelo pipeline, portanto não equivale a uma aprovação global de acessibilidade.

Conferência nos temas Preciso e Noite, em 1440 e 390 px. Campos, cabeçalho e ações do editor permanecem legíveis e sem rolagem horizontal. A confirmação de descarte e bloqueio do envio inválido foram exercitados. A captura inicial Preciso móvel teve deslocamento do mecanismo de screenshot; uma captura final corrigiu a coordenada de rolagem e mostrou o formulário completo. Não houve medição instrumental de contraste nem ensaio com leitor de tela. O diálogo de fatura teve os fluxos funcionais exercitados na primeira rodada e revisão de fonte na avaliação B.

Evidências privadas locais: `C:/dev/marcell-reconciliation-review-20261124/` contém logs, captura das operações sintéticas, patch incremental e imagens. Capturas válidas incluem `b-noite-desktop.jpg`, `b-noite-mobile.jpg`, `b-preciso-desktop.jpg` e `preciso-mobile-final.png`. Imagens antigas com nome `*-preciso.png` são do tema Plataforma e não foram usadas como prova do tema Preciso. Nenhum overlay foi injetado, pois a avaliação DOM disponível é somente leitura. O servidor temporário de revisão foi encerrado e o viewport restaurado.

## Integração e limites

O trabalho foi preparado numa árvore isolada a partir da fotografia das alterações locais existentes. Somente o delta desta tarefa foi aplicado ao checkout principal com `git apply --check` antes da aplicação. Alterações concorrentes em API, projeção de permissões e ajuda foram preservadas. O manual foi regenerado no checkout principal.

Não há migration nova: a implementação reaproveita coleções e persistência existentes. Um recebimento vinculado usa o valor integral do movimento bancário e pode quitar parcialmente uma fatura; esta nova opção não divide o mesmo movimento entre várias faturas. Fechamentos e divergências de origem continuam impedindo a operação até a conferência.

Publicação continua pendente de solicitação explícita. Antes de publicar, conferir o estado remoto e executar os gates sobre o conjunto final consolidado, porque há outras alterações locais no repositório. Esta rodada não publicou código, não recalculou o DRE real nem modificou o banco de produção.
