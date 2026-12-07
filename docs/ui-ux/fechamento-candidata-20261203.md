# Fechamento da candidata local · 03/12/2026

O [registro de homologação supervisionada](homologacao-supervisionada-20261203.md) reúne os retestes posteriores, a conferência OFX e as dependências da primeira sessão.

Na retomada de 03/12/2026, o gate foi executado novamente sobre os arquivos congelados de `radix-ampliado-build` e voltou a aprovar **1.890.672 bytes gzip**, com folga de **656 bytes**. Os relatórios da rodada inicial e do ensaio local continuam identificados por build, estado e backend. Os aceites humanos e a validação integrada ainda dependem dos itens do registro de homologação. [Nova execução do gate](../../artifacts/homologacao-supervisionada-20261203/bundle-reconferencia.json)

Esta rodada retoma a [revisão dos diálogos e fluxos](revisao-dialogos-20261203.md) e a [matriz de variantes D01–D45](dialogos-pendentes.md). O código de origem está em `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`, na branch `codex/company-isolation-final-20261119`, com alterações locais e fontes novas incluídas no snapshot. O manifesto final registra 3.027 arquivos, dos quais 365 eram caminhos novos em relação ao Git de origem ou foram incluídos nesta rodada. O checkout de trabalho mostrou 799 entradas no status final. A compilação isolada rodou no Windows com Node 24.18.0, npm 11.16.0 e as dependências locais registradas pelo lockfile. Usou a entrada do Vite de `build:local`, com `--sourcemap false`, e o gate `quality:bundle`. [Inventário de origem e hashes](../../artifacts/marcell-candidata-20261203/fontes-origem.json) · [Estado inicial](../../artifacts/marcell-candidata-20261203/status-original.txt) · [Gerador do snapshot](../../artifacts/marcell-candidata-20261203/snapshot.mjs)

## Relação entre alterações e evidências

