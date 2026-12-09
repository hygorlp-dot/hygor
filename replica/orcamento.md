# Revisão de Obras → Orçamento — 19/11/2026

Referência funcional: aba Orçamento aberta na Vobi e [guia público de configuração do orçamento](https://ajuda.vobi.com.br/pt-br/articles/7160338-como-configurar-seu-orcamento-na-vobi). O MARCELL foi avaliado localmente no tema Plataforma com a obra de demonstração Residencial Alameda. A referência privada foi observada em modo de leitura e os dados de lá não entraram nas evidências locais.

| Tarefa | Vobi observada | MARCELL verificado | Prioridade |
| --- | --- | --- | --- |
| Chegar à planilha | A aba abriu na planilha do projeto, com total e comandos junto da tabela | Obra → Orçamento abre a lista. É preciso clicar em Abrir mesmo quando só há uma versão. Na versão aberta, a planilha começa perto do fim da primeira tela em 1440 px e exige rolagem em 390 px | Alta para UX |
| Achar um item já orçado | Busca e Filtrar na barra acima da tabela | Ações da planilha oferece recolher etapas, colunas, pavimento e adicionar item. A pesquisa na célula é para composição e a busca do catálogo fica em Adicionar item | Alta para UX |
| Ler etapas e subtotais | Hierarquia recolhível com totais por etapa | Hierarquia e totais funcionaram. Foi possível abrir só a primeira etapa após recolher todas | Manter |
| Controlar versão e preço | Controle de bloqueio e total visíveis; política não testada | Rascunho, situação da versão de controle e totais com BDI visíveis. Dados e versões fica recolhido | Manter |
| Ler a grade com tecnologia assistiva | Não avaliado comparativamente | O cabeçalho usa role=row sem contêiner semântico de tabela ou grade, e o cabeçalho não apareceu na árvore acessível da captura local. O teclado dos campos não foi auditado por inteiro | Verificação específica necessária |

Proposta priorizada: manter a lista quando houver uma escolha real entre versões, permitir acesso direto quando houver apenas uma versão elegível e manter Orçamentos como retorno. Compactar o cabeçalho e reunir busca por código ou descrição, total e os comandos de planilha na área de trabalho. A busca deve consultar itens existentes e preservar sua etapa. Mudanças futuras de semântica da grade exigem validação de leitores de tela e do comportamento das células editáveis.

A revisão não alterou interface, tema ou cálculo. A associação de orçamento à obra continua por ID. A abertura, a leitura e a expansão de etapas não criam baseline, compromisso, custo reconhecido, pagamento ou entrada no DRE. Nenhuma condição de edição, exportação, bloqueio ou aprovação foi exercitada na Vobi ou coberta pelos testes locais.

## Validação

Playwright em 1440 e 390 px. Em cada largura: abrir a obra e a versão de orçamento, conferir total de R$ 61.950,00, recolher todas as etapas, expandir a primeira, conferir o painel Colunas e verificar ausência de rolagem horizontal da página, erros JS e respostas 5xx. Dois cenários aprovados. As capturas iniciais também confirmaram zero ações de gravação detectadas no fluxo de consulta. Sem auditoria Axe, leitores de tela, outros perfis ou cenários de escrita.

Comando: `node node_modules/@playwright/test/cli.js test --config playwright.plataforma.config.mjs --grep 'Orçamento da obra'`. Evidência inicial em `artifacts/replica-orcamento-20261119/` e capturas da regressão em `artifacts/tema-plataforma/`. Ajuda e manual revisados quanto ao escopo: os controles e o fluxo exibidos continuam os mesmos, portanto nenhuma atualização de instrução foi necessária.


## Melhorias implementadas

Em Obras, a abertura inicial usa o identificador da versão disponível para a obra quando ela é única. Com várias versões, a entrada inicial é pela lista. O botão Orçamentos volta à lista e a abertura de rascunho não o adota como orçamento de controle. A planilha fica acima de Análises e ferramentas. A busca filtra código de referência, código da linha e descrição sem recalcular o orçamento, mantém as etapas dos resultados e restaura os recolhimentos ao limpar.

O filtro atua apenas sobre a apresentação dos itens da versão carregada. Os totais, o vínculo à obra e o controle de aprovação vêm dos mecanismos existentes. Nenhuma consulta gera previsão, compromisso de compras, movimentação física, custo, pagamento ou entrada no DRE. Nenhum comando de gravação foi observado no fluxo exercitado.

`npm run validate:local` aprovado. Nos testes locais de Obras e Orçamento, 4 cenários aprovados em 1440 e 390 px. Conferidos versão única, lista de duas versões, busca por código e por descrição sem acentos, resultado vazio, volta à lista, valor integral e ausência de rolagem horizontal da página. Capturas nos quatro temas em `artifacts/tema-plataforma/`. A grade herdada do tema Noite tem baixo contraste em células calculadas e cabeçalhos devido aos fundos claros já definidos na planilha. A paleta Plataforma segue os tokens existentes. Ajuda atualizada e manual gerado com 147 guias.

## Ajuste de tipografia e alinhamento

Régua registrada em [Figma](https://www.figma.com/spec/SG7FCdXItmKqy6fLZQ8Ev8). Inter permanece no Plataforma. Título da versão e valores da faixa usam o tamanho de título de seção (15 px). A faixa tem quatro colunas no desktop e duas no celular, com recuo e alinhamento comuns. A nota de BDI fica abaixo do valor com a mesma altura inicial dos demais indicadores.

Validação local e quatro casos Playwright aprovados em 1440 e 390 px. O teste conferiu posição e tamanho computados dos rótulos e valores nos quatro temas. Ajuda e manual revisados e conferidos pela validação local. A mudança visual não alterou instruções de uso, dados, fórmulas, integração ou DRE.
