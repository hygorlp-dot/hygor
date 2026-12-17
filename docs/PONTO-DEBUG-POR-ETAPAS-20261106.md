# Segunda rodada de depuração — ponto, assinatura e comprovantes

Auditoria repetida e ampliada em 06/11/2026, a pedido do usuário. **Não liberar o envio oficial ainda.** Os testes de código passaram, mas permanecem lacunas fiscais, arquiteturais e operacionais. A conclusão não é certificação de conformidade.

## Versão e limites do trabalho

- Código auditado: `a770478c7389241a6ff1deac2323b61fcdf546b2`, checkout `C:/dev/inpi-repp-integrado-20261106`, branch `codex/inpi-repp-integrado-20261106`. HEAD e árvore limpa conferidos ao final.
- Relatório e aceite mantidos exclusivamente na branch local `codex/ponto-rh-aceite`, checkout `C:/dev/ponto-rh-aceite-20261105`.
- Produção permanece na base publicada anteriormente `63dc929eb29cc4c69eae43471ab2fb7f3f5bf311`; não confundir essa implantação com o candidato auditado.
- Nenhuma publicação, migration remota, assinatura oficial, instalação/pareamento de APK ou mensagem WhatsApp nesta rodada. Serviços permanentes preservados. Consultas de produção restritas a metadados/permissões, prontidão e situação do cofre.
- Evidências detalhadas e scripts diagnósticos privados: `C:/Users/hygor/.codex/private-config/ponto-debug-etapas-20261106`. Segredos, dados pessoais e certificados reais não foram copiados para este relatório ou para o Git.

## Skills e método por etapa

| Etapa | Skill aplicada | Uso concreto |
|---|---|---|
| Reprodução e isolamento | `systematic-debugging` | Separar comportamento de código, infraestrutura e formalização; testar causas e falhas sem habilitar emissão. |
| Banco, concorrência e acesso | `supabase:supabase` e `supabase:supabase-postgres-best-practices` | Conferir grants e RLS separadamente, chamadas RPC, transações, concorrência e papéis de acesso. |
| Fluxo entre componentes | `vercel:verification` | Percorrer fronteiras UI → API → persistência → assinador → entrega; identificar a fronteira real bloqueada e não apresentar fixtures como operação completa. |
| PDF e assinatura | `pdf:pdf` | Gerar documentos sintéticos com o renderizador real, renderizar com Poppler/PyMuPDF, inspecionar visualmente e testar integridade/alteração posterior. |
| Fechamento das evidências | `verification-before-completion` | Reexecutar comandos no SHA final, confirmar saída e distinguir testes novos de resultados históricos. |

Android foi conferido com ferramentas oficiais do SDK Android e manifesto da entrega; documentação oficial do Expo foi consultada para contexto. Não há nova execução de Expo Doctor nesta rodada. Não foram alterados componentes visuais ou aplicadas skills de redesign sem necessidade.

## Resultados novos e reproduzíveis

| Verificação | Resultado desta rodada | Limites |
|---|---|---|
| Suíte JavaScript completa | 662 arquivos; 5.028 casos aprovados, zero falhas, 15 dependentes de PostgreSQL inicialmente ignorados | Execução completa no SHA final, com Python de integração isolado. `vitest-completo.json`. |
| PostgreSQL real — ARP | Cinco casos aprovados: simultaneidade, repetição idempotente, independência de estabelecimento, rollback e resposta perdida | PostgreSQL 17 Alpine local descartável, sem dados de produção. |
| PostgreSQL real — demais casos | Dez casos antes ignorados também aprovados: travas de DRE, gravação JSONB e orçamento | O grupo executou 11 testes porque inclui um teste estático JSONB já contado na suíte completa. Não somar esse caso duas vezes. |
| Total JavaScript efetivamente coberto | **5.043 casos distintos aprovados**, cobrindo também os 15 inicialmente ignorados | Resultados de execuções complementares, não uma alegação de relatório único sem skips. |
| ACL/RLS PostgreSQL | **28 verificações adicionais aprovadas** | Inclui tentativas reais recusadas com SQLSTATE 42501 e inspeção de configuração; não são 28 novos casos Vitest. |
| Python existente | **35 testes aprovados** | Venv de teste separado; CA sintética, não certificado oficial. |
| Python adversarial adicional | **11 testes diagnósticos aprovados** | Script privado `diagnosticos-adicionais.py`, ainda não incorporado como teste de regressão do produto. |
| Navegador desktop/celular | **Seis testes aprovados**, 9,7 s | Duas batidas e duplicidades; não equivale a coletor físico ou fluxo financeiro completo. |
| Dependências de importação | 872 arquivos, 2.845 arestas, zero ciclos estáticos/gerais detectados | Ausência de ciclos não comprova adequação fiscal ou disponibilidade. |
| Lint/design/manual | Aprovados; 116 guias e 65 abas; sem aumento de exceções de design | Verificadores estáticos parciais. Ajuda não alterada porque o produto não mudou nesta rodada. |
| TypeScript | `npm run typecheck` aprovado | Escopo definido por `tsconfig.quality.json`. |
| Build | Vite aprovado, saída local separada em `output/debug-etapas-20261106/bundle` | Execução direta do Vite, sem prebuild que dispara migrations. Persistem avisos de chunks grandes e externalização de `fs` do ExcelJS. |
| Dependências Node de produção | `npm audit --omit=dev --json`: zero vulnerabilidades reportadas | Não cobre desenvolvimento, Python, bibliotecas nativas Android nem todos os riscos de terceiros. Sem upgrade automático. |