| Alteração | Arquivos ou componentes | Impacto possível | Evidência aplicável e reteste |
| --- | --- | --- | --- |
| Revisão anterior de interface | Comercial, Estoque, Equipamentos, Orçamento, Terceiros, Fiscal e Conciliação | Abertura, foco, validação, contraste e recuperação de formulários | O snapshot de referência reproduziu os 94 arquivos de `candidata-revisao` byte por byte após remover uma importação duplicada de `Checkbox`. As provas de `entrega` e `validacao-final` valem para os respectivos estados e builds, conforme o inventário. [Comparação SHA-256](../../artifacts/marcell-candidata-20261203/equivalencia-origem.json) |
| Importação duplicada na origem da rodada | `RentalCollectionDialog.jsx` | A sintaxe impedia a compilação | O build inicial registrou a declaração em duplicidade. A remoção de uma linha reproduziu o artefato anterior, preservando o controle e seus handlers. [Erro inicial](../../artifacts/marcell-candidata-20261203/build-origem.log) |
| Vincular cobrança recebida | Conciliação, o comando de vínculo, recibo e projeção | Confirmação, reenvio e registros financeiros relacionados | Os dois recortes do navegador anteriores verificaram a interação e o motor em memória. A matriz mantém este diálogo no destino existente, com prova de banco tratada separadamente. [Ocorrência complementar](dialogos-pendentes.md#ocorrência-complementar--vincular-cobrança-recebida) |
| Compartilhamento de módulos idênticos do Radix | `vite.config.mjs` e `scripts/shared-radix-primitives.mjs` | Resolução e carregamento de dependências do pacote compartilhado de componentes | Seis retestes direcionados em troca de tema, filtro de categoria e exportação CSV, com teclado, foco e axe. Os dois recortes da baixa de locação também passaram na candidata. [Popover](../../artifacts/marcell-candidata-20261203/popovers-radix-ampliado/matrix.json) · [Locações](../../artifacts/marcell-candidata-20261203/locacao-candidata.json) |

## Tamanho e reprodução do bundle

| Medição | Gzip | Margem frente ao teto de 1.891.328 bytes |
| --- | ---: | ---: |
| `entrega` | 1.891.903 | 575 acima |
| `validacao-final` | 1.893.096 | 1.768 acima |
| `candidata-revisao` e linha de base reproduzida | 1.893.099 | 1.771 acima |
| Candidata `radix-ampliado-build` | **1.890.672** | **656 abaixo** |

A redução de 2.427 bytes veio do compartilhamento de oito tipos de módulos ESM do Radix quando o conteúdo e as dependências correspondem à lista de hashes conhecidos. O guard conserva a resolução original diante de versões ou dependências diferentes e se restringe aos auxiliares ESM aninhados previstos. O grafo medido reduziu também o JavaScript carregado estaticamente pelo login, de 134.073 a 131.629 bytes gzip. O gate usa a compressão, os limites, a contagem e o verificador existentes. [Medição de referência](../../artifacts/marcell-candidata-20261203/bundle-baseline.json) · [Gate da candidata](../../artifacts/marcell-candidata-20261203/bundle-radix-ampliado.json) · [Grafo](../../artifacts/marcell-candidata-20261203/grafo-build.txt) · [Código](../../scripts/shared-radix-primitives.mjs)

### Reprodução local

Com o lockfile e as dependências instaladas do checkout, execute a partir de `C:/dev/repositorio-mrc`. O snapshot contém as fontes congeladas, inclusive a configuração do Vite. O comando usa a instalação de dependências do checkout pela resolução de diretórios ancestrais.

```powershell
$repo = (Get-Location).Path
$qa = Join-Path $repo 'artifacts/marcell-candidata-20261203'
Push-Location (Join-Path $qa 'radix-ampliado-fonte')
node "$repo/node_modules/vite/bin/vite.js" build --outDir "$qa/build-reproducao" --sourcemap false
Pop-Location
$env:BUNDLE_DIST_DIR = "$qa/build-reproducao"
$env:BUNDLE_REPORT_PATH = "$qa/bundle-reproducao.json"
npm run quality:bundle
```

A segunda compilação gerou os mesmos **94 arquivos**, com SHA-256 idêntico em todos. O gate repetiu os **1.890.672 bytes**. [Entrada do build](../../artifacts/marcell-candidata-20261203/radix-ampliado-build/index.html) · [Hashes das fontes](../../artifacts/marcell-candidata-20261203/fontes-candidata.json) · [Hashes do build](../../artifacts/marcell-candidata-20261203/hashes-build.json) · [Prova de reprodução](../../artifacts/marcell-candidata-20261203/hashes-reproducao.json)

Para servir os arquivos da prévia localmente, use `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4547 --strictPort --outDir artifacts/marcell-candidata-20261203/radix-ampliado-build`. O login e os dados de teste das provas foram fornecidos pelos respectivos roteiros.

## Cobertura visual e gates

| Recorte na compilação atual | Resultado e limite |
| --- | --- |
| ERP e entradas públicas | 70 destinos, 368 aberturas e 304 varreduras axe em Chrome. Zero falhas de abertura, transbordamentos acima de 1 CSS px ou achados do axe. O coletor registrou os quatro HTTP 401 do login sem sessão e quatro HTTP 404 do link legado indisponível. São estados esperados. [Matriz com capturas](../../artifacts/marcell-candidata-20261203/matriz-candidata/matrix.json) |
| Portal autenticado | 13 destinos, 26 aberturas e 26 verificações axe sem achados, em 2 testes a 390 e 1440 px, com PGlite local e dados de proprietário de teste. [Matriz direta](../../artifacts/marcell-candidata-20261203/portal-matrix.json) · [Relatório](../../artifacts/marcell-candidata-20261203/portal-candidata.json) |
| Interações dirigidas | Seis testes de Popover em três consumidores, nos recortes 390 px Noite e 1440 px Preciso, e dois testes do diálogo de locações. Estes recortes, os estados adicionais do coletor e os 45 diálogos reaproveitam destinos existentes. [Popover](../../artifacts/marcell-candidata-20261203/popovers-radix-ampliado/matrix.json) · [Locações](../../artifacts/marcell-candidata-20261203/locacao-candidata.json) |
| Recuperação e permissões | 16 testes em dois tamanhos passaram com a candidata e dados interceptados. Exercitaram recebimento originado em Compras e em Obras, adiantamento, pagamento, respostas 401/403/409, preservação dos dados e consulta restrita. A primeira tentativa com o preview local foi encerrada durante a espera pelo servidor. A execução concluída serviu os mesmos arquivos pelo Playwright, com as mesmas asserções. [Log](../../artifacts/marcell-candidata-20261203/jornadas-offline.log) · [Relatório com capturas](../../artifacts/marcell-candidata-20261203/jornadas-offline.json) |
| Gates e testes focais | Passaram lint, design system, manual, arquitetura, tipos, bundle e sete testes focais em três suítes que incluem a API de Locações. O manual cobre 65 abas em 156 guias. [Lint](../../artifacts/marcell-candidata-20261203/lint-final.log) · [Arquitetura](../../artifacts/marcell-candidata-20261203/architecture-final.log) · [Tipos](../../artifacts/marcell-candidata-20261203/types-final.log) · [Vitest](../../artifacts/marcell-candidata-20261203/vitest-final.log) |

Os dois primeiros recortes somam **83 destinos, 394 aberturas e 330 varreduras axe**. A [matriz D01–D45](dialogos-pendentes.md#variantes-nominais-e-condições-de-encerramento) separa a abertura comprovada das variantes ainda abertas, com perfil, dados e ação esperada por ID. Controles e fluxos que ficaram iguais mantêm o alcance das provas anteriores.

## Jornadas e persistência

| Percurso | Prova disponível | Alcance |
| --- | --- | --- |
| Obras e cadastros | SQL executado em PGlite com migrations nativas. A retomada após perda da resposta gravada foi repetida a 390 e 1440 px, com PostgreSQL 17.12 e API normal, em `validacao-final`. | Identidade simulada na prova local. Criação e reabertura operacional com perfis dedicados seguem no roteiro de aceite. |
| Compras e Estoque | Após descartar a resposta de um recebimento parcial, a API voltou a carregar o pedido de versão 2 e uma única entrada de estoque de 100 kg. O reenvio preservou os dados, a projeção normalizada, a outra obra e uma única linha de auditoria. RH recebeu 403 antes da gravação. Recebimento sem alteração de custo na DRE ou movimento de caixa. | A prova usou o handler normal com PGlite, papéis reais da aplicação e autenticação simulada. A integração completa pedido → estoque → NF → pagamento tem prova separada por checkpoints SQL. O restante da jornada precisa de homologação integrada. [Teste](../../artifacts/marcell-candidata-20261203/radix-ampliado-fonte/server/qa-purchase-receipt.api.test.js) · [Log](../../artifacts/marcell-candidata-20261203/compra-api-pglite.log) |
| Locações | Duas larguras na candidata, com transporte interceptado e reenvio com a mesma chave. No handler normal com PGlite, a gravação encerrou antes da perda simulada de resposta. A recarga encontrou as duas faturas quitadas, uma entrada de R$ 1.180 e o registro de outra obra preservado. Perfis sem autorização receberam 403. | O banco da prova de vínculo é PGlite. Autenticação e contexto externo foram simulados. [Caso da API](../../server/reconciliation-rental-collection.api.test.js) · [Log](../../artifacts/marcell-candidata-20261203/locacao-api-pglite.log) |
| Financeiro e Ponto | A conferência repetiu 26 testes em PostgreSQL 17.12 descartável e 59 em PGlite ou regras em memória. Locações acrescentou três testes independentes de API/PGlite. Três testes de domínio de locação repetiram a primeira amostra. | Os testes cobrem escopo, fechamentos, recibos, concorrência, JSONB, Orçamentos e ARP conforme cada suíte. [Provas por percurso](../../artifacts/prontidao-20261203/financeiro-contratos-persistencia.md) · [26 testes em PostgreSQL](../../artifacts/prontidao-20261203/financeiro-pg-vitest.log) |
| Contratos e Portal | Contratos tem provas em navegador com a política de escopo e o motor de comandos, além de checkpoints em PGlite para o documento externo. O Portal tem prova própria de leitura com banco descartável. | Aceite com papéis segregados e arquivos próprios de homologação. |

## Financeiro, Contratos e aceites

| ID | Situação demonstrada | Condição que permanece aberta |
| --- | --- | --- |
| FIN-01 | A V26 verificou a criação do título pelo líquido do holerite e a baixa em mês posterior. A aplicação do adiantamento conserva o movimento original e evita duplicar despesa. | RH e Financeiro devem conciliar as rubricas, os títulos, os movimentos e os recolhimentos da folha autorizada. |
| FIN-02 | O recorte de NF com retenção separa custo, caixa, saldo do fornecedor e passivo de ISS vinculado. | Fiscal precisa confirmar guias, município e responsável pelo recolhimento na amostra autorizada. |
| FIN-03 | Competência, caixa e DRE foram confrontados nos testes V26 e nos cenários sintéticos RC2. | Cruzar extratos, razão auxiliar e balancete da mesma entidade e período. As decisões C01–C06 seguem no registro financeiro. |
| FIN-04 | O fechamento distingue cortes de competência, protege períodos encerrados e permite baixas no período aberto conforme a regra vigente. | Conferir snapshots autorizados e as permissões dos responsáveis na homologação integrada. |
| FIN-05 | A conciliação usa autorização no servidor e reenvio com recibo. | Exercitar identidades segregadas e, se incluído no piloto, integrar a conta de teste do Banco Inter. |
| FIN-06 | O vínculo da cobrança de locação gravou e reabriu as duas faturas com um único crédito. | Homologar identidades e conexão do backend autorizado, com dados bancários permitidos. |
| COM-01 | O escopo aprovado cobre cadastro, revisão e vínculo de via externa, com confirmação manual da assinatura. | Geração de PDF/DOCX e assinatura eletrônica ficam fora desse uso pretendido. Se um novo uso exigir emissão pelo ERP, será preciso aprovar modelos, variáveis, saídas e responsabilidades antes de estender o escopo. |
| UAT-01 | Roteiros por perfil e dados sintéticos disponíveis. Os agentes fizeram revisão técnica e automação. | Engenharia, Compras, Comercial, RH, Financeiro, TI e Portal ainda precisam registrar seus aceites. Onde o uso incluir Modo TV, observar leitura na tela física, na distância e iluminação do local. |
| INT-01 | Testes locais isolam autenticação e dados. | Para integrações essenciais ao piloto, são necessários contas segregadas, armazenamento, documentos e agenda de homologação autorizados. |

As decisões e a amostra contábil continuam em [Homologação Financeira V26](../HOMOLOGACAO-FINANCEIRA-V26.md), [RC2](../CANDIDATA-FINANCEIRA-RC2.md) e [Fichas C01–C06](../CANDIDATA-FINANCEIRA-DECISOES.md). Os critérios de aceitação por perfil estão nos [roteiros existentes](revisao-dialogos-20261203.md#roteiros-de-aceite-humano) e na [matriz nominal](dialogos-pendentes.md).

O roteiro desta rodada consultou ECC Verification Loop e usou o Chrome, Playwright, axe e PostgreSQL/PGlite. A revisão independente verificou o agrupamento do bundle, as composições e a persistência. A revisão-base documenta o uso de Impeccable, Web Design Guidelines, shadcn e UI/UX Pro Max nas alterações visuais reaproveitadas. Como a mudança atual afeta o empacotamento, os pontos repassados em navegador foram escolhidos pelo risco de carregamento, foco e interação. [Ferramentas e escopo da revisão-base](revisao-dialogos-20261203.md#ferramentas-e-método)

## Parecer por perfil e ambiente

| Uso | Parecer |
| --- | --- |
| Engenharia e Cadastros | Abertura e gravações de teste sustentam revisão local. O aceite do operador deve confirmar vínculos de origem e permissões com dados de homologação. |
| Compras e Estoque | Recebimento parcial e retorno da ficha têm evidências dirigidas. Compras e Estoque precisam homologar os demais percursos do pedido conforme a matriz. |
| Locações e Conciliação | A baixa agrupada preserva o crédito único em banco controlado. Financeiro precisa conferir as identidades do piloto e a agenda da integração bancária quando aplicável. |
| Financeiro, Fiscal, RH e Ponto | Testes locais sustentam as regras exercitadas da V26. Documentos, decisões C01–C06, aceite dos responsáveis e equipamento físico quando aplicável permanecem abertos. |
| Comercial e Administração | Revisão e assinatura externa documentada estão no escopo existente de Contratos. O aceite precisa de vias e pasta de homologação autorizadas. |
| Portal | A navegação e os estados de acesso cobertos passaram com dados fictícios. O uso pretendido precisa da homologação com identidades e documentos próprios. |

A candidata está pronta para revisão local nos recortes registrados. Os aceites humanos e a autorização de produção seguem fora do resultado técnico.
