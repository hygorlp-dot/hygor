---
target: "Portal do cliente: crítica geral e correção de cobrança vencida e extrato"
total_score: 26
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 1
timestamp: 2026-12-17T18-30-00Z
slug: src-client-portal-app-clientportalapp-jsx
---
Método: agente único, simulação local (Casa Aurora) nas 13 páginas em 1440×1000 e 390×844, tema Vidro; axe sem violações, sem rolagem horizontal, alvos de toque ≥ 44 px no celular. Referências UI UX Pro Max: "Color Only" (cor sempre com palavra ou ícone) e categoria Invoice & Billing (estado vencido explícito, separado de pago e em aberto).

Nota 26/40 (Nielsen: 2,3,3,2,3,3,2,2,3,3). Rodada e avaliador diferentes da de 14/11 (29/40); não comparar como queda.

P1 (corrigido): quinzena vencida em 20/11 aparecia como "a pagar" em 17/12, sem palavra, cor ou dias — ClientContractSummary.jsx. Agora "Quinzena vencida" e "Vencida há N dias", contados pela data da posição publicada; medições não recebidas também sinalizam.
P2 (corrigido): extrato no celular com ~235 px por movimento, "Tipo e valor" partido e "Nota fiscal —" nas entradas; desktop com valores à esquerda — ClientTransparencyPage.jsx. Agora valor com sinal e tipo à direita do título, nota fiscal sob a data só nas saídas, colunas Valor e Saldo alinhadas à direita.
P2 (corrigido): Início mostra o resumo compacto, sem a explicação longa; Financeiro abre pela situação do contrato e deixa o PDF de prestação de contas no fim.
P2 (parcial): extrato e gastos no celular usam linhas com divisória (variante "rows" da lista compartilhada), sem o terceiro nível de cartão. Parágrafos de ressalva mantidos: explicam diferenças que o cliente poderia confundir.
P3 (corrigido): Diário abre pelo relato, com código, serviços e fotos ("Sem fotos") como referência; Gastos ordenados pelo custo, com Parte do custo e valores à direita; resumo do Caixa com Saldo, Entradas e Saídas lado a lado.
P3 (pendente): grupo ativo do menu quebra em duas linhas (rótulo vem do componente compartilhado WorkspaceNavigation); rota /transparencia duplica o Caixa fora do menu.
