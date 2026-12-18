# Vobi — levantamento D0 e piloto D1

01/12/2026. Pedido: iniciar o roadmap, verificando DRE e UI/UX a cada etapa. O usuário confirmou valores por serviço com saldo sem apropriação e autorizou dois agentes independentes para a crítica visual.

## Situação

**D0 realizada no recorte de apropriação. D1 iniciada na cópia isolada, sem integração ao original.** O piloto não está encerrado: há bloqueio de tamanho e pendências de UI/UX. D2 e seguintes não foram iniciadas.

- Base: `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`, mais alterações locais capturadas por hash; não é HEAD limpo.
- Cópia: `C:/Users/hygor/AppData/Local/Temp/marcell-d1-cc766233ed/checkout`.
- Evidências preservadas localmente em [artifacts/vobi-d1-20261201](../artifacts/vobi-d1-20261201/evidence/RESULTADO-2026-12-01.md), incluindo [hashes](../artifacts/vobi-d1-20261201/sha256.json), comandos, logs, capturas, pareceres independentes e [patch exclusivo do piloto](../artifacts/vobi-d1-20261201/evidence/pilot-only.patch). Artefatos locais não são publicação nem garantia de rastreamento pelo Git.

## Origem e impacto financeiro

Conferido o caminho `WorkStageCosts/CostControlReview` → `src/api.js` → `api/data.js` → políticas/comando operacional → persistência da empresa e linhas de domínio existentes. As fontes são notas fiscais, despesas da obra e medições de terceiros. O comando anterior restringe a reapropriação ao primeiro nível.

O piloto mantém a origem e seus IDs, acrescentando distribuição gerencial por etapa/serviço, versão e valor conferido. Não cria outro custo, pagamento, rateio financeiro entre obras ou cadastro. O saldo fica sem apropriação; destinos inválidos pedem reconferência. Não há migration ou alteração de regra de reconhecimento do DRE.

No cenário de domínio, o custo permanece R$ 450,00 e os eventos/IDs, caixa e projeção do servidor ficam iguais. No navegador, R$ 80.000,00 foram distribuídos em R$ 40.000,00 e R$ 20.000,00, deixando R$ 20.000,00 pendentes, com DRE/caixa idênticos. Compromisso, estoque, previsão e pagamento continuam distintos. A base de uma previsão pode pedir reconferência após mudar a distribuição.

## Validação realizada

| Verificação | Resultado |
| --- | --- |
| Referência anterior de comandos e projeção por etapa | 21 testes aprovados |
| Testes finais dirigidos, incluindo políticas de servidor | 73 aprovados, zero falhas/pulos, em 6 arquivos; 11 novos casos exclusivos do piloto |
| `npm run validate:local` na cópia | Aprovado: lint, design/manual, arquitetura, tipos e build |
| Navegador sintético | 4 cenários finais aprovados, Preciso/Noite, 1440/390 px |
| Crítica independente A | 23/40 → 27/40; materialmente incompleta enquanto houver P2 |
| Detector B | Zero ocorrências no scan anterior a três ajustes finais, revistos manualmente; não é cobertura mecânica dos bytes finais |
| Tamanho do pacote | Reprovado após o piloto; limite não foi alterado |

[Resumo dos testes](../artifacts/vobi-d1-20261201/evidence/tests-summary.json), [comandos e resultados](../artifacts/vobi-d1-20261201/evidence/commands.json), [parecer A](../artifacts/vobi-d1-20261201/evidence/ux-assessment-a.md), [parecer B](../artifacts/vobi-d1-20261201/evidence/ux-assessment-b.md) e [checkpoints do navegador](../artifacts/vobi-d1-20261201/evidence/after-final/outcomes.json).

O teste novo foi observado falhar antes da integração do comportamento na cópia. Falhas dos auxiliares de navegador e capturas inicialmente sem confirmação do tema foram preservadas e substituídas na comparação por evidências confirmadas; não foram contadas como aprovação. O ensaio final cobre falha/repetição com a mesma chave, ajuda sem outra gravação e controles medidos com 44 px no celular. Não cobre suíte completa, persistência real, percurso completo de teclado, contraste WCAG ou aparelho real.

## Bloqueios antes da integração

1. **Pacote:** referência de 1.891.257 bytes gzip; piloto de 1.893.935; teto de 1.891.328. Crescimento de 2.678 bytes e excesso de 2.607. É preciso reduzir dentro dos limites, sem retirar arquivos da medição ou ampliar baseline/teto. `validate:local` não substitui esta checagem.
2. **UI/UX:** preservar rascunhos ao filtrar/paginar (risco identificado no fonte, ainda sem reprodução), aproximar feedback da confirmação, apresentar ano na data e reduzir repetição/altura do fluxo móvel. Não houve aprovação visual irrestrita.
3. **Completude:** terminar a consulta consolidada por todos os níveis/serviços e demais critérios de D1. Depois rever o patch frente ao original atual e repetir somente verificações afetadas.

## Preservação e ajuda

Até a conferência final da validação, todos os 2.264 inputs acompanhados do original, seu HEAD e status permaneceram iguais. O código, testes, ajuda e manual gerado do piloto continuam somente na cópia. Nesta etapa, o original recebe apenas este registro, o andamento no roadmap e artefatos novos; nenhuma alteração operacional foi integrada.

A cópia inclui ajuda específica e manual gerado/conferido (150 guias/65 abas). Como o app original não mudou, sua ajuda/manual não foram regenerados. A documentação não tem efeito no DRE. Dados sintéticos, mocks, ambiente saneado, rede externa bloqueada e servidor estático loopback; sem .env, credenciais operacionais, banco real, produção, commit, push, merge, PR, deploy ou exclusão. Nenhuma tentativa de remover PostgreSQL bloqueado.

