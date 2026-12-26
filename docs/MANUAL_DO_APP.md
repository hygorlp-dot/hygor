# Manual de uso do app MARCELL

Revisão do conteúdo: 25/12/2026.

Este guia explica o uso das telas em linguagem simples. No aplicativo, clique em **Ajuda**, no cabeçalho, para ler o fluxo da página aberta. Em **Manual completo**, pesquise uma tarefa ou tela. As áreas exibidas no aplicativo respeitam seu perfil de acesso.

Conteúdo gerado de `src/features/help/help-content.js`, a mesma fonte da ajuda no aplicativo. Atualize essa fonte e execute `npm run manual:generate`; não edite este arquivo diretamente.

## Primeiros passos

1. Entre com sua conta individual. Se não conseguir acessar, procure o administrador.
2. Escolha a área de trabalho e confirme a obra e o período.
3. Clique em Ajuda e leia o que preparar e a sequência de ações.
4. Depois de uma alteração, confira a mensagem da ação, o indicador de salvamento e o registro de destino.
5. Se não encontrar um registro, confira a busca, os filtros e o seu acesso.

## Fluxos que atravessam várias telas

- Obra: cadastro → orçamento → planejamento → acompanhamento da execução e documentos.
- Compra: necessidade → solicitação/cotação → pedido → recebimento físico e entrada no estoque. Aprovação, documento fiscal e pagamento têm situações próprias e podem ocorrer em outra ordem; pendências geram avisos, sem impedir o avanço manual.
- Financeiro: conferir documento, obrigação e pagamentos anteriores → registrar a quitação real → acompanhar pendências e conciliar o movimento bancário, quando aplicável. Pagar não aprova a conferência fiscal.
- Comercial: contato → oportunidade → proposta → negociação → contrato. Confira os requisitos antes de abrir a execução.
- Equipe: cadastro e lotação → captura ou registro autorizado do ponto → conferência do período → revisão da folha.

## Índice das telas

- [Financeiro · Previsões gerenciais](#guia-fin_previsoes)
- [Previsões · Relatório para diretoria](#guia-fin_previsoes_executive)
- [Previsões · Indicadores da obra](#guia-fin_previsoes_kpis)
- [Previsões · Caixa de 13 semanas](#guia-fin_previsoes_cash)
- [Previsões · Custo final por obra](#guia-fin_previsoes_cost)
- [Previsões · Mão de obra](#guia-fin_previsoes_labor)
- [Ponto diário · Pessoal de obra](#guia-ponto_obras)
- [Ponto diário · Administrativo](#guia-ponto_central)
- [Gestão do ponto · Pessoal de obra](#guia-ponto_geral_obras)
- [Gestão do ponto · Administrativo](#guia-ponto_geral_central)
- [Folha · Pessoal de obra](#guia-folha_obras)
- [Folha · Administrativo](#guia-folha_central)
- [Dashboard](#guia-home)
- [Modo TV](#guia-tv)
- [Comunicação](#guia-chat)
- [Minhas aprovações](#guia-aprov_pend)
- [Central do administrador](#guia-admin_central)
- [Obras](#guia-obras)
- [Visão geral da obra](#guia-obra_geral)
- [Orçamento](#guia-orc)
- [Planejamento](#guia-plan)
- [Marcos e Curva A](#guia-plan_suprimentos)
- [Projetos](#guia-projetos)
- [Diário de obra](#guia-rdo)
- [Conferência](#guia-conferencia)
- [Avanço físico](#guia-med)
- [Estoque](#guia-est)
- [Compras](#guia-cmp)
- [Compras · Solicitar](#guia-cmp_solicitacoes)
- [Compras · Entrada assistida](#guia-cmp_mensagem)
- [Compras · Cotar](#guia-cmp_cotacoes)
- [Compras · Aprovações](#guia-cmp_aprovacoes)
- [Compras · Pedidos](#guia-cmp_pedidos)
- [Compras · Receber](#guia-cmp_recebimentos)
- [Fornecedores](#guia-fornecedores)
- [Curva e preços](#guia-suprimentos)
- [Ponto por obra](#guia-ponto)
- [Gestão do ponto](#guia-ponto_geral)
- [Ponto eletrônico (app)](#guia-ponto_app)
- [Equipes](#guia-equipe)
- [Equipes · Consulta do funcionário](#guia-equipe_ficha)
- [Equipe nas Obras](#guia-equipe_obras)
- [Terceirizados](#guia-terc)
- [Folha · Prontuário documental](#guia-folha_prontuario)
- [Folha · Pendências do RH](#guia-folha_pendencias)
- [Folha](#guia-folha)
- [Rescisão](#guia-resc)
- [Indicadores de RH](#guia-rh_indic)
- [DRE empresa](#guia-dre_emp)
- [DRE obras](#guia-dre)
- [Gestão financeira](#guia-fin)
- [Financeiro · Hoje](#guia-fin_hoje)
- [Financeiro · Documentos](#guia-fin_documentos)
- [Financeiro · Conferência fiscal](#guia-fin_fiscal)
- [Financeiro · Pagamentos](#guia-fin_pagamentos)
- [Financeiro · Caixa](#guia-fin_caixa)
- [Financeiro · Fechamento](#guia-fin_fechamento)
- [Financeiro · Visão financeira](#guia-fin_visao)
- [Financeiro · Custos por etapa](#guia-fin_etapas)
- [Financeiro · Vínculo de contratos à previsão](#guia-fin_vinculos)
- [Financeiro · Relatórios financeiros](#guia-fin_relatorios)
- [Financeiro · Administrativo](#guia-fin_administrativo)
- [Financeiro · Homologação](#guia-fin_homologacao)
- [Financeiro · Modo IA](#guia-fin_ia)
- [Conciliação](#guia-conc)
- [Medições a faturar](#guia-medicoes)
- [Caixa da obra](#guia-caixa)
- [Relatórios](#guia-relat)
- [Equipamentos](#guia-equip)
- [Locação de equipamentos](#guia-equip_fin)
- [Patrimônio da empresa](#guia-patrimonio)
- [Cadastros](#guia-cad)
- [IA](#guia-ia)
- [Integração de IA](#guia-ia_config)
- [Minha equipe · Restrições por ação](#guia-config_perfis_acoes)
- [Minha equipe · Ações liberadas](#guia-config_acoes_liberadas)
- [Central do administrador · Minha equipe](#guia-config_membros)
- [Financeiro · Relatório completo por obra](#guia-fin_relatorios_obra)
- [Ajustes](#guia-config)
- [Ajustes · Preferências pessoais](#guia-config_preferencias)
- [Ajustes · Dados da empresa](#guia-config_empresa)
- [Ajustes · Tributação](#guia-config_tributacao)
- [Ajustes · Liberações do ponto](#guia-config_liberacoes)
- [Ajustes · Feriados](#guia-config_feriados)
- [Ajustes · Backup](#guia-config_backup)
- [Arquivo de obras e pessoas](#guia-obsoletos)
- [FVS / FVM](#guia-obra_qualidade)
- [Segurança da obra](#guia-obra_seguranca)
- [Portal do cliente](#guia-obra_portal)
- [Dashboard comercial](#guia-com_dash)
- [Comercial da empresa](#guia-com_workspace)
- [Venda de imóveis](#guia-com_real_estate)
- [Pipeline](#guia-com_pipeline)
- [Relacionamentos](#guia-com_relationships)
- [Propostas e contratos](#guia-com_deals)
- [Gestão comercial](#guia-com_management)
- [Indicações](#guia-com_indicacoes)
- [Leads](#guia-com_leads)
- [Funil](#guia-com_funil)
- [Jornada](#guia-com_jornada)
- [Agenda](#guia-com_agenda)
- [Reuniões](#guia-com_reunioes)
- [Tarefas comerciais](#guia-com_tarefas)
- [Propostas](#guia-com_propostas)
- [Negociações](#guia-com_negociacoes)
- [Comercial · Contratos](#guia-com_contratos)
- [Clientes](#guia-com_clientes)
- [Parceiros](#guia-com_parceiros)
- [Metas e comissões](#guia-com_metas)
- [Perdas](#guia-com_perdas)
- [Relatórios comerciais](#guia-com_relatorios)
- [Financeiro · Previsão de custo final](#guia-fin_previsao)
- [Obra · Mudanças e aditivos](#guia-obra_aditivos)
- [Arquivos e permissões](#guia-arquivos)
- [Arquivos · Revisões, busca e comparação](#guia-arquivos_revisoes)
- [Arquivos · Dossiê de licenciamento](#guia-arquivos_dossie)
- [Licenciamento](#guia-licenca)
- [Compras · Contratos e medições](#guia-cmp_contratos)
- [Compras · Ficha rápida](#guia-cmp_ficha)
- [Compras · Registrar compra já realizada](#guia-cmp_realizada)
- [Financeiro · Ficha rápida](#guia-fin_ficha)
- [Compras · Registrar pagamento](#guia-cmp_pagamento)
- [Retomar trabalho salvo](#guia-fin_recuperacao)
- [Retomar trabalho salvo](#guia-cmp_recuperacao)
- [Recuperar salvamento](#guia-home_recuperacao)
- [Planejamento · Linha de base aprovada e índice de prazo (SPI)](#guia-plan_baseline)
- [Previsões · Indicadores contábeis](#guia-fin_previsoes_accounting)
- [Previsões · Bases contábeis e conferência](#guia-fin_previsoes_accounting_base)
- [Relatórios · Identidade do documento](#guia-report_identity)
- [Conciliação · Conciliar pelo Inter](#guia-conc_inter)
- [Conciliação · Extrato do Banco Inter](#guia-conc_extrato_inter)
- [Conciliação · Revisão de duplicidades](#guia-conc_revisar_duplicidade)
- [Comercial · Preenchimento e revisão de contratos](#guia-com_contratos_editor)
- [Comercial · Modelos e contratada](#guia-com_contratos_modelos)
- [Financeiro · Cobertura do estoque](#guia-fin_estoque)
- [Terceiros · Garantia técnica das medições](#guia-terc_garantia)
- [Financeiro · Colunas das tabelas](#guia-fin_colunas)
- [Cliente · Entrar no portal](#guia-cliente_login)
- [Cliente · Acompanhamento da obra](#guia-cliente_inicio)
- [Cliente · Diário da obra](#guia-cliente_fotos)
- [Cliente · Avanço físico](#guia-cliente_progresso)
- [Cliente · Gastos por categoria](#guia-cliente_gastos)
- [Cliente · Extrato do caixa da obra](#guia-cliente_caixa)
- [Cliente · Previsto e realizado por etapa](#guia-cliente_orcamento)
- [Cliente · Pedidos](#guia-cliente_compras)
- [Cliente · Notas fiscais](#guia-cliente_notas)
- [Folha · Reservas no repasse ao cliente](#guia-folha_repasse)
- [Cliente · Administração e equipe](#guia-cliente_administracao_equipe)
- [Cliente · Contrato e recebimentos](#guia-cliente_financeiro)
- [Cliente · Documentos da obra](#guia-cliente_documentos)
- [Cliente · Decisões e alterações](#guia-cliente_decisoes)
- [Cliente · Consulta de transparência](#guia-cliente_transparencia)
- [Cliente · Alterar senha e sair](#guia-cliente_conta)
- [Administrador · Login e senha dos clientes](#guia-cliente_acessos)
- [Conciliação · Vincular extrato à conta](#guia-conc_vincular_ofx)
- [Conciliação · Reversão de importações bancárias](#guia-conc_reverter)
- [Orçamento · Hierarquia de seis níveis](#guia-orc_estrutura)
- [Orçamento · Aplicar composição própria](#guia-orc_aplicar_composicao)
- [Orçamento · Comparar revisões](#guia-orc_revisoes)
- [Conexão local do financeiro](#guia-cliente_conexao_financeiro)
- [Arquivos · Exclusão e lixeira](#guia-arquivos_exclusao)
- [Relatórios de batidas e banco de horas por obra](#guia-ponto_relatorios_obras)
- [Terceirizados · Recuperar medição](#guia-terc_rascunho)
- [Apagar conciliação na simulação local](#guia-conc_apagar_local)
- [Conciliação · Editar classificação](#guia-conc_editar_classificacao)
- [Conciliação · Receitas de locação](#guia-conc_receitas_locacao)
- [Financeiro · Distribuição de custos por destino](#guia-fin_apropriacao)
- [Conciliação · Documentos do movimento](#guia-conc_documentos_movimento)
- [Locação de equipamentos · Histórico até outubro](#guia-equip_historico_arcd)

<a id="guia-fin_previsoes"></a>

## Financeiro · Previsões gerenciais

Antecipar caixa, custo final e necessidade de equipe, conferir indicadores e preparar o relatório para a diretoria.

### Antes de começar

Use perfil administrador ou financeiro e confira a obra e a data de referência.

### Como fazer

1. Em Financeiro, abra Mais áreas e escolha Previsões gerenciais. No celular, use Áreas do financeiro.
2. Escolha Caixa de 13 semanas, Custo final por obra, Previsão de mão de obra, Indicadores da obra, Relatório para diretoria ou Indicadores contábeis. No celular, use Consulta de previsões. O relatório abre no Resumo do CEO; expanda Obra e referência para conferir ou mudar esse contexto.
3. Confira as fontes, preencha as premissas e consulte a memória antes de interpretar o resultado.
4. Exporte o CSV para guardar o cenário. Em Relatório para diretoria, no cabeçalho Relatório executivo por obra, abra Exportar relatório e escolha Exportar relatório executivo CSV ou Preparar apresentação / PDF em qualquer seção válida. A segunda opção abre o documento para impressão. A ajuda acompanha a consulta aberta.
5. Para rentabilidade, liquidez e endividamento da empresa inteira, escolha Indicadores contábeis e Todas as obras e empresa. Importe e confira o balancete em Bases e conferência; a Ajuda acompanha a seção. Bases contábeis ficam registradas no histórico, separadas dos cenários de previsão da sessão.

### Como conferir se deu certo

As seis consultas mostram o recorte escolhido, os dados de origem e as pendências para conferência.

### O que merece atenção

A simulação temporal é guardada por obra enquanto você navega entre as consultas. Cenários ficam na sessão aberta deste usuário; recarregar a página ou sair do sistema os descarta. Exporte a memória antes de fechar. Não criam títulos, pagamentos ou contratações. Dados atuais são recalculados; a data de referência não reconstrói o que era conhecido no passado. Sem base suficiente, o resultado fica indisponível ou identificado como parcial.

<a id="guia-fin_previsoes_executive"></a>

## Previsões · Relatório para diretoria

Reunir os gastos registrados, previsões e indicadores das obras em um relatório conferível para a diretoria.

### Antes de começar

Use perfil administrador ou financeiro. Confira orçamento de controle, início da obra, custos por etapa, documentos, ponto, diários revisados e planejamento. Separe o saldo inicial confirmado se quiser consultar saldos futuros.

### Como fazer

1. Em Previsões gerenciais, escolha Relatório para diretoria. O cabeçalho mostra Relatório executivo por obra e a consulta abre no Resumo do CEO. Expanda Obra e referência para conferir Obra da previsão e Data de referência da previsão; Todas as obras e empresa compara as obras disponíveis. O total de despesas da empresa sem rateio aparece somente no recorte geral autorizado; escolher uma obra não mostra esse total.
2. Abra Ajustar período e saldo e preencha Início do relatório executivo. O intervalo pode abranger até 12 competências mensais. Custos e receitas usam os meses inteiros; pagamentos usam as datas exatas. Gastos incorridos acumulados incluem também os meses anteriores ao início informado.
3. Se tiver o valor confirmado, preencha Saldo inicial do caixa executivo (R$) para as obras e a referência escolhidas. Sem ele, entradas e saídas continuam disponíveis, mas saldo e necessidade de cobertura ficam indisponíveis. Trocar obra ou referência exige conferir novamente o saldo.
4. No Resumo do CEO, leia os três totais, o aviso de cobertura e a quantidade de pendências junto aos valores. Confira a referência, o acumulado, a necessidade máxima de cobertura e o menor saldo diário das 13 semanas. Em Sinais financeiros da carteira, confira o saldo vencido a receber, as compras comprometidas a faturar e a variação do custo executado, junto à base e à quantidade de obras comparáveis. Use Conferir pendências para abrir Pendências para decisão: confira obra, área, data e registro quando disponíveis e a Providência indicada. Corrija na área de origem e consulte novamente; esse botão não corrige os registros. Em Sinais de prazo por obra, compare atraso confirmado, falta de levantamento, entregas próximas e cobertura. Pendências de prazo também aparecem em Conferir pendências, com origem e providência.
5. Em Seções do relatório executivo, escolha Caixa, Custos ou Execução; no celular, use o seletor com esse nome. Em Caixa, confira Posição da inadimplência. Abra Conferir atrasos e títulos a receber para ver as faixas de 1 a 30, 31 a 60, 61 a 90 e mais de 90 dias e a Memória dos recebíveis, com saldo e origem. Confira também Resultado e caixa realizado no período e Evolução mensal da carteira. Leia as competências inteiras dos custos e receitas e as datas exatas dos pagamentos e recebimentos. Abra Conferir as 13 semanas do caixa para a memória semanal. Volte ao Resumo do CEO para comparar as obras e conferir as pendências.
6. Em Custos, use Obra do detalhamento executivo para escolher a obra. Confira Compromissos financeiros da obra e abra Conferir compras a faturar para ver o pedido de origem e o saldo. Em Variação de custo por valor agregado, confira o valor agregado, o custo incorrido e as variações CV e VAC com sua leitura ou motivo de indisponibilidade. Depois confira Gastos acumulados por categoria, Gastos incorridos por função e Gastos e pagamentos de terceirizados. Compare pedreiro, ajudante e as demais funções da equipe própria; confira cada prestador, contrato e especialidade dos terceiros. Abra Evolução e comparação dos gastos por função e Evolução e comparação dos gastos por terceirizado. Confira a evolução mensal e compare o período escolhido com o mesmo número de competências imediatamente anteriores. Depois revise as etapas e abra Todos os gastos registrados e Títulos em aberto e pagamentos do período para conferir as origens. Em Execução, confira a equipe prevista, os indicadores e Produtividade e dispersão da obra.
7. Em Indicadores da obra ou em Relatório para diretoria → Execução, confira Prazo da obra. Leia Atividades vencidas com saldo confirmado, Vencidas sem medição confirmada, Entregas nos próximos 7 dias e Cobertura das atividades pelo diário. O recorte é a Data de referência da previsão; o período inicial não limita o último avanço acumulado consultado.
8. Abra Conferir atividades, marcos e semanas. Em Memória do prazo por atividade, confira identificação, datas vigentes, avanço, diário e data da medição. Corrija as datas no Planejamento e faça o levantamento no Diário de obra; conclua o relatório com revisão técnica para que a medição seja reaproveitada. Consultar os indicadores não grava nem conclui o diário.
9. Confira Marcos do planejamento e Confiabilidade semanal do planejamento. Uma data de marco passada exige confirmação da entrega na origem. O percentual de planos concluídos (PPC) usa compromissos elegíveis no prazo, apenas de semanas inteiras encerradas e verificadas; bloqueados e fechamentos pendentes ficam separados.
10. No cabeçalho Relatório executivo por obra, abra Exportar relatório. Escolha Exportar relatório executivo CSV para baixar as 25 seções do relatório, incluindo SPI, SPI itens, Prazos, Atividades prazo, Marcos prazo, Inadimplência, Compromissos, Variação custo, Funções, Terceirizados, Evolução pessoal e Comparação pessoal, ou Preparar apresentação / PDF para abrir o documento. No documento, use Imprimir / salvar PDF para escolher a impressão ou o PDF no navegador. O painel de opções fecha após a escolha. Exportar relatório fica disponível em qualquer seção quando o recorte é válido; não é preciso voltar ao Resumo do CEO para exportar. Ambos incluem todas as obras do recorte e as pendências com providências, independentemente da seção aberta; Obra do detalhamento executivo altera somente o detalhe na tela.
11. Em SPI da obra, confira a versão aprovada, o valor planejado (PV), o valor agregado (EV), SPI e SV. Abra Conferir memória do SPI para conferir item, peso orçamentário, diário e data de medição. Para preparar, aprovar ou consultar outra versão, use Linha de base aprovada e índice de prazo (SPI) no Planejamento. O relatório usa a última aprovação até a referência; a fotografia legada não calcula SPI.

### Como conferir se deu certo

A diretoria recebe o comparativo das obras, gastos por categoria, função e etapa, terceirizados por prestador e contrato, evolução mensal e comparação dos custos de pessoal, caixa de 13 semanas, equipe, indicadores, memória dos gastos, títulos, pagamentos e pendências, com inadimplência, compromissos de compra e variação de custo, referência e limites identificados. Os indicadores de prazo e sua memória acompanham os dados de origem carregados, sem formulário adicional.

### O que merece atenção

Sem avisos detectados no cálculo não comprova fechamento nem que todos os gastos foram registrados. A contagem identifica avisos de conferência, não obrigações corrigidas automaticamente. Data não informada e avisos de cobertura sem registro exigem conferência das fontes; não representam uma origem individual comprovada. O relatório usa os registros atualmente carregados; não recupera arquivos históricos nem comprova que todos os gastos foram cadastrados. Custo, pagamento, pedido e recebimento físico são visões diferentes e não devem ser somados. Gastos incorridos por função mostram o custo já apurado da equipe própria, com encargos e benefícios incluídos no demonstrativo de resultado (DRE); não acrescente esse detalhamento ao total por categoria. A função vem do registro do dia quando disponível e, na falta dele, do cadastro atual. Histórico e lançamentos sem função permanecem identificados; confira a origem quando houver diferença. Previsão executiva de mão de obra estima a equipe e o custo restantes, não o gasto já realizado. Em Gastos e pagamentos de terceirizados, Incorrido acumulado é custo reconhecido por medição ou documento; Pago no período e Cliente direto no período usam as datas dos pagamentos, enquanto Saldo a pagar é a posição na referência. Uma nota vinculada à medição não deve gerar custo duas vezes. Sem custo reconhecido nas fontes significa falta de reconhecimento na base carregada, não comprova gasto zero. A evolução de pessoal usa custos por competências mensais inteiras, com encargos e benefícios da equipe própria; pagamentos não entram nessa comparação. Se faltar base em um dos períodos, o valor correspondente aparece como Não disponível. Ausência de registro não comprova custo zero. Diferença e Variação só ficam disponíveis quando a referência é o último dia do mês e há valores nos dois períodos; o percentual também exige custo anterior positivo. No mês de referência em andamento, os valores são provisórios. Diferença de gasto não comprova economia ou ganho de produtividade: confira também equipe, produção e escopo. Mês encerrado no calendário não comprova fechamento contábil. Pagamento direto do cliente ao fornecedor fica separado das saídas do caixa da empresa. Custo final = incorrido + restante + risco + mudanças adicionais; compras a faturar já estão no restante. Revisão antiga, orçamento vazio ou inválido, início inválido, valores ou totais fora do limite seguro e divergência na memória impedem o total confiável. Gastos ou compras sem etapa exigem apropriação ou revisão válida explícita de Sem apropriação para evitar sobreposição do orçamento; se uma obra estiver pendente, o total da carteira fica indisponível e o subtotal das obras calculáveis aparece identificado. Inadimplência usa o saldo ainda aberto na referência: vencimento anterior à referência é atraso; vence hoje e a vencer ficam fora do atraso. O percentual divide o vencido pelo total aberto com vencimento válido, incluindo os títulos futuros. Sem base positiva, o percentual fica indisponível. Títulos sem vencimento válido ficam separados e não são considerados em dia. A posição usa os registros carregados e não reconstrói o que se sabia historicamente. Compras a faturar são saldos de pedidos na referência, separados dos títulos a pagar. Não comprovam todos os compromissos futuros: contratos sem medição, folha futura e serviços sem obrigação cadastrada não estão completos nessa posição. Não some pedidos, títulos e incorrido. CV, variação de custo, é valor agregado menos custo incorrido; negativo indica custo acima do valor agregado, positivo não comprova lucro. Exige mês encerrado, medição integral e orçamento e custos comparáveis, como o CPI. A carteira só mostra CV completo quando todas as obras são comparáveis. VAC, variação ao término, é orçamento menos custo final previsto; negativo indica previsão acima do orçamento. Seu sinal é o inverso de Desvio previsto, que usa custo final menos orçamento. CV nesta tabela é variação monetária de custo; CV em Produtividade e dispersão é coeficiente de variação, uma medida estatística diferente. Resultado é receita reconhecida menos custo do período; margem exige receita positiva e não representa lucro final do contrato. CPI, índice de eficiência de custo, divide valor agregado pelo incorrido e exige último dia do mês, orçamento completo, medição integral e mesmo escopo de custos e avanço; sem isso fica indisponível. SPI exige valor planejado e avanço compatíveis com a mesma versão aprovada. PPC é o percentual de compromissos cumpridos no prazo nas semanas completas verificadas; bloqueados ficam separados. RUP é horas-pessoa por unidade produzida; não some unidades nem produção compartilhada entre funções. A previsão de mão de obra é dimensionamento condicional aos registros e ao calendário, sem garantia de equipe futura e sem soma automática ao custo final. Falta de base não é zero. CSV usa proporções de zero a um. Consultar, exportar e imprimir não altera registros; confira as pendências antes de compartilhar. Atividades com datas ou identificação inválidas exigem correção no Planejamento; ficam fora das contagens de vencimento e próximas entregas. Prazo usa o último avanço acumulado em diário concluído e revisado, até a referência, vinculado pela identificação exata da atividade. Progresso digitado no Planejamento não substitui essa evidência. Sem medição não significa avanço zero nem atraso confirmado. Diários duplicados ou medição inválida exigem conferência. Dias de atraso são corridos desde o fim vigente; não estimam atraso de conclusão da obra. A data de conclusão é o primeiro registro de 100% do ciclo atual e pode ser posterior à execução. Desvio positivo contra a fotografia da base significa postergação das datas, não atraso realizado. A fotografia atual pode ser substituída e não reconstrói versões passadas. SPI (índice de desempenho de prazo) usa a linha de base aprovada e versionada; sem medição compatível integral ou valor planejado positivo fica indisponível com motivo.

<a id="guia-fin_previsoes_kpis"></a>

## Previsões · Indicadores da obra

Conferir produção, avanço acumulado, cumprimento do plano e qualidade dos registros da obra.

### Antes de começar

Use perfil administrador ou financeiro. Confira orçamento de controle, diários concluídos e revisados, ponto com horários completos e compromissos com avanços confirmados no Planejamento.

### Como fazer

1. Em Previsões gerenciais, escolha Indicadores da obra. Em Obra da previsão, selecione uma obra; Todas as obras e empresa não reúne os indicadores.
2. Confira Data de referência da previsão, que também encerra o período. Em Janela dos indicadores, escolha Últimos 7 dias, Últimos 28 dias ou Últimos 90 dias. Para outro início, preencha Período inicial dos indicadores; o limite é 366 dias.
3. Leia Avanço ponderado do orçamento, PPC das semanas verificadas e Cobertura dos diários nos dias com presença. Não disponível indica base insuficiente; confira avisos e subtotais antes de interpretar.
4. Em Produtividade por serviço e função, abra Amostra para conferir dias, diários, horas, produção e Ponto de origem. Compare a RUP com o período anterior de mesma duração.
5. Confira Avanço acumulado com peso do orçamento e Cumprimento do planejamento semanal. Abra Compromissos e motivos para verificar meta, prazo e avanços de origem.
6. Em Registro diário e pendências, confira os dias sem diário revisado e horários incompletos. Abra Pendências e exclusões da base e Memória, fórmulas e limites dos indicadores.
7. Em Indicadores da obra ou em Relatório para diretoria → Execução, confira Prazo da obra. Leia Atividades vencidas com saldo confirmado, Vencidas sem medição confirmada, Entregas nos próximos 7 dias e Cobertura das atividades pelo diário. O recorte é a Data de referência da previsão; o período inicial não limita o último avanço acumulado consultado.
8. Abra Conferir atividades, marcos e semanas. Em Memória do prazo por atividade, confira identificação, datas vigentes, avanço, diário e data da medição. Corrija as datas no Planejamento e faça o levantamento no Diário de obra; conclua o relatório com revisão técnica para que a medição seja reaproveitada. Consultar os indicadores não grava nem conclui o diário.
9. Confira Marcos do planejamento e Confiabilidade semanal do planejamento. Uma data de marco passada exige confirmação da entrega na origem. O percentual de planos concluídos (PPC) usa compromissos elegíveis no prazo, apenas de semanas inteiras encerradas e verificadas; bloqueados e fechamentos pendentes ficam separados.
10. Use Exportar indicadores da obra para guardar o CSV com período, fontes, fórmulas e pendências. Corrija os registros nas áreas de origem quando necessário.
11. Em SPI da obra, confira a versão aprovada, o valor planejado (PV), o valor agregado (EV), SPI e SV. Abra Conferir memória do SPI para conferir item, peso orçamentário, diário e data de medição. Para preparar, aprovar ou consultar outra versão, use Linha de base aprovada e índice de prazo (SPI) no Planejamento. O relatório usa a última aprovação até a referência; a fotografia legada não calcula SPI.

### Como conferir se deu certo

Cada resultado mostra sua própria base e os registros que permitem conferi-lo. Avanço físico é acumulado até a referência; produtividade e cobertura usam o período escolhido. A comparação da produtividade usa o intervalo anterior de mesma duração. Os indicadores de prazo e sua memória acompanham os dados de origem carregados, sem formulário adicional.

### O que merece atenção

RUP é razão unitária de produção: soma das horas-pessoa dividida pela quantidade dos mesmos dias válidos; menor RUP significa menos horas por unidade. Horas de dias com produção zero permanecem nessa soma. A média simples das RUP diárias pode ser diferente da RUP agregada, ponderada pela quantidade. Desvio padrão amostral usa n menos 1; desvio e coeficiente de variação (CV, desvio dividido pela média) exigem pelo menos dois dias com produção e média positiva. Dias com produção zero ficam fora dessa dispersão. Essas estatísticas não são previsão nem comprovam causa. Não some unidades diferentes nem a produção compartilhada entre funções. PPC significa percentual de compromissos cumpridos como prometido: considera semanas inteiras de segunda a domingo encerradas, com fechamento verificável de todos os elegíveis. Quantidade confirmada depois da data prometida não conta como cumprimento no prazo; bloqueados ficam separados e fora da base conforme a política atual do Planejamento. Sem plano ou medição suficiente, o resultado fica indisponível, não zero. Cobertura dos diários usa somente dias com presença confirmada; não mede todos os dias previstos da obra. Dados atualmente carregados e suas correções são usados; a consulta não recupera arquivos históricos nem reconstrói o que era conhecido no passado. Consultar e exportar não altera ponto, diário, produção ou registros financeiros. No CSV, proporções usam escala de zero a um. Atividades com datas ou identificação inválidas exigem correção no Planejamento; ficam fora das contagens de vencimento e próximas entregas. Prazo usa o último avanço acumulado em diário concluído e revisado, até a referência, vinculado pela identificação exata da atividade. Progresso digitado no Planejamento não substitui essa evidência. Sem medição não significa avanço zero nem atraso confirmado. Diários duplicados ou medição inválida exigem conferência. Dias de atraso são corridos desde o fim vigente; não estimam atraso de conclusão da obra. A data de conclusão é o primeiro registro de 100% do ciclo atual e pode ser posterior à execução. Desvio positivo contra a fotografia da base significa postergação das datas, não atraso realizado. A fotografia atual pode ser substituída e não reconstrói versões passadas. SPI (índice de desempenho de prazo) usa a linha de base aprovada e versionada; sem medição compatível integral ou valor planejado positivo fica indisponível com motivo.

<a id="guia-fin_previsoes_cash"></a>

## Previsões · Caixa de 13 semanas

Consultar entradas e saídas previstas em treze intervalos consecutivos de sete dias.

### Antes de começar

Confira a obra, a data de referência e a conta prevista. Na carteira financeira, obra e data ficam em Obra, data e outras previsões.

### Como fazer

1. Informe o Saldo inicial do cenário (R$) para este recorte. Se quiser testar sem dinheiro inicial, use Simular saldo inicial zero.
2. Escolha o Atraso simulado de recebimentos e o Tratamento dos títulos vencidos. Vencidos ficam separados até você escolher simulá-los na referência.
3. Leia entradas, saídas, saldos e necessidade máxima de cobertura. O menor saldo é calculado por dia; um total semanal positivo pode esconder falta de dinheiro durante a semana.
4. Use Ver títulos para abrir a memória da semana; confira vencidos e títulos sem data nas ações próprias.
5. Use Exportar caixa de 13 semanas para baixar o recorte e as premissas.
6. Em Todas as obras e Todas as contas previstas, cada título de empresa em aberto entra na semana do vencimento. Uma baixa parcial reduz a previsão pelo valor recebido. Consulte os vencidos na fila correspondente.

### Como conferir se deu certo

A tabela cobre 91 dias e informa os títulos que compõem cada semana. Saldo e necessidade aparecem somente com saldo inicial confirmado para obra, conta e data.

### O que merece atenção

A conta é a destinação prevista no título, não uma inferência do pagamento anterior. Mudar obra, conta ou referência exige conferir novamente o saldo inicial. A projeção usa os mesmos saldos de A pagar e A receber, incluindo locações revisadas. Na data de hoje, também inclui a Folha provisória calculada sobre o ponto das quinzenas elegíveis ainda abertas. Ponto futuro, tributos, pedidos e serviços sem obrigação cadastrada ficam fora. Recebimentos não são garantidos; datas não são ajustadas ao calendário bancário.

<a id="guia-fin_previsoes_cost"></a>

## Previsões · Custo final por obra

Comparar o custo final estimado das obras com o orçamento de controle.

### Antes de começar

Confira a obra e a data de referência; tenha orçamento de controle, início da obra e estimativas restantes conferidos.

### Como fazer

1. Leia orçamento, custo incorrido, compromissos vinculados, compras independentes pendentes, restante, risco, mudanças adicionais e custo final por obra.
2. Escolha a Obra da memória de custo final e leia os alertas e a composição por etapa.
3. Use Conferir em Custos por etapa para revisar a estimativa na área de origem. Use Voltar às previsões gerenciais para retomar a consulta.
4. Use Exportar custo final por obra para guardar o relatório e seus avisos.

### Como conferir se deu certo

O custo final é incorrido + restante + reserva de risco + impactos de mudanças adicionais. O restante já inclui os compromissos pendentes; contratos vinculados e pedidos do mesmo escopo entram uma vez, e pagamentos não entram novamente.

### O que merece atenção

Incorrido segue a competência até o mês da referência. A referência automática usa o maior entre zero, orçamento menos incorrido, compromissos remanescentes sem sobreposição e reposição de materiais mais compras independentes ainda não faturadas. Cada vínculo considera o maior valor do contrato e dos pedidos do mesmo escopo, menos a união dos custos reconhecidos no razão até a competência de corte. Compras independentes permanecem separadas. Contrato sem vínculo válido exige conferência e deixa o custo final gerencial indisponível; não é previsão estatística. Revisão com base alterada ou etapa removida exige reconferência e deixa o custo final indisponível nas previsões gerenciais. Sem orçamento de controle com itens válidos, início válido para o acumulado ou com quantidade, preço, valor ou total fora do limite seguro, o custo final também permanece indisponível. Gastos ou compras sem etapa exigem apropriação ou revisão válida explícita de Sem apropriação, pois a referência automática pode repetir o orçamento. Restante abaixo dos compromissos pendentes pede revisão. Os registros de origem são preservados; subtotais não comprovam cobertura integral.

<a id="guia-fin_previsoes_labor"></a>

## Previsões · Mão de obra

Antecipar horas e equipe usando os registros diários da obra.

### Antes de começar

Escolha uma obra com orçamento de controle, ponto atualizado e diário revisado pelo engenheiro.

### Como fazer

1. A fonte padrão é Automático · ponto e diário de obras. Não precisa repetir quantidade, função, jornada, equipe ou produtividade na previsão.
2. Leia Origem e pendências da integração. Jornada indisponível deve ser conferida pelo RH no cadastro e no ponto; Aguardando levantamento diário exige que o engenheiro registre, vincule e revise as atividades na origem. Sem orçamento de controle, defina essa base antes de esperar o cálculo. Quantidade restante vem do avanço acumulado revisado; produtividade usa a soma das horas do ponto dividida pela produção registrada nos mesmos dias, serviços e funções. Para cada função, entram somente os dias em que ela teve horas apropriadas maiores que zero; a produção de um dia em que essa função não trabalhou não reduz sua necessidade prevista. As datas da amostra e o ponto de origem seguem esse mesmo recorte.
3. Confira Levantamento por serviço e função e as referências dos diários. Equipe é a última presença observada na obra nos últimos 14 dias, sem garantir disponibilidade futura.
4. Ajuste apenas o intervalo e o calendário da simulação. Feriados do calendário de Planejamento/Folha são excluídos automaticamente na fonte integrada.
5. Confira dimensionamento, déficit e histograma. Exporte previsão de mão de obra para guardar fontes, premissas e resultados.
6. Para testar hipóteses separadas dos registros, escolha Simulação manual separada em Fonte das premissas da mão de obra.

### Como conferir se deu certo

Os resultados se atualizam com os dados carregados do diário e do ponto. Corrigir os registros de origem recalcula a previsão; reabrir ou cancelar um diário retira sua produção da base confirmada.

### O que merece atenção

Diários em preparação, duplicados ou sem revisão não confirmam produtividade. Presença sem horários completos, função ausente, terceiros sem horas e divisão de jornada pendente ficam identificados. Custo-hora usa somente parcelas apuradas e completas do ciclo corrente no motor da folha, divididas por horas do ponto; não representa todos os custos futuros do contrato. Este dimensionamento é paramétrico, sem previsão estatística validada. Distribuição uniforme, sem nivelar frentes; ausências e alocações futuras precisam de planejamento. Nenhuma consulta altera ponto, folha ou cria pagamentos. Simulações manuais são descartadas ao recarregar.

<a id="guia-ponto_obras"></a>

## Ponto diário · Pessoal de obra

Conferir separadamente os registros de Pessoal de obra.

### Antes de começar

Escolha o grupo, a competência e a obra. A aba Administrativo inclui engenheiros e mestres, mesmo quando estão lotados em obra.

### Como fazer

1. Escolha Pessoal de obra ou Administrativo no início da tela.
2. Confira o período e a obra; trocar de grupo preserva esses filtros.
3. Revise os registros das pessoas do grupo. Use Todos para conferir a empresa completa.
4. No celular, abra Obras com ponto pendente para escolher uma obra que precisa de conferência. Pesquisar no ponto consulta todo o recorte em páginas de até seis pessoas. Abra Ações em lote para ler o alcance e usar Todos presentes ou Todos com falta.

### Como conferir se deu certo

A lista e os totais mostram o grupo selecionado.

### O que merece atenção

O grupo é um filtro de consulta; não transfere pessoas nem altera o histórico. Finalizar ponto exige Todos; arquivar a quinzena exige também Todas as obras.

<a id="guia-ponto_central"></a>

## Ponto diário · Administrativo

Conferir separadamente os registros de Administrativo.

### Antes de começar

Escolha o grupo, a competência e a obra. A aba Administrativo inclui engenheiros e mestres, mesmo quando estão lotados em obra.

### Como fazer

1. Escolha Pessoal de obra ou Administrativo no início da tela.
2. Confira o período e a obra; trocar de grupo preserva esses filtros.
3. Revise os registros das pessoas do grupo. Use Todos para conferir a empresa completa.
4. No celular, abra Obras com ponto pendente para escolher uma obra que precisa de conferência. Pesquisar no ponto consulta todo o recorte em páginas de até seis pessoas. Abra Ações em lote para ler o alcance e usar Todos presentes ou Todos com falta.

### Como conferir se deu certo

A lista e os totais mostram o grupo selecionado.

### O que merece atenção

O grupo é um filtro de consulta; não transfere pessoas nem altera o histórico. Finalizar ponto exige Todos; arquivar a quinzena exige também Todas as obras.

<a id="guia-ponto_geral_obras"></a>

## Gestão do ponto · Pessoal de obra

Conferir separadamente os registros de Pessoal de obra.

### Antes de começar

Escolha o grupo, a competência e a obra. A aba Administrativo inclui engenheiros e mestres, mesmo quando estão lotados em obra.

### Como fazer

1. Ao chegar de Revisar ponto na Folha, confira a obra, o mês, o ciclo e o grupo preenchidos. Use Voltar a Folha para retomar a conferência. Se a célula estiver Sem registro, confira o dia antes de marcar uma falta.
2. Escolha Pessoal de obra ou Administrativo no início da tela.
3. Confira o período e a obra; trocar de grupo preserva esses filtros.
4. Revise os registros das pessoas do grupo. Use Todos para conferir a empresa completa.
5. Para corrigir um atestado já registrado, toque em AT, escolha a Nova situação e use Salvar correção. Escolha Sem marcação para limpar o dia. Se o dia estiver bloqueado, obtenha liberação no Ponto por obra. O anexo já enviado fica no prontuário.

### Como conferir se deu certo

A lista e os totais mostram o grupo selecionado.

### O que merece atenção

O grupo é um filtro de consulta; não transfere pessoas nem altera o histórico. Finalizar ponto exige Todos; arquivar a quinzena exige também Todas as obras. Ver arquivo e Finalizar e arquivar quinzena exigem RH ou administrador com acesso à Gestão do ponto da empresa inteira. A opção Restaurar é do administrador com esse acesso.

<a id="guia-ponto_geral_central"></a>

## Gestão do ponto · Administrativo

Conferir separadamente os registros de Administrativo.

### Antes de começar

Escolha o grupo, a competência e a obra. A aba Administrativo inclui engenheiros e mestres, mesmo quando estão lotados em obra.

### Como fazer

1. Ao chegar de Revisar ponto na Folha, confira a obra, o mês, o ciclo e o grupo preenchidos. Use Voltar a Folha para retomar a conferência. Se a célula estiver Sem registro, confira o dia antes de marcar uma falta.
2. Escolha Pessoal de obra ou Administrativo no início da tela.
3. Confira o período e a obra; trocar de grupo preserva esses filtros.
4. Revise os registros das pessoas do grupo. Use Todos para conferir a empresa completa.
5. Para corrigir um atestado já registrado, toque em AT, escolha a Nova situação e use Salvar correção. Escolha Sem marcação para limpar o dia. Se o dia estiver bloqueado, obtenha liberação no Ponto por obra. O anexo já enviado fica no prontuário.

### Como conferir se deu certo

A lista e os totais mostram o grupo selecionado.

### O que merece atenção

O grupo é um filtro de consulta; não transfere pessoas nem altera o histórico. Finalizar ponto exige Todos; arquivar a quinzena exige também Todas as obras. Ver arquivo e Finalizar e arquivar quinzena exigem RH ou administrador com acesso à Gestão do ponto da empresa inteira. A opção Restaurar é do administrador com esse acesso.

<a id="guia-folha_obras"></a>

## Folha · Pessoal de obra

Conferir separadamente os registros de Pessoal de obra.

### Antes de começar

Escolha o grupo, a competência e a obra. A aba Administrativo inclui engenheiros e mestres, mesmo quando estão lotados em obra.

### Como fazer

1. Escolha Pessoal de obra ou Administrativo no início da tela.
2. Confira a competência, o ciclo e a obra. No celular, abra Competência e escopo para alterá-los e use Buscar funcionário na folha para localizar uma pessoa. Na Folha da quinzena, totais, pendências e relatórios respeitam o grupo.
3. Em Holerites CLT, escolha uma pessoa do grupo. Confirme o descarte se houver edição não salva antes de trocar de grupo.
4. Para fechar ou reabrir a quinzena da empresa inteira, escolha Todos e Todas as obras e revise as pendências.
5. Depois que um funcionário fica sem obra em Equipes, os dias sem ponto aparecem em Todas as obras. Confira essas pendências nesse recorte antes do fechamento.
6. Em Fechamento da quinzena, abra Ver atestados pendentes para conferir os nomes e as datas. Anexe as imagens no ponto e use Conferir anexos novamente. O ERP libera o fechamento quando todos os atestados tiverem imagem e as demais pendências forem resolvidas.
7. Use Revisar ponto para abrir Gestão do ponto com a mesma obra, o mesmo mês, ciclo e grupo. Use Voltar a Folha para voltar com a consulta preservada.
8. No celular, Buscar funcionário na folha consulta todo o recorte em páginas de até seis pessoas. Abra Indicadores da área para consultar os totais e Pendências para conferir para ver a lista de alertas da quinzena, quando houver.

### Como conferir se deu certo

A lista e os totais mostram o grupo selecionado.

### O que merece atenção

O fechamento inclui os dois grupos. As áreas gerais, como encargos e projeção, mantêm seu escopo próprio; nelas o seletor de grupo não aparece. O grupo não muda a lotação nem o cálculo individual. Conferir anexos, fechar ou reabrir a quinzena exige RH ou administrador com acesso à Folha da empresa inteira.

<a id="guia-folha_central"></a>

## Folha · Administrativo

Conferir separadamente os registros de Administrativo.

### Antes de começar

Escolha o grupo, a competência e a obra. A aba Administrativo inclui engenheiros e mestres, mesmo quando estão lotados em obra.

### Como fazer

1. Escolha Pessoal de obra ou Administrativo no início da tela.
2. Confira a competência, o ciclo e a obra. No celular, abra Competência e escopo para alterá-los e use Buscar funcionário na folha para localizar uma pessoa. Na Folha da quinzena, totais, pendências e relatórios respeitam o grupo.
3. Em Holerites CLT, escolha uma pessoa do grupo. Confirme o descarte se houver edição não salva antes de trocar de grupo.
4. Para fechar ou reabrir a quinzena da empresa inteira, escolha Todos e Todas as obras e revise as pendências.
5. Depois que um funcionário fica sem obra em Equipes, os dias sem ponto aparecem em Todas as obras. Confira essas pendências nesse recorte antes do fechamento.
6. Em Fechamento da quinzena, abra Ver atestados pendentes para conferir os nomes e as datas. Anexe as imagens no ponto e use Conferir anexos novamente. O ERP libera o fechamento quando todos os atestados tiverem imagem e as demais pendências forem resolvidas.
7. Use Revisar ponto para abrir Gestão do ponto com a mesma obra, o mesmo mês, ciclo e grupo. Use Voltar a Folha para voltar com a consulta preservada.
8. No celular, Buscar funcionário na folha consulta todo o recorte em páginas de até seis pessoas. Abra Indicadores da área para consultar os totais e Pendências para conferir para ver a lista de alertas da quinzena, quando houver.

### Como conferir se deu certo

A lista e os totais mostram o grupo selecionado.

### O que merece atenção

O fechamento inclui os dois grupos. As áreas gerais, como encargos e projeção, mantêm seu escopo próprio; nelas o seletor de grupo não aparece. O grupo não muda a lotação nem o cálculo individual. Conferir anexos, fechar ou reabrir a quinzena exige RH ou administrador com acesso à Folha da empresa inteira.

<a id="guia-home"></a>

## Dashboard

Identificar o que precisa de atenção e acompanhar as obras.

### Antes de começar

O painel mostra as informações liberadas para o seu perfil. Obra em foco não filtra o painel.

### Como fazer

1. Comece por Pendências de hoje. A linha de resumo diz quantas pendências existem no seu acesso hoje e quantas são críticas. Cada pendência aparece uma vez, da mais grave para a menos grave, com a obra ou área, o motivo e a data. Selecione Abrir para entrar na tela responsável. Quando houver Ver registros, abra para ir direto a cada registro da pendência. Use Todas, RH, Engenharia e as outras áreas para filtrar a lista.
2. Em Operação em campo, compare presenças, faltas e diários de Hoje e Ontem.
3. No Placar das obras, use o campo Buscar obra: digite parte do nome para localizar a obra. A busca funciona junto com o filtro de situação. Selecione Hoje ou Ontem para mudar o dia do ponto e do diário. Leia o motivo em Situação da obra e confira presenças e faltas na coluna do Ponto.
4. No celular, use Ver indicadores na obra para consultar etapa, avanço, custo e prazo. Use Ocultar indicadores para recolher. Em qualquer tela, selecione o nome da obra para abri-la, se o seu perfil puder.
5. No Desafio dos diários, veja quantos dias faltam para o próximo marco de 1, 3 ou 5. O placar conta um dia por data com diário concluído, nos últimos sete dias.
6. Na linha da obra, use Abrir rascunho ou Preparar diário para abrir o Diário de obra na data selecionada. Consultar cancelamento abre o diário cancelado somente para leitura. Use Voltar a Dashboard para retomar a data, a busca e o filtro do placar.
7. Em Mês dos indicadores, use as setas para escolher o mês. Ele muda só os indicadores e a leitura financeira abaixo dele; as pendências e o Placar das obras são sempre os de hoje, e a Obra em foco não filtra o painel. Obras ativas não conta as obras pausadas, que continuam no Placar. Abra Como ler os indicadores para entender cada número. O indicador Pendências críticas hoje conta as pendências marcadas como Crítica na lista de hoje; ele não muda quando você troca o mês.
8. O Calendário da empresa fica recolhido quando não há evento futuro e abre sozinho quando um evento futuro é cadastrado. Use Ver o mês para abrir a grade, Recolher o mês para fechar e Novo evento para cadastrar.
9. Se Atualizar falhar, a consulta mantém os dados exibidos. Sem conexão, reconecte-se antes de tentar novamente. A mensagem só menciona edição protegida quando houver edição pendente; atualizar não reenvia uma confirmação operacional.

### Como conferir se deu certo

Você encontra a próxima ação, compara o ponto e acompanha o avanço das obras.

### O que merece atenção

O Modo TV mostra as mesmas pendências e as mesmas obras em atenção deste painel. Competência é o mês a que a receita ou o custo pertence, mesmo que o pagamento caia em outro mês. A falta entra na contagem quando é lançada no Ponto. Consulte Como é calculada a situação da obra para ver os critérios do selo. Hoje e Ontem não mudam a janela do desafio. Os custos do placar vêm do DRE até o último mês fechado.

<a id="guia-tv"></a>

## Modo TV

Acompanhar os indicadores em uma tela de apresentação, como uma TV no escritório.

### Antes de começar

Confirme a hora de Última sincronização, no rodapé. O painel se atualiza sozinho a cada minuto e meio.

### Como fazer

1. Escolha Panorama executivo ou Equipe nas Obras, quando o seu perfil tiver acesso.
2. Use Tela cheia para ocupar a tela inteira, sem o menu e o cabeçalho do sistema. Use Sair da tela cheia ou a tecla Esc para voltar.
3. Leia o resumo: Obras em operação, Planejado × executado, Pendências de hoje e Obras em atenção. Pendências de hoje e Obras em atenção são os mesmos números do Dashboard e do Placar das obras. Obras em operação não conta as obras pausadas.
4. Em cada obra, a primeira linha diz a situação do Placar (Em dia, Atenção ou Crítico) e o motivo.
5. Com várias obras, as páginas passam sozinhas. Use Pausar rotação para parar numa página e Retomar rotação para voltar a girar; as setas trocam de página.
6. No Panorama executivo, use Pausar rotação para manter a página e as fotos atuais. Use Página anterior e Próxima página para navegar. Retomar rotação volta a alternar as obras e as fotos. As atualizações de dados continuam durante a pausa.
7. No computador, leia os totais na faixa superior. Em cada obra, compare o avanço executado com o planejado e confira o diário, os atrasos, a qualidade e as compras. A primeira pendência e o prazo aparecem no rodapé do quadro da obra.
8. Acima dos indicadores aparece se a rotação está ligada ou pausada. Obra sem cronograma mostra Sem cronograma, sem barra.

### Como conferir se deu certo

A visão está pronta para acompanhamento, igual no computador e no celular.

### O que merece atenção

Esta tela é só de consulta; alterações são feitas nos módulos de origem.

<a id="guia-chat"></a>

## Comunicação

Encontrar prioridades da equipe e consultar tarefas na origem.

### Antes de começar

Confira seu acesso, a obra e quem é responsável pelo ajuste e pela validação.

### Como fazer

1. Em Notificações, escolha Situação das tarefas e use Buscar tarefas por obra, responsável, descrição ou código. Use Anterior e Próxima para percorrer os registros.
2. Confira o registro, a obra, o responsável pelo ajuste, o prazo e a próxima ação. Prazo não definido significa que a origem não informou uma data.
3. Use Abrir pendência para consultar somente aquele achado na vistoria. A decisão e as evidências continuam na Conferência. Mostrar todas as pendências amplia a consulta dentro da vistoria.
4. Use Voltar a Comunicação para retornar. A situação selecionada nas tarefas permanece na sessão. Resolvidas ou canceladas mostra o encerramento informado pela origem.
5. Para conversar, use Abrir chat da equipe no cabeçalho. Confira a conversa antes de enviar. O ranking e as prioridades de ponto e diário continuam nas respectivas áreas.
6. Conversa, decisões e acompanhamento reúne as explicações adicionais. As tarefas e decisões disponíveis aparecem primeiro para facilitar o uso no celular.
7. No celular, a lista mostra até seis tarefas por página. Buscar tarefas consulta todos os resultados. Abra Prioridades da equipe para conferir ponto, diário e conferências por engenheiro.
8. Voltar a Comunicação também restaura a Obra em foco que estava selecionada antes de abrir a pendência. Isso não transfere o achado de obra.

### Como conferir se deu certo

A pendência abre no registro correto, sem criar outra tarefa. Depois da confirmação operacional, o quadro acompanha a situação de origem.

### O que merece atenção

Uma mensagem não substitui aprovação, pagamento, evidência de correção ou validação técnica. A lista respeita as permissões e a obra do perfil; nenhuma conversa é enviada ao abrir uma tarefa.

<a id="guia-aprov_pend"></a>

## Minhas aprovações

Conferir as decisões formais que aguardam sua análise.

### Antes de começar

Tenha a solicitação e seus documentos disponíveis para conferência.

### Como fazer

1. Leia O que entra nesta fila. Só aparecem decisões em andamento em que você é elegível nesta etapa.
2. Quando disponível, use Consultar solicitação para conferir o registro em Compras. Voltar a Minhas aprovações retorna à fila sem decidir.
3. Confira os dados e registre Aprovar ou Reprovar apenas depois da análise. Para reprovar, informe a justificativa.
4. Abra Solicitações sem fluxo de aprovação compatível para consultar o diagnóstico separado: use Abrir solicitação e peça ao administrador para conferir o fluxo. Não há botão de decisão nesse diagnóstico.

### Como conferir se deu certo

Uma decisão só é concluída quando o servidor confirma. Consultar a origem não aprova nem recria o fluxo.

### O que merece atenção

A lista de Compras também inclui etapas de outras pessoas, solicitações em análise e registros anteriores. Estar citado em um aviso não garante elegibilidade na etapa atual. Não confunda fila vazia com todas as solicitações aprovadas.

<a id="guia-admin_central"></a>

## Central do administrador

Conferir acessos, pendências e funcionamento do sistema.

### Antes de começar

Entre com um perfil autorizado para administração.

### Como fazer

1. Escolha o painel em Áreas da administração. Na auditoria, use Pesquisar e abra Filtros para refinar. Anterior e Próxima percorrem todos os resultados. Abra Indicadores e ferramentas da auditoria para consultar o resumo ou exportar. Gerar resumo por IA fica indisponível, com o motivo, quando não há alterações no recorte ou a IA não está configurada. Se um filtro não encontrar nada, use Limpar filtros.
2. Abra a pendência e confira o usuário, a obra ou o registro de origem.
3. Trate o problema na função correspondente e confira o retorno.
4. Em Ferramentas técnicas, abra Núcleo relacional e use Copiar caixa e notas para as tabelas novas. A cópia vale para a empresa aberta: para copiar a outra empresa, troque a empresa no cabeçalho e use o botão de novo. Confira se Caixa da obra e Notas fiscais mostram 0 divergências.

### Como conferir se deu certo

Você conhece a origem da pendência e a situação após o tratamento.

### O que merece atenção

Confira o alcance de cada ação. Em Motor financeiro, leia a ativação separadamente das verificações pendentes. A cópia para as tabelas novas não muda o que o ERP mostra nem a DRE; se aparecer divergência ou erro, não repita sem conferir a origem.

<a id="guia-obras"></a>

## Obras

Localizar, cadastrar e abrir uma obra.

### Antes de começar

Tenha o nome, o cliente e os dados contratuais da obra.

### Como fazer

1. Pesquise a obra na lista ou use Nova obra quando tiver permissão.
2. No cadastro, preencha os dados solicitados, revise e salve. Informe datas que existam no calendário.
3. Para corrigir uma obra existente, use Editar obra. O perfil de engenharia altera nome, endereço, área, condomínio, quadra, lote, engenheiro responsável, data de início, fase e status das obras do seu acesso. Cliente contratante, contrato, cobrança, pasta do OneDrive, cadastro de nova obra e exclusão ficam com o administrador.
4. Abra a obra para acessar orçamento, planejamento, equipe e demais áreas.
5. Para organizar pastas no OneDrive, o administrador abre Arquivos e pastas e usa Preparar pastas quando a integração estiver conectada. Abrir a Central de obras só consulta os dados.
6. No Financeiro da obra, use Nova despesa para gastos manuais. Suprimentos precisa de acesso ao DRE Obras. Confira se o gasto já está vinculado a um pedido antes de lançar.
7. Use Buscar obras para localizar uma obra pelo nome, cliente, endereço, responsável ou fase. No computador, a busca fica no Painel, ao lado dos filtros de situação. O total de resultados acompanha o recorte.
8. No contrato por administração, escolha separadamente Equipamentos / locação e Engenharia de campo para definir se esses custos recebem a taxa. Para excluir engenharia, selecione a Categoria de custo da engenharia de campo já usada nos lançamentos. Não há vínculo por nome ou descrição. Revise a base antes de salvar.
9. Na lista, confira o intervalo de resultados. Anterior e Próxima mostram até 12 registros por página; a busca considera toda a lista disponível, não só a página atual. Alterar o recorte volta à primeira página. Totais e relatórios continuam usando o conjunto completo.
10. No celular, Indicadores da área reúne os totais da carteira sem afastar a busca. Abra para consultar; os filtros e a paginação ficam antes dos cartões.
11. Em Nova obra ou Editar obra, use Revisar cadastro no rodapé. Confira o resumo antes de escolher Confirmar e salvar.
12. Ao usar Chegou no pedido da obra, confira as quantidades e use Dar entrada no estoque. Se a resposta do servidor se perder, repita na mesma ficha ou, após recarregar, use Retomar trabalho salvo para confirmar a operação original.
13. Em Cliente, um nome digitado pode aparecer como referência. Confira Cliente contratante no cadastro da obra para associar o contato do Comercial.

### Como conferir se deu certo

A obra aparece na lista e seu painel abre com o nome correto. Se a capa estiver indisponível para sua conta, o cartão mantém o nome e continua abrindo a obra.

### O que merece atenção

A exclusão é bloqueada quando há orçamento, planejamento, contrato, documento ou histórico vinculado, inclusive lotação anterior de funcionário. Para preservar a obra e seus registros, altere o Status para Pausada ou Concluída conforme a situação. Isso não apaga receitas, custos ou pagamentos. Desmarcar a incidência da taxa mantém o custo da obra e o resultado realizado no DRE. As opções alteram a previsão de administração; não emitem cobranças. Contratos existentes mantêm a regra anterior até alteração explícita.

<a id="guia-obra_geral"></a>

## Visão geral da obra

Consultar o resumo e acessar as áreas de uma obra.

### Antes de começar

Confira o nome da obra no cabeçalho.

### Como fazer

1. Em Geral, escolha uma aba na faixa Informações da obra. Comece em Resumo para conferir orçamento, compras, custo reconhecido e avanço físico. Em telas estreitas, deslize a faixa para ver as demais abas. Ao voltar à mesma obra durante a sessão, a aba que você estava consultando reaparece na faixa.
2. Para retirar a imagem, o administrador abre Mais ações da capa, escolhe Remover capa e confirma. A obra volta ao fundo padrão. O arquivo continua no local de armazenamento.
3. Em Avanço por etapa, veja as etapas vinculadas ao planejamento. Use Abrir planejamento para conferir vínculos e atrasos.
4. Use Próximas ações para abrir a área de uma pendência da obra.
5. Expanda Previsão executiva da obra, Mudanças e aditivos se precisar dos detalhes. Use as abas Detalhes gerais, Dados do cliente, Financeiro e as demais para consultar cada assunto logo abaixo da faixa.
6. Em Próximos recebimentos, consulte as medições da obra que ainda têm valor a receber do cliente. Use Abrir Medições a faturar para conferir as cobranças. Em Obra → Avanço físico, acompanhe o avanço dos serviços. Ao escolher um grupo do menu, sua primeira tela abre imediatamente.
7. Em Próximas ações, Completar o cadastro da obra e Revisar situação e prazo da obra mostram as mesmas pendências da Central de obras e abrem a edição. Sem permissão de edição, a ação mostra Peça ao administrador para completar. No celular, troque a parte da visão geral em Seção da visão geral.

### Como conferir se deu certo

A visão geral resume a situação e os atalhos abrem a área mantendo a obra selecionada.

### O que merece atenção

Comprometido em compras e custo reconhecido representam etapas diferentes e não devem ser somados. O avanço usa os registros do planejamento, com prioridade para a medição técnica aprovada. A lotação administrativa da equipe e a obra onde o ponto foi capturado são informações diferentes.

<a id="guia-orc"></a>

## Orçamento

Organizar os serviços, quantidades e preços previstos para a obra.

### Antes de começar

Selecione a obra e confira a versão do orçamento.

### Como fazer

1. Em Obras, abra a obra e escolha Orçamento na faixa Informações da obra. Uma única versão vinculada abre diretamente, inclusive em rascunho. Com várias versões, escolha a desejada na lista. Abrir uma versão permite consultá-la. A aprovação para uso no controle da obra é uma ação separada. Use Orçamentos para voltar à lista ou Novo orçamento para cadastrar. Ao vincular uma obra no novo orçamento, Cliente, Local / Endereço e Área construída são preenchidos a partir dessa obra. Confira os valores; suas edições são preservadas ao trocar a obra. Guia do orçamento explica os recursos desta tela.
2. Na barra da planilha da obra, use Buscar itens por código ou descrição para localizar itens já orçados. A busca mostra os itens e suas etapas, mantendo os totais do orçamento completo. Apague a busca para voltar à planilha inteira. No computador, os títulos das colunas continuam visíveis no topo enquanto você rola a planilha.
3. Cadastre até seis níveis de etapas e confira os serviços. Cada etapa mostra quantos subníveis e itens tem e quanto representa do total do orçamento.
4. Para incluir um serviço, use + Adicionar item na barra da planilha e escolha a Etapa que recebe o item, ou use Mais ações da etapa → Adicionar item, que já traz a etapa escolhida.
5. Revise unidade, quantidade, composição e preço de cada item. Unit. sem BDI é o custo que você digita; Unit. com BDI e Total com BDI são calculados com o BDI (Benefícios e Despesas Indiretas) da linha. Use Colunas para mostrar ou ocultar campos opcionais e Recolher todas ou Expandir todas para navegar pelas etapas. No celular, cada item aparece como um cartão. Abra Opções da planilha para acessar Colunas, Recolher todas ou Expandir todas e Adicionar pavimento. Use Ver composição, junto ao total, para conferir o custo direto, o BDI e o valor por metro quadrado ou a quantidade de itens. A fonte e a data dos preços ficam em Dados e versões.
6. Em Composições próprias, confira a versão e a quantidade de itens na área Exportar composições do orçamento. Use Exportar em Excel para baixar a planilha ou Exportar em PDF para abrir a prévia. Para salvar o PDF, escolha Gerar relatório. Em Configurar PDF das composições, ajuste papel, orientação, margens, tamanho do texto, colunas e larguras. Desmarque Uma composição por página para aproveitar o espaço disponível ou marque para iniciar cada ficha em uma página. Use Aplicar à prévia para conferir, Configurar PDF para reabrir os ajustes e Imprimir / salvar PDF para concluir. Restaurar padrão volta à página A4 em paisagem, com composições em sequência. Use Salvar como padrão para guardar papel, orientação, margens, texto, colunas, larguras e a opção Uma composição por página. O padrão é reaplicado nas próximas exportações deste tipo, para seu usuário e empresa, neste navegador. Aplicar à prévia e imprimir não mudam o padrão salvo. Para trocar o padrão salvo pelo inicial, use Restaurar padrão e depois Salvar como padrão. Os dois arquivos apresentam uma ficha por item com composição própria da versão aberta. Cada ficha mostra os componentes, coeficientes e custos parciais. No fechamento do PDF aparece somente o custo unitário utilizado sem BDI, arredondado para duas casas decimais. Valores monetários do PDF e do Excel são exibidos com duas casas; os cálculos e valores gravados mantêm sua precisão. O Excel também conserva as colunas de soma e diferença para conferência. Somente auxiliares próprias são detalhadas, com seus subtotais e coeficientes acumulados. Composições SINAPI e ORSE permanecem identificadas por fonte, código, descrição, unidade, coeficiente e custo; seus analíticos internos ficam fora do relatório e podem ser consultados diretamente na fonte. Os auxiliares explicam o custo do pai: não some novamente os níveis. As memórias gravadas no item têm prioridade e seus preços são preservados. Confira os avisos de preço ausente, memória própria indisponível, referência circular ou parcela adaptada antes de entregar ao auditor. Uma parcela adaptada sem memória própria não é substituída pelo analítico integral da base. No Excel, Composições resume os valores, Fichas reúne o detalhamento por item e Componentes permite filtrar os caminhos e níveis. O catálogo da empresa e as outras versões ficam fora da exportação. Exportar não salva alterações no orçamento nem cria custo ou pagamento.
7. Confira os totais, salve as alterações e use a saída de relatório disponível. No PDF do orçamento completo, escolha Gerar relatório. Confira obra, versão do orçamento, base de preços e totais na prévia. Se aparecer Data-base não informada, confira a data na versão de origem antes de usar o relatório. No celular, role a planilha na horizontal para ver todas as colunas. Em Configurar PDF do orçamento, marque o conteúdo e as colunas que deseja mostrar. No celular, role apenas os campos de configuração. As ações ficam visíveis no rodapé. Escolha uma Coluna para ajustar e altere a largura. Em Página, escolha papel, orientação, margens e tamanho do texto. Use Aplicar à prévia para conferir o resultado e Configurar PDF para reabrir as opções. Quando estiver pronto, use Imprimir / salvar PDF. Restaurar padrão recupera os ajustes iniciais. Use Salvar como padrão para reutilizar os ajustes nas próximas exportações do orçamento, para seu usuário e empresa neste navegador. Orçamento e composições guardam padrões separados. Aplicar à prévia e imprimir não alteram o padrão salvo; para guardar novamente os ajustes iniciais, restaure e use Salvar como padrão. Ocultar o BDI muda a apresentação do relatório; os preços aplicados continuam os mesmos.
8. Na planilha de uma obra, abra Mais ações do item e escolha Preparar solicitação em Compras. Confira o item, os materiais vinculados e a quantidade de referência. Informe a data em que a obra precisa receber e a quantidade a comprar. Revise a unidade de compra e formalize a solicitação. Se a versão da obra mudou, abra a versão atual e repita a preparação.
9. Em Análises e ferramentas, abra Conferência do orçamento inteiro. Use Tipo de ocorrência para ver A medir, A cotar ou Fora do escopo. Filtre por Etapa da ocorrência ou busque pelo item. Selecione a ocorrência para abrir a linha e revisar quantidade, preço ou composição.
10. Em uma versão editável, use Excluir do escopo somente depois de confirmar que o serviço pendente não faz parte da obra. Informe o Motivo da exclusão e confirme. Use Fora do escopo para consultar o responsável e a data ou para Reincluir no escopo. Alterar os dados do serviço pode reabrir a pendência.
11. Confira Total parcial na tela, no PDF e no Excel enquanto houver serviços a medir ou a cotar. No PDF, as exclusões aparecem junto aos itens. No Excel, consulte a aba Fora do escopo para ver os motivos e responsáveis.
12. Em Dados e versões, use Comparar revisões para consultar as diferenças por serviço entre versões do mesmo orçamento.
13. No botão Ajuda, abra Manual completo para consultar os guias Hierarquia de seis níveis e Comparar revisões. Ao fechar a ajuda, você volta ao orçamento e aos filtros que estava usando.
14. Em Novo orçamento, percorra os campos e confira a base de preços. Use Criar ou Cancelar no rodapé do formulário.
15. Em Copiar de outra obra, confira a obra e o orçamento de origem antes de escolher Copiar no rodapé. Se algum item da origem estiver sem etapa, a cópia é feita e esses itens entram na etapa Sem etapa — conferir do orçamento novo; mova cada um para a etapa correta antes de aprovar. Na edição dos dados, o rodapé também reúne as ações para salvar e cancelar.
16. Para imprimir a tabela de sapatas, abra Memória de cálculo e expanda Dimensões, armaduras e conferência das sapatas. Use PDF / Imprimir e confira a prévia em A3 paisagem.

### Como conferir se deu certo

A versão consultada contém os itens e totais esperados. Quantidade × Unit. com BDI confere com o Total com BDI de cada item.

### O que merece atenção

Não altere quantidades só para ajustar o total. Confira a versão antes de editar. Quando aparecer Data-base não informada, registre a data dos preços em Dados e versões → Dados antes de usar o orçamento como referência. Duas ou mais pessoas podem editar o mesmo orçamento ao mesmo tempo: alterações em itens ou campos diferentes são combinadas. Quando você não tem alteração aguardando envio, o que outra pessoa salvou aparece na sua tela em cerca de um minuto; para ver na hora, recarregue a página. Se duas pessoas mudarem o mesmo valor, quem salvar depois vê o aviso e escolhe o valor em Resolver salvamento. Se o seu perfil não puder alterar uma área da mesma edição, como os dados da obra, essa parte volta à versão salva com um aviso e o orçamento é gravado normalmente.

<a id="guia-plan"></a>

## Planejamento

Distribuir os serviços no tempo e acompanhar o andamento.

### Antes de começar

Confirme a obra e o orçamento usado no planejamento.

### Como fazer

1. Logo após selecionar a obra, confira a versão em Orçamento em uso no cronograma. Na planilha de Orçamento, Controle ativo indica a versão que serve de referência. Compare revisões antes de trocar essa base. Em Dias, os botões marcados mostram a semana de trabalho. Confira o ano dos feriados. Use Fechar para sair ou Salvar calendario para aplicar.
2. Confira a obra e o cronograma. Se as etapas estiverem pendentes, use Atualizar cronograma pelo orçamento. A abertura da tela só consulta o plano. A ação exige permissão de edição e disponibilidade para salvar.
3. Se aparecer Resolver salvamento, confira a edição protegida antes de continuar. Após falha de armazenamento, use Verificar armazenamento na recuperação; após conflito, consulte a versão atual e faça a escolha indicada. A abertura da tela não deve reenviar uma edição recusada.
4. Selecione as atividades e revise os vínculos com o orçamento. Se aparecer Vínculos do cronograma exigem conferência, confira com o administrador os planos, as tarefas e as identificações das versões. Não apague uma tarefa nem escolha um orçamento só pela semelhança do nome. Enquanto houver ambiguidade, a tela permite escolher outra obra e ler a orientação, sem editar o cronograma.
5. Defina datas e duração no cronograma.
6. Compare Evolução informada e Valor do avanço informado com Medição aprovada. Consulte o boletim em Avanço físico e confira os vínculos por item, mesmo com 100% por valor. Em Resultado no DRE, consulte o custo do mês, se tiver acesso.
7. Em Materiais e compras, escolha a etapa e confira necessidade, insumos e estoque livre. Em Pedidos da etapa, veja previsão e recebimento dos pedidos vinculados à solicitação. Use Abrir pedido para conferir as remessas em Compras. Estoque e pedidos por material abrangem a obra inteira.
8. Para aprovação e versões preservadas, abra Linha de base aprovada e índice de prazo (SPI). Prepare uma proposta, confira os itens e calendário e solicite aprovação ao administrador ou à diretoria. A Ajuda passa a mostrar o guia específico enquanto essa área estiver aberta. Fotografias legadas de datas não calculam SPI.
9. Evolução informada acompanha os percentuais do planejamento. O avanço oficial depende de boletins técnicos aprovados, disponíveis em Avanço físico. Abra Escala, calendário e colunas quando precisar ajustar a visualização.
10. Com o cronograma vazio, use Atualizar cronograma pelo orçamento no próprio cronograma; se o plano já está alinhado ao orçamento, use Adicionar etapa do orçamento. Depois ajuste as datas.

### Como conferir se deu certo

O cronograma mostra as atividades nas datas esperadas. Completar um vínculo antigo preserva as tarefas já planejadas, suas datas, progresso e linha de base.

### O que merece atenção

Linha de base é a referência aprovada para comparação; confira antes de substituí-la. A sincronização do cronograma não confirma compras, estoque, custos ou pagamentos na Demonstração do Resultado (DRE).

### Quando o fluxo acontece de outro jeito

- **Necessidade e compra parcial:** Na consulta temporal do Financeiro, confira a necessidade revisada e a quantidade comprovada por item. A diferença exige decisão em Compras. Conversão sem fator ou vínculo sem identidade ficam para conferência.
- **Entrega posterior à etapa simulada:** Abra o pedido para revisar o prazo com Compras. A simulação não reagenda nem muda o vencimento financeiro.

<a id="guia-plan_suprimentos"></a>

## Marcos e Curva A

Relacionar os insumos de maior impacto do orçamento aos prazos da obra.

### Antes de começar

Confira a obra, o orçamento com insumos vinculados e o cronograma. A aprovação da proposta exige administrador ou engenheiro auditor.

### Como fazer

1. Selecione a Obra. No celular, use Áreas dos suprimentos estratégicos para escolher a consulta.
2. Em Visão geral, use Gerar proposta ABC e revise a proposta antes de Aprovar proposta, quando seu perfil permitir.
3. Escolha o Perfil de fornecimento e use Gerar planos dos itens A depois da aprovação.
4. Consulte Insumos A, Gantt de suprimentos e Detalhe para conferir necessidade, prazo sugerido e compromisso.
5. Em Configuração, confira os limites das classes A e B e os perfis de prazo de fornecimento.
6. Se os itens do orçamento não têm composição com materiais, Gerar proposta ABC fica bloqueado e o aviso diz o que detalhar no Orçamento.

### Como conferir se deu certo

Os planos dos itens prioritários mostram necessidade e prazo para revisão.

### O que merece atenção

A Curva A destaca itens de maior peso; gerar proposta ou plano não confirma compra nem entrega. Alterar parâmetros não modifica propostas já aprovadas.

<a id="guia-projetos"></a>

## Projetos

Organizar o acompanhamento dos projetos de engenharia.

### Antes de começar

Confira o projeto, a obra e seu responsável.

### Como fazer

1. Localize ou cadastre o projeto, conforme seu acesso.
2. Abra o projeto para consultar tarefas, documentos e registros disponíveis.
3. Atualize a atividade ou o acompanhamento e confira o retorno.
4. Os filtros e a Visualização da carteira (Quadro por etapa ou Lista) aparecem a partir do primeiro projeto. Atividades usa o mesmo Quadro por etapa.

### Como conferir se deu certo

O projeto apresenta a informação atualizada na área correta.

### O que merece atenção

Ao usar o controle de tempo, confira a sessão ativa e encerre-a ao concluir a atividade. Se aparecer Prazo inválido, confira o prazo em Editar projeto ou Editar na atividade. Se aparecer Data inválida no histórico, confira a data com a equipe responsável.

<a id="guia-rdo"></a>

## Diário de obra

Levantar diariamente as atividades e a produção da obra, sem repetir dados já cadastrados.

### Antes de começar

O engenheiro deve conferir a obra, a data, o planejamento, o orçamento de controle e o ponto do dia. Se aparecer Nenhuma obra disponível, confirme o cadastro e seu acesso à obra.

### Como fazer

1. Pesquise por código, obra ou descrição. No celular, toque em Filtros para ajustar datas, obra, status e clima.
2. Abra Novo relatório ou o diário em preparação. Se você veio pelo Placar das obras, confira a obra e a data selecionadas. Um diário em branco só é registrado ao salvar um preenchimento.
3. Use a faixa Etapas obrigatórias do Diário de Obra para ir à seção que precisa conferir.
4. Leia as atividades previstas no planejamento e use Levantar para abrir a atividade, ou + Serviço para outra atividade.
5. Selecione o serviço. Quando houver um único item na etapa, o vínculo orçamentário e a unidade vêm preenchidos. Caso contrário, escolha Item do orçamento da atividade uma vez.
6. Use Vincular equipe presente do ponto e confira quem realmente executou. Registre Quantidade executada hoje, inclusive zero se não houve produção aceita. O acumulado anterior revisado sugere o novo percentual; confira o Progresso acumulado.
7. Horas do ponto vêm dos horários completos, com intervalo descontado. Se a pessoa participou de várias atividades, distribua Horas nesta atividade sem superar sua jornada. Horários pendentes devem ser resolvidos no ponto.
8. Salve o serviço e confira a confirmação do servidor. Complete o relato e o clima de manhã e tarde. O clima noturno é opcional.
9. No registro fotográfico, use Usar câmera para fotografar na hora ou Escolher da galeria para enviar uma imagem já salva no aparelho, uma de cada vez, e preencha Legenda da foto. Se aparecer Formato de foto não suportado, use a câmera ou escolha uma imagem JPG ou PNG. O campo quebra o texto em linhas para facilitar a leitura no celular. Se o envio falhar, permaneça no diário e use Tentar enviar foto novamente. Aguarde a confirmação do salvamento antes de sair. Ao reabrir o diário em preparação, confira a atividade, a foto e a legenda. Use PDF para conferir o rascunho. Cada página impressa de um rascunho traz a indicação Rascunho / não concluído no rodapé.
10. Em Reflexão técnica por IA, use Sugerir pendência após salvar o relato ou uma legenda. Confira o trecho da evidência. Edite Pendência sugerida sem inserir quebras de linha. Se apagar todo o texto, escreva a pendência novamente para poder aplicá-la. Se a aplicação estiver desabilitada por uma quebra, remova-a. Use Aplicar pendência ao rascunho para registrar somente esse texto ou Rejeitar sugestão para descartá-la. Se o diário mudar, solicite outra proposta. Você pode preencher o diário manualmente se a sugestão falhar.
11. Faça a revisão técnica e use Concluir relatório. Apenas o engenheiro pode revisar e concluir.
12. Após concluir, use Consultar no histórico para conferir Produção do dia, Unidade registrada, Item do orçamento, Progresso acumulado e horas de cada pessoa. PDF abre a impressão com os mesmos dados. Horas de atividade única identificam o ponto consultado e a data; divisões explícitas aparecem como apropriação registrada. Registros antigos mostram Não informado quando não possuem o dado.
13. Em Previsões gerenciais, os dados confirmados alimentam automaticamente saldo a executar, produtividade e dimensionamento.
14. Em Novo serviço, confira Orçamento de controle da obra antes de escolher o item e informar a produção. Se a base estiver ausente, confira a versão aprovada em Obras → Orçamento.
15. Se só a obra escolhida não tem diário, use Ver diários de todas as obras.

### Como conferir se deu certo

O levantamento fica vinculado à atividade, ao item do orçamento, às pessoas e à data. As previsões consultam somente os diários concluídos e revisados.

### O que merece atenção

RDO significa Relatório Diário de Obra. O ponto não comprova qual atividade foi executada nem sua quantidade; o engenheiro registra esses fatos. Diário com ponto incompleto pode ser documentado, mas sua produtividade fica pendente. Alterar serviços invalida a revisão anterior. Reabertura ou cancelamento retira a produção da previsão. Duplicar um diário cria um rascunho sem copiar produção, equipe ou uso de equipamento de outro dia. Fotos, voz e sugestões de IA exigem revisão e não viram medição confirmada automaticamente.

<a id="guia-conferencia"></a>

## Conferência

Registrar vistorias e validar correções.

### Antes de começar

Confira obra e responsável pela vistoria.

### Como fazer

1. Ao chegar de uma tarefa da Comunicação, Pendência de origem identifica o achado aberto por vínculo. Mostrar todas as pendências amplia a consulta dentro da mesma vistoria. Use Voltar a Comunicação para retornar sem registrar uma validação.
2. Confira Escopo do ranking. Na central, o ranking compara todas as obras disponíveis; o filtro Obra seleciona a lista de conferências. Ao abrir uma obra fixa, o ranking se limita a ela.
3. Abra a foto. Em Ferramentas e zoom, escolha ferramenta, cor e espessura.
4. Desfazer recupera Limpar anotações. Salvar preserva o original; no formulário, confirme também Salvar achado.
5. Fechar ou Escape pede confirmação das alterações. Continuar editando mantém o rascunho. Ao fechar o editor, o foco do teclado volta à miniatura que abriu a foto, quando ela continua disponível.
6. A pessoa atribuída envia a correção; o vistoriador valida.

### Como conferir se deu certo

Confira a situação da pendência após validar.

### O que merece atenção

Enviar foto de correção não encerra a pendência. A validação cabe ao vistoriador ou administrador.

<a id="guia-med"></a>

## Avanço físico

Acompanhar a quantidade de serviço executada na obra.

### Antes de começar

Confira a obra, o período e os serviços do orçamento. Se aparecer Nenhuma obra disponível, confirme o cadastro e seu acesso à obra.

### Como fazer

1. Confira Orçamento de controle da medição no início da tela. Em Evolução por serviço, use Buscar serviço da medição para conferir os avanços. O boletim aprovado registra o avanço oficial da obra. Use Gerar faturamento e confira valor, competência e vencimento. Ver cobrança abre a parcela quando seu perfil permite.
2. Abra os serviços a medir.
3. Informe ou confira as quantidades executadas e as evidências.
4. Revise os totais e salve a medição na competência correta.
5. Use Buscar serviço da medição para localizar um serviço sem alterar os demais. Evolução por valor pondera o valor dos serviços; sem valores vinculados, mostra Sem base de valor. No Planejamento, a média pondera a duração. O avanço oficial depende dos boletins técnicos aprovados; informar percentuais não substitui essa aprovação.
6. Na lista, confira o intervalo de resultados. Anterior e Próxima mostram até 12 registros por página; a busca considera toda a lista disponível, não só a página atual. Alterar o recorte volta à primeira página. Totais e relatórios continuam usando o conjunto completo.
7. Sem serviços no Planejamento, Confirmar medição fica bloqueado com o motivo ao lado; use Abrir Planejamento ou Medir terceirizados.

### Como conferir se deu certo

A evolução registrada corresponde ao serviço conferido.

### O que merece atenção

Medição de execução e recebimento financeiro são etapas diferentes.

<a id="guia-est"></a>

## Estoque

Acompanhar materiais que entraram, saíram ou foram transferidos.

### Antes de começar

Confira a obra, o material e a unidade de medida.

### Como fazer

1. Consulte o saldo e o histórico do material.
2. Registre a movimentação disponível com quantidade e motivo.
3. Confira o saldo e a movimentação após a confirmação.
4. Em Movimentos, use Abrir pedido seguido do número para consultar a compra de origem. A ação aparece quando a entrada tem um pedido vinculado e seu perfil pode abrir Compras. Na tela geral, confira todas as obras listadas antes de gerar reposição.
5. Em Cadastros e análises, abra Insumos ou Composições. Ao cadastrar ou editar, use Salvar ou Cancelar no rodapé.
6. Para lançar uma entrada, perda, devolução ou ajuste, use Registrar movimento no alto da tela. O formulário abre com o tipo Entrada; troque o Tipo se for outro movimento. Material comprado pela empresa entra pelo recebimento do pedido em Compras: não registre de novo aqui.
7. Baixar insumos de um serviço tira do estoque da obra os materiais da composição do serviço executado; confira a prévia antes de confirmar. Transferir para outra obra envia o material; o saldo muda na obra de destino quando ela confirmar a chegada.
8. Abaixo do mínimo fica em vermelho só quando há itens a repor.

### Como conferir se deu certo

O histórico explica a mudança do saldo do material.

### O que merece atenção

Compra e pagamento não comprovam entrada física. Evite duplicar uma entrada já feita pelo recebimento do pedido.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-cmp"></a>

## Compras

Acompanhar a compra desde a necessidade até a entrega.

### Antes de começar

Confirme a obra e o material necessário.

### Como fazer

1. Na Fila de trabalho, escolha Tabela ou Kanban em Visualização. Busca, obra, etapa e prazo são os mesmos; exportar considera todo o recorte. A visão fica salva por usuário neste navegador; filtros e agrupamento são preservados ao navegar na sessão. No Mapa gerencial, Abrir Kanban da fila abre esse mesmo quadro.
2. Clique no código para consultar a ficha rápida; use a próxima ação para continuar. Confira a necessidade da obra, o estoque e os pedidos em aberto. Registre ou localize a solicitação.
3. Compare as propostas e condições, registre a decisão e acompanhe o pedido. Aprovações pendentes ficam sinalizadas, sem impedir o andamento.
4. Em Pedidos, abra Mais ações do pedido, escolha Cancelar pedido e informe o motivo. Se já houve recebimento, estorne pelo Estoque antes de cancelar.
5. Registre a entrega física para dar entrada no estoque. Vincule a nota e registre os pagamentos reais quando ocorrerem; essas etapas podem acontecer em outra ordem.
6. Para conferir uma solicitação que veio da planilha, abra Solicitar e escolha Conferir origem da solicitação. Na ficha, use Abrir item no Orçamento para voltar ao item e à versão de origem, se seu perfil tiver acesso. A quantidade do orçamento é uma referência. A quantidade a comprar é a que você confirmou na solicitação. Se aparecer Conferir envio anterior, use esse botão para retomar a mesma solicitação.
7. Em Orçado × comprado, selecione uma obra e abra Panorama por insumo. Use Buscar insumo e compare cada etapa na unidade indicada. A mesma necessidade pode aparecer em mais de uma coluna. Orçado depende do orçamento de controle aprovado e de vínculo e unidade conferidos.
8. Use Conferir origens na linha do insumo para abrir seus pedidos, cotações e solicitações. Se seu perfil permitir, use Abrir item no Orçamento. O valor unitário mostrado na origem vem do pedido. Use Ver histórico de preços deste insumo para comparar por obra, período, fornecedor e unidade. Em Preço comparado, escolha o preço dos itens ou o custo final documentado. Voltar ao panorama por insumo recupera a busca e a origem que você estava conferindo.
9. Use Exportar para Excel para baixar as abas Panorama por insumo e Origens por insumo com a busca atual. Se houver orçamento de controle, a aba por etapa mantém o recorte completo da obra. No histórico, Exportar histórico filtrado para Excel usa o período, a base e os filtros da consulta.
10. Em Pagamentos, se o seu perfil permitir, use Conferir despesas administrativas para abrir Despesas operacionais no DRE Empresa. Confira a categoria e o centro de custo no registro original. Use Voltar a Compras para retomar a consulta.
11. Na Fila de trabalho, abra o registro e use a Próxima ação. Analisar solicitação fecha a ficha de consulta e posiciona a solicitação exata em Solicitar; confira o número destacado antes de agir.
12. O campo Obra da barra (Muda a Obra em foco) troca também a obra das telas que seguem a Obra em foco, como Financeiro, Estoque, Planejamento e Diário de obra. Algumas telas, como Dashboard e DRE empresa, não seguem essa escolha. Sem compras na fila, o aviso Nenhuma compra em andamento traz Começar uma solicitação, que abre o mesmo formulário de Nova solicitação: é o primeiro passo de toda compra.

### Como conferir se deu certo

Você sabe em que etapa a compra está e qual é a próxima ação.

### O que merece atenção

No Kanban, arrastar só prepara etapas válidas; confira o formulário e confirme. A ação do cartão também funciona sem arrastar. Concluídos ficam no histórico. Os avisos orientam sem travar etapas. Cada registro conserva sua situação: receber não paga, pagar não aprova a conferência fiscal e consultar a ficha não altera dados.

### Exemplo ilustrativo

A obra precisa de 10 sacos de cimento. Registre a necessidade em Solicitar, compare as propostas em Cotar e acompanhe o pedido até a entrega em Receber.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-cmp_solicitacoes"></a>

## Compras · Solicitar

Informar uma necessidade de material.

### Antes de começar

Tenha obra, descrição, unidade, quantidade e data necessária.

### Como fazer

1. Ao chegar de Minhas aprovações, a solicitação de origem fica destacada na obra correspondente. Consulte o registro e use Voltar a Minhas aprovações para retornar. Abrir a solicitação não aprova nem altera seu fluxo.
2. Abra Solicitar e use Nova solicitação.
3. Em Entrada assistida, cole a lista em texto ou use Abrir arquivo TXT e depois Ler texto localmente. Confira os vínculos em Revisar leitura local.
4. Revise obra, data necessária, materiais, quantidades, unidades e etapa do orçamento; preencha os dados ausentes.
5. Se o material serve a várias etapas, use Dividir entre etapas no item e informe a quantidade ou o % de cada etapa; o pedido herda a divisão.
6. Use Formalizar e enviar para Compras e aguarde a confirmação do servidor. Consulte Texto original da entrada assistida na solicitação.
7. Confira Unidade de compra e o conteúdo de cada embalagem na unidade de referência. Use a embalagem ou o certificado do fornecedor: descrição, bitola e comprimento não definem o fator automaticamente. Ao trocar unidade ou comprimento, confira e informe o fator novamente.
8. Os botões Cancelar e Formalizar e enviar para Compras ficam no rodapé enquanto você percorre os campos. Se a solicitação tiver dados inválidos, confira o primeiro campo destacado. Ao sair com alterações, use Continuar editando para voltar ao formulário.
9. Em Solicitar, selecione Todas as obras. Abra Negociação entre obras quando houver solicitações recentes do mesmo insumo vinculado. Confira as quantidades na unidade do cadastro. Use Abrir cotação para revisar a proposta ou Preparar cotação para usar os dados da solicitação. Para comparar valores, confirme as propostas completas de um mesmo fornecedor. Confira a alçada no total de cada cotação. Cada obra confirma seu pedido, recebe e registra sua nota no fluxo habitual.
10. Use Título da solicitação para dar um nome curto à compra, como Complementos hidráulicos. O campo é opcional e não muda o número. Na lista, cada solicitação ocupa uma linha: use Ver detalhes ao lado do título para abrir os materiais. No detalhe, use Cotar item em um material ou Cotar todos os itens; Voltar à lista retorna à mesma posição. Na busca, digite o código, o título ou o nome de qualquer material, com ou sem hífen e acento.

### Como conferir se deu certo

A necessidade aparece na fila com a origem informada.

### O que merece atenção

A formalização cria a solicitação e segue a aprovação da obra. Compra, estoque, nota e pagamento têm seus próprios fluxos.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-cmp_mensagem"></a>

## Compras · Entrada assistida

Preparar uma solicitação de materiais a partir de texto ou print.

### Antes de começar

Tenha a obra, a data necessária e uma lista de materiais. Para ler texto localmente, use uma linha por item ou três colunas de planilha.

### Como fazer

1. Em Nova solicitação, abra Entrada assistida. Cole a lista como descrição; quantidade; unidade ou use Abrir arquivo TXT com texto UTF-8 de até 6.000 caracteres.
2. Use Ler texto localmente. Confira as linhas selecionadas e indique o insumo quando houver mais de um candidato. Corrija no texto as linhas que ficaram fora ou desmarque itens que não devem ser incluídos.
3. Use Usar linhas no rascunho. Se o texto já constar em uma solicitação da mesma obra, use Abrir solicitação existente. Descartar leitura fecha a revisão e mantém o texto no formulário.
4. Revise obra, data e unidades, então use Formalizar e enviar para Compras. Se a resposta se perder, use Conferir envio anterior ou Retomar trabalho salvo após recarregar.
5. Para texto livre ou print, Analisar pedido usa a IA configurada no ERP. PNG, JPG ou WEBP de até 2 MB podem ser colados ou selecionados. Na formalização por esse caminho, o print é guardado no Drive da obra.

### Como conferir se deu certo

O texto local fica disponível em Texto original da entrada assistida no registro confirmado.

### O que merece atenção

A leitura local acontece no navegador. Compartilhe apenas o trecho necessário ao usar a IA. Confirmar a solicitação inicia o fluxo de aprovação da obra.

<a id="guia-cmp_cotacoes"></a>

## Compras · Cotar

Comparar propostas de fornecedores para a mesma necessidade.

### Antes de começar

Confira os itens e as quantidades da solicitação.

### Como fazer

1. Abra ou prepare a cotação dos itens. Item dividido na solicitação mostra as etapas abaixo da quantidade.
2. Registre as propostas e compare preço, frete, descontos e prazo.
3. Escolha a proposta por item, justifique quando recomendado e confirme a decisão.
4. No Comparativo, confira quantos itens pendentes cada fornecedor cotou. Em Decidir e gerar pedidos, revise o fornecedor, o valor, o prazo e a nota do fornecedor em cada item. O total no alto muda com as suas escolhas. A nota resume os últimos 12 meses; sem histórico quer dizer que ainda não há pedidos para avaliar. Use Deixar pendente para comprar o item depois. Ao gerar pedidos, aguarde a confirmação. Se a resposta se perder, use Conferir envio anterior. Após recarregar, use Retomar trabalho salvo e confira os pedidos já gerados.
5. Na cotação, use Adicionar fornecedor no alto da tabela para incluir quantos fornecedores precisar; salve com ao menos 2. Se o fornecedor não tiver um material, marque Indisponível na célula; para todos os itens dele, abra o menu do fornecedor e use Marcar todos como indisponíveis. Se a célula já tiver preço, a tela pede confirmação, porque a marca apaga esse preço. O motivo é opcional; Desfazer volta a esperar o preço, sem recuperar o valor apagado. Item indisponível fica fora do menor preço, do frete dividido e dos pedidos. Deixar o preço em branco quer dizer que o fornecedor ainda não respondeu. Frete, prazo e pagamento ficam em Subtotal e detalhes. No portal, zero quer dizer que o fornecedor não fornece o item; em branco, que ele ainda vai informar o preço.
6. Para comparar uma cotação salva lado a lado, use Abrir mapa completo. Escolha o fornecedor de cada item ou use o botão Usar a sugestão; depois, Revisar decisão abre a conferência. Nada é gravado até você gerar os pedidos. Se outra pessoa mudou a cotação enquanto você editava, o servidor não salva por cima: abra a cotação de novo e refaça a alteração.
7. Se nenhum fornecedor tiver um item, você pode gerar os pedidos dos outros: a cotação continua aberta com o que falta. Com a cotação aberta, em Documentos, anexe arquivos a qualquer fornecedor, mesmo sem preço. Um fornecedor com resposta, documento, envio registrado ou item já decidido não pode ser removido. Buscar nos itens desta cotação só esconde linhas da tela; ao salvar, todos os itens são mantidos.
8. No celular, deslize a tabela para ver os outros fornecedores. Ao preparar uma cotação, use Salvar cotação no rodapé. Cancelar permite voltar à edição ou descartar alterações.

### Como conferir se deu certo

A decisão identifica os fornecedores e os itens atendidos.

### O que merece atenção

Se a proposta tem frete e um dos itens dela já virou pedido, o frete é cobrado inteiro no pedido do saldo, e esse pedido leva todos os itens pendentes dela. O botão Usar a sugestão escolhe a melhor oferta de cada item. Proposta com custos adicionais só entra quando leva todos os seus itens; se comprar tudo de um fornecedor sair mais barato, a sugestão é ele. Desconto, impostos e despesas entram na proporção do valor desses itens, sem passar do total da proposta. A alçada soma todos os pedidos da cotação, menos os cancelados. Na ficha da compra conjunta, abra Custos para comparar as propostas e Itens e orçamento para rastrear os vínculos registrados.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-cmp_aprovacoes"></a>

## Compras · Aprovações

Analisar as decisões de compra que aguardam autorização.

### Antes de começar

Confira o limite e a responsabilidade do seu perfil.

### Como fazer

1. Na Fila de trabalho ou em Aprovações, use Ver aprovação na solicitação desejada.
2. Leia Próxima ação. Confira a obra, a data em que o material é necessário, o prazo da etapa e os aprovadores indicados. Abra Materiais solicitados e Histórico de decisões para conferir a origem e as decisões anteriores.
3. Se você for aprovador da etapa, use Aprovar ou informe o motivo e use Reprovar. Confira a confirmação do servidor.
4. Se aparecer Aguardando configuração, peça à Administração para conferir a aprovação da solicitação. Use Voltar à fila para retomar o mesmo recorte.

### Como conferir se deu certo

A decisão fica registrada e a compra pode seguir a etapa autorizada.

### O que merece atenção

Aprovação comercial não é confirmação de recebimento físico.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-cmp_pedidos"></a>

## Compras · Pedidos

Conferir e acompanhar os compromissos com fornecedores.

### Antes de começar

Tenha o fornecedor, a obra e as condições negociadas.

### Como fazer

1. Localize o pedido e abra sua ficha.
2. Abra Ficha completa · notas e anexos e confira a situação do pedido. Use Ver recebimentos do pedido para conferir o saldo físico e Ver notas fiscais da compra para localizar o documento fiscal. Perfis autorizados podem abrir Ver pagamentos da compra para conferir quem pagou e consultar os comprovantes vinculados. Em Anexos, confira o registro de origem de cada arquivo. Confirme a entrega e a quantidade na obra antes de registrar qualquer entrada.
3. Confira itens, quantidades, entrega, frete e condições de pagamento.
4. Se o material serve a várias etapas, como o aço da obra toda, use Dividir entre etapas no item e informe a etapa e a quantidade ou o % de cada parte. A etapa principal fica com o restante.
5. Use a ação disponível para o estado do pedido e acompanhe a resposta.
6. Compare preços somente na mesma unidade e com conversão conferida. Se a comparação estiver indisponível, confira a unidade de referência, o preço e o fator antes de decidir.
7. Ao preencher um pedido, use Salvar pedido ou Salvar rascunho no rodapé, conforme a situação escolhida. Para sair sem salvar, use Cancelar e confira o aviso antes de descartar.
8. Na ficha completa, abra Conferir chave da NF-e e ID do Pix e cole o identificador do documento disponível. Consulte o registro existente se a busca localizar uma correspondência. Se localizar apenas a saída no extrato, abra a Conciliação para revisar o vínculo. A busca é uma consulta e não confirma nota, pagamento ou entrega.
9. Em Pedidos, ajuste a obra e os filtros antes de Exportar para Excel. A aba Conferência mostra o escopo, as quantidades de linhas e os totais disponíveis. Consulte Recebimentos, Notas fiscais e Índice de anexos. Perfis com acesso financeiro também recebem Pagamentos. O índice lista referências aos anexos; os arquivos originais continuam na ficha.
10. Use Título do pedido para identificar a compra. O pedido criado a partir de uma solicitação ou cotação começa com o mesmo título; mudar um documento não muda os outros. Na lista, use Ver detalhes ao lado do título para abrir itens, entrega e ações do pedido. A busca encontra pelo código, pelo título, pelo fornecedor e pelos materiais.

### Como conferir se deu certo

A ficha do pedido e sua situação correspondem ao combinado.

### O que merece atenção

A divisão não muda o total nem o DRE; cada etapa recebe a parte proporcional à quantidade. Na ficha completa, abra Itens e orçamento para conferir solicitação, cotação, pedido e etapa. Compare a parcela desta compra com o comprometido da etapa. Rascunhos ficam fora do comprometido. Pedido cancelado mantém histórico. Em Pagamentos, perfis autorizados podem conferir obrigação, saldo, baixas e comprovantes. Consulte o documento em Pagamentos ou abra o movimento já vinculado na Conciliação. Os atalhos só consultam registros existentes. Em DRE e caixa, compare comprometido, custo reconhecido e valor pago. Abra o memorial da compra ou o DRE da competência para conferir as notas vinculadas.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-cmp_recebimentos"></a>

## Compras · Receber

Registrar o que chegou fisicamente à obra.

### Antes de começar

Confira a entrega, o pedido e a pessoa que recebeu.

### Como fazer

1. Em Receber, confirme a obra indicada em Obra que recebe o material. O valor da entrada corresponde aos materiais informados no formulário.
2. Localize o pedido aguardando recebimento.
3. Informe somente as quantidades que chegaram e registre a conferência solicitada.
4. Se abriu o recebimento pela ficha rápida, Cancelar, Fechar ou Escape retornam à mesma ficha. Se abriu diretamente pela fila, o cancelamento volta à fila. Cancelar antes de confirmar não registra entrada nem pagamento.
5. Use Dar entrada no estoque e confira o recebido, o saldo pendente e o estoque. Sem confirmação, repita o botão ou, após recarregar, use Retomar trabalho salvo.
6. Na ficha completa, abra Conferência e escolha o pedido. Use Ver histórico de recebimentos para consultar as entregas do mesmo pedido. Se você tiver acesso ao Estoque, o histórico mostra a quantidade de cada entrada vinculada na unidade do cadastro. Entrada no estoque a conferir pede revisão na origem.
7. Se a entrada for recusada por conversão ou unidade incompatível, confira o pedido e o cadastro do material vinculado antes de tentar novamente. O sistema calcula quantidade e custo do estoque pelo pedido e não corrige entradas antigas automaticamente.
8. Se Dar entrada no estoque retornar um erro, leia o aviso acima dos botões e confira as quantidades antes de tentar novamente.
9. Quando o campo avisar sobre a unidade ou o conteúdo da embalagem, confira o item e peça ao responsável pelo pedido para corrigir os dados de origem antes de confirmar.

### Como conferir se deu certo

Compare Pedido, Recebido, Faturado vinculado e A receber por item. Conferência parcial mostra apenas o faturamento com vínculo e unidade conhecidos. O Financeiro pode usar Abrir ficha fiscal para revisar a nota. Na seção Pagamentos, use Consultar em Pagamentos para conferir a obrigação e as baixas já registradas.

### O que merece atenção

Registre o que realmente chegou, mesmo com nota ou pagamento pendentes. Quantidade acima do pedido gera aviso e deve ser conferida com o fornecedor. A entrada de estoque é criada junto com o recebimento; não a repita manualmente. Serviços contratados por medição seguem Terceiros.

### Exemplo ilustrativo

Foram pedidos 10 sacos e chegaram 6: registre 6 e acompanhe os outros 4. Se chegaram 12 de fato, registre 12 e confira o aviso da diferença; não reduza a quantidade apenas para fazê-la coincidir com o pedido.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-fornecedores"></a>

## Fornecedores

Consultar fornecedores e seu histórico de atendimento.

### Antes de começar

Tenha nome ou documento do fornecedor para evitar duplicidade.

### Como fazer

1. Pesquise o fornecedor antes de cadastrar.
2. Confira contatos, identificação e informações disponíveis.
3. Consulte as avaliações e o histórico para apoiar a escolha na compra.
4. Na lista, confira o intervalo de resultados. Anterior e Próxima mostram até 12 registros por página; a busca considera toda a lista disponível, não só a página atual. Alterar o recorte volta à primeira página. Totais e relatórios continuam usando o conjunto completo.
5. No celular, use Buscar fornecedor e abra Obra e período para alterar o recorte. Em Ranking geral, confira o período e a quantidade de pedidos. Toque no nome do fornecedor para ver a nota, as propostas e os documentos de frete da amostra. Em Pedidos da amostra, expanda um pedido para conferir o valor, a cotação vinculada, o prazo cotado e as remessas recebidas com data prevista. Use Abrir pedido, quando disponível, para consultar os itens e os recebimentos na ficha de Compras. Abra Como a nota é calculada para consultar os critérios. Uma nota com poucos registros tem uma base limitada.
6. Sem fornecedores ativos, o ranking mostra Nenhum fornecedor cadastrado; use Novo fornecedor. Se a busca não achar ninguém, use Limpar busca. Obra e Período mudam as notas, não quais fornecedores aparecem.

### Como conferir se deu certo

Você encontrou o fornecedor correto e seus dados de contato.

### O que merece atenção

O histórico apoia a decisão; confira também preço, prazo e condições da proposta atual.

<a id="guia-suprimentos"></a>

## Curva e preços

Comparar consumo previsto, compras e histórico de preços.

### Antes de começar

Selecione a obra e os materiais que quer analisar.

### Como fazer

1. Escolha a consulta de curva, preços ou alertas.
2. Se a curva estiver vazia por causa de uma só obra, o aviso Nenhum material na curva diz o que falta nela. Com várias obras, abra Vínculos do orçamento e planejamento por obra e confira cada uma. Use Abrir Orçamento ou Abrir Planejamento para consultar a obra, se seu perfil permitir.
3. Localize o material e confira unidade, período e fornecedor. Compare registros equivalentes e consulte a origem quando houver diferença.

### Como conferir se deu certo

Você identificou materiais prioritários ou preços a conferir.

### O que merece atenção

Preços com unidades, frete e condições diferentes não são diretamente comparáveis.

<a id="guia-ponto"></a>

## Ponto por obra

Conferir a presença e os registros da equipe em uma obra.

### Antes de começar

Escolha Pessoal de obra, Administrativo ou Todos; depois confira a obra e o período.

### Como fazer

1. Confira a data. O nome abre a ficha conforme seu acesso.
2. Marque Presente, Meio dia ou Falta. Mais opções reúne outras situações, jornada e observações. Para atestado, abra Mais opções e escolha Atestado. Confira funcionário e data, use Selecionar imagem do atestado e depois Confirmar e anexar. Se a imagem ainda não estiver disponível, use Registrar AT e anexar depois. Para completar um atestado já marcado, abra Anexar atestado.
3. Com uma obra selecionada, Todos presentes marca a equipe toda; Todos com falta fica no menu ⋯ do lote e pede confirmação. Use Confirmar equipe sem alterações só quando não houver lançamentos no dia.
4. Transferir fica no cartão; Desligar fica no menu ⋯ ao lado, quando permitido. Confira e confirme; Cancelar não grava.
5. Em dia já finalizado, use Solicitar permissão, escreva o motivo e use Enviar solicitação. O pedido sempre fica registrado e o administrador o vê em Ajustes, Liberações do ponto. Quando o e-mail aprovador está disponível para o seu perfil, a tela mostra o endereço e também prepara um e-mail; sem ele, aparece Sem envio de e-mail e só o registro é feito.
6. Na lista, confira o intervalo de resultados. Anterior e Próxima mostram até 12 registros por página; a busca considera toda a lista disponível, não só a página atual. Alterar o recorte volta à primeira página. Totais e relatórios continuam usando o conjunto completo.
7. No celular, abra Obras com ponto pendente para escolher uma obra que precisa de conferência. Pesquisar no ponto consulta todo o recorte em páginas de até seis pessoas. Abra Ações em lote para ler o alcance e usar Todos presentes ou Todos com falta.

### Como conferir se deu certo

A consulta mostra a pessoa, a data e a obra corretas.

### O que merece atenção

Ausência de batida não confirma falta; registros offline dependem de sincronização. Ao salvar ou sincronizar três dias trabalhados consecutivos na mesma obra nova, a lotação do funcionário ativo é atualizada. Presença e meio período contam; folgas não contam e outra obra interrompe a sequência. Histórico, pontos antigos, pagamentos, desligamentos e decisões posteriores do RH são preservados. Pesquisar no ponto e a paginação organizam somente a leitura. Todos presentes e Todos com falta continuam abrangendo todos os funcionários da obra, data e grupo selecionados, conforme o aviso Ações em lote. Confira esse recorte antes de confirmar o lote.

<a id="guia-ponto_geral"></a>

## Gestão do ponto

Conferir o ponto da equipe no período.

### Antes de começar

Escolha Pessoal de obra, Administrativo ou Todos; depois selecione o período e os filtros de funcionários e obras.

### Como fazer

1. Ao chegar de Revisar ponto na Folha, confira a obra, o mês, o ciclo e o grupo preenchidos. Use Voltar a Folha para retomar a conferência. Se a célula estiver Sem registro, confira o dia antes de marcar uma falta.
2. Localize as situações que precisam de conferência. Se nenhum funcionário aparecer, confira o grupo, período, obra e busca.
3. Abra os registros e compare horários, origem e informações disponíveis.
4. Para alterar a situação, selecione a célula do dia. Use Trocar obra ou selecione o nome da obra exibida para mudar a obra daquele registro. Pelo teclado, use Tab para chegar ao controle e Enter para abri-lo. A grade vai de segunda a sexta; o ponto (·) indica dia sem registro.
5. Ao chegar em Atestado na célula do dia, confira funcionário e data. Selecione uma imagem JPEG ou PNG de até 3 MB e use Confirmar e anexar. Se estiver sem a imagem, use Registrar AT e anexar depois. Use Marcar folga apenas se o dia foi de folga. Nos dias já lançados como atestado, use Anexar atestado. O arquivo fica no prontuário do funcionário, acessível a RH e administradores.
6. Trate as pendências pelas ações autorizadas e confira o resultado.
7. Para corrigir um atestado já registrado, toque em AT, escolha a Nova situação e use Salvar correção. Escolha Sem marcação para limpar o dia. Se o dia estiver bloqueado, obtenha liberação no Ponto por obra. O anexo já enviado fica no prontuário.

### Como conferir se deu certo

As pendências foram conferidas com base nos registros disponíveis.

### O que merece atenção

Batidas do ponto eletrônico são imutáveis; não suponha que uma consulta altere a marcação original. Ver arquivo e Finalizar e arquivar quinzena exigem RH ou administrador com acesso à Gestão do ponto da empresa inteira. A opção Restaurar é do administrador com esse acesso.

<a id="guia-ponto_app"></a>

## Ponto eletrônico (app)

Conferir aparelhos, batidas e fotos.

### Antes de começar

Confira a obra, o aparelho e a conexão Microsoft.

### Como fazer

1. Leia Escopo do ponto. A consulta usa a Obra selecionada nesta tela, independentemente de Obra em foco. Trocar a consulta não transfere funcionários nem altera batidas.
2. Consulte os aparelhos e a sincronização.
3. Confira batidas e fotos. Se nenhuma consulta responder, a tela mostra um só aviso: use Tentar de novo. Consulta falhou ao lado de um cadastro indica que só aquela consulta não respondeu.
4. Trate as pendências permitidas ao seu perfil.

### Como conferir se deu certo

Registros e pendências identificados.

### O que merece atenção

Fotos novas de batidas e cadastro facial vão ao OneDrive, pasta Ponto de Obra; não mova, compartilhe nem apague essa pasta. As antigas ficam no Supabase. Se o envio falhar, mantenha os dados do aparelho e avise o administrador. O Supabase continua necessário. Bata entrada e saída. Almoço 12h–13h descontado sem batidas; saída prevista conforme escala vigente: na escala 5x2 de 42h, seg–sex 16h24; na escala anterior de 44h, seg–qui 17h e sex 16h. Dias completos integram ao receber as batidas. Recupere pendências em Gestão do ponto > Sincronizar batidas do app. Duplicidades exigem justificativa do RH; originais e fechamentos são preservados. Em Documentos fiscais, consulte a prontidão, a auditoria de integridade e as exportações AFD/AEJ. Os comprovantes assinados dependem do serviço privado configurado e das evidências fiscais reais; o programa está registrado no INPI (processo BR512026010318-5), mas a emissão oficial continua bloqueada enquanto o certificado, o atestado técnico e a assinatura não estiverem informados e conferidos na configuração fiscal. A tela mostra a situação formal e as pendências; o registro no INPI não significa conformidade com a Portaria 671. Em Entrega dos comprovantes, selecione o funcionário, confira o telefone sugerido e use Confirmar WhatsApp; preencher não ativa envios. Criar acesso individual entrega uma consulta privada, revogável, de 90 dias.

<a id="guia-equipe"></a>

## Equipes

Conferir vínculos, lotação, remuneração e pendências antes de agir.

### Antes de começar

Confira a empresa e a obra em foco. Para remuneração, pagamentos e gestão de vínculos, use um acesso de RH ou administrador.

### Como fazer

1. Use Pesquisar na equipe. No celular, abra Filtros para combinar Situação da equipe, Filtrar por lotação, Regime da equipe e Pendências da equipe. O resumo continua visível ao recolher os seletores; o contador de Filtros indica escolhas diferentes do padrão. Recolher não apaga escolhas. No computador, os seletores permanecem na barra de comandos.
2. Todas as situações, Ativos, A conferir e Sem lotação resumem a busca, a lotação e o regime. A lista aplica também a situação e as pendências escolhidas; por isso pode conter menos funcionários que o resumo.
3. Confira função, regime e unidade da remuneração, lotação, admissão, pendências e situação. Não informada indica ausência de valor válido; não significa remuneração zero. CLT mensal e Contrato MEI mostram o valor mensal cadastrado.
4. O nome abre a ficha para RH e administradores; outros perfis abrem o PDF. Consultar abre um painel lateral no computador e uma ficha de tela inteira no celular. Voltar à equipe conserva busca, filtros, página e posição.
5. Desligar fica no menu ⋯ da linha, sem abrir a consulta. Informe Último dia trabalhado e Tipo de desligamento e use Confirmar desligamento. Cancelar não grava. Rever saída altera agendamentos; Ver saída consulta uma saída registrada.
6. Se o ERP já protegeu uma alteração pendente que afeta somente Equipamentos, confirme o desligamento na mesma sessão. A pendência pode ser consultada em Resolver salvamento. Se a pendência também afetar o cadastro ou o ponto, resolva-a antes de confirmar.
7. Na lista, confira o intervalo de resultados. Anterior e Próxima mostram até 12 registros por página; a busca considera toda a lista disponível, não só a página atual. Alterar o recorte volta à primeira página. Totais e relatórios continuam usando o conjunto completo.
8. Em Pendências da equipe, Sem validade cadastrada lista quem não tem validade de ASO nem de NR.

### Como conferir se deu certo

A lista mantém os acessos diretos e a consulta apresenta informações complementares sem expandir a linha.

### O que merece atenção

O último dia trabalhado é inclusivo. Ponto e pagamentos são preservados. ASO e NR sem validade informada não confirma documentação regular. O grupo Administrativo não substitui a lotação real na obra. Quem tem acesso restrito a uma obra cadastra e edita somente funcionários dela; para transferir alguém para outra obra ou deixar sem lotação, peça a um RH ou administrador com acesso a todas as obras.

<a id="guia-equipe_ficha"></a>

## Equipes · Consulta do funcionário

Conferir cadastro, valores recebidos e ações do funcionário sem perder a lista.

### Antes de começar

Abra Consultar na linha correta. Valores e ações de gestão exigem acesso de RH ou administrador.

### Como fazer

1. Confira regime vigente, remuneração cadastrada, lotação e admissão. CPF aparece protegido; a chave Pix completa fica no cadastro.
2. Em Recebido pela conciliação, cada mês mostra o total identificado pela data do movimento bancário. Abra o mês para conferir datas, valores, competência da folha e referências do pagamento e do movimento bancário. Use Ver na Conciliação junto do pagamento para abrir somente o movimento bancário escolhido. Esse acesso depende da permissão para a Conciliação e não confirma nem desfaz pagamentos.
3. Entram liquidações de títulos e pagamentos de folha com vínculo explícito confirmado, inclusive associações parciais do caixa. Rateios por obra e espelhos não multiplicam o recebido. Sugestões por nome ou chave Pix e registros sem confirmação não entram.
4. Pagamentos com devolução vinculada ficam fora do total até conferência na Conciliação, mesmo quando a devolução for parcial. Confira avisos de registros fora do total com o Financeiro. Ausência de pagamento conciliado identificado não confirma que o funcionário não recebeu.
5. Confira Documentação e cadastro e as validades registradas. Adiantamentos cadastrados mostram valores originais dos registros; descontos e quitações são conferidos na folha.
6. Editar cadastro abre a edição extensa; Ficha em PDF abre o documento. Rever saída e Reativar ficam à vista. Outras ações do cadastro (⋯) contém Desligar, Arquivar cadastro e, quando disponível, Desvincular da obra.
7. Na Conciliação, use Voltar a Equipes para retornar à consulta do funcionário, com o mês expandido, a posição de leitura e os filtros preservados. Use Voltar à equipe ou Escape para fechar a consulta e continuar na lista.

### Como conferir se deu certo

A consulta apresenta informações já carregadas e suas referências de origem, sem registrar pagamentos ou alterar a folha.

### O que merece atenção

Recebido pela conciliação é uma consulta de caixa, não salário devido, saldo de adiantamento ou custo reconhecido na Demonstração do Resultado (DRE). O cálculo da folha e do DRE não muda. O histórico depende dos dados bancários e vínculos disponíveis no seu acesso. Com restrição por obra, títulos sem rateio comprovado, com rateio entre obras ou de outras obras ficam fora do subtotal e geram o aviso Histórico parcial pelo acesso à obra. Solicite a conferência completa ao RH sem restrição de obra.

<a id="guia-equipe_obras"></a>

## Equipe nas Obras

Conferir a distribuição da equipe.

### Antes de começar

Confira obra, data e sincronização.

### Como fazer

1. Consulte a distribuição por obra. Se a consulta falhar antes de carregar, a tela mostra só o aviso e Tentar de novo; com uma consulta anterior, o aviso diz o horário mostrado.
2. Confira lotação e batidas.
3. Encaminhe as divergências ao responsável.
4. A visão inicial oculta obras sem funcionários no recorte consultado. Abra Obras vazias neste filtro e use Mostrar obras vazias para incluí-las. Os funcionários sem registro continuam na consulta de ausências; ausência de batida não confirma falta.

### Como conferir se deu certo

Conferência concluída.

### O que merece atenção

Fotos novas vêm do OneDrive; antigas, do Supabase. Se a foto falhar, confira a conexão com o administrador; a consulta continua. Esta visão não cria nem encerra batidas. Ausência de registro não confirma falta.

### Exemplo ilustrativo

Uma pessoa está lotada na Obra A, mas registrou o ponto na Obra B. Confira a origem da captura antes de tratar isso como erro.

<a id="guia-terc"></a>

## Terceirizados

Acompanhar contratos e serviços de equipes terceirizadas.

### Antes de começar

Confira a obra, o prestador e o contrato.

### Como fazer

1. Confira Resumo e filas. Na central, os totais e as filas incluem todas as obras disponíveis no seu acesso. Obra do cadastro filtra o Quadro e o Cadastro. Em Obras, o resumo e as filas acompanham a obra aberta.
2. Localize ou cadastre o contrato conforme sua permissão.
3. Confira escopo, valores, itens e documentos.
4. Acompanhe medições e saldos no contrato correto. Custo semanal mostra Não se aplica quando nenhum contrato é pago por semana. Vincular e conferir exige nota fiscal e medição da mesma obra, inclusive nos rateios.
5. No celular, a consulta começa pela lista de contratos. Use os filtros de contratos também no Kanban. Abra Aprovações pendentes para revisar a fila. Saldo das etapas usa os valores das etapas cadastradas; se houver divergência com o contrato, confira a origem antes de corrigir o cadastro.
6. Os perfis Administração, Engenharia, RH, Financeiro e Suprimentos podem lançar contratos. Use Novo contrato, escolha a obra, preencha o prestador, o tipo de contrato e os valores e salve. Para o mesmo prestador em outra obra, use Outra obra no cartão do contrato. Suprimentos não lança medições nem pagamentos: as medições ficam com a Engenharia, e a aprovação e o pagamento, com o Financeiro.
7. Os percentuais mostram até duas casas decimais, com vírgula, para facilitar a leitura. Ao entrar no campo, a precisão completa é apresentada. Sair sem editar não arredonda o valor usado no cálculo. Digite com ponto ou vírgula, ou ajuste a barra deslizante. O valor anterior e a diferença continuam baseados na medição original.
8. Sem contrato pago por semana, a obra mostra sem pagamento semanal.

### Como conferir se deu certo

O contrato apresenta os serviços e o saldo esperado.

### O que merece atenção

Uma medição com nota fiscal reconhecida não pode ser cancelada isoladamente: regularize o documento de origem com o financeiro antes de cancelar. Pagamentos exigem o estorno previsto no fluxo. Vínculos antigos inconsistentes aparecem como pendência financeira; não crie outra despesa para compensar. Medição e nota do mesmo fato reconhecem custo uma vez; pagamento e liberação de garantia não criam outro custo.

<a id="guia-folha_prontuario"></a>

## Folha · Prontuário documental

Consultar atestados e outros documentos privados.

### Antes de começar

Confira a empresa. O acesso é de RH ou administrador.

### Como fazer

1. Em Folha, escolha Prontuário documental e selecione o Funcionário do prontuário.
2. Na lista, procure Atestados e afastamentos e confira a Data no ponto.
3. Use Visualizar para ver o PDF ou a imagem. Use Fechar prévia para voltar à lista ou Abrir para acessar o original.
4. Use Mostrar documentos arquivados para incluir os antigos. Em caso de falha na prévia, use Tentar novamente.

### Como conferir se deu certo

O arquivo selecionado aparece na própria tela. A consulta não altera registros.

### O que merece atenção

Confira o funcionário antes de abrir o arquivo.

<a id="guia-folha_pendencias"></a>

## Folha · Pendências do RH

Resolver pendências por funcionário e mês.

### Antes de começar

Acesso para RH e administradores.

### Como fazer

1. Use Organizar pendências do RH ou escolha Pendências do RH em Áreas da folha.
2. Selecione Funcionário das pendências e Competência das pendências.
3. Siga Abrir cadastro, Abrir gestão do ponto, Abrir holerite ou Abrir folha e Abrir provisões. Para CLT, Abrir fechamento por obra leva ao dia e à obra da conferência.
4. Revise o destino. Voltar a Folha retoma as pendências.

### Como conferir se deu certo

Atalhos não gravam dados. Provisões mantêm a base salva ou mostram uma estimativa.

### O que merece atenção

CLT é o vínculo pela Consolidação das Leis do Trabalho. Registro ausente não comprova falta. Confira o ciclo: a quinzena de 21 a 05 atravessa dois meses. Trocar de área com edição pendente pede confirmação de descarte.

<a id="guia-folha"></a>

## Folha

Conferir o cálculo e os documentos da folha de pagamento.

### Antes de começar

Escolha Pessoal de obra, Administrativo ou Todos e selecione a competência, isto é, o mês de referência.

### Como fazer

1. Para RH e administradores, Organizar pendências do RH reúne cadastro, ponto, holerite e provisões.
2. Em Projeção da quinzena, confira as diárias em Memória de cálculo. Sem equipe no corte, dias em branco ficam pendentes com reserva zero. Para datas futuras, vale a equipe do dia. Pontos confirmados e salários fixos mantêm seu valor.
3. Abra o cartão do funcionário. Em Composição do valor bruto, confira dias e valores de trabalho, atestados e feriados pagos. A data abaixo de Atestados é a do dia lançado no ponto.
4. No celular, abra Competência e escopo para trocar o período ou a obra. Use Buscar funcionário na folha e Próxima para localizar pessoas sem alterar os totais.
5. Com bloqueio no fechamento, Revisar ponto é a ação principal. Em Pendências para conferir, dias sem registro até hoje conta só dias já passados. O cartão do funcionário repete esse número com sem valor: dia sem registro não soma ao pagamento. Em cinza, os demais dias da quinzena, que incluem os que ainda não chegaram. Borda esmaecida nas abas indica que há mais abas ao lado.
6. Em Fechamento da quinzena, Desconto por atraso: se o RH decidir dispensar os descontos de entrada, marque Não descontar atrasos nesta quinzena. A prévia recalcula a folha dos diaristas de todas as obras, mesmo se houver filtro. A opção já vem desmarcada.
7. Use Gerar PDF para consultar a seção Composição do valor bruto ou Exportar Excel para abrir a aba Composição do bruto. Os dois mostram as datas dos atestados e os valores no recorte escolhido.
8. Abra Composição do pagamento para conferir o líquido. Selecione Todos e Todas as obras, abra Fechamento da quinzena, use Fechar quinzena e revise os valores em Confirmar fechamento.
9. Depois que um funcionário fica sem obra em Equipes, os dias sem ponto aparecem em Todas as obras. Confira essas pendências nesse recorte antes do fechamento.
10. Em Fechamento da quinzena, abra Ver atestados pendentes para conferir os nomes e as datas. Anexe as imagens no ponto e use Conferir anexos novamente. O ERP libera o fechamento quando todos os atestados tiverem imagem e as demais pendências forem resolvidas.
11. Use Revisar ponto para abrir Gestão do ponto com a mesma obra, o mesmo mês, ciclo e grupo. Use Voltar a Folha para voltar com a consulta preservada.
12. No celular, Buscar funcionário na folha consulta todo o recorte em páginas de até seis pessoas. Abra Indicadores da área para consultar os totais e Pendências para conferir para ver a lista de alertas da quinzena, quando houver.
13. Em Confirmar fechamento, confira o valor líquido de cada pessoa e os valores distribuídos por obra. A soma por obra precisa coincidir com o líquido até o centavo. Se houver aviso de valores divergentes ou título duplicado, atualize a tela e confira a folha antes de tentar novamente.
14. Em Holerites CLT, revise, confirme e use Salvar demonstrativo. Em Título a pagar, use Gerar título a pagar para colocar o líquido na carteira. Confira o saldo no mesmo holerite. Para corrigir um título, desfaça a conciliação quando houver baixa, use Cancelar título CLT e informe o motivo antes de revisar e gerar novamente.

### Como conferir se deu certo

Ao fechar, o ERP grava a escolha e cria os valores a pagar. O custo de mão de obra no DRE acompanha o fechamento.

### O que merece atenção

A opção trata apenas atrasos. Faltas, meios períodos, sindicato e adiantamentos seguem suas próprias regras. A dispensa exige que o ponto esteja disponível e as competências financeiras da quinzena estejam abertas. Fechar ou emitir a folha não comprova pagamento. Conferir anexos, fechar ou reabrir a quinzena exige RH ou administrador com acesso à Folha da empresa inteira.

### Exemplo ilustrativo

Para conferir a folha de outubro, selecione a competência de outubro e revise os funcionários e descontos antes de fechar.

<a id="guia-resc"></a>

## Rescisão

Conferir parcelas e descontos da rescisão.

### Antes de começar

Tenha a pessoa, a data e o motivo do desligamento.

### Como fazer

1. Confira funcionário, parcelas e descontos.
2. Limpar cálculo pede confirmação. Continuar editando mantém o rascunho; o histórico é preservado.
3. Revise com o RH antes de Salvar no histórico, a ação principal. Gerar PDF e Salvar no histórico ficam disponíveis depois do cálculo.

### Como conferir se deu certo

Confira o registro salvo no histórico.

### O que merece atenção

Confirme os valores com o RH. Aviso prévio indenizado usa 30 dias fixos: um valor mensal, ou metade no acordo. Os 3 dias por ano de casa da Lei 12.506/2011 não entram no cálculo.

<a id="guia-rh_indic"></a>

## Indicadores de RH

Consultar os indicadores da equipe e do período.

### Antes de começar

Confirme período, obra e demais filtros.

### Como fazer

1. A faixa mostra ativos, saídas agendadas, adiantamentos em aberto e documentação vencida; admissões e desligamentos do mês ficam logo abaixo.
2. Zero vencido com ativos sem validade informada não significa documentação em dia: cadastre as validades em Equipes.
3. Confira os totais e a lista que explica o resultado, quando disponível.
4. Abra o cadastro ou registro de origem para esclarecer divergências.
5. Este painel mostra quadro, movimentação, adiantamentos e documentação. Para valores de folha, use Consultar Folha quando disponível e escolha obra e período. Custos reconhecidos por competência são consultados no DRE conforme seu perfil; pagamento não deve duplicar custo.
6. Sem vencidos, mas com ativos sem nenhuma validade cadastrada, Documentação mostra quantos estão sem validade, e Ver sem validade em Equipes abre essa lista. Com vencidos, Ver vencidos em Equipes abre a lista de validade vencida.

### Como conferir se deu certo

Você consegue relacionar o indicador aos dados de origem.

### O que merece atenção

Compare períodos e grupos equivalentes; dados ainda não sincronizados podem afetar a leitura.

<a id="guia-dre_emp"></a>

## DRE empresa

Entender o resultado da empresa por mês de referência. Se a receita líquida não for positiva, as margens aparecem como Não aplicável.

### Antes de começar

Escolha o período e confira a abrangência da análise. O DRE ainda não foi calculado não é erro: o servidor ainda não devolveu o mês, e a DRE obras e o Dashboard podem já mostrar uma estimativa feita na tela. Use Tentar novamente ou Abrir Conciliação. Não foi possível montar o DRE, em vermelho, é erro: o aviso diz a causa e a hora da última leitura que deu certo. Os resultados, parecer e exportação ficam disponíveis após uma consulta válida.

### Como fazer

1. Leia receitas, custos, despesas e resultado.
2. Em Saldo em conta, escolha a conta bancária ou um OFX sem conta vinculada. O quadro usa o mês do DRE e, ao consultar um OFX, vai até a data que o banco informou. Confira saldo inicial, entradas, aportes de sócios, saídas e saldo final.
3. Use Abrir Conciliação para revisar a conta e as datas. O atalho pausa a automação da tela.
4. Abra o detalhamento ou memorial do valor que deseja conferir.
5. Compare com os registros de origem e use a visão anual quando necessário.
6. Na manutenção de equipamentos, confira o registro e a situação: manutenções canceladas não compõem o custo nem o memorial da competência. O registro cancelado permanece na origem para consulta.
7. Em Despesas operacionais, use Nova despesa e digite o valor com vírgula para os centavos, como 480,50 ou 1.234,56. O mesmo formato funciona no lançamento de despesas da obra.
8. Em Despesas operacionais, use Centro de custo da consulta para conferir os lançamentos daquele centro. Para corrigir a classificação, use Editar no registro existente e confira Categoria e Centro de custo antes de salvar. Antes de criar uma despesa, confira se o documento já foi lançado em Compras ou no Financeiro.
9. Para conferir receitas de locações, compare a referência do extrato no memorial. Uma entrada pode quitar várias faturas. O DRE considera uma baixa por fatura e pelo mesmo Pix, e não soma receita avulsa acima do saldo do crédito já rateado. Se as baixas excederem o valor do extrato, confira as faturas e o rateio na origem.
10. No DRE mensal ou anual, abra o valor e expanda um lançamento. Com acesso à Conciliação, confira data e valor em Vínculos com o extrato. Use Ver na Conciliação para abrir só o movimento vinculado, com a automação pausada.
11. Em Evolução dos últimos seis meses, confira os valores de cada mês. O gráfico identifica o mês atual como parcial enquanto estiver em andamento. Meses sem dados são indicados no cabeçalho do gráfico. Um valor de R$ 0,00 significa que houve apuração com resultado zero.
12. Em Receitas de locação após recebimento, entra o que foi recebido das faturas de locação da competência (baixa confirmada no extrato) e os créditos classificados como receita de locação. O custo da locação usada pelas obras, mesmo com equipamento da própria empresa, está em (-) Outras despesas diretas de obra; (-) Repasse dos equipamentos de terceiros e (-) Manutenção das locações paga pela empresa aparecem em linhas próprias. O DRE obras consolidado e o Dashboard mostram o mesmo resultado.

### Como conferir se deu certo

Você sabe quais registros compõem o resultado do período.

### O que merece atenção

DRE é a Demonstração do Resultado. Aportes de sócios já estão nas entradas do quadro e não compõem o lucro. Um OFX sem conta vinculada aparece se o arquivo tiver saldo bancário e todos os movimentos conferirem com o lote importado. Na conta vinculada, uma linha repetida pode ser conferida pelo identificador bancário, pela data e pelo valor de um movimento já importado na mesma conta. Esse movimento entra no saldo uma vez. Se a conta estiver conectada ao Banco Inter, Saldo em conta prioriza os saldos disponíveis consultados no banco para as datas escolhidas. As entradas e saídas nessa consulta mostram os movimentos registrados no ERP. Se a consulta estiver indisponível, o quadro usa a referência bancária válida disponível. Quando o quadro usa um OFX verificado, ele indica a data que o arquivo cobre. Movimentos fora dessa posição ficam na Conciliação para conferência e não entram nos totais do quadro. Um fechamento conferido posterior pode atualizar a posição. Na ausência de uma referência bancária válida, os saldos ficam indisponíveis. Uma posição calculada depende da cobertura dos extratos. Movimentos de extratos arquivados permanecem no saldo e podem ser conferidos em Extratos, na Conciliação. Um fechamento antigo sem memorial conserva o total histórico; a consulta não reconstrói documentos ausentes nem reabre a competência. Confira o aviso de recorte e os filtros do próprio demonstrativo. Obra em foco é preservada para as telas operacionais e não substitui os filtros do DRE. O atalho financeiro do Dashboard leva o mês selecionado e o recorte consolidado; isso não altera lançamentos. O quadro pode combinar OFXs da mesma conta quando os movimentos do período estiverem comprovados e os saldos dos arquivos conferirem. Em períodos abertos, o DRE gerencial reconhece locações faturadas somente na parcela confirmada na Conciliação. O valor recebido entra no mês de referência da fatura e já considera o desconto. O memorial mostra a data real do recebimento. O repasse calculado para equipamento de terceiro não comprova pagamento ao proprietário. Fechamentos anteriores conservam os valores aprovados.

<a id="guia-dre"></a>

## DRE obras

Analisar receitas, custos e resultado de uma obra.

### Antes de começar

Selecione a obra e a competência desejada.

### Como fazer

1. No celular, escolha Visão do DRE e abra Período de análise para mudar ano, mês ou apuração.
2. No Resumo por obra, pesquise ou toque no nome da obra para abrir o recorte. Ao trocar a obra ou competência, aguarde o carregamento antes de conferir valores e exportar. Abra Demonstrativo da obra para ler as linhas detalhadas, ou toque em um indicador para conferir os movimentos de origem.
3. Compare com as medições e demais registros da mesma obra e período. O atalho Abrir DRE desta competência, em Compras, leva ao detalhe dos custos da compra na obra e competência identificadas. O detalhe consulta as notas vinculadas na base carregada.
4. Ao abrir Conferir medição no DRE pela ficha de um contrato em Compras, o memorial mostra a medição de origem na obra e competência correspondentes. Confira o valor do custo e use o retorno do aplicativo para voltar à ficha. A baixa e a garantia constam nos títulos da medição.
5. No detalhamento de custos de uma obra e mês, use Conferir notas e medições com o fechamento. Leia o valor do fechamento salvo e o valor do razão atual. A coluna Diferença mostra razão atual menos fechamento. Abra as pendências de origem ou rateio e confira a etapa no orçamento de controle atual. Uma competência fechada sem detalhes de origem disponíveis mostra o aviso e apenas os eventos do razão atual. A consulta preserva o fechamento.
6. Na lista, confira o intervalo de resultados. Anterior e Próxima mostram até 12 registros por página; a busca considera toda a lista disponível, não só a página atual. Alterar o recorte volta à primeira página. Totais e relatórios continuam usando o conjunto completo.
7. Confira Recorte deste DRE para identificar a obra, o mês e a apuração exibidos. Em Resumo por obra, use Pesquisar obra no resumo do DRE. A busca e a página não mudam os indicadores consolidados nem o relatório exportado.
8. Se aparecer Cálculo local da obra, os valores foram calculados com os dados disponíveis no app. Use Tentar novamente. DRE PDF fica indisponível até o razão financeiro retornar o demonstrativo da obra e do período selecionados.
9. Na DRE de locações da MRC (consolidado e empresa), receita e repasse recebidos de faturas anteriores a novembro de 2026 ficam fora; manutenção, lançamentos e recebimentos registrados permanecem. Antes de 11/2026, o custo segue na obra da ARCD.
10. No celular, abra Demonstrativo consolidado completo para consultar todas as linhas do resultado. Os indicadores permanecem disponíveis; recolher o demonstrativo apenas organiza a leitura.
11. Na visão Obra, selecione a obra e abra Conciliação integrada ao DRE. Administradores e usuários do Financeiro sem restrição por obra podem consultar a Chave da NF-e e o ID do Pix. Se houver saldo disponível, use Filtrar registros da nota ou Selecionar esse movimento. Confira Movimento bancário, Registro existente no DRE e Valor a vincular antes de Confirmar vínculo. Para pagamentos diretos do cliente, consulte a baixa registrada. A consulta usa os registros do ERP e não cria pagamentos, notas ou entradas de estoque.
12. Locação de equipamentos no DRE: o custo entra na obra que usou o equipamento, pelos dias de uso no período, na linha (-) Locação de equipamentos — também quando o equipamento é da própria empresa. A receita da frota só entra quando a locação é recebida, isto é, quando a fatura de locação da competência tem a baixa confirmada no extrato bancário, ou quando um crédito é classificado como receita de locação. No consolidado, ela aparece na linha Locação de equipamentos recebida. Por isso, uma locação para obra própria ainda não recebida deixa o consolidado negativo nesse valor; depois do recebimento, receita e custo se compensam. O PDF e o Excel trazem as mesmas linhas, e elas somam o faturamento total e o total de custos. Despesa paga pelo caixa da obra sem nota, pedido ou medição aparece em (-) Despesas do caixa da obra sem nota. Se aparecer (-) Outros custos sem linha própria (confira as origens), há custo no razão sem linha específica: abra o indicador Total de custos para ver os movimentos.
13. No cartão da obra, Contrato é a modalidade do contrato, não o custo; Custo do período mostra os grupos do custo. Saldo do contrato a faturar é o que falta faturar. Com uma obra só, o demonstrativo dela fica recolhido, pois repete o consolidado.

### Como conferir se deu certo

O resultado pode ser explicado pelos registros apresentados.

### O que merece atenção

Receita de uma competência pode ser recebida em outra data. Confira o regime da consulta. Confira o aviso de recorte e os filtros do próprio demonstrativo. Obra em foco é preservada para as telas operacionais e não substitui os filtros do DRE. O atalho financeiro do Dashboard leva o mês selecionado e o recorte consolidado; isso não altera lançamentos. O consolidado, o Dashboard e o DRE empresa usam a mesma base para a locação de equipamentos: custo pelo uso na obra e receita pelo recebido. A locação calculada pelo uso que ainda não foi recebida não entra como receita.

<a id="guia-fin"></a>

## Gestão financeira

Organizar a rotina de documentos, pagamentos, caixa e resultado.

### Antes de começar

Confira a obra e o período antes de trabalhar.

### Como fazer

1. Use Hoje, Caixa por conta, Documentos ou Pagamentos para a rotina. No computador, abra Mais áreas para análises, notas fiscais e fechamento; no celular, escolha pelo seletor Áreas do financeiro.
2. Abra uma pendência e confira o documento ou lançamento de origem.
3. Realize a ação autorizada e confira a confirmação e a situação atual.

### Como conferir se deu certo

A pendência financeira tem origem, situação e próxima ação identificadas.

### O que merece atenção

Nota, obrigação, pagamento e conciliação são etapas distintas. Consulte a origem para evitar duplicidade.

<a id="guia-fin_hoje"></a>

## Financeiro · Hoje

Conferir os compromissos e seus saldos por vencimento.

### Antes de começar

Confira data e obra. Saldo em aberto não é saldo de caixa.

### Como fazer

1. Abra Financeiro e escolha A pagar, A receber ou Caixa de 13 semanas. Os saldos partem da mesma carteira.
2. Em Período de vencimento, escolha Hoje, Esta semana, Este mês, Este trimestre, Este semestre ou Este ano. A semana vai de segunda a domingo. Os demais períodos seguem o calendário. Todos os períodos inclui títulos sem vencimento. O saldo soma os títulos em aberto que vencem no intervalo, inclusive nas cobranças de locação agrupadas por obra.
3. Para refinar a lista, escolha Vencidos, Hoje, Próximos 7 dias, Depois ou Sem vencimento. Todos os prazos reúne o recorte. No celular, use Fila de vencimentos. Em Buscar compromisso, digite o nome da obra, do fornecedor ou o número do documento.
4. Abra Filtros e, em Visualização, alterne Tabela e Kanban; os registros e valores do recorte são preservados. A direção e a visão ficam salvas por usuário neste navegador; filtros de prazo são da sessão. No quadro, as colunas apenas representam as datas.
5. Em Próxima ação, o botão vem antes da orientação que explica o que conferir. Use essa ação para revisar a origem ou registrar a operação permitida. Clique no nome para abrir a ficha rápida; Consultar detalhamento mostra a origem e os documentos. Em uma despesa da obra sem baixa, use Informar vencimento e Salvar vencimento para levá-la ao Caixa de 13 semanas. A despesa mantém o valor e a competência originais.
6. Em A receber, abra Ver cobrança para consultar o total das locações da obra. Confira cada fatura e seu vencimento antes de cobrar. A previsão de caixa usa as datas das faturas. Cobrar pelo WhatsApp prepara o texto para você conferir e enviar.
7. Use Criar lembrete, escolha a data e salve. O aviso aparece na fila do seu usuário, neste navegador. Feche a ficha para retomar a fila.
8. Quando a fila está vazia, a mensagem diz se o recorte é de uma obra ou de Todas as obras. Com uma obra escolhida, abra Filtros e escolha Todas as obras no campo Obra para ampliar a consulta. Em A pagar sem títulos, Receber documento fiscal abre o cadastro da nota; a conta passa a aparecer aqui depois de salva. Para o saldo das contas bancárias, use a área Caixa por conta.
9. Use Colunas na tabela para mostrar ou ocultar campos opcionais. Em custos, use Colunas dos custos por etapa. Restaurar colunas padrão recupera a apresentação inicial; fichas, valores e exportações não mudam.
10. Em A receber, escolha Novo valor a receber. Informe quem vai pagar, o valor de cada cobrança e o primeiro vencimento. Escolha Rateio da sala para reembolso de despesas compartilhadas, Aporte de sócio para entrada de capital ou Serviço ou projeto para um serviço ainda sem cobrança. Descreva o serviço. Para repetir, escolha Mensal e informe quantos meses. Confira o último vencimento antes de confirmar. Cada mês terá uma cobrança própria.

### Como conferir se deu certo

Você localiza o compromisso, o saldo e a ação permitida no mesmo recorte.

### O que merece atenção

Trocar visão ou coluna não paga, recebe nem altera vencimentos. Pagamentos, recebimentos físicos e conferência fiscal são independentes. Confira adiantamentos e liquidações parciais antes de repetir uma operação.

<a id="guia-fin_documentos"></a>

## Financeiro · Documentos

Localizar os documentos que sustentam os registros financeiros.

### Antes de começar

Tenha nome, fornecedor, número ou obra do documento.

### Como fazer

1. Confira obra e mês; pesquise por documento ou fornecedor e escolha a situação. A busca considera todo o conjunto, mesmo quando a lista tem várias páginas.
2. Use Conferir documentos para acompanhar pedido, recebimento físico, rateio, retenções, aprovação e pagamentos de uma nota. Abra Originais da nota fiscal para verificar o documento que sustenta a operação. Comprovante de pagamento e nota original aparecem separados.
3. No filtro Despesa bancária sem evidência, confira o nome no cartão e abra a despesa. Nome no Pix identifica quem consta no extrato quando a despesa não tem contraparte no cadastro. Você também pode buscar por esse nome. Use Revisar movimento na Conciliação para conferir o extrato e Vincular evidência à despesa para incluir a referência do arquivo existente, se seu perfil permitir. Informe o nome e o endereço do arquivo, use Adicionar referência, informe o motivo e confirme em Salvar correção da origem. Quando a evidência estiver indisponível, o administrador pode usar Conferir no fechamento para revisar a possibilidade de exceção documental.
4. Rateio divergente indica diferença entre a soma do rateio e o valor bruto ou linha inválida. Possível duplicidade pede conferência do original e dos dados da outra nota.
5. Em Consultas salvas neste navegador, salve ou aplique o recorte. As consultas pertencem ao usuário e à empresa; uma referência indisponível mostra o ajuste necessário.
6. Em Conferir documentos em sequência, selecione as notas disponíveis e revise a prévia. Abra cada ficha, confirme individualmente e retorne à fila. Use Reabrir ficha fiscal ou Deixar para depois quando precisar continuar nos demais registros.
7. Confira a situação de cada item após atualizar a base. Registro atualizado desde a abertura pede conferir o resultado; ficha aberta não significa salva. Itens bloqueados ou indisponíveis conservam a explicação e não são executáveis.

### Como conferir se deu certo

Você encontrou a evidência e o registro relacionado.

### O que merece atenção

Selecionar notas disponíveis abrange todas as páginas do filtro atual. Mudar o recorte inicia outra seleção; reordenar ou atualizar a base mantém a sequência. Não há aprovação em massa. São salvos apenas filtros; documentos, senhas e rascunhos não são preferências. A retenção fiscal informada aparece separada do saldo do fornecedor. Confira o beneficiário e o vencimento da obrigação na origem quando essas informações estiverem ausentes.

<a id="guia-fin_fiscal"></a>

## Financeiro · Conferência fiscal

Conferir os dados de uma nota e seu vínculo com a compra.

### Antes de começar

Tenha a nota e o pedido correspondente, quando houver.

### Como fazer

1. Localize ou abra a nota a conferir. Em Financeiro, Documentos, use Itens da compra a conferir para localizar diferenças de quantidade, preço, unidade ou vínculo. Abra Conferir documentos para ver a nota, o pedido e as quantidades.
2. Compare fornecedor, número, série, tipo, datas, valores, obra e vínculo de origem.
3. Corrija os dados permitidos, confirme e confira o resultado. Datas inexistentes são recusadas.

### Como conferir se deu certo

A ficha fiscal apresenta os dados conferidos e seus vínculos.

### O que merece atenção

Chave fiscal repetida ou documento com o mesmo emissor identificado, tipo, série, número e ano bloqueia um segundo lançamento. Confira a nota existente; não mude o número ou o fornecedor para contornar o aviso. Sem documento ou identificação do fornecedor, a revisão humana continua necessária: nome e valor não provam que é a mesma nota. Uma nota repartida entre obras deve usar o rateio do mesmo documento, sem duplicar seu valor.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-fin_pagamentos"></a>

## Financeiro · Pagamentos

Registrar pagamentos.

### Antes de começar

Confira Obra da obrigação, Fornecedor, Valor da obrigação, Saldo a pagar e os pagamentos anteriores.

### Como fazer

1. Em Autorizado a pagar, abra o detalhamento para conferir o saldo das notas liberadas na obra selecionada. O total de Contas a pagar vem do razão financeiro e pode incluir valores que não estão no saldo do fornecedor.
2. Abra Histórico e evidências na Fila de obrigações para consultar lançamento, aprovação, baixas e comprovantes. Para desfazer uma baixa da nota, use Estornar pagamento no registro, informe o motivo e confirme. Registrar pagamento e Estornar pagamento têm a mesma regra de papel e obra e podem ser restringidos separadamente. Consultar notas e concluir a conferência fiscal também têm permissões próprias. Se a ação estiver indisponível, peça ao administrador que confira seu acesso. Confira o saldo reaberto e o motivo no histórico. Se a baixa estiver conciliada, desfaça o vínculo na Conciliação antes de estornar. Conferir documento abre a ficha fiscal para quem tem acesso. Na obrigação aberta pela ficha da compra, use Abrir compra de origem para voltar ao pedido vinculado.
3. Em uma nota com valor líquido de R$ 0, o saldo para o fornecedor fica zerado e não há pagamento a registrar. A conferência fiscal continua disponível se estiver pendente.
4. Preencha Origem real do pagamento, Valor pago e Data do pagamento. Informe o dia em que o pagamento aconteceu. Confira o saldo após a baixa. Use Selecionar comprovante para anexar o PDF ou imagem, ou vincule a saída existente da conta da empresa. O formulário avisa quando não há comprovante nem movimento associado. Remover comprovante retira o arquivo do rascunho.
5. Em Alocar pagamento já realizado, selecione Pagamento do pedido, informe Valor a alocar e use Alocar adiantamento. Respeite os dois saldos.
6. Para corrigir, use Desfazer alocação, preencha Motivo para desfazer a alocação e confirme. O saldo volta ao adiantamento, sem devolução bancária.
7. Use Registrar pagamento para uma nova saída real e aguarde. Pagar não conclui entrega nem conferência fiscal. Informe o motivo do adiantamento, se possível.
8. Após recarregar, use Retomar trabalho salvo. Reabra o rascunho ou retome a confirmação original.
9. No formulário de pagamento, Cancelar e Registrar pagamento ficam no rodapé. Se a baixa retornar um erro, leia o aviso acima dos botões antes de tentar novamente.
10. Em Data do pagamento, informe o dia em que o pagamento aconteceu. O formulário aceita até a data de hoje no horário da Bahia. Enquanto o pagamento estiver previsto, mantenha o título em aberto e acompanhe o vencimento em Caixa de 13 semanas. Se o campo indicar data futura, corrija a data. O valor digitado continua no formulário.
11. Se o comprovante chegar depois da baixa, abra Compras, localize o pedido e use Ficha completa · notas e anexos. Em Pagamentos e conciliação, na baixa correspondente em Baixas registradas, use Anexar comprovante e escolha o PDF ou a imagem de até 5,5 MB. Aguarde a mensagem com o nome do arquivo anexado à baixa e confira em Comprovantes desta baixa. Quando a baixa já tem comprovante, o botão passa a Anexar outro comprovante e o novo arquivo se soma aos anteriores. Anexar não muda valor, data, origem nem saldo. Essa parte da ficha aparece para os perfis Administração e Financeiro com acesso ao Financeiro. Se aparecer Reenviar comprovante, use esse botão sem fechar a ficha, em vez de escolher o arquivo de novo.
12. Se o pagamento foi por Pix, copie o identificador de ponta a ponta do comprovante em ID do Pix. Se o ID já estiver num pagamento, confira a baixa ou aloque o adiantamento existente. Se estiver apenas no extrato, selecione a saída correspondente.
13. Antes de usar Registrar pagamento, confira Origem real do pagamento e leia Efeito da baixa. A origem prevista no pedido, quando exibida, serve de sugestão. Se o cliente pagou o fornecedor, escolha Cliente pagou diretamente. A baixa reduz o saldo do fornecedor e a nota mantém sua competência no DRE da obra.
14. Para sair antes de confirmar o desfazimento, use Cancelar desfazimento. A alocação fica registrada e o foco volta a Desfazer alocação.

### Como conferir se deu certo

O histórico registra autor, data, origem, valor e os vínculos informados. Registrar no ERP não transfere dinheiro.

### O que merece atenção

Alocar preserva data e total pagos; a classificação muda nessa data e o histórico registra o vínculo. Período fechado ou rateio entre obras impede alocação. Desfaça vínculos antes de estornar ou reclassificar a origem. Confirmação pendente bloqueia outra operação no registro. O rascunho inclui o comprovante neste navegador.

### Exemplo ilustrativo

Uma nota de R$ 1.000,00 já tem pagamento confirmado de R$ 400,00. Confira o saldo e os vínculos antes de registrar outra quitação.

### Quem cuida de cada parte

- **Compras:** Confere necessidade, orçamento, fornecedores, condições, pedido e envio.
- **Responsável pelo recebimento na obra:** Confere o que realmente chegou, registra quantidades e acompanha diferenças.
- **Financeiro / conferência fiscal:** Confere nota, vínculos, pagamentos anteriores, adiantamentos e conciliação.
- **Responsável pelo estoque:** Confere a entrada vinculada e o histórico antes de registrar outra movimentação.
- **Responsável pela aprovação:** Analisa a decisão pendente; o avanço operacional não significa aprovação automática.

### Quando o fluxo acontece de outro jeito

- **Entrega parcial:** Registre somente o recebido e acompanhe o restante com o fornecedor. A nota e o pagamento podem ser registrados em outro momento.
- **Entrega acima do pedido:** Registre a quantidade real e leia o aviso. Confira a diferença com o fornecedor e regularize a documentação da compra.
- **Aprovação pendente ou recusada:** O pedido pode seguir com aviso. Consulte Aprovações e encaminhe a regularização ao responsável; a decisão anterior permanece no histórico.
- **Documento fiscal ainda não recebido:** Recebimento e pagamento podem seguir. O Financeiro deve receber e vincular o documento depois.
- **Pagamento antes da conferência:** O pagamento do pedido fica identificado como adiantamento quando excede a referência conferida. Informe o motivo, se possível; a falta dele gera aviso.
- **Nota ainda em conferência:** O Financeiro pode registrar o pagamento. A conferência fiscal continua pendente e deve ser decidida na ficha fiscal.
- **Caixa sem saldo registrado:** A saída real pode ser registrada com aviso. Confira a origem e os aportes efetivamente realizados; não crie aporte fictício para ajustar o saldo.
- **Adiantamento já registrado no pedido:** Confira o histórico antes de pagar pela nota. Não repita o pagamento nem associe registros apenas pela coincidência de valor.
- **Aviso após salvar:** Abra Ficha completa · notas e anexos e consulte Andamento da compra. Confira a pendência, o responsável e a orientação.

<a id="guia-fin_caixa"></a>

## Financeiro · Caixa

Consultar entradas, saídas e posição de caixa.

### Antes de começar

Confirme conta, obra e intervalo de datas.

### Como fazer

1. Confira conta, obra e intervalo. Abra Previsão por vencimentos e, depois, Planejamento, compras e vencimentos.
2. Escolha a obra e compare a referência da etapa, a necessidade revisada e a compra comprovada por item. Confira unidades, quantidades e vínculos pendentes antes de solicitar outra compra.
3. Simule o deslocamento das etapas para identificar entregas a revisar. Use Conferir solicitação ou Conferir pedido para tratar a origem e retorne ao recorte; consulte os títulos vinculados separadamente.

### Como conferir se deu certo

Você sabe quais movimentos explicam a posição consultada.

### O que merece atenção

A simulação conserva as datas cadastradas. Estoque compartilhado não é reservado nem descontado automaticamente. Pedido, orçamento e título não são somados como novas saídas de caixa; a compra comprovada não comprova recebimento ou pagamento.

<a id="guia-fin_fechamento"></a>

## Financeiro · Fechamento

Conferir uma competência antes de concluir o fechamento.

### Antes de começar

Escolha o mês de referência e confira as pendências.

### Como fazer

1. Em Pendências para conferência do fechamento, resolva bloqueios do motor, de classificação e do banco. Vincule o extrato existente à conta e confira o saldo informado pelo banco no último dia da competência. Falta de evidência documental, quando for a única pendência do registro, permite exceção com justificativa de pelo menos 15 caracteres. A confirmação registra o responsável e os documentos afetados.
2. Em Bloqueios financeiros, leia o motivo, a diferença e a orientação. Use Consultar origem do bloqueio quando houver um registro identificado. O memorial mostra o valor do documento; a diferença fica no aviso. Se não houver origem individual, confira os documentos e peça ajuda ao administrador usando Diagnóstico para suporte.
3. Compare o resultado com as entradas e saídas. O resultado segue a competência da receita ou do custo; o caixa segue a data do recebimento ou pagamento, mesmo quando o documento é de outro mês.
4. Resolva os bloqueios e revise os valores da competência. Quando os recebimentos excederem o valor do documento, confira os comprovantes e a medição em Medições a faturar antes de corrigir valores ou vínculos. Para pagamentos excedentes, confira a obrigação e os comprovantes em Pagamentos.
5. Como administrador, use Fechar competência. Após uma reabertura, confira os ajustes e feche novamente.

### Como conferir se deu certo

O sistema apresenta o fechamento confirmado ou os bloqueios restantes.

### O que merece atenção

Alguns avisos resumem diferenças já detalhadas: não some seus valores. A origem pode pertencer a outro mês; confira a competência do registro. Consultar a prévia, o diagnóstico ou o memorial não fecha a competência nem corrige registros. Não reduza um recebimento nem crie uma despesa apenas para eliminar uma diferença. O fechamento considera pendências que afetam o mês consultado, inclusive documentos posteriores vinculados a fatos do mês.

<a id="guia-fin_visao"></a>

## Financeiro · Visão financeira

Comparar resultado, entradas, saídas e saldos por obra.

### Antes de começar

Selecione a obra, o ano e o mês.

### Como fazer

1. Leia o resumo e identifique o valor que deseja conferir.
2. Abra o detalhamento e confira as movimentações que compõem o valor.
3. Compare o resultado e o caixa usando o mesmo período.

### Como conferir se deu certo

Você consegue explicar o total a partir dos registros apresentados.

### O que merece atenção

Valores faturados, recebidos e a receber têm significados diferentes.

<a id="guia-fin_etapas"></a>

## Financeiro · Custos por etapa

Entender em quais etapas da obra os custos estão concentrados.

### Antes de começar

Confira a obra e a data de referência.

### Como fazer

1. Confira obra, data de corte, orçamento e custos por etapa; abra os valores para consultar a origem.
2. Em Compromissos por origem, clique no valor de Compras ainda não faturadas para consultar os pedidos. Abra Conferir contratos de terceiros e use o nome do contrato para consultar sua memória. Pesquisar contrato filtra a lista.
3. Confira Contratado, Medições aprovadas, Em revisão, A pagar das medições e Saldo a medir. Saldo a medir desconta somente medições aprovadas; pagamento reduz a obrigação a pagar, sem reduzir esse saldo novamente. Valores ausentes e vínculos divergentes pedem conferência em Terceiros.
4. Use Vincular à previsão para relacionar o contrato à etapa e confirmar pedidos do mesmo escopo. Confira a integração antes de revisar o restante.
5. Compare o incorrido com os compromissos sem sobreposição. Abra Conferir apropriação e previsão para revisar o restante e a reserva de risco.
6. Registre e acompanhe Mudanças e aditivos; escolha explicitamente como cada impacto entra na previsão.
7. Leia os avisos e consulte Ajuda da previsão para o passo a passo completo.
8. Em Garantias técnicas das medições, confira bruto, garantia e saldo; abra a medição para definir a condição, pagar o principal, liberar ou pagar a garantia. Use Ajuda da garantia técnica para os cuidados. O retido já pertence ao custo reconhecido e não é outra estimativa restante.
9. Use Colunas na tabela para mostrar ou ocultar campos opcionais. Em custos, use Colunas dos custos por etapa. Restaurar colunas padrão recupera a apresentação inicial; fichas, valores e exportações não mudam.

### Como conferir se deu certo

Você identificou os registros que explicam o custo de cada etapa e os compromissos atuais por origem.

### O que merece atenção

Compromissos por origem consulta os cadastros atuais, independentemente da data de corte dos custos. Subtotal calculável não inclui contratos sem valor disponível. Somente vínculos válidos entram automaticamente na etapa. Contrato e pedidos do mesmo escopo entram uma vez, descontando custos reconhecidos. Revisão manual substitui a referência, sem outra soma. Em Cobertura do estoque, abra Conferir cobertura dos materiais e confira aplicado, saldo físico, reserva, pedidos a receber e Falta comprar. Reposição usa o preço médio orçado; compare reposição mais compras independentes ainda não faturadas com os demais pisos, sem somá-los. Entrada e consumo não geram outro custo no DRE. Pendências de origem, unidade ou etapa exigem conciliação ou revisão explícita da etapa. Contratos comerciais com clientes não são custos de contratação. Consultar não cria pagamentos, aprovações ou previsões. A previsão revisada permanece com aviso quando a base muda. Custo final = incorrido + restante + reserva + mudanças adicionais; pagar não gera outro custo. Pendências de processo permitem continuar.

<a id="guia-fin_vinculos"></a>

## Financeiro · Vínculo de contratos à previsão

Relacionar um contrato de terceiros à etapa do orçamento sem duplicar pedidos do mesmo serviço.

### Antes de começar

Tenha orçamento de controle, contrato por medição ativo e as origens conferidas. Administrador e Financeiro com acesso à obra podem salvar.

### Como fazer

1. Em Custos por etapa, abra Conferir contratos de terceiros e use Vincular à previsão no contrato.
2. Escolha Etapa de custo do contrato. O contrato inteiro fica em uma etapa de primeiro nível.
3. Em Pedidos do mesmo escopo, selecione somente os pedidos que representam o serviço já incluído no contrato. Use Pesquisar pedido sobreposto para localizar. Materiais ou serviços adicionais devem ficar separados.
4. Marque Conferi que os pedidos selecionados representam o mesmo escopo do contrato e preencha Justificativa do vínculo.
5. Use Salvar vínculo da previsão e aguarde a confirmação. Confira etapa, saldo a incorrer e Estimativa para concluir.
6. Para retirar ou corrigir um vínculo, reabra o formulário. Registre o motivo e use Remover vínculo da previsão, ou ajuste e salve novamente.

### Como conferir se deu certo

A referência automática considera o maior entre o saldo do orçamento e os compromissos remanescentes sem sobreposição. Contrato e pedidos selecionados entram uma vez pelo maior valor, descontando a união dos custos reconhecidos até a competência de corte.

### O que merece atenção

O vínculo usa as condições atuais, sem reconstruir o contrato histórico. Notas e medições espelhadas seguem o razão; rascunhos e pagamentos não reduzem novamente o compromisso. Fontes alteradas, orçamento substituído, etapas divergentes ou pedido usado em outro contrato exigem conferência. Não se faz correspondência por nome ou valor parecido. Revisões manuais ficam preservadas com aviso; use Conferir apropriação e previsão para reconferir sua base. O vínculo não aprova, paga, modifica cláusulas nem altera o valor contratado. Estoque permanece fora desta integração.

<a id="guia-fin_relatorios"></a>

## Financeiro · Relatórios financeiros

Emitir uma consulta financeira com critérios definidos.

### Antes de começar

Defina se precisa analisar resultado, movimentos ou posição em uma data.

### Como fazer

1. Escolha o tipo de relatório e o agrupamento.
2. Ajuste período, obra, conta e demais filtros disponíveis.
3. Confira os totais e os detalhes antes de imprimir ou exportar.
4. Na Central de relatórios financeiros, escolha Relatório e Obra em Consulta financeira. Abra Filtros do relatório para refinar o recorte antes de exportar.

### Como conferir se deu certo

A saída corresponde ao tipo de análise e aos filtros selecionados.

### O que merece atenção

Resultado por competência e movimento por data de pagamento podem apresentar totais diferentes.

<a id="guia-fin_administrativo"></a>

## Financeiro · Administrativo

Consultar receitas, despesas e documentos da rotina administrativa.

### Antes de começar

Selecione o período e confira se a consulta abrange a empresa ou uma obra.

### Como fazer

1. Escolha a área de receitas, despesas, resultados ou documentos disponível na tela.
2. Pesquise o registro e confira valor, situação e origem.
3. Abra ou vincule a evidência pela ação disponível e confira o retorno.

### Como conferir se deu certo

O registro tem origem e documentos identificáveis para conferência.

### O que merece atenção

Anexar um comprovante não confirma automaticamente pagamento ou recebimento.

<a id="guia-fin_homologacao"></a>

## Financeiro · Homologação

Comparar os dados de origem, o razão financeiro e as projeções do DRE.

### Antes de começar

Use um perfil de administrador. Consultar não corrige registros nem fecha uma competência.

### Como fazer

1. Use Atualizar relatório e aguarde a consulta.
2. No celular, os filtros aparecem no início do relatório. Use Buscar diferença ou origem, Tipo de ocorrência e Grupo da conferência.
3. Leia o estado do motor e abra Verificações da homologação para conferir pendências. Em Diferenças e avisos, leia o resultado dos filtros. Confira obra, competência, campo, origem esperada e razão consultado. Anterior e Próxima percorrem os resultados filtrados.
4. Abra Diagnóstico do registro para consultar os detalhes e, no celular, a referência de origem. No grupo Projeções do DRE, use Diagnóstico da projeção para separar ausência de projeção, projeção inativa, estrutura diferente e valor divergente. Uma projeção ainda ausente indica cobertura a conferir. Na MRC, administradores sem restrição de obra podem abrir Diagnóstico do DRE e usar Gerar projeções ausentes. Confira a quantidade em Confirmar geração e aguarde o relatório atualizado. A geração usa o cálculo atual e preserva as projeções existentes, os lançamentos e os fechamentos. Compare valores somente na mesma obra, competência e quinzena ou mês.
5. Em Sincronização técnica dos registros, Executar carga idempotente exige confirmação e grava a sincronização existente. Essa ação não ativa nem desativa o motor; consulte o responsável técnico antes de usá-la.
6. Para reunir campos divergentes da mesma obra, competência e período do DRE, use Ver diferenças desta projeção. A ação limpa a busca e mostra apenas a referência escolhida. Use Limpar filtro de projeção para voltar às diferenças do grupo Projeções do DRE.

### Como conferir se deu certo

Você consegue localizar as diferenças e identificar as verificações pendentes, mesmo quando os totais financeiros coincidem.

### O que merece atenção

Cada linha é uma diferença ou aviso, não um novo custo. Não some as diferenças nem crie pagamentos para compensá-las. Nenhuma diferença detalhada não significa homologação concluída. Falha na consulta não comprova necessidade de preparar o banco.

<a id="guia-fin_ia"></a>

## Financeiro · Modo IA

Obter uma sugestão de lançamento a partir de um documento.

### Antes de começar

Tenha um PDF ou imagem legível e confira a disponibilidade da integração.

### Como fazer

1. Selecione o documento e solicite a análise.
2. Confira a obra sugerida, os dados extraídos, a confiança e os alertas.
3. Revise o destino e o vínculo do lançamento antes de confirmar a operação disponível.

### Como conferir se deu certo

Os dados confirmados correspondem ao documento e ao destino revisados.

### O que merece atenção

A leitura pode conter erros. Não confirme obra, valor ou vínculo apenas pela sugestão.

<a id="guia-conc"></a>

## Conciliação

Relacionar movimentos do extrato bancário aos registros do sistema.

### Antes de começar

Confira banco, conta e período do extrato.

### Como fazer

1. Para consultar o banco diretamente, use Consultar Banco Inter. Escolha a conta ativa e informe as datas. O servidor identifica movimentos já registrados antes de permitir a importação.
2. Importe ou abra o extrato e confira as linhas. Na prévia, compare o período e a data de cada movimento com o arquivo. As datas aparecem no formato dia/mês/ano.
3. Se a prévia informar que o servidor não confirmou a importação e oferecer Tentar novamente, use esse botão na mesma prévia. Depois, confira o extrato e os movimentos em Revisar.
4. O resumo Consultas e automação mantém visíveis o estado da automação e o aviso de falhas. Expanda para conferir as opções e use Abrir piloto de conferência ou, se tiver acesso ao DRE da empresa, abra Espelho do DRE e escolha Ano e Mês. Confira as linhas na mesma ordem do DRE, inclusive as zeradas, e abra um valor para consultar sua composição. A consulta usa o mês de reconhecimento e preserva o extrato, que segue a data bancária. As linhas calculadas podem não ter movimento próprio.
5. Em Conferência do extrato e do fechamento, compare a movimentação bancária com o resultado e confira os vínculos desta e de outras competências, os aportes, as pendências e a referência do fechamento. Abra a composição da linha e expanda um lançamento para procurar Vínculos com o extrato. A tela só considera vínculos identificados. Como administrador, use Abrir fechamento mensal. Na prévia, os custos calculados da Folha e de equipamentos integram o resumo do razão. Confira a origem no memorial da DRE. No perfil Financeiro, use Reabrir para revisão e confirme com motivo e senha da própria conta. Faça os ajustes na origem. Em Revisões do fechamento, confira autor, data, motivo e versões.
6. Na barra Comandos da conciliação, use Buscar na conciliação. Abra Filtros para escolher Conta da fila, Motivo da revisão, Tipo de movimento e Filtrar categoria, conforme a visão disponível. Recolher Filtros preserva as escolhas. Selecionar todas apenas marca as linhas elegíveis.
7. O texto do movimento e o rótulo Entrada aparecem em verde; Saída aparece em vermelho. A coluna Valor mostra + R$ na entrada e − R$ na saída; confira o rótulo e o sinal, pois a cor não confirma conciliação. A data aparece com dia, mês e ano. A ação do movimento (por exemplo, Classificar saída ou Validar entrada) aparece primeiro em cada linha, com aparência de botão secundário: a única ação principal da tela é Importar extrato. Use Comparar e buscar para conferir os registros existentes; o botão de outras ações (•••) reúne Rateio manual, Transferência, Estorno, Documentos do movimento e Ignorar. Compare valor, data, contraparte e documento antes de vincular.
8. Em Validar entrada bancária, ao escolher Parcela ou medição, confira o Saldo da parcela abaixo do campo. Com baixa sem vínculo, use Comparar e buscar antes de confirmar nova entrada.
9. Em Conciliados, a entrada registrada diretamente na parcela aparece como Recebimento de medição. Quando Desfazer remove o vínculo de uma baixa já registrada, a confirmação informa que a baixa foi mantida. Se também precisar estornar a baixa, faça isso na ficha de origem. O perfil pode ter acesso ao histórico e restrição para desfazer o vínculo. Nesse caso, peça a conferência do acesso ao administrador.
10. Se o prestador atende várias obras, confirme obra, contrato e obrigação. Uma identidade coincidente não escolhe a obrigação nem junta pagamentos.
11. Confira extratos arquivados antes de reabrir ou reimportar. Arquivar não autoriza repetir pagamentos.
12. Em Transferência, use Transferir para o caixa da obra na saída ou Registrar devolução do caixa da obra na entrada. Selecione a obra, use Vincular ao caixa e confira em Ver no Caixa da obra.
13. Em Mais opções, abra Extratos e use Vincular à conta. Confira datas, cobertura e saldo com o extrato oficial. Escolha a conta ativa correspondente ou use Cadastrar conta do extrato e confirme no lote. Os movimentos importados são preservados.
14. Na linha do extrato, abra Documentos do movimento para anexar um comprovante ou nota fiscal, vincular uma nota existente e rubricar a conferência. Nos movimentos em Revisar, o botão fica em outras ações (•••).
15. No topo, Pendentes conta os movimentos que aguardam revisão, A classificar soma o valor deles sem sinal e Revisado mostra quantos já foram conciliados ou ignorados, do total importado.
16. Ignorar fila de revisão fica no botão Mais ações da fila (•••), no fim da barra de comandos da conciliação, porque afeta todos os movimentos da fila. Ele abre a confirmação com a quantidade e o valor, e exige o motivo. Ao cancelar ou fechar, o foco volta ao botão •••. Os movimentos ignorados podem ser reabertos em Mais opções, Ignoradas.
17. Em Mais opções, abra Histórico e busque pelo identificador do registro.
18. Para importar OFX ou QFX, confira Importar para a conta e compare com o original do banco. O mesmo identificador em contas diferentes pode corresponder a movimentos distintos. Se a prévia mostrar Importação bloqueada, resolva o motivo indicado e selecione o arquivo novamente. Se o mesmo original aparecer em outra conta ou sem conta atribuída, confira o lote em Extratos. Se a data ou o valor divergir, confira com o banco. Para linhas semelhantes sem identificador bancário, obtenha um OFX com os identificadores dos movimentos.
19. Para importar uma planilha, use Importar extrato com um arquivo CSV ou XLSX que tenha colunas de data, descrição e valor, ou de crédito e débito. No CSV, as colunas podem ser separadas por ponto e vírgula ou vírgula, e os valores podem vir como 1.234,56. Na prévia, confira a data, o sinal e os centavos de cada linha. Linhas de saldo ou total aparecem como Linha de saldo ou total e não são importadas. Se uma linha aparecer como Inválida, corrija o arquivo e selecione-o de novo; nada é gravado antes disso. O formato .xls antigo não é lido: abra o arquivo no Excel e salve como .csv. Use sempre o mesmo formato para cada conta: o ERP não reconhece como repetido um movimento importado antes por OFX e depois por CSV ou XLSX. Se a prévia avisar que há movimentos com a mesma data e o mesmo valor de outros já registrados, compare com Extratos e use Cancelar prévia se o período já tiver sido importado.
20. Em Revisar, filtre Possível duplicidade em Motivo da revisão. Abra Conferir pagamentos existentes para comparar a saída com despesas pagas antes de criar outra.
21. Em Conciliados, use o mesmo filtro e abra Revisar duplicidade para comparar a classificação do extrato com a despesa original e conferir o efeito da correção no DRE e no caixa.
22. Em planilhas CSV ou XLSX, se o banco separa crédito e débito em uma coluna D/C, ela define a entrada ou a saída. Linha com valor ou sinal que o ERP não reconhece aparece como Inválida e bloqueia o lote.
23. Antes de importar qualquer extrato, compare Entradas e Saídas da prévia com os totais do banco. Eles somam o arquivo inteiro, inclusive os duplicados. Se o CSV ou XLSX traz o saldo em cada linha, o ERP confere a conta quando possível. Se avisar que os valores não acompanham a coluna de saldo, confira o movimento da linha indicada e cancele a prévia se houver erro. Saldo final no arquivo aparece no OFX que informa o saldo e na planilha em que a conta fecha.
24. Ao confirmar uma baixa de nota ou pedido pelo extrato, confira a data da saída. Se o movimento tiver data futura no horário da Bahia, aguarde a liquidação antes de confirmar.
25. Para o líquido CLT, use Revisar folha no débito e confira o título pelo funcionário, competência e saldo. Para um adiantamento já cadastrado, abra a apropriação da saída, selecione o funcionário e escolha Adiantamento registrado. Confira data, valor e comprovante antes de confirmar. O débito entra no caixa na data bancária. A compensação no holerite reduz o líquido e conserva o custo no DRE.
26. Para aluguel ou locação, use Recebimento de locação: vincule a fatura já cadastrada ou escolha Registrar receita nova de locação. Em Conciliados, Editar classificação atualiza o mesmo lançamento do DRE, preservando valor, data bancária e identificadores.
27. Quando chegar de Equipes por Ver na Conciliação, a origem identifica o funcionário e a fila mostra apenas o movimento escolhido. A automação fica pausada; abrir o atalho não grava, aprova nem desfaz pagamentos. Se o movimento não estiver mais disponível no seu acesso, a tela avisa. Use Voltar a Equipes no início da tela para retomar a consulta anterior.
28. Para corrigir um Pix vinculado a várias faturas, o administrador abre Conciliados, escolhe Desfazer no movimento e confere o valor e a quantidade de faturas. Informe o motivo e selecione Confirmar estorno. O Pix volta para Revisar, as parcelas desse recebimento voltam a A receber e a receita correspondente sai do DRE da competência das faturas. As outras baixas permanecem no histórico. Se houver divergência ou período fechado, o ERP bloqueia o estorno de todo o lote.
29. Em Revisar, abra Validar entrada no Pix recebido e selecione Valor a receber cadastrado em Origem da entrada. Confira o pagador, o vencimento e o saldo após a baixa. Use Confirmar entrada. Para serviço ou projeto, somente a parte recebida vira receita no mês do crédito. Rateio da sala e aporte movimentam apenas o caixa. Se o serviço já tiver medição ou contrato com cobrança, vincule o Pix à origem existente.

### Como conferir se deu certo

As linhas conferidas mostram os vínculos corretos.

### O que merece atenção

Confirme o original se houver divergência. O identificador da linha do OFX evita duplicidades. A chave Pix vem do campo próprio do extrato. Sem chave, o sistema mostra Não informado. Confira a chave divergente e revise a automação antes de retomá-la.

### Exemplo ilustrativo

O extrato mostra uma saída de R$ 150,00. Antes de vincular, confira se o pagamento de R$ 150,00 é da mesma conta, contraparte e operação.

<a id="guia-medicoes"></a>

## Medições a faturar

Acompanhar o faturamento e o saldo a receber de cada parcela.

### Antes de começar

Tenha o boletim aprovado, o número da nota ou fatura, o vencimento e o valor efetivamente recebido.

### Como fazer

1. Escolha a Obra das medições. Abaixo do nome aparecem a modalidade do contrato (por exemplo, Somente mão de obra (MO)) e a forma de cobrança. Os indicadores mostram Faturado (cobranças lançadas), Recebido (baixas confirmadas), Pendente (faturado ainda não recebido) e Saldo do contrato. Sem valor de contrato no cadastro da obra, o saldo aparece como Contrato não informado: ajuste o cadastro em Obras.
2. Sem medições, use Nova medição a faturar para lançar a primeira cobrança; Gerar parcelas cria as parcelas fixas do contrato. Se houver boletins aprovados sem faturamento, use Abrir medições da obra para conferir o boletim de origem. Ver cobrança abre a parcela. Voltar a Avanço físico retoma a obra.
3. Na parcela, abra Origem, documento e recebimentos. Use Editar dados da cobrança para informar documento, emissão, vencimento e retenção conforme a nota ou fatura.
4. Consultar, registrar e estornar são permissões distintas. Para registrar ou estornar, é preciso ter acesso à aba Medições a faturar, à obra e à ação. Se a opção esperada estiver indisponível, peça ao administrador que confira seu acesso. Use Registrar recebimento e confirme somente o valor que entrou e a data real. Confira Saldo após a baixa antes de confirmar.
5. Use Ver na Conciliação para consultar os movimentos já vinculados. Para desfazer uma baixa manual, use Estornar recebimentos e informe o motivo.
6. Após estornar e reabrir a parcela, confira o saldo em aberto e o histórico de recebimentos. A baixa estornada permanece no histórico. Confira o caixa na data da baixa e o faturamento na competência da medição.
7. Ao gerar a entrada programada de um contrato, confira o valor previsto. Em Editar dados da cobrança, informe o documento e a emissão quando a cobrança existir. Uma Entrada em preparação fica fora do saldo a receber até a emissão. O recebimento antecipado entra no caixa na data da baixa e fica fora do faturamento por competência. Confira a entrega e sua medição de origem para reconhecer o serviço.
8. Confira Obra das medições no início. Cobranças próximas e vencidas · Todas as obras disponíveis é uma fila geral, independente dessa seleção; cada linha identifica sua obra e o saldo restante, descontados os recebimentos registrados. Cobranças quitadas ou canceladas não entram nessa fila. Registrar recebimento abre a conferência com o saldo a receber nesta consulta; só conclua após verificar obra, saldo, origem financeira e data. O servidor reconfere o saldo ao confirmar. Essa tela trata cobranças do cliente; avanço físico e medições de terceirizados são fluxos separados.

### Como conferir se deu certo

A parcela mostra vencimento, recebimentos e saldo. A retenção informada permanece no saldo até a baixa e é exibida para conferência.

### O que merece atenção

Se a entrada já estiver no extrato, vincule-a pela Conciliação para evitar uma baixa duplicada. Desfaça o vínculo bancário antes de estornar o recebimento. O recebimento reduz o saldo em aberto e não reconhece a receita da medição novamente.

<a id="guia-caixa"></a>

## Caixa da obra

Registrar e conferir o dinheiro disponível e as despesas pagas pelo caixa de uma obra.

### Antes de começar

Confirme a obra, a data e a referência da nota ou comprovante.

### Como fazer

1. Se aparecer Nenhuma obra com caixa ativado, use Abrir Obras, edite a obra e marque Esta obra possui caixa de obra. Sem acesso a Obras, peça a quem cadastra as obras.
2. Escolha Obra do caixa e confira Saldo em caixa, Entradas, Despesas e Devoluções.
3. Para recursos que passaram pelo banco, use Transferência na Conciliação e escolha o caixa da obra. Confira o extrato do caixa depois de vincular.
4. Use Registrar despesa quando o caixa da obra tiver pago diretamente. Informe categoria, data, valor e a referência da nota ou comprovante. Confira Saldo após o lançamento antes de confirmar.
5. Abra Origem, comprovante e DRE na linha do extrato. Consulte o documento quando disponível, o movimento vinculado na Conciliação e o DRE da competência. Saldos das obras mostra os outros caixas disponíveis.

### Como conferir se deu certo

Transferências e devoluções aparecem no banco e no caixa da obra sem mexer no resultado. A despesa lançada diretamente entra no DRE da obra. Quando há pagamento vinculado, o DRE apura o custo na origem.

### O que merece atenção

Se a despesa veio de Compras ou da Conciliação, confira o registro existente antes de lançar. Para desfazer um movimento que veio do banco, use a Conciliação. A obra fica fixa enquanto o formulário está aberto.

<a id="guia-relat"></a>

## Relatórios

Consultar e emitir relatórios para acompanhamento.

### Antes de começar

Defina a pergunta e escolha qual relatório responde a ela.

### Como fazer

1. Em Painel analítico, escolha Mês do relatório (mês e ano juntos) e Escopo da análise. Exportar base usa a mesma obra e o mesmo período dos indicadores.
2. Em Estrutura de custos, sem custo lançado no mês, o gráfico vira uma frase. Com mais de uma obra, selecione uma barra para destacar a obra e use Limpar destaque para voltar. Se o filtro deixar de fora a obra destacada, o destaque sai sozinho.
3. Em Relatório executivo e Recebimento por administração, escolha Mês do relatório.
4. Em Caixa de obra, confira o saldo acumulado das obras com caixa ativo.
5. Em Relatório de compras, use De e Até para filtrar pela data do pedido. Use Obra e Quem pagou para refinar a consulta.
6. Quando houver impressão ou exportação, confira a prévia antes de compartilhar.
7. Em Painel analítico, Mão de obra sem VT/VR inclui encargos e provisões; Mão de obra com VT/VR soma a ela os benefícios VT/VR (vale-transporte e vale-refeição). Não inclui materiais, terceirizados nem equipamentos: para o custo completo da obra, use o DRE obras.

### Como conferir se deu certo

Você consulta ou exporta os dados da obra e do mês escolhidos em cada relatório.

### O que merece atenção

Confira a obra e o período antes de comparar totais de relatórios diferentes. VT/VR é vale-transporte e vale-refeição.

<a id="guia-equip"></a>

## Equipamentos

Controlar equipamentos nas obras.

### Antes de começar

Confira o equipamento e a obra.

### Como fazer

1. Em Obras → Equipamentos, confira Obra de referência. As novas locações abertas ali já trazem essa obra preenchida.
2. Equipamentos abre em Frota, a primeira aba; Mapa de ocupação e Manutenção ficam ao lado, e Locações, Cobrança por obra e Cadastro físico ficam no grupo seguinte. Em Frota, escolha o Mês e use Pesquisar na frota para localizar um item em qualquer página. No celular, a lista mostra até seis equipamentos por página; use Anterior e Próxima para percorrer. Cada cartão mostra propriedade (Próprio ou De, com o nome do proprietário), a situação de hoje por unidade, por exemplo Parcial: 1 livre de 2, a tarifa, a Receita no mês e, quando há repasse ou manutenção, o Resultado no mês. Receita não é lucro: use o botão (i) para ver a conta. Abaixo do nome, Está em mostra a obra onde o equipamento está fisicamente, mesmo depois de a locação terminar: o selo diz se ele está livre e essa linha diz onde ele está. No celular, o cartão mostra a foto em tamanho menor; os indicadores do mês ficam só no Mapa de ocupação. O nome abre o cadastro. Novo equipamento é a ação principal; Proprietários de equipamentos fica em Cadastros. Ao escolher um item de Cadastros, o menu fecha; ao fechar a janela aberta, o cursor volta para Cadastros.
3. Use Salvar equipamento para confirmar alterações ou Excluir equipamento, com confirmação.
4. Locar, Transferir e Manutenção ficam no cartão. Confira os dados antes de confirmar.

### Como conferir se deu certo

Confira situação e localização após confirmar.

### O que merece atenção

Transferência de equipamento e pagamento de locação são registros distintos. Uma manutenção excluída não pode ser editada: registre uma nova. Quem tem acesso restrito a uma obra altera somente equipamentos, reservas e manutenções dela.

<a id="guia-equip_fin"></a>

## Locação de equipamentos

Acompanhar contratos e valores das locações.

### Antes de começar

Tenha o equipamento, fornecedor, obra e período da locação.

### Como fazer

1. Na empresa MRC, clique em Nova locação e escolha o local em Obra ou cliente. As opções com prefixo ARCD são as obras ativas da ARCD, lidas do cadastro dela; obra concluída ou pausada não aparece para contrato novo. Salve a locação: o custo passa a contar no DRE daquela obra na ARCD, sem novo lançamento. Se a obra mudar de situação antes de salvar, o ERP avisa e pede outra escolha.
2. Para alugar a quem não é obra da MRC nem da ARCD, abra Cadastros, ao lado de Nova locação e Reservar ou bloquear, e escolha Novo cliente da locadora. Nesse mesmo menu ficam Novo equipamento e Proprietários de equipamentos. Preencha o Nome do cliente e, se tiver, o CNPJ ou CPF (o CNPJ busca o nome sozinho), o endereço da obra, o telefone e o e-mail, e clique em Salvar cliente. Ele passa a aparecer em Obra ou cliente como Cliente · nome. Essa locação entra como receita da empresa e não lança custo em obra nenhuma. O ERP recusa um segundo cliente com o mesmo nome ou o mesmo documento.
3. Em Frota, escolha o Mês ao lado de Pesquisar na frota. O nome abre o cadastro e Locar, Transferir e Manutenção ficam no cartão. O selo mostra a situação de hoje por unidade: Disponível quando todas estão livres e Parcial, por exemplo 1 livre de 2, quando parte está em uso. Está em mostra onde o equipamento está fisicamente, mesmo com a locação encerrada. O cartão mostra a tarifa, a Receita no mês (pelo uso, já com descontos) e, quando há repasse ao proprietário ou manutenção paga pela empresa, o Resultado no mês. Receita não é lucro. Use o botão (i) ao lado do nome do valor para ver a conta.
4. Em Locações, use Mais filtros, Desconto do contrato e Com desconto. Confira o valor na lista. Para retirar, zere o desconto percentual e o fixo nas condições comerciais. Em contrato já salvo, a edição exige administrador. Se já houver fatura, use Mais ações da locação e escolha Revisar desconto da fatura pelo número. Financeiro ou administrador informa o novo desconto total em reais, digita o motivo e confirma em Registrar revisão. Use zero para retirar.
5. Para a conferência em campo, escolha o Período em Locações e clique em Imprimir checklist de equipamentos. Marque as obras, escolha Preparar checklist e depois Gerar relatório. Na prévia, use Imprimir checklist. Cada coluna é uma obra e cada linha é um tipo de equipamento. A ficha reúne a frota ativa e os equipamentos vinculados às obras no período, com uma linha por tipo. Total na frota soma as unidades cadastradas na frota ativa de cada tipo. Preencha somente as colunas das obras. Se precisar acrescentar uma obra à mão, use a coluna Outra obra e escreva seu nome no cabeçalho. A ficha sai em A4 na horizontal. Se a lista ocupar mais de uma página, os cabeçalhos se repetem. Preencha à mão os dias trabalhados, a quantidade de andaimes ou os furos executados. Registre o uso em qualquer obra, inclusive quando ele ainda não estiver cadastrado na ERP. Use as linhas livres para outros equipamentos e o campo Manutenção para anotar o equipamento e o serviço necessário. A impressão não grava medições nem muda faturamento ou DRE.
6. Em Detalhes da locação, consulte Faturas para ver valor original, saldo revisado, autor, data e motivo. A revisão atualiza o saldo a receber na Conciliação. A fatura emitida, o que já foi recebido e o cálculo do DRE são preservados.
7. Em Mapa de ocupação, escolha Mês, Obra e, se quiser, Pesquisar equipamento na mesma barra. A faixa logo abaixo mostra quatro indicadores: Ocupação no mês, por unidade (uma de duas unidades locadas o mês todo dá 50%); Em uso no pico, com as unidades livres no dia de maior uso; Receita de locação (pelo uso); e Repasse a proprietários, com o valor que sobra após o repasse. A legenda fica junto da grade: L Locação, R Reserva, M Manutenção, I Inspeção, T Transporte, A Avaria, B Bloqueio administrativo, Q Quarentena e — Livre; cada estado tem cor e marca próprias, e a Locação tem fundo próprio com uma faixa na base da célula. O dia de hoje fica sublinhado no cabeçalho. Em equipamento com mais de uma unidade, o número junto da sigla é a quantidade ocupada (L1: uma unidade em locação); as unidades livres só aparecem abaixo, em vermelho, no dia em que a frota não basta. O cabeçalho mostra o dia e o dia da semana, e os fins de semana livres ficam sombreados. Role a grade para o lado para ver todos os dias do mês. Os valores e eventos seguem a Obra escolhida, inclusive obras de clientes; as unidades livres contam a frota toda. Use as setas para andar na grade e Enter para abrir o registro.
8. Na ARCD, em Locação de equipamentos, abra Histórico de locações até outubro para consultar contratos arquivados por obra ou cliente, equipamento ou código usando Buscar no histórico. Use Anterior e Próxima para percorrer as páginas. O arquivo é somente leitura.
9. Para ver o detalhe de um dia do Mapa de ocupação, passe o mouse sobre ele ou, no toque e no teclado, abra o registro do dia com toque ou Enter.

### Como conferir se deu certo

A locação apresenta o período e os valores conferidos.

### O que merece atenção

Devolver um equipamento não comprova quitação dos valores da locação. Uma locação excluída não pode ser editada nem encerrada: cadastre uma nova. Na ARCD, frota e locações ficam somente para consulta: cadastre e altere tudo na MRC. Se a competência da obra estiver fechada na ARCD, a alteração que muda o custo dela é recusada até a reabertura.

<a id="guia-patrimonio"></a>

## Patrimônio da empresa

Localizar bens e responsáveis.

### Antes de começar

Tenha identificação do bem e responsável atual.

### Como fazer

1. Pesquise o bem e use Anterior ou Próxima para percorrer os resultados no celular. O nome do bem abre o cadastro. Relatório e importação reúne Relatório e Importar NF no celular. Sem nenhum bem, use Novo bem ou Importar NF na própria lista.
2. Use Mover na linha para alterar local ou responsável e Registrar movimentação para confirmar. Cancelar não grava.
3. Mais ações reúne Histórico e Alterar status…. Confira documentos e identificação antes de salvar.

### Como conferir se deu certo

Confira local e responsável após salvar. Com nota fiscal ou documento mostra quantos bens ativos têm documento.

### O que merece atenção

Patrimônio identifica o bem; estoque acompanha materiais e quantidades.

<a id="guia-cad"></a>

## Cadastros

Manter as tabelas de referência usadas pelos outros módulos.

### Antes de começar

Escolha o tipo de cadastro e pesquise se o registro já existe.

### Como fazer

1. Escolha um cartão, como Unidades de medida ou Insumos. Cada cartão mostra a quantidade e Abrir.
2. Inclua ou edite os dados permitidos, conferindo documentos, nomes e unidades.
3. Em Composições, selecione a composição da empresa para abrir o editor. Confira a origem e o custo unitário.
4. Use Adicionar item manual para incluir um insumo. Em telas estreitas, role a tabela para acessar os demais campos.
5. Selecione Salvar no cadastro e confira a composição na lista. Use Cancelar para fechar sem gravar.
6. Obras, Equipes e Usuários têm tela própria: os cartões de baixo abrem essas telas.

### Como conferir se deu certo

O cadastro pode ser encontrado e usado no fluxo correspondente.

### O que merece atenção

Alterações em cadastros compartilhados podem afetar consultas de vários módulos. Para excluir um registro nos cadastros com essa opção, abra Mais ações ao lado dele.

<a id="guia-ia"></a>

## IA

Pedir apoio para consultar e interpretar informações do sistema.

### Antes de começar

Defina sua pergunta e a obra ou período de interesse.

### Como fazer

1. Use uma das Perguntas rápidas ou escreva em Sua pergunta e use Enviar.
2. Leia a resposta. Abaixo dela, Respondido por mostra o motor: IA generativa (Gemini) ou Análise local automática, feita por regras do sistema sobre os dados cadastrados.
3. Use os atalhos da resposta, como Abrir Equipes ou Abrir Obras, para corrigir na tela de origem.
4. Depois da primeira pergunta, Copiar última resposta copia o texto.

### Como conferir se deu certo

A resposta ajuda a localizar ou compreender a informação.

### O que merece atenção

A IA pode errar. Uma sugestão não substitui a confirmação na tela de origem. Se aparecer IA generativa não configurada, as respostas vêm só da análise local; o administrador configura a chave em Integração de IA.

<a id="guia-ia_config"></a>

## Integração de IA

Conectar a chave do Google Gemini usada pelas funções de IA do MARCELL.

### Antes de começar

Use perfil de administrador e crie a chave no Google AI Studio.

### Como fazer

1. Abra Integração de IA em Administração.
2. Cole a chave em Chave da API Gemini. O botão Validar e conectar só fica ativo com a chave colada.
3. Use Validar e conectar e confira o selo de situação e o modelo informado.
4. Para trocar, cole a nova chave e use Validar e substituir. Desconectar remove a chave configurada pelo administrador.
5. Leia o aviso de privacidade antes do campo da chave.

### Como conferir se deu certo

O selo mostra Gemini conectado e o modelo em uso.

### O que merece atenção

Não envie a chave por mensagem ou e-mail. Depois de validada, ela fica só no servidor e não aparece de novo. O nível gratuito do Google tem limites de uso.

<a id="guia-config_perfis_acoes"></a>

## Minha equipe · Restrições por ação

Restringir ações de recebimentos e notas fiscais para um membro.

### Antes de começar

Use um perfil de administrador com acesso geral e confira a empresa no cabeçalho.

### Como fazer

1. Em Minha equipe, abra Ações no membro e selecione Restrições por ação.
2. Confira o nome, o perfil e a obra. Escolha Restringir somente nas ações que o membro deve deixar de executar. Herdar segue as permissões que ele já tem.
3. Use Revisar alterações, leia o resumo, informe o motivo e selecione Confirmar restrições.
4. Abra Histórico das restrições para conferir autor, horário, motivo e as configurações anterior e atual.
5. Para voltar à regra do perfil, escolha Herdar na ação e confirme com um novo motivo.

### Como conferir se deu certo

O membro continua na mesma empresa, com o mesmo perfil e a mesma obra. O ajuste fica registrado no histórico.

### O que merece atenção

Herdar não concede permissões acima do perfil. Se o cadastro mudou enquanto o editor estava aberto, use Recarregar configuração e confira o escopo antes de tentar novamente. Alterar o acesso não registra baixas ou estornos e não muda o DRE nem o caixa.

<a id="guia-config_acoes_liberadas"></a>

## Minha equipe · Ações liberadas

Liberar ações pontuais além do perfil-base para um membro sem trocar o perfil inteiro.

### Antes de começar

Use um perfil de administrador com acesso geral na empresa (sem restrição por obra) e confira a empresa no cabeçalho.

### Como fazer

1. Em Minha equipe, abra Ações no membro e selecione Ações liberadas.
2. Confira o nome, o perfil e a obra exibidos no topo. Use Buscar ação e Área para localizar o comando.
3. Observe a situação de cada item: Já incluída no perfil vem do perfil-base e não pode ser desmarcada aqui; Não incluída no perfil e Liberação extra ativa mostram as liberações extras.
4. Se aparecer Aba necessária em uma ação marcada, revise o aviso em Abas necessárias. Marque Liberar também as abas necessárias para as ações concedidas apenas se quiser habilitar essas abas junto com a liberação (Ajustes nunca é liberada por esse atalho).
5. Use Revisar alterações, confira Liberar e Retirar, preencha Motivo da alteração (obrigatório, até 500 caracteres) e selecione Confirmar liberações.
6. Abra Histórico das liberações para conferir quem alterou, data, motivo, ações liberadas e ações retiradas.
7. Para revogar uma liberação extra, desmarque a ação e confirme com um novo motivo; abas habilitadas antes não são removidas automaticamente.

### Como conferir se deu certo

A alteração é gravada na hora com registro de auditoria no histórico do membro.

### O que merece atenção

Importar extrato bancário e consultar o Banco Inter também permite ler os movimentos da conta no banco: libere somente para quem pode vê-los. Ações exclusivas de administrador e a modalidade de pagamento do funcionário não podem ser liberadas aqui. Uma liberação extra não remove a restrição por obra nem as travas D4 de recebimentos e notas fiscais (Restrições por ação). Se o cadastro ou o escopo do membro mudou enquanto a tela estava aberta, use Recarregar configuração antes de confirmar. Alterar permissões não registra lançamentos nem altera o DRE.

<a id="guia-config_membros"></a>

## Central do administrador · Minha equipe

Consultar os membros e administrar os acessos da empresa.

### Antes de começar

Confira o perfil e as obras que cada pessoa deve acessar. Alterações de acesso exigem administrador.

### Como fazer

1. Em Minha equipe, use Restrição por obra para localizar membros vinculados a uma obra específica. Escolha Sem restrição de obra para ver os membros cujo cadastro permite consultar todas as obras que o perfil autoriza. Combine com a busca, a situação e o perfil.
2. Na Central do administrador, escolha Usuários e permissões (em Ajustes, o atalho Usuários e permissões abre essa área). Busque por nome ou e-mail e refine Situação do membro e Perfil do membro.
3. Como administrador, use Adicionar membro ou clique no nome para editar. Confira Dados do membro e Permissões de acesso.
4. Revise as telas marcadas, o perfil e a restrição de obra. Use Salvar e aguarde a confirmação.
5. No menu Ações do membro, localize Restrições por ação, Ações liberadas, Ativar login ou Redefinir senha, Definir PIN, Liberar todas as obras e Ativar membro ou Inativar membro, conforme o registro.
6. Em Permissões de acesso de um membro de Compras, marque Permitir perfil Financeiro completo e salve. No cabeçalho, o membro usa Entrar em Financeiro ou Voltar a Compras. A restrição por obra vale nos dois perfis. Para revogar, desmarque e salve.

### Como conferir se deu certo

O cadastro mostra o perfil e a situação esperados após a confirmação.

### O que merece atenção

PIN é o código de identificação do operador. Administrador restrito a uma obra cadastra, edita, ativa login e define PIN somente de membros dela; os demais ficam com o administrador de acesso geral. Inativar o acesso do membro não registra desligamento do funcionário. Última atividade depende das sessões disponíveis; use Atualizar on-line para consultar novamente. Quem esqueceu a senha recebe uma senha temporária por Redefinir senha.

<a id="guia-fin_relatorios_obra"></a>

## Financeiro · Relatório completo por obra

Conferir custos, receitas e composição de uma obra sem registrar operações.

### Antes de começar

Escolha a obra e o intervalo de competências. Competência é o mês em que o valor é reconhecido no resultado.

### Como fazer

1. Em Relatórios financeiros, escolha Financeiro completo por obra em Visão dos relatórios.
2. Selecione Obra do relatório, Competência inicial da obra e Competência final da obra. Use Aplicar período da obra.
3. Clique nos totais ou em Custos por etapa para abrir o memorial e conferir a origem. Feche a consulta para voltar ao relatório.
4. Use Exportar CSV da obra, Exportar Excel da obra ou Imprimir / salvar PDF da obra para compartilhar o período aplicado.

### Como conferir se deu certo

Os totais, memoriais e arquivos representam a mesma obra e o último período aplicado.

### O que merece atenção

Custos reconhecidos e pagamentos são análises diferentes. Componentes ausentes não são estimados e o rateio da administração central não está incluído. Confira a base gerencial e as pendências antes de usar o resultado. Exportar ou abrir um memorial não confirma pagamento.

<a id="guia-config"></a>

## Ajustes

Manter as preferências pessoais e os parâmetros da empresa, um assunto por vez.

### Antes de começar

Saiba qual assunto quer mudar. Ajustes que valem para toda a empresa exigem administrador.

### Como fazer

1. Escolha o assunto em Assuntos dos ajustes: Preferências pessoais, Dados da empresa, Tributação, Liberações do ponto, Feriados ou Backup. No celular, o mesmo seletor aparece como lista.
2. Confira os valores atuais antes de editar. Cada assunto tem um só botão principal, como Salvar dados da empresa ou Salvar alíquotas.
3. Salve e aguarde a confirmação na tela.
4. Usuários e a chave de IA têm tela própria: em Ajustes em outras telas, use Usuários e permissões para abrir a Central do administrador ou Integração de IA para configurar a chave.

### Como conferir se deu certo

O assunto mostra o valor salvo depois da confirmação.

### O que merece atenção

Mudanças em Dados da empresa e Tributação valem para toda a empresa. Para sair do sistema, use Sair do sistema no rodapé do menu lateral.

<a id="guia-config_preferencias"></a>

## Ajustes · Preferências pessoais

Escolher o tema e o espaço entre os controles da sua tela.

### Antes de começar

Nada a preparar: a preferência vale só para você, neste navegador.

### Como fazer

1. Em Ajustes, escolha Preferências pessoais.
2. Escolha o Tema e a Densidade. A tela muda na hora.
3. Use Restaurar padrão para voltar ao MARCELL Preciso com densidade padrão.

### Como conferir se deu certo

A aparência escolhida fica salva neste navegador.

### O que merece atenção

Aparência não altera dados, permissões nem regras.

<a id="guia-config_empresa"></a>

## Ajustes · Dados da empresa

Manter nome, CNPJ e contatos usados em documentos, avisos e solicitações.

### Antes de começar

Tenha o CNPJ, os e-mails e os números de WhatsApp com DDI e DDD.

### Como fazer

1. Em Ajustes, escolha Dados da empresa.
2. Preencha os campos. O texto abaixo de cada campo mostra o formato: CNPJ com 14 dígitos e WhatsApp só com números, como 5581999990000. Ao sair do CNPJ, os dados da Receita são buscados.
3. Em E-mail aprovador, informe quem recebe os pedidos de liberação do ponto.
4. Use Salvar dados da empresa e aguarde a confirmação.

### Como conferir se deu certo

Os dados aparecem nos documentos e avisos da empresa.

### O que merece atenção

Os pedidos de liberação sempre ficam registrados em Liberações do ponto. O E-mail aprovador só acrescenta um aviso por e-mail, preparado quando quem pede tem acesso a esse endereço; sem ele, vale o e-mail do administrador ativo cadastrado, e sem nenhum dos dois nenhum e-mail é preparado.

<a id="guia-config_tributacao"></a>

## Ajustes · Tributação

Informar as alíquotas usadas no cálculo automático do DRE (Demonstração do Resultado) da empresa.

### Antes de começar

Tenha as alíquotas informadas pela contabilidade.

### Como fazer

1. Em Ajustes, escolha Tributação.
2. Preencha ISS, PIS e COFINS sobre o faturamento e, se houver, IR estimado e CSLL estimada, que o DRE aplica sobre o lucro antes do IR (LAIR), não sobre o faturamento. Use vírgula para decimais, como 0,65.
3. Confira a Carga sobre faturamento calculada abaixo dos campos.
4. Use Salvar alíquotas e aguarde a confirmação.

### Como conferir se deu certo

O DRE da empresa passa a usar as alíquotas salvas.

### O que merece atenção

No Simples Nacional, preencha só o ISS com a alíquota efetiva total e deixe os demais vazios, para não somar o imposto duas vezes. Campo com letra ou símbolo mostra o erro e não é salvo.

<a id="guia-config_liberacoes"></a>

## Ajustes · Liberações do ponto

Decidir os pedidos para alterar um ponto já finalizado.

### Antes de começar

Leia o motivo informado por quem pediu.

### Como fazer

1. Em Ajustes, escolha Liberações do ponto. O número ao lado do nome mostra quantos pedidos aguardam.
2. Em cada pedido, confira obra, data, trabalhador e motivo.
3. Use Liberar por 30 min para permitir a correção ou Recusar.
4. Confira o resultado em Histórico de liberações.

### Como conferir se deu certo

O pedido sai da lista e aparece no histórico como Aprovada ou Recusada.

### O que merece atenção

A liberação vale por 30 minutos; depois o ponto volta a ficar bloqueado.

<a id="guia-config_feriados"></a>

## Ajustes · Feriados

Conferir os feriados considerados no ponto e na data de pagamento.

### Antes de começar

Escolha o ano que quer conferir.

### Como fazer

1. Em Ajustes, escolha Feriados.
2. Em Ano, escolha o ano.
3. Confira a lista de datas.

### Como conferir se deu certo

Você vê os feriados que o ponto e a folha consideram.

### O que merece atenção

A lista reúne feriados nacionais, de Pernambuco e de Caruaru e os incluídos pela empresa.

<a id="guia-config_backup"></a>

## Ajustes · Backup

Guardar uma cópia dos dados da empresa fora do sistema.

### Antes de começar

Tenha um local seguro para guardar o arquivo.

### Como fazer

1. Em Ajustes, escolha Backup.
2. Use Exportar backup. O navegador baixa um arquivo JSON.
3. Guarde o arquivo em local seguro.

### Como conferir se deu certo

O arquivo com os dados da empresa fica no seu computador.

### O que merece atenção

O arquivo contém dados pessoais da equipe: não envie por e-mail nem compartilhe sem necessidade.

<a id="guia-obsoletos"></a>

## Arquivo de obras e pessoas

Consultar obras concluídas ou pausadas e funcionários desligados, e reativá-los quando preciso.

### Antes de começar

Confira se a obra ou a pessoa deve mesmo voltar à operação.

### Como fazer

1. Em Itens do arquivo, escolha Obras ou Pessoas. O número ao lado mostra quantos itens há.
2. Em uma obra, use Ver dados para abrir Obras ou Reativar para devolvê-la à lista de obras ativas.
3. Em uma pessoa, use Editar para abrir o cadastro em Equipes ou Readmitir para reativá-la.

### Como conferir se deu certo

O item reativado volta para a tela de operação.

### O que merece atenção

Nada aqui foi apagado: ponto, DRE e contratos continuam preservados para consulta.

<a id="guia-obra_qualidade"></a>

## FVS / FVM

Conferir serviços e materiais da obra com um checklist.

### Antes de começar

Confira a obra, a etapa e o item a inspecionar.

### Como fazer

1. Antes de usar Gerar/atualizar plano, confira Orçamento de controle para gerar fichas. Se a base estiver ausente, confira a versão de controle em Obras → Orçamento.
2. Escolha a ficha de verificação de serviço (FVS) ou de material (FVM).
3. Preencha os itens de inspeção e registre as evidências solicitadas.
4. Revise os resultados e acompanhe as não conformidades.

### Como conferir se deu certo

A ficha registra o que foi inspecionado e os pontos a corrigir.

### O que merece atenção

A evidência deve corresponder ao serviço ou material que foi realmente conferido.

<a id="guia-obra_seguranca"></a>

## Segurança da obra

Consultar e registrar o acompanhamento de segurança disponível na obra.

### Antes de começar

Confira a obra e a data da inspeção ou ocorrência.

### Como fazer

1. Abra a área de Segurança da obra.
2. Consulte os registros e preencha os dados que a tela disponibiliza.
3. Revise as evidências e encaminhe as pendências ao responsável.

### Como conferir se deu certo

O acompanhamento está associado à obra correta.

### O que merece atenção

Registre somente fatos conferidos e mantenha o responsável informado sobre pendências.

<a id="guia-obra_portal"></a>

## Portal do cliente

Configurar o acompanhamento que será disponibilizado ao cliente.

### Antes de começar

Entre como administrador, confira a obra e aguarde a confirmação de salvamento das alterações.

### Como fazer

1. Abra Portal do cliente na obra e ative o portal.
2. Escolha Diários e fotos, Cronograma, Medições, Caixa da obra, Gastos por categoria, Administração e equipe, Previsto e realizado por etapa, Notas fiscais, Compras e demais conteúdos desejados. Administração e equipe libera nomes, composição dos custos, reservas e ponto somente para perfis autorizados. Marque os documentos liberados individualmente.
3. Aguarde o salvamento das opções. Use Atualizar dados publicados, confira as quantidades e use Confirmar publicação. Essa liberação permite consultar os dados financeiros atuais nas áreas habilitadas.
4. Cadastre login e senha em Central do Administrador → Acessos de clientes. Copiar link de login e Abrir login do cliente usam o acesso individual.
5. Para conferir sem criar acesso, use Ver como o cliente. A prévia abre na própria tela, com os dados já publicados. Em Ver como, escolha o perfil (Proprietário, Financeiro, Observador e outros) para ver o que cada um enxerga. Use Voltar à configuração para sair.
6. Para suspender o conteúdo, use Desativar acesso. Os vínculos são mantidos; a retomada exige ativar e publicar novamente.

### Como conferir se deu certo

O cliente consulta somente a obra e as áreas liberadas, após entrar com o próprio login.

### O que merece atenção

Resumo e documentos avulsos dependem da publicação da equipe. Diários, caixa, gastos, orçamento por etapa, contrato, compras e notas consultam os registros atuais após a liberação. As fotos vêm de diários concluídos; anexos fiscais vêm das notas vinculadas por ID ao pedido. Publicar não cria custo, previsão, estoque, pagamento ou lançamento no DRE. A prévia de Ver como o cliente é somente consulta: fotos, anexos e a prestação de contas em PDF abrem apenas no acesso do cliente, e ela só mostra dados depois de Atualizar dados publicados. O link compartilhado antigo foi desativado: quem o abrir é levado ao login individual. O domínio público depende da configuração posterior de DNS e hospedagem.

<a id="guia-com_dash"></a>

## Dashboard comercial

Use esta tela para acompanhar os resultados comerciais.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Confira os indicadores e o período.
2. Abra o grupo ou registro que explica o resultado.
3. Acompanhe a próxima ação na área responsável.
4. Confira o resumo de vendas e a meta mensal. Em Distribuição das oportunidades, as barras mostram a proporção de oportunidades ativas por etapa. Abra Como são contados os indicadores comerciais. Vendas no mês usa registros de venda e data de fechamento; Conversão geral divide todas as vendas por todos os leads carregados. Valor provável de venda pondera o orçamento estimado pela probabilidade. Esses valores não são recebimento nem receita reconhecida no DRE. Sem assinatura consulta apenas os contratos anteriores; consulte os contratos atuais na central.
5. O título e os indicadores dizem o período: Vendas no mês e a meta usam o mês atual escrito por extenso (por exemplo, dezembro de 2026); Funil ativo e Valor provável de venda mostram a situação de hoje; Conversão geral usa todo o histórico. Para ler o que é receita, conversão e ticket médio, use o ícone de informação no canto de Vendas no mês e de Conversão geral: passe o mouse, toque ou chegue nele com a tecla Tab. Tocar no restante do indicador abre a tela correspondente.
6. Em Distribuição das oportunidades, cada fase (Captura, Qualificação, Reunião, Proposta, Contrato e Cliente) lista as etapas do Pipeline que reúne, com a quantidade de cada uma. O painel conta só oportunidades ativas: Transferido para engenharia, Perdido e Arquivado ficam de fora. Abrir Pipeline mostra as mesmas fases no Quadro.

### Como conferir se deu certo

Você conhece a situação comercial e os registros a acompanhar.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_workspace"></a>

## Comercial da empresa

Use esta tela para organizar a rotina comercial.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Consulte a visão de trabalho e as pendências.
2. Abra o cliente, oportunidade ou atividade desejada.
3. Atualize a próxima ação e confira o registro.
4. Confira o resumo de vendas e a meta mensal. Em Distribuição das oportunidades, as barras mostram a proporção de oportunidades ativas por etapa. Abra Como são contados os indicadores comerciais. Vendas no mês usa registros de venda e data de fechamento; Conversão geral divide todas as vendas por todos os leads carregados. Valor provável de venda pondera o orçamento estimado pela probabilidade. Esses valores não são recebimento nem receita reconhecida no DRE. Sem assinatura consulta apenas os contratos anteriores; consulte os contratos atuais na central.
5. O título e os indicadores dizem o período: Vendas no mês e a meta usam o mês atual escrito por extenso (por exemplo, dezembro de 2026); Funil ativo e Valor provável de venda mostram a situação de hoje; Conversão geral usa todo o histórico. Para ler o que é receita, conversão e ticket médio, use o ícone de informação no canto de Vendas no mês e de Conversão geral: passe o mouse, toque ou chegue nele com a tecla Tab. Tocar no restante do indicador abre a tela correspondente.
6. Em Distribuição das oportunidades, cada fase (Captura, Qualificação, Reunião, Proposta, Contrato e Cliente) lista as etapas do Pipeline que reúne, com a quantidade de cada uma. O painel conta só oportunidades ativas: Transferido para engenharia, Perdido e Arquivado ficam de fora. Abrir Pipeline mostra as mesmas fases no Quadro.

### Como conferir se deu certo

A rotina tem responsáveis e próximos passos identificados.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_real_estate"></a>

## Venda de imóveis

Use esta tela para acompanhar a comercialização de imóveis.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Localize o imóvel ou unidade.
2. Confira disponibilidade, cliente e negociação.
3. Use a ação disponível e acompanhe o negócio até a etapa contratual.
4. Em Imóveis avulsos ou Unidades, use Buscar imóveis ou unidades. Para editar um cadastro, preencha as informações e use Salvar. Cancelar ou fechar o formulário descarta as alterações ainda não salvas.
5. Em Visão geral, a faixa mostra VGV disponível, VGV vendido, Saldo a receber e Conversão; abra Mais indicadores para ver reservas, propostas, ticket médio e comissões. O ícone de informação ao lado de VGV disponível e Conversão explica o termo: passe o mouse, toque ou use a tecla Tab. O texto acima da faixa diz o período: estoque de hoje e vendas de todo o histórico.
6. Gráfico sem dado mostra o que fazer e um botão para a área de cadastro. Com uma categoria só, o gráfico vira uma frase. A legenda de Origem dos leads e de Unidades por situação mostra quantidade e percentual. Com mais de oito categorias, as menores ficam juntas em Outras, e a legenda lista quais são.
7. Corretores e parceiros, Arquivos dos imóveis e Relatórios dos imóveis ficam no menu Cadastros e relatórios, à direita das abas. Relatórios dos imóveis mostra os números por empreendimento; o desempenho por vendedor e origem fica em Gestão comercial › Relatórios. Corretores e parceiros reúne quem vende imóveis; quem indica clientes de obra fica em Propostas e contratos › Parceiros. Agenda e visitas guarda visitas a imóveis; reuniões e tarefas ficam na Agenda comercial. Os botões que abrem essas outras telas só aparecem para quem tem acesso a elas.

### Como conferir se deu certo

O imóvel e o negócio estão na situação conferida.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_pipeline"></a>

## Pipeline

Use esta tela para acompanhar oportunidades por etapa.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. No celular, a Lista abre com a busca e os primeiros cartões. Pesquisar no Pipeline considera nome, serviço e contato. Abra Visualização e prioridade para consultar atividades vencidas ou sem data, ou trocar para Quadro por fase e etapa. No computador, use Visualização do Pipeline diretamente.
2. Abra o nome para consultar a ficha. No celular, abra Mover etapa no cartão. Selecione a nova etapa e use Mover lead. Aguarde a confirmação; Perdido continua exigindo os dados da perda.
3. Escolha a oportunidade no quadro.
4. Confira a etapa, o responsável e a próxima ação.
5. Atualize a oportunidade conforme o avanço real da negociação.
6. No Quadro por fase e etapa, as etapas seguem da esquerda para a direita, agrupadas nas seis fases do painel do Comercial e, no fim, Encerradas (Perdido). Role o quadro para o lado com o mouse, o dedo ou as setas do teclado depois de clicar nele.
7. Cada cartão mostra Responsável, Probabilidade, Temperatura, Tempo na etapa e Próxima ação. Para mudar a etapa, escolha a nova etapa na lista do cartão e use Mover; arrastar o cartão para outra coluna continua funcionando. Depois de Mover, o cursor volta para o nome do lead na nova coluna e o leitor de tela anuncia a mudança. Escolher a etapa atual ou soltar o cartão na mesma coluna não grava nada. O número ao lado do nome da etapa abre o resumo de quem está nela.

### Como conferir se deu certo

O quadro representa o estágio atual da oportunidade.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar. A lista mantém o histórico e as regras existentes. Se a gravação falhar, confira o aviso de salvamento antes de repetir a ação.

<a id="guia-com_relationships"></a>

## Relacionamentos

Use esta tela para organizar contatos de clientes e parceiros.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Em Relacionamentos, use Pesquisar leads e os filtros Etapa, Responsável e Temperatura para reduzir a lista. Cada linha mostra Serviço, Cidade, Origem, Etapa, Responsável, Próxima ação, Probabilidade e Temperatura. Se nada aparecer, use Limpar filtros. Novo lead abre o cadastro.
2. Pesquise a pessoa ou empresa.
3. Confira os dados de contato e os vínculos.
4. Registre a atualização ou abra a oportunidade relacionada.
5. Na ficha de um lead salvo, abra Contratos. Os contratos atuais usam o vínculo com a proposta deste lead; contratos anteriores usam o vínculo direto. Abrir contratos deste lead leva à central nesse recorte. Voltar à ficha do lead recupera a ficha e suas edições ainda não salvas nesta sessão. A navegação não salva o lead.

### Como conferir se deu certo

Você encontrou o contato e seu relacionamento com os negócios.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar. Nomes, clientes ou obras iguais não vinculam contratos. Um lead novo precisa ser salvo antes da consulta por vínculo.

<a id="guia-com_deals"></a>

## Propostas e contratos

Use esta tela para acompanhar documentos comerciais e seus negócios.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Localize o negócio.
2. Confira a proposta, as condições e o contrato relacionado.
3. Registre o avanço pela ação disponível e confira os documentos.
4. Propostas e contratos tem o título no topo e as abas Propostas, Negociações, Contratos, Clientes e Parceiros logo abaixo. Sem proposta cadastrada, a tela explica o próximo passo: Nova proposta, se houver lead ativo, ou Abrir Relacionamentos para cadastrar o lead primeiro.

### Como conferir se deu certo

O negócio apresenta os documentos e a etapa corretos.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_management"></a>

## Gestão comercial

Use esta tela para conferir o desempenho e a organização comercial.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Escolha a consulta e o período.
2. Compare resultados, metas e pendências.
3. Abra os registros de origem para orientar as próximas ações.
4. Em Relatórios comerciais, escolha o Período: Todo o histórico, um dos últimos 12 meses ou o ano. Leads contam pela data de cadastro e vendas pela data de fechamento; o período aparece no título de cada tabela. Leads sem data de cadastro só entram em Todo o histórico, e a tela avisa quantos são. A conversão de um mês pode passar de 100% quando o vendedor fecha vendas de leads cadastrados em meses anteriores; a tela avisa quando isso acontece.
5. As tabelas mostram Por vendedor, Por origem e Funil por fase (as mesmas fases do painel e do Pipeline). No celular, cada linha vira um cartão com todos os valores, sem coluna escondida. Exportar Excel baixa a tabela por vendedor do período escolhido.

### Como conferir se deu certo

A análise pode ser relacionada aos negócios de origem.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_indicacoes"></a>

## Indicações

Use esta tela para registrar pessoas e negócios indicados.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Pesquise se a indicação já existe.
2. Informe o contato, a origem e o responsável.
3. Acompanhe o encaminhamento para a oportunidade.
4. Em Pesquisa, use Registrar e confira a obra. Se o cadastro não indicar um cliente único, selecione o cliente antes de salvar a pesquisa vinculada.
5. Depois de pedir uma indicação, use Registrar na obra no cartão da sugestão. A ação marca todas as pesquisas já cadastradas daquela obra e registra o pedido internamente. Ela não envia mensagem nem cria um lead.

### Como conferir se deu certo

A indicação está identificada e pode ser acompanhada.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_leads"></a>

## Leads

Use esta tela para registrar possíveis clientes.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Em Relacionamentos, use Pesquisar leads e os filtros Etapa, Responsável e Temperatura para reduzir a lista. Cada linha mostra Serviço, Cidade, Origem, Etapa, Responsável, Próxima ação, Probabilidade e Temperatura. Se nada aparecer, use Limpar filtros. Novo lead abre o cadastro.
2. Pesquise o contato para evitar duplicidade.
3. Cadastre ou revise nome, contato, origem e responsável.
4. Registre a próxima ação e acompanhe a qualificação.
5. Na ficha de um lead salvo, abra Contratos. Os contratos atuais usam o vínculo com a proposta deste lead; contratos anteriores usam o vínculo direto. Abrir contratos deste lead leva à central nesse recorte. Voltar à ficha do lead recupera a ficha e suas edições ainda não salvas nesta sessão. A navegação não salva o lead.
6. Na ficha, escolha Áreas do lead no celular para acessar Visão geral, Contratos e as demais áreas. No computador, use os mesmos nomes na navegação. Trocar de área conserva o preenchimento da ficha; confirme somente após conferir os dados.

### Como conferir se deu certo

O possível cliente possui contato e acompanhamento definidos.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar. Nomes, clientes ou obras iguais não vinculam contratos. Um lead novo precisa ser salvo antes da consulta por vínculo.

### Exemplo ilustrativo

Uma pessoa pediu informações sobre uma obra. Pesquise o contato, registre a origem e defina quem fará o próximo atendimento.

<a id="guia-com_funil"></a>

## Funil

Use esta tela para acompanhar a etapa de cada oportunidade.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. No celular, a Lista abre com a busca e os primeiros cartões. Pesquisar no Pipeline considera nome, serviço e contato. Abra Visualização e prioridade para consultar atividades vencidas ou sem data, ou trocar para Quadro por fase e etapa. No computador, use Visualização do Pipeline diretamente.
2. Abra o nome para consultar a ficha. No celular, abra Mover etapa no cartão. Selecione a nova etapa e use Mover lead. Aguarde a confirmação; Perdido continua exigindo os dados da perda.
3. Localize a oportunidade no quadro.
4. Abra os detalhes e confira responsável e próxima ação.
5. Atualize a etapa conforme o que foi confirmado com o cliente.
6. No Quadro por fase e etapa, as etapas seguem da esquerda para a direita, agrupadas nas seis fases do painel do Comercial e, no fim, Encerradas (Perdido). Role o quadro para o lado com o mouse, o dedo ou as setas do teclado depois de clicar nele.
7. Cada cartão mostra Responsável, Probabilidade, Temperatura, Tempo na etapa e Próxima ação. Para mudar a etapa, escolha a nova etapa na lista do cartão e use Mover; arrastar o cartão para outra coluna continua funcionando. Depois de Mover, o cursor volta para o nome do lead na nova coluna e o leitor de tela anuncia a mudança. Escolher a etapa atual ou soltar o cartão na mesma coluna não grava nada. O número ao lado do nome da etapa abre o resumo de quem está nela.

### Como conferir se deu certo

A oportunidade está na etapa que corresponde ao andamento real.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar. A lista mantém o histórico e as regras existentes. Se a gravação falhar, confira o aviso de salvamento antes de repetir a ação.

<a id="guia-com_jornada"></a>

## Jornada

Use esta tela para consultar a sequência de interações comerciais.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Localize o cliente ou oportunidade.
2. Leia o histórico e identifique o próximo passo.
3. Registre a interação realizada e a atividade seguinte.

### Como conferir se deu certo

O histórico explica o andamento do relacionamento.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_agenda"></a>

## Agenda

Use esta tela para organizar compromissos comerciais.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Escolha a data e confira os compromissos.
2. Abra ou cadastre a atividade com horário e responsável.
3. Confira os participantes e acompanhe a realização.

### Como conferir se deu certo

O compromisso aparece na data e horário corretos.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_reunioes"></a>

## Reuniões

Use esta tela para acompanhar reuniões com clientes e parceiros.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Localize ou registre a reunião.
2. Confira horário, participantes e assunto.
3. Registre o resultado e os próximos encaminhamentos.

### Como conferir se deu certo

A reunião tem resultado e próximos passos identificados.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_tarefas"></a>

## Tarefas comerciais

Use esta tela para acompanhar ações da equipe comercial.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Abra a lista e confira os prazos.
2. Crie ou abra a tarefa com responsável e vínculo correto.
3. Atualize a situação conforme a execução.

### Como conferir se deu certo

A tarefa mostra responsável, prazo e situação atuais.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_propostas"></a>

## Propostas

Use esta tela para preparar e acompanhar uma oferta ao cliente.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Localize o cliente ou oportunidade.
2. Preencha escopo, valores, prazo e condições da proposta.
3. Revise a versão antes de emitir ou encaminhar pela ação disponível.
4. Na proposta aceita, use Abrir cadastro do contrato para consultar o cadastro vinculado ou abrir o formulário preenchido com os dados da proposta. O documento do contrato é preparado fora do ERP.
5. Propostas e contratos tem o título no topo e as abas Propostas, Negociações, Contratos, Clientes e Parceiros logo abaixo. Sem proposta cadastrada, a tela explica o próximo passo: Nova proposta, se houver lead ativo, ou Abrir Relacionamentos para cadastrar o lead primeiro.

### Como conferir se deu certo

A proposta apresenta as condições revisadas para o cliente correto.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_negociacoes"></a>

## Negociações

Use esta tela para acompanhar as condições discutidas com o cliente.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Abra a oportunidade em negociação.
2. Confira valores, condições, objeções e histórico.
3. Registre o avanço e defina o próximo contato.
4. Na proposta aceita, use Abrir cadastro do contrato para consultar o cadastro vinculado ou abrir o formulário preenchido com os dados da proposta. O documento do contrato é preparado fora do ERP.

### Como conferir se deu certo

A negociação tem condições e próxima ação documentadas.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_contratos"></a>

## Comercial · Contratos

Cadastrar, conferir e acompanhar contratos por cliente e obra.

### Antes de começar

O administrador deve conferir o cadastro da contratada em Modelos de contrato. Tenha cliente, condições e documentos da negociação.

### Como fazer

1. Use Pesquisar contrato com o número ou o objeto da proposta vinculada. Confira Proposta e Obra na lista antes de abrir o contrato. No celular, abra Emissão de documentos indisponível para ler como vincular uma via preparada fora do ERP.
2. Se chegou da ficha de um lead, confira Contratos do lead. Consultar toda a central remove o recorte do lead. Voltar à ficha do lead retorna às edições preservadas na sessão.
3. Em Comercial, abra Propostas e contratos e escolha Contratos.
4. Use Novo contrato. Preencha as etapas A a G. É possível começar antes de existir obra cadastrada.
5. Selecione o cliente, a proposta compatível e a obra. Confira os dados das partes; nenhuma declaração pessoal é presumida.
6. Em Imóvel e obra, compare os dados. Salve o rascunho, selecione os campos e use Aproveitar dados selecionados da obra. Confirme os valores novamente.
7. As alterações são salvas após uma breve pausa; aguarde a confirmação. Salvar rascunho permite tentar novamente. Falhas preservam o formulário. Em conflito, copie a edição antes de fechar e reabra o registro atual.
8. Em Anexos e revisão, vincule revisões dos Arquivos da mesma obra. Confirme cada arquivo após conferir seu conteúdo.
9. Use Enviar para revisão. O administrador pode devolver com motivo ou aprovar a revisão externa quando todas as pendências forem atendidas.
10. Consulte o histórico. Depois da aprovação, use Abrir nova revisão com motivo para alterar dados; a versão anterior fica preservada.
11. No recorte de um lead, Filtros reúne também pesquisa, situação e obra. Emissão de documentos indisponível explica a limitação de PDF/DOCX. Para administrar Modelos de contrato, use Consultar toda a central; essa área continua exclusiva do administrador.
12. Ao usar Novo contrato na central, o recorte do lead é retirado para que o rascunho apareça na lista após salvar. Voltar à ficha do lead encerra o recorte de consulta e recupera as edições da ficha.

### Como conferir se deu certo

O cadastro conserva modelo, cópia da contratada, dados, anexos e histórico. Os filtros da lista permanecem ao fechar a ficha.

### O que merece atenção

Gerar PDF e Exportar DOCX estão desativados: não há emissão de documentos nesta entrega. Para aprovação, o administrador precisa conferir externamente o documento e seus anexos. Pessoa jurídica, múltiplos contratantes e obra sem loteamento exigem variante aprovada ainda indisponível. CGR (Custo Gerencial de Referência), taxa e teto são independentes; valor cadastrado na obra não define esses campos automaticamente. Dados da obra não atualizam cópias aprovadas ou assinadas.

<a id="guia-com_clientes"></a>

## Clientes

Use esta tela para consultar o cadastro de quem contrata a empresa.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Localize o cliente na lista e abra Editar cliente.
2. Confira identificação, contato e vínculos comerciais. O formulário indica o que falta para completar a qualificação.
3. No rodapé, use Salvar cliente e confira o cadastro na lista. Para sair sem salvar, use Cancelar.

### Como conferir se deu certo

O cliente correto pode ser usado na proposta ou contrato.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_parceiros"></a>

## Parceiros

Use esta tela para organizar os parceiros comerciais.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Pesquise o parceiro antes de cadastrar.
2. Confira identificação, contatos e relação comercial.
3. Acompanhe as indicações ou negócios vinculados.

### Como conferir se deu certo

O parceiro possui identificação e vínculos conferidos.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_metas"></a>

## Metas e comissões

Use esta tela para acompanhar objetivos e valores comerciais.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Selecione o período e o responsável.
2. Confira a meta, o realizado e os negócios relacionados.
3. Revise os critérios e os valores antes de qualquer encaminhamento financeiro.

### Como conferir se deu certo

A consulta explica o avanço da meta e a origem dos valores.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_perdas"></a>

## Perdas

Use esta tela para entender por que oportunidades não avançaram.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Localize a oportunidade perdida.
2. Confira ou registre o motivo pelo recurso disponível.
3. Analise os motivos recorrentes para orientar a equipe.

### Como conferir se deu certo

O motivo da perda está associado à oportunidade correta.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-com_relatorios"></a>

## Relatórios comerciais

Use esta tela para analisar os negócios e resultados comerciais.

### Antes de começar

Confira o cliente, o responsável e o período, quando disponíveis.

### Como fazer

1. Escolha o relatório e o período.
2. Ajuste os filtros de responsável, etapa ou origem disponíveis.
3. Confira os detalhes e use a saída de relatório quando disponível.
4. Em Relatórios comerciais, escolha o Período: Todo o histórico, um dos últimos 12 meses ou o ano. Leads contam pela data de cadastro e vendas pela data de fechamento; o período aparece no título de cada tabela. Leads sem data de cadastro só entram em Todo o histórico, e a tela avisa quantos são. A conversão de um mês pode passar de 100% quando o vendedor fecha vendas de leads cadastrados em meses anteriores; a tela avisa quando isso acontece.
5. As tabelas mostram Por vendedor, Por origem e Funil por fase (as mesmas fases do painel e do Pipeline). No celular, cada linha vira um cartão com todos os valores, sem coluna escondida. Exportar Excel baixa a tabela por vendedor do período escolhido.

### Como conferir se deu certo

O relatório apresenta o recorte comercial desejado.

### O que merece atenção

Proposta, contrato, assinatura e recebimento são etapas diferentes. Confira a situação antes de avançar.

<a id="guia-fin_previsao"></a>

## Financeiro · Previsão de custo final

Estimar quanto a obra custará ao terminar e explicar cada revisão.

### Antes de começar

Abra Financeiro → Custos por etapa e confira obra e data de corte. Incorrido é o custo já reconhecido; não é o total pago.

### Como fazer

1. Confira o orçamento, o incorrido e os compromissos vinculados por etapa. Em Compromissos por origem, use Vincular à previsão para conferir contrato, etapa e pedidos sobrepostos. Abra um valor para consultar sua memória. O faturamento parcial de pedidos com várias etapas é distribuído proporcionalmente ao valor dos itens.
2. Abra Conferir cobertura dos materiais e confira unidades, aplicação, saldo físico, reservas e pedidos a receber. O saldo físico reduz a necessidade de novas compras; não o desconte outra vez do incorrido. Use Ajuda da cobertura do estoque para conferir os limites e corrija as pendências na origem.
3. Abra Conferir apropriação e previsão e escolha a etapa, inclusive Sem apropriação quando faltar orçamento ou vínculo.
4. Informe todo o custo restante para concluir, incluindo compras e contratos ainda a incorrer. A revisão manual substitui a referência automática; esses compromissos não são somados outra vez. Acrescente uma reserva de risco separada e descreva as premissas.
5. Confira as mudanças adicionais. Se o custo de uma mudança já estiver no restante, marque Já incluído no acompanhamento dela.
6. Em Conferência dos aditivos no custo restante, escolha para cada aditivo: Ainda não conferido, Já está no restante informado ou Fora do restante — considerar separadamente. A escolha registra sua análise, sem mudar os valores.
7. Confirme a previsão e confira o total e o histórico. Quando a base mudar, o valor revisado permanece com aviso: use Atualizar base mantendo valores, confira e salve outra revisão.
8. Para cada aditivo conferido, preencha Justificativa da conferência do aditivo e confirme a previsão. É opcional: sem justificativa, o app salva com aviso. Para manter a pendência, escolha Ainda não conferido.
9. Consulte Histórico de conferência das duplicidades junto de Mudanças e aditivos. Confira responsável, data da conferência, decisão, justificativa, impacto e restante registrados. Use Aditivo do histórico para filtrar e as páginas para consultar registros anteriores.

### Como conferir se deu certo

Custo final = incorrido + restante para concluir + reserva de risco + mudanças explicitamente adicionais. O desvio compara esse total com o orçamento.

### O que merece atenção

Sem orçamento, premissas ou base atualizada, é possível continuar com avisos. Valores inválidos, acesso sem permissão e conflito de edição exigem correção. A estimativa não cria custo, pagamento ou receita. O aviso de possível duplicidade informa um indício, não uma confirmação. O app cruza a declaração de inclusão, as premissas e a variação entre revisões. O preço comercial do aditivo e a reserva de risco não são usados como prova de sobreposição. O histórico mostra somente conferências salvas. Alterações de nome ou etapa preservam a identificação gravada nas novas conferências. A data é a da gravação, exibida no fuso do dispositivo; não é a data de corte da previsão.

### Exemplo ilustrativo

A etapa tem R$ 80 mil incorridos, R$ 50 mil em compras ainda não faturadas e R$ 70 mil estimados para concluir. Informe R$ 70 mil, pois já incluem as compras. Com reserva de R$ 5 mil e mudança adicional de R$ 8 mil, o custo final será R$ 163 mil. Se você elevar o restante de R$ 70 mil para R$ 78 mil e mantiver o piso de R$ 8 mil como adicional, a previsão chegará a R$ 171 mil. O app avisa sobre a coincidência. Após conferir e marcar o piso como Já incluído, o custo final volta a R$ 163 mil. Se o aumento tiver outra causa, registre Fora do restante e mantenha o total justificado.

### Quem cuida de cada parte

- **Engenharia / responsável pelo orçamento:** Estimar serviços restantes, riscos e impactos das mudanças; entregar as premissas ao financeiro.
- **Financeiro ou administrador:** Conferir a origem dos valores, registrar a revisão e acompanhar desvios.

### Quando o fluxo acontece de outro jeito

- **Valor abaixo dos compromissos pendentes:** Confira cancelamentos, economias e os vínculos dos contratos. O aviso permite salvar; explique a diferença nas premissas.
- **Orçamento ou data mudou:** A revisão permanece em uso com aviso. Confira a nova base e atualize mantendo seus valores. Revisões de etapas removidas permanecem no histórico, fora do total atual, até transferência explícita.
- **Não há orçamento aprovado:** Registre a estimativa em Sem apropriação. A comparação orçamentária fica indisponível; aprove um orçamento e confira os vínculos depois.
- **Mudança já contemplada no restante:** Escolha Já incluído no restante da etapa para evitar somar o mesmo custo duas vezes.
- **Possível duplicidade de custo:** Leia o aditivo, a etapa e o motivo do aviso. Confira o restante. Se o impacto já estiver nele, abra Editar ou Atualizar acompanhamento do aditivo e escolha Já incluído no restante da etapa. Se for custo separado, registre Fora do restante — considerar separadamente na conferência da previsão e salve. É possível continuar mesmo sem resolver o aviso.
- **O aviso reapareceu depois de uma alteração:** A conferência vale para o valor do impacto, o restante e o orçamento conferidos. Se algum deles mudar, revise a análise. Aumentos iguais podem ter causas distintas; explique nas premissas e registre a opção correta.
- **Economia possivelmente abatida duas vezes:** Uma redução no restante pode coincidir com uma mudança de custo negativo ainda adicional. Confira se a economia já foi incorporada antes de manter ambos os abatimentos.
- **Conferência sem justificativa:** Confirme com aviso e complemente quando possível. A nova confirmação cria outra revisão; a decisão anterior permanece no histórico.
- **Registro antigo incompleto:** O histórico mostra apenas os dados disponíveis, marcando o registro como antigo. Se a justificativa individual não foi registrada, as premissas originais aparecem separadamente; responsável ou data ausentes não são inventados.
- **Decisão de uma base anterior:** Confira o aviso de base anterior no registro. Os valores do impacto e do restante da época ajudam a entender a decisão; uma referência antiga não significa que a base atual foi conferida.

<a id="guia-obra_aditivos"></a>

## Obra · Mudanças e aditivos

Acompanhar mudanças de escopo, execução, custo e decisão do cliente, sem interromper o trabalho por pendências.

### Antes de começar

Abra a visão geral da obra ou Financeiro → Custos por etapa. Confira o contrato vigente e a obra.

### Como fazer

1. Use Nova mudança ou aditivo e descreva o que muda. Informe impacto no contrato e prazo, inclusive zero para uma mudança apenas operacional.
2. Defina o responsável, a etapa e a execução: Planejada, Em andamento ou Concluída. A execução pode ser acompanhada enquanto a decisão está pendente.
3. Estime apenas o impacto no custo que ainda falta incorrer. Use valor negativo para economia. Escolha Não incluir, Somar como adicional ou Já incluído no restante da etapa.
4. Salve e leia os avisos. O administrador registra a decisão real do cliente em Registrar decisão, com a evidência disponível. Aprovação atualiza contrato e prazo; proposta não é receita aprovada.
5. Use Atualizar acompanhamento para rever execução, custo, responsável e evidência de uma mudança decidida. Os termos decididos ficam preservados. Para novos termos comerciais, registre outra mudança.
6. Confira o efeito na previsão e no contrato vigente. Ao cancelar, registre o motivo disponível e revise se ainda haverá custos remanescentes.
7. Quando aparecer Confira possíveis duplicidades de custo, leia o motivo e confira a previsão da etapa no Financeiro. Se o custo já estiver no restante, escolha Já incluído no acompanhamento; se for separado, registre essa análise na conferência da previsão. Salvar, decidir e acompanhar continuam disponíveis.
8. Acompanhe Histórico de conferência das duplicidades abaixo dos aditivos. O histórico está disponível na visão geral da obra e em Custos por etapa. A decisão e a justificativa da conferência são registradas ao confirmar a previsão no Financeiro.

### Como conferir se deu certo

Cada mudança tem acompanhamento e impacto explícitos, separados da aprovação comercial.

### O que merece atenção

Falta de responsável, etapa, estimativa ou evidência gera aviso e permite continuar. Cancelar ou recusar não apaga custo já incorrido nem retira automaticamente um impacto ainda marcado como adicional. Consultar ou filtrar o histórico não altera contrato, custos ou decisões. Novas conferências permanecem registradas mesmo depois de ultrapassar as 100 revisões resumidas da previsão; registros antigos dependem do histórico ainda disponível na base.

### Exemplo ilustrativo

O cliente pede outro piso: proposta de R$ 12 mil e cinco dias. A execução começa enquanto a decisão está pendente. Restam R$ 8 mil de custo: marque Adicional se esse valor ainda não estiver na previsão da etapa. Depois de incorporá-lo à estimativa da etapa, mude para Já incluído.

### Quem cuida de cada parte

- **Engenharia, financeiro ou administrador:** Registrar a mudança e manter o acompanhamento.
- **Administrador:** Registrar a aprovação ou recusa real do cliente.
- **Administrador ou financeiro:** Cancelar e conferir os efeitos contratuais e custos remanescentes.

### Quando o fluxo acontece de outro jeito

- **Decisão sem evidência:** Registre com aviso e complemente a evidência em Atualizar acompanhamento.
- **Execução iniciada sem aprovação:** Mantenha Em andamento e trate a pendência com o responsável; execução não significa aprovação.
- **Mudança sem impacto financeiro ou prazo:** Registre com zero para acompanhar apenas escopo ou execução.
- **Mudança recusada ou cancelada com custo restante:** Confira o custo ainda necessário e escolha explicitamente se ele continua adicional, já está incluído ou fica fora da previsão.
- **Aditivo e previsão parecem repetir o custo:** O aviso pode vir de inclusão declarada, premissas ou variação do restante igual ao impacto de um ou vários aditivos da mesma etapa. O app não altera os valores automaticamente. Confira os registros e ajuste a opção de impacto ou registre que o custo permanece separado.

<a id="guia-arquivos"></a>

## Arquivos e permissões

Reunir documentos por obra, com pastas, links, uploads e controle de acesso.

### Antes de começar

Confirme a obra em Obra dos arquivos e escolha Arquivos e pastas em Área da documentação.

### Como fazer

1. Abra ou crie a pasta e a subpasta de destino.
2. Use Adicionar arquivos para enviar vários arquivos de uma vez ou Adicionar link ou documento para um só arquivo de até 3 MB, com detalhes, ou um link; confira título e revisão antes de salvar.
3. Selecione o documento e abra Visualizar para consultar o original no MARCELL ou adicionar uma nova revisão.
4. Como administrador, entre na pasta e use Permissões desta pasta: herde o acesso ou escolha Sem acesso, Leitura ou Leitura e edição para cada pessoa.
5. Na obra e pasta corretas, arraste um arquivo do computador para a área Documentos da obra. O formulário abre com arquivo, título e pasta preenchidos; confira Identificação da revisão e use Salvar documento. Arrastar não envia nem salva automaticamente. No celular, use Adicionar link ou documento, escolha Enviar arquivo em Tipo de documento e toque em Selecionar arquivo.
6. Use Criar pastas padrão para completar a estrutura sem apagar pastas ou documentos existentes. Projetos contém Projetos de Arquitetura e Projetos de Engenharia. A ação reaproveita a pasta Projetos existente e não duplica subpastas; nomes diferentes não são associados automaticamente.
7. Para vários documentos, abra a pasta e arraste até 20 arquivos juntos. No celular ou pelo teclado, use Adicionar arquivos e Selecionar arquivos. Confira Destino e Arquivos do lote e use Enviar arquivos uma vez. Os nomes dos arquivos viram os títulos, todos com revisão R01. Não é necessário cadastrar cada um.
8. Para excluir, abra o documento da central e use Excluir documento. Confira o nome, a obra, a pasta e a quantidade de revisões. Cancelar fecha a confirmação sem iniciar a exclusão; Excluir documento confirma todas as revisões. Os arquivos vão para a lixeira do OneDrive, os links externos saem apenas da central e o histórico permanece.
9. A central acompanha a obra escolhida nas telas vinculadas, dentro das suas permissões. Pastas do OneDrive mostra a organização física; Abrir central de documentos retorna aos documentos com revisões e permissões. Marque as caixas para selecionar vários documentos; tocar no nome abre os detalhes.

### Como conferir se deu certo

O documento aparece na pasta correta, com revisões e histórico; pessoas sem acesso não recebem os registros da pasta.

### O que merece atenção

Subpastas acumulam restrições das pastas superiores; administradores mantêm acesso. Anexos dos módulos seguem o acesso de origem. As permissões da central não alteram o compartilhamento de links externos no provedor. Para envio em lote, arraste até 20 arquivos de uma vez, com até 3 MB por arquivo. Para arquivos maiores, use um link da nuvem. Pastas arrastadas não são aceitas. Soltar em uma pasta sem permissão ou nos vínculos dos módulos não cria documento. Se houver uma edição aberta, conclua ou cancele antes de adicionar outro documento; no formulário de documento, arrastar troca o arquivo selecionado. Cancelar não envia o arquivo. Uploads continuam no OneDrive e precisam de conexão disponível. Anexar arquivos ou criar pastas não cria compromisso, estoque, custo no DRE nem pagamento. Cada arquivo continua limitado a 3 MB e aos formatos permitidos. Se algum for inválido, corrija a seleção antes de enviar. A lista mostra o andamento. O lote só aparece na pasta depois de concluir todos os envios e salvar a organização; falha mantém a lista para tentar novamente, reaproveitando envios confirmados. Documentos existentes não são substituídos: nomes iguais criam documentos separados. Cancelar não apaga arquivos já enviados ao OneDrive. Não feche nem recarregue durante uma tentativa: o lote e seu andamento ficam apenas nesta tela. Pastas somente leitura e vínculos dos módulos não aceitam envio. A exclusão exige a mesma permissão de edição da pasta. Vínculos dos módulos e documentos preservados em contratos comerciais não podem ser excluídos por aqui. Uma revisão compartilhada com outro documento ou módulo bloqueia o envio à lixeira. Arquivo antigo sem identificação segura precisa de conferência. Se houver falha, o documento fica com Exclusão pendente; algumas revisões podem já estar na lixeira. Use Concluir exclusão, inclusive após recarregar. Cancelar a confirmação de uma pendência apenas fecha a janela; não desfaz arquivos já enviados. O documento sai da lista somente após confirmar todas as revisões. A conexão com o OneDrive pode precisar ser renovada pelo administrador. Recuperar um arquivo na lixeira não restaura seu cadastro na central. A ação não altera contratos, despesas, estoque, custo no DRE ou pagamentos.

### Exemplo ilustrativo

Para atualizar uma planta, confira a pasta da obra e a revisão existente. Consulte o histórico para distinguir a planta atual da anterior.

<a id="guia-arquivos_revisoes"></a>

## Arquivos · Revisões, busca e comparação

Consultar a revisão correta, pesquisar o texto do PDF e comparar duas emissões.

### Antes de começar

Abra um documento e confira a identificação da revisão atual.

### Como fazer

1. Em Revisão do documento, selecione a emissão desejada. O aviso de revisão antiga identifica a atual; use Abrir revisão atual para voltar a ela.
2. Para um PDF com texto, digite uma palavra ou expressão em Buscar no texto do PDF. A busca percorre todas as páginas; use Ir para página no resultado.
3. Use Comparar revisões e escolha outra emissão em Comparar com a revisão. Cada painel permite consultar, buscar, navegar e baixar seu próprio arquivo.
4. Use Encerrar comparação para manter a consulta individual ou Fechar visualização para voltar ao cadastro; consulte Histórico de revisões para ver os registros anteriores.

### Como conferir se deu certo

As duas emissões estão identificadas e o conteúdo corresponde à revisão selecionada.

### O que merece atenção

A comparação é visual, lado a lado no computador e empilhada no celular; não marca diferenças automaticamente. A busca não faz OCR: PDFs apenas digitalizados podem não ter texto pesquisável. Se o acesso for negado, confira sua sessão e a permissão antes de tentar novamente.

<a id="guia-arquivos_dossie"></a>

## Arquivos · Dossiê de licenciamento

Organizar as exigências da Prefeitura, do cartório e do condomínio e preparar um pacote documental conferível.

### Antes de começar

Confirme a obra e escolha Dossiê de licenciamento em Área da documentação. O dossiê usa o mesmo cadastro do módulo Licenciamento.

### Como fazer

1. Selecione a exigência na lista ou no seletor do celular. Confira a situação e preencha responsável, validade e observações; salve a exigência.
2. Para exigências condicionais, defina se o item se aplica. Se marcar Não ou Não se aplica, informe uma justificativa. Confira o aviso de documentação faltante.
3. Use Anexar documento à exigência para um arquivo novo de até 20 MB. Use Enviar nova revisão de… para atualizar o mesmo anexo. O nome padronizado identifica obra, área, item e revisão; o nome original permanece no histórico.
4. Abra Visualizar anexo e revisões para conferir o conteúdo. O ZIP inclui a revisão atual de cada anexo, incluindo itens adicionais e documentos gerais cadastrados.
5. Use Baixar dossiê final somente quando não houver pendências. Se estiver incompleto, use Baixar ZIP parcial · INCOMPLETO: confira os arquivos, INDICE.csv, MANIFESTO.json e PENDENCIAS.txt antes de compartilhar.
6. Consulte Histórico de exportações para conferir quando o pacote foi preparado e as pendências registradas.

### Como conferir se deu certo

O ZIP contém os arquivos nativos com nomes padronizados e índice. O pacote parcial leva INCOMPLETO no nome; o final é bloqueado quando há pendências ou falha ao ler um arquivo.

### O que merece atenção

Anexo ausente, vencimento, situação pendente ou aplicabilidade indefinida impedem o final. O pacote é montado no navegador com limite de 100 MB; arquivos não lidos no parcial constam nas pendências. A exportação baixa o ZIP e não o envia automaticamente à Prefeitura ou ao cartório. A conferência interna não equivale à aprovação do órgão. Edição e exportação exigem administrador ou engenheiro autorizado.

<a id="guia-licenca"></a>

## Licenciamento

Acompanhar as exigências e etapas de aprovação da obra com evidências documentais.

### Antes de começar

Selecione a obra e confira o tipo de licença, os órgãos e o condomínio envolvidos. Se aparecer Nenhuma obra disponível, confirme o cadastro e seu acesso à obra.

### Como fazer

1. Confira a obra e a Situação dos documentos no início da tela. No celular, abra Condomínio e procedimento para revisar os dados e as exigências.
2. No celular, selecione a Obra e confira o progresso. Abra Condomínio e procedimento para ver os dados do processo e Condições de entrada para conferir os pré-requisitos.
3. Abra o grupo de documentos desejado. O resumo do grupo mostra quantos itens aplicáveis foram concluídos. Use Editar exigência para abrir o item e atualizar a situação conforme a evidência.
4. Use Anexar documento na exigência correta. Abra Protocolo e emissão para consultar ou preencher seus campos. Quando o modelo exigir, abra Verificação e liberação. No computador, as seções aparecem abertas.
5. Em Arquivos, escolha Dossiê de licenciamento para cadastrar responsável, validade e aplicabilidade, revisar anexos e consultar a documentação faltante.
6. Prepare o ZIP final quando estiver completo ou um ZIP parcial INCOMPLETO com a relação de pendências; confira o pacote antes de encaminhar ao órgão.
7. Escolha a situação de cada documento no seletor ao lado do nome. Para vários documentos sem responsável, escolha a pessoa no seletor do topo e use Aplicar aos sem responsável.

### Como conferir se deu certo

Cada etapa mostra a situação e os anexos correspondentes, compartilhados com o dossiê em Arquivos.

### O que merece atenção

Anexar um documento ou concluir a conferência interna não comprova aprovação do órgão. O ZIP é baixado para conferência e envio manual; o sistema não protocola a documentação automaticamente.

<a id="guia-cmp_contratos"></a>

## Compras · Contratos e medições

Consultar contratos de fornecimento e acompanhar serviços medidos.

### Antes de começar

Confira a obra, o fornecedor e seu acesso aos serviços de terceiros.

### Como fazer

1. Em Contratos e medições, escolha Fornecimento ou Serviços e medições.
2. Em Fornecimento, use Novo contrato quando autorizado; confira fornecedor, vigência, itens, preços e quantidades.
3. Use Adicionar insumo e Remover insumo para ajustar os itens do formulário; confira o total e use Salvar contrato.
4. Em Serviços e medições, revise os filtros e abra Ficha do contrato para consultar valores contratados, aprovados, baixados e a pagar.
5. Na ficha, abra Medições e escolha Consultar títulos da medição para ler obrigação, baixas e saldo do principal e, quando houver, da garantia técnica.
6. Use Abrir medição em Terceiros para ir ao registro da execução, conferir retenções e valores líquidos e usar as ações permitidas. Voltar a Contratos e medições reabre a ficha.
7. Use Conferir medição no DRE para consultar o custo reconhecido da mesma obra e competência. O atalho fica disponível quando existe custo reconhecido e seu perfil pode acessar Terceiros e DRE. Feche o memorial e use o retorno do aplicativo para voltar à ficha.

### Como conferir se deu certo

O contrato e seu histórico ficam identificados no recorte escolhido.

### O que merece atenção

Alterar o formulário não salva automaticamente. O acesso aos serviços e às medições depende do perfil; contrato de fornecimento não confirma entrega nem pagamento.

<a id="guia-cmp_ficha"></a>

## Compras · Ficha rápida

Consultar e continuar uma compra sem reconstruir a pesquisa.

### Antes de começar

Confira a obra e os filtros da fila.

### Como fazer

1. Clique no código na Tabela ou no Kanban. A ficha abre à direita; no celular, ocupa a tela.
2. Confira etapa, prazo e responsável. Em pedidos, compare Valor do pedido, Pago e Saldo a pagar; adiantamentos aparecem em aviso.
3. Use a próxima ação. Ao abrir Receber materiais pela ficha, Cancelar, Fechar ou Escape retomam essa mesma ficha, com a busca, os filtros, a página e a posição preservados. O foco retorna à ação Receber materiais. Quando a próxima ação abrir uma área completa, use o botão Voltar para a solicitação ou a cotação indicada. A ficha rápida reabre no mesmo registro.
4. Voltar à fila, Fechar ou Escape encerram a consulta, mantendo busca, filtros e página.

### Como conferir se deu certo

Consultar não grava; a operação exige confirmação no formulário.

### O que merece atenção

Receber não paga. Sem confirmação, repita o mesmo botão na ficha aberta. Após recarregar, use Retomar trabalho salvo para a confirmação pendente.

<a id="guia-cmp_realizada"></a>

## Compras · Registrar compra já realizada

Lançar de uma só vez uma compra que já aconteceu, sem passar por solicitação e cotação: pedido, entrega, nota fiscal e pagamento.

### Antes de começar

Tenha a obra, o fornecedor cadastrado, os materiais cadastrados no catálogo, a nota fiscal e, se já pagou, a data e o valor do pagamento. Se a compra já tem um pedido no ERP, abra a ficha desse pedido em vez de usar este botão.

### Como fazer

1. Em Compras, abra a aba Pedidos e use Registrar compra já realizada, ao lado de Novo pedido.
2. Em Compra, escolha Obra da compra e Fornecedor e informe a Data da compra original.
3. Em Materiais e entrega, escolha cada material e preencha Quantidade e Preço unitário (R$). Na quantidade, 1.000 é mil e 1,5 é um e meio; quando houver ponto, confira o número em Lido como, abaixo do campo. Use Adicionar material para mais itens. Em Entrega dos materiais, escolha Recebi todos os materiais e informe a Data da entrega; se a entrega foi parcial, deixe A receber e registre depois em Receber.
4. Em Nota fiscal, preencha Número da nota, Série, Data de emissão, Vencimento e Valor da nota (R$). Use Usar total dos materiais para copiar a soma dos itens; o valor da nota precisa ser igual a essa soma.
5. Em Pagamento, escolha A pagar, Pago integralmente ou Pago em parte. Se já pagou, informe Data do pagamento, Quem pagou e, no parcial, Valor pago (R$). Quando aparecer Saída do extrato, você pode vincular a saída bancária de mesma data e valor. Se já tiver o comprovante, use Selecionar comprovante e escolha o PDF ou a imagem de até 5,5 MB; ele é opcional e pode ser anexado depois na ficha da compra.
6. Confira Total, Pago e Saldo e use Confirmar compra. Se a confirmação não chegar, use Reenviar registro: o ERP reconhece o mesmo envio e não grava a compra duas vezes.

### Como conferir se deu certo

O pedido fica marcado como compra já realizada. Com a entrega informada, os materiais entram no estoque da obra. Para o administrador, a nota é lançada e o custo entra no DRE (resultado da obra) pela data de emissão. Para o perfil de compras, o pedido guarda os dados da nota e o Financeiro usa Lançar nota deste pedido para conferir e lançar.

### O que merece atenção

Todas as datas precisam ser até hoje e fora de período financeiro fechado. Se uma etapa for recusada, nada é gravado. A mesma nota não pode ser lançada duas vezes para o mesmo fornecedor. Registrar o pagamento não envia dinheiro; sem vínculo com o extrato, faça o vínculo depois na Conciliação. A conferência fiscal da nota continua pendente no Financeiro.

<a id="guia-fin_ficha"></a>

## Financeiro · Ficha rápida

Conferir o compromisso e a ação permitida.

### Antes de começar

Confira obra, movimentação e prazo em Hoje.

### Como fazer

1. Clique no nome na Tabela ou no Kanban.
2. Compare Valor original, Liquidado e Saldo em aberto. Vencimento inválido fica em Sem vencimento.
3. Se houver pagamento do pedido sem vínculo, use Alocar adiantamento e revise antes de pagar.
4. Use a próxima ação. Na conferência fiscal, feche a ficha fiscal e use Voltar à fila financeira para retomar a origem.
5. Consultar detalhamento abre origem e documentos; Fechar memorial retoma a ficha. Voltar à fila, Fechar ou Escape encerram a consulta.

### Como conferir se deu certo

O recorte da sessão é conservado; consultar não registra pagamento.

### O que merece atenção

A ação depende do perfil e da obra. Registrar pagamento não executa transferência bancária. Se o título sair do recorte, volte à fila para conferir os saldos.

<a id="guia-cmp_pagamento"></a>

## Compras · Registrar pagamento

Registrar pagamentos.

### Antes de começar

Confira Obra da obrigação, Fornecedor, Valor da obrigação, Saldo a pagar e os pagamentos anteriores.

### Como fazer

1. Em uma nota com valor líquido de R$ 0, o saldo para o fornecedor fica zerado e não há pagamento a registrar. A conferência fiscal continua disponível se estiver pendente.
2. Preencha Origem real do pagamento, Valor pago e Data do pagamento. Informe o dia em que o pagamento aconteceu. Confira o saldo após a baixa. Use Selecionar comprovante para anexar o PDF ou imagem, ou vincule a saída existente da conta da empresa. O formulário avisa quando não há comprovante nem movimento associado. Remover comprovante retira o arquivo do rascunho.
3. Em Alocar pagamento já realizado, selecione Pagamento do pedido, informe Valor a alocar e use Alocar adiantamento. Respeite os dois saldos.
4. Para corrigir, use Desfazer alocação, preencha Motivo para desfazer a alocação e confirme. O saldo volta ao adiantamento, sem devolução bancária.
5. Use Registrar pagamento para uma nova saída real e aguarde. Pagar não conclui entrega nem conferência fiscal. Informe o motivo do adiantamento, se possível.
6. Após recarregar, use Retomar trabalho salvo. Reabra o rascunho ou retome a confirmação original.
7. No formulário de pagamento, Cancelar e Registrar pagamento ficam no rodapé. Se a baixa retornar um erro, leia o aviso acima dos botões antes de tentar novamente.
8. Em Data do pagamento, informe o dia em que o pagamento aconteceu. O formulário aceita até a data de hoje no horário da Bahia. Enquanto o pagamento estiver previsto, mantenha o título em aberto e acompanhe o vencimento em Caixa de 13 semanas. Se o campo indicar data futura, corrija a data. O valor digitado continua no formulário.
9. Se o comprovante chegar depois da baixa, abra Compras, localize o pedido e use Ficha completa · notas e anexos. Em Pagamentos e conciliação, na baixa correspondente em Baixas registradas, use Anexar comprovante e escolha o PDF ou a imagem de até 5,5 MB. Aguarde a mensagem com o nome do arquivo anexado à baixa e confira em Comprovantes desta baixa. Quando a baixa já tem comprovante, o botão passa a Anexar outro comprovante e o novo arquivo se soma aos anteriores. Anexar não muda valor, data, origem nem saldo. Essa parte da ficha aparece para os perfis Administração e Financeiro com acesso ao Financeiro. Se aparecer Reenviar comprovante, use esse botão sem fechar a ficha, em vez de escolher o arquivo de novo.
10. Se o pagamento foi por Pix, copie o identificador de ponta a ponta do comprovante em ID do Pix. Se o ID já estiver num pagamento, confira a baixa ou aloque o adiantamento existente. Se estiver apenas no extrato, selecione a saída correspondente.
11. Antes de usar Registrar pagamento, confira Origem real do pagamento e leia Efeito da baixa. A origem prevista no pedido, quando exibida, serve de sugestão. Se o cliente pagou o fornecedor, escolha Cliente pagou diretamente. A baixa reduz o saldo do fornecedor e a nota mantém sua competência no DRE da obra.
12. Para sair antes de confirmar o desfazimento, use Cancelar desfazimento. A alocação fica registrada e o foco volta a Desfazer alocação.

### Como conferir se deu certo

O histórico registra autor, data, origem, valor e os vínculos informados. Registrar no ERP não transfere dinheiro.

### O que merece atenção

Alocar preserva data e total pagos; a classificação muda nessa data e o histórico registra o vínculo. Período fechado ou rateio entre obras impede alocação. Desfaça vínculos antes de estornar ou reclassificar a origem. Confirmação pendente bloqueia outra operação no registro. O rascunho inclui o comprovante neste navegador.

<a id="guia-fin_recuperacao"></a>

## Retomar trabalho salvo

Recuperar trabalho salvo.

### Antes de começar

Entre com o mesmo usuário, navegador e endereço do app.

### Como fazer

1. Use Retomar trabalho salvo e confira obra e registro.
2. Rascunho não enviado: use Reabrir rascunho e revise antes de confirmar.
3. Confirmação enviada, sem resposta: confira o histórico e use Retomar confirmação para reenviar a operação original.

### Como conferir se deu certo

A confirmação atualiza o registro; abrir o rascunho não grava.

### O que merece atenção

A recarga não envia automaticamente. Não é backup: depende dos dados locais. Abas compartilham o rascunho. Sem armazenamento, o envio é bloqueado. Obra e acesso seguem o registro atual. Registro indisponível mantém o trabalho salvo; confira a origem e as permissões. Se o armazenamento falhar na retomada, mantenha a ficha aberta e confira o histórico antes de outra operação. Em abas antigas, copie edições não salvas antes de recarregar após a atualização do ERP.

<a id="guia-cmp_recuperacao"></a>

## Retomar trabalho salvo

Recuperar trabalho salvo.

### Antes de começar

Entre com o mesmo usuário, navegador e endereço do app.

### Como fazer

1. Use Retomar trabalho salvo e confira obra e registro.
2. Rascunho não enviado: use Reabrir rascunho e revise antes de confirmar.
3. Confirmação enviada, sem resposta: confira o histórico e use Retomar confirmação para reenviar a operação original.

### Como conferir se deu certo

A confirmação atualiza o registro; abrir o rascunho não grava.

### O que merece atenção

A recarga não envia automaticamente. Não é backup: depende dos dados locais. Abas compartilham o rascunho. Sem armazenamento, o envio é bloqueado. Obra e acesso seguem o registro atual. Registro indisponível mantém o trabalho salvo; confira a origem e as permissões. Se o armazenamento falhar na retomada, mantenha a ficha aberta e confira o histórico antes de outra operação. Em abas antigas, copie edições não salvas antes de recarregar após a atualização do ERP.

<a id="guia-home_recuperacao"></a>

## Recuperar salvamento

Retomar uma edição protegida sem perder campos nem repetir ações.

### Antes de começar

Use a mesma conta, navegador e endereço. A recuperação procura primeiro a edição desta aba e depois a mais recente da mesma conta. Confira a conexão.

### Como fazer

1. Edição protegida pendente é um aviso global deste navegador e desta conta. Área da edição identifica o cadastro a conferir; ela pode ser diferente da tela aberta. O aviso não significa, por si só, que houve falha na Conciliação.
2. Antes de recuperar, salve ou cancele campos novos de outros formulários. Tentativas de salvar enquanto há outra pendência ficam protegidas separadamente.
3. Use Resolver salvamento no aviso ou no formulário aberto.
4. Se a sessão expirou, informe a senha da mesma conta em Renovar sessão; isso não grava automaticamente.
5. Use Consultar versão atual. Confira sua edição e o servidor; escolha cada campo em conflito. Nos demais campos, Manter servidor permite retirar uma mudança da revisão.
6. Use Salvar alterações revisadas e aguarde. Depois da recuperação, feche e reabra formulários antigos antes de editar novamente. Confira se outra edição aparece em Resolver salvamento e conclua as revisões até o aviso desaparecer.
7. Se a comparação disser que a edição já consta na versão consultada, use Concluir conferência. O app consulta novamente e encerra apenas essa pendência local, sem entrar na fila de envio. Se o servidor, o acesso ou a revisão local mudaram, a edição é preservada e será necessário consultar e revisar novamente.

### Como conferir se deu certo

A edição é enviada apenas após revisão explícita; a recarga não confirma operações.

### O que merece atenção

A proteção depende do armazenamento local e não é backup. Sem armazenamento, o envio fica bloqueado: mantenha a aba aberta. Verificar armazenamento retoma a conferência inicial; Proteger preenchimentos tenta gravar as tentativas que ficaram na memória; Proteger e reenviar edição tenta proteger novamente o que está na memória. Descartar edição da memória exige confirmação e perde essa tentativa; cópias já protegidas são preservadas. Sair e trocar de conta aguardam envios em andamento. Resolva o armazenamento antes de sair com uma edição apenas na memória. Concluir conferência encerra uma pendência que já consta no servidor, sem repetir a gravação. Mudança de acesso ou obra pode bloquear a retomada. Descartar edição protegida consulta o servidor e remove apenas a edição revisada; confirme com cuidado. Pagamentos e recebimentos continuam usando suas confirmações próprias. Não descarte a edição para esconder o aviso. A recuperação e o salvamento de novas alterações continuam dependendo de conferência explícita; nenhum reenvio é iniciado só por abrir a tela.

<a id="guia-plan_baseline"></a>

## Planejamento · Linha de base aprovada e índice de prazo (SPI)

Aprovar uma versão conferível de datas, calendário e orçamento para comparar o planejado com o executado.

### Antes de começar

Confira a obra, um único plano, o orçamento de controle aprovado e bloqueado, as datas e o calendário. Para cada item com valor deve existir uma única atividade executiva na etapa ou ancestral mais próximo; não há rateio automático.

### Como fazer

1. No Planejamento, abra Linha de base aprovada e índice de prazo (SPI). Confira a proposta atual e a premissa: os valores são distribuídos linearmente pelos dias trabalhados do calendário congelado.
2. Preencha Justificativa da proposta ou revisão com pelo menos 10 caracteres e use Preparar proposta de linha de base. Engenharia e planejamento podem propor; propor ainda não libera o SPI.
3. Em Versão da linha de base, escolha a proposta. Abra Conferir itens e calendário congelados e confira quantidade, unidade, atividade, datas, peso orçamentário, dias da semana e feriados. Leia a justificativa e o Histórico das linhas de base.
4. Como administrador ou diretoria, use Aprovar linha de base V seguida do número. Se datas, calendário ou orçamento mudaram desde a proposta, prepare uma nova proposta: a aprovação desatualizada é bloqueada. A aprovação registra autor e data pelo servidor, sem campo para retroagir.
5. Para revisar, ajuste a origem, registre a justificativa e prepare outra proposta. A nova aprovação passa a valer para consultas a partir do dia de aprovação; versões anteriores continuam íntegras e consultáveis. Uma proposta ligada a versão ultrapassada não pode ser aprovada.
6. Selecione uma versão aprovada e ajuste Data de referência do índice de prazo para conferir Índice de prazo (SPI) da versão consultada. No Financeiro, abra Previsões gerenciais → Indicadores da obra ou Relatório para diretoria → Execução; confira SPI da obra e Conferir memória do SPI. A consulta automática usa a última aprovação até a referência.

### Como conferir se deu certo

O histórico preserva as versões e a justificativa de cada revisão. SPI compara valor agregado e valor planejado da mesma base; tela, CSV e apresentação mostram versão, origens e motivos de indisponibilidade.

### O que merece atenção

SPI é o índice de desempenho de prazo: valor agregado (EV) dividido pelo valor planejado (PV). Abaixo de 1 indica valor agregado inferior ao planejado; acima de 1, superior. Não mede atraso em dias, caminho crítico ou previsão estatística de término. SV é EV menos PV em reais orçamentários. PV usa dias trabalhados, com distribuição linear e arredondamento acumulado por item; ao fim conserva o orçamento inteiro. EV usa pesos congelados e avanço acumulado dos mesmos itens em diário concluído e revisado. Item, atividade, orçamento, unidade e quantidade de referência precisam coincidir. Falta de medição ou duplicidade não viram zero; SPI exige cobertura integral dos itens com valor e PV positivo. Atividades sem valor não influenciam o índice. A aprovação usa o dia civil de Brasília e não reconstrói o que a equipe sabia no passado; diários são os registros atualmente carregados. Fotografias legadas de datas não são convertidas automaticamente em versões aprovadas e não calculam SPI. Não é possível editar ou apagar uma versão aprovada pelo fluxo de proposta e aprovação.

<a id="guia-fin_previsoes_accounting"></a>

## Previsões · Indicadores contábeis

Conferir rentabilidade, capacidade de pagamento e participação do capital de terceiros na empresa inteira.

### Antes de começar

Use administrador ou financeiro ativo com acesso geral, sem restrição a uma obra. Prepare o balancete completo da mesma entidade, antes dos lançamentos de encerramento do resultado, com todas as contas analíticas e meses inteiros já encerrados.

### Como fazer

1. Em Previsões gerenciais, selecione Indicadores contábeis e Todas as obras e empresa em Obra da previsão. Confira Data de referência da previsão; somente bases com término até essa data ficam disponíveis.
2. Escolha a Base contábil. Confira entidade, período, documento, revisão, situação e responsável. Se faltar uma base, abra Bases e conferência e siga a ajuda específica dessa seção.
3. Em Resumo contábil, leia Margem líquida, Liquidez corrente e Capital de terceiros / ativo. As tabelas de Rentabilidade, Liquidez e Endividamento mostram resultado, numerador, denominador, fórmula e motivo de indisponibilidade.
4. Em Memória contábil, confira Balanço de conferência, DRE contábil do período e Memória das contas contábeis, com código, grupo, movimentação e linha do CSV.
5. Use Exportar indicadores contábeis CSV ou Preparar apresentação contábil / PDF. Confira o recorte antes de compartilhar. As oito seções do CSV incluem origem, indicadores, contas, grupos, pendências, balanço, DRE e conciliação. Os números exportados usam ponto decimal; proporções usam escala de zero a um. O balancete de entrada usa o formato brasileiro indicado no modelo.

### Como conferir se deu certo

Bases conferidas liberam onze indicadores calculados sobre a mesma entidade e período. Rascunho, divergência de consistência ou denominador sem valor positivo deixam o resultado indisponível, com motivo.

### O que merece atenção

ROA é retorno sobre o ativo e ROE é retorno sobre o patrimônio líquido (PL). Nesta tela, ambos dividem o lucro líquido do período pelo saldo final, sem médias e sem anualização. Margens bruta e líquida usam receita líquida. Liquidez seca restrita usa somente caixa, equivalentes livres e recebíveis financeiros de curto prazo; a corrente usa todo o ativo circulante. Liquidez geral inclui realizável a longo prazo. Endividamento usa passivo circulante e não circulante, sem incluir o PL no numerador. PL inclui contas de patrimônio e resultado acumulado ainda não encerrado. Prejuízo pode produzir rentabilidade negativa; denominador zero ou negativo não vira zero nem infinito. Não há meta universal ou classificação automática de empresa saudável. Os índices exigem cobertura contábil completa; títulos do ERP e caixa de 13 semanas não substituem o balanço. Conferência interna não é auditoria, parecer ou demonstração contábil publicada. Consultar, abrir ajuda e exportar não grava lançamentos. A referência usa os registros atuais e não reconstrói o conhecimento do passado.

<a id="guia-fin_previsoes_accounting_base"></a>

## Previsões · Bases contábeis e conferência

Importar, conferir e preservar as revisões do balancete que sustenta os indicadores da empresa.

### Antes de começar

Peça à contabilidade o balancete antes dos lançamentos de encerramento do resultado, com saldos iniciais, débitos, créditos e saldos finais. Use somente contas analíticas, sem totais nem contas sintéticas duplicando valores. Período máximo: doze meses inteiros já encerrados.

### Como fazer

1. Em Indicadores contábeis, abra Bases e conferência e depois Importar balancete. Use Baixar modelo do balancete CSV e o Guia dos grupos contábeis do CSV para preparar a classificação.
2. Substitua todos os zeros ilustrativos do modelo pelas contas reais. Salve CSV UTF-8, separador ponto e vírgula, até 512 KB e 2.000 contas. Preserve o cabeçalho codigo;conta;grupo;saldo_inicial;debitos;creditos;saldo_final. Informe reais no padrão 1.234,56, saldos devedores positivos e credores negativos. Débitos e créditos são não negativos; zero deve estar explícito.
3. Use Selecionar balancete CSV. Confira Entidade do balancete, Documento de origem contábil, Início do período contábil e Fim do período contábil. Informe Justificativa da importação ou revisão com pelo menos dez caracteres. Importar base contábil grava um rascunho, sem liberar indicadores.
4. Leia Conferência dos saldos contábeis e Pendências da base contábil. Cada conta precisa fechar saldo inicial mais débitos menos créditos igual a saldo final; débitos e créditos totais precisam coincidir e saldos totais fechar em zero. Confira a natureza dos grupos e o balanço, incluindo resultado ainda não encerrado no PL.
5. Leia Comparação contabilidade e ERP. Se houver diferença, ausência de base comparável ou pendências do ERP, preencha Justificativa da conciliação com o ERP com pelo menos dez caracteres. Isso não cria ajustes nem lançamentos.
6. Confirme a caixa sobre entidade, contas analíticas, classificação, resultado antes do encerramento e saldos conferidos. Use Conferir base e liberar indicadores. Se os fatos do ERP mudarem durante a conferência, atualize e confira a comparação novamente.
7. Abra Histórico das bases contábeis para consultar Revisões contábeis preservadas. Para corrigir, ajuste o arquivo na contabilidade e importe nova revisão. Use Base contábil para comparar consultas das versões anteriores.

### Como conferir se deu certo

O sistema registra origem, período, contas, revisão, autor, data e comparação com o ERP. A revisão conferida permanece preservada; importar outra não apaga a anterior.

### O que merece atenção

Balancete já encerrado não sustenta a DRE deste fluxo: use o arquivo anterior ao encerramento. A DRE usa movimentação do período; o balanço usa saldos finais. O PL dos índices soma as contas de patrimônio ao resultado acumulado em aberto, que pode incluir períodos anteriores. Saldo inicial e final são conferidos em centavos. Conferir a aritmética não comprova por si só a cobertura integral: o responsável precisa confirmar entidade, grupos, prazos e todas as contas. Não misture empresas ou períodos. Base inconsistente pode ser guardada como rascunho, mas não pode ser conferida. Bases conferidas não podem ser editadas ou apagadas pelo fluxo. Se o ERP mudar depois, aparece aviso e a comparação registrada é preservada; importe uma revisão se necessário. Administrador ou financeiro com restrição por obra não pode acessar as bases da empresa. O arquivo é lido e normalizado em contas na base do app; não é enviado a serviços externos para interpretação. Nada é publicado automaticamente.

<a id="guia-report_identity"></a>

## Relatórios · Identidade do documento

Conferir a logomarca MARCELL antes de gerar o relatório.

### Antes de começar

Confira obra, período e filtros.

### Como fazer

1. Use a ação de impressão ou PDF.
2. Em Identidade do relatório, confira a logomarca MARCELL sobre o fundo claro que representa o papel.
3. Aguarde a logomarca e as fontes carregarem para habilitar Gerar relatório.
4. Use Gerar relatório para abrir o documento e Imprimir / salvar PDF para salvar uma cópia. Alguns relatórios imprimem automaticamente.
5. Cancelar ou Escape mantém os filtros.
6. Se necessário, confira a conexão e use Tentar carregar novamente ou permita abrir janelas para este site. Sem conexão, o preparo depende de as fontes já estarem guardadas neste navegador.

### Como conferir se deu certo

A logomarca MARCELL aparece no cabeçalho e na marca-d’água.

### O que merece atenção

Gerar o relatório não grava operações. CSV, planilhas, anexos e ZIP não usam esta janela.

<a id="guia-conc_inter"></a>

## Conciliação · Conciliar pelo Inter

Trazer os movimentos do Banco Inter da MRC para a Conciliação e baixar os que têm correspondência segura no ERP.

### Antes de começar

Selecione MRC e entre com uma conta de administrador ou financeiro sem restrição de obra. A conexão precisa estar configurada no servidor.

### Como fazer

1. Em Financeiro, abra Conciliação e clique em Conciliar pelo Inter. O ERP busca os últimos 31 dias até hoje, descarta os movimentos já identificados e concilia os que correspondem com segurança a registros financeiros.
2. Confira o resumo do processamento e abra Revisar para tratar os movimentos novos que ficaram para revisão. Use Buscar na conciliação e abra Filtros para ajustar conta, motivo, tipo e categoria. O resumo Consultas e automação mantém o estado e o aviso de falhas visíveis; expanda para acessar as opções da automação, o piloto de conferência e o Espelho do DRE, conforme sua permissão.
3. Para consultar o banco, abra Consultar Inter. Escolha Início e Fim, com até 31 dias, e clique em Consultar saldo e extrato. Use Situação dos movimentos para localizar pendentes, possíveis duplicidades ou conciliados.
4. Use Comparar extratos para conferir os dados lado a lado. Se houver mais de um registro, selecione o que deseja examinar em Registro importado. Confira a data, o valor, a contraparte e a referência junto do comprovante.
5. Use Revisar e conciliar para abrir um movimento pendente ou parcial já vinculado ao extrato importado. Na caixa, confira os valores, selecione os registros existentes e confirme o vínculo. Para locação, use Recebimento de locação e confira a fatura. Use Voltar ao extrato para manter o período e a situação consultados.
6. Quando a situação for A importar, abra Importar e revisar; isso vale para Pix e também para pagamentos de boleto (Pagamento de Título). Confira data e valor e confirme em Importar e revisar no rodapé. O ERP traz somente esse movimento e abre a revisão com o status Pendente. Selecione os registros existentes e use Confirmar vínculos no rodapé, que exibe o valor selecionado e permanece visível ao rolar a tela no celular.
7. Se os extratos representam o mesmo movimento, informe a Referência do comprovante do Inter e use Confirmar correspondência. O aviso Correspondência registrada no ERP confirma o resultado.

### Como conferir se deu certo

A importação individual deixa o movimento pendente. A revisão mantém o saldo restante visível até a confirmação dos vínculos.

### O que merece atenção

Consultar saldo e extrato é somente leitura. Confirmar correspondência registra somente a origem do movimento e preserva seu estado financeiro. Para ligá-lo a um lançamento pendente, use Revisar e conciliar. Conferências em caso de duplicidade ou competência fechada continuam necessárias.

<a id="guia-conc_extrato_inter"></a>

## Conciliação · Extrato do Banco Inter

Consultar o extrato diretamente no Inter e enviar movimentos novos para a Conciliação.

### Antes de começar

Use a conta ativa vinculada à integração do Inter. Prepare as datas de um período de até 31 dias. A consulta exige perfil financeiro ou administrador, ou a ação Importar extrato bancário e consultar o Banco Inter liberada em Minha equipe, sempre sem restrição de obra.

### Como fazer

1. Abra Consultar Banco Inter, escolha a conta e informe Data inicial e Data final.
2. Use Consultar extrato e confira quantos movimentos já estavam registrados e quantos são novos.
3. Se aparecer Importar novos movimentos, confirme após conferir o período. O servidor concilia apenas correspondências seguras. Abra Revisar para tratar as pendências.

### Como conferir se deu certo

Movimentos confirmados na mesma conta pelo identificador, data e valor são reaproveitados. A consulta por si só não altera o DRE.

### O que merece atenção

Se houver dúvida sobre uma sobreposição com outro extrato, o servidor bloqueia o lote. Confira os originais na Conciliação. Cada consulta fica registrada com a pessoa, a conta e o período. O modo de revisão local pode reaproveitar vínculos já comprovados pelos dois extratos e pelo saldo do dia. Se o original, o movimento ou o vínculo mudar, o lote volta a ser bloqueado. Nesse modo, as gravações ficam bloqueadas.

<a id="guia-conc_revisar_duplicidade"></a>

## Conciliação · Revisão de duplicidades

Conferir se uma saída do banco já foi registrada como despesa e corrigir classificações que repetiram o pagamento.

### Antes de começar

Tenha o comprovante, a identificação do beneficiário e o lançamento original pago.

### Como fazer

1. Em Revisar, escolha Possível duplicidade em Motivo da revisão e abra Conferir pagamentos existentes. Compare a saída e a despesa e use Confirmar vínculo se forem o mesmo pagamento.
2. Se forem pagamentos diferentes, registre essa confirmação antes de concluir o rateio. Um pagamento com identificador bancário já registrado exige conferência e não pode virar nova despesa.
3. Em Conciliados, use Possível duplicidade e abra Revisar duplicidade. Confira a saída do banco, a despesa gerada, a despesa original e a variação no DRE e no caixa do ERP.
4. Se os documentos comprovarem que é o mesmo pagamento, o administrador confirma a conferência, preenche Motivo da correção e usa Corrigir duplicidade. Se a competência estiver fechada, siga o fluxo autorizado de reabertura antes de corrigir.
5. Confira o lançamento original e a correção em Histórico.

### Como conferir se deu certo

A correção estorna a despesa gerada pelo extrato e vincula o mesmo débito ao lançamento original. O débito bancário e o histórico ficam preservados.

### O que merece atenção

Valor e data iguais indicam uma possível duplicidade. Confirme o beneficiário e o comprovante antes de vincular ou corrigir. Esta revisão cobre saídas comparadas com despesas pagas da empresa.

<a id="guia-com_contratos_editor"></a>

## Comercial · Preenchimento e revisão de contratos

Cadastrar, conferir e acompanhar contratos por cliente e obra.

### Antes de começar

O administrador deve conferir o cadastro da contratada em Modelos de contrato. Tenha cliente, condições e documentos da negociação.

### Como fazer

1. Use Pesquisar contrato com o número ou o objeto da proposta vinculada. Confira Proposta e Obra na lista antes de abrir o contrato. No celular, abra Emissão de documentos indisponível para ler como vincular uma via preparada fora do ERP.
2. Se chegou da ficha de um lead, confira Contratos do lead. Consultar toda a central remove o recorte do lead. Voltar à ficha do lead retorna às edições preservadas na sessão.
3. Em Comercial, abra Propostas e contratos e escolha Contratos.
4. Use Novo contrato. Preencha as etapas A a G. É possível começar antes de existir obra cadastrada.
5. Selecione o cliente, a proposta compatível e a obra. Confira os dados das partes; nenhuma declaração pessoal é presumida.
6. Em Imóvel e obra, compare os dados. Salve o rascunho, selecione os campos e use Aproveitar dados selecionados da obra. Confirme os valores novamente.
7. As alterações são salvas após uma breve pausa; aguarde a confirmação. Salvar rascunho permite tentar novamente. Falhas preservam o formulário. Em conflito, copie a edição antes de fechar e reabra o registro atual.
8. Em Anexos e revisão, vincule revisões dos Arquivos da mesma obra. Confirme cada arquivo após conferir seu conteúdo.
9. Use Enviar para revisão. O administrador pode devolver com motivo ou aprovar a revisão externa quando todas as pendências forem atendidas.
10. Consulte o histórico. Depois da aprovação, use Abrir nova revisão com motivo para alterar dados; a versão anterior fica preservada.
11. No recorte de um lead, Filtros reúne também pesquisa, situação e obra. Emissão de documentos indisponível explica a limitação de PDF/DOCX. Para administrar Modelos de contrato, use Consultar toda a central; essa área continua exclusiva do administrador.
12. Ao usar Novo contrato na central, o recorte do lead é retirado para que o rascunho apareça na lista após salvar. Voltar à ficha do lead encerra o recorte de consulta e recupera as edições da ficha.

### Como conferir se deu certo

O cadastro conserva modelo, cópia da contratada, dados, anexos e histórico. Os filtros da lista permanecem ao fechar a ficha.

### O que merece atenção

Gerar PDF e Exportar DOCX estão desativados: não há emissão de documentos nesta entrega. Para aprovação, o administrador precisa conferir externamente o documento e seus anexos. Pessoa jurídica, múltiplos contratantes e obra sem loteamento exigem variante aprovada ainda indisponível. CGR (Custo Gerencial de Referência), taxa e teto são independentes; valor cadastrado na obra não define esses campos automaticamente. Dados da obra não atualizam cópias aprovadas ou assinadas.

<a id="guia-com_contratos_modelos"></a>

## Comercial · Modelos e contratada

Consultar o texto protegido e manter a identificação da contratada.

### Antes de começar

Somente o administrador administra o cadastro central.

### Como fazer

1. Em Contratos, abra Modelos de contrato.
2. Use Consultar cláusulas e variáveis do modelo para ler o texto importado, sem editar cláusulas.
3. Use Editar cadastro da contratada. Confira razão social, CNPJ, endereço, contatos, representante e registro profissional.
4. Use Salvar cadastro da contratada. Novos contratos copiam a versão central; contratos existentes conservam sua cópia.

### Como conferir se deu certo

A contratada tem um cadastro central versionado. O modelo permanece protegido para revisão.

### O que merece atenção

Não há edição de cláusulas, publicação de variantes nem emissão PDF/DOCX nesta entrega. A aprovação de um cadastro não publica uma nova versão de modelo.

<a id="guia-fin_estoque"></a>

## Financeiro · Cobertura do estoque

Conferir quais materiais ainda precisam ser comprados e o efeito na estimativa para concluir.

### Antes de começar

Confira o orçamento de controle com materiais e unidades vinculados, os recebimentos em Compras, as aplicações por tarefa no Estoque e as reservas em Suprimentos.

### Como fazer

1. Em Custos por etapa, abra Conferir cobertura dos materiais.
2. Use Pesquisar material ou etapa para localizar o material. Confira Demanda orçada, Aplicado líquido, Saldo físico, Reservado na etapa, Livre na etapa, Pedidos a receber e Falta comprar.
3. Abra Conferir origens para ver os itens do orçamento, pedidos, movimentos e reservas que formam a quantidade. Corrija divergências na área de origem; não precisa cadastrar outra cópia no Financeiro.
4. Compare Reposição estimada com a referência automática. Ela usa o preço médio dos materiais no orçamento, não uma nova avaliação contábil do estoque.
5. Leia as pendências. Após conferir as fontes, use Conferir apropriação e previsão para revisar explicitamente o restante da etapa quando necessário. Abrir a ajuda mantém a busca e os dados.

### Como conferir se deu certo

O estoque e os pedidos a receber cobrem quantidades uma vez. A referência automática compara orçamento menos incorrido, compromissos sem sobreposição e reposição mais compras independentes ainda não faturadas. Os pisos não são somados.

### O que merece atenção

Posição física e compras são atuais; a data financeira não reconstrói o estoque passado. Reserva da mesma etapa já faz parte do saldo físico. Aplicado líquido é consumo menos devolução; perda reduz o saldo e pode exigir reposição. Estoque de outra obra ou etapa não é reaproveitado automaticamente. Entrada sem pedido e item compatíveis, recebimento divergente, etapa ambígua, unidade ou saldo inválidos exigem conciliação ou revisão explícita da etapa; enquanto isso o custo final gerencial fica indisponível. Materiais e contratos na mesma etapa podem sobrepor escopos: confira a estimativa. Uma revisão manual substitui a referência e permanece preservada; mudança no estoque, reserva, tarefa, catálogo usado ou composição pede reconferência. Entrada, reserva, aplicação e consulta não criam custos, pagamentos ou lançamentos no DRE. A nota ou outra fonte financeira continua sendo a origem do custo reconhecido. Sem materiais vinculados ao orçamento, a consulta não comprova cobertura integral.

<a id="guia-terc_garantia"></a>

## Terceiros · Garantia técnica das medições

Reter uma parte da medição como garantia, acompanhar a liberação e registrar sua baixa.

### Antes de começar

Confira medição, contrato, obra, condição contratual e evidência do aceite. Administrador ou financeiro opera; os demais perfis autorizados consultam.

### Como fazer

1. Em Financeiro → Custos por etapa → Compromissos por origem, abra Garantias técnicas das medições e selecione a medição. Em Terceiros → Medições, use Conferir garantia técnica.
2. Confira Valores da origem. Bruto, tributos, beneficiário e obra são reaproveitados da medição e do contrato.
3. Em Operação da medição, escolha Definir ou remover garantia. Informe Garantia técnica da medição (R$), Condição de liberação e Justificativa da operação; use Salvar garantia técnica. Zero remove antes de baixa ou liberação.
4. Para pagar o principal, escolha Registrar pagamento do principal, confira o líquido, a data e Quem realizou o pagamento. Justifique e confirme; o valor não é redigitado.
5. Para liberar, escolha Liberar garantia técnica. Informe data, vencimento e Evidência da condição cumprida, confirme a condição, justifique e use Confirmar liberação da garantia.
6. Para pagar o retido, escolha Registrar pagamento da garantia, confira data e pagador, justifique e confirme. Em Histórico da garantia e pagamentos, confira autor, operações e baixas.

### Como conferir se deu certo

O bruto permanece como custo reconhecido uma vez após aprovação. Principal disponível e garantia ficam separados na obrigação.

### O que merece atenção

Garantia não é ISS/INSS. Tributos são calculados sobre o bruto no principal; não se repetem ao pagar a garantia. Definir e liberar não movimenta caixa nem cria custo no DRE. Retido fica Sem vencimento até liberação expressa. A liberação é integral e não pode ser repetida; não há liberação automática por data. Baixas anteriores exigem conciliação e estorno antes de definir ou mudar a garantia. Concilie o pagamento existente pelo líquido; não registre outra baixa pela nota ou extrato. Para estornar, informe a justificativa acima e use Estornar baixa no histórico; desfaça a conciliação antes. Período fechado, saldo divergente, acesso ou versão alterada exigem correção. Falha mantém o formulário para tentar novamente. O sistema não presume cláusulas, percentuais ou aceite. Contratos comerciais e emissão de documentos permanecem independentes.

<a id="guia-fin_colunas"></a>

## Financeiro · Colunas das tabelas

Escolher quais campos opcionais aparecem, mantendo identificação e avisos essenciais.

### Antes de começar

Confira o usuário, a empresa e a lista. As escolhas são guardadas somente neste navegador.

### Como fazer

1. Nas tabelas de Hoje, use Colunas. No Kanban, os cartões permanecem completos.
2. Em Custos por etapa, use Colunas dos custos por etapa. As consultas de contratos de terceiros, materiais e garantias têm seu próprio botão Colunas.
3. Marque os campos que quer mostrar e desmarque os opcionais. Campos obrigatórios permanecem marcados. A escolha vale para a mesma lista nas obras disponíveis.
4. Use Concluir para voltar. Busca, filtros, página e seleção permanecem. Para voltar à apresentação inicial, use Restaurar colunas padrão.

### Como conferir se deu certo

A lista mostra os campos escolhidos no computador e no celular. Preferências ficam separadas por empresa, usuário e lista.

### O que merece atenção

Ocultar uma coluna não modifica registros, valores, permissões, DRE ou pagamentos. Fichas, memórias e exportações continuam completas, com os dados autorizados; não exportam somente as colunas visíveis. Sem empresa identificada ou com armazenamento bloqueado, aparece aviso e a escolha vale apenas na sessão. Colunas removidas são ignoradas e colunas novas aparecem por padrão. Escolhas não substituem a autorização de acesso. Documentos e Pagamentos mantêm suas fichas operacionais; este controle é para as tabelas indicadas.

<a id="guia-cliente_login"></a>

## Cliente · Entrar no portal

Entrar com o acesso individual fornecido pela MARCELL.

### Antes de começar

Tenha seu e-mail e sua senha. O endereço previsto é portaldocliente.marcelleng.com.br; durante a preparação, use o endereço local informado pela equipe. O fundo arquitetônico do tema MARCELL Vidro é ilustrativo e não representa a sua obra.

### Como fazer

1. Abra o endereço do portal.
2. Preencha E-mail e Senha e use Entrar no portal. Se precisar de orientação, o botão Ajuda mantém o nome visível também no celular.
3. Confira o nome da obra. Se houver mais de uma, escolha Obra em acompanhamento.

### Como conferir se deu certo

A obra vinculada aparece com as abas permitidas ao seu perfil.

### O que merece atenção

Se esqueceu a senha, peça a redefinição à equipe. Não há envio automático de e-mail nem cadastro aberto. Links compartilhados antigos não substituem o login individual.

<a id="guia-cliente_inicio"></a>

## Cliente · Acompanhamento da obra

Consultar o resumo e escolher a área desejada.

### Antes de começar

Confira a obra selecionada e a data do resumo.

### Como fazer

1. Confira primeiro Avanço físico, fase, previsão de término e a data de atualização. Sem informação, o avanço não aparece como zero. Estimativa pelo cronograma é identificada e pode ser diferente de uma medição confirmada. A fase vem do vínculo com o cadastro de fases da obra. Se ela não estiver informada, solicite a conferência à equipe. Use Ver diário e fotos para abrir os registros diários.
2. Depois leia Contrato e quinzena, o Percentual acumulado do contrato, seu valor correspondente e a parcela emitida ainda a pagar. Se o vencimento já passou na data da posição, o cartão mostra Quinzena vencida e Vencida há, com o número de dias. Use Ver contrato e recebimentos junto à cobrança para consultar suas medições e recebimentos. Confira também Mão de obra até a data indicada.
3. As abas estão agrupadas em Evolução da obra e Custos e compras. Escolha a área desejada. No celular, use Abas do portal do cliente.
4. Use Atualizar consulta para buscar os dados atuais. Use Ajuda para consultar as orientações sem sair da tela.

### Como conferir se deu certo

O conteúdo corresponde à obra e às permissões do seu acesso. O tema MARCELL Vidro usa painéis translúcidos; a residência ao fundo é ilustrativa e não altera as fotos dos diários.

### O que merece atenção

Resumo e documentos avulsos são publicados pela equipe. Diário da obra, caixa, gastos, orçamento por etapa, contrato e compras consultam os registros atuais quando liberados. O percentual acumulado não é uma nova cobrança: Quinzena a pagar é o saldo da parcela emitida, após recebimentos. Sem medição emitida, aparece Aguardando medição. Contrato por valor indica que as medições não informam percentual acumulado. Uma parcela sem vencimento continua em aberto, com data A confirmar; peça a conferência à equipe. Um recebimento excedente não reduz automaticamente o saldo de outra parcela. Mão de obra própria e benefícios usam os dias registrados até a data da consulta, sem antecipar presenças futuras. Sair do portal encerra a sessão.

<a id="guia-cliente_fotos"></a>

## Cliente · Diário da obra

Consultar todos os diários concluídos e liberados, com relato, serviços, clima e fotos por dia.

### Antes de começar

Confira a obra e tenha em mente o dia que deseja consultar.

### Como fazer

1. Abra Diário da obra.
2. Em Dia do diário, escolha uma data ou use Mostrar todos os dias.
3. Cada diário abre pelo resumo do relato, seguido do código do diário e das contagens de serviços e fotos. Use Abrir diário para conferir relato completo, clima, serviços executados e Fotos deste diário. Mesmo sem fotos, o diário permanece disponível e indica Sem fotos.
4. Clique na foto para ampliar. As imagens aparecem inteiras, sem cortes. Use Abrir imagem original para consultar o arquivo em outra aba e Fechar ou Escape para voltar ao diário. O mesmo dia permanece selecionado ao fechar a imagem. Use Mostrar mais dias para continuar.

### Como conferir se deu certo

Os diários aparecem do dia mais recente ao mais antigo; vários registros no mesmo dia ficam separados. Cada foto permanece vinculada ao diário de origem.

### O que merece atenção

A liberação Diários e fotos na obra permite consultar os diários concluídos atuais. Rascunhos, cancelados, comentários internos, presenças e dados pessoais não são exibidos. O registro aparece mesmo sem imagens. A data é do diário; a ausência de foto não confirma ausência de trabalho.

<a id="guia-cliente_progresso"></a>

## Cliente · Avanço físico

Consultar o avanço e as etapas compartilhadas pela equipe.

### Antes de começar

Confira a obra e a data de publicação do resumo.

### Como fazer

1. Abra Avanço físico.
2. Leia os percentuais, as datas planejadas e a situação das etapas.
3. Confira as atualizações da equipe. Para os registros e fotos por dia, abra Diário da obra.

### Como conferir se deu certo

A execução compartilhada aparece por etapa e no resumo da obra.

### O que merece atenção

O avanço usa a mesma regra oficial do ERP: percentual acumulado confirmado das medições técnicas aprovadas; sem elas, medição percentual de cobrança. Sem ambas, usa o cronograma, ponderado pela duração das etapas, como o painel de gestão do ERP. Cada etapa mostra o avanço mais recente, inclusive o lançado no diário de obra, com o nome da etapa do orçamento. Previsão de término inclui o prazo dos aditivos aprovados e não é garantia contratual nem comprovação de pagamento.

<a id="guia-cliente_gastos"></a>

## Cliente · Gastos por categoria

Conferir materiais, mão de obra e demais categorias sem confundir custo com pagamento.

### Antes de começar

Confira a obra e a data da consulta.

### Como fazer

1. Abra Gastos por categoria.
2. Compare Custo reconhecido e Pagamentos registrados; depois confira Mão de obra até a data indicada e os benefícios.
3. Leia cada categoria, da maior para a menor. Parte do custo mostra quanto a categoria representa do custo reconhecido. Se aparecer Custos em conferência, peça à equipe a revisão da base e atualize a consulta depois.

### Como conferir se deu certo

Os totais usam a mesma origem financeira do ERP, sem nomes ou salários individuais.

### O que merece atenção

Materiais e outras fontes seguem a competência registrada até o mês da consulta. Mão de obra própria e benefícios ficam limitados aos dias até a data de consulta, conforme o motor do ERP, incluindo encargos e feriados devidos. Pagamento segue sua data real, inclusive quando feito diretamente pelo cliente ao fornecedor. Pedido é compromisso e entrega é estoque; não some esses fatos ao custo reconhecido.

<a id="guia-cliente_caixa"></a>

## Cliente · Extrato do caixa da obra

Conferir entradas, saídas, saldo e notas fiscais do caixa da obra.

### Antes de começar

Confira a obra. Este extrato é do caixa da obra, separado das contas bancárias da empresa.

### Como fazer

1. Abra Caixa da obra.
2. No resumo compacto, leia Saldo atual e os totais de Entradas e Saídas lado a lado. No Extrato da obra, cada linha mostra data, lançamento, valor com sinal e tipo escrito (Entrada ou Saída), saldo após o movimento e nota fiscal quando vinculada. No celular, o valor fica ao lado do nome do lançamento e a nota fiscal aparece abaixo da data.
3. Escolha Tipo de movimentação para mostrar Entradas e saídas, Somente entradas ou Somente saídas. Abra Filtros para preencher Data inicial do extrato, Data final do extrato ou Buscar no extrato. A busca encontra a descrição, a categoria e o número da nota.
4. Use Abrir nota fiscal no lançamento para consultar o original liberado. Quando há mais de uma nota no pedido sem vínculo individual, peça à equipe a conferência do pagamento.
5. Use Limpar filtros do extrato para voltar ao conjunto completo. Use Atualizar consulta no cabeçalho para buscar dados atuais. Ajuda mantém o recorte aberto.

### Como conferir se deu certo

O extrato mostra entradas em verde com sinal positivo e saídas em vermelho com sinal negativo, sempre com o tipo escrito. O resumo informa o caixa completo; os totais de Movimentos exibidos correspondem aos filtros.

### O que merece atenção

O saldo de cada linha é a posição original após aquele movimento; os filtros não recalculam os saldos das linhas nem o Saldo atual. O saldo considera aportes menos despesas ativas com data até o dia da consulta no calendário da Bahia. Movimentos futuros e sem data não compõem o saldo atual. Sem nota vinculada neste lançamento não comprova ausência de compra ou de nota. Os anexos exigem liberação fiscal e permissão de documentos. Vínculos usam IDs comprovados, nunca fornecedor, valor ou descrição parecida. Abrir um anexo não confirma pagamento nem reconhece novo custo no demonstrativo de resultado (DRE). O portal não movimenta dinheiro nem concilia extratos. Dados bancários e PIX não são mostrados.

<a id="guia-cliente_orcamento"></a>

## Cliente · Previsto e realizado por etapa

Comparar a previsão aprovada com o custo reconhecido e o valor pago.

### Antes de começar

Confira a obra e o orçamento de controle aprovado.

### Como fazer

1. Abra Previsto e realizado.
2. Leia Previsto, Realizado (custo), Pago e Previsto menos realizado para cada etapa.
3. Confira Etapa ainda não informada. Se o previsto estiver indisponível, solicite a conferência da versão aprovada do orçamento.

### Como conferir se deu certo

A comparação apresenta cada etapa sem somar previsão, custo e pagamento.

### O que merece atenção

Etapa ainda não informada contém valores sem vínculo comprovado com uma etapa; eles continuam no total da obra. Não há distribuição automática por descrição ou semelhança. Orçamento e pagamentos não criam custos adicionais no resultado. Ausência de base não equivale a zero.

<a id="guia-cliente_compras"></a>

## Cliente · Pedidos

Consultar os pedidos de compra liberados, seus itens, entregas e as notas vinculadas a cada pedido.

### Antes de começar

Confira a obra e seu perfil de acesso. Para anexos, é necessária a permissão de documentos.

### Como fazer

1. Abra Pedidos.
2. Use Pesquisar pedido ou fornecedor e Ver itens e notas no pedido desejado. Use Recolher pedido para fechar os detalhes.
3. Confira itens, unidades, quantidades recebidas e Notas fiscais do pedido. Use Mostrar mais pedidos para continuar.
4. Para notas sem pedido vinculado, use Abrir Notas fiscais.

### Como conferir se deu certo

Os pedidos ativos aparecem com seus itens e com as notas ligadas a eles pelo vínculo cadastrado. Registros excluídos, cancelados, desativados ou em rascunho não aparecem.

### O que merece atenção

Pedido representa compromisso de compra e não é somado como custo. O valor do pedido é a soma de quantidade vezes preço unitário dos itens; item lançado sem preço aparece com R$ 0,00. O sistema não liga nota a pedido por fornecedor, valor ou descrição.

<a id="guia-cliente_notas"></a>

## Cliente · Notas fiscais

Consultar todas as notas fiscais liberadas e abrir os anexos disponíveis.

### Antes de começar

Confira a obra e seu perfil de acesso. Para anexos, é necessária a permissão de documentos.

### Como fazer

1. Abra Notas fiscais.
2. Use Pesquisar nota ou fornecedor.
3. Confira data, valor e, quando houver vínculo, o número do pedido de origem. Abra o anexo liberado; use Mostrar mais notas para continuar.

### Como conferir se deu certo

As notas ativas aparecem com os anexos disponíveis, inclusive as que não têm pedido vinculado.

### O que merece atenção

Ausência de anexo exige solicitação à equipe. Notas em rascunho não aparecem, inclusive nos anexos do caixa. Abrir um original não aprova documento nem registra pagamento. O acesso ao OneDrive depende da conexão central da MARCELL.

<a id="guia-folha_repasse"></a>

## Folha · Reservas no repasse ao cliente

Configurar a estimativa de encargos e reservas que será apresentada ao cliente.

### Antes de começar

Entre como administrador e confira os parâmetros com a equipe responsável. Esta estimativa não altera os encargos já reconhecidos no DRE.

### Como fazer

1. Em Folha, abra Regras e descontos e escolha Encargos.
2. Localize Reservas no repasse ao cliente. Marque Usar o modelo de encargos e reservas no repasse previsto.
3. Confira Encargos patronais: CPP, RAT e terceiros, FGTS, Multa do FGTS, Permanência média, Desligamentos sem justa causa, Avisos indenizados e Dias de aviso prévio. Os percentuais zero são preservados. A base é a remuneração apropriada à obra, sem converter diária em salário mensal.
4. Confira a estimativa para cada R$ 100 e use Salvar parâmetros do repasse. Aguarde a confirmação.
5. Na obra, libere Administração e equipe e atualize a publicação. No portal, use Atualizar consulta para consultar os valores.

### Como conferir se deu certo

O repasse previsto soma ao custo da equipe somente os encargos e provisões complementares que ainda não estão nele. Quando a mão de obra faz parte da base administrativa, o complemento integra a estimativa da taxa do contrato.

### O que merece atenção

Inclui 13º, férias e um terço, encargos dessas verbas, aviso prévio indenizado, FGTS e reflexos do aviso, além da multa do FGTS conforme as premissas. EPI, uniformes, exames admissionais/demissionais e serviços de SST são compras ou despesas reais, não provisões automáticas. O cálculo é gerencial para conferência antes da emissão. Não altera vínculo, ponto, folha fechada, pagamento ou DRE realizado.

<a id="guia-cliente_administracao_equipe"></a>

## Cliente · Administração e equipe

Conferir a taxa do contrato e todos os custos dos funcionários repassados ao cliente, incluindo as reservas trabalhistas.

### Antes de começar

Confira a obra, a liberação da área e o mês. Nomes e valores individuais exigem perfil autorizado e liberação explícita da equipe.

### Como fazer

1. Abra Administração e equipe em Custos e compras. Escolha Mês da consulta; mês em andamento considera os registros até a data indicada.
2. Confira Administração a emitir, Taxa do contrato e Já emitido como administração. Abra Como chegamos ao valor para conferir a base registrada e a reserva adicional. O valor a emitir é uma estimativa para conferência; a consulta não cria cobrança.
3. Leia Custos da equipe para repasse. O custo reconhecido já contém os encargos e provisões do ERP. Encargos complementares e reserva adicional para repasse consideram somente a diferença positiva entre a reserva mensal rateada e a reserva já incluída; o repasse previsto inclui esses complementos sem somar a mesma reserva duas vezes.
4. Em Detalhes da equipe, escolha Folha detalhada, Provisionamentos ou Folha de ponto. Use Buscar funcionário ou função e Ver detalhes no nome desejado. No celular, use o seletor Detalhes da equipe.
5. Na Folha detalhada, confira remuneração, benefícios, encargos, custo, reserva adicional e repasse previsto. Líquido de folha fechada só aparece quando houver fechamento e rateio para a obra; não confirma pagamento.
6. Em Provisionamentos, confira 13º, férias e adicional de um terço, FGTS, multa e outras reservas. O modelo de repasse usa a remuneração apropriada no período. Reservas individuais cadastradas por mês seguem o rateio entre obras; no mês em andamento os valores podem mudar. Funcionário não incluído na reserva ou sem base precisa de conferência no ERP.
7. Na Folha de ponto, confira os dias, a situação, os horários e as horas extras vinculados à obra. Horário vazio não é jornada cumprida.
8. Confira Período do arquivo antes de baixar. O nome do PDF indica o mesmo mês selecionado na equipe da obra.
9. No fim da tela, na seção Prestação de contas em PDF, use Baixar prestação de contas para receber o PDF do mês consultado. Em Financeiro, o relatório usa o mês atual. O documento separa gastos registrados, pagamentos, reservas, administração, cobranças emitidas, extrato e notas fiscais liberadas.
10. Compartilhar PDF abre o compartilhamento do aparelho, quando disponível. Escolha o WhatsApp e confira a conversa. No computador sem compartilhamento de arquivos, o PDF é baixado para anexar manualmente. Preparar e-mail com PDF baixa um rascunho com anexo e remetente previsto financeiro@marcelleng.com.br; abra na conta correta, confira o destinatário e conclua o envio no aplicativo de e-mail.

### Como conferir se deu certo

A taxa usa as categorias do contrato. Quando a mão de obra integra a base, a reserva adicional também compõe a base prevista. Todos os custos reconhecidos da equipe, inclusive rescisões e históricos sem detalhe, permanecem no repasse.

### O que merece atenção

Base incompleta aparece Em apuração, sem presumir zero. Encargos complementares e reserva adicional são previsões de cobrança, sem criar custo reconhecido ou pagamento no DRE. EPI e exames de admissão/demissão seguem as compras ou despesas reais da obra; não são incluídos novamente na reserva. Valor emitido não equivale a recebido, líquido fechado não equivale a pago e repasse da equipe não deve ser confundido com a taxa de administração. A consulta não altera folha, ponto, provisões ou contrato. Motivos médicos, CPF, PIX e dados de outras obras não são publicados. Confira a data de consulta indicada no PDF. No mês atual, o saldo do caixa considera os movimentos até o dia da consulta no calendário da Bahia. Um aporte futuro entra no saldo quando chega sua data; por isso, relatórios gerados em dias diferentes podem ter saldos diferentes. O anexo de Preparar e-mail com PDF segue a mesma regra. Gerar o documento não altera os lançamentos nem o DRE. Nenhuma cobrança ou mensagem é enviada automaticamente nesta revisão local. O WhatsApp do financeiro é (81) 98975-1300. Reservas são previsões, não pagamentos. O extrato usa os saldos originais e a data efetiva dos movimentos. Notas originais continuam em Notas fiscais no portal autenticado; o PDF não incorpora os originais. O rascunho de e-mail é endereçado ao próprio usuário conectado. Se o custo não estiver liberado ou estiver em conferência, o download é bloqueado.

<a id="guia-cliente_financeiro"></a>

## Cliente · Contrato e recebimentos

Consultar o resumo contratual compartilhado.

### Antes de começar

Confira a obra e as condições do contrato.

### Como fazer

1. No Início, use Ver contrato e recebimentos junto à cobrança, ou escolha Financeiro em Documentos, contrato e conta.
2. Na tela Contrato e recebimentos, confira Percentual acumulado do contrato e Valor correspondente. Em Quinzena a pagar, confira valor emitido, recebido e vencimento. Depois do vencimento, o cartão passa a Quinzena vencida e mostra Vencida há com os dias de atraso; em Medições publicadas, a medição ainda não recebida também mostra Vencida há. Compare depois o resumo contratual e as medições.
3. Leia as medições e os recebimentos publicados. Data do recebimento indica quando o valor foi recebido, não o vencimento da parcela. Contrato por valor e Medição por valor, sem percentual informado explicam a ausência do percentual. Parcela sem vencimento permanece no saldo, com data A confirmar; um recebimento excedente de outra parcela não quita esse saldo automaticamente. Recebido e Em aberto são os mesmos do painel da obra no ERP: contam as baixas das medições e os pagamentos avulsos vinculados à parcela, como PIX ou transferência. Aportes no caixa da obra aparecem em Caixa da obra, não como pagamento do contrato. O período aparece por mês e ano em português e os percentuais têm até duas casas decimais; os valores de origem permanecem os mesmos. Percentual contratual informado é o percentual da medição de cobrança, distinto do avanço físico.
4. Confira Período do arquivo. O PDF considera o mês atual até a data do download. O nome do arquivo indica esse mês.
5. No fim da tela, na seção Prestação de contas em PDF, use Baixar prestação de contas para receber o PDF do mês consultado. Em Financeiro, o relatório usa o mês atual. O documento separa gastos registrados, pagamentos, reservas, administração, cobranças emitidas, extrato e notas fiscais liberadas.
6. Compartilhar PDF abre o compartilhamento do aparelho, quando disponível. Escolha o WhatsApp e confira a conversa. No computador sem compartilhamento de arquivos, o PDF é baixado para anexar manualmente. Preparar e-mail com PDF baixa um rascunho com anexo e remetente previsto financeiro@marcelleng.com.br; abra na conta correta, confira o destinatário e conclua o envio no aplicativo de e-mail.

### Como conferir se deu certo

O resumo corresponde ao que a equipe publicou para o contrato.

### O que merece atenção

Esta consulta é diferente de Gastos por categoria. Valor correspondente = contrato vigente × percentual acumulado da última medição percentual emitida; não equivale ao saldo a pagar. A cobrança e o resumo usam os recebimentos ativos até o dia da consulta no calendário da Bahia. Recebimentos futuros ou cancelados não reduzem o saldo atual. A entrada antecipada aparece entre as cobranças na data de emissão, quando ainda há saldo. Sem vínculo com data de vencimento, a equipe deve conferir a medição. Não some parcelas contratuais com despesas. Nenhuma aprovação formal ou pagamento é executado pelo portal. Confira a data de consulta indicada no PDF. No mês atual, o saldo do caixa considera os movimentos até o dia da consulta no calendário da Bahia. Um aporte futuro entra no saldo quando chega sua data; por isso, relatórios gerados em dias diferentes podem ter saldos diferentes. O anexo de Preparar e-mail com PDF segue a mesma regra. Gerar o documento não altera os lançamentos nem o DRE. Nenhuma cobrança ou mensagem é enviada automaticamente nesta revisão local. O WhatsApp do financeiro é (81) 98975-1300. Reservas são previsões, não pagamentos. O extrato usa os saldos originais e a data efetiva dos movimentos. Notas originais continuam em Notas fiscais no portal autenticado; o PDF não incorpora os originais. O rascunho de e-mail é endereçado ao próprio usuário conectado. Se o custo não estiver liberado ou estiver em conferência, o download é bloqueado.

<a id="guia-cliente_documentos"></a>

## Cliente · Documentos da obra

Consultar documentos liberados individualmente.

### Antes de começar

Confira a obra e seu acesso a documentos.

### Como fazer

1. Em Documentos, contrato e conta, escolha Documentos.
2. Confira o nome, a versão e a data de publicação.
3. Use Abrir documento publicado para consultar o original.

### Como conferir se deu certo

O original abre em outra aba quando o endereço está disponível.

### O que merece atenção

Um arquivo pode exigir acesso ao provedor ou ter endereço expirado. Peça à equipe a liberação; não compartilhe links ou credenciais de outra pessoa.

<a id="guia-cliente_decisoes"></a>

## Cliente · Decisões e alterações

Acompanhar decisões e alterações contratuais publicadas.

### Antes de começar

Confira a obra e os documentos do contrato.

### Como fazer

1. Em Documentos, contrato e conta, escolha Decisões.
2. Leia a situação, os prazos e os impactos informados.
3. Combine a aprovação formal com a equipe pelo canal previsto no contrato.

### Como conferir se deu certo

O conteúdo disponível foi compartilhado para seu acompanhamento.

### O que merece atenção

O portal não confirma decisões nem grava aditivos. Consultar não equivale a aprovar, medir ou pagar.

<a id="guia-cliente_transparencia"></a>

## Cliente · Consulta de transparência

Consultar a rota anterior de caixa e suprimentos.

### Antes de começar

Confira a obra e as áreas liberadas.

### Como fazer

1. Abra a consulta de transparência quando receber um endereço dessa área.
2. Escolha Caixa da obra, Compras, Cotações ou Notas fiscais.
3. Confira os registros e use as novas abas do portal para o acompanhamento diário.

### Como conferir se deu certo

Somente os dados permitidos ao seu perfil aparecem.

### O que merece atenção

Acesso à consulta não concede autorização para operar. Compras, custos e pagamentos são fatos distintos.

<a id="guia-cliente_conta"></a>

## Cliente · Alterar senha e sair

Trocar sua senha individual e encerrar o acesso.

### Antes de começar

Tenha a senha atual e prepare uma nova senha com pelo menos 12 caracteres, letras e números.

### Como fazer

1. Em Documentos, contrato e conta, escolha Minha conta.
2. Preencha Senha atual, Nova senha e Confirmar nova senha.
3. Use Alterar senha. Após a confirmação, use Entrar novamente e informe a nova senha. Para encerrar sem trocar, use Sair do portal no cabeçalho.

### Como conferir se deu certo

A troca encerra todas as sessões da conta.

### O que merece atenção

A senha não fica salva como preferência do app. Se esqueceu a senha atual, solicite a redefinição ao administrador. Revogação do acesso também exige um novo vínculo autorizado.

<a id="guia-cliente_acessos"></a>

## Administrador · Login e senha dos clientes

Cadastrar, redefinir e revogar o acesso individual ao portal.

### Antes de começar

Entre como administrador e confira a obra e a pessoa que receberá o acesso.

### Como fazer

1. Abra Central do Administrador e escolha Acessos de clientes.
2. Selecione Obra do cliente. Preencha E-mail de login, Telefone do cliente, Perfil de acesso do cliente e Senha inicial ou nova senha.
3. Use Salvar acesso do cliente e, após a confirmação, Copiar convite do cliente. Compartilhe o convite somente com o destinatário correto.
4. Para alterar, use Editar acesso e senha, informe a nova senha e salve. Revogar acesso abre a confirmação para encerrar o vínculo da obra e as sessões.

### Como conferir se deu certo

O cliente entra pelo endereço do portal e consulta somente as obras vinculadas e as áreas liberadas.

### O que merece atenção

Não há envio automático de convite nem criação de usuário interno do ERP. O mesmo e-mail usa uma conta entre obras; redefinir a senha vale para todas elas e encerra as sessões. A senha do convite é transitória e é apagada da tela após copiar ou mudar a obra. Criar acesso não publica dados. Para liberar conteúdo, use Portal do cliente dentro da obra.

<a id="guia-conc_vincular_ofx"></a>

## Conciliação · Vincular extrato à conta

Associar um extrato OFX ou QFX já importado à conta bancária da empresa.

### Antes de começar

Use um perfil de administrador sem restrição de obra. Confira o banco e o número da conta no extrato.

### Como fazer

1. Em Extratos, abra Vincular à conta no lote sem conta vinculada.
2. Confira as datas dos movimentos. Se o original puder ser verificado, confira também a cobertura do arquivo e a data do saldo.
3. Selecione a conta que corresponde ao banco e número. Se necessário, use Cadastrar conta do extrato e volte a abrir o lote.
4. Use Confirmar vínculo. Confira a conta na lista de extratos e o evento no Histórico.

### Como conferir se deu certo

O extrato e seus movimentos passam a aparecer na conta escolhida. Os valores, as classificações e as conciliações anteriores são preservados.

### O que merece atenção

Se houver movimentos repetidos, revertidos ou em período fechado, confira a origem antes de prosseguir. Um saldo de data anterior não comprova o saldo de fim da competência.

<a id="guia-conc_reverter"></a>

## Conciliação · Reversão de importações bancárias

Retirar pendências importadas sem apagar o original ou desfazer operações já utilizadas.

### Antes de começar

Confirme a conta e o arquivo. Novos extratos guardam o original, até 2 MB. Legados sem original e manifesto exigem revisão; demais origens de importação não são revertidas nesta etapa.

### Como fazer

1. Em Conciliação, abra Mais opções · extratos, regras e histórico e escolha Extratos.
2. No arquivo, use Revisar reversão. Confira cada resultado: Reversível ou motivo de proteção. Use Baixar original para conferir o arquivo preservado.
3. Administrador sem restrição de obra informa Justificativa da reversão e marca Conferi os movimentos reversíveis e os protegidos. Financeiro pode consultar, mas não confirmar.
4. Use Reverter, que informa a quantidade de movimentos, para confirmar somente os elegíveis. O servidor confere novamente versões, referências e períodos. Se a base mudou, use Atualizar prévia e confira a seleção. Falha preserva a justificativa; repetir a mesma confirmação conserva a chave da tentativa.

### Como conferir se deu certo

Os elegíveis recebem cancelamento auditável; usados permanecem intactos. O lote mostra Revertida ou Reversão parcial. Originais e Histórico permanecem disponíveis.

### O que merece atenção

Movimentos pagos, conciliados, vinculados, com histórico de uso, alterados ou em período fechado não são revertidos. A conciliação automática pode já ter utilizado movimentos após importar. A reversão não estorna custo, receita ou pagamento no DRE; apenas retira pendências sem uso. Não libera reimportação duplicada: as chaves originais são mantidas. Fechar com justificativa não salva pede decisão sobre descartar; consultar e baixar não gravam operações.

<a id="guia-orc_estrutura"></a>

## Orçamento · Hierarquia de seis níveis

Conferir seis níveis de etapas.

### Antes de começar

Confira obra e versão; aprovados exigem revisão. Na planilha, pais vêm antes dos filhos.

### Como fazer

1. Em Mais ações da etapa → Criar subnível, confira o destino. O sexto é o último e seus serviços podem ter sete partes na numeração.
2. Para mover, use Editar nome e posição, Etapa superior e Posição na lista. Itens e descendentes vão juntos. O ERP recusa ciclos e excesso de níveis.
3. Em Análises e ferramentas → Ferramentas do orçamento → Importar planilha, confira as colunas sugeridas da primeira aba. Mapeie o custo sem BDI, o percentual, o preço com BDI e o total quando existirem. Em Formato do BDI numérico, confira se 22,12 ou 0,2212 representa 22,12%.
4. Abra Hierarquia da planilha e confira as etapas. Use Filtrar conferência para ver divergências, dados faltantes ou pendências. Procure pela linha, código ou descrição. Use Rever colunas para ajustar o mapeamento.
5. Compare Valores originais, Recálculo do Excel e Referência e importação. O total da seleção usa o BDI do orçamento. Quando houver fonte na planilha, a referência deve corresponder à fonte e ao código. Preço indisponível ou unidade incompatível deixa o custo a importar pendente.
6. Confira se quer incluir as linhas com pendência e se vai somar ou substituir o conteúdo. Use Importar para confirmar ou Cancelar para sair da prévia. Uma falha mantém a prévia aberta.

### Como conferir se deu certo

Hierarquia preservada; itens totalizados uma vez.

### O que merece atenção

A prévia não grava orçamento. A importação cria uma previsão na versão editável e não gera lançamento no DRE. Não some pais e filhos. Antes de substituir, confira vínculos de cronograma e compras. A numeração da linha é independente do código SINAPI ou ORSE. Quando o Excel não tem BDI suficiente para o recálculo, o valor fica indisponível.

<a id="guia-orc_aplicar_composicao"></a>

## Orçamento · Aplicar composição própria

Atualizar a composição de um item em um orçamento em rascunho.

### Antes de começar

Confira a obra e a unidade do item. A biblioteca precisa ter uma composição própria com a mesma unidade.

### Como fazer

1. Na planilha do rascunho, abra Mais ações do item e escolha Aplicar composição própria.
2. Selecione a composição. Se aparecer Versão da composição, escolha Atual ou uma versão Histórica compatível com a unidade do item. A data ao lado é a de arquivamento. Confira os componentes, os coeficientes, o preço unitário e o custo do item sem BDI antes e depois. BDI é o percentual de despesas indiretas e lucro.
3. Use Aplicar somente a este item. A quantidade é preservada e a composição analítica guarda a versão aplicada.
4. Se a biblioteca ou o item mudar, use Consultar novamente e revise os valores antes de aplicar.

### Como conferir se deu certo

O item escolhido usa os componentes e o preço da versão confirmada.

### O que merece atenção

Ao salvar uma mudança na biblioteca, a versão anterior passa a aparecer em Versão da composição. Versões substituídas antes desse recurso podem não estar disponíveis. Os itens existentes mantêm a versão que já usam. Na Curva ABC, um auxiliar sem detalhamento na versão aplicada aparece pelo custo gravado. Aplicar ao rascunho muda a previsão do orçamento. O estoque, o DRE realizado e o caixa permanecem iguais.

<a id="guia-orc_revisoes"></a>

## Orçamento · Comparar revisões

Explicar a variação do orçamento e identificar quais serviços mudaram.

### Antes de começar

Abra um orçamento que tenha outra revisão disponível no mesmo histórico.

### Como fazer

1. Abra Dados e versões e selecione Comparar revisões.
2. Selecione Versão de referência e Versão comparada. Confira o nome, o número e a situação de cada uma.
3. Leia os totais e os impactos por quantidade, preço, BDI e escopo. Use Filtrar mudanças ou procure pelo código, serviço ou etapa. Identidade a conferir indica que a linha precisa de revisão antes de atribuir o impacto a um serviço.

### Como conferir se deu certo

A variação é o total da versão comparada menos o total da referência. Em cada linha, a tela mostra os dados das duas versões e os valores atribuídos a cada mudança.

### O que merece atenção

Quando as linhas correspondem, o cálculo aplica quantidade, depois preço e depois BDI. Trocas de unidade ou referência, inclusões, retiradas e exclusões de escopo usam o impacto líquido da mudança. Itens sem identificação única exigem revisão. Confira o aviso Total parcial antes de interpretar os valores. Consultar a comparação não altera a versão aprovada nem movimenta o DRE.

<a id="guia-cliente_conexao_financeiro"></a>

## Conexão local do financeiro

Preparar e verificar o e-mail e o WhatsApp usados na prestação de contas.

### Antes de começar

Tenha acesso à caixa financeiro@marcelleng.com.br no aplicativo Lark. Não informe senhas no chat.

### Como fazer

1. Na tela local Conexão do financeiro, confira o remetente, o servidor e a porta.
2. No aplicativo Lark, gere uma senha dedicada para cliente de e-mail e informe-a no campo Senha dedicada do Lark. Se a caixa for compartilhada ou um alias, confira com o administrador como obter sua credencial própria.
3. Use Verificar e guardar conexão. A autenticação usa conexão criptografada e não envia mensagens. A senha é guardada cifrada pelo Windows, fora do projeto, somente após autenticar.
4. Confira a situação do WhatsApp e use Simular os dois canais. A simulação usa destinatário fictício e inclui o PDF; repetir não gera um novo envio.

### Como conferir se deu certo

A tela confirma a configuração guardada ou explica a falha. A simulação apresenta zero mensagens enviadas.

### O que merece atenção

Configuração guardada registra a última autenticação bem-sucedida e não garante disponibilidade futura ou entrega. Esta tela não ativa agendamento ou disparos reais, não emite cobrança, não modifica os dados da obra ou o DRE e não altera a automação de ponto dos funcionários. Abertura da ajuda preserva o formulário. Verificar conexão não comprova que o provedor autoriza todos os destinatários.

<a id="guia-arquivos_exclusao"></a>

## Arquivos · Exclusão e lixeira

Excluir um ou vários documentos da central e enviar todas as revisões à lixeira do OneDrive, mantendo o histórico e as permissões.

### Antes de começar

Confira a obra, a pasta, o documento e todas as revisões. É necessário ter permissão de edição. Documentos dos módulos e documentos preservados em contratos comerciais exigem tratar o vínculo na origem.

### Como fazer

1. Para excluir vários, marque a caixa ao lado de cada nome. Selecionar disponíveis marca somente os documentos exibidos com permissão de edição. O nome continua abrindo os detalhes; não marca a caixa. Ao trocar pasta, busca ou origem, a seleção é limpa para evitar excluir documentos ocultos.
2. Use Excluir selecionados e confira os nomes, as pastas, a obra e o total de revisões. Cancelar não inicia a operação. Excluir documentos confirma o lote.
3. Aguarde o Resultado da exclusão. A lista informa o resultado de cada documento. Se houver falha, use Tentar os não concluídos; os concluídos não são repetidos. Se os dados mudaram ou a conexão caiu, feche, use Atualizar e confira novamente.
4. Para excluir apenas um, abra o documento da central e use Excluir documento.
5. Na confirmação, confira o nome, a obra, a pasta e a quantidade de revisões. Cancelar fecha sem iniciar; Excluir documento confirma todas as revisões.
6. Aguarde a confirmação. Se aparecer Exclusão pendente, use Concluir exclusão; essa ação também está disponível após recarregar.
7. Consulte Histórico de organização da obra para verificar quem solicitou e concluiu a exclusão.

### Como conferir se deu certo

Cada documento sai da lista somente após confirmar todas as suas revisões. O histórico, as permissões e os demais documentos permanecem. Um lote pode ter documentos concluídos e outros ainda pendentes.

### O que merece atenção

Falha pode deixar parte dos arquivos na lixeira. Cancelar uma confirmação pendente apenas fecha a janela. Links externos são removidos apenas da central. Revisão compartilhada ou sem identificação segura bloqueia a exclusão; confira a origem. Recuperar um arquivo na lixeira do OneDrive não restaura seu cadastro na central. A operação não altera contratos, despesas, estoque, custo reconhecido ou pagamentos.

<a id="guia-ponto_relatorios_obras"></a>

## Relatórios de batidas e banco de horas por obra

Consultar e exportar registros recebidos, sem alterar o ponto ou a folha.

### Antes de começar

Confira o período, as jornadas e as obras que seu perfil pode consultar.

### Como fazer

1. Em Ponto eletrônico, abra Relatórios por obra.
2. Escolha Obra do relatório, início e fim do período (até 62 dias) e use Gerar relatório.
3. Filtre Funcionário do relatório e escolha Batidas ou Banco de horas em Visualização do relatório.
4. Confira os dias pendentes e use Exportar Excel ou Exportar PDF; na prévia PDF, use Imprimir / salvar PDF.

### Como conferir se deu certo

Excel e PDF incluem as duas visões com todos os registros do filtro, inclusive os que estão em outras páginas da tabela.

### O que merece atenção

As batidas conservam horários e obras recebidos. A apuração usa o almoço padrão e a tolerância já existentes, sem gerar débitos por dias incompletos. Jornada e saldo são diários: quando há várias obras no mesmo dia, não existe rateio automático. O almoço sem horário não é atribuído a uma obra. Não apurado e saldo não rateado não significam zero. Consulta incompleta, falha de atualização ou datas ainda não consultadas impedem exportar. O relatório é estimado, não inclui saldo anterior ou compensações e não substitui comprovante oficial, AFD ou AEJ. Não altera pagamentos.

<a id="guia-terc_rascunho"></a>

## Terceirizados · Recuperar medição

Continuar uma medição neste aparelho sem confundir rascunho e confirmação do servidor.

### Antes de começar

Use a mesma conta, obra, contrato e navegador. Fotos precisam ser enviadas com conexão; o rascunho conserva as referências das que já chegaram.

### Como fazer

1. Escolha o Contrato em Medições e use Nova medição, ou abra a correção da medição rejeitada.
2. Preencha os percentuais acumulados e a Observação. Aguarde Rascunho salvo neste aparelho. Cancelar fecha e conserva o rascunho; ao reabrir o mesmo contrato ele é recuperado.
3. Se faltar armazenamento, mantenha a tela aberta e use Tentar salvar rascunho. Fechar fica bloqueado enquanto não for possível proteger o preenchimento.
4. Se a base da medição mudou, confira o conteúdo preservado e o contrato. Para começar pela base atual, use Descartar rascunho, confirme o descarte e reabra Nova medição.
5. Ao enviar, aguarde a confirmação. Se a resposta se perder, os campos ficam protegidos e Repetir confirmação reenvia a mesma tentativa; se ela já foi aceita, retorna a confirmação sem duplicar a medição. Recarregar ou reconectar não envia esta confirmação automaticamente.
6. Se aparecer erro de sessão ou acesso, entre novamente com a conta original e confira as permissões antes de retomar. Uma medição já confirmada não é recriada a partir do rascunho.

### Como conferir se deu certo

Percentuais, observação, data e referências das fotos enviadas reaparecem neste navegador. Apenas a confirmação do servidor cria ou corrige a medição.

### O que merece atenção

O rascunho não aparece em outro aparelho e não reconhece custo no DRE. Apagar os dados do navegador remove rascunhos. Descartar rascunho não exclui fotos já enviadas ao OneDrive. Uma falha parcial do lote preserva as fotos que chegaram; confira antes de reenviar arquivos. Rascunho local não substitui backup nem permite enviar fotos sem conexão. A nova medição precisa avançar: reduzir o acumulado não cria estorno e bloqueia a confirmação. Para corrigir um registro anterior, confira as opções de correção ou cancelamento nele, conforme seu perfil e as regras do período.

<a id="guia-conc_apagar_local"></a>

## Apagar conciliação na simulação local

Retirar extratos, movimentos e valores criados pela conciliação de uma conta, somente na cópia local.

### Antes de começar

Entre como administrador sem restrição de obra. Confira Simulação local e Empresa. A conta deve pertencer à empresa; Movimentos sem conta é o grupo dos registros ainda sem conta definida.

### Como fazer

1. Abra Conciliação e expanda o apoio com Extratos.
2. Na conta, use Apagar conciliação e valores. Para o grupo sem cadastro de conta, use Apagar conciliação dos movimentos sem conta.
3. Confira os extratos, movimentos, valores gerados e impacto no DRE apresentados na prévia. Valores já existentes permanecem e recebem somente a retirada do vínculo.
4. Preencha Justificativa da limpeza, digite exatamente o nome solicitado e marque Conferi os valores e autorizo apagar somente na cópia local.
5. Use Apagar na cópia local e aguarde a confirmação. Cancelar preserva os dados; campos preenchidos recebem proteção contra saída sem salvar.

### Como conferir se deu certo

A cópia deixa de apresentar os movimentos e extratos selecionados, seus vínculos e os valores comprovadamente criados pela conciliação. O cadastro da conta permanece. Uma cópia anterior à limpeza fica preservada fora da área operacional.

### O que merece atenção

Apagar custos gerados reduz o custo no DRE; apagar recebimentos de caixa não reduz automaticamente receita reconhecida. A operação não apaga pagamentos ou documentos preexistentes que foram apenas vinculados. Período fechado, vínculo parcial, transferência com outra conta, origem ambígua ou dependência nativa impedem a limpeza automática. Atualização concorrente exige nova prévia. A opção está restrita à simulação local; não altera a nuvem nem apaga os arquivos originais. A conciliação automática permanece pausada e não pode ser retomada nesse ambiente.

<a id="guia-conc_editar_classificacao"></a>

## Conciliação · Editar classificação

Corrigir a categoria, a descrição e a competência no mesmo lançamento usado pelo DRE.

### Antes de começar

Confira a empresa, o movimento original e o período. Financeiro sem restrição de obra e Administrador podem editar; períodos fechados precisam ser reabertos formalmente.

### Como fazer

1. Em Conciliação, abra Conciliados e localize o movimento.
2. Use Editar classificação. Confira os lançamentos carregados da origem, o valor original e a data do banco.
3. Ajuste Categoria do DRE, Descrição do lançamento e Competência do DRE. Em recebimentos, escolha Destino no DRE e a obra quando necessário. Em despesas, o cadastro empresa/obra é preservado; uma despesa de obra pode ter a obra corrigida.
4. Use Salvar classificação. A tela e o DRE passam a ler os mesmos dados. Se outro usuário alterou a origem, atualize e revise antes de salvar novamente.

### Como conferir se deu certo

O registro mantém seu identificador, o valor e os vínculos bancários. A competência define o resultado; a data do banco define o caixa. A edição não cria outro pagamento ou recebimento.

### O que merece atenção

Pagamentos de folha, notas, medições, locações e vínculos parciais continuam sujeitos às regras da origem. Não transforme uma baixa de receita já existente em receita nova. A edição não troca despesas entre os cadastros de empresa e obra.

<a id="guia-conc_receitas_locacao"></a>

## Conciliação · Receitas de locação

Conciliar aluguéis e locações usando a origem correta, sem duplicar o faturamento.

### Antes de começar

Confira empresa, data e valor da entrada bancária. Para locação de equipamento já cadastrada, confira a fatura na Central de locações.

### Como fazer

1. Na entrada pendente, abra Recebimento de locação. Em Validar entrada bancária ou Apropriar transação, use Vincular fatura de locação.
2. Escolha a fatura pela obra, competência e saldo. Vincular recebimento baixa o valor do Pix. Se o cliente pagou menos, o restante continua em aberto.
3. Se o Pix cobre várias faturas da mesma obra e competência, use Vincular cobrança por obra. Escolha a obra, confira o pagador e as faturas e use Confirmar baixa.
4. Com a automação ativa, uma referência completa de fatura de locação no Pix, com saldo integral e destino único, permite a baixa automática. Valores iguais sem referência ficam para conferência.
5. Se o aluguel é novo, use Registrar receita nova de locação. Em Empresa, procure a categoria pelo nome da linha do DRE. Confira a competência e confirme.
6. Para corrigir a classificação de uma receita manual já conciliada, abra Conciliados e use Editar classificação.
7. Para corrigir um Pix vinculado a várias faturas, o administrador abre Conciliados, escolhe Desfazer no movimento e confere o valor e a quantidade de faturas. Informe o motivo e selecione Confirmar estorno. O Pix volta para Revisar, as parcelas desse recebimento voltam a A receber e a receita correspondente sai do DRE da competência das faturas. As outras baixas permanecem no histórico. Se houver divergência ou período fechado, o ERP bloqueia o estorno de todo o lote.
8. Se o Pix já foi classificado como receita de locação, em Conciliados use Vincular cobrança recebida. Escolha a obra e a competência, confira as faturas e confirme o pagador pelo comprovante antes de selecionar Confirmar baixa. O ERP reaproveita o crédito existente e a cobrança quitada sai de A receber.

### Como conferir se deu certo

A baixa de uma fatura registra o caixa na data do banco e reconhece somente o valor recebido no mês de referência da fatura no DRE gerencial. Receita nova entra na competência informada na classificação.

### O que merece atenção

Não use receita nova quando o mesmo aluguel já estiver registrado. Movimentos revertidos, usados em outro recebimento ou protegidos por fechamento não podem ser reutilizados. Para corrigir valor ou emissão de fatura, use a origem na Central de locações.

<a id="guia-fin_apropriacao"></a>

## Financeiro · Distribuição de custos por destino

Conferir onde um custo já reconhecido deve aparecer no orçamento da obra.

### Antes de começar

Abra Financeiro → Custos por etapa → Conferir apropriação e previsão. Confira a obra, o orçamento de controle e a data de corte. Prepare a origem do custo e os valores que pertencem a cada etapa ou serviço.

### Como fazer

1. Em Distribuir custos por destino, use Buscar custo para distribuir e abra o custo pelo nome e valor.
2. Use Ver origem e documentos para conferir o lançamento. Escolha Adicionar destino e selecione a etapa, subetapa ou serviço pelo caminho completo do orçamento. Não escolha apenas pelo nome parecido.
3. Informe o Valor do destino (R$). Repita Adicionar destino se houver outro destino, sem repetir a mesma escolha. A soma não pode superar o Custo de origem.
4. Confira Distribuído e Saldo sem apropriação. O saldo pode ficar pendente; não invente um destino para fechar o valor. Para retirar uma linha, use Retirar destino da distribuição. Sem destinos, todo o custo volta à pendência após confirmar.
5. Preencha Justificativa da distribuição e selecione Confirmar distribuição. Confira a mensagem. Use Consultar incorrido por etapa e serviço para ver os subtotais sem somar um serviço ao total da etapa novamente. Uma falha mantém os valores; tente novamente somente após conferir a situação. Se a origem mudou, confira o documento antes de usar Recarregar origem e descartar edição.

### Como conferir se deu certo

O valor aparece nos destinos e nos totais dos pais uma única vez. O restante continua em Sem apropriação; o DRE e o total de pagamentos permanecem nos fatos de origem.

### O que merece atenção

Administrador ou Financeiro com acesso à obra confirma a distribuição. Período fechado exige reabertura. Se orçamento, valor ou destino mudou, o custo pede reconferência. A distribuição não muda previsão contratual, nota ou pagamento e não rateia caixa por estimativa. Não some o detalhe de um serviço novamente ao total do pai.

### Exemplo ilustrativo

Um custo de R$ 1.000 pode ser distribuído em R$ 400 para um serviço e R$ 300 para outro. Os R$ 300 restantes continuam sem apropriação. O custo reconhecido da obra continua R$ 1.000.

<a id="guia-conc_documentos_movimento"></a>

## Conciliação · Documentos do movimento

Guardar evidências e registrar a conferência de um movimento bancário.

### Antes de começar

Tenha o comprovante, o arquivo da nota ou o número da nota já cadastrada. O acesso segue o perfil do Financeiro.

### Como fazer

1. Na linha do extrato, clique em Documentos do movimento. Em movimentos ainda em Revisar, abra antes o botão de outras ações (•••).
2. Em O que registrar, escolha Comprovante ou Arquivo de nota fiscal. Selecione um PDF, JPEG ou PNG de até 3 MB e use Anexar arquivo.
3. Para usar um cadastro existente, escolha Nota fiscal vinculada, procure pelo número ou fornecedor e use Vincular nota fiscal.
4. Escolha Rubrica de conferência, escreva uma observação se desejar e use Rubricar conferência.
5. Confira seu nome, data e hora no Histórico de documentos e rubricas. Para anexos, use Preparar arquivo para abrir e depois Abrir arquivo protegido.

### Como conferir se deu certo

As evidências e as rubricas ficam no histórico do movimento. Uma alteração posterior no movimento fica indicada ao lado da rubrica.

### O que merece atenção

O registro documental preserva a classificação, as baixas e o DRE.

<a id="guia-equip_historico_arcd"></a>

## Locação de equipamentos · Histórico até outubro

Consultar na ARCD os contratos de locação arquivados até outubro de 2026 sem alterar a operação da MRC.

### Antes de começar

Use perfil Administrador ou Financeiro sem restrição de obra na empresa ARCD.

### Como fazer

1. Abra Locação de equipamentos na ARCD.
2. Expanda Histórico de locações até outubro para ver a lista com obra ou cliente, equipamento, período, quantidade e contrato.
3. Digite em Buscar no histórico para filtrar por obra, equipamento ou código (a busca ignora acentos e volta para a primeira página).
4. Use Anterior e Próxima para navegar quando houver mais de 12 contratos. Em telas estreitas, role a tabela para o lado para ver todas as colunas.

### Como conferir se deu certo

Os contratos arquivados aparecem somente para leitura, enquanto os contratos ativos continuam na operação da MRC.

### O que merece atenção

Os contratos arquivados não podem ser editados nem excluídos pela tela. Consultar ou filtrar o histórico não gera cobranças nem altera o DRE da ARCD ou da MRC.

## Aparência, botões e navegação

### Achar na cotação o insumo criado em Cadastros

Em Compras, em Adicionar cotação, use Pesquisar no catálogo: digite parte do nome ou o código do insumo cadastrado em Cadastros, em Insumos, e selecione-o. Ele ocupa a primeira linha de item ainda vazia ou cria outra. A lista Insumo de cada linha continua mostrando todos os insumos ativos; os inativos não aparecem.

### Entrar no ERP com e-mail

Abra o endereço principal do ERP. Preencha E-mail corporativo e Senha e use Acessar central MARCELL. Depois de validar a senha, o ERP abre a empresa em que seu cadastro está ativo. Se você tiver acesso às duas empresas, o ERP usa a empresa já selecionada. Confira a empresa indicada no cabeçalho. Se não conseguir entrar, informe a mensagem exibida ao administrador da sua empresa.

### Quando o aparelho de ponto fala com o MARCELL

A batida é enviada na hora em que é registrada. Parado, o aplicativo faz uma verificação a cada hora, de segunda a sexta, das 7h às 18h, para atualizar o cadastro e a Fila do aparelho. Fora desse horário ele só envia ao registrar uma batida, ao voltar a internet ou quando o encarregado usa Sincronização. Por isso, em Ponto eletrônico (app), Aparelhos da obra, o aparelho aparece Online até 75 minutos depois do último contato. À noite e no fim de semana é normal aparecer Sem contato há algumas horas; confira a internet do aparelho se isso continuar em horário de trabalho. Aparelhos com aplicativo antigo continuam verificando a cada 5 minutos até serem atualizados.

### Escala 5x2 de 42 horas e divisor 210 (mudança de 16/12/2026)

Desde 16/12/2026 o limite de trabalho é de 42 horas por semana, com dois dias de repouso remunerado (Emenda Constitucional 141/2026). Em 16/12/2027 o limite cai para 40 horas. Em Equipes, abra o funcionário e, em Escala de trabalho definida pelo RH, use Definir escala 5x2 de 42h: segunda a sexta, 07h–12h e 13h–16h24, com sábado e domingo de repouso. Confira o Início da vigência (não pode ser anterior a 16/12/2026) e use Salvar funcionário. O sistema não troca a escala sozinho: quem continua na escala de 44h aparece com o aviso de que ela está acima do limite, e a conferência das batidas e o banco de horas seguem a escala cadastrada até o RH trocar. Registrar escala anterior de 44h serve apenas para datas até 15/12/2026. A jornada de 8h24 por dia passa das 8 horas diárias; ela foi admitida na transição, até 15/12/2027, por decisão provisória do Supremo Tribunal Federal. Confirme com a contabilidade e com a convenção coletiva da categoria antes de adotar. Em Holerites CLT, a hora extra passa a usar o divisor 210 a partir da competência de dezembro de 2026 (era 220), mesmo quando o perfil salvo ainda mostra 220; o divisor usado aparece na referência da linha de horas extras. O salário mensal não muda. O valor da diária e da hora de quem recebe por dia não é reajustado automaticamente: revise o cadastro de remuneração com a contabilidade.

### Pedir preços aos fornecedores antes de tê-los

Em Compras, na cotação com vários itens, você pode salvar sem preço. Em Adicionar cotação, inclua os itens, escolha ao menos 2 fornecedores e deixe o preço em branco para quem ainda vai responder; depois use Salvar. Em Comparar propostas, no Portal de resposta dos fornecedores, use Gerar link de cotação para cada fornecedor e envie o link; registre o envio no mesmo painel. O fornecedor informa preços, prazo e condições pelo link, sem ver as propostas dos concorrentes. Quando a resposta chegar, informe o motivo e use Aceitar resposta no mapa: só então o preço entra na comparação. Quem ainda não respondeu aparece no mapa como Aguardando preço, mas fica fora do menor preço, dos indicadores de concorrência e do ranking. Se a resposta trouxer item em branco, o preço que já existia é mantido e a tela avisa quais são e qual ficou o total. Você também pode digitar o preço recebido por telefone ou WhatsApp editando a cotação. A decisão recomenda justificativa quando um item tem só uma proposta. Se os itens da cotação mudarem, gere novos links.

### Previsão de entrega do pedido gerado pela cotação

Na Decisão do mapa de cotação, ao usar Gerar pedidos, cada pedido recebe como Previsão de entrega a data do pedido mais o Prazo (dias) que o fornecedor informou na proposta, em dias corridos. Com a previsão preenchida, o pedido passa a aparecer nos avisos de entrega atrasada e na cobrança. Se a proposta não tiver prazo, a previsão fica em branco: edite o pedido e informe a data. Confira a previsão e ajuste quando o fornecedor confirmar outra data. Ao cadastrar um insumo, o Código é gerado em sequência; se aparecer o aviso de que já existe um insumo com o código, atualize a tela e tente de novo. As sugestões de fornecedor para os materiais do pedido consideram o ramo do fornecedor e o que ele já entregou; são apenas sugestões.

### Avisos que ajudam a comprar melhor

Em Compras, ao preencher o preço de um item do pedido, o aviso Há contrato vigente mais barato aparece quando existe contrato de fornecimento em vigor, com saldo, para o mesmo insumo e a mesma unidade por um preço menor. Ele mostra o número do contrato, o fornecedor, o preço acordado, o saldo e quanto o item está pagando a mais. O aviso não impede salvar: use o contrato quando for do mesmo fornecedor, ou confira se vale trocar de fornecedor. Na Decisão do mapa de cotação, o Resumo das propostas diz em frases quantos itens têm oferta, quem tem o menor preço em cada item e os prazos de entrega. Quando todos os itens têm oferta, também mostra quanto custa comprar tudo de um só fornecedor e quanto se economiza dividindo. Se faltar oferta para algum item, o total vale só para os itens com oferta. O resumo usa os mesmos valores da tabela e não escolhe por você; confira os itens antes de Gerar pedidos.

### Usar o diário de obra na medição de terceirizado

Em Terceirizados, ao lançar a medição de um contrato com etapas, cada etapa pode mostrar a nota Diário de obra aprovado: quantos dias o terceirizado trabalhou naquela etapa no período desta medição (depois da medição anterior e até a Data da medição) e quais serviços do diário citam o contrato, com o avanço lançado. Para isso, no Diário de obra, marque a presença do terceirizado, escolha a Etapa do contrato e, em Serviços executados, indique o terceirizado como executor. Só contam diários concluídos e aprovados pelo engenheiro, até a Data da medição. O botão Usar o percentual do diário só aparece quando, em todo o histórico do contrato, a etapa aponta para um único serviço, o terceirizado foi o único executor dele (sem equipe própria e sem outro terceirizado) e o avanço é maior que o já medido; ele apenas preenche o campo da etapa. O avanço do diário é o do serviço inteiro: se outras pessoas também executaram, a tela avisa e você informa a parte deste contrato. Confira o valor antes de salvar: a medição continua passando pela aprovação e nada é lançado sozinho. Com mais de um serviço na mesma etapa, o sistema mostra a evidência e você informa o percentual.

### Minhas tarefas por registro

No Dashboard, em Principais pendências, a lista Minhas tarefas por registro mostra o que está por trás de cada contagem. Selecione uma pendência, como Pedidos ainda não concluídos ou Notas aguardando conferência, para ver cada registro com a obra, a situação e a data; os mais antigos vêm primeiro. Selecione o registro para abrir a tela responsável já na obra dele. Pedidos abrem direto na ficha do pedido, e notas abrem na Conferência fiscal quando o seu perfil pode conferi-las; os demais abrem a tela, onde você localiza o registro. A lista mostra até 20 registros por pendência e só o que o seu perfil pode acessar. Use os botões de área para filtrar. Ponto, qualidade, conciliação, cadastros de equipe e comercial continuam apenas com a contagem.

### Voltar pelo navegador e enviar o link de uma tela

O endereço do navegador acompanha a tela aberta. Use os botões voltar e avançar do navegador para retornar à tela anterior sem sair do sistema; ao recarregar a página, você continua na mesma tela. Para indicar uma tela a um colega, copie o endereço do navegador; em Compras, no menu Mais ações do pedido, use Copiar link do pedido para enviar o endereço que abre a ficha daquele pedido. Quem recebe o link precisa entrar com o próprio acesso e só vê a tela, a obra e o pedido que o perfil dele permite. Com um formulário aberto, o voltar do navegador não troca a tela: salve ou feche o formulário antes. Filtros e buscas da tela não fazem parte do endereço.

### Presença no diário de obra e no ponto

No Diário de obra, em Efetivo e presenças, a situação já lançada no ponto aparece como sugestão. O diário não altera o ponto nem a folha. Se a presença marcada no diário for diferente da do ponto, a tela mostra um aviso com o nome da pessoa e as duas situações: corrija o ponto em Ponto por obra, ou ajuste o diário, para que os dois registros fiquem iguais.

### Atalhos que evitam redigitar

Em Compras, no menu Mais ações do pedido, use Repetir pedido para abrir um pedido novo com a obra, o fornecedor e os itens do pedido escolhido; o formulário abre já nos itens e informa de qual pedido e de que data vieram os preços; confira quantidades, preços e previsão antes de salvar, pois nada é gravado até a confirmação. Lançar nota deste pedido e Repetir pedido ficam juntos, num grupo separado do menu. Em Financeiro, Conferência fiscal, ao escolher o Pedido relacionado numa nota digitada, o Fornecedor e o CNPJ / CPF vêm do pedido quando esses campos estão vazios; o valor e o vencimento continuam sendo os da nota. Quem tem perfil Administrador ou Financeiro também pode usar Lançar nota deste pedido, no menu Mais ações do pedido em Compras: o sistema abre a Conferência fiscal com a obra, o pedido e o fornecedor preenchidos, e a nota só é gravada quando você salvar. No Diário de obra, Duplicar cria um rascunho com os equipamentos do diário copiado, sem horas; serviços e presenças são lançados de novo, porque pertencem a cada dia. No cadastro de cliente e de terceirizado, digite o CEP e saia do campo para preencher o endereço; confira o resultado, e se a consulta falhar preencha à mão. Em Equipes, a coluna Pendências mostra o aviso validade a vencer quando um exame ou treinamento vence nos próximos 30 dias, além das validades já vencidas.

### Buscar e retomar pelo teclado

Use Buscar no ERP no menu lateral ou pressione Ctrl+K (Cmd+K no Mac). Digite parte do nome, com ou sem acento; use as setas e Enter para abrir. Antes de digitar, a lista Abertos recentemente mostra o que você abriu pela busca desde que entrou; ela some ao recarregar a página e só mostra o que seu perfil pode acessar. Escape fecha a busca.

### Avisos do Dashboard

A fila do Dashboard também mostra Licenças vencidas ou a vencer em 30 dias, Aprovações aguardando sua decisão, Materiais abaixo do estoque mínimo, Contas a pagar vencidas ou até 7 dias (a mesma fila de Financeiro, Hoje, sem a folha provisória) e, em Pedidos ainda não concluídos, quantas entregas estão atrasadas. No menu lateral do computador, um número ao lado de Compras, Minhas aprovações, Gestão financeira e Licenciamento mostra quantas solicitações, aprovações, notas a conferir e licenças a vencer esperam por você; um ponto sem número indica apenas que há pendência. Cada aviso aparece apenas para quem tem acesso à tela correspondente; selecione o aviso para abrir essa tela e resolver a pendência lá.

### Ir para o conteúdo principal

Na área de trabalho do ERP, pressione Tab a partir do início da página para mostrar Ir para o conteúdo principal. Pressione Enter para chegar ao conteúdo da tela aberta. Pressione Tab novamente para usar os controles dessa tela. A obra e os filtros selecionados são preservados.

### Abrir o link de aceite de um pedido

O fornecedor abre o link enviado por Compras, confere os itens, informa Seu nome e usa Aceitar pedido. Se uma validação aparecer junto ao campo, corrija a informação e tente novamente. Se o link estiver inválido ou o pedido tiver sido alterado, peça um novo link ao setor de Compras.

### Entrar na plataforma

Em Entrar na plataforma, escolha E-mail e senha ou PIN de acesso. Preencha E-mail corporativo e Senha e use Acessar central MARCELL. Em dispositivo pessoal, marque Manter conectado neste dispositivo para reabrir a ERP sem digitar a senha por até sete dias. Use Sair do sistema para encerrar o acesso. Para mudar a senha quando sabe a atual, selecione Alterar senha ao lado do rótulo Senha, preencha o e-mail, a senha atual e a nova senha duas vezes, depois selecione Salvar nova senha. Entre novamente com a nova senha. Não há recuperação automática: se esqueceu a senha, peça ao administrador da empresa para redefinir em Central do administrador, Usuários e permissões; ele entrega uma senha temporária. Quem ainda não tem acesso também é cadastrado ali pelo administrador. Para usar o PIN, informe E-mail ou nome completo e selecione Continuar com PIN. Use o teclado da tela. Com quatro ou cinco dígitos, selecione Confirmar acesso. Com seis, a verificação começa ao digitar o último dígito.

### Arquivos privados por empresa

Antes de abrir fotos ou anexos, confira Empresa no cabeçalho. O diário e o chat abrem o arquivo com o acesso do seu perfil, sem gravar um link público. A troca de empresa ou usuário retira a imagem anterior enquanto o novo acesso é conferido. Se aparecer imagem indisponível, confira a empresa e a obra e tente abrir novamente; peça ao administrador a conferência do vínculo se o problema continuar. O PDF do diário só é preparado depois de conferir o acesso às fotos. Links temporários podem expirar: abra o arquivo novamente pelo ERP. Abrir uma imagem não cria custo, pagamento ou lançamento no DRE.

### Responsável técnico por empresa

Antes de conferir o responsável de uma obra, confira Empresa no cabeçalho. O responsável precisa ter um perfil de engenheiro ativo e autorizado nessa empresa, com o mesmo cadastro já vinculado à obra. Se ele não aparecer, peça ao administrador a conferência do vínculo; não crie outra pessoa nem escolha alguém apenas pelo nome parecido. O mesmo profissional pode estar autorizado nas duas empresas, com obras e dados consultados separadamente. Esse vínculo não cria custos, pagamentos ou valores no DRE.

### Simular a aplicação da separação

Quando aparecer Simulação local, os dados pertencem a uma cópia privada por empresa. Confira Empresa antes de consultar. I-8 e BASE DE DADOS usam diretórios locais independentes, e as fotos preparadas abrem somente pelo acesso privado da revisão. As pastas mostram sua estrutura; documentos do OneDrive sem bytes locais continuam indisponíveis. Nesta simulação, somente Apagar conciliação e valores pode gravar mudanças na cópia; os demais envios e as conexões com a nuvem permanecem bloqueados. Nenhum banco, pasta, foto ou valor do ERP publicado é alterado.

### Arquivos e integrações por empresa

Confira Empresa antes de abrir documentos, conectar o OneDrive ou operar backups. Cada empresa precisa de uma pasta raiz própria, com os acessos conferidos pelo administrador. Estar no mesmo drive não significa que o arquivo pertence à empresa selecionada. Se a conexão ou a pasta estiver indisponível, peça a conferência do vínculo; trocar a empresa não transfere arquivos nem concede acesso à pasta da outra construtora. Um backup de outra empresa é recusado mesmo que o arquivo esteja íntegro. Na revisão somente para consulta, apenas os arquivos copiados e conferidos podem abrir; links externos, conexões e gravações permanecem bloqueados. A simulação de aplicação é identificada separadamente e permite somente a limpeza de conciliação da cópia local. As fotos antigas públicas exigem preparação de armazenamento privado antes da ativação definitiva.

### Escolher a empresa de trabalho

Com a separação ativada, o cabeçalho mostra Empresa. Administrador, ou quem está ativo nas duas e entrou por e-mail (não por PIN), escolhe ARCD ou MRC; o perfil é o do cadastro de cada empresa. Antes de trocar, salve ou descarte formulários e resolva os envios pendentes; depois, confira a empresa antes de cadastrar, consultar ou lançar. K1-10 e I-8 (ou I1-08) são da MRC; as demais obras existentes e os registros antigos sem obra, da ARCD. Novos registros ficam na empresa selecionada. Sem acesso, a empresa atual é mantida. Edição antiga com obra de outra empresa pede atualizar os dados. Consultas e recuperação de edições são separadas por empresa, o DRE considera só a selecionada e trocar não cria custos, títulos ou pagamentos.

### Conferir a logomarca dos relatórios

Em Identidade do relatório, confira a prévia da logomarca MARCELL e use Gerar relatório. Cancelar mantém os filtros.

### Conferir a proteção do banco no coletor Android

Nas versões que incluem esta verificação, entre como Encarregado com seu PIN e abra Diagnóstico. Na seção Aparelho, confira SQLCipher, Integridade do banco e Leitura sem chave. A consulta é local e somente de leitura: mostra a versão da biblioteca, verifica a integridade e testa se uma conexão separada sem chave consegue ler o banco. O resultado esperado é uma versão de SQLCipher, integridade verificada e leitura sem chave bloqueada. Não verificada significa que a consulta não comprovou aquele item; falha ou leitura permitida exige suporte. Não apague o banco nem limpe os dados do aplicativo. A consulta não mostra a chave ou os registros e não equivale à liberação fiscal do REP-P.

### Adiantamentos e quinzena fechada

Antes de criar ou cancelar um adiantamento, confira a data do pagamento e as datas de desconto das parcelas. Se uma parcela pertence a uma quinzena fechada, reabra essa quinzena antes de alterar. Uma competência financeira fechada também precisa ser reaberta. Folha com pagamento conciliado exige desfazer a conciliação antes da reabertura; isso deve ser conferido pelo responsável financeiro e não significa apagar ou refazer o pagamento bancário. O bloqueio preserva o desconto já conferido e não movimenta dinheiro.

### Fila de cada aparelho de ponto no MARCELL

Em Ponto eletrônico (app), abra Aparelhos da obra. Cada aparelho ativo mostra Fila do aparelho com a quantidade de batidas e fotos que ele ainda não enviou, e quando informou isso. Fila vazia significa que tudo o que foi batido já chegou. Se aparecer batidas a enviar há muito tempo, confira a internet do aparelho na obra. Se aparecer batidas arquivadas sem envio, chame o suporte: são marcações de um vínculo anterior que ficaram guardadas no aparelho. Aparelhos com aplicativo antigo mostram Fila do aparelho: não informada. Ao usar Desativar, leia a confirmação: ela avisa quando o aparelho ainda tem batidas a enviar; nesse caso, sincronize o aparelho antes, porque o MARCELL não aceita envios de aparelho desativado. O número é o que o aparelho informou na última sincronização, não uma contagem ao vivo.

### Consultar as batidas de um funcionário no aparelho

O trabalhador pode ver as próprias marcações sem bater o ponto de novo: peça ao encarregado. No aparelho, o encarregado entra com o PIN, abre Funcionários e toca no nome. A tela Batidas de 48 horas mostra, por dia, a hora de cada marcação e se ela já foi enviada ao MARCELL. Mostra só o que foi registrado naquele aparelho; para outros aparelhos ou períodos, peça o espelho de ponto ao RH. A consulta não registra nada.

### Aparelho de ponto desativado com batidas não enviadas

Se o aparelho mostrar Aparelho desativado e disser que ainda guarda batidas não enviadas, não toque em Parear de novo antes de avisar o RH. O MARCELL não aceita mais envios de um aparelho desativado; ao parear de novo, essas batidas ficam arquivadas no aparelho e não são enviadas sozinhas. Nada é apagado, mas só o suporte consegue recuperar. O aplicativo pede confirmação em Parear e arquivar. Depois, no modo Encarregado, Diagnóstico mostra Batidas arquivadas sem envio com a quantidade: informe esse número ao suporte. Antes de desativar um aparelho no MARCELL, confira em Sincronização, no próprio aparelho, se Batidas a enviar está em zero.

### Comprovante e consulta de 48 horas no aparelho de ponto

Depois do reconhecimento facial, o aparelho mostra Ponto registrado com seu nome, a hora com segundos, o empregador com CNPJ ou CPF, a obra e o número do registro local. Se aparecer Empregador não informado pelo MARCELL, avise o RH: falta vincular a obra a um estabelecimento em Ponto eletrônico (app). Para rever suas marcações, toque em Minhas batidas de 48 horas, logo abaixo de Concluir; a lista mostra, por dia, a hora e se cada marcação já foi enviada ao MARCELL. Toque em Concluir para voltar; se ninguém tocar, a consulta fecha sozinha em 30 segundos, para o próximo não ver as suas marcações. O botão voltar do Android não fecha o aplicativo na tela de ponto; no modo Encarregado ele volta ao menu e, do menu, à tela de ponto. Ao sair do modo Encarregado o aparelho espera um toque antes de voltar a reconhecer rostos. No cadastro de rosto, o PIN do responsável é conferido antes de salvar. A consulta mostra só as marcações feitas naquele aparelho e só logo depois de você bater o ponto; para outro aparelho ou período, peça o espelho de ponto ao RH. Esta consulta não é o comprovante oficial assinado.

### Cadastro de rosto, tempo sem uso e batidas paradas no aparelho de ponto

No cadastro de rosto, coloque a pessoa de frente para a luz, sem sol nem janela atrás dela. Se a foto sair com o rosto escuro ou com luz demais, o aparelho recusa e mostra o que fazer; tire a foto de novo. O modo Encarregado fecha depois de 3 minutos sem toque na tela. Trinta segundos antes aparece o aviso Ainda está aí?: toque na tela para continuar, senão o que não foi salvo se perde e será preciso entrar com o PIN de novo. Na tela de ponto, quando houver marcação guardada no aparelho esperando envio, o aviso no alto mostra Offline ou Envio pendente com a quantidade. As marcações ficam guardadas e são enviadas quando a conexão voltar; para enviar na hora, entre como Encarregado, abra Sincronização e use Sincronizar agora.

### Candidato Android 19 e registro fiscal

O candidato 19 mantém o reconhecimento facial do APK18 e usa instalação separada, com novo pareamento. Não desinstale nem limpe o aplicativo antigo: confira sua fila de sincronização antes de qualquer troca. O relógio do novo candidato mostra horas, minutos e segundos. Novas capturas guardam o modo online/offline no conteúdo protegido e mantêm o instante mesmo durante a consulta da rede. Falta de comprovação da hora sinaliza a batida, sem impedir o registro. O candidato depende de compilação e ensaio físico; não significa liberação fiscal. Na exportação AEJ, duas batidas com intervalo da escala já conferido podem ser reaproveitadas, preservando entrada/saída como originais e identificando o intervalo como pré-assinalado. Correções de horário conferidas pelo RH podem ser exportadas quando houver duas batidas com intervalo da escala ou quatro batidas identificadas. Informe uma justificativa de 5 a 150 caracteres. A exportação preserva o horário original como desconsiderado e inclui o horário corrigido, com responsável e data. Batidas ausentes, duplicidades e situações ambíguas continuam exigindo tratamento específico; não são completadas automaticamente.

### Entender o modo de captura do ponto

O novo código do coletor verifica uma conexão autenticada com o registrador, com espera limitada, e protege o indicador online/offline no hash da nova marcação. Falha de conexão mantém a batida local para sincronização posterior, sem deslocar seu instante pela espera da rede. Esse recurso depende de uma nova versão instalada e validada; não altera o APK18 ou registros antigos. O RH continua responsável pela conferência da jornada. O indicador de conexão não substitui a validação fiscal nem confirma pagamento.

### Comprovantes individuais do ponto

Em Ponto eletrônico, abra a área fiscal e Entrega dos comprovantes. Selecione o funcionário e use Criar acesso individual; entregue o endereço privado apenas a ele. O acesso expira em 90 dias e um novo acesso revoga o anterior. Revogar acesso cancela a consulta. Ao selecionar o funcionário, o campo WhatsApp sugere o Telefone do cadastro, acrescentando 55 aos números com DDD. Confira ou corrija com o funcionário e use Confirmar WhatsApp. O preenchimento não confirma o contato nem habilita o envio; não aproveite números antigos sem confirmação. Editar esse campo não altera o Telefone do cadastro. Consultar processamento mostra emissão e envios registrados. Envio aceito pelo provedor não confirma leitura. Resultado incerto exige conferir o histórico do WhatsApp antes de qualquer reenvio. O trabalhador abre /meu-ponto, usa Consultar meus comprovantes e Baixar PDF; Sair deste acesso remove o código da tela. A prontidão do AEJ verifica se os dados e a conferência permitem gerar o arquivo; uma configuração preenchida não basta. Jornadas abertas ou ainda não conferidas podem deixar o AEJ pendente. O comprovante de cada marcação é avaliado separadamente: não exige esperar a saída ou a conferência do RH, mas continua bloqueado se faltar evidência fiscal, integridade ou assinatura válida. A assinatura oficial depende do INPI, da integridade e das evidências fiscais reais. A configuração do serviço privado e do processador é feita pelo administrador; estas ações não alteram batidas, folha ou pagamentos.

### Ajustar o menu lateral

No computador, arraste a borda direita do menu. Pelo teclado, use Tab para chegar à borda, setas para ajustar e Home/End para os limites. Enter ou duplo clique restaura a largura inicial. Minimizar menu lateral conserva o ajuste ao expandir. A preferência fica neste navegador e vale em todos os módulos, sem alterar dados. No celular, use a navegação inferior e Mais.

### Leitura de PDF

Ao fechar a visualização de um PDF em carregamento, a transferência é cancelada. Para tentar novamente, reabra o documento. Se o leitor apresentar erro, confira o acesso ao arquivo e use o link do documento original quando disponível. Consultar o arquivo não aprova a nota nem confirma pagamento.

### Carregamento de telas

Na entrada e nas áreas internas, o indicador pode não aparecer em aberturas rápidas. Aguarde sem repetir a ação; carregar não confirma gravação. Em caso de erro, siga a orientação da tela. Fechar permite cancelar a preparação de um diálogo.

### Cadastro pelo ponto

Em Equipes, Ponto por obra e Gestão do ponto, o nome abre o cadastro para RH e administradores; outros perfis abrem o PDF. Na lista de Equipes, regime e remuneração ocupam uma coluna própria; Consultar abre os detalhes e os recebidos pela conciliação. Outros perfis continuam sem acesso aos valores trabalhistas. Confira Vínculo e desligamento no início do cadastro. Corrija o ponto pela célula do dia, sem limpar a linha inteira.

### Arquivos de obra e orçamento

Use Importar planilha para escolher o arquivo Excel e Selecionar PDF na leitura estrutural do Orçamento. No Diário de obra, use Selecionar áudio, Selecionar anexo, Usar câmera ou Escolher da galeria. Na Conferência, use Usar câmera ou Selecionar fotos. O navegador pode oferecer câmera ou arquivos conforme o dispositivo. Confira a obra, o tipo de arquivo e o resultado apresentado antes de continuar.

### Documentos do funcionário

No prontuário, escolha a categoria e as datas, use Selecionar documento do prontuário e confira o arquivo. Use Salvar documento para concluir o envio. Essa escolha não altera o vínculo, o ponto ou a folha do funcionário.

### Editar a planilha do orçamento

Nas células de texto, Enter confirma a edição e Escape descarta o texto que ainda está sendo editado. Descrições longas podem ocupar mais de uma linha. Confira a versão, a etapa e a unidade antes de alterar quantidades ou preços. Use os controles da barra para escolher a consulta; não confunda a seleção de uma linha com salvar uma alteração.

### Exportar a fila de Compras

Na Fila de trabalho, use Exportar para Excel na barra de comandos, também no celular. A planilha acompanha a busca, os filtros e a obra da consulta. Com a lista vazia, o botão não aparece. Confira o recorte antes de baixar; exportar não altera os registros.

### Selecionar anexos pelo teclado

Use Selecionar arquivo, Selecionar imagens e documentos ou Selecionar comprovante, conforme a tela. Os botões também funcionam com Tab e Enter. Confira o nome, os formatos e o limite indicados antes de salvar; escolher um arquivo não confirma pagamento nem aceita uma sugestão da IA.

### Usar a barra de comandos

Em Compras, escolha Obra, preencha Buscar na fila e ajuste Visualização ou Filtros na mesma barra que reúne Exportar para Excel, Nova solicitação e Mais ações de Compras. Os indicadores abaixo filtram prioridades e mostram quantidades e valores; Atenção ao prazo significa hoje e próximos três dias. Em Financeiro, Hoje reúne Obra, Movimentação, Período de vencimento e Visualização; no celular, Fila de vencimentos fica nessa barra. Em Pagamentos, a barra reúne Obra, Situação, Pesquisar pagamentos, Ver notas fiscais e Receber documento fiscal. Em Caixa por conta, escolha Obra e Conta bancária do caixa na barra; Abrir fila de revisão assistida permanece disponível. Em Documentos, use Obra, Competência ou mês de emissão, Pesquisar documento ou fornecedor e Conferência junto a Receber documento fiscal. Os nomes dos registros abrem a ficha; use a próxima ação para operar. As áreas continuam disponíveis junto ao título no computador e no seletor no celular. A barra se reorganiza em linhas nas telas menores; filtros, valores e permissões são preservados.

### Reconhecer o padrão das telas

O cabeçalho mostra a finalidade da tela e as ações principais. Confira a obra, o período e os filtros antes de usar a lista. As abas ou o seletor de visão trocam a consulta; abrir uma ajuda ou mudar o tema preserva os valores informados. Em telas estreitas, os filtros se reorganizam para caber. Tabelas largas têm sua própria rolagem. Na barra inferior, abra Mais pelo botão de três pontos para encontrar os outros módulos.

### Comparar propostas na prévia local

Na página separada Estudo de Compras, use Precisão, Obra, Foco ou Mesa de trabalho para comparar a organização visual. Como comparar explica as diferenças. A troca preserva os filtros e a tela aberta; não escolhe um tema definitivo. Os dados da prévia são fictícios. Em Mesa de trabalho, o seletor Menu compara a lateral clara com a azul-marinho. O estudo altera apenas a prévia local e mantém as ações existentes. Os atalhos 1 a 4 funcionam quando o foco está fora do ERP. O botão Ajuda continua disponível dentro da tela.

### Escolher a aparência

Use o botão Alterar aparência, identificado pelo ícone de paleta no cabeçalho, para escolher MARCELL Preciso, MARCELL Noite ou MARCELL Vidro e ajustar a densidade. A fonte Inter é comum aos três. O padrão é MARCELL Preciso com densidade Compacta: menu azul-marinho, conteúdo claro e ações em azul-marinho. MARCELL Noite tem fundo azul-escuro e ações em dourado, com um leve gradiente da marca ao fundo. No Preciso e no Noite, cartões e painéis são caixas translúcidas; com "reduzir transparência" ligado no sistema, elas ficam sólidas. MARCELL Vidro usa superfícies claras e translúcidas; no portal do cliente, inclui uma residência ilustrativa ao fundo. O portal usa esse tema sem substituir a preferência de aparência do ERP. Os temas Operacional, Claro, Cristal e Plataforma saíram da lista em 23/12/2026: quem usava um deles passa a ver o MARCELL Preciso e pode escolher outro na mesma tela. O emblema MARCELL aparece discreto no canto inferior direito só quando a tela tem espaço livre ali, sem ficar atrás de tabelas, indicadores ou cartões; no celular, na impressão e no PDF ele não aparece. Impressão e PDF saem sempre claros. No celular, os botões do cabeçalho mostram um rótulo curto embaixo do ícone (Aparência, Ajuda, Chat e Ponto) e o salvamento aparece em texto curto, por exemplo Salvo 21:16; confira esse texto antes de sair da tela. A densidade Compacta reduz a altura do menu lateral no computador e aproxima títulos e controles nas telas e nas janelas de edição; escolha Confortável se preferir textos e espaçamentos maiores. Compacta preserva o toque no celular. Em todo o ERP, campos de uma linha e botões comuns seguem a densidade escolhida, com rótulos alinhados. Áreas de observação e células de planilha conservam o espaço necessário. A preferência fica neste navegador; a troca mantém seus filtros e dados.

### Identificar a área selecionada

Uma linha sob o rótulo indica a área ou o filtro selecionado. Selecione outra opção para abrir a área ou mudar o recorte da lista. O contorno indica qual controle está com foco no teclado. No celular, algumas telas mostram um seletor em vez da faixa horizontal.

### Encontrar consultas e opções adicionais

No computador, Consultas e cadastros em Compras e Mais áreas no Financeiro abrem opções complementares. Clique novamente ou use Escape para recolher o menu. No celular, use o seletor de áreas do módulo.

### Acessar outros módulos no celular

Use Mais, na barra inferior, para abrir Mais módulos. Escolha o módulo desejado. O seletor abaixo dos botões do cabeçalho mostra a tela atual. Ele é anunciado como Telas de, seguido do nome do módulo atual, e permite trocar de área dentro desse módulo. Nas telas mais estreitas, Finanças abre o Financeiro. No celular, Mais também mostra a conta e Sair do sistema. Fechar menu ou Escape retorna à tela atual sem trocar a área de trabalho. A recuperação protege formulários e os atalhos de navegação continuam disponíveis.

### Usar os filtros

Mantenha a obra e o período corretos. O botão Filtros abre as opções adicionais, preservando os valores ao recolher. Limpar filtros remove o recorte informado na lista.

### Avisos de resultado e motivo de botão indisponível

O aviso que aparece depois de salvar some sozinho; o de erro fica mais tempo. Com o mouse ou o foco sobre ele, não some; Dispensar aviso (X) o tira antes, e Esc também, com o foco no aviso. Botão indisponível mostra o motivo ao passar o mouse, chegar com Tab ou tocar nele; Esc fecha a dica.

### Conferir o salvamento

Após falha, use Resolver salvamento no aviso da página ou no formulário aberto. Aguarde a confirmação; não é preciso fazer outra edição. Sem conexão, mantenha a aba aberta até reconectar: use Resolver salvamento para revisar edições protegidas após recarga. Sessão, acesso e conflito exigem seguir o motivo; copie edições antes de sair. Para pagamentos e recebimentos, use Retomar trabalho salvo.

### Gráficos operacionais

Os gráficos mostram os dados completos assim que ficam disponíveis, sem aguardar animação de entrada. Valores, séries e rótulos continuam disponíveis.

### Consultar cuidados da ajuda

Na ajuda da tela, abra Cuidados, permissões e recuperação para conferir restrições e como retomar uma tentativa. Abrir ou fechar essa orientação preserva a tela e não grava registros.

### Falha de carregamento ou conexão

Se aparecer Sem conexão para abrir esta tela, restabeleça a rede. Recarregar fica habilitado ao reconectar; nenhuma confirmação é enviada por esse botão. Depois de recarregar, confira o resultado da ação e reabra os rascunhos já salvos antes de repetir. Em uma falha de versão, pode haver uma recarga automática por versão carregada; se persistir, use Copiar diagnóstico e peça ajuda.

## Celular, interrupções e recuperação

### Área reduzida no celular

Role dentro do formulário para alcançar os próximos campos e a confirmação. O diálogo acompanha a área visível quando o teclado reduz a tela. Fechar a ajuda ou uma confirmação não deve encerrar a edição principal.

### Sair com alterações pendentes

Na ficha fiscal, no pagamento, na correção do fechamento e nos formulários protegidos de Compras, escolha Continuar editando para manter o preenchimento. Descartar alterações encerra a edição. Recarregar ou fechar a aba pode pedir confirmação do navegador; o rascunho não é salvo como preferência.

### Conexão perdida ou consulta indisponível

Conserve a tela aberta. Leia a mensagem e use Consultar versão atual quando disponível. Se a consulta também falhar, tente novamente após recuperar a conexão. O retorno da internet não confirma uma operação financeira por conta própria.

### Sessão expirada

Use a renovação da mesma conta dentro da edição quando oferecida. Depois, consulte a versão atual e revise os dados antes da confirmação. A senha é transitória e não fica salva no rascunho.

### Não sei se o servidor confirmou

Consulte a versão atual antes de repetir. Se houver confirmação recebida pelo recibo, aplique-a; não crie outro registro. Documento ausente exige conferir a origem e o acesso, sem inventar uma evidência.

## Dúvidas comuns

### Não encontrei um botão ou registro

As ações dependem do seu perfil e da situação do registro. Confira a obra, o período, a busca e os filtros. Se necessário, peça ao administrador para conferir seu acesso.

### Não sei se foi salvo

Confira o indicador de salvamento e a mensagem da ação. Leia erros ou conflitos antes de repetir. Abra o registro novamente para conferir o resultado e evitar duplicidade.

## Glossário

- **Competência:** Mês de referência de uma receita ou custo, que pode ser diferente do mês em que o dinheiro entrou ou saiu.
- **DRE:** Demonstração do Resultado: compara receitas, custos e despesas de um período.
- **Conciliação:** Conferência que relaciona uma linha do extrato bancário a um registro do sistema.
- **RDO:** Relatório Diário de Obra: registro das atividades e ocorrências de um dia.
- **Lead:** Pessoa ou empresa que pode se tornar cliente.
- **Pipeline ou funil:** Sequência de etapas pelas quais uma oportunidade comercial passa.
- **FVS / FVM:** Fichas de Verificação de Serviço e de Material, usadas na conferência de qualidade.
- **Linha de base:** Versão de referência do planejamento para comparar o previsto com o realizado.
- **Curva A:** Grupo de itens de maior peso financeiro, que merece atenção prioritária.
- **Lotação:** Obra à qual o funcionário está vinculado administrativamente; pode ser diferente da obra de captura do ponto.
