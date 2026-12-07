# Orçamento — seis níveis

Mode: Operate. Extensão code-led da planilha MARCELL existente; sem mundo visual novo, comp ou seed.

THESIS: completar seis níveis reaproveitando a árvore por IDs, sem achatar a origem nem duplicar valores.
OWN-WORLD: padrões vigentes de orçamento e controles compartilhados, DESIGN.md e docs/PADRAO-INTERFACE.md.
STORY: criar subnível, conferir nível, mover a subárvore, confirmar colunas e hierarquia antes de importar. Origem ambígua exige revisão.
FIRST VIEWPORT: planilha conserva suas etapas; o diálogo mostra o pai e nível de destino. Importação mostra colunas e prévia da hierarquia, com erro que bloqueia a confirmação.
FORM: Select, Checkbox, Button, FormSection, Alert e HelpButton compartilhados. Reutilizar menu/planilha/modal existentes, sem tokens ou escala próprios.
FINISH: validar desktop/celular, falha e recuperação, limite de seis, ajuda e origem; revisão independente e documentação antes de encerrar.

Restrições: pais ausentes, ciclos, IDs duplicados e sétimo nível são recusados. Itens podem ter sete segmentos de numeração sem criar outra etapa. Contratos, DRE realizado, limites dos pacotes e alterações locais preservados. Nada remoto.

## Registro da implementação — 14/11/2026

Artefato: `src/domains/orcamentos/components/OrcamentoView.jsx`. A extensão usa `id`/`parentId` para etapas e `etapaId` para itens; códigos são apresentação. Criar subnível informa pai e destino “nível 6 de 6”. Editar etapa e posição move a subárvore pelo fluxo existente. A numeração do item pode ter sete partes sem criar uma sétima etapa.

Mapeamento e prévia de importação agora são compartilhados entre Orçamento e Insumos. Os campos Numeração da etapa e Nível da etapa usam Select com rótulo associado. A seção Hierarquia da planilha precede totais e opções; lista linha, nível, código e nome, limitada visualmente às primeiras 50 etapas, com aviso para listas maiores. A validação alcança todas as linhas. Divergência de origem usa Alert warning e bloqueia Importar; falha de gravação conserva o diálogo e o motivo. Os dois Checkbox usam descrições associadas e ficam desabilitados durante o envio.

As composições conservam tokens `--arcd-space-*` e `--arcd-type-*`; cores e fonte vêm do tema, controles e foco vêm da base compartilhada. Não há nova família de controles, escala local, comp de referência ou mundo visual. Desktop mantém diálogo central; celular usa o Modal de tela inteira e a grade operacional com rolagem interna existente. Ajuda da hierarquia usa HelpButton e `useHelpTopic('orc', ..., 'orc_estrutura')`; o guia e o manual pertencem à fonte de ajuda existente.

## Evidência e conclusão

Parecer independente: [finish-review.md](../review/orcamento-seis-niveis/finish-review.md), `disposition: ship`, sem correções materiais no recorte. Documentação e comparação com o incumbente: [documentation.md](../review/orcamento-seis-niveis/documentation.md). Dez capturas fornecidas, desktop 1440 × 1000 e celular 390 × 844, cobrem formulário, árvore, movimento, importação válida e origem divergente. A revisão visual é limitada a esses estados; não certifica servidor, DRE, Contratos ou todos os temas.

O detector existente em `artifacts/budget-six-detector.json` contém 5 warnings e 67 advisories em estilos/relatórios legados, sem nova baseline ou ignore. O diff desta introdução não adiciona os trechos sinalizados. Não houve repetição do detector nem reparo do drift global de DESIGN.md/sidecar. Detalhes e limites constam no registro documental.

Origem, efeito no DRE e preservação de Contratos são registrados tecnicamente em `docs/ORCAMENTO-SEIS-NIVEIS-LOCAL.md`: orçamento é previsão; criar, mover, copiar e importar não reconhecem custo, estoque, pagamento ou resultado realizado. Subtotais não geram novos fatos financeiros. Essas conclusões dependem das verificações técnicas do executor, não das capturas. Trabalho local, sem publicação.
