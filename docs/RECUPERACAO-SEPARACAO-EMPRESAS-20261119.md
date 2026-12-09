# Recuperação e conclusão da separação ARCD / MRC

Conferência: 19/11/2026, horário de Brasília/Bahia. Este documento atualiza o estado dos relatórios de preparação; não autoriza reaplicar uma migração antiga.

## Estado conferido

A separação foi aplicada e ativada em produção em 19/11. A MRC contém somente I-8 e K1-10; as outras 16 obras do app pertencem à ARCD. As sessões Microsoft, raízes OneDrive, permissões da API e certificados de prontidão são separados por empresa. O responsável técnico das duas obras da MRC é Michelly, por identidade existente.

Foram removidos da ARCD os três movimentos sem conta e os dois títulos gerados pela conciliação autorizada. Os fatos preexistentes e a reconciliação de R$ 200 da K1-04 foram preservados. Nenhuma tabela protegida de ponto foi migrada ou alterada pelo corte.

O histórico legado de 10.322 eventos está no esquema privado, mantendo o OID e o conteúdo. A migration 024 criou a nova tabela pública de auditoria sem tornar o histórico misto acessível ao serviço operacional. As provas incluem PostgreSQL real, conexão preparada e RPC, ACLs, RLS e gatilhos.

## Publicação e leitura de documentos

A primeira publicação desta separação foi aca1f5d4, deployment dpl_3mrhXuaiTUVVmVGvdikLPr4RMcqf. A atualização corretiva autorizada foi 9bee5cea, deployment dpl_Bwqpvse7eoABvQsryZGrCw8wxink. Não houve prévia nem nova migração para corrigir os downloads.

A correção lê os metadados completos do OneDrive: no OneDrive Personal, a projeção $select omitia a anotação de download. O servidor mantém autenticação, permissão de pasta, ancestralidade da obra e raiz da empresa antes de redirecionar por 303 a um destino Microsoft permitido. Links GET antigos continuam recusados.

Na retomada, o alias de produção apontava para 41e4ed615337726724bc0d4ecdf117894f9f530e, deployment dpl_BkwBpCR49aq1iqWpLfwyec5hHbCK, publicação posterior de saldo por conta de outra tarefa. Esse commit descende diretamente de 9bee5cea e não altera os arquivos da correção de leitura. A nova carga da página abriu e renderizou PDFs reais da MRC e da ARCD. Nenhuma publicação adicional foi criada nesta retomada.

Os 20 testes focados de leitura, negação de acesso, ancestralidade e isolamento passaram novamente. Antes da atualização corretiva, o hook completo passou em 5.535 testes, com 15 testes PostgreSQL pulados; a rodada PostgreSQL independente cobriu esses cenários em 16 testes nativos. Lint, arquitetura, tipos e compilação local passaram no candidato publicado. Essas verificações têm escopos distintos; não são uma nova execução completa da versão posterior de outra tarefa.

As duas fotos privadas mantêm seus hashes. As quatro tentativas anônimas, incluindo os objetos antigos, retornaram 400; a rota pública antiga do OneDrive retornou 403 nas duas empresas.

## CND e inventário final

Na primeira leitura da CND recém-transferida, o Microsoft Graph retornou 504. A pasta foi reaberta e o arquivo transferido abriu e foi renderizado pelo ERP na MRC. Essa ocorrência transitória e a leitura final bem-sucedida estão registradas na prova de navegador; não foi necessária outra alteração de código.

Após abrir a CND que estava na BASE DE DADOS/ARCD, o titular confirmou que ela pertence à I-8. A transferência autorizada foi feita entre pastas privadas, mantendo ID, nome, conteúdo SHA-256 e 75.373 bytes. Não houve alteração de referência persistida no banco: nenhuma linha do app apontava para esse item. A listagem da pasta é resolvida pelo OneDrive.

A pasta de origem deixou de listar a CND e a leitura pelo contexto ARCD passou a retornar 403. A leitura pelo contexto MRC passou na conferência de conteúdo e privacidade. A cópia equivalente que já estava na MRC foi preservada; não houve deduplicação nem exclusão de versões/originais.

Inventário suplementar: **286 arquivos, sendo 249 na ARCD e 37 na MRC**, em 21 estruturas privadas. O relatório original de cópia permanece imutável; o recibo suplementar registra a mudança de classificação da CND. O arquivo de origem no histórico legado privado foi preservado.

Duas revisões antigas de documentos da K1-10 já retornavam 404 na origem. Seus metadados foram preservados; não se afirma que os arquivos ausentes foram recuperados.

