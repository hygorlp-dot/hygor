# Validação local — INPI e REP-P

Executada em 05/11/2026, exclusivamente no checkout `C:/dev/inpi-repp-preparacao`, branch `codex/inpi-repp-preparacao`, base `63dc929`. Complementa a [matriz e o roteiro de aceite](PONTO-INPI-REP-P-PREPARACAO-LOCAL.md).

## Alterações desta sessão

- Congelamento do material passa a incluir migrações SQL e declarações de dependências npm/Python; registra tamanho em bytes, hashes individuais e SHA-512 do conjunto.
- Recusa links/junctions, caminhos externos e mudanças de conteúdo durante a leitura. Não sobrescreve diretório de saída existente.
- Verificador independente do checkout exige hash preservado separadamente e confere toda a estrutura e conteúdo. Recusa formato antigo, divergência, truncamento e bytes excedentes.
- Dependência `tzdata==2026.6` declarada no assinador para disponibilizar a base IANA em Windows. Nenhuma mudança na política de recorte, originais, envio ou assinatura.
- Matriz de requisitos, roteiro documental e nove ensaios físicos/de infraestrutura preparados. Não foram produzidas declarações falsas de conformidade ou assinaturas.

## Resultados

| Execução | Resultado e limite |
|---|---|
| `npx vitest run scripts/lib/material-inpi.test.js server/ponto-eletronico src/domains/ponto-eletronico apps/ponto-obra/src/logica` | 559 testes passaram; 5 ignorados, todos da concorrência ARP em Postgres real sem `PONTO_PG_URL`. A lógica local usa fixtures e PGlite. |
| `npx vitest run src/domains/ponto/timekeeping.test.js server/attendance-review.test.js server/attendance-review-source.test.js server/attendance-review-transaction.test.js` | 28 testes adicionais passaram, incluindo cálculo e tratamento/conferência. |
| `npx vitest run scripts/lib/material-inpi.test.js` após finalizar o inventário/formato | 8 testes passaram novamente; já incluídos na contagem de 559, não somar duas vezes. |
| `C:/dev/inpi-repp-python-local/Scripts/python.exe -m unittest discover -s scripts/ponto-assinatura -p "test_*.py"` | 35 testes passaram, incluindo criptografia sintética, cofre, segredos, recorte e serviço HTTP local. Não demonstra assinatura ICP-Brasil real. |
| `npm run lint` | Passou, incluindo limites financeiros, nomes, UI, design e sincronização do manual. 116 guias/65 abas. |
| `npm run typecheck` | Passou. |
| `node --check` nos três scripts de material/verificação | Passou. |
| `python -m pip check` no venv isolado | Sem dependências quebradas. |
| Geração e verificação do pacote final | 1.737 arquivos; SHA-512 abaixo conferido pelo verificador e por `Get-FileHash`. |
| CLI com hash de outro pacote | Recusa esperada, exit 1, `HASH_MATERIAL_DIVERGENTE`. |
| Nova geração sobre a mesma pasta | Recusa esperada, exit 1; material existente preservado. |
| `git diff --check` | Sem erros de espaços/conflitos. |

São 587 testes JavaScript distintos aprovados e 35 Python. Esta sessão não executou toda a suíte do ERP, não gerou novo APK, não realizou ensaio físico Android nem teste em Postgres remoto. Nenhuma publicação decorre desses resultados.

## Diagnóstico Python e reprodução

