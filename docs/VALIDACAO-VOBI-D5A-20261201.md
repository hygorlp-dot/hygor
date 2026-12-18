# D5A — aceite local de versões de composições próprias

**Concluída localmente em 01/12/2026** no recorte de composição própria aplicada a um item em rascunho. Os dois ensaios partiram de `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e` com alterações locais e usaram cópias isoladas, PostgreSQL local, dados sintéticos e autenticação simulada. Nesta consolidação, foram conferidos os 39 links dos relatórios, os resultados e os hashes dos 10 arquivos do manifesto final no checkout atual. As suítes foram reaproveitadas.

| Rodada | Resultado | Evidência |
| --- | --- | --- |
| Aplicação da versão atual | 111 testes direcionados, `validate:local` e quatro cenários de navegador aprovados. | [Relatório do primeiro piloto](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-20261201/RELATORIO-D5A-PILOTO-20261201.md) |
| Seleção histórica | 114 testes direcionados em oito arquivos, `validate:local` e quatro cenários de navegador aprovados. Os testes das duas rodadas têm cobertura em comum. | [Relatório do histórico](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/RELATORIO-D5A-HISTORICO-20261201.md) · [Saída ECC](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/ecc-final.log) · [Validação local](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/validate-final.log) · [Hashes](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/hashes.json) |

## Versão histórica e preservação do aprovado

A edição da biblioteca arquivou a versão de R$ 30,00 por unidade e deixou a nova versão de R$ 40,00 como atual. O operador comparou as duas no seletor e confirmou a histórica. O custo unitário do item em rascunho passou de R$ 20,00 para R$ 30,00. Com quantidade 3, o custo sem BDI passou de R$ 60,00 para R$ 90,00. A Curva ABC dos dois itens totalizou R$ 150,00 e manteve o custo gravado do auxiliar histórico.

A gravação preservou o orçamento aprovado, a referência de controle ativa, os demais itens e rascunhos, a biblioteca após sua edição e a outra empresa. A API recusou aplicação no aprovado e acesso fora do escopo exercitado. Repetir a aplicação preservou o estado e manteve um único evento de auditoria. [Roteiro e asserções](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/pilot-final.mjs) · [Log de execução](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/final-1.log)

## DRE e caixa

| Medida sintética | Antes da edição | Após arquivar | Após aplicar |
| --- | ---: | ---: | ---: |
| Receita no DRE | R$ 1.000,00 | R$ 1.000,00 | R$ 1.000,00 |
| Custo no DRE | R$ 800,00 | R$ 800,00 | R$ 800,00 |
| Entradas de caixa | R$ 400,00 | R$ 400,00 | R$ 400,00 |
| Saídas de caixa | R$ 200,00 | R$ 200,00 | R$ 200,00 |

Mudou a previsão do item em rascunho. A projeção do DRE realizado e o fluxo de caixa foram comparados nas três etapas. [Roteiro financeiro](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/pilot-final.mjs)

## Interface e limites do aceite

A confirmação mostrou destino, preços, quantidade e versão. A ação ficou desabilitada até a seleção da versão e o foco voltou ao menu do item após a aplicação. As quatro combinações de tema e largura passaram sem rolagem horizontal na confirmação. A ajuda contextual e o manual orientam a escolha. [Preciso 1440](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/marcell-1440-1j-confirmacao.png) · [Preciso 390](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/marcell-390-3j-confirmacao.png) · [Noite 1440](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/noite-1440-2j-confirmacao.png) · [Noite 390](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/noite-390-4j-confirmacao.png)

A crítica registrou 28/40 no diálogo, sem linha de base comparável. Em caso de renomeação, o seletor da composição mostra o nome atual e a prévia mostra o nome arquivado. Históricos extensos, contraste medido e uso em aparelho físico ficaram fora da amostra. O histórico é registrado conforme as edições são salvas e depende de a composição continuar disponível na biblioteca. Os bancos locais foram encerrados e os artefatos foram preservados. [Crítica e limites](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/RELATORIO-D5A-HISTORICO-20261201.md#revisão-de-interface) · [Encerramento](C:/Users/hygor/AppData/Local/Temp/marcell-d5a-historico-20261201/evidence/pg-stop.log)

## Primeiro piloto da D5B

**Prévia local do PDF de um orçamento aprovado de uma única obra.** Reutilizar o [exportador de orçamento existente](../src/domains/orcamentos/components/OrcamentoView.jsx#L3224). Inventariar a origem de empresa, obra, versão aprovada, data-base, itens, totais e logomarca. Usar um rascunho da mesma obra com valores diferentes e um campo ausente para testar a identificação da origem e a orientação de conferência.

- Confirmar que prévia, cancelamento e impressão local preservam o orçamento, a referência de controle, o DRE e o caixa. Conferir escopo de empresa e obra.
- Conferir versão, data-base, valores e tratamento do campo ausente na prévia. Validar Preciso e Noite a 390 e 1440 px, com impressão clara.
- Usar dados sintéticos e manter a restrição de emissão de Contratos. O piloto fica limitado à consulta e impressão local.

**D2 aguarda a Contabilidade** para definir o tratamento, o recolhimento e o estorno das retenções. Tudo local, sem publicação.
