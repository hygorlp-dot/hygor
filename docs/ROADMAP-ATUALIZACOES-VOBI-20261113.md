# Roadmap MARCELL a partir das atualizações da Vobi

Atualização de planejamento: **01/12/2026**. A [sequência incremental de dezembro](#sequência-incremental--01122026) incorpora a análise das novidades de 30/11 e os critérios obrigatórios de UI/UX. O pedido atual autoriza traçar o roadmap; não inicia implementação, migração, acesso a dados reais ou publicação. As situações e autorizações de novembro abaixo são registros históricos, não comprovação do estado atual nem ampliação deste escopo.

Revisão: 14/11/2026. Autorização: traçar o roadmap e começar a implementação. Desenvolvimento e validação locais; sem push, PR, deployment, migração de banco ou operação sobre registros reais.

## Objetivo e referências

Completar controles e integrações aproveitando os módulos existentes. A comparação consultou as publicações de 2025 e 2026 da [central de atualizações da Vobi](https://ajuda.vobi.com.br/pt-br/collections/2612734-atualizacoes), com prioridade para [contratos e comprometido](https://ajuda.vobi.com.br/pt-br/articles/12956027-atualizacoes-vobi-22062026), [permissões e importações](https://ajuda.vobi.com.br/pt-br/articles/12956032-atualizacoes-vobi-14092026) e [orçamento e financeiro](https://ajuda.vobi.com.br/pt-br/articles/12956035-atualizacoes-vobi-03112026). As prioridades abaixo são decisões para o MARCELL, não uma reprodução integral dos recursos da Vobi.

## Sequência de entregas

| Etapa | Entrega | Dependência e aceite | Situação |
| --- | --- | --- | --- |
| 1A | Consulta de compromissos por origem em Custos por etapa | Compras ainda não faturadas pelo razão; contratado, medições aprovadas, em revisão, a pagar e saldo a medir de terceiros; memória e avisos; sem criar fatos ou somar bases sobrepostas | Concluída e validada localmente |
| 1B | Consolidar compromissos por etapa e alimentar a previsão | Vínculo do contrato inteiro a uma etapa de primeiro nível, pedidos do mesmo escopo, união de custos do razão e referência automática sem duplicidade; novas bases preservam a revisão manual e exigem reconferência | Concluída e validada localmente |
| 1C | Cobertura do estoque na previsão | Definir estoque disponível, reservado, aplicado e valorização; deduzir compras já recebidas sem reconhecer custo duas vezes; manter origem, unidade e obra | Concluída e validada localmente |
| 2 | Retenção técnica de garantia | Distinguir garantia de retenções tributárias; definir por medição, motivo, condição de liberação e beneficiário; comandos versionados e idempotentes, autorização e histórico; bruto, líquido pago e saldo retido conciliados | Concluída e validada localmente |
| 3A | Colunas configuráveis nas listas financeiras | Reutilizar DataTable e componentes existentes; preferência por usuário/lista, restaurar padrão, coerência com exportação e acesso; não mudar conteúdo ou valor persistido | Concluída e validada localmente |
| 3B | Reversão segura de importações bancárias | Lote, original e versões rastreáveis; prévia dos reversíveis e protegidos; preservar conciliados, pagos ou utilizados; justificativa, autorização e auditoria; demais origens exigem revisão | Concluída e validada localmente no escopo bancário |
| 4 | Completar seis níveis do orçamento | Limite único de seis etapas; criação, movimento de subárvore, cópia e importação com pais/numeração conferidos; itens no sexto, totais, planejamento, medições e exportação; rejeitar órfãos, ciclos e sétimo nível no servidor | Concluída e validada localmente |
| 5 | Perfis configuráveis por ação | Inventário das autorizações atuais e migração conservadora; separar consultar/criar/editar/excluir/aprovar; negar no servidor, incluindo chamada direta; preservar escopo de obra e exceções do domínio | Planejada; mudança transversal |
| 6 | Complementos de produtividade | Reutilizar consulta de CNPJ nos cadastros faltantes; exportação conjunta dos diários; auditar precisão dos unitários em importação/cálculo/saída; avaliar 180 parcelas somente diante de necessidade operacional | Backlog após prioridades anteriores |
| 7 | Integrações externas e multiempresa | Escopo próprio para captura/emissão fiscal, Open Finance, agentes WhatsApp/e-mail e assinatura eletrônica; multiempresa exige segregação real por CNPJ e consolidação, não troca de logomarca | Dependem de definição de serviço, credenciais e autorização de ativação |

Não há estimativa de calendário ou prazo contratual nesta sequência. Cada etapa deve terminar com regras verificadas, fluxo de navegador desktop/celular, ajuda/manual e pacotes dentro dos limites existentes antes de ampliar seu escopo.

## Primeira entrega: consulta sem gravação

Em Financeiro → Custos por etapa, cada obra passa a apresentar **Compromissos por origem**. A consulta usa a posição atual dos cadastros carregados; não reconstitui o que era conhecido na data de corte dos custos. A abrangência fica explícita na tela e no memorial.

- Compras: `selectCommitments` e `positionEntries` reutilizam o razão canônico, descontando o faturamento reconhecido. Consultar o saldo abre seu memorial existente.
- Serviços: reutiliza `serviceContractPositions`, compartilhando o razão já carregado. Mostra contratos por medição ativos, inclusive os que exigem conferência. Arquivados, cancelados, encerrados e inativos não geram novo saldo a medir nesta consulta; fatos históricos continuam no razão.
- Saldo a medir = máximo entre zero e contratado menos medições aprovadas. Rascunhos permanecem em revisão. Baixas financeiras afetam a obrigação a pagar, sem diminuir novamente o saldo a medir.
- Medição e nota/pagamento espelhados seguem a deduplicação existente. Medição de outra obra não é agregada; vínculo divergente exige conferência. Pagamento sem medição não é alocado por aproximação.
- Contrato sem valor confiável permanece visível com aviso. O valor não é fabricado e o agregado é identificado como subtotal calculável.
- As origens não são somadas em um novo total geral. Estoque, contratos de fornecimento que geram pedidos e contratos comerciais com clientes não viram compromissos adicionais por cópia. Isso evita apresentar uma consolidação sem comprovação de não sobreposição.
- A estimativa para concluir e o custo final vigentes permanecem com seus motores. O operador pode consultar os compromissos antes de revisar o restante; a integração automática depende de 1B/1C.

Implementação: `src/domains/financeiro/work-commitments.js`, `src/features/financeiro/WorkCommitments.jsx` e integração em `WorkStageCosts.jsx`. A projeção de Compras aceita o razão existente como parâmetro opcional, sem alterar seu comportamento padrão. Sem nova persistência ou ampliação de permissões; a consulta usa somente as informações já projetadas para a sessão.

## Restrições permanentes

- Preservar Comercial → Contratos, vínculo com Obras, cláusulas protegidas, revisões e permissões. PDF/DOCX continua desativado. Este roadmap não autoriza emissão ou alteração da minuta.
- Reutilizar a base visual MARCELL, tokens, componentes e controles. Não aumentar baseline de exceções ou limites de pacote.
- Não lançar pagamentos, baixar obrigações, aprovar medições ou enviar mensagens automaticamente.
- Não confundir implementação local de uma integração com ativação de um provedor externo ou publicação do ERP.

## Evidências

Validação da etapa 1A em `artifacts/vobi-roadmap/`:

- 454 testes passaram em 55 arquivos de Financeiro, integração de contratos de serviços, Contratos comerciais, projeção, autorização e ajuda (`tests.log`). O lote inicial de 22 testes também passou, sem ser somado novamente ao total.
- 16 cenários passaram no navegador em desktop 1440 × 1000 e celular emulado 390 × 844: consulta e busca, saldos separados, baixa espelhada, valor indisponível, memorial e retorno, ausência de comandos de escrita, ajuda, previsão e preservação do fluxo de Contratos (`browser.log`).
- Build local (`npx vite build`), lint/design/manual, TypeScript e arquitetura passaram. Ajuda contextual revisada e manual regenerado, com 119 guias cobrindo 65 abas.
- Pacotes gzip: global 1.876.631 bytes para limite de 1.891.328; financeiro 181.617 para limite de 208.896. Nenhum limite, baseline ou configuração de empacotamento foi aumentado (`bundle-metrics.json`).
- Detector da introdução retornou `[]`. Revisão visual independente pediu a troca dos dois acessos de consulta por RecordAction; aplicada e validada nas recapturas. Verdict final `ship`, restrito ao ajuste revisado, sem certificar outras superfícies do ERP.
- APIs, documentos e dados de navegador foram simulados. Sem gravação em banco real, upload, envio de mensagens, push ou deployment. A consulta não substitui homologação com a equipe em produção.

## Etapa 1B — vínculo e previsão sem dupla contagem

Em **Compromissos por origem → Conferir contratos de terceiros → Vincular à previsão**, Administrador e Financeiro com acesso à obra podem relacionar o contrato inteiro a uma etapa de primeiro nível do orçamento de controle. Não há distribuição automática entre várias etapas internas do mesmo contrato. Pedidos misturando etapas não podem ser declarados integralmente sobrepostos: precisam de apropriação coerente antes do vínculo.

O formulário exige justificativa. Selecionar pedidos exige confirmar que representam o serviço já incluído no contrato; materiais ou serviços adicionais ficam independentes. O comando `VINCULO_PREVISAO_TERCEIRO_SALVO` valida perfil, aba, obra, versões, orçamento, etapa, condições atuais e exclusividade do pedido entre contratos. Grava o vínculo e seu histórico em `obra.costPlanning`, com autoria da sessão. Remover o vínculo exige motivo e preserva o histórico. Snapshot não pode criar, modificar ou apagar vínculos nem remover obra com esse histórico. Nenhuma nota, medição, cláusula ou pagamento é reescrito.

Para cada grupo conferido:

1. Envelope = maior entre valor do contrato e soma dos valores dos pedidos declarados sobrepostos reconhecidos no razão. O total registrado do pedido é preservado mesmo quando difere da soma dos itens. Pedidos acima do contrato ficam sinalizados; não são descartados silenciosamente.
2. Custo já reconhecido = união dos eventos de custo da medição e das notas vinculadas, conforme o razão até a competência de corte. Nota espelhada em medição não entra novamente. Pagamento e rascunho não reduzem esse compromisso.
3. Saldo a incorrer = máximo entre zero e envelope menos custo reconhecido.
4. Compromissos remanescentes da etapa = grupos conferidos mais compras independentes ainda não faturadas. Os pedidos do grupo são retirados dessa segunda soma.
5. Referência automática para concluir = máximo entre zero, orçamento menos incorrido e compromissos remanescentes. Não somar novamente o saldo do orçamento aos compromissos.

Na falta de apropriação explícita divergente, custos do grupo passam a ser apresentados na etapa conferida, preservando os eventos e totais do razão. Etapas explícitas conflitantes, obra/rateio divergente e nota relacionada a outro contrato impedem o vínculo até correção. Serviços sem vínculo válido ficam visíveis para conferência e não são inventados na previsão. O relatório gerencial não apresenta custo final completo enquanto houver essa lacuna. O cálculo usa as condições atuais dos contratos e pedidos; não reconstrói condições contratuais históricas.

Mudanças nos termos do contrato, pedidos, orçamento ou etapa invalidam a conferência. Cancelar/inativar o contrato retira seu novo saldo a incorrer; não cancela automaticamente pedidos que continuam ativos, nem apaga custos reconhecidos. As revisões manuais continuam substituindo a referência automática: seus valores e histórico são preservados com aviso quando a base muda, e os compromissos não são somados novamente. A metodologia das previsões e exportações passa a `2026-11-13.1`.

Exemplo de validação: contrato e pedido do mesmo serviço de R$ 50 mil, R$ 20 mil em nota de pedido e R$ 3 mil em medição já reconhecidos deixam R$ 27 mil a incorrer. Com R$ 103 mil incorridos totais da etapa, a referência final é R$ 130 mil. Não é somado outro saldo de R$ 30 mil da compra nem o saldo isolado de R$ 47 mil do contrato. Revisão manual de R$ 28 mil substitui o restante e resulta em R$ 131 mil; retirar o vínculo preserva essa revisão e exige reconferência.

Fontes: `src/domains/financeiro/service-forecast.js`, `cost-control.js`, `cost-forecast.js`, `work-stage-costs.js`, `management-forecasts.js`; interface `ServiceLinkEditor.jsx`, `WorkCommitments.jsx`, `WorkStageCosts.jsx` e `CostControlReview.jsx`. Ajuda específica `fin_vinculos`, guias de custos e previsão revisados; manual regenerado. Evidências desta etapa em `artifacts/service-forecast/`.

Validação final da etapa 1B:

- 517 testes em 58 arquivos aprovados (`tests.log`), incluindo vínculo, deduplicação, totais canônicos de pedidos sobrepostos e independentes, recorte por competência, cancelamento, remoção, mudança de base, relatório gerencial, preservação de revisão, permissões e snapshot protegido. O handler real da API, com banco simulado, verificou persistência, autoria autenticada, replay, perfil/aba/obra e conflito de versão.
- 18 cenários de navegador aprovados em desktop/celular (`browser.log`), com 2 repetições direcionadas para ajuda e capturas (`link-browser.log`, não somadas ao total). Foram conferidos falha recuperável, mesma chave na tentativa, recarga, soma sem duplicidade, revisão manual, remoção com histórico e regressão de Comercial → Contratos.
- Build, lint/design/manual, TypeScript, arquitetura e diff sem erros. Manual sincronizado: 120 guias e 65 abas. Detector da introdução retornou `[]`.
- Pacotes gzip finais: global 1.881.128 bytes para limite de 1.891.328; financeiro 183.754 para limite de 208.896. Não foram aumentados limites, baseline, dependências ou configuração de build (`bundle-metrics.json`).
- Revisão visual independente das quatro capturas do editor e integração em desktop/celular: nenhum ajuste visual material solicitado. A única correção foi atualizar o guia `fin_previsoes_cost` e o manual à nova fórmula. Verdict Pass `ship`, restrito a essa correção; cálculos e autorização são sustentados pelos testes, não pelo parecer visual.
- Tudo local, com API/dados isolados nos testes; sem banco real, migração, push, PR, deployment, upload, envio de mensagens ou emissão de documento contratual. Cláusulas e fluxo de Comercial → Contratos preservados, PDF/DOCX continua desativado.

A etapa seguinte 1C está descrita abaixo; os critérios acima registram a entrega da fase 1B.

## Etapa 1C — cobertura física e reposição na previsão

Concluída localmente em 13/11/2026. Detalhes, exemplos e evidências em [INTEGRACAO-ESTOQUE-PREVISAO-LOCAL.md](INTEGRACAO-ESTOQUE-PREVISAO-LOCAL.md).

- A demanda reutiliza composições e vínculos do orçamento de controle; recebimentos reaproveitam material, unidade convertida, pedido/item e etapa. Consumo utiliza a tarefa de origem. Não há outro cadastro no Financeiro.
- Falta comprar = máximo entre zero e demanda menos aplicado líquido, saldo físico e pedidos a receber. Reserva da mesma etapa está dentro do saldo físico; não se soma novamente. Perdas exigem reposição.
- Reposição é valorizada pelo preço médio orçado. Referência restante = máximo entre zero, orçamento menos incorrido, compromissos sem sobreposição e reposição mais compras independentes ainda não faturadas. Os pisos são comparados, sem somar materiais ao contrato nem reabrir pedidos já agrupados.
- Estoque e compras são posições atuais; os custos seguem o corte financeiro. Origem financeira desconhecida, etapa ambígua, unidade divergente, saldo ou recebimento inconsistente exigem conciliação ou revisão explícita da etapa. Nenhum valor ausente é inventado.
- Movimentos, reservas, composição e catálogo usado mudam a base da revisão; o valor manual é preservado com aviso. A projeção de leitura do Financeiro recebe estoque e reservas da obra permitida; não amplia escrita no estoque.
- Impacto no DRE: nenhum novo lançamento por entrada, reserva, consumo, perda ou consulta. Notas e demais fontes financeiras continuam reconhecendo custo uma vez. A integração muda a estimativa, não reclassifica custos já contabilizados.
- Validação local: 852 testes em 105 arquivos; 20 cenários de navegador de previsão/Contratos em desktop/celular, mais repetição dos dois de estoque após ajustes finais; lint, tipos, arquitetura, manual e build verificados. Limites dos pacotes e baseline de interface preservados. Nenhum dado real, serviço remoto, cláusula ou emissão PDF/DOCX alterado.

A etapa seguinte 2 está descrita abaixo; o trecho acima registra a conclusão da fase 1C.


## Etapa 2 — retenção técnica de garantia

Concluída localmente em 13/11/2026. Regras, origem dos dados, memória do DRE, autorizações e limites em [RETENCAO-TECNICA-TERCEIROS-LOCAL.md](RETENCAO-TECNICA-TERCEIROS-LOCAL.md).

- A garantia é definida por medição existente, com beneficiário/obra/bruto reaproveitados, condição, motivo, versão e trilha. O financeiro confere o principal líquido e registra liberação integral expressa com evidência e vencimento antes de pagar o retido.
- O bruto aprovado permanece como custo uma vez. Principal e garantia dividem a obrigação; a garantia não vira nova despesa ou outra estimativa restante. O caixa considera o líquido do novo pagamento com garantia; ISS/INSS ficam distintos e não são retidos novamente na garantia.
- Pagamentos prévios, dados inválidos, condição não confirmada, competência fechada para definição, datas de operação fechadas, versão alterada ou acesso incompatível exigem correção. A medição antiga fechada não impede liberar/pagar sua garantia em período aberto.
- Nota e extrato não podem criar baixa alternativa sobre o retido. Conciliação vincula o líquido do pagamento existente; estorno reabre somente a parcela correspondente. Snapshots não reescrevem garantia/histórico ou baixas.
- Administrador/financeiro operam com aba e obra autorizadas. Os comandos usam a persistência e idempotência existentes, sem tabela, migração ou operação real.
- Ajuda/manual, navegação pelo Financeiro e Terceiros, revisão visual desktop/celular, cenários de conservação do DRE e regressão de Contratos/fases 1B–1C foram incluídos. Emissão PDF/DOCX continua desativada.

## Etapa 3A — colunas das tabelas financeiras

Implementada localmente em 14/11/2026: Hoje em Tabela, Custos por etapa e consultas de contratos de terceiros, materiais e garantias. Preferências por empresa/usuário/lista neste navegador, restauração do padrão, campos essenciais protegidos e fallback com aviso quando não for possível gravar. Origem, permissões, cálculos, fichas e exportações preservados, sem efeito no DRE. Documentos, Pagamentos e Kanban mantêm a composição existente.

Encerrada em 14/11/2026 com 1.576 testes e 24 cenários de navegador aprovados, incluindo Contratos e fases 1B–2; 208 verificações de inicialização no build e 133 telas no desenvolvimento. Ajuda e manual revisados. Detalhes e evidências em [COLUNAS-FINANCEIRO-LOCAL.md](COLUNAS-FINANCEIRO-LOCAL.md).

O bloqueio de tamanho foi corrigido compartilhando auxiliares repetidos dos gráficos durante o build, preservando a biblioteca instalada, os gráficos e o minificador global. Total JS/CSS gzip: 1.890.078 de 1.891.328 bytes permitidos; financeiro: 190.442 de 208.896. Redução de 11.804 bytes na comparação final com o adaptador desligado, sem elevar limites, excluir assets da medição ou descartar alterações locais. Configuração de produção também compilada e aprovada localmente. Sem publicação. Estes valores registram o encerramento da etapa 3A; a etapa 3B está descrita abaixo.

## Etapa 3B — reversão segura de extratos bancários

Implementada localmente em 14/11/2026 no escopo confirmado pelo usuário: extratos bancários nesta etapa; outras origens sinalizadas para revisão. Regras, fluxo de origem, persistência, proteção e evidências em [REVERSAO-IMPORTACOES-BANCARIAS-LOCAL.md](REVERSAO-IMPORTACOES-BANCARIAS-LOCAL.md).

- Novos extratos conservam bytes do original, manifesto dos movimentos e versões. A prévia reutiliza esses dados; não solicita outro cadastro de obra, valor ou conta. Legados sem rastreabilidade não recebem reversão automática.
- Em Extratos → Revisar reversão, Financeiro consulta; administrador irrestrito confirma com motivo e conferência explícita. Movimento pago, conciliado, utilizado, alterado ou em período fechado fica protegido, inclusive quando seu vínculo histórico foi estornado.
- Comando autenticado, horário do servidor, recibo idempotente permanente e nova validação da origem/versões na gravação. Conflitos rejeitam a seleção inteira. Snapshots e conciliação não podem contornar a proteção; nenhuma exclusão física de original, movimento ou histórico.
- A reversão retira apenas pendências sem uso da fila bancária. DRE, receitas, custos, pagamentos, previsão e estoque permanecem nos fatos de origem. Baixas produzidas pela conciliação automática existente ficam protegidas. Não libera reimportação duplicada do mesmo arquivo.
- Ajuda específica e manual acompanham o fluxo. Contratos, cláusulas e emissão PDF/DOCX desativada permanecem preservados. Limites de pacotes e baseline não foram elevados.

Encerrada com 1.621 testes em 176 arquivos e 28 cenários de navegador aprovados em desktop/celular; 208 verificações de inicialização do build e 133 telas em desenvolvimento. Lint, tipos, arquitetura, ajuda/manual e builds locais padrão/produção verificados. O único achado material da revisão visual, legenda estreita no celular, foi corrigido no componente compartilhado; as oito recapturas sustentaram o Verdict Pass `ship` no escopo da correção. Global JS/CSS gzip: 1.886.434 de 1.891.328 bytes; financeiro: 190.029 de 208.896. Nenhum dado real ou recurso remoto alterado.

A etapa seguinte foi a 4, seis níveis do orçamento, registrada abaixo.

## Etapa 4 — seis níveis do orçamento

Concluída localmente em 14/11/2026. Fluxo de origem, regras, impacto no DRE e evidências em [ORCAMENTO-SEIS-NIVEIS-LOCAL.md](ORCAMENTO-SEIS-NIVEIS-LOCAL.md).

- Seis níveis de etapas por IDs e `parentId`, com serviços vinculados por `etapaId`. Itens no sexto podem ter sete segmentos de numeração sem criar uma sétima etapa. Criar, mover e copiar preservam a hierarquia e os vínculos próprios da operação; não há novo cadastro de obra, unidade ou valor.
- Importação deixa de achatar subetapas no segundo nível. Confirmação de Numeração da etapa, Nível da etapa e Tipo; prévia bloqueia pai ausente, salto e origem divergente, sem promoção silenciosa. A entrada da aba Orçamento passa a mostrar os mesmos diálogos da aba Insumos. As opções usam checkboxes compartilhados, inclusive por teclado.
- UI, cópia e servidor recusam origem inválida; aprovação e adoção de nova baseline não legitimam legado com hierarquia quebrada. Versões aprovadas e permissões existentes permanecem protegidas. Falha mantém o formulário; repetir uma criação recusada não duplica a etapa.
- Orçamento continua sendo previsão. Totalização, planejamento, medições técnicas e resumo financeiro reutilizam o sexto nível; pai e filho não viram lançamentos separados. DRE e caixa permanecem nos fatos financeiros de origem. Contratos e emissão PDF/DOCX desativada preservados.
- Ajuda/manual atualizados; revisão visual independente `ship` sem achados materiais. Validação cobre criação, mudança de pai, cópia, importação, totais, medição, DRE, exportação XLSX real e regressão das etapas anteriores. Nenhuma alteração de limite, baseline ou publicação.

Encerrada com 2.078 testes em 231 arquivos, 32 cenários desktop/celular e 208 verificações de inicialização aprovados, além de repetições direcionadas do fluxo final. Lint, tipos, arquitetura e manual conferidos. Builds padrão e com configuração de produção: global JS/CSS gzip 1.891.320 de 1.891.328 bytes; financeiro 190.029 de 208.896. A folga global é de 8 bytes, exigindo nova medição nas próximas introduções. Os 1.813 arquivos originais acompanhados pela conferência dirigida dos inputs ficaram preservados; scripts de revisão locais de outro trabalho foram mantidos separadamente, sem participação no build.

A etapa funcional seguinte é a 5, perfis configuráveis por ação; não integra esta entrega.

## Sequência incremental — 01/12/2026

### Escopo, origem e estratégia

Pedido atual: organizar a evolução do MARCELL respeitando as regras de UI/UX. Este complemento é planejamento documental; todas as etapas abaixo estão **planejadas, sem execução nesta atualização**. Preserva as entregas de novembro e não reaproveita suas contagens de testes como aprovação atual.

Referências adicionais: [release Vobi de 30/11/2026](https://ajuda.vobi.com.br/pt-br/articles/12956038-atualizacoes-vobi-30112026), [documentos e diário móvel](https://ajuda.vobi.com.br/pt-br/articles/12956034-atualizacoes-vobi-28092026) e [IA em Suprimentos](https://ajuda.vobi.com.br/pt-br/articles/12956018-atualizacoes-vobi-agente-de-ia-para-suprimentos). São referências funcionais, não autorização para copiar o visual, ativar provedores ou alterar regras financeiras.

Base da análise: checkout `C:/dev/repositorio-mrc`, HEAD `cc4463f5`, com alterações locais preexistentes. A conferência foi estática e parcial; não houve teste, build, navegador ou consulta à produção nesta rodada. Antes de cada implementação, registrar novamente revisão, status, diff e fontes efetivamente utilizadas.

A estratégia escolhida é completar os fluxos existentes por entregas pequenas. Reconstruir os módulos repetiria regras e aumentaria risco de divergência; começar por serviços externos adicionaria custo e dependências antes de resolver os vínculos internos. Não há prazo de calendário definido: cada etapa termina por critérios de aceite, não por data estimada.

| Ordem | Entrega | Dependência | Resultado para o operador |
| --- | --- | --- | --- |
| D0 | Conferir origens, permissões e interface vigente | Nenhuma | Escopo e lacunas comprovados; referências visuais e numéricas registradas |
| D1 | Apropriação por subetapa e serviço | D0; regra de rateio e vínculo aprovada antes de escrever | Ver a origem e distribuir o custo no orçamento sem redigitar nem duplicar totais |
| D2 | Completar retenções tributárias e sua liquidação | D0; definição fiscal/contábil do responsável | Conferir bruto, líquido, retido, vencimentos e recolhimentos no mesmo fluxo |
| D3 | Consolidar medição → faturamento → recebimento → conciliação | D0; D2 quando houver interação com retenções | Localizar o próximo passo e voltar à origem, preservando os dados |
| D4 | Perfis configuráveis por ação | D0; inventário de comandos e migração conservadora | Entender quem pode consultar, criar, editar, cancelar e aprovar |
| D5A | Reutilização segura de composições | D0; proteção das versões aprovadas | Reaproveitar composição com escolha explícita de versão e alcance |
| D5B | Modelos de documentos com dados existentes | D0; inventário dos documentos permitidos | Preparar documento sem repetir informações já cadastradas |
| D6 | Diário de obra no celular e consultas mais rápidas | D0; priorização de um fluxo por entrega | Registrar em campo e localizar informações com menos etapas |
| D7 | IA assistida para pré-preenchimento | Fluxos correspondentes estabilizados e permissões conferidas | Revisar uma proposta de preenchimento rastreável antes de gravar |
| D8 | Integrações externas | Escopo, provedor, custo e autorização próprios | Automatizar captura/transporte depois de garantir integridade dos vínculos |

D4 corresponde à etapa 5 do planejamento de novembro e está concluída localmente no recorte de recebimentos e pagamentos de fornecedores sem retenções, incluindo a configuração administrativa das nove ações. A D2 aguarda a Contabilidade. D6 desdobra a produtividade antiga e D8 mantém separada a ativação externa. As etapas independentes precisam satisfazer D0 e os critérios comuns.

### D0 — conferir antes de alterar

- Rastrear o caminho inteiro da informação: tela → consumidor em `src/api.js` → `api/data.js` → políticas/comandos/persistência em `server/` → linha de domínio ou tabela. Identificar empresa, obra, versão de orçamento, etapa, item, unidade, origem e recibo existentes antes de propor novo campo.
- Separar código presente, funcionalidade exercitada localmente e ativação/publicação. Registrar ambiguidades como pendência; não resolver vínculos por semelhança de código, nome, descrição ou valor.
- Mapear responsáveis operacionais: Engenharia confere orçamento e medição; Financeiro confere obrigações/recebimentos; o responsável fiscal/contábil define o tratamento dos tributos; a administração confere perfis. Nomes e decisões precisam ser confirmados antes da respectiva entrega.
- Capturar antes da mudança as telas afetadas nos temas Preciso e Noite em 1440 px e 390 px. Registrar contexto, filtros, permissões e números com dados sintéticos. Achados antigos de contraste, seletores e truncamento são hipóteses para reconferência, não falhas atuais presumidas.
- Conferir divergências históricas entre descrições de fontes, escala e temas em `DESIGN.md` e as regras atuais; consumir tokens e componentes vigentes, sem escolher uma receita antiga como atalho ou reescrever o design system nesta tarefa.

Aceite: mapa de origens/consumidores, lacunas comprovadas, decisões necessárias, cenários numéricos esperados, superfícies e evidências antes da implementação. Nenhuma homologação de dados reais está implícita.

### D1 — apropriação detalhada sem novo custo

Ponto de partida: [cost-control.js](../src/domains/financeiro/cost-control.js) restringe a reapropriação inspecionada ao primeiro nível. A existência de seis níveis no orçamento não comprova apropriação financeira em qualquer nível. Reutilizar o [razão canônico](../src/domains/financeiro/ledger.js), vínculos de Compras e orçamento de controle; inventariar primeiro os outros caminhos de apropriação existentes.

- Conferir se os identificadores atuais cobrem destino por subetapa/item e rateio em vários serviços. Propor extensão somente para a lacuna comprovada, com versão da origem, soma em centavos e regra explícita para saldo sem apropriação, arredondamento, item movido/removido e mudança da baseline.
- O mesmo valor aparece como detalhe no serviço e agregado no ancestral; não criar fatos separados para pais e filhos. Apropriação pendente permanece explícita, sem alocação automática ao item mais parecido.
- UX: abrir a distribuição a partir do lançamento de origem; mostrar obra, documento, caminho completo da etapa/serviço, valor a distribuir e saldo. Reutilizar seleção, busca e tabela compartilhadas; no celular, organizar em sequência vertical, preservando o nome completo e o valor. A confirmação deve mostrar como ficou a distribuição e permitir voltar ao recorte anterior.
- Falha, período fechado, destino inválido, falta de permissão ou conflito de versão conservam a edição e explicam a resolução. Reenvio não duplica a apropriação. A gravação precisa conferir o escopo e a origem no servidor.

Aceite/DRE: total reconhecido da obra e caixa iguais antes/depois; apenas a distribuição muda. Conferir centavos, não sobreposição pai/filho, isolamento de empresa/obra, legado sem destino, 403 e concorrência. Revisar ajuda de Custos por etapa, Compras e Financeiro conforme as telas efetivamente alteradas.

### D2 — retenções tributárias distintas de garantia

Ponto de partida: [withholdings.js](../src/domains/terceirizados/withholdings.js) calcula ISS/INSS de terceiros; [technical-retention-commands.js](../src/domains/financeiro/technical-retention-commands.js) trata garantia técnica; o faturamento de clientes registra retenção informada. Inventariar a cobertura de cada origem e seus consumidores antes de generalizar o modelo.

- Confirmar quais documentos e tributos entram no primeiro recorte, quem retém/recolhe, vencimentos, classificação, estorno e evidência de quitação. Não presumir alíquota, obrigação ou enquadramento legal a partir da referência da Vobi.
- Reutilizar bruto, líquido, vencimento, beneficiário e retenções da origem. Se houver obrigação de recolhimento separada, vinculá-la ao documento e tributo com identidade própria/idempotência; nenhuma obrigação ou baixa automática por mera leitura de anexo.
- UX: resumo com bruto, tributos retidos, garantia quando existir e líquido, com termos distintos. Exibir situação e destino do recolhimento, acesso à origem e motivo de divergência. Dados opcionais ficam em seção progressiva; valores, erros e próximos passos permanecem visíveis. Não juntar retenção tributária e garantia em um campo genérico.
- Preparar casos sintéticos com resultados aprovados pelo responsável contábil para pagamento, recebimento, recolhimento, cancelamento e estorno. A soma dos componentes precisa fechar, sem confundir título pendente com dinheiro movimentado.

Aceite/DRE: preservar o reconhecimento do fato original segundo a regra confirmada; a liquidação/recolhimento não cria uma segunda despesa do mesmo fato. Receita bruta, dedução, crédito tributário e saída de caixa exigem classificação explícita; não decidir seu efeito por uma simples subtração visual. Se mudar cálculo da DRE, atualizar a versão de projeção e validar consumidores conforme `AGENTS.md`.

**01/12/2026.** Primeiro piloto concluído para conferência com a Contabilidade, com notas de fornecedores e retenção já informada. Os 48 testes existentes passaram. O diagnóstico reproduziu saldo divergente após a quitação do fornecedor e aceitação de um pagamento sintético com líquido zero. O custo original permaneceu igual no DRE e na projeção. O tratamento do valor retido permanece em definição. [Validação e cenários de aceite](VALIDACAO-VOBI-D2-20261201.md).

**Correção local de 01/12/2026.** Líquido zero preservado da nota até a fila e o comando de pagamento. Aprovados 277 testes direcionados, `validate:local` e quatro cenários de navegador. A classificação do retido, a liquidação e a diferença entre o cartão e o indicador no caso parcial seguem abertas. [Evidências da correção](VALIDACAO-VOBI-D2-20261201.md#correção-local-do-líquido-zero).

**Indicador e memorial, 01/12/2026.** O saldo das notas na fila, o indicador **Autorizado a pagar** e seu memorial passaram a coincidir no recorte de obra. O razão, o caixa e o DRE mantiveram os resultados anteriores no cenário sintético. A classificação do valor retido, seu recolhimento e seu estorno aguardam definição da Contabilidade. [Evidências da rodada](VALIDACAO-VOBI-D2-20261201.md#indicador-e-memorial-de-pagamentos).

### D3 — concluir a continuidade das medições existentes

Ponto de partida: [MedicaoEvolucao.jsx](../src/domains/medicoes/components/MedicaoEvolucao.jsx), [workflows.js](../src/domains/financeiro/workflows.js), [ClientBillingTrace.jsx](../src/domains/medicoes/components/ClientBillingTrace.jsx) e [client-measurement-bank.js](../src/domains/financeiro/client-measurement-bank.js). O fluxo de gerar faturamento já existe; não criar outro cadastro paralelo.

- Explicitar os vínculos entre boletim, versão contratual/orçamentária, faturamento, documento fiscal, recebimento e movimento conciliado. Usar IDs e recibos existentes; vínculos desconhecidos ficam para conferência.
- UX: oferecer a próxima ação permitida junto à medição e consulta da trilha na mesma ficha. Preparar dados conhecidos na prévia; pedir somente o que falta. Faturamento gerado, recebimento parcial, saldo pendente e conciliação são situações distintas. Retornar à origem restaura obra, competência, busca, seleção e rolagem quando suportada pelo padrão existente.
- Impedir duplicação por clique repetido/resposta perdida, faturamento de origem inválida ou alteração indevida de versão aprovada. Verificar cancelamento, estorno, vínculo divergente e períodos fechados no servidor.

Aceite/DRE: testar medição/faturamento e recebimento espelhados com o mesmo cenário e valor esperado no motor e projeção do servidor. Recebimento altera caixa e liquidação; não reconhecer novamente receita já registrada pelo evento de origem. D2 participa quando retenções afetarem o mesmo cenário. Ajuda explica os controles reais e as diferenças entre medir, faturar e receber.

**01/12/2026.** Primeiro recorte implementado localmente, do boletim aprovado à baixa integral, com valores sintéticos e sem retenções. **Ver cobrança** abre a parcela vinculada e preserva o retorno à obra. O faturamento foi reconhecido uma vez e as baixas alteraram caixa e saldo a receber. A conciliação bancária fica para a próxima rodada da D3 e a D2 aguarda a Contabilidade. [Evidências e resultados](VALIDACAO-VOBI-D3-20261201.md).

**Conciliação, 01/12/2026.** A vinculação de uma baixa existente preservou a receita, o caixa e o saldo. O crédito novo baixou somente o saldo restante. A retentativa com a mesma chave e o reuso de movimento ou baixa vinculada foram conferidos. Classificar como nova entrada o crédito de uma baixa ainda não vinculada reproduziu duplicação no caixa. O aceite da D3 fica aberto para esse caminho. A D2 permanece aguardando a Contabilidade. [Evidências da conciliação](VALIDACAO-VOBI-D3-20261201.md#conciliação-bancária-sem-retenções).

**Proteção contra baixa duplicada, 01/12/2026.** A baixa direta e o rateio deixam pendente a entrada da parcela enquanto houver recebimento ativo por conferir. O operador seleciona a baixa existente em **Comparar e buscar**. O segundo crédito legítimo é registrado após a conferência, sem novo reconhecimento no DRE. [Correção e verificações](VALIDACAO-VOBI-D3-20261201.md#proteção-contra-baixa-duplicada).

**Aceite local com PostgreSQL, 01/12/2026.** O recorte sem retenções passou em quatro jornadas de importação OFX, bloqueio da baixa duplicada, vinculação e baixa legítima. A repetição do vínculo e do crédito já gravados preservou a revisão e a auditoria. A projeção do DRE gravada no banco coincidiu com o razão e o caixa. D2 segue aguardando a Contabilidade. [Verificação com PostgreSQL](VALIDACAO-VOBI-D3-20261201.md#verificação-com-postgresql).

**Entrega local consolidada, 01/12/2026.** D3 concluída no fluxo sem retenções. O saldo foi movido para a descrição do campo de parcela e o crédito vinculado recebeu o rótulo **Recebimento de medição**. A rodada final aprovou 189 testes, `validate:local` e quatro jornadas de navegador com PostgreSQL local. [Aceite consolidado, DRE, caixa e UI/UX](VALIDACAO-VOBI-D3-20261201.md#entrega-local-consolidada-em-01122026).

### D4 — perfis por ação com negação no servidor

**Concluída localmente em 01/12/2026.** A matriz, a restrição na API e na projeção de leitura e o editor em **Minha equipe** foram validados no recorte das nove ações. Os dois pilotos sem retenções confirmaram permissões por papel, empresa, obra e aba, além de desvinculação, estorno, histórico, DRE, caixa e UI/UX em Preciso e Noite. A revalidação de locações resolveu a divergência do teste de projeção e passou com 268 testes direcionados. [Aceite e evidências](VALIDACAO-VOBI-D4-20261201.md#fechamento-local).

- Inventariar regras de [abas-acesso.js](../src/domains/administracao/abas-acesso.js), [command-role-policy.js](../server/command-role-policy.js) e políticas específicas dos domínios. Preservar empresa/obra, alçadas, perfis protegidos e restrições de registros/períodos aprovados.
- Projetar a transição conservadora dos perfis atuais: nenhum usuário ganha poderes por omissão, ausência de configuração ou acesso direto à API. Cancelar, excluir fisicamente, estornar e aprovar não são sinônimos.
- UX: agrupar por área e ação, com resumo legível dos poderes antes de confirmar; estados herdados e específicos precisam ser explicados. No celular, usar grupos progressivos em vez de comprimir uma matriz larga. Bloqueios mostram motivo sem expor informação sensível.

Aceite: matriz de cenários permitidos/403 por papel, empresa, obra e chamada direta; trilha auditável de mudança de perfil e plano de reversão. Sem mudança da regra de reconhecimento do DRE; o efeito é sobre autorização, não sobre valor. Revisar ajuda da administração e das ações impactadas.

### D5A — composições reutilizáveis com alcance explícito

**Concluída localmente em 01/12/2026.** A seleção de uma versão atual ou histórica compatível altera somente o item escolhido no rascunho. O aprovado, a referência ativa, o DRE realizado e o caixa ficaram preservados. A rodada final passou com 114 testes direcionados, `validate:local` e quatro jornadas em Preciso e Noite. [Aceite e evidências](VALIDACAO-VOBI-D5A-20261201.md).

**Primeiro piloto proposto.** Aproveitar uma composição própria da biblioteca da empresa em um único item de orçamento em rascunho. Usar dados sintéticos e manter um orçamento aprovado que referencia a mesma composição como controle. Antes de salvar, identificar a versão de origem, conferir unidade, coeficientes, preço anterior e novo, e mostrar em qual obra, orçamento e item a composição será aplicada. Conferir a edição em Preciso e Noite, a 390 e 1440 px. Aplicar e repetir a mesma confirmação deve preservar a versão aprovada, os demais orçamentos, o DRE realizado e o caixa.

- Reaproveitar o salvamento de composições já presente em [OrcamentoView.jsx](../src/domains/orcamentos/components/OrcamentoView.jsx). Conferir coeficientes, unidade, custos e identidade da biblioteca, bem como a propagação hoje existente para outros orçamentos.
- UX: distinguir salvar nova composição, revisar existente e aplicar ao orçamento editável. Mostrar alcance/diferenças antes da confirmação. Reutilizar o comparador e a recuperação de edição quando adequados; nenhuma atualização retroativa silenciosa de orçamento aprovado.
- Aceite/DRE: testes de versões, proteção de aprovados, arredondamento e consumidor do custo unitário. Composição e orçamento continuam previsão; nenhuma aplicação à biblioteca registra estoque, compromisso ou custo realizado.

### D5B — documentos a partir das fontes já cadastradas

**Primeiro piloto concluído localmente em 01/12/2026.** O PDF do aprovado preservou a origem dos valores e avisou sobre a data-base ausente. A revalidação cobriu contraste da logomarca, ações de configuração no celular, DRE e caixa, com 104 testes direcionados, `validate:local` e quatro jornadas em Preciso e Noite. [Aceite e evidências](VALIDACAO-VOBI-D5B-20261201.md).

- Inventariar primeiro modelos, variáveis, contratos e exportadores permitidos. Manter a restrição vigente de minuta/emissão PDF/DOCX de Contratos; este planejamento não a libera nem modifica cláusulas protegidas.
- Selecionar um documento já autorizado para o primeiro piloto. Variável aponta a um campo de origem; dado ausente exige preenchimento/revisão explícitos, sem inventar qualificação, identificação pessoal ou valor. Campos personalizados só entram após demonstrar que não existem no cadastro.
- UX: escolher modelo, conferir dados e prévia; falha mantém escolhas. Exibir versão e data da fonte; distinguir rascunho de documento confirmado. Compartilhamento externo e assinatura não fazem parte do piloto.
- Aceite/DRE: fontes consistentes, versões preservadas, identidade/empresa corretas e documento sem efeitos de gravação financeira. Impressão/PDF claros, com fontes e logomarca preparadas pelos exportadores existentes.

### D6 — produtividade móvel por tarefa

**Primeiro piloto concluído localmente em 01/12/2026.** O Diário de Obra retomou o rascunho sem duplicar a foto. A legenda longa coube no celular e o status de rascunho apareceu em todas as páginas dos quatro PDFs. A rodada final cobriu DRE e caixa, 175 testes direcionados, `validate:local` e quatro jornadas em Preciso e Noite. [Aceite e evidências](VALIDACAO-VOBI-D6-20261201.md).

- Primeiro recorte: diário web no celular, reaproveitando [DiarioObraView.jsx](../src/domains/obras/components/DiarioObraView.jsx), dados de obra e anexos existentes. Conferir rascunho, captura de foto, legenda, retomada após interrupção e exportação conjunta já disponível ou sua lacuna antes de criar outro fluxo.
- UX: entrada rápida por atividade/foto, revisão antes de confirmar, progresso e recuperação de falha. Áudio/transcrição fica como extensão com permissão explícita e revisão do texto; nunca substitui silenciosamente informação factual. Não prometer sincronização offline não implementada.
- Filtros de estoque por grupo/categoria/fornecedor, completude da consulta de CNPJ e seleção de medições na exportação entram como recortes independentes após inventário. Cancelamento de parcelas requer primeiro rastrear vínculo, caixa e histórico; não tratar como melhoria meramente visual.
- Aceite/DRE: consulta, câmera, anexos e exportação não lançam custo por conta própria. Diário continua evidência operacional, não prova automática de quantidade executada ou folha. Conferir teclado móvel, área visível, retorno e toque em aparelho real além da emulação. Escopo nativo/Expo ou app Ponto de Obra exige regras específicas e autorização própria.

### D7 — IA como proposta revisável

**Aceite local do primeiro piloto em 01/12/2026.** O Diário validou uma pendência com evidência textual, edição, rejeição e aplicação explícita, com IA simulada. A rodada final aprovou 171 testes direcionados, quatro jornadas em Preciso e Noite e `validate:local`. DRE e caixa mantiveram os valores da amostra. [Consolidação da D7](VALIDACAO-VOBI-D7-20261201.md).

**Primeiro piloto definido.** Reaproveitar Reflexão técnica por IA no Diário de Obra para sugerir uma pendência com evidência do relato, da foto ou da legenda. Usar resposta simulada e conferir revisão, rejeição e aplicação explícita no rascunho, além do DRE e do caixa. [Recorte e aceite do piloto](VALIDACAO-VOBI-D6-20261201.md#primeiro-piloto-da-d7).

- Reutilizar os pontos de leitura de documentos/IA já existentes. Definir um tipo de documento e destino por piloto; mostrar campo extraído, sua evidência e o que exige conferência. Usar IDs confirmados para fornecedor, obra, unidade e pedido.
- UX: distinguir sugestão de valor confirmado; permitir corrigir/rejeitar sem perder o documento. Erro ou indisponibilidade do provedor conserva a entrada manual. Acessibilidade e estados de espera usam o padrão compartilhado, sem outra aparência de módulo.
- Aceite/DRE: nenhum cadastro, vínculo, aprovação, título ou pagamento é criado apenas por semelhança ou pela resposta do modelo. Confirmar no servidor autorização, versão e idempotência. Usar documentos sintéticos e mocks; ativação e envio de dados a provedores dependem de escopo próprio.

### D8 — integrações externas como projetos separados

**Primeiro piloto integrado localmente em 02/12/2026.** Recebimento de extrato sintético por provedor simulado com retentativa sem duplicação, isolamento por empresa e datas brasileiras na prévia. A integração foi validada com 109 testes, quatro jornadas em Preciso e Noite, `validate:local` e orçamento do pacote aprovado. DRE e caixa ficaram iguais na amostra. [Aceite e evidências](VALIDACAO-VOBI-D8-20261202.md).

Open Finance, captura de NFS-e, cobrança por Pix/boleto, WhatsApp, assinatura e notificações externas não são pré-requisitos para D1–D7. Definir problema, serviço/provedor, custo, consentimento, segregação por empresa, credenciais no servidor, limites, auditoria, reprocessamento e cancelamento antes de autorizar uma integração.

Aceite futuro: ambiente de teste do provedor, falhas/repetições, conciliação e isolamento de empresa. Transporte de dado não comprova fato financeiro nem pode duplicar o evento de origem no DRE. Não aumentar limite de parcelas ou gerar cobranças externas sem necessidade operacional confirmada. Esta documentação não ativa, contrata ou publica serviço.

### Critérios comuns e obrigatórios de UI/UX

Todas as etapas obedecem a [AGENTS.md](../AGENTS.md), [DESIGN.md](../DESIGN.md), [padrão de interface](PADRAO-INTERFACE.md) e [regras de UX/UI](REGRAS-UX-UI.md). Consultar `impeccable` e `shadcn` antes de planejar/implementar a superfície; skills Figma, Material 3 e Expo só quando aplicáveis. A referência Vobi não substitui a identidade MARCELL.

1. **Base compartilhada:** reutilizar PageHeader, filtros, DataTable, formulários, diálogos e primitivos existentes; consultar `components.json`. Escala em `foundations.js` e tokens de tipografia/densidade/espaçamento; diferenças de tema em `themeRegistry.js`/receitas comuns. Não criar cores, fontes, tamanhos ou variações genéricas próprias por módulo; não migrar biblioteca/tema como efeito colateral.
2. **Clareza de tarefa:** uma ação principal, ações de risco separadas e confirmadas pelo nome da origem; exclusão no menu de ações. Faixa única de indicadores, no máximo quatro à vista. Cor para desvio com texto/ícone, não para decorar categorias. Estados sem dado e valor zero são distintos.
3. **Leitura:** dinheiro e datas brasileiros; percentuais com vírgula; `contar()` para plural; colunas numéricas alinhadas à direita e algarismos tabulares. Nomes longos precisam de acesso ao texto completo; não cortar valores financeiros nem reduzir a fonte para acomodar a tabela.
4. **Interação:** rótulos associados, foco visível e retorno ao acionador; teclado, zoom/reflow, contraste e toque de pelo menos 44 px no celular. Rolagem interna de tabelas/diálogos sem esconder controles; seletor legível nos dois temas. Respeitar redução de movimento/transparência quando aplicável. Impressão/PDF claros.
5. **Continuidade:** manter obra, competência, filtros, seleção e rascunho ao abrir origem, ajuda ou erro. Carregamento impede reenvio duplicado; falha preserva o formulário e explica como recuperar. Testar vazio, falta de permissão, somente leitura, dado longo, conflito e resposta perdida conforme o fluxo.
6. **Ajuda/manual:** revisar a fonte única `src/features/help/help-content.js`, com finalidade, preparo, passos, resultado e cuidados. Fluxo interno seleciona `useHelpTopic`; botão Ajuda no cabeçalho e manual respeitam acesso. Atualizar a data e gerar `docs/MANUAL_DO_APP.md` na implementação correspondente. Abrir/navegar na ajuda não grava nem navega automaticamente para operação. Mudança técnica sem instrução nova exige justificativa registrada.

### Validação e fechamento de cada entrega futura

- Seguir [VALIDACAO-LOCAL.md](VALIDACAO-LOCAL.md). Identificar revisão e alterações locais, inspecionar comandos/hooks/destinos e preferir cópia isolada com dados sintéticos e mocks. Nunca usar `.env`, segredo ou produção para completar teste; respeitar mudanças concorrentes e preservar evidências.
- Testes dirigidos conforme risco: motor/consumidores; API/403 e isolamento empresa/obra; idempotência/conflitos; persistência e períodos fechados quando envolvidos. Migration exige SQL idempotente, `.down.sql` e execução PGlite; PostgreSQL descartável quando locks/driver/concorrência exigirem, sempre em escopo autorizado e sem aplicar em destino externo.
- Executar `npm run validate:local` (lint, design/manual, arquitetura, tipos e build local) mais testes necessários. O comando não executa os testes. Não usar `npm run build` ou aumentar baselines/limites para liberar a entrega. Se mudar DRE, seguir versão de projeção e testes compartilhados exigidos em `AGENTS.md`; revisão financeira inclui o guardião previsto antes de eventual PR autorizado.
- Navegador real em Preciso e Noite, 1440 px e 390 px: registrar capturas antes/depois e conclusão após todas as asserções, inclusive nenhuma gravação onde a operação é consulta. Crítica Impeccable não pode piorar; achados materiais precisam ser corrigidos no escopo e reconferidos ou a entrega permanece pendente. Lint/design:check e emulação móvel não substituem revisão visual/teclado ou piloto real quando necessário.
- Preservar logs, comandos, horários, códigos de saída, contagens aprovadas/falhas/pulos, hashes de fontes e build servido, fixture sintética e comparação original antes/depois. Vincular evidência à revisão; não somar rodadas sobrepostas nem transformar captura intermediária em prova de conclusão.
- Encerrar cada etapa com o que mudou, impacto no DRE, ajuda/manual, critérios atendidos e pendências. Nenhum registro antigo é aprovação do checkout atual. Commit, push, PR, merge, deploy, ativação de provedor e operação em produção continuam fora do escopo deste planejamento.

### Entrega deste planejamento

Atualização apenas deste roadmap, preservando as seções e evidências de novembro. Não houve mudança de tela, texto operacional, motor, regra financeira, ajuda/manual ou banco. Por isso não foi necessário gerar o manual nem executar suíte/build; a verificação desta alteração é documental, por diff e links locais. O impacto no DRE é inexistente: nenhum dado ou comando operacional foi executado. A próxima etapa proposta é D0, antes de implementar D1.

### Andamento de execução — 01/12/2026

Após o planejamento, o usuário autorizou iniciar e verificar DRE/UI/UX por etapa, escolhendo **valores por serviço com saldo sem apropriação explícito**. O [registro D0/D1](VALIDACAO-VOBI-D0-D1-20261201.md) distingue esta execução do planejamento acima.

- **D0 realizada no recorte de apropriação:** caminho da origem até persistência/projeção conferido e baseline local com 21 testes e capturas anteriores nos dois temas/larguras. Não equivale a inventariar todas as futuras etapas ou validar produção.
- **D1 em piloto isolado, não integrada:** 73 testes dirigidos, validate:local e quatro cenários de navegador aprovados, com DRE/caixa preservados em dados sintéticos. Ajuda/manual foram preparados somente na cópia. Os 11 casos novos não foram somados novamente a rodadas intermediárias.
- **Integração suspensa:** pacote de 1.893.935 bytes gzip excede o teto de 1.891.328; baseline anterior tinha 1.891.257. Limites não foram alterados. UI/UX ainda exige tratar rascunhos ao filtrar/paginar, proximidade do retorno da confirmação, ano na data e extensão do fluxo; consulta por todos os níveis/serviços ainda não está concluída.
- **Próxima ação:** reduzir o pacote, resolver os achados e concluir os critérios de D1, reconferindo o original antes de integrar. D2 e seguintes permanecem não iniciadas. Nenhuma regra fiscal será presumida.

O original recebeu apenas registros documentais e artefatos novos desta rodada. Código funcional permanece na cópia identificada no registro. Sem dados reais, produção, commit, push, merge, PR, deploy ou exclusões por esta tarefa.

Na retomada de 01/12, a cópia recebeu a consulta por etapa, subetapa e serviço e os ajustes de continuidade da edição, data e confirmação. Foram aprovados 74 testes, `validate:local` e quatro cenários de navegador. DRE e caixa permaneceram iguais nos cenários sintéticos. O pacote revisado excedeu o teto em 3.009 bytes gzip, mantendo a integração suspensa. Consulte o [registro das verificações e pendências](VALIDACAO-VOBI-D0-D1-20261201.md#retomada-de-01122026).

Ajuste posterior em 01/12. **D1 integrada localmente** após o pacote atingir 1.890.804 bytes gzip, 524 abaixo do teto, e após 77 testes, `validate:local` e quatro cenários finais de navegador aprovados. DRE e caixa permaneceram iguais na validação sintética. A D2 está em levantamento e depende da definição fiscal/contábil do primeiro recorte. [Aceite local e evidências](VALIDACAO-VOBI-D0-D1-20261201.md#integração-local-da-d1--01122026).
