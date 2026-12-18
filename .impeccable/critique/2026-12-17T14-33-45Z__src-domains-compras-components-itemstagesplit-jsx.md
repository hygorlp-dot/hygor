---
target: Divisão entre etapas no item do pedido
total_score: 23
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
timestamp: 2026-12-17T14-33-45Z
slug: src-domains-compras-components-itemstagesplit-jsx
---
# Crítica: Divisão entre etapas (item do pedido)
Method: dual-agent. Nota 23/40 (Nielsen: 2,3,3,2,2,2,1,3,2,3). Detector: 0 achados; design:check e check-ux-rules sem aumento.
P1: falta o todo (nome da etapa principal, soma "x de y", aviso quando a principal fica com 0) — ItemStageSplit.jsx:19.
P1: opções de cada linha não excluem etapas já usadas em outras linhas — ItemStageSplit.jsx:15.
P2: "Remover etapa" e "Qtd." repetidos sem nome acessível distinto; foco não vai para a nova linha; key por índice — ItemStageSplit.jsx:20-23.
P2: erro com role=alert reanunciado a cada tecla e sem apontar a linha — ItemStageSplit.jsx:25.
P3: falta valor (R$) por linha (cortado por limite do pacote).
Menores: respiro acima da legenda; limitar casas decimais do restante; condição da linha 11 sem parênteses; "Remover item" nas remessas (bug de texto preexistente).
