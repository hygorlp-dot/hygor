# Documentação da superfície — orçamento com seis níveis

Revisão documental de 14/11/2026. Extensão Operate sobre o orçamento MARCELL existente. Foram lidos `PRODUCT.md`, `DESIGN.md`, `docs/PADRAO-INTERFACE.md`, o contrato da superfície, a referência `impeccable/reference/document.md`, o parecer `finish-review.md`, o relatório técnico local, o diff e os trechos pertinentes de `OrcamentoView.jsx`, além dos controles e tokens consumidos. Não foi escrito outro DESIGN.md nem atualizado o sidecar: a entrega conserva o mundo existente e a autorização documental limita os arquivos desta superfície.

## Correspondência com o incumbente

| Fonte ou componente | Aplicação observada | Conclusão |
| --- | --- | --- |
| `foundations.js`, `themes/themeRegistry.js` e padrão MARCELL | A extensão consome a escala `--arcd-type-*`, intervalos `--arcd-space-*` e papéis semânticos existentes. O tema marcell mantém IBM Plex Sans, lateral marinho e ações azuis. | Nenhum token ou tema novo é necessário para seis níveis. |
| Select / SelectControl | O mapeamento usa Select compartilhado, que compõe Field com IDs para rótulo, descrição e erro. O fluxo anterior de etapa superior mantém a ponte existente Sel. | Reaproveitamento da base; sem seletor próprio. |
| Checkbox | Importar pendências e Substituir conteúdo usam input nativo dentro do componente compartilhado, com `aria-describedby` para a explicação e `disabled` no envio. | Substitui o desenho clicável anterior e conserva os nomes da operação. |
| FormSection e Alert | Hierarquia da planilha aparece antes dos indicadores; divergência informa a linha e usa variante warning, com papel alert na base. | Aviso no fluxo, sem sobrepor os campos. |
| Button, Modal e HelpButton | Confirmar, cancelar e salvar mantêm componentes existentes. Ajuda da hierarquia usa rótulo acessível e se compacta para ícone no celular; o tópico interno é `orc_estrutura`. | Preserva linguagem e camadas compartilhadas. Sem novo overlay ou mecanismo de foco. |
| Planilha e menu de etapas | Recuo, códigos, recolhimento e ações junto da etapa permanecem no padrão existente. O limite controla Criar subnível; IDs sustentam o vínculo. | Profundidade não exige seis cartões nem outro cadastro. Grade larga conserva rolagem interna no celular. |

O diff examinado troca controles e acrescenta ajuda, prévia e proteção do envio nos fluxos existentes. Os estilos fixos dos relatórios, as caixas de indicadores e o bloco Dentro de já pertenciam ao componente; sua presença não é adesão completa do legado nem autorização para repetir as exceções. Não foi proposta correção de estilo fora do recorte.

## Revisão visual realizada

As dez imagens abaixo foram abertas e examinadas nesta revisão, sem gerar novas capturas ou raster. Correspondem ao artefato e às condições descritas no parecer independente. Desktop: 1440 × 1000. Celular: 390 × 844.

| Estado | Desktop | Celular | Evidência observada |
| --- | --- | --- | --- |
| Formulário | [formulário](desktop-nivel-seis-formulario.png) | [formulário](mobile-nivel-seis-formulario.png) | Pai ETAPA 5, destino nível 6 de 6, nome com foco visível, Cancelar e Salvar; diálogo central e adaptação em tela inteira. |
| Árvore | [árvore](desktop-nivel-seis-arvore.png) | [árvore](mobile-nivel-seis-arvore.png) | Sexta etapa codificada e recuada; totais permanecem no contexto. No celular, a grade excede a largura e o trecho visível conserva o início dos códigos. |
| Movimento | [movida](desktop-nivel-seis-movida.png) | [movida](mobile-nivel-seis-movida.png) | A etapa de nome sintético “Sexto nível” aparece promovida, com código de quinto nível; o nome não define sua profundidade. Valores permanecem apresentados. |
| Importação válida | [importação](desktop-nivel-seis-importacao.png) | [importação](mobile-nivel-seis-importacao.png) | Linha, nível, código e nome das seis etapas precedem custo, opções e Importar. Checkbox focado, descrições legíveis, duas colunas de indicadores no celular. |
| Revisão bloqueante | [revisão](desktop-nivel-seis-revisao.png) | [revisão](mobile-nivel-seis-revisao.png) | Aviso de linha 8 com vínculo divergente. Importar desabilitado visível no desktop e condição `hierarchyError` confirmada no código. No celular, o rodapé está abaixo do trecho capturado. |

