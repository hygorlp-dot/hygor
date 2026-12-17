# Recon — Vobi: ordem de compra → pagamento → comprovante

Data: 17/12/2026. Recorte: como a Vobi marca uma compra como paga e onde guarda o comprovante.
Finalidade: comparar com Compras do ERP MARCELL. Não é clone.

## Fontes

| fonte | endereço | o que deu |
| --- | --- | --- |
| conta do próprio usuário (web) | plataforma.vobi.com.br | telas S01–S06, só leitura, nada gravado |
| central de ajuda | ajuda.vobi.com.br/pt-br/articles/8776562 | ordem de compra gera lançamento financeiro |
| central de ajuda | ajuda.vobi.com.br/pt-br/articles/7160292 | tipos de anexo do pagamento |
| atualizações | ajuda.vobi.com.br/pt-br/articles/12597436 | cliente anexa comprovante pelo portal |

Limites: não li código, pacotes JavaScript nem chamadas de rede. Os termos de uso da Vobi
não foram localizados; conferir se restringem uso da conta para produto concorrente.
Capturas de tela não foram salvas em `replica/screens/`.

## Telas

| ID | tela | caminho | finalidade | componentes | estados vistos |
| --- | --- | --- | --- | --- | --- |
| S01 | Ordens de compras | Compras e Contratações › Ordens de compras | lista das ordens | abas por status com contagem (Rascunho, Abertas, Aprovadas, Enviadas, Confirmadas, Recusadas, Finalizadas, Todas); colunas Código, Nome, Projeto, Fornecedor, Compra, Necessidade, Custo realizado, Status, Recebimento, Prioridade, Solicitação, Cotação; botão Receber na linha | preenchida |
| S02 | Detalhes da ordem de compra | clique na linha de S01 (painel lateral) | ficha da ordem | cabeçalho empresa × fornecedor; Aprovação; Itens (Comprado, A receber, Recebido); Anexos (contador); Pagamento (condições, forma, parcelas com vencimento); Dados para faturamento; Endereços de entrega; rodapé Ações, Gerar lançamento financeiro, Receber itens | Anexos vazio ("Nenhum arquivo adicionado.") |
| S03 | Gerar lançamento financeiro | botão no rodapé de S02 | escolher o tipo de lançamento | aviso "Já existe 1 lançamento financeiro vinculado"; opções Despesa do negócio / Pagamento do cliente; Cancelar, Confirmar | com lançamento já existente (não confirmado) |
| S04 | Registros vinculados | ícone ao lado do Status em S02 | ver o que está ligado à ordem | abas Compras e Financeiro; tabela Tipo, Data, Nome, Fornecedor, Status, Valor; rodapé Total, Pago, Em aberto | 1 lançamento Pago |
| S05 | Pagamentos do cliente | Financeiro › Pagamentos do cliente | lista de lançamentos | linha expansível com parcelas (Parcela, Valor, Vencimento, Status, Data de pgto., Descrição); clipe "Ver anexos" na parcela com arquivo; menu ⋮ da parcela; totais Total, Pago, Em aberto | Pago, Em aberto, Vencido |
| S06 | Detalhes da parcela | clipe ou ⋮ › Detalhes da parcela (painel lateral) | ver e completar a baixa | abas Detalhes, Dados do fornecedor, Dados do cliente; Status da parcela, Valor pago, Data do pagamento, Pago com, Conta, "Pago por <pessoa> em <data e hora>"; Enviar arquivos (arrastar ou Selecionar; PDF, JPEG, JPG) com tipo por arquivo (Comprovante de pagamento, Nota Fiscal); Notas Fiscais; rodapé Fechar, Emitir recibo, Voltar para aguardando, Salvar | parcela paga com 2 arquivos |

Menu ⋮ de parcela não paga (S05): Marcar como pago, Adicionar anexo, Detalhes da parcela,
Ver pagamento, Editar pagamento, Duplicar pagamento, Cancelar parcela. Ao passar o mouse,
aparece um botão de confirmação ao lado do status. Não foi acionado.

## Fluxos

```
F01 Marcar a compra como paga
    S01 lista -> S02 ficha -> S03 Gerar lançamento financeiro -> S05 parcela -> Marcar como pago
    não percorrido até o fim: confirmar S03 e Marcar como pago gravam dados

F02 Anexar comprovante a uma parcela (antes ou depois de paga)
    S05 lista -> parcela -> ⋮ Adicionar anexo (ou clipe) -> S06 Enviar arquivos -> tipo do arquivo -> Salvar
    visto em parcela paga: os campos de envio continuam disponíveis

F03 Conferir na ordem se já foi paga
    S01 lista -> S02 ficha -> ícone ao lado do Status -> S04 aba Financeiro (Status Pago, Em aberto R$ 0)
    2 cliques a partir da ficha
```

## Modelo de dados inferido

```
OrdemCompra  codigo, nome, projeto, fornecedor, status, prioridade, solicitacao, cotacao,
             itens (comprado, a receber, recebido), parcelas previstas, anexos
             evidência: S01, S02 — confiança alta
Lancamento   tipo (despesa do negócio | pagamento do cliente), nome, fornecedor, projeto,
             valor total, líquido, pago, em aberto; ligado a 0..n ordens
             evidência: S03, S04, S05 — confiança média (cardinalidade é suposição)
Parcela      numero, valor, vencimento, status (aguardando | pago | vencido), data do pagamento,
             forma, conta, pago por, pago em
             evidência: S05, S06 — confiança alta
Anexo        arquivo, tipo (comprovante de pagamento | nota fiscal | …), ligado à parcela
             evidência: S06 — confiança alta; lista completa de tipos não vista
```

## Comparação com o ERP MARCELL

| ponto | Vobi | ERP MARCELL |
| --- | --- | --- |
| onde mora o "pago" | na parcela do lançamento financeiro | na baixa registrada no pedido |
| ver na compra que foi paga | S04, a 2 cliques da ficha | saldo e rastro de pagamento na ficha do pedido |
| comprovante depois da baixa | sim, S06 continua aceitando arquivo | não encontrado no código |
| tipo do arquivo | escolhido por arquivo | não há |
| marcar como pago em 1 clique | sim, sem exigir comprovante | não; exige origem, valor e data |
| quem e quando pagou | "Pago por … em …" na parcela | autor e data no histórico |
| vínculo com extrato / ID do Pix | não visto | sim |
| desfazer | Voltar para aguardando | Estornar pagamento com motivo |

## Fora do alcance

Vobi Cobranças (meio de pagamento), portal do cliente e o agente de IA de suprimentos.

## Tamanho

Recorte pequeno: 6 telas, 3 fluxos, 4 entidades. A única parte com efeito em dados no ERP é
anexar comprovante a uma baixa já registrada.
