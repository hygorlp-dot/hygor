# Revisão ampliada do financeiro Vobi e oportunidades para o MARCELL

Data: 30/10/2026. Status: revisão ampliada com nova navegação autenticada nas áreas disponíveis, inspeção de formulários sem gravação e verificações de layout em 1440 e 390 px. Recursos Premium e cálculos sem dados têm limites registrados abaixo.

## Método e limites

O usuário autorizou leitura e controle do navegador. Após a confirmação “pronto”, a sessão autenticada ficou acessível à ferramenta de navegação e a revisão foi retomada nas telas reais. O bloqueio de acesso descrito na versão preliminar deste documento foi resolvido. Não houve extração de sessão, cookies ou senhas.

Foram usados os critérios da skill Impeccable em modo Operate, Data Dashboard Design e composição de interface da skill shadcn. Trata-se de avaliação de produto e usabilidade com cobertura por módulo, não da execução formal do comando `impeccable critique`. Não houve pontuação heurística formal, detector no site da Vobi, medição de contraste, velocidade ou acessibilidade certificada.

Evidências: navegação autenticada em 29 e 30/10; documentação oficial consultada em 30/10; código das quatro etapas locais do MARCELL; capturas locais com dados fictícios. As observações atuais estão discriminadas no registro de navegação abaixo. Fotos da documentação podem mostrar versões anteriores do produto. Integrações, testes Premium, emissão e pagamentos não foram ativados. Dados particulares dos registros consultados foram omitidos deste relatório.

Nenhuma implementação, transação, compartilhamento, publicação ou alteração de configuração da Vobi faz parte desta revisão.

## Diagnóstico

A Vobi oferece boas referências de encadeamento entre parcela, situação, detalhe e documento. Sua documentação também explicita bases de data e diferenças entre pago e conciliado. O MARCELL já recebeu a infraestrutura das quatro etapas, mas ainda precisa consolidar a experiência visual e reduzir a quantidade de decisões e explicações antes da tarefa principal.

O próximo ciclo deve priorizar layout operacional e continuidade de contexto. Mais cartões, gráficos ou abas, por si, não resolvem o esforço de trabalho.

## Cobertura por área

| Área | Evidência disponível da Vobi | Oportunidade recomendada no MARCELL |
|---|---|---|
| Resumo | Observação anterior e guia atual: indicadores de parcelas e vencimentos, acesso aos detalhes | Prioridade do dia, próximo risco de caixa e fila de trabalho no primeiro bloco; separar resultado de liquidez |
| Receitas | Documentação: lista de parcelas, situações, datas, anexos e detalhe | Consolidar contas a receber com medições, recebimentos parciais, inadimplência e acesso ao documento, preservando origem única |
| Despesas | Observação anterior e documentação: filtros, parcelas, formulário progressivo e anexos | Lista compacta, vencimento e saldo residual visíveis; detalhes secundários por expansão |
| Pagamentos do cliente | Documentação distingue pagamento para a empresa e para fornecedor | Tornar explícitos pagador, beneficiário e conta movimentada; pagamento direto não vira caixa da empresa |
| Parcelamento | Documentação descreve divisão e edição de datas | Prévia das parcelas antes de confirmar, soma conferida, calendário e sinalização de divergências |
| Recorrências | Documentação: frequência, quantidade, edição de uma ocorrência ou próximas | Tratar série e ocorrência separadamente; mudanças futuras não reescrevem registros liquidados |
| Contas bancárias | Observação anterior e documentação: contas, saldos, pendências e conexão | Distinguir conta real, caixa e informação gerencial; mostrar data de atualização e cobertura do saldo |
| Extratos | Observação anterior e guia: movimentos, filtros e situação de conciliação | Agrupar por dia, abrir origem, manter conta e posição da fila ao voltar |
| Conciliação | Observação anterior: banco e candidato lado a lado | Evidências comparáveis, divergências visíveis, confiança explicada e confirmação com saldo residual |
| Transferências | Documentação: origem/destino, valor, data e efeito interno neutro | Consultar os dois lados do vínculo e detectar lado ausente, sem criar receita/despesa operacional |
| Open Finance | Documentação: sincronização ao longo do dia, sem garantia de tempo real | Painel de atualização, falha, última importação e duplicidades; integração é um projeto distinto da interface |
| Documentos e XML | Documentação: importar antes ou após lançamento; vincular documento existente | Documento ao lado dos campos editáveis; comparar dados extraídos com dados confirmados; não duplicar obrigação |
| NF-e recebidas | Documentação: vincular à despesa existente ou criar | Tornar a escolha e as evidências de duplicidade explícitas antes da criação |
| NFS-e emitidas | Documentação: revisão, processamento, sucesso/erro e arquivos | Estados assíncronos claros e recuperação de falhas; demanda validação fiscal e de integrações antes de implementação |
| Recibos | Documentação: ligação com parcelas e preservação dos documentos emitidos | Comprovantes e recibos rastreáveis por liquidação, com versão e histórico; avaliar o que o ERP já emite |
| Categorias | Documentação: hierarquia e ligação ao DRE | Categoria → grupo do DRE visível; procurar por sinônimos e mostrar itens sem classificação |
| DRE | Observação anterior e documentação: competência e grupos | Manter memorial, qualidade/cobertura dos dados e indicação de período fechado; não copiar regra contábil por aparência |
| Fluxo de caixa | Observação anterior e documentação: diário/mensal e previsto/realizado | Saldo inicial identificado por fonte e data; cenário separado do realizado; contas selecionáveis |
| Orçamento por etapa | Documentação: custo/preço, apropriação e origens | Preservar custo sem BDI, separar físico/incorrido/pago e manter Sem apropriação explícito |
| Relatórios gerais | Documentação: categorias, centros, clientes e fornecedores | Central de relatórios com pergunta, base de data e definição do indicador antes do gráfico |
| Importação | Documentação alerta para correspondência de nomes e preenchimento de data de pagamento | Prévia, mapeamento de cadastros, erros por linha e reprocessamento sem duplicidade |
| Exportação e portal | Documentação: exportação e compartilhamento configurável | Exportar escopo, base temporal e data de atualização; conferir o conteúdo disponibilizado ao cliente |
| Fechamento | Não foi verificado processo equivalente completo na Vobi | Evoluir checklist próprio sem presumir equivalência: cobertura, pendências, responsáveis e evidência do fechamento |

