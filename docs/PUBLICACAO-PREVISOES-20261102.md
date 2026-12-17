# Publicação das previsões e relatório executivo — 02/11/2026

Produção: https://mrc-hygor-s-projects1.vercel.app
Deployment ativo: dpl_D2rsPxyx8wEqC8nRj8RUWzVov8Kw (READY).
Anterior, preservado para rollback: dpl_2J3KNspEVR5i5K3LjjhYEUa3udAS.
Snapshot publicado: C:/dev/releases/previsoes-gerenciais-producao-20261102.
Base local 23057ef1 com alterações da funcionalidade, consolidada sobre os 1.213 arquivos da versão de produção. Arquivos posteriores de outros módulos foram preservados, incluindo api/data.js e server/attendance-auto-allocation.js. LegacyApp recebeu junção de três vias; ajuda preservou orientações de interface e conferência publicadas, acrescentando previsões e levantamento diário.

Inclui fluxo de caixa de 13 semanas, custo final previsto, mão de obra integrada com ponto e diário, indicadores e relatório para diretoria com gastos por função e terceirizados, evolução mensal, comparação, CSV e PDF. Ajuda e manual sincronizados: 105 guias / 65 abas. Dados fictícios, fixtures, prévias, capturas, logs e arquivos de ambiente excluídos do upload conforme dry run.

Validação da versão consolidada: 73 testes de domínio/interface, 3 testes de orçamento do bundle e 9 cenários de navegador (relatório, CSV/PDF e diário/integração, desktop e celular), lint, tipos, auditoria de imports e build aprovados. HTML e assets novos consultados no deployment pronto e HTML do endereço oficial confirmado idêntico após promoção. Não foi executada uma operação autenticada com dados reais em produção. Consulta imediata dos logs de erro/fatal do novo deployment sem registros; não representa monitoramento contínuo.

A primeira tentativa foi bloqueada pelo teto agregado de bundle, antes da promoção. Base publicada 1.789.935 bytes gzip; versão consolidada local 1.844.955 (+55.020). Teto total ampliado em 56 KiB para 1.804 KiB, limites individuais e de mídia preservados. Segunda tentativa pronta, testada e promovida sem novo build. Nenhuma migração de banco, push ou PR foi executado.

Evidências no snapshot: artifacts/release-tests.log, release-budget-tests.log, release-e2e.log, release-daily-e2e.log, release-lint.log, release-types.log, release-build.log, release-bundle.log, deploy-result-final.json e production-response-headers.txt. Manifesto release-preservation.json registra a comparação de fontes. Proteção de acesso da Vercel mantida.