## DRE e fatos posteriores ao corte

No corte, 2.016 projeções canônicas coincidiram com o alvo autorizado. Na conferência atual, as 1.764 projeções da ARCD continuam iguais, com a limpeza preservada.

A MRC recebeu fatos novos, registrados depois do corte, entre 14:35 e 14:38 de 19/11: nove movimentos, sete títulos e sete liquidações. São R$ 4.509,00 de despesas e R$ 4.999,19 de entradas, com saldo de caixa de R$ 490,19. A entrada não foi convertida em faturamento. A revisão independente encontrou zero vínculo órfão, duplicação de origem/liquidação, excesso de pagamento ou referência a obra de outra empresa. Não restaurar a expectativa antiga de MRC zerada sobre esses fatos novos.

As 2.016 projeções do backup atualizado restaurado coincidem com o estado atual: 1.764 da ARCD e 252 da MRC. A transferência da CND não alterou nenhum hash de DRE nem registro financeiro. A consulta atual encontrou zero conta bancária cadastrada nas duas empresas; isso não apaga os novos movimentos existentes.

## Backup e recuperação

O backup atualizado tem fotografia PostgreSQL de **19/11/2026 às 15:08:21**, inclui todas as 121 tabelas dos esquemas de usuário, funções, permissões e papéis sem senhas de papéis. Os 154 objetos Storage, 18.021.288 bytes, foram copiados e conferidos separadamente. O arquivo PostgreSQL tem 104.870.704 bytes antes da cifra.

Diretório privado, fora do Git:

`C:/dev/marcell-local-review/company-isolation-20261118/integral-backup-pdf-conclusion-20261119/`

A restauração passou em PostgreSQL Supabase 17.6.1.121, em contêiner isolado, sem rede e sem portas expostas. Todas as 121 contagens/digests coincidem e os 154 objetos foram descriptografados e tiveram os hashes conferidos. A prova adicional de DRE inclui as conciliações novas da MRC.

Limites: backup lógico, sem PITR; não foi recriado o serviço externo Storage; os binários externos do OneDrive não fazem parte do pg_dump. OneDrive mantém as cópias e os originais privados. A chave AES-256-GCM está protegida por DPAPI CurrentUser; preservar o arquivo backup-key.dpapi e a recuperação do perfil Windows. Não compartilhar a chave nem colocar arquivos privados no Git.

Em incidente:

1. Capturar e proteger os fatos atuais antes de qualquer intervenção. Se necessário, manter o recurso afetado bloqueado; o SQL de retenção de acesso está em final-reviewed-activation-20261119/activation.down.sql e não recombina empresas.
2. Restaurar a fotografia limpa e separada em **novo destino isolado**. Não restaurar o legado misto por cima da produção e não reabrir runtime incompatível.
3. Conferir esquema, permissões, 121 tabelas, arquivos, vínculos, certificados, limpeza e DRE. Reconciliar por identidade os fatos posteriores à fotografia antes de liberar o destino.
4. Conferir a CND na MRC e os caminhos privados atuais. Uma reversão do movimento exige nova autorização e conferência de ETag/hash; não refazer a classificação antiga automaticamente.
5. Preparar uma nova tentativa versionada e aprovada se for necessário novo corte. O pacote original e sua aprovação expirada são evidência da aplicação já concluída, não autorização para reaplicação.

## Evidências privadas e revisão da ajuda

Raiz privada: `C:/dev/marcell-local-review/company-isolation-20261118/`.

- Aplicação e ativação: final-reviewed-migration-20261119/execution-receipt.json, final-production-verification-20261119.json e final-reviewed-activation-20261119/execution-receipt.json.
- Backup: integral-backup-pdf-conclusion-20261119/restore-verification.json e restored-current-dre-pdf-20261119.json.
- Estado financeiro atual: current-financial-baseline-after-cnd-20261119.json.
- Arquivos e privacidade: public-file-denials-pdf-20261119.json, cnd-transfer-reviewed-plan-20261119.json, cnd-transfer-receipt-20261119.json e combined-verified-private-files-after-cnd-20261119.json.
- Renderização real: production-mrc-private-pdf-open-20261119.jpg e production-arcd-private-pdf-open-20261119.jpg. As capturas são privadas e não devem ser publicadas: contêm documentos de clientes.

A ajuda e o manual do fluxo de empresas/arquivos foram revisados no código integrado. Esta retomada não acrescentou controle ou regra de tela; conferiu a correção já publicada e transferiu o arquivo autorizado. Ao testar, atualizar a página, escolher Empresa e abrir a obra correta em Recursos → Pastas do OneDrive.