## Retomada de 01/12/2026

A cópia passou a conservar a edição ao mudar a busca ou a página da lista. A busca foi exercitada por teste e em navegador. A paginação usa a mesma lista de edições mantidas em memória e ainda pede um cenário próprio. A data passou a mostrar o ano, o retorno aparece junto da confirmação e as ações de retirada deixaram de ocupar toda a largura. A consulta de incorrido mostra subtotais por etapa e subetapa, serviços vinculados, saldo sem apropriação e total da obra. A ajuda e o manual da cópia foram atualizados para orientar essa leitura.

**74 testes aprovados**, sem falhas ou pulos, e `validate:local` com saída 0. Os quatro cenários de navegador passaram em Preciso e Noite a 1440 px e 390 px. A consulta exibiu R$ 40.000,00 e R$ 20.000,00 nos serviços, R$ 20.000,00 sem apropriação e R$ 80.000,00 no total da obra. O ensaio comparou DRE e caixa antes e depois, com resultados iguais. A projeção do DRE do servidor e a soma dos subtotais também foram verificadas nos testes de domínio. A revisão visual inspecionou as capturas de edição e da hierarquia no celular. Permanece a necessidade de validar a navegação completa por teclado e paginação antes da homologação. [Testes](../artifacts/vobi-d1-20261201/retomada/retomada-tests.log) · [Validate](../artifacts/vobi-d1-20261201/retomada/retomada-validate.log) · [Cenários e capturas](../artifacts/vobi-d1-20261201/retomada/retomada-browser/outcomes.json).

O pacote revisado ficou em **1.894.337 bytes gzip**, **3.009 bytes acima** do teto de **1.891.328**. Os experimentos de minificação adicional do domínio financeiro, agrupamento de componentes e compartilhamento do worker ORSE não reduziram o tamanho e ficaram fora do patch final. A D1 continua na cópia isolada. Os nove arquivos do escopo no original conferem com a captura ou continuam ausentes, conforme o caso. [Medição do pacote](../artifacts/vobi-d1-20261201/retomada/retomada-bundle-dist.json) · [Hashes do build](../artifacts/vobi-d1-20261201/retomada/build-sha256.json) · [Integridade](../artifacts/vobi-d1-20261201/retomada/integrity.json) · [Patch local](../artifacts/vobi-d1-20261201/retomada/pilot-only.patch).

## Integração local da D1 — 01/12/2026

A consolidação do CSS no build e a exclusão de testes e stories da detecção de classes do Tailwind reduziram o pacote para **1.890.804 bytes gzip**, com **524 bytes de folga** no teto vigente de 1.891.328. O CSS referenciado pela entrada passou de 103.984 para 104.285 bytes gzip. A consolidação inclui estilos antes carregados sob demanda e mantém a divisão dos módulos JavaScript. A revisão em navegador incluiu Compras e Conciliação em Preciso e Noite, a 1440 e 390 px. Essa cobertura é amostral. [Medição](../artifacts/vobi-d1-20261201/entrega/d1-entrega-bundle.json) · [Capturas das telas adicionais](../artifacts/vobi-d1-20261201/entrega/d1-estilos-candidato/outcomes.json).

**77 testes passaram**, sem falhas ou pulos. `validate:local` passou com lint, design, manual, arquitetura, tipos e build. Os quatro cenários finais do comparador de custos verificaram o rascunho ao mudar a busca ou a página, a ordem de foco com Tab e Shift+Tab entre os controles de destino, confirmação por Enter e retorno do foco da ajuda após Escape. As duas primeiras correções do roteiro, e o ajuste posterior de escopo no seletor de saldo, trataram seletores ambíguos na massa com 11 registros. Os logs anteriores foram preservados. A revisão de teclado cobre o fluxo testado em Chromium. Medição formal de contraste, leitor de tela e aparelho real permanecem fora desta rodada. [Testes](../artifacts/vobi-d1-20261201/entrega/d1-entrega-tests.log) · [Validação](../artifacts/vobi-d1-20261201/entrega/d1-entrega-validate.log) · [Cenários e capturas finais](../artifacts/vobi-d1-20261201/entrega/d1-entrega-browser/outcomes.json).

Na massa de paginação, foram reconhecidos R$ 80.010,00. A operação atribuiu R$ 60.000,00 aos dois serviços, deixou R$ 20.000,00 da origem em conferência e conservou R$ 10,00 das outras origens sem destino. A consulta mostrou R$ 20.010,00 em Sem apropriação. DRE e caixa coincidiram antes e depois nos quatro cenários mockados. A projeção do servidor e a conservação dos eventos do razão passaram nos testes dirigidos. A ajuda contextual e o manual foram integrados na mesma alteração.

O patch de 11 arquivos foi aplicado ao checkout local após a conferência dos hashes de origem. A comparação final confirmou equivalência do texto com a cópia testada nos 11 arquivos. O Git converteu terminações de linha em cinco deles. O HEAD permaneceu em `cc4463f5`. [Patch](../artifacts/vobi-d1-20261201/entrega/d1-entrega.patch) · [Conferência pós-aplicação](../artifacts/vobi-d1-20261201/entrega/integridade-integracao.json) · [Hashes do build](../artifacts/vobi-d1-20261201/entrega/build-sha256.json).

A leitura inicial da D2 confirmou que o comando fiscal já recebe retenções discriminadas por tributo e que o faturamento de medição possui retenção informada. O próximo recorte precisa definir quais origens e tributos entram no piloto, quem recolhe e como a liquidação afeta o razão e o caixa. A definição fiscal continua pendente e nenhuma regra nova da D2 foi aplicada.
