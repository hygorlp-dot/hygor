# Contratos — manutenção da superfície

Revisão: 13/11/2026. Mode: Operate. Extensão code-first da identidade MARCELL vigente, sem mudança de sistema visual.

Alvos: `src/domains/comercial/contracts/ContractWorkspace.jsx`, `ProtectedClauses.jsx` e `records.css`. Contexto funcional: `docs/CONTRATOS-COMERCIAL-INTEGRACAO-LOCAL.md`.

Comercial e Administrador cadastram e acompanham contratos por cliente e obra. A tarefa central é preparar o rascunho, conferir dados e referências externas, enviar para revisão e acompanhar a situação com autoria e histórico. Administração de modelos e decisões reservadas permanecem condicionadas ao perfil; o escopo de obra também é validado no servidor.

## Direction contract

**THESIS:** tornar cadastro, pendências e próxima ação legíveis no contexto do contrato, preservando dados, permissões e revisões anteriores.

**OWN-WORLD:** herdar temas, densidade, tipografia e estados MARCELL de `DESIGN.md` e `docs/PADRAO-INTERFACE.md`. Consumir controles e tokens existentes; CSS do domínio organiza a composição, sem instituir outra escala ou paleta.

**STORY:** pesquisar e filtrar contratos; abrir ou iniciar um rascunho; percorrer sete etapas; conferir dados selecionados da obra e documentos externos; enviar para revisão; consultar decisões e conteúdo preservado. Consultar cláusulas é leitura protegida, sem edição.

**FIRST VIEWPORT:** PageHeader com título, descrição e Novo contrato; navegação administrativa quando autorizada; aviso explícito de emissão indisponível; pesquisa, situação e obra em FilterBar, filtros adicionais recolhíveis, contagem e registros com situação e Abrir contrato. O editor usa Modal e etapas; no celular os campos e fatos passam a uma coluna.

**FORM:** extensão code-first da composição operacional existente. Sem comp ou nova direção visual nesta manutenção. SEED REFERENCE: não fornecida no contexto herdado; este registro não inventa uma referência de sorteio. A interação característica é aproveitar somente dados selecionados da obra, exigir nova conferência e manter a revisão anterior consultável.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Nesta extensão, DESIGN.md e `.impeccable/design.json` são preservados. O encerramento documental compara a implementação com a base existente; não autoriza renovar esses arquivos nem corrigir drift global.

## Guardas de manutenção

- Reutilizar PageHeader, WorkspaceNavigation, FilterBar, WorkspaceFilters, FormSection, Modal, LoadingState, EmptyState, Alert e controles compartilhados. Preservar a ponte shadcn configurada em `components.json`; não instalar outra família de componentes para o módulo.
- Manter filtros alinhados pela API do padrão compartilhado. LoadingState recebe o assunto `texto protegido`; erros de consulta oferecem nova tentativa. Histórico usa rótulos de negócio e fatos legíveis, com quebra de conteúdo longo.
- Preservar salvamento, erro recuperável, conflito de versão, proteção de edição pendente, somente leitura e transições autorizadas. Abrir Arquivos da obra conserva o vínculo de origem. Selecionar arquivo não confirma recebimento nem assinatura.
- Emissão PDF/DOCX permanece desativada. Não compor documentos, interpolar cláusulas, publicar variantes ou alterar o texto protegido. Aprovação refere-se à conferência externa; assinatura depende de via externa vinculada e confirmação manual.
- Mudanças futuras de fluxo exigem revisão em `src/features/help/help-content.js`, data de revisão e regeneração do manual. Esta manutenção do brief não altera orientação ao operador.

## Evidência e limites

Capturas locais em `artifacts/contracts/browser-results`: 12 PNGs, desktop 1440 × 1000 e celular emulado 390 × 844. Conforme o verdict independente informado na sessão, alinhamento dos filtros, LoadingState e histórico legível foram classificados como resolved, com disposition ship restrita a esses três ajustes. Isso não certifica todas as superfícies do ERP. `artifacts/contracts/design-detector.json` contém `[]`.

O orçamento de bundle foi corrigido localmente em 13/11/2026, sem alterar limites: JS/CSS gzip 1874632 < 1891328 bytes; Financeiro 180867 < 208896 bytes gzip. A redução substitui a biblioteca dos três repositórios IndexedDB, preservando compatibilidade com dados anteriores; não altera a interface de Contratos. Evidência em `artifacts/contracts/bundle-after.json`. Drift herdado de PRODUCT.md/DESIGN.md e sidecar deve ser reportado sem reparo incidental. Nenhuma publicação ou geração de documento faz parte deste encerramento.
