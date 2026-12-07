# D6 — aceite local do Diário de Obra no celular

**Primeiro piloto concluído localmente em 01/12/2026.** As duas rodadas usaram cópias isoladas da revisão-base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`, PostgreSQL local, dados sintéticos, autenticação simulada e armazenamento de fotos simulado. A consolidação conferiu 46 links dos relatórios, resultados e hashes. Os cinco arquivos do manifesto final coincidem com o checkout atual. Três arquivos do primeiro manifesto receberam as correções posteriores. As execuções foram reaproveitadas.

| Rodada | Resultado | Evidências |
| --- | --- | --- |
| Rascunho, foto e retomada | 175 testes direcionados, `validate:local`, quatro jornadas e leitura de quatro PDFs. | [Relatório do primeiro piloto](C:/Users/hygor/AppData/Local/Temp/marcell-d6-rdo-20261201/RELATORIO-D6-RDO-20261201.md) |
| Legenda e rodapé | 175 testes direcionados em nove arquivos, `validate:local`, quatro jornadas e conferência de todas as páginas dos PDFs. As duas rodadas têm testes em comum. | [Relatório da revalidação](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/RELATORIO-D6-LEGENDA-PDF-20261201.md) · [ECC](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/ecc-final.log) · [Validação local](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/validate-final.log) · [Hashes](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/hashes-final.json) |

## Retomada sem duplicação

O roteiro simulou a perda da resposta após o armazenamento receber a foto e, depois, a perda da confirmação após a API gravar o vínculo. As duas solicitações de upload usaram o mesmo nome e deixaram **um arquivo e um vínculo de foto**. Ao repetir a confirmação, a API reconheceu o mesmo comando. Depois de salvar, recarregar e autenticar novamente, o mesmo diário permaneceu em preparação com o relato, a foto e a legenda. A outra obra e a outra empresa ficaram preservadas. [Roteiro final](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/pilot-final.mjs) · [Falha em Noite no celular](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/noite-390-4e-falha-envio.png) · [Log da retomada](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/final-4.log)

A nova tentativa reaproveita a foto selecionada enquanto o editor está aberto. A recarga e a nova autenticação foram verificadas após a confirmação do salvamento.

## Legenda e PDF em Preciso e Noite

A configuração final usa uma coluna no celular. A legenda longa coube por inteiro em cinco linhas a 390 px, sem rolagem interna no campo. A interface foi conferida também a 1440 px. Os quatro PDFs de duas páginas preservaram a foto, a legenda integral, o relato e a obra. **Rascunho / não concluído** apareceu no rodapé das oito páginas, inclusive nas folhas com a foto. A ajuda e o manual foram atualizados. [Rodapés anteriores](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/pdf-baseline.log) · [Conferência dos rodapés finais](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/pdf-final-wide.log)

| Tema | Desktop | Celular |
| --- | --- | --- |
| Preciso | [Retomada](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/marcell-1440-1e-retomada.png) · [PDF](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/marcell-1440-1e-rascunho.pdf) | [Retomada](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/marcell-390-3e-retomada.png) · [PDF](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/marcell-390-3e-rascunho.pdf) |
| Noite | [Retomada](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/noite-1440-2e-retomada.png) · [PDF](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/noite-1440-2e-rascunho.pdf) | [Retomada](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/noite-390-4e-retomada.png) · [PDF](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/noite-390-4e-rascunho.pdf) |

A rodada cobriu Chromium emulado e PDFs de rascunho. Aparelho, câmera e impressora físicos, OneDrive real e PDFs de diários concluídos ou cancelados ficaram fora da amostra.

## DRE e caixa

Na comparação antes e depois, a receita ficou em **R$ 1.000,00** e o custo em **R$ 800,00** no DRE. No caixa, as entradas ficaram em **R$ 400,00** e as saídas em **R$ 200,00**. As duas rodadas registraram o encerramento do PostgreSQL local. [Log com os valores](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/final-4.log) · [Encerramento](C:/Users/hygor/AppData/Local/Temp/marcell-d6-legenda-pdf-20261201/evidence/pg-stop-final.log)

## Primeiro piloto da D7

**Uma sugestão revisável de pendência no Diário de Obra.** Reaproveitar **Reflexão técnica por IA** em um único rascunho, com relato, uma foto e legenda sintéticos. Simular a resposta do provedor e mostrar a pendência sugerida ao lado da evidência que a sustenta. Se a origem não sustentar a afirmação, deixar o item para conferência. [Fluxo existente](../src/domains/obras/components/DiarioObraView.jsx#L434)

- Conferir edição, rejeição, falha simulada e aplicação explícita de uma única pendência. A proposta deve preservar o conteúdo manual e o estado de revisão até a decisão do operador.
- Conferir papel, empresa, obra, versão do diário e repetição da confirmação. Comparar registros, DRE e caixa antes e depois. A aplicação deve se limitar ao texto da pendência.
- Revisar estados de espera, revisão e confirmação em Preciso e Noite, no celular e no desktop. Usar mocks locais.

**D2 segue aguardando a Contabilidade.** Tudo ficou local, sem publicação.