## Avaliação do layout

### O que aproveitar da Vobi

- Abas de situação com valor e quantidade, que conduzem à lista correspondente.
- Separação entre lançamento completo e parcela operacional.
- Formulário com informações adicionais progressivas.
- Detalhe contextual da parcela e relações com documentos.
- Escolha explícita da base temporal antes de analisar valores.

### O que não reproduzir automaticamente

- Na navegação atual, o gráfico de despesas antecede a tabela. Para trabalho diário, a fila merece precedência.
- No Resumo a 390 px, a página ficou longa e manteve listas com rolagem própria. Contas podem começar recolhidas em um resumo compacto, com prioridades no início.
- Ações somente em menus de três pontos exigem descoberta. A ação principal da tarefa deve permanecer visível; opções secundárias podem ficar no menu.
- Palavras como receita, pagamento, realizado e resultado exigem definição contextual. O MARCELL deve preservar seus conceitos canônicos, mesmo que a concorrente use outros rótulos.

O registro abaixo separa o que foi observado novamente daquilo que permanece apoiado em documentação ou inspeção anterior. Não houve medição de tempo de tarefa nem avaliação formal de acessibilidade.

### Problemas visíveis no MARCELL local

Nas capturas consultadas, gráficos de receita/custo e quinzena aparecem antes da previsão diária. A pessoa precisa passar por blocos analíticos para chegar ao próximo vencimento. Na central documental móvel, filtros e explicações ocupam grande parte da tela antes do registro. A navegação horizontal também esconde áreas fora da largura inicial, e o chat flutuante disputa espaço com controles.

São problemas de hierarquia e disposição. As quatro etapas podem funcionar corretamente e ainda exigir muita rolagem e descoberta.

## Direção recomendada de interface

**Estrutura superior:** título curto, contexto visível e uma ação principal. Obra, período e base temporal devem ficar juntos; exceções de escopo ficam próximas ao indicador afetado.

**Corpo operacional:** uma faixa compacta de prioridades, filtros ativos em chips e a lista logo abaixo. Gráficos analíticos podem ficar em uma seção expansível. Não ocultar o único filtro necessário dentro de configuração distante.

**Navegação:** experimentar uma organização em quatro grupos — Rotina, Caixa e bancos, Documentos, Resultados e fechamento — antes de adicionar novas abas. Usar componentes existentes, preservando rotas e permissões. A quantidade final de grupos deve ser validada com tarefas reais.

**Tabelas:** cabeçalho e primeira coluna fixos quando a matriz for larga; valores à direita com dígitos tabulares; largura controlada para descrições; ordenação e saldo residual claros. No celular, oferecer resumo por registro ou escolha de colunas, com rolagem interna identificável quando necessária.

