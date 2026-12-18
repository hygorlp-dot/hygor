# D5B — aceite local do PDF de orçamento aprovado

**Piloto concluído localmente em 01/12/2026.** As duas rodadas usaram cópias isoladas da revisão-base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e` com as alterações locais, PostgreSQL local e dados sintéticos. A consolidação conferiu 46 links dos relatórios, as saídas das execuções e os hashes. Os seis arquivos do manifesto final coincidem com o checkout. Quatro arquivos do primeiro manifesto têm alterações da segunda rodada. As execuções foram reaproveitadas.

| Rodada | Resultado | Evidências |
| --- | --- | --- |
| Prévia do aprovado | 103 testes direcionados, `validate:local`, quatro jornadas e leitura de quatro PDFs A4. | [Relatório do piloto](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-pdf-20261201/RELATORIO-D5B-PDF-20261201.md) |
| Contraste e configuração | 104 testes direcionados em oito arquivos, `validate:local`, quatro jornadas e leitura de quatro PDFs A4. As rodadas têm testes em comum. | [Relatório da revalidação](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/RELATORIO-D5B-INTERFACE-20261201.md) · [ECC](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/ecc.log) · [Validação local](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/validate.log) · [Hashes](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/hashes.json) |

## PDF aprovado

O aprovado **V1** da obra Alfa exibiu **R$ 67,20**, o item da versão aberta e o aviso de data-base ausente. A prévia abriu com o aviso visível antes da configuração. O rascunho **V2** da mesma obra exibiu **R$ 806,40** e **07/2026** em sua própria prévia. Os arquivos do aprovado preservaram os dados da V1. Empresa, cliente e local vieram dos cadastros autorizados. Na amostra, outra obra ficou fora da consulta e o acesso à segunda empresa foi recusado. [PDF A4 aprovado](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/marcell-1440-1f-aprovado.pdf) · [Leitura dos quatro PDFs](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/verify-pdf.log) · [Roteiro](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/pilot.mjs)

## UI/UX em Preciso e Noite

A marca oficial ganhou fundo claro na prévia de identidade, com contraste medido de **17,3:1** entre o traço dominante e o fundo. Em 390 × 780 px, os cinco botões de configuração permaneceram visíveis e acionáveis antes e depois da rolagem dos campos. A 1440 px, apareceram em uma linha. Cancelar a janela de identidade devolveu o foco ao acionador. O papel permaneceu claro nos dois temas. A ajuda e o manual foram atualizados.

| Tema | Desktop | Celular |
| --- | --- | --- |
| Preciso | [Identidade](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/marcell-1440-1f-identidade.png) · [Configuração](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/marcell-1440-1f-configurar.png) | [Identidade](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/marcell-390-3f-identidade.png) · [Configuração](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/marcell-390-3f-configurar.png) |
| Noite | [Identidade](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/noite-1440-2f-identidade.png) · [Configuração](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/noite-1440-2f-configurar.png) | [Identidade](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/noite-390-4f-identidade.png) · [Configuração](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/noite-390-4f-configurar.png) |

A pista de rolagem dos campos pode passar despercebida quando o sistema oculta a barra. O aceite cobre Chromium, PDF A4 de uma página e os controles exercitados. Impressora física, documento multipágina e auditoria completa de acessibilidade ficaram fora da amostra.

## DRE e caixa

Cancelar, abrir a prévia e gerar o PDF preservaram os dois orçamentos, a referência de controle, as revisões, a outra empresa e a auditoria. A comparação antes e depois manteve **R$ 1.000,00 de receita e R$ 800,00 de custo no DRE** e **R$ 400,00 em entradas e R$ 200,00 em saídas no caixa**. [Jornada Noite no celular](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/browser-4.log) · [Encerramento do PostgreSQL](C:/Users/hygor/AppData/Local/Temp/marcell-d5b-interface-20261201/evidence/pg-stop.log)

## Primeiro piloto da D6

**Diário de Obra (RDO) no celular, com foto e legenda em um rascunho.** Abrir uma única obra sintética autorizada, registrar uma atividade, adicionar uma imagem de teste pelo controle **Usar câmera**, preencher a legenda, aguardar a confirmação de salvamento e reabrir o diário após uma interrupção. Reaproveitar o [fluxo web existente](../src/domains/obras/components/DiarioObraView.jsx) e simular o armazenamento de fotos localmente.

- Conferir que atividade, foto e legenda voltam no mesmo diário, sem duplicação após nova tentativa. Simular uma falha no envio e conferir a recuperação. Verificar se o PDF existente reúne atividade e foto com a legenda.
- Revisar teclado, toque, estado de salvamento e retorno ao rascunho em Preciso e Noite, com emulação e conferência em aparelho quando disponível.
- Usar uma segunda obra como controle de isolamento. Comparar DRE e caixa antes e depois, pois o rascunho é evidência operacional. Manter a conclusão e a revisão do diário fora deste primeiro recorte.

**D2 segue aguardando a Contabilidade.** Tudo ficou local, sem publicação.
