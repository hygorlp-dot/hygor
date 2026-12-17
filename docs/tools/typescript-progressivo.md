# TypeScript progressivo

## Problema

Explicitar contratos em módulos novos sem reescrever o monólito.

## Alternativas

JavaScript com JSDoc e testes, mantendo Vite atual.

## Versão analisada, licença e compatibilidade

TypeScript estável, Apache-2.0. A documentação oficial permite migração com
`allowJs`, `checkJs` e ativação gradual de `strict`.

## Bundle e segurança

Sem runtime direto; risco é deslocar esforço para conversão ampla e criar falsos
contratos em domínio financeiro.

## POC e testes

O piloto inclui `src/domains/documentos/upload-retry.ts`, para retentativas de
envio, e `src/observability/local-error-diagnostic.ts`, para diagnóstico local.
Na revisão de 24/11/2026, seis módulos JavaScript passaram a usar `@ts-check`
com contratos em JSDoc:

- `src/domains/obras/work-data-snapshot.js`, para recorte e recomposição dos dados da obra.
- `src/domains/orcamentos/budget-work-context.js`, para seleção e agrupamento de orçamentos por obra.
- `server/closed-dre-command-period.js`, para a guarda de competência de Ponto e Conciliação.
- `server/command-role-policy.js`, para autorização de comandos por perfil.
- `server/operational-command-audit.js`, para montar a trilha de auditoria de comandos operacionais.
- `server/operational-command-persistence.js`, para identificar quando um comando exige persistência financeira e proteger competências fechadas.

O `tsconfig.quality.json` mantém a checagem estrita, sem emitir arquivos, e o CI
executa `npm run typecheck`. O teste do piloto confere a lista de entradas e
a ativação por arquivo. O restante do JavaScript continua com checagem optativa.

## Riscos, decisão e rollback

**Manter o piloto estrito.** A checagem não acrescenta dependências ao código
executado pelo app. Amplie o escopo por responsabilidade, com casos de teste
dos consumidores antes de incluir outro módulo. Em uma extração financeira,
confira a entrada, a ordem das guardas e a igualdade dos resultados. Para
desabilitar a checagem de um módulo JavaScript do piloto, remova a entrada
correspondente do `tsconfig`, o marcador `@ts-check` e a expectativa no teste.