**Detalhes:** resumo humano no início; abas ou expansões para documentos, liquidações, rateios e histórico. Campos técnicos e identificadores ficam no nível avançado. Memoriais extensos precisam de busca, paginação ou agrupamento, sem perder a soma e a origem.

**Formulários:** agrupar identificação, datas, valores, apropriação e documentos. Prévia dos efeitos antes da confirmação. Erros junto ao campo e preservação do preenchimento. Evitar abrir vários modais encadeados.

**Tipografia e cor:** manter a identidade MARCELL; escala tipográfica contida para operação, sem títulos decorativos. Cor semântica com texto/ícone para situação; seleção de navegação não deve competir visualmente com alerta financeiro.

**Estados:** carregamento que preserve a estrutura, vazio com próximo passo, erro com recuperação e desatualização identificada. Não confundir “zero”, “sem dados” e “não disponível”.

## Melhorias prioritárias após as quatro etapas

| Prioridade | Entrega | Critério de aceite |
|---|---|---|
| P1 | Reorganizar primeira tela e reduzir texto antes da fila | Em tarefas representativas, localizar o próximo item e sua ação sem atravessar gráficos; testar 390 e 1440px |
| P1 | Contexto e consultas salvas | Preservar obra, conta, período, base temporal, busca e ordenação ao abrir detalhe e voltar |
| P1 | Consolidar a rotina de receber | Ver saldo parcial, vencidos, datas e origem sem duplicar medições ou receitas |
| P1 | Conferência com documento e formulário próximos | Comparar original com valores/datas e conferir vínculo existente antes de salvar |
| P1 | Evoluir referência do saldo de caixa | Fonte, conta, data e cobertura do saldo inicial claramente identificadas; hipótese manual continua marcada |
| P1 | Simplificar memorial | Dados principais no topo, documento acessível e histórico separado dos metadados técnicos |
| P2 | Recorrências e parcelamentos com ciclo completo | Prévia conferida; distinguir alteração de uma ocorrência e próximas; preservar liquidações |
| P2 | Importação guiada e recuperação | Simular antes de gravar; mapear cadastros; reprocessar sem duplicar; devolver erros por linha |
| P2 | Central de relatórios e exportações coerentes | Pergunta, fonte e base temporal claros; lista e arquivo reproduzem o mesmo recorte |
| P2 | Apropriação assistida e saldo físico para concluir | Explicar vínculos e cobertura; estimativa manual versionada e identificada como projeção |
| P3 | Novas integrações bancárias/fiscais e automações | Medir volume/benefício, definir permissões, estados e recuperação antes de contratar ou implementar |

P1 representa prioridade de produto nesta revisão; não implica urgência contábil ou defeito de integridade comprovado. Esforço e prazo exigem decomposição técnica posterior.

## Registro da nova navegação autenticada — 30/10

A tabela de cobertura anterior reúne observações históricas e documentação. Este registro atualiza a evidência prática por área, sem reproduzir nomes de clientes, valores, contas ou notas particulares.

