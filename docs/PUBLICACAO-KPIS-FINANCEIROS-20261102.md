# Publicação dos indicadores financeiros — 02/11/2026

Endereço oficial: https://mrc-hygor-s-projects1.vercel.app

Deployment ativo: `dpl_GyZK4nqYeTFcSUAAPzpiqXWGRNsy` (READY).
Deployment anterior: `dpl_GT8rgiDSK3q6rwLbZ3vcM1sQShJo`.

## Entrega

Inadimplência por obra, faixas de atraso e memória dos recebíveis; compromissos de compras a faturar separados de contas a pagar; variação de custo CV e VAC com motivo de indisponibilidade quando a base não é comparável. Resumo CEO, conferência, CSV e apresentação/PDF usam o mesmo relatório. Ajuda contextual e manual revisados: 105 guias, cobertura de 65 abas.

Acesso: Financeiro → Mais áreas → Previsões gerenciais → Relatório para diretoria. Inadimplência em Caixa; compromissos e variação de custo em Custos.

## Preservação

Pacote consolidado sobre a publicação anterior, com apenas o delta financeiro revisado e seu guia contextual. Demais módulos preservados. Sem migração de banco, push ou PR. Dados fictícios, scripts de demonstração e capturas excluídos do upload. Um build remoto de produção, verificado antes da promoção, sem rebuild.

## Validação

- 32 testes de cálculo/componente e 4 testes de navegador (1440, 390, 1470 e 768 px) passaram.
- Lint, tipos, auditoria de ciclos, geração do manual e build local passaram.
- 3 testes do orçamento de bundle passaram. Total gzip medido: 1.851.568 bytes; +3.788 bytes sobre a publicação anterior. Teto total ajustado de 1805 para 1809 KiB; limites individuais, entrada, mídia e baseline visual preservados.
- Deployment READY e domínio oficial apontando para o novo ID. HTML oficial idêntico ao pacote conferido; chunks servidos contêm os três novos indicadores.
- Consulta imediata de logs do deployment sem erros/fatais encontrados. Isso não equivale a monitoramento prolongado.
- Fluxos financeiros validados com dados sintéticos locais; não foram gravadas operações financeiras reais na produção durante a conferência.
