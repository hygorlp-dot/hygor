# D7 — aceite local da pendência revisável no Diário de Obra

**Primeiro piloto concluído em 01/12/2026.** As três rodadas usaram cópias isoladas da base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`, PostgreSQL local descartável, dados sintéticos, autenticação simulada e respostas simuladas da IA. Na consolidação, os oito arquivos de implementação, teste, estilo e documentação da D7 tiveram SHA-256 idêntico no checkout de trabalho e na cópia final. Foram conferidos os 63 links dos três relatórios, os códigos de saída e os logs finais. A consolidação reutilizou as execuções. [Manifesto da última rodada](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/hashes.json)

| Rodada | Evidência |
| --- | --- |
| Proposta rastreável, edição, rejeição e aplicação explícita | [Relatório do piloto](../../../Users/hygor/AppData/Local/Temp/marcell-d7-rdo-20261201/RELATORIO-D7-RDO-20261201.md) |
| Orientação para quebra de linha e navegação sem sobreposição | [Relatório dos ajustes](../../../Users/hygor/AppData/Local/Temp/marcell-d7-ui-20261201/RELATORIO-D7-AJUSTES-20261201.md) |
| Orientação para campo vazio ou preenchido apenas com espaços | [Relatório da revalidação](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/RELATORIO-D7-PENDENCIA-VAZIA-20261201.md) |

## Pendência com evidência e aplicação explícita

A IA simulada propôs uma pendência citando “Placa solta no acesso sul”. O roteiro mostrou o trecho, editou e rejeitou uma proposta e, após gerar outra, aplicou explicitamente “Conferir a fixação da placa do acesso sul”. Falha simulada do provedor, citação inexistente, edição e rejeição preservaram o rascunho antes da aplicação. A aplicação preservou a pendência manual, a ocorrência, a revisão técnica e o estado em preparação. A API registrou uma operação com um evento de auditoria. A repetição foi idempotente. A versão desatualizada e o acesso indevido foram recusados, e os controles de outra obra e empresa permaneceram iguais. A evidência de legenda foi exercitada em teste direcionado. A evidência do relato foi exercitada no navegador. [Roteiro final](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/pilot-verified.mjs) · [Log final em Noite a 390 px](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/browser-4c.log)

## UI/UX em Preciso e Noite

A faixa de etapas acompanha a rolagem, e os cinco atalhos deixam o destino visível. A quebra de linha e o campo vazio exibem orientações específicas ligadas ao campo. Corrigir o texto limpa o aviso e permite aplicar a pendência, quando o rascunho permanece apto. A ajuda e o manual explicam os dois casos. A revisão com Impeccable conferiu a visibilidade da orientação, o foco e a recuperação nos dois temas. [Ajuda no manual](MANUAL_DO_APP.md#diário-de-obra) · [Linha de base do campo vazio](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/marcell-1440-1d-vazio-sem-orientacao.png)

| Tema e largura | Aviso de campo vazio | Aplicação confirmada |
| --- | --- | --- |
| Preciso 1440 px | [Captura](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/marcell-1440-1c-vazio.png) | [Captura](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/marcell-1440-1c-aplicada.png) |
| Noite 1440 px | [Captura](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/noite-1440-2c-vazio.png) | [Captura](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/noite-1440-2c-aplicada.png) |
| Preciso 390 px | [Captura](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/marcell-390-3c-vazio.png) | [Captura](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/marcell-390-3c-aplicada.png) |
| Noite 390 px | [Captura](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/noite-390-4c-vazio.png) | [Captura](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/noite-390-4c-aplicada.png) |

## DRE, caixa e verificações

Em todas as jornadas finais, antes e depois da aplicação, o DRE manteve **R$ 1.000,00 de receita e R$ 800,00 de custo**. O caixa manteve **R$ 400,00 em entradas e R$ 200,00 em saídas**. O roteiro também comparou a projeção do DRE integralmente. [Log financeiro](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/browser-4c.log)

A rodada final aprovou **171 testes direcionados em nove arquivos**, quatro jornadas de navegador e `npm run validate:local`. Os testes das três rodadas se sobrepõem. A validação financeira cobre a amostra sintética. A revisão de interface cobre Chromium em desktop e celular emulado. Provedor real, leitor de tela e dispositivo físico ficaram fora do recorte. As três rodadas registraram o encerramento do PostgreSQL. [ECC](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/ecc.log) · [Validação local](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/validate.log) · [Encerramento](../../../Users/hygor/AppData/Local/Temp/marcell-d7-vazio-20261201/evidence/pg-stop.log)

## Próximo piloto proposto da D8

**Receber um extrato bancário de um provedor simulado e encaminhá-lo à Conciliação.** Reaproveitar o fluxo de OFX da D3, com uma empresa, uma conta e um extrato sintético. Ensaiar entrega, repetição após falha e recusa de outra empresa. O aceite é receber uma única cópia do extrato, manter DRE e caixa iguais durante a importação, preservar a decisão explícita de conciliar e mostrar os estados de importação e retentativa em Preciso e Noite. A escolha desse recorte reaproveita as evidências de conciliação sem retenções já disponíveis. Qualquer conexão real depende de definição de escopo, provedor, custo e autorização própria. [Evidências da D3](VALIDACAO-VOBI-D3-20261201.md#verificação-com-postgresql) · [Roadmap](ROADMAP-ATUALIZACOES-VOBI-20261113.md#d8--integrações-externas-como-projetos-separados)

**D2 segue aguardando a Contabilidade.** Consolidação documental local, sem publicação.