| Área revisitada | Evidência observada nesta rodada | Implicação para o MARCELL |
|---|---|---|
| Resumo | Contas, indicadores de receitas/despesas, balanço e listas de próximos movimentos. As listas incluíam vencimentos antigos mesmo com ano corrente selecionado | Separar Vencidos, Hoje e Futuros e explicitar quais blocos seguem o período. A observação indica ambiguidade de escopo, não prova erro de soma |
| Despesas | Abas com valor e quantidade; filtros por fornecedor, conta, projeto, categoria, nota, situação e outros; escolha de base de data; gráfico antes da tabela | Filtros ativos visíveis, lista operacional no início e análise recolhível |
| Formulário de despesa | Competência, projeto, fornecedor, categoria, conta, centro de custo, itens, documentos e área progressiva de parcelamento/recorrência | Mostrar o essencial primeiro, sem separar documento de conferência |
| Recorrência | Frequência, intervalo, quantidade, vencimento e data da última ocorrência. Ao sair após selecionar recorrência, houve proteção de alterações não salvas | Prévia da série e proteção de preenchimento; texto de descarte deve explicar o efeito concreto. Foi descartado somente o estado não salvo criado durante a inspeção |
| Pagamentos do cliente | Lista distingue total, pago e em aberto. Entrada manual distingue pagamento para o negócio ou fornecedor. Formulário oferece Salvar rascunho e Revisar e criar | Explicitar pagador, beneficiário e efeito na conta; revisão anterior à confirmação |
| Receitas e importação | Lista por situação; exportações PDF/CSV/Excel; assistente orienta modelo e informa que cada linha cria um lançamento e que parcelas não são importadas nesse fluxo | Antes de gravar, prever validação e prevenção de duplicidade. Etapas posteriores ao upload não foram avaliadas |
| Transferências | Formulário com empresa, conta de origem, destino, valor, data, descrição e anexo | Mostrar origem → destino e vínculo entre as duas movimentações; explicar neutralidade na visão consolidada |
| Contas | Cadastro e assistente distinguem conexão automática e importação manual | Exibir origem, cobertura e atualização do saldo. Nenhum consentimento bancário foi iniciado |
| Extratos | Seleção de contas, situação de conciliação, agrupamento por dia e saldo diário; acesso à fila pendente | Preservar contexto de conta e data; distinguir pago de conciliado |
| Conciliação | Extrato e candidato lado a lado, data/valor/contraparte e última importação. Uma sugestão tinha data e valor coincidentes, mas nomes diferentes no banco e fornecedor | Destacar evidências coincidentes e divergentes. Nome diferente pode ter justificativa: não foi classificado como conciliação errada. Nenhum item foi conciliado |
| DRE | Matriz anual com meses e total; filtros por projeto/centro de custo; exportação. A 390 px, tabela larga com rolagem própria e primeira coluna fixa | Preservar identidade da linha ao rolar e manter memorial. O comportamento de abertura de cada célula não foi revalidado nesta rodada |
| Fluxo diário | Gráfico, receitas, despesas e saldo por dia; indicação de Hoje; seleção de conta | Mostrar saldo inicial e fonte junto da previsão e distinguir realizado de cenário |
| Fluxo mensal | Comparação Previsto e realizado ou Realizado, categorias, Não categorizado, resultado, transferências e saldo final | Explicar bases de cálculo e destacar lacunas de classificação; evitar matriz excessiva como primeira tela no celular |
| Resultados | Resultados gerais com descrição, valor, cliente/fornecedor, projeto e data de pagamento; consolidado por projeto com receitas/despesas/resultado; previsto por projeto com valores previstos | Relatórios com pergunta e base temporal explícitas; aprofundar mantendo o recorte |
| Outros relatórios | Conteúdo carregado em iframe: Clientes, Fornecedores, Categorias e Centros de custo; competência/vencimento/pagamento; situação das parcelas; detalhamento por categoria/projeto/centro | Contexto completo antes de Buscar e contexto idêntico na exportação. Não confundir atraso do iframe com ausência da função |
| Categorias | Hierarquia numerada e coluna Grupo do DRE, incluindo opção Não mostrar no DRE | Mostrar impacto de classificação no resultado e distinguir exclusão intencional de ausência de classificação. Nenhuma configuração foi alterada |
| Financeiro de obra | Abas Resumo, Pagamentos do cliente, Receitas, Despesas, Resultados e Orçado x Realizado. Na obra consultada, o relatório exibiu estado vazio orientando orçamento e pagamentos | Aproveitar orientação contextual; cálculos e detalhamento por etapa com orçamento preenchido continuam sem validação prática nesta rodada |
| Central de lançamentos, NF-e e NFS-e | Acesso apresentou oferta Premium, sem acesso à interface operacional desses recursos | Referência funcional apoiada na documentação; não atribuir ao produto comportamento que não foi acessível no plano |

### Layout responsivo e confiança

- Resumo em 1440 × 1000: listas de contas e próximos movimentos com rolagens internas, além da rolagem da área principal. Evitar repetir essa multiplicidade no MARCELL.
- Resumo em 390 × 844: largura externa permaneceu em 390 px; a área principal tinha aproximadamente 8.065 px de conteúdo e duas listas internas de 300 px de altura. É uma amostra de layout, não um teste de velocidade. Prioridades no topo e contas recolhíveis reduzem a navegação necessária.
- Despesas a 390 px: sem transbordamento horizontal externo; uma região interna media 382 px para conteúdo de 583 px. Oferecer estados e ações essenciais sem depender de descobrir rolagem lateral.
- DRE a 390 px: sem transbordamento externo; tabela de aproximadamente 1.834 px em região de 372 px e primeira coluna com posição sticky. Essa preservação de identidade da linha é uma boa referência para as matrizes do MARCELL.
- Dados e carregamentos foram aguardados antes das conclusões; zeros provisórios não foram classificados como ausência de dados. Falhas de captura de screenshot não foram tratadas como defeitos do produto.

