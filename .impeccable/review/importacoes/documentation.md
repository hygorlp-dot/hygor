# Documentação da superfície de reversão bancária

Data: 14/11/2026. Escopo: extensão Operate code-led de Conciliação → Extratos. Este registro encerra a documentação da superfície existente; não cria identidade, tokens, comp aprovado ou nova área operacional. `seed: none (unavailable)`.

## Autoridade e fontes consultadas

Aplicada a referência `impeccable/reference/document.md` em modo de extração do sistema existente, dentro do limite de escrita desta etapa: contrato da superfície e este registro. `DESIGN.md` e `.impeccable/design.json` foram preservados, sem refresh, sobrescrita ou promoção de decisões da tarefa ao sistema global.

Consultados `PRODUCT.md`, `DESIGN.md`, `docs/PADRAO-INTERFACE.md`, `.impeccable/surfaces/importacoes.md`, `docs/REVERSAO-IMPORTACOES-BANCARIAS-LOCAL.md`, etapa 3B de `docs/ROADMAP-ATUALIZACOES-VOBI-20261113.md` e o parecer independente `finish-review.md`.

Implementação comparada: `src/features/conciliacao/BankImportReversal.jsx`, integração em `ConciliacaoView.jsx`, `src/features/financeiro/FinancialPreview.jsx` e `financial-preview.css`. Comparação com a base: `foundations.js`, `themes/themeRegistry.js`, `patterns/FormSection.jsx`, `primitives/Dialog.jsx` e `components/ui/button.jsx` em `src/design-system/` ou `src/`, conforme seus caminhos reais.

## Evidência de continuidade do sistema

| Regra durável | Evidência no código | Conclusão limitada à extensão |
| --- | --- | --- |
| Controles e camadas comuns | Imports de Dialog, FormSection, Textarea, Checkbox, Button, Alert e UnsavedChangesPrompt em BankImportReversal; Button shadcn consome button-contract.css | A tarefa reaproveita o sistema vigente, sem receita visual própria. |
| Tipografia e leitura financeira | FinancialPreview usa `--arcd-type-label`, papéis de peso e `font-variant-numeric:tabular-nums`; valor formatado integralmente em BRL | A extensão consome a escala compartilhada; não fixa fonte ou tamanho no componente de reversão. |
| Cor, espaçamento e estados | Prévia usa `--arcd-text-*`, `--arcd-surface-muted`, `--arcd-border-default`, `--arcd-focus-ring` e `--arcd-space-*` | Temas e tokens continuam sendo a fonte visual; avisos e motivos acompanham os estados em texto. |
| Reflow da base | Tabela com mais de três colunas empilha até 600 px; caption vira bloco de largura integral; contagem usa `contar` | Correção do P2 fica em FinancialPreview compartilhado, preservando a legenda sem criar exceção de reversão. |
| Proteção e orientação | Ajuda `conc_reverter`, justificativa, Checkbox de conferência, confirmação com quantidade, aviso de permissão e recuperação da falha | Regras visíveis pertencem à superfície; ajuda e manual seguem a fonte única existente. |

As regras reutilizáveis desta tarefa foram incorporadas a `.impeccable/surfaces/importacoes.md`; nenhuma escala foi duplicada aqui. Layout específico da tarefa e proteção bancária não foram convertidos em regras globais do ERP.

## Revisão real e proveniência das evidências

O parecer independente em [finish-review.md](finish-review.md) preserva a revisão inicial e sua disposition fix. O único achado material P2 era a legenda móvel em coluna estreita. Após correção na prévia comum, o revisor reabriu as mesmas oito capturas e registrou P2 resolved, remaining clear, disposition ship. O Verdict Pass final se restringe à correção desse achado; não constitui nova auditoria completa da superfície.

Evidências locais de navegador, recapturadas após a correção e verificadas pelo revisor: `desktop-reversao-{previa,confirmacao,falha,legado}.png` (1440×1000) e `mobile-reversao-{previa,confirmacao,falha,legado}.png` (390×844), nesta pasta. Confirmação e falha incluem posições de rolagem intencionais. São capturas de teste da interface, não imagens geradas nem raster de produto; nenhum asset novo foi criado por este handoff documental.

O detector fornecido em `artifacts/import-reversal-detector.json` contém `[]`. Não foi repetido pelo revisor nem por este documenter. A documentação técnica registra testes locais de domínio, API simulada, navegador, inicialização, DRE e Contratos. Este handoff não reexecutou esses testes nem transforma o relato em certificação independente do servidor, DRE, acessibilidade ou de todos os módulos. Contraste medido, leitor de tela e teclado real permanecem fora do ensaio independente descrito no parecer.

## Origem, DRE e limites

O contrato e a documentação técnica reutilizam arquivo original, manifesto, IDs e versões da importação existente; não sugerem vínculos por semelhança ou novo cadastro de conta, obra ou valor. A consulta não grava. A execução é limitada ao administrador irrestrito e o servidor reconfere a seleção; origens diferentes de banco e lotes sem rastreabilidade exigem revisão.

A conclusão funcional documentada é ausência de efeito no resultado realizado: retirar pendência bancária sem uso não reconhece custo, receita, estoque, compromisso ou pagamento. Movimentos pagos, conciliados ou usados permanecem protegidos; correções desses fatos pertencem aos fluxos de origem. Evidência e limites são os descritos em `docs/REVERSAO-IMPORTACOES-BANCARIAS-LOCAL.md`, não uma auditoria contábil feita por este documenter. Contratos e limites de pacotes permanecem no escopo de preservação informado pelo executor. Toda a entrega é local, sem publicação.

Ajuda e manual foram revisados na implementação, conforme o registro técnico. Este handoff apenas documenta regras já implementadas; não muda fluxo, controle ou instrução ao operador e não altera source, ajuda ou manual.

## Drift observado e preservado

- `PRODUCT.md` ainda descreve sobretudo Equipe nas Obras e a marca ARCD; a extensão bancária opera no sistema MARCELL vigente. Não atualizar o produto global com o escopo desta tarefa.
- `DESIGN.md` reúne camadas históricas: Source Sans 3 no texto de Typography, IBM Plex Sans em tokens e revisão P1, descrições antigas de tema padrão e chave `operational-canvas` repetida no frontmatter. A base vigente consultada usa `DEFAULT_THEME = marcell`, IBM Plex Sans e escala de `foundations.js`, conforme a autoridade indicada em `PADRAO-INTERFACE.md`. Esta divergência foi registrada, sem reescrever os arquivos globais.
- `ConciliacaoView.jsx` conserva estilos inline e a ponte legada `Btn` em áreas existentes. A nova entrada usa Button; a revisão desta extensão não certifica a migração de todo o módulo.
- Há alterações locais de outros módulos no checkout. Nenhum reparo ou conclusão de revisão sobre essas superfícies foi incluído neste handoff.

Status documental: concluído no escopo desta superfície. Status visual herdado do parecer independente: ship, restrito à resolução do P2 acima. Arquivos escritos por este documenter: `.impeccable/surfaces/importacoes.md` e `.impeccable/review/importacoes/documentation.md`.
