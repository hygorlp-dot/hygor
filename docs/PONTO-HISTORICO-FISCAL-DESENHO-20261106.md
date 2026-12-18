# Histórico fiscal automático: desenho local autorizado

Base: a770478c. Escopo autorizado: implementar e testar localmente; não publicar, enviar comprovantes ou reconstruir fatos antigos.

A sequência fiscal já existente será compartilhada por batidas e eventos administrativos. Uma tabela administrativa append-only recebe NSR sob a mesma trava de contador usada pela migration 017. O hash interno administrativo tem versão própria e não modifica o algoritmo ou conteúdo de batidas antigas. A auditoria reúne as duas espécies e confere a cadeia inteira.

A transição é explícita e idempotente: guarda instante observado pelo banco, último NSR/hash, quantidade de batidas/legados e declaração de lacuna anterior quando já existem registros. Não renumera ou reescreve nada e não declara que cadastros anteriores foram criados na data de início. Cadastros atuais entram como observação inicial, identificada como tal.

Instalação e ativação são etapas distintas. A migration cria a estrutura inativa; somente o administrador global, pela operação autenticada `ponto-historico-fiscal-ativar`, inicia o acompanhamento da empresa com o cadastro completo lido pelo servidor. Instalação ou consulta de prontidão não ativam nem emitem documentos. Estabelecimentos criados antes da ativação também ficam com a lacuna anterior declarada, mesmo sem batidas.

Inclusões/alterações do estabelecimento são capturadas por trigger. O cadastro de trabalhadores é sincronizado no mesmo salvamento transacional da fonte ERP, comparando uma projeção fiscal mínima; alterações de telefone/pagamento não geram eventos fiscais. O responsável é obtido do usuário autenticado, sem aceitar CPF fornecido no corpo da operação. Responsável ausente fica explicitamente pendente; não é substituído por CPF de terceiro.

Ajustes de relógio e mudanças de disponibilidade usam operações autenticadas específicas, com instante de observação do servidor e chave idempotente. Medir NTP não é ajustar relógio; indisponibilidade não é inferida de uma única consulta NTP. A monitoração externa real continua exigindo implantação e ensaio operacional próprios.

Exportação deve incorporar os registros administrativos. A interpretação de encadeamento AFD heterogêneo permanece bloqueada até haver validação independente suficiente: o leiaute define hash do registro anterior, mas os registros administrativos não possuem campo SHA-256. Não inventar uma regra para remover o bloqueio. O histórico interno e seus testes são entregáveis separados dessa liberação.

Testes: transição com batidas antigas, comparação byte a byte dos originais, retry/rollback, sequência compartilhada, responsáveis/dados faltantes, novos estabelecimentos, mudança de trabalhador, exclusão/reinclusão, isolamento de empresa, alteração proibida, snapshots concorrentes e permissões. PostgreSQL descartável real além de PGlite; sem credenciais de produção.
