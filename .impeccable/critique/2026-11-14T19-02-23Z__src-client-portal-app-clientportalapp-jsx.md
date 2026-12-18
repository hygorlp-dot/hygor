---
target: "Portal do cliente: cartões translúcidos, dados da obra, simulação e extrato amigável"
total_score: 29
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 0
target_identity: "file:C:\\dev\\repositorio-mrc\\src\\client-portal\\app\\ClientPortalApp.jsx"
target_fingerprint: "sha256:c99d8d9ea3dfe07efb0a18e96ccf1782fa2144646b6f8523f7668ecb7406e7cb"
target_path: "C:\\dev\\repositorio-mrc\\src\\client-portal\\app\\ClientPortalApp.jsx"
timestamp: 2026-11-14T19-02-23Z
slug: src-client-portal-app-clientportalapp-jsx
closed: true
---
Method: dual-agent (A: /root/portal_glass_design · B: /root/portal_glass_evidence)

O extrato está implementado em Caixa da obra, com entradas verdes, saídas vermelhas, sinais, saldo por movimento, filtros e notas fiscais vinculadas. Os cartões internos passaram de 84% para 76% de opacidade. A simulação continua inteiramente local.

## Conferência dos dados

No cenário fictício, a API e a interface apresentaram os 14 diários, 13 imagens demonstrativas, duas compras, duas notas, orçamento por etapa, documento liberado e aditivo aprovado. Valores: avanço físico 78%; custo reconhecido R$ 4.960,00; mão de obra R$ 600,00 e benefícios R$ 60,00; pagamentos de custos R$ 2.400,00; caixa R$ 9.600,00; contrato vigente R$ 110.000,00; acumulado contratual 50%, correspondente a R$ 55.000,00; quinzena a pagar R$ 7.500,00.

Corrigida a antecipação de recebimentos e movimentos de caixa futuros e a inclusão de registros excluídos. A leitura foi conferida com diários, orçamento e ponto em origens separadas. Títulos financeiros nativos entram uma vez, e o espelho de uma nota não duplica seu custo. Consultar e filtrar não grava fatos financeiros nem cria custo adicional no DRE.

Isso valida os cenários simulados, não comprova que uma obra real está com todos os cadastros completos. As fotos são demonstrativas; o acesso real aos PDFs e ao OneDrive precisa de homologação com dados reais.

## Crítica Impeccable — 29/40

O conteúdo identifica claramente um portal de obras; o vidro e a imagem arquitetônica dão unidade à apresentação. O extrato ficou mais familiar, e os vínculos aproximam os valores das evidências. A casa ao fundo é uma ambientação de marca, não evidência da obra.

| Heurística | Nota |
| --- | ---: |
| Visibilidade do estado | 3/4 |
| Linguagem familiar | 3/4 |
| Controle e liberdade | 3/4 |
| Consistência | 3/4 |
| Prevenção de erros | 3/4 |
| Reconhecimento das opções | 3/4 |
| Eficiência | 2/4 |
| Clareza visual | 3/4 |
| Recuperação de erros | 3/4 |
| Ajuda | 3/4 |
| Total | 29/40 |

## Pontos fortes

Diário organizado por dia e vínculo de origem; separação entre contrato, custo e caixa; extrato com palavras, sinais e cores, preservando filtros ao atualizar. O contraste conservador calculado foi 8,63:1 para texto secundário nos cartões, 5,75:1 para entradas e 5,57:1 para saídas. Os links fiscais móveis foram ampliados e confirmados em 44px de altura após a inspeção adicional de B.

## Prioridades restantes

1. P2 — Rolagem no celular: o primeiro lançamento começa perto de 1.067px do topo. Compactar cabeçalho e resumo móvel aproximaria o extrato da primeira tela. Origem: composição de ClientTransparencyPage.jsx e shell. Comando: impeccable adapt/layout.
2. P2 — Detalhe da cobrança: falta acesso direto do resumo da quinzena para contrato e recebimentos; hoje o cliente precisa localizar Financeiro no menu. Aproximar a consulta usando a rota existente. Comando: impeccable clarify.
3. P3 — Apresentação contratual: períodos como 2026-11, percentuais como 40.9091% e descrições repetidas precisam de formatação amigável, preservando os dados e confirmando o escopo do percentual antes de renomear seu rótulo. Origem: ClientFinancialPage.jsx. Comando: impeccable polish/clarify.
4. P3 — Ajuda no login móvel: o botão ocupa uma faixa larga, mas mostra somente o ícone; o rótulo visível tornaria a ação mais clara pela regra responsiva compartilhada. Comando: impeccable polish.

## Carga de leitura e jornada

Carga moderada: falham foco e hierarquia na primeira tela móvel; agrupamento, contexto e revelação progressiva funcionam. Desktop tem sete destinos principais mais menu; seletor móvel tem 11 destinos agrupados em 3/4/4. Não se recomenda esconder conteúdo só por uma contagem. O proprietário no primeiro acesso pode procurar a cobrança no Caixa; quem acompanha pelo celular precisa rolar bastante; quem não distingue verde/vermelho continua atendido pelos sinais e rótulos.

O login acolhe bem e o avanço recente tranquiliza. O vale aparece ao comparar contrato, custo e caixa. Explicações e notas junto às saídas dão segurança. A principal melhoria é reduzir a distância entre resumo e detalhe, mais que acrescentar efeitos visuais.

## Evidências e observações menores

Detector de fonte: zero ocorrências. Navegador: nested-cards nas composições do workspace, diário, compras e caixa; isso sinaliza a estrutura de cartões dentro do vidro pedido, sem provar defeito. Uma ocorrência de straggler na nota financeira de Compras móvel é acabamento menor. As contagens por vista não são achados únicos somáveis. Não houve rolagem horizontal nas vistas verificadas. Escape fecha a foto e devolve o foco; imagem em contain preserva proporção.

O orçamento em fichas móveis preserva rótulos, mas exige mais rolagem para comparar etapas. A ajuda tem área interna rolável; duas barras observadas não comprovam travamento de foco. A revisão não substitui leitor de tela, dispositivo físico, fotografias reais, PDFs reais ou provedor de documentos. Erros de sessão anteriores ao login são esperados; não foi observado erro novo de aplicação nos percursos autenticados.

Validação: 63 testes automatizados de API, domínio, sessão e tema; oito cenários de navegador aprovados; lint, design, manual, TypeScript e build local aprovados. Capturas e relatórios independentes em artifacts/portal-glass-critique-a e artifacts/portal-glass-critique-b. Conferência das fontes e limites em docs/PORTAL-SIMULACAO-CONFERENCIA-LOCAL.md.
