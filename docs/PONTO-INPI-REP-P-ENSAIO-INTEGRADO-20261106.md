# Ensaio integrado local REP-P — 06/11/2026

Checkout: `C:/dev/inpi-repp-integrado-20261106`. Branch: `codex/inpi-repp-integrado-20261106`. Base: candidato `04bcd0180414eb47e9be626076775b8efe838d49`, importado do repositório local do RH. A preparação anterior e seu material congelado não foram sobrescritos.

## Resultado

**732 testes JavaScript passaram**, incluindo oito cenários integrados novos e nove testes do material técnico; cinco testes de Postgres real ficaram ignorados nesta execução sem `PONTO_PG_URL`. Há evidência anterior separada de execução desses cinco casos; não foi somada ao total desta rodada. Também passaram **35 testes Python e seis testes de navegador** em desktop/celular, além de lint e typecheck.

Não houve custo, push, PR, publicação, protocolo, assinatura real ou envio a pessoas. Nenhum serviço permanente, APK18, APK19 existente, batida ou pagamento real foi alterado.

## O que foi integrado

`registrarBatida` e fila/sincronização do coletor → tratador do servidor → migrations/funções reais da ARP em PGlite → extração/auditoria → conferência e comando automático do ponto → AFD/AEJ → cliente HTTP Node → worker Python real em loopback → renderização/assinatura com CA efêmera de teste e verificação de bloqueios.

O teste cria aparelho e estabelecimento sintéticos em banco local, sem pareamento remoto. Relógio, identidade e captura offline são controlados pela fixture; não são biometria ou HLB física. A chamada coletor/servidor usa o tratador real em processo; o trecho Node/worker usa HTTP real. O armazém do coletor é o adaptador de teste em memória. A conferência usa as funções reais, mas a grade RH do cenário permanece em memória; não é ensaio de persistência de todo o ERP.

| Cenário | Evidência obtida |
|---|---|
| Sexta-feira, duas batidas | Entrada 07:00:17 e saída 16:00:23 preservadas; cálculo contratual por minuto de 480 minutos; duas originais com NSR 1/2; intervalo do AEJ O/P/P/O sem criar batidas de almoço. |
| Integração automática | Comando real conserva `eventIds`, intervalos previstos, pagamentos sintéticos intactos e idempotência; resultado alimenta AEJ estruturalmente válido. |
| Assinatura e cofre | AFD recebe CAdES sintético; PDF é renderizado e assinado/verificado por PAdES sintético. `icpBrasil=false`; emissão oficial e gravação no cofre são recusadas. Não há “documento oficial” de teste. |
| Multiobra e evento tardio | Obra A/B preservadas em cada original e revisão explícita; retentativa mantém NSR. Nova batida antiga recebe NSR 3 na chegada e invalida a conferência anterior, sem alterar hashes das duas originais. Não valida rateio financeiro. |
| Restauração | Dump/restauração de PGlite conserva eventos, NSR, hashes e bytes do AFD. Não comprova backup/restauração da infraestrutura operacional. |
| Legado | Batida sem indicador de modo mantém integridade, mas AFD continua bloqueado; nenhum modo online/offline retroativo é inventado. |
| Acesso HTTP | Autenticação de serviço obrigatória; token de uma empresa não serve para outra; rotação e revogação invalidam o token anterior. Cofre vazio porque a CA sintética não autoriza ingestão; não comprova entrega das últimas 48h. |
| Queda do worker | Encerramento real do processo de teste resulta em serviço indisponível, sem emissão ou modificação da ARP. |

O worker do ensaio é temporário, porta efêmera vinculada a `127.0.0.1`, token aleatório e certificado gerado apenas para teste. Não lê configuração privada de operação. O entrypoint de produção continua recusando modo sintético. Processo encerrado e temporários limpos ao finalizar a suíte.

## Correção local do material técnico

A seleção anterior omitia `config/ambiente.js`, plugins Android, `app.json`, `eas.json` e a configuração Expo do módulo de relógio. Um teste novo reproduziu a omissão (1 falha, 8 aprovados); após corrigir a seleção explícita, os nove passaram. JSONs genéricos de credenciais e `.env` continuam fora da seleção. O pacote é preparatório e amplo; a seleção definitiva REP-P/PTRP deve ser conciliada com o dossiê, conforme a revisão documental.

Os primeiros dois erros da suíte integrada eram da fixture: o texto `teste-local` excedia os oito caracteres permitidos para a versão PTRP. A fixture foi corrigida para `0.1.0`; a validação do leiaute não foi relaxada.

## Reprodução

Usar dependências locais do projeto e um venv de teste com `scripts/ponto-assinatura/requirements.txt`. A ausência de `PONTO_INTEGRACAO_PYTHON` faz o comando dedicado falhar, em vez de declarar sucesso com suíte ignorada.

```powershell
$env:PONTO_INTEGRACAO_PYTHON='C:/dev/inpi-repp-python-local/Scripts/python.exe'
npm run ponto:teste:integrado
npx vitest run apps/ponto-obra src/domains/ponto-eletronico server/ponto-eletronico server/attendance-biometric-sync.test.js server/attendance-review.test.js server/attendance-review-source.test.js server/attendance-review-transaction.test.js src/domains/ponto/timekeeping.test.js scripts/lib/material-inpi.test.js
npx playwright test --config playwright.duas-batidas.config.mjs
C:/dev/inpi-repp-python-local/Scripts/python.exe -m unittest discover -s scripts/ponto-assinatura -p "test_*.py"
npm run lint
npm run typecheck
```

Resultado JSON desta rodada: `output/ponto-fiscal/ensaio-20261106/vitest-integrado.json`. Capturas do navegador ficam em `test-results/`. São evidências sintéticas locais, sem dados de produção. O npm informou 13 vulnerabilidades (oito baixas e cinco moderadas); não foi aplicado upgrade incompatível ou `audit fix --force`.

Ajuda/manual revisados: nenhuma tela ou regra operacional foi alterada nesta rodada. A documentação operacional do candidato já incorporava as correções; manual/check passou com 116 guias/65 abas.

## Limites e continuidade

Ver [revisão documental](PONTO-INPI-REP-P-REVISAO-DOCUMENTAL-20261106.md). Não está concluído o aceite fiscal integral: documentos, histórico administrativo, exceções fiscais, aparelho físico e infraestrutura real permanecem pendentes. O APK19 existente aponta para produção, sem pareamento de homologação; nenhum teste sintético foi feito por esse APK. O ensaio RH → financeiro não integra esta entrega.