### Próximo ciclo proposto para o MARCELL

1. Reorganizar o primeiro bloco: contexto compacto, Hoje, vencidos e risco de caixa; listas antes de gráficos; contas e análise recolhíveis.
2. Preservar obra, conta, período, base de data, busca e posição ao abrir e voltar do memorial; mostrar filtros ativos e oferecer consultas salvas.
3. Tornar o memorial mais legível: identificação e saldo residual no topo, obra e documento acessíveis, datas nomeadas e histórico separado. Na conciliação, diferenças entre banco e lançamento ao lado da confirmação.
4. Aproximar documento e formulário na conferência e explicitar quem paga, quem recebe e qual conta é afetada.
5. Evoluir prévias de recorrência/importação, cobertura do saldo e relatórios com fontes e itens sem apropriação visíveis.

As quatro etapas locais já fornecem fila Hoje, previsão, filas de divergência, central documental, pendências e integração de custos. Esta proposta é uma evolução de hierarquia, continuidade e explicação dos dados; não presume que cada recomendação seja uma funcionalidade ausente.

### Limites remanescentes

Não foi realizada auditoria formal de acessibilidade, contraste medido, teclado completo, desempenho ou teste móvel de todas as telas. Não foram exercitados gravação, baixas, emissão, importação efetiva, exclusão, portal do cliente, alteração de categorias, fechamento, consentimento Open Finance nem funções bloqueadas pelo plano. A amostra de obra não tinha orçamento preenchido para validar o Orçado x Realizado. Não há conclusão de equivalência integral entre Vobi e MARCELL ou de integridade contábil de qualquer sistema. A revisão atual conclui o benchmark disponível e registra essas lacunas para validações específicas, sem exigir operações em produção para produzir evidência.

## Fontes oficiais consultadas

- [Índice financeiro](https://ajuda.vobi.com.br/pt-br/collections/3638007-gestao-financeira)
- [Resumo](https://ajuda.vobi.com.br/pt-br/articles/6570997-como-ler-o-resumo-da-gestao-financeira-da-vobi)
- [Despesas](https://ajuda.vobi.com.br/pt-br/articles/6571050-como-gerenciar-as-despesas-da-sua-empresa)
- [Receitas](https://ajuda.vobi.com.br/pt-br/articles/6571040-como-criar-e-acompanhar-receitas)
- [Pagamentos do cliente](https://ajuda.vobi.com.br/pt-br/articles/7160194-gerencie-os-pagamentos-do-seu-cliente-de-forma-facil-e-intuitiva-com-a-vobi)
- [Recorrências](https://ajuda.vobi.com.br/pt-br/articles/7866335-como-cadastrar-despesas-e-receitas-recorrentes-na-vobi)
- [Transferências](https://ajuda.vobi.com.br/pt-br/articles/8475014-gerencie-transferencias-entre-suas-contas-com-a-plataforma-vobi)
- [Open Finance](https://ajuda.vobi.com.br/pt-br/articles/11542519-integracao-automatica-via-open-finance)
- [NF-e recebidas](https://ajuda.vobi.com.br/pt-br/articles/11062867-busca-automatica-de-nf-e-na-vobi)
- [XML](https://ajuda.vobi.com.br/pt-br/articles/9431811-importacao-manual-de-notas-fiscais-via-xml)
- [Importação financeira](https://ajuda.vobi.com.br/pt-br/articles/7997797-importacao-de-financeiro-na-vobi)
- [NFS-e](https://ajuda.vobi.com.br/pt-br/articles/11062826-como-utilizar-a-emissao-de-nfs-e-na-vobi)
- [Recibos](https://ajuda.vobi.com.br/pt-br/articles/9801678-como-emitir-recibos)
- [Categorias](https://ajuda.vobi.com.br/pt-br/articles/9641530-gerenciando-o-plano-de-categorias-financeiras)
- [Relatórios](https://ajuda.vobi.com.br/pt-br/articles/6682929-garanta-o-controle-financeiro-do-seu-negocio-com-os-relatorios-da-vobi)
- [Orçado × realizado](https://ajuda.vobi.com.br/pt-br/articles/8837723-como-utilizar-o-relatorio-orcado-x-realizado-para-o-sucesso-de-suas-obras)

Recursos documentados podem depender de plano e configuração. Nenhuma estatística comercial de produtividade foi tratada como resultado medido.
