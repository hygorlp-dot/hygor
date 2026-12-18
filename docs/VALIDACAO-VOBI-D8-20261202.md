# D8 — integração local da prévia do extrato · 02/12/2026

**Primeiro piloto integrado ao checkout de trabalho.** Revisão-base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`. Uma cópia isolada do estado atual recebeu apenas os ajustes validados de retentativa e datas, a atualização da ajuda e a geração do manual. Após a validação, os quatro arquivos foram integrados com hashes iguais aos dos arquivos testados. Os demais arquivos conferidos conservaram os hashes do início da rodada. [Plano](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/plan.json) · [Hashes da integração](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/integrated-hashes.json) · [Diff incremental](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/diff-integrado.txt) · [Piloto anterior](../../../Users/hygor/AppData/Local/Temp/marcell-d8-datas-20261201/RELATORIO-D8-DATAS-20261201.md)

## Importação, repetição e empresa

O provedor simulado entregou o mesmo extrato depois de um 503. O navegador repassou o arquivo à prévia existente, com a conta da empresa Alfa selecionada. O roteiro simulou outro 503 entre a gravação no PostgreSQL local e a resposta ao navegador. **Tentar novamente** reutilizou o mesmo comando. A API confirmou a operação de forma idempotente e manteve **um extrato, dois movimentos pendentes e um evento de auditoria**. A reentrega indicou zero movimentos novos. Leitura e escrita entre empresas foram recusadas, a empresa Beta permaneceu intacta e o papel sem permissão recebeu 403. [Extrato sintético](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/extrato-d8.ofx) · [Roteiro](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/pilot.mjs) · [Resultado](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/browser-4f.log)

## DRE, caixa e UI/UX

Nas quatro jornadas, a projeção do DRE preservou o resultado da amostra, com receita de **R$ 1.000,00** e custo de **R$ 800,00**. O caixa manteve **R$ 400,00 em entradas** e **R$ 200,00 em saídas**. Os movimentos permaneceram pendentes de revisão.

A prévia exibiu período e movimentos em dia/mês/ano, com cada data inteira a 390 px e as datas ISO preservadas na gravação. As quatro combinações de tema e largura preservaram a ação de retentativa. As duas avaliações independentes confirmaram a legibilidade. Os oito pares de capturas da prévia e da falha coincidiram com o piloto anterior. [Preciso 1440](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/marcell-1440-1f-previa.png) · [Noite 1440](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/noite-1440-2f-previa.png) · [Preciso 390](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/marcell-390-3f-previa.png) · [Noite 390](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/noite-390-4f-previa.png) · [Retentativa em Noite](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/noite-390-4f-falha-confirmacao.png)

## Verificações

- ECC com **109 testes direcionados em dez arquivos**, quatro jornadas de navegador e `npm run validate:local` aprovados. A análise do Impeccable teve zero ocorrências nos dois componentes. [Testes](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/ecc.log) · [Validação local](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/validate.log) · [Detector](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/impeccable.json)
- `npm run quality:bundle` aprovado. O JS/CSS passou de **1.890.151** para **1.890.563 bytes gzip**, com **765 bytes de folga** sobre o teto de 1.891.328. [Antes](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/baseline/checkout/bundle-metrics.json) · [Depois](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/checkout/bundle-metrics.json)
- O piloto usou Chromium, OFX sintético e PostgreSQL local descartável. Conexão real, coleta automática, conciliação posterior e testes com dispositivo físico ou leitor de tela ficaram fora deste aceite. [Encerramento do PostgreSQL](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/pg-stop.log)

**D2 aguarda a Contabilidade.** Tudo ficou local, sem publicação.


## Alterações concorrentes

Após a integração, a conferência detectou alterações locais concorrentes na API e nas telas do memorial do DRE, incluindo a navegação do memorial para a Conciliação. Essas alterações foram preservadas. Os resultados acima correspondem ao snapshot anterior a elas. Os quatro arquivos da D8 continuam com os mesmos hashes da cópia validada. [Comparação após integrar](../../../Users/hygor/AppData/Local/Temp/marcell-d8-integracao-20261202/evidence/changes-after-integration.json)
