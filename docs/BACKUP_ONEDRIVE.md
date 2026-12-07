# Backup operacional no OneDrive

O backup diário copia todas as linhas operacionais de `company_app_data` da empresa para a pasta raiz `00 - Backups ARCD` do OneDrive corporativo, às 03:00 (horário UTC definido pela Vercel).

Cada execução gera dois arquivos com o mesmo nome-base:

- `*.arcdbackup`: conteúdo compactado e criptografado com AES-256-GCM;
- `*.arcdbackup.manifest.json`: inventário sem dados pessoais, contendo data, contagem de registros e hashes SHA-256.

O token de conexão do OneDrive (`onedrive_auth_v1`) é excluído. Após uma restauração, a conexão Microsoft deve ser feita novamente por um administrador.

## Variáveis obrigatórias

- `BACKUP_ENCRYPTION_KEY`: segredo base64 de 32 bytes, mantido somente na Vercel;
- `CRON_SECRET`: segredo usado pela Vercel para invocar o backup agendado;
- credenciais Microsoft já configuradas e conexão corporativa ativa.

## Verificação

Um administrador pode executar `POST /api/data` com `action: "backup-verify"`. A operação baixa o backup mais recente, descriptografa apenas em memória e compara o conteúdo com o manifesto. Ela não altera o banco nem restaura dados.

## Recuperação

Não aplique um backup diretamente em produção. Primeiro restaure em ambiente separado, compare contagens e hashes e só então execute um item de recuperação aprovado, com janela de manutenção e registro de auditoria.

### Verificação local de 02–03/12/2026

O backup coleta as linhas da empresa em ordem de chave. Cada página começa depois da última chave da página anterior. O ensaio com uma exclusão concorrente já capturada manteve os 1.005 registros esperados. No destino de teste, os mesmos registros foram recuperados do artefato criptografado e comparados com a origem. O OneDrive foi simulado. [Prova do backup da empresa](../server/company-backup.test.js)

As páginas ainda correspondem a leituras separadas. Para restaurar uma fotografia coerente de tabelas e arquivos, combine a captura transacional do banco com janela e manifesto de objetos. A exportação descrita acima inclui `company_app_data`, com a exclusão da chave de autenticação do OneDrive. Outras tabelas e arquivos têm procedimentos de recuperação próprios. O ensaio SQL adicional restaurou 10.000 registros fictícios no PostgreSQL 17.12 e verificou contagem, valores e hash por empresa. Para cumprir as metas de continuidade, a operação precisa confirmar tempos e completude com uma massa representativa e as dependências de homologação. [Procedimento de recuperação](PLANO-RECUPERACAO-INTEGRAL-20261102.md) · [Evidência PostgreSQL](../artifacts/auditoria-integrada-20261202/resiliencia/postgres-restore.json)
