# Correção do tráfego MARCELL · 03/12/2026

## Escopo
Correção local, baseada em `5bf1684d`. Não inclui publicação, banco de produção, migração, mudança de plano, APK ou registros de ponto. O bloqueio HTTP 402 do Supabase não é removido pela correção do código.

## Alteração
- Na leitura `load` do ERP, cada empresa tem um cache em memória para os blocos auxiliares. A API reconsulta chaves e carimbos de versão; carrega apenas os registros novos ou alterados e exclui da resposta os que sumiram. A autenticação, o núcleo e as gravações continuam no caminho anterior.
- O histórico de chat e os silenciamentos usam a mesma estratégia. Mantive o intervalo de atualização, o limite de 300 mensagens e a recuperação de exclusões e silenciamentos. A resposta da rota mantém o mesmo formato.
- O cache não serve como autorização nem encobre erros do Supabase. Dados de empresas diferentes não se misturam. Expira em até dois minutos, com leitura completa ao iniciar ou se houver corrida detectada entre consultas. No resultado financeiro não muda fórmula, lançamento nem vínculo; não há efeito no DRE realizado. A ajuda/manual não precisam de alteração de uso, porque não mudaram passos, controles nem permissões.

## Aceite e medição
- Simulação local de um pacote sintético: primeira leitura 1.370.988 bytes de JSON; leitura sem mudanças, 373 bytes; alteração de um bloco de 70 KB, 70.447 bytes. Medidas anteriores à compressão, sem incluir cabeçalhos, núcleo ou autenticação. Não extrapolar para a conta real.
- Validar redução em produção após autorização de publicação e normalização da franquia, usando o mesmo recorte de operação e separando quantidade de chamadas de bytes. Verificar autenticação, recorte por empresa, mensagens apagadas/novas e leitura normal do ERP. Não registrar batidas reais para fins de teste.
