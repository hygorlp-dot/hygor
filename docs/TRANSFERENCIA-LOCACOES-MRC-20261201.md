# Transferência da operação de locações para a MRC

Revisão: 01/12/2026. Escopo autorizado: transferir toda a frota e seu histórico da ARCD para a MRC e publicar a release usando o código efetivamente implantado como base. A integração ampla de `main` permanece fora deste escopo por decisão expressa do responsável.

## Modelo e efeito financeiro

- Equipamentos, proprietários, locações, manutenções, indisponibilidades, cobranças e faturas passam à MRC, preservando identidade, valores e estados.
- As obras próprias continuam na empresa original. Os locais atendidos da ARCD são clientes externos na MRC, em `equipment_rental_client_sites`; não se tornam obras próprias.
- A ARCD recebe somente os fatos de custo de suas obras, calculados pelo mesmo motor de locação. Não recebe cópia dos contratos operacionais nem da receita da MRC.
- Alterações futuras da locação ou tarifa na MRC atualizam os custos da ARCD na mesma transação. A ordem de locks é core MRC, equipamentos MRC, core ARCD. Os vínculos de origem são controlados pelo servidor, inclusive para administrador.
- Competências fechadas impedem a mudança monetária. A guarda compara custos por obra e mês; fechamentos em intervalos menores exigirão ampliar essa comparação antes de admitir esse novo tipo de fechamento.
- Receita contratual, manutenção e repasse passam ao resultado da locadora MRC. O custo das obras ARCD deve permanecer idêntico. Receber uma fatura baixa o saldo e movimenta caixa, sem faturar novamente; o estorno persiste financeiro e equipamentos juntos.
- Contas bancárias, lançamentos preexistentes, limpeza da conciliação, obras, usuários e demais domínios não são transferidos.
- Os endereços dos locais externos acompanham o vínculo. As URLs existentes das imagens dos equipamentos são preservadas; esta operação não move pastas ou fotos de obras.

## Preparação e recuperação

Ferramenta versionada: `scripts/data-migrations/20261201-publish-rental-company.mjs`. Ela usa a conexão privada local já configurada, valida o projeto Supabase e não imprime credenciais. As capturas e provas ficam fora do Git, em `C:/dev/marcell-local-review/rental-equipment-mrc-20261201`.

O backup integral criptografado fica em `C:/dev/marcell-local-review/company-isolation-20261118/integral-backup-rental-company-20261201`. A prova de restauração deve ter menos de 24 horas: 122 tabelas, roles e 161 objetos de Storage conferidos em PostgreSQL isolado, sem rede nem portas publicadas. A chave local é protegida por DPAPI; não armazenar senha ou chave no repositório. O backup de roles não contém suas senhas.

Sequência de publicação:

1. Concluir validação local e testes. Registrar o commit exato da release.
2. Definir `RENTAL_RECOVERY_DIR` com o diretório do backup e executar `node scripts/data-migrations/20261201-publish-rental-company.mjs --plan DIRETORIO_NOVO`. A leitura gera plano e quatro imagens criptografadas para recuperação.
3. Aplicar `--schema DIRETORIO_BACKUP`: migration 025 e lockdown 019 por último, na mesma transação. O schema é compatível com o código anterior antes do corte.
4. Publicar uma release consolidada, sem previews intermediários, e conferir READY, alias de produção e SHA exato.
5. Executar `--apply DIRETORIO_PLANO DIRETORIO_BACKUP SHA_IMPLANTADO`. O comando confere o HEAD local, trava as quatro linhas, exige hashes iguais ao plano e refaz todas as validações antes de gravar. Se houver gravação concorrente desde a captura, gerar outro plano; não sobrescrever.
6. Executar `--verify DIRETORIO_PLANO`. Conferir também os demais domínios e as projeções nativas por leitura. Arquivar provas com data e commit implantado.

O corte grava as quatro linhas e sincroniza a projeção nativa das duas empresas na mesma transação, com auditoria. Qualquer divergência lança erro e reverte a transação. Não executar SQL avulso para corrigir a base.

## Retorno

Antes de novas gravações após o corte, `--rollback DIRETORIO_PLANO DIRETORIO_BACKUP` restaura as quatro imagens criptografadas, sincroniza os registros nativos e audita. Ele recusa restaurar quando os hashes indicam alterações posteriores, para não apagar trabalho novo. Nesse caso, preparar recuperação assistida com captura atual e análise das diferenças.

Restaurar os dados antes de considerar retornar o código. A migration 025 é aditiva e pode permanecer. Seu `.down.sql` recusa remover as colunas quando existem alocações externas ou manutenções sem obra que dependem delas. Não inventar obras para contornar essa proteção.

## Evidências anteriores à publicação

- Restauração integral: 122 tabelas e 161 arquivos com hashes conferidos.
- Ensaio na restauração real: 24 equipamentos, 234 locações, seis manutenções, 192 indisponibilidades, dois proprietários, uma cobrança e uma fatura; 576 comparações de custos mensais e intervalos, zero divergências nativas. Obras, caixa, títulos, liquidações, vínculos de conciliação e demais domínios preservados.
- Concorrência PostgreSQL real: fechamento que vence rejeita/reverte a mudança; locação que vence permite ao fechamento ler o custo novo. Dois cenários aprovados.
- PGlite executa as migrations reais, inclusive idempotência, permissões, sites externos e manutenção sem obra.
- Revisões independentes de interface A/B, desktop e celular, Preciso e Noite. Avaliação A: 30/40; corrigidos rótulos e ação de cadastro remanescente na ARCD. As capturas são evidência visual local com dados sintéticos, sem submissão em produção.
- Ajuda contextual revisada e manual regenerado. As provas de suíte completa e validação final devem acompanhar o relatório externo da release; esta seção não comprova publicação.

Uma locação histórica possui status ativa e ciclo fechado, sem data final. Ela é preservada sem inferir encerramento. Manutenções sem obra também são preservadas.
