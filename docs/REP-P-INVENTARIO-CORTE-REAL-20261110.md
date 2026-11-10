# Inventário atual e preparação do corte real — 10/11/2026

Consulta de produção exclusivamente por SELECT, às 16:49:55 e 17:00:51 (Bahia). Os cinco eventos recebidos entre as leituras são **batidas reais**, não fixtures. Nenhuma sincronização foi acionada por esta análise. Os testes usam outro banco, descartável e sintético.

| Obra / cadastro | Estado | Sequência aceita na segunda leitura | Fila no celular |
| --- | --- | ---: | --- |
| B2-04 / Teste2 | Ativo | 48 (era 43) | Não conferida |
| B2-04 / Piloto | Ativo | 38 | Não conferida |
| P1-08 / Hygor | Revogado | 2 | Não conferida |
| W1-22 / Hygor | Ativo, sem estabelecimento | 0 | Não conferida; fora do recorte B2-04/P1-08 |

São quatro **cadastros**, sem comprovação de quatro aparelhos físicos. As versões declaradas no servidor não identificam com certeza o binário atualmente instalado. Não houve inspeção física, ADB ou alteração de APK.

O usuário informou “não conferido” sobre as filas. Quantidade pendente, sequência e hash atuais de cada celular permanecem `null`; sequência aceita não substitui leitura da fila. O cadastro revogado exige esclarecimento específico, sem reativação automática.

## Topos fiscais observados

- B2-04: NSR 81 na primeira leitura, **86** na segunda; 86 registros. Cabeça fiscal `9d9595aa55b806e356d0e151cb80c2b91956361f18804774f8b040228d738d68`.
- P1-08: NSR **2**, dois registros; cabeça `bf403c7ee876fd9325d59bab8b826f8414f92eb21b6f90c989e9ed410ea0711e`.
- Destino MARCELL, CNPJ 69.946.654/0001-09: **não instalado** no inventário consultado. Não existe topo operacional MARCELL confirmado; não representá-lo como NSR zero.
- `ponto_fiscal_administrativos`: ausente no ambiente consultado. Preparação local não instala essa estrutura em produção.

Na primeira leitura, os 83 registros apresentaram encadeamento anterior e continuidade de NSR sem divergências. Isso não é recálculo de todos os hashes nem certificação fiscal. Na segunda, foram conferidas as cabeças recebidas; os cinco novos eventos não foram reinterpretados ou modificados.

## Plano local preparado

Arquivos privados em `C:/Users/hygor/.codex/private-config/repp-tecnico-20261110/inventario-atual-20261110-164955/`: consultas SELECT, duas leituras e `corte-preparado/`, contendo plano, resumo e validação. Sem payloads pessoais de batidas, senhas ou certificados no Git.

`scripts/preparar-corte-inventario-atual-local.mjs` lê somente arquivos. A projeção inclui os três cadastros do recorte, conserva os topos reais conhecidos e mantém desconhecido o que depende dos celulares. A referência das 17h não é o instante de corte. O corte efetivo permanece nulo e deve ser fixado junto da transação futura, com nova conferência de inventário, filas, revogações e contadores. O avanço durante as consultas demonstra por que não reutilizar um topo antigo.

Condições para o corte: conferir as filas, esclarecer a revogação, preparar o destino e a estrutura fiscal autorizada, revalidar os topos na execução e preservar os caminhos antigos de recebimento para eventos tardios. Não reaparelhar, limpar filas, renumerar ou transferir eventos antigos para o novo CNPJ. A preparação não autoriza instalação nem libera PDFs oficiais.

A base cadastral privada conserva a sequência de preparação inativa em zero e o hash do arquivo histórico de 05/11. Esse arquivo tem 58 eventos e permanece intacto; não é um snapshot completo dos 88 registros vistos na segunda consulta.

## Verificação

32 testes em cinco arquivos aprovados, incluindo corte transacional sintético, múltiplas obras, chegadas tardias, perda de resposta, inventário desatualizado, destino ausente e fila revogada. Lint e typecheck aprovados. Hashes dos dois APKs preservados. Sem alterações nas batidas, pagamentos, permissões ou APKs; sem push, deploy ou ativação.

Esta mudança técnica não altera instruções operacionais da interface; ajuda/manual existentes conferidos pelo lint. A nova aba de relatórios solicitada posteriormente é uma alteração separada.