Os dois contêineres PostgreSQL usaram armazenamento tmpfs e porta 15439 publicada somente em loopback, com credenciais efêmeras. Imagem: `sha256:5d9ee39acd134b44f52fc49ca3b88fc651f0560b0db93292fcd37ff150c71d3a`. Remoção dos dois contêineres confirmada depois dos testes. Nenhum banco real foi usado nos testes.

### Falhas exercitadas além da suíte existente

1. Oito conexões SQLite disputando a reserva do mesmo comprovante: somente uma reserva vence.
2. Telefone alterado durante a consulta do destinatário: envio recusado.
3. Virada do dia de Bahia durante a consulta: envio de dia anterior recusado.
4. Timeout depois do POST: resultado incerto preservado, sem segunda tentativa automática cega.
5. Sete casos HTTP reais locais: JSON malformado, UTF-8 inválido, corpo em array, rota não permitida, Transfer-Encoding, campo excessivo e bearer incorreto. Respostas 422/404/403 conforme o caso, sem traceback ou vazamento de segredo observado.

São ensaios temporários e sintéticos, usando componentes reais de cofre/processador/handler. Nenhuma chamada `/api/sendFile` foi feita ao serviço WhatsApp permanente.

## PDF e assinatura

Foram produzidos três PDFs exclusivamente de teste: normal, com campos longos/caracteres especiais e com assinatura sintética. Cada um tem uma página e zero palavras fora dos limites da página na verificação geométrica. Os campos longos, acentos e texto semelhante a marcação HTML foram renderizados com escape. Imagens de todas as páginas foram examinadas: não foram observados cortes ou sobreposição nesses cenários.

Assinatura sintética: integridade e cobertura do documento inteiro aprovadas; conteúdo acrescentado depois da assinatura foi recusado. A cadeia é de teste: `icpBrasil=false`, revogação `nao_verificada_teste`. Isso não demonstra assinatura oficial ICP-Brasil, consulta de revogação real ou carimbo de tempo confiável em produção.

Artefatos sintéticos ficam em `C:/dev/ponto-rh-aceite-20261105/output/debug-etapas-20261106/pdf`, com identificação de teste e sem validade oficial. Poppler e PyMuPDF renderizaram as páginas; Poppler registrou aviso de fonte de exibição `Symbol`, embora tenha retornado sucesso e os caracteres utilizados estivessem legíveis. O aviso não foi ocultado nem tratado como prova de falha do arquivo.

## Android e rastreabilidade da entrega

