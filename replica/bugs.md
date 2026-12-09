# Achados da revisão de Obras

## OB-01 · S3 · Aba restaurada fora da faixa — corrigido localmente

Passos: abrir Alameda, selecionar Atualizações da obra, voltar à lista, abrir Horizonte e então reabrir Alameda. Esperado: painel e aba ativa visíveis. Antes da correção, o painel voltava, mas a faixa retornava à esquerda. O teste falhou nas duas larguras. Agora a faixa revela a aba ativa sem deslocar a página nem mover o foco. O mesmo teste passou em 1440 e 390 px. Capturas obra-retorno.png em artifacts/tema-plataforma/.

## OB-02 · S3 · Rótulo financeiro ambíguo — corrigido localmente

Em Geral → Próximos pagamentos, o filtro seleciona medições que a obra ainda tem a receber e o atalho abre Medições a faturar. O guia público da Vobi usa o bloco de pagamentos para parcelas de fornecedores. A diferença é semântica e foi verificada no código e no guia. A aba e o painel do MARCELL agora se chamam Próximos recebimentos e mantêm o vínculo com as medições. Esta revisão não altera lançamentos ou cálculos.

## Execução

Validate:local passou. Playwright no perfil Plataforma passou os quatro testes, dois por largura, incluindo a regressão de retorno. Não foi feita auditoria completa de acessibilidade, permissões ou integrações externas.

## Orçamento da obra

ORC-01: acesso à planilha ocupa uma etapa adicional mesmo com uma só versão. ORC-02: a planilha não expõe busca direta dos itens existentes. ORC-03: cabeçalho da grade ausente na árvore acessível observada. São achados para revisão de UX, sem mudança de produto nesta rodada. Ver [análise e limites](orcamento.md).
