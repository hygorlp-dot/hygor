---
target: comprovante de pagamento posterior
total_score: 22
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
timestamp: 2026-12-17T20-21-37Z
slug: omains-compras-components-purchasepaymenttrace-jsx
---
Method: dual-agent (A: revisão de design isolada · B: detector isolado)

# Critique — comprovante de pagamento posterior (17/12/2026)

Alvo: Anexar comprovante na ficha da compra (PurchasePaymentTrace) e Selecionar comprovante em Registrar compra já realizada.

| # | Heurística | Nota | Achado |
|---|---|---|---|
| 1 | Visibilidade do estado | 2 | Sucesso e erro iguais; botão não muda durante o envio |
| 2 | Mundo real | 3 | Texto de sem confirmação genérico |
| 3 | Controle e liberdade | 1 | Escolher o arquivo já grava; sem desfazer na ficha |
| 4 | Consistência | 2 | Seletor em três variações |
| 5 | Prevenção de erros | 2 | Permissão e tamanho barrados depois da escolha |
| 6 | Reconhecimento | 2 | Formato e limite fora da ficha |
| 7 | Eficiência | 3 | Um clique a partir da ficha |
| 8 | Estética | 2 | Botão de largura total; espaçamento apertado |
| 9 | Recuperação | 2 | Mensagem promete retomada inexistente |
| 10 | Ajuda | 3 | Guia com nomes reais |
| Total | | 22/40 | Aceitável |

Detector: 0 achados em 4 arquivos. Navegador: não executado (sessão simulada).

## Problemas prioritários
1. [P1] aria-label no input oculto; botões indistinguíveis no leitor de tela.
2. [P1] Mensagem de sem confirmação promete "Retomar trabalho salvo"; o fluxo não guarda a tentativa.
3. [P1] Anexo imediato e ambíguo (soma ou substitui); falta linha de apoio; seletor abaixo da lista.
4. [P2] Permissão barrada só depois da escolha do arquivo.
5. [P2] Estados sem tratamento visual; botão esticado.

## Menores
- Novo upload após recusa 4xx pode deixar arquivo órfão.
- Sem Legenda do comprovante na ficha e na compra já realizada.
- Captura 390 px Preciso não mostra o botão.