- APK19 existente: SHA-256 conferido com o manifesto de entrega, `2383be574b0acf84dfb934db962f47e9bc6cca2e2a5a0df4c515f56a50d803de`.
- `apksigner verify --verbose --print-certs` executado novamente: assinatura v2 válida, certificado SHA-256 `99e6627a5c0b1e95c57c48cabe03bf09e12c48add6046746c35c9bd803f2d344` compatível com a entrega. Ausência de v1/v3/v4 não foi classificada como falha da assinatura v2.
- `zipalign -c -P 16 4` aprovado. Permissões extraídas com `aapt`: câmera, localização, rede e biometria, entre outras; não foi encontrada permissão de leitura de contatos/SMS na listagem. Isso não é auditoria completa de execução ou política de privacidade.
- Dois modelos TFLite extraídos do APK conferem com os hashes da entrega. O FaceNet está dentro do APK; o arquivo de origem ignorado pelo Git não está neste checkout e precisa ser disponibilizado para uma reconstrução equivalente.
- Manifesto de fontes: 73 arquivos comparados com normalização de quebra de linha quando pertinente. A outra divergência é o `package.json` da raiz; o diff mostra somente dois scripts novos (`ponto:inpi:verificar` e `ponto:teste:integrado`) depois da construção do APK. Não corresponde a uma nova compilação do app.
- APK informa produção como destino. Não foi instalado, pareado nem usado para batidas fictícias. O modelo informado anteriormente é Samsung SM-A057M/Android 15; o teste físico continua pendente. Não declarar biometria, offline ou reconexão fisicamente aprovados a partir de fixtures.

## Produção, HTTPS e serviço permanente — somente leitura

Consulta autenticada concluída às **12:38 de Bahia de 06/11/2026** (`15:38Z`): worker conectado, integridade aprovada nos dois estabelecimentos, `podePrepararEmissao=false`. Persistem os mesmos oito requisitos pendentes: **INPI, ATESTADO, AFD, AEJ, ACESSO_TRABALHADOR, HLB, ARP e COLETOR**.

- HTTPS validado: segredo incorreto HTTP 403; correto HTTP 200, sem emissão. A conexão estar saudável não elimina os bloqueios da aplicação.
- Consulta de metadados Supabase às `15:34:37Z`: seis tabelas ARP/fiscal com RLS habilitada; `anon` sem leitura/gravação e `authenticated` sem SELECT; RPC fiscal sem EXECUTE para esses dois papéis. `service_role` sem INSERT/UPDATE/DELETE nas tabelas de eventos, contadores e registros, mantendo a via transacional prevista. Não equivale a teste destrutivo de produção nem a auditoria de todas as tabelas do ERP.
- Última medição de hora encontrada na produção: `09:20:35Z`, sucesso, desvio de aproximadamente **9,26 ms**, incerteza **115,50 ms**; tinha **6,23 h** na consulta. Não é evidência de medição contínua do coletor físico nem substitui os requisitos HLB ainda pendentes.
- Medição independente deste Windows às `15:34:42Z`: servidor `c.st1.ntp.br`, desvio **-1.542 ms**, incerteza **36,52 ms**; um dos servidores consultados expirou e houve resposta dos demais. O sinal/desvio pertencem ao relógio local. `ok=true` indica consulta bem-sucedida, não aprovação automática de todo o sistema. Nenhum relógio foi ajustado.
- Seis arquivos Python do runtime permanente idênticos por SHA-256 aos auditados; `pip check` aprovado no venv operacional.
- Cofre consultado em modo SQLite somente leitura às `15:39Z`: **quatro contatos, zero comprovantes, 63 tarefas**. Política em repouso continua `envioHabilitado=false`. Não há evidência de envio oficial nesta rodada; tarefas pendentes não autorizam recuperação de histórico.
- ACL Windows do cofre consultada: entradas herdadas para usuário proprietário e SYSTEM, sem concessão ampla a Everyone/Users observada. Não foi alterada a ACL.

## O que ainda impede liberar o envio

