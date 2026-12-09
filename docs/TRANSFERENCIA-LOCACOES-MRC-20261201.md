# Transferência integral da locadora para MRC — preparação local

Data: 01/12/2026. O usuário confirmou MRC como destino e autorizou incluir todo o histórico. O escopo desta rodada permaneceu local; não houve autorização de publicação ou aplicação na nuvem.

## Resultado preparado

Uma captura atual, feita somente com SELECT no projeto MARCELL, identificou na ARCD 24 equipamentos, 234 locações, 6 manutenções, 192 registros de indisponibilidade, 2 proprietários, 1 linha de cobrança e 1 fatura. A MRC não tinha equipamentos nem contratos de locação nessa captura.

O planejador offline preparou a retirada desse domínio da cópia ARCD e sua inclusão na cópia MRC. IDs dos equipamentos, contratos, cobranças e estados de disponibilidade foram preservados. Não foram transferidas obras, contas, movimentos bancários, outros pagamentos ou usuários. As obras da MRC continuam sendo as duas próprias, sem cópia de obras da ARCD.

Os 11 locais referenciados pelos contratos receberam identificadores de cliente externo no manifesto local. Os vínculos de obra estrangeira foram retirados dos campos operacionais da cópia MRC e conservados como referências de local, com identidade exata da origem. Isso **não equivale a suporte do ERP a clientes externos** e não autoriza carregar o pacote no banco atual.

O pacote está marcado `publishable:false`. Não há modo `--apply` no script. Os arquivos preparados não são usados automaticamente pelo ERP em execução.

## Efeito financeiro

Receita, repasse dos proprietários e manutenção da locadora passam para a cópia MRC. A ARCD deve continuar reconhecendo o custo das suas obras que receberam equipamentos. Para conferir o corte sem duplicar contratos, o pacote contém 234 projeções financeiras locais de custo, vinculadas por empresa/ID à futura fonte contratual MRC.

A vista de validação `rentalTransferCostView()` é exclusivamente offline: reaproveita o motor financeiro existente para conferir mês e quinzena; não deve ser persistida como novos contratos. Nenhuma regra do motor do ERP, versão do DRE ou permissão do app foi alterada nesta entrega.

Foram feitas 576 comparações entre o custo original e a projeção preparada, nos 12 meses de 2026 e nos recortes mensal e de quinzena para as 16 obras ARCD. Todas coincidiram. Os totais de receita, desconto, repasse, manutenção e resultado da locadora também coincidiram antes/depois da transferência entre as cópias. Os 24 testes de capacidade em 01/12 preservaram a disponibilidade.

Inativar simplesmente os equipamentos na ARCD foi descartado: isso retiraria R$ 200 de manutenção de outubro. A preparação integral conserva essa manutenção na MRC. O contrato antigo sem data final, com `status:ativa` e `lifecycleState:closed`, permanece exatamente assim; não foi encerrado nem corrigido por inferência. Os bloqueios ativos sem término também permanecem.

## O que ainda impede aplicar no ERP

1. Clientes e locais externos precisam de suporte no app, validação de comandos, permissões e persistência. A MRC não pode adquirir obras fictícias apenas para cumprir uma chave estrangeira.
2. As tabelas nativas de alocação e manutenção exigem vínculo com `core_projects` da própria empresa. A migração desse modelo precisa ser versionada, reversível e testada em PostgreSQL antes da aplicação.
3. As projeções locais de custo são uma fotografia. Encerramento, cancelamento ou alteração posterior do contrato MRC precisa atualizar o custo ARCD pela identidade composta `sourceCompanyId + sourceRentalId`, com proteção dos fechamentos nos dois lados. Sem isso, um contrato encerrado continuaria gerando custo pela fotografia antiga.
4. A integração viva deve ser conectada ao mesmo motor no cliente e servidor, com persistência, autorizações, invalidação das projeções e atualização da versão do DRE. Este pacote não implementa essa integração.
5. Antes de qualquer aplicação real: captura integral atual, backup restaurado, conferência das tabelas financeiras nativas, recibos de idempotência, arquivos privados e plano transacional de recuperação. A captura desta rodada contém núcleo e domínio de equipamentos, e não substitui backup integral.

## Arquivos e reprodução