As capturas móveis da árvore e da revisão são recortes rolados; não representam a página inteira. Não foram realizados novos testes de interação no navegador por este documentador. Teclado, salvamento, ajuda sem perda de contexto, ausência do sétimo nível e rolagem dependem das verificações do executor registradas no relatório técnico. As capturas não demonstram vínculos persistidos, autorizações ou apuração financeira.

O parecer independente mantém `disposition: ship`, sem `material_fixes` no recorte. THESIS, OWN-WORLD, STORY, FIRST VIEWPORT e FORM continuam coerentes: explicitar pai/nível e conferir a origem antes de importar, conservando densidade e controles MARCELL. Esta conclusão não estende a aprovação a todos os módulos, temas ou estados sem evidência visual.

## Drift encontrado e preservado

- O detector fornecido contém 5 warnings de fonte e 67 advisories de cor/tamanho em estilos e relatórios legados. Exemplo: IBM Plex Mono usado no relatório e ausente do frontmatter tipográfico, embora citado no corpo de DESIGN.md. O diff desta introdução não adiciona os trechos sinalizados. O detector não foi executado novamente; nenhum ignore ou baseline foi criado ou aumentado.
- DESIGN.md combina registros históricos: o frontmatter lista IBM Plex Sans, enquanto trechos anteriores do corpo ainda descrevem Source Sans 3. A seção Piloto P1 e o registro de temas sustentam IBM Plex Sans para a operação vigente. O frontmatter também repete `operational-canvas` com valores diferentes e descreve papéis históricos de botão que não representam isoladamente todos os temas atuais.
- `.impeccable/design.json` informa geração em 23/10/2026, anterior ao piloto e às consolidações documentadas. Sua idade, somada às diferenças do DESIGN.md, limita seu uso como retrato integral do checkout atual. Não foi regenerado; não houve nova decisão de identidade ou autorização de atualização global.
- PRODUCT.md mantém o nome ARCD e foco histórico em RH/ponto; não descreve todo o orçamento. Seu compromisso durável de reaproveitar cadastros, controles e identidade existente continua aplicável. O contrato específico desta superfície guarda o fluxo de orçamento sem reescrever a verdade global do produto.

## Origem, DRE e limites

O relatório `docs/ORCAMENTO-SEIS-NIVEIS-LOCAL.md` distingue etapas por `id`/`parentId`, itens por `etapaId` e numeração visual. Reaproveita cadastro, unidade e preço das fontes existentes; uma origem ambígua bloqueia a importação, sem ligação por semelhança. O custo direto da prévia representa previsão orçamentária. Criar, mover, copiar ou importar não registra compromisso financeiro, entrada física, custo reconhecido ou pagamento, portanto não altera por si o DRE realizado. Agregação de descendentes não pode duplicar o mesmo fato financeiro.

Preservação de Contratos, emissão contratual desativada e limites dos pacotes pertencem à validação técnica do executor; esta documentação não os deduz das imagens nem repete métricas em atualização. Ajuda contextual e manual foram revisados pelo executor na fonte única. O trabalho e suas evidências permanecem locais, sem push, PR ou deployment.

Arquivos escritos por este documentador: `.impeccable/surfaces/orcamento-seis-niveis.md` e este registro. Fonte, ajuda, manual, relatório técnico, DESIGN.md, sidecar e outros módulos foram preservados.
