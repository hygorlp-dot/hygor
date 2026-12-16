# Prontidão AEJ — correção e limite arquitetural

## Falha reproduzida

A auditoria verificava somente a presença de `config.tratamento`. Por isso, a conferência real do RH podia gerar AEJ estruturalmente válido pela exportação e continuar pendente na prontidão. Inversamente, um objeto vazio de configuração podia ser considerado suficiente. Dois testes novos falharam antes da correção.

## Correção local

Auditoria e exportação passam a usar `gerarAejDoSnapshot`, com geração real e validação estrutural do mesmo leiaute. A conferência do RH é adaptada sem gravação quando não há tratamento configurado. Configuração inválida não é ignorada para tentar outra fonte. Cadastro, referências, preservação das originais, motivos e demais validações do gerador continuam exigidos. Erros permanecem como pendência AEJ com o código da causa.

Na exportação, o período solicitado limita a avaliação. No diagnóstico sem período, a avaliação abrange as datas das batidas e dos lançamentos disponíveis no snapshot; não significa aprovação de períodos futuros. Jornada aberta, ausência de conferência ou exceção não suportada permanece pendente. O escopo recebido de dadosPonto ainda exige atenção em cenários de múltiplos estabelecimentos: não foi implementada uma nova atribuição histórica de lançamentos nesta correção.

Não se alteraram flags privadas, INPI, atestado, integridade, assinatura, histórico administrativo, serviços ou produção.

## Acoplamento comprovante / AEJ — histórico e situação atual

Na análise inicial, `scripts/ponto-assinatura/processador.py`, função `prontidao_liberada`, exigia todos os itens, incluindo AEJ. Isso condicionava o comprovante individual à disponibilidade de tratamento da jornada; uma entrada sem saída ou revisão posterior podia impedir a emissão.

A [FAQ do MTE, item 40](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP) exige disponibilização do comprovante após cada marcação e consulta às últimas 48 horas. Portanto, o fechamento posterior do AEJ não deve ser usado como evidência dessa disponibilidade.

A separação foi implementada posteriormente no contrato por documento: o servidor calcula `comprovantes.versao=1`, e o processador exige os dez requisitos específicos do comprovante, sem incluir AEJ. Registro/atestado, integridade, hash AFD, hora, armazenamento, acesso, coletor, assinatura e isolamento continuam exigidos. Os testes atuais de prontidão e de entrada com jornada aberta verificam essa separação, recusando certificado sintético como assinatura oficial. Não há liberação real de emissão com base nesse teste. A validação mais recente está em `PONTO-ACESSO-AFD-AEJ-VALIDACAO-20261106.md`.

## Validação

Quatro testes novos verificam conferência real válida, configuração vazia, PTRP inválido e conferência desatualizada. A regressão passou após a correção. Ajuda/manual revisados sem mudança de controles ou layout; não houve nova revisão visual da ajuda. Suíte fiscal: 125 testes aprovados em 10 arquivos, incluindo os oito ensaios integrados com worker HTTP real e certificado sintético. Evidência local: output/ponto-fiscal/ensaio-20261106/vitest-prontidao.json. Lint, design:check, manual:check, typecheck e git diff --check passaram; detector Impeccable sem ocorrências. Não foram repetidos os 759 testes amplos nem os testes PostgreSQL reais nesta rodada restrita.