- Planejador: `server/rental-company-transfer.js`.
- Testes: `server/rental-company-transfer.test.js`.
- Entrada offline: `scripts/data-migrations/20261201-transfer-rental-equipment.mjs`.
- Fonte privada e prova inicial: `C:/dev/marcell-local-review/rental-equipment-mrc-20261201/`.
- Pacote vigente: `C:/dev/marcell-local-review/rental-equipment-mrc-20261201/prepared-v2/`.
- `transfer-prepared.json`: cópias propostas das duas empresas.
- `rollback.json`: cópias anteriores preservadas, somente para recuperação local. Não é um restaurador de produção.
- `transfer-report.json`: contagens, comparações e bloqueios. Versões exploratórias anteriores não devem ser usadas para aplicação.

```powershell
node scripts/data-migrations/20261201-transfer-rental-equipment.mjs --prepare-only C:/dev/marcell-local-review/rental-equipment-mrc-20261201/source-data.json C:/dev/marcell-local-review/rental-equipment-mrc-20261201/nova-preparacao
```

O diretório de saída deve ser novo: o script recusa sobrescrever arquivos já existentes. O planejador recusa captura alterada, colisão de IDs, origem sem equipamento, obra sem identidade exata e baixa financeira vinculada que precise de reconciliação. Guarda o estado anterior e não modifica a entrada.

## Verificação e limites

Os 38 testes selecionados passaram: planejador, motor financeiro de equipamentos, projeção do DRE e projeção de permissões. A revisão do guardião do DRE identificou e registrou a necessidade de sincronização futura, além dos bloqueios de clientes e chaves estrangeiras. A conferência financeira refere-se ao domínio de equipamentos, não ao DRE integral de todos os domínios.

`npm run lint`, `npm run architecture:check` e `npm run typecheck` também passaram em 01/12. Não foi repetida a suíte completa nem a compilação: a entrega adiciona ferramentas offline e documentação, sem alterar módulos de execução do app. As alterações provisórias do motor, permissões e versão do DRE foram retiradas antes da conclusão, preservando as mudanças preexistentes nesses arquivos.

Ajuda/manual revisados: não houve mudança de tela ou fluxo disponível ao operador. A fonte de ajuda e o manual não foram alterados, para não anunciar uma transferência que ainda não pode ser aplicada pelo ERP.

Nenhum push, PR, implantação, SQL de escrita ou alteração de arquivo remoto foi executado.

## Adendo posterior: publicação concluída em 01/12/2026

O relato acima registra somente a preparação inicial e não representa o estado final. Após autorização expressa para publicar usando o código efetivamente em produção como base, a implementação integrada foi concluída no worktree `C:/dev/marcell-rental-runtime-20261201`, sem sobrescrever o WIP deste checkout.

Release `723710647f07f8e6911030839daa5aae2f13ca22`, branch `codex/rental-company-production-20261201`, deployment de produção `dpl_FbkWoGN86DQdr9CX21E1RcMKNjGJ`, READY e confirmado no alias ERP. Schema 025 e corte versionado aplicados, com lockdown 019 por último e backup integral restaurado antes da aplicação.

A MRC recebeu 24 equipamentos, 234 locações, seis manutenções, 192 indisponibilidades, dois proprietários, uma cobrança e uma fatura. As obras próprias continuam 16 na ARCD e duas na MRC. Os 11 locais atendidos da ARCD são clientes externos da locadora MRC. A integração viva atualiza os custos da ARCD dentro da transação da MRC e protege competências fechadas.

Os 576 comparativos de custo passaram; caixa, contas bancárias, lançamentos preexistentes, limpeza da conciliação e demais campos operacionais foram preservados. As projeções nativas tiveram zero divergências. Conferência autenticada em produção confirmou Frota 24/Locações 234 na MRC e o aviso de transferência com cadastro bloqueado na ARCD.

Validação local e pre-push aprovados: 5.745 testes passaram, 25 condicionais não executados; dois testes de concorrência PostgreSQL passaram separadamente. Backup: 122 tabelas e 161 arquivos restaurados/conferidos. Ajuda/manual e revisões independentes de interface foram incluídos na release.

O runbook vigente está em `C:/dev/marcell-rental-runtime-20261201/docs/TRANSFERENCIA-LOCACOES-MRC-20261201.md`. O relatório final e as provas estão em `C:/dev/marcell-local-review/rental-equipment-mrc-20261201/PUBLICACAO-CONCLUIDA.md` e `release-plan-v3`. Os pacotes exploratórios `prepared-v1/v2` não devem ser aplicados em produção. O rollback versionado exige ausência de gravações posteriores; caso contrário, bloqueia a restauração automática para preservar trabalho novo.