A primeira execução com o Python global falhou: faltavam `asn1crypto` e `reportlab`; a consulta direta `ZoneInfo('America/Bahia')` também falhou por ausência de `tzdata`. Nove testes de política/cofre recusavam casos válidos e dois módulos não eram importados. A [documentação oficial de zoneinfo](https://docs.python.org/3/library/zoneinfo.html) explica o uso da base IANA do sistema ou do pacote `tzdata`.

Foi criado **outro ambiente**, `C:/dev/inpi-repp-python-local`, e instaladas as dependências do requirements atualizado. Com isso, os 35 testes passaram sem modificar lógica de negócio. O venv permanente `C:/dev/tools/ponto-assinatura-venv`, o runtime privado e seus supervisores não foram alterados nem reiniciados. A falha do Python global não é apresentada como falha do serviço em produção.

```powershell
python -m venv C:/dev/inpi-repp-python-local
C:/dev/inpi-repp-python-local/Scripts/python.exe -m pip install -r scripts/ponto-assinatura/requirements.txt
C:/dev/inpi-repp-python-local/Scripts/python.exe -m unittest discover -s scripts/ponto-assinatura -p "test_*.py"
```

Não executar o processador ou carregar configuração privada para reproduzir os testes. Certificados dos testes são temporários e sintéticos. O aviso do pyHanko sobre informações de validação/revogação embutidas com busca desabilitada pertence a esse cenário de teste; não comprova revogação real.

## Material preservado

Pacote final preparatório: `C:/dev/inpi-repp-material-local-20261105-v2`.

Versão declarada: `63dc929-local-20261105-v2`. Manifesto formato 2, com alterações locais explicitamente indicadas. Os arquivos de documentação não integram o material binário; este relatório registra o hash externamente ao pacote.

SHA-512 de `material-tecnico.bin`:

```text
28eb8b62831ee195049b9471c37f4e3209e74f092d48e427b438d5e2d4e114b431c573a9bd7c6631cee97f880d36e3b13eb661e0b24355182e342f9294e66aa8
```

```powershell
npm run ponto:inpi:verificar -- --diretorio C:/dev/inpi-repp-material-local-20261105-v2 --sha512 28eb8b62831ee195049b9471c37f4e3209e74f092d48e427b438d5e2d4e114b431c573a9bd7c6631cee97f880d36e3b13eb661e0b24355182e342f9294e66aa8
```

O pacote anterior `C:/dev/inpi-repp-material-local-20261105` foi uma execução intermediária e permanece preservado. Ele não inclui a seleção final de manifests/requirements e não é o candidato desta entrega. Nenhum dos dois substitui o material definitivo do pedido conduzido pelo responsável no outro chat.

## Pendências que permanecem

- Conferência de titularidade, material definitivo, documentos assinados e certificado INPI no dossiê responsável; esta sessão não protocolou ou pagou nada.
- Atestado real dos responsáveis e evidências de HLB, retenção/restauração, acesso do trabalhador e coletor físico, conforme matriz.
- Tratamento fiscal das duas batidas/intervalo e dados legados: evolução em outra sessão, sem incorporar alterações concorrentes não verificadas nesta base.
- Ensaio integrado de infraestrutura e instalação/atualização do candidato Android. A lacuna de concorrência Postgres foi resolvida pela execução complementar abaixo. Resultados RC1/APK18 não suprem os demais ensaios.

As barreiras de emissão oficial continuam vigentes. Nada foi marcado artificialmente como conforme, e nenhum dado original, pagamento, APK18 ou serviço de produção foi alterado por esta preparação.

## Evidência complementar K1-10 — Postgres local

Conferidos o JSON e o log fornecidos pelo chat K1-10. Em 05/11/2026, às **20:09:51 em America/Bahia** (23:09:51Z), os cinco testes de `server/ponto-eletronico/arp/arp-concorrencia.pg.test.js` passaram, com exit 0. O log identifica este checkout, `C:/dev/inpi-repp-preparacao`, como diretório da execução. A execução foi conduzida pelo outro chat; esta sessão verificou os arquivos de evidência, sem repetir o ensaio.

Ambiente informado: PostgreSQL 17 dedicado e descartável, loopback na porta 15439, armazenamento tmpfs e imagem já disponível. O JSON registra ausência de acesso à produção, serviços permanentes inalterados e container interrompido. A remoção do container foi informada pelo chat executor.

Evidências locais, mantidas fora do repositório:

- `C:/Users/hygor/.codex/private-config/ponto-k110-local/resultado-arp-postgres.json`
- `C:/Users/hygor/.codex/private-config/ponto-k110-local/arp-postgres-testes.log`

O resultado complementa os 587 testes JavaScript anteriores: **592 testes JavaScript distintos aprovados**, além dos 35 Python. Os cinco inicialmente ignorados agora possuem execução comprovada. Isso resolve a lacuna de concorrência PostgreSQL; não conclui o ensaio integrado, a validação física do Android ou os requisitos formais do INPI/REP-P. O material congelado e seu SHA-512 permanecem os mesmos, pois esta atualização altera apenas documentação.