| Pendência | Evidência/impacto | Próximo passo |
|---|---|---|
| Histórico administrativo ARP e AFD misto incompletos | Persistência e extração atuais não abrangem toda a cadeia administrativa fiscal; validador mantém a cadeia mista bloqueada | Implementar registro prospectivo e extração auditáveis, preservando originais/NSRs/hashes; definir tratamento explícito do legado. Não preencher uma flag para simular conclusão. |
| Comprovante individual depende de AEJ/fechamento de jornada | Gate do processador exige tratamento e prontidão de todos os estabelecimentos; uma entrada ainda aberta pode ficar sem comprovante | Separar prontidão de emissão individual da exportação/tratamento de período, mantendo autenticação, assinatura, origem, integridade e controles aplicáveis. Testar jornada aberta, falha de outro estabelecimento, tardios e multiobra. |
| Dependência de um computador | Windows/login, WSL, internet, túnel, HTTPServer serial e SQLite local não comprovam alta disponibilidade | Definir operação, recuperação, backup/restauração e capacidade sob bloqueio/falha. Não interromper o serviço real para testar sem plano. |
| HLB, coletor físico e acesso individual de 48 h | Lógica e consultas existem, mas não há ensaio operacional completo | Validar aparelho, relógio/offline/reconexão e acesso após cada batida com a versão realmente destinada à publicação. |
| Cadastros e destinatários | CPF/empregador/modo legado precisam de tratamento; quatro contatos no cofre não demonstram cobertura de todos os telefones do ERP | Conferência RH dos dados originais e confirmação individual dos destinatários. Nenhum telefone/CPF foi corrigido automaticamente nesta rodada. |
| INPI e documentos oficiais | Pagamento apresentado não equivale a baixa, protocolo ou certificado; versão final e assinaturas ainda não fechadas | Conferir baixa da GRU já paga, concluir material/hash da versão final, DV oficial, protocolo/certificado e atestado/documentação técnica aplicável. Não pagar novamente nem assinar versão ainda em alteração. |

A correção local `a770478c` elimina a divergência de prontidão AEJ entre auditoria e exportação. **Não resolve o acoplamento da emissão individual ao tratamento AEJ**, não completa ARP/AFD e não está publicada. A distinção continua necessária mesmo com todos os testes aprovados.

## Comandos e evidências

No checkout candidato, com credenciais de teste isoladas dos ambientes reais:

```powershell
$env:PONTO_INTEGRACAO_PYTHON='C:/dev/inpi-repp-python-local/Scripts/python.exe'
node node_modules/vitest/vitest.mjs run --maxWorkers=2 --reporter=json --outputFile=C:/Users/hygor/.codex/private-config/ponto-debug-etapas-20261106/vitest-completo.json
C:/dev/inpi-repp-python-local/Scripts/python.exe -m unittest discover -s scripts/ponto-assinatura -p 'test_*.py'
node node_modules/@playwright/test/cli.js test --config playwright.duas-batidas.config.mjs --reporter=line
node scripts/audit-import-cycles.mjs
npm run lint
npm run typecheck
node node_modules/vite/bin/vite.js build --outDir C:/dev/ponto-rh-aceite-20261105/output/debug-etapas-20261106/bundle
npm audit --omit=dev --json
```

Runners PG privados: `postgres-isolado.py`, `postgres-adicional.py`; evidências `postgres-ambiente.json`, `postgres-adicional-ambiente.json`, `postgres-acl.json` e logs correspondentes. Demais evidências: `diagnosticos-adicionais.log`, `python-35.log`, `pdf-assinatura.json`, `pdf-layout.json`, `android-artefato.json`, `producao-metadados.json`, `producao-prontidao.json`, `https.json`, `hora-local.json`, `runtime-cofre.json`, `playwright.log`, `lint.log`, `types.log`, `build.log`, `npm-audit.json` no diretório privado.

O ensaio cadastro → ponto → ocorrência → quinzena → aprovação → pagamento fictício → conciliação → custo continua **pendente**. A aprovação das suítes e a execução de testes isolados de DRE/orçamento não substituem esse fluxo persistido nem comprovam D01/multiobra financeiro. O acompanhamento K1-10 não foi encerrado por esta auditoria.

## Referências consultadas

- [MTE — REP e documentação oficial](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/rep).
- [Portaria 671 compilada](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/legislacao/portarias-1/portarias-vigentes-3/PDFPortarian671de8denovembrode2021compilada13.05.2025.pdf).
- [Guia INPI — programas de computador](https://www.gov.br/inpi/pt-br/servicos/programas-de-computador/guia-basico).
- [Supabase — proteção da API, grants e RLS](https://supabase.com/docs/guides/api/securing-your-api).
- [pyHanko — validação de assinaturas e confiança](https://docs.pyhanko.eu/en/latest/cli-guide/validation.html).

Critérios legais/documentais e evidências técnicas foram tratados separadamente. Registro do programa, conformidade do REP e entrega por WhatsApp são verificações distintas; aprovação dos testes locais não equivale à aprovação das três.
