# Preparação da liberação REP-P sem envio retroativo

Revisão: 06/11/2026. Base `a7ab515676559ca897a08bd973f2fe54c95797c4`, branch local `codex/repp-prontidao-20261106`. Implementação posterior ao pacote protocolado; não modificar ou reaproveitar o hash desse pacote para estes arquivos.

## Resultado e escopo

Não liberado para emissão oficial. A rodada corrige o corte da automação, verifica conexão e preservação do cofre e prepara a correção do relógio Windows. Não publica, instala o candidato no serviço permanente, altera batidas, gera comprovantes oficiais ou envia mensagens. A documentação identifica trabalho restante; não afirma que apenas aguardar o INPI resolve a operação.

O pedido INPI da base foi protocolado: processo `512026010318-5`, protocolo `870260115149`. O recibo está em `C:/dev/MARCELL-INPI/06-protocolo-certificado/`. Protocolo não é certificado de concessão; a configuração de registro continua pendente. ZIPs a5450643 e a7ab5156 preservados.

## Falha reproduzida e correção

O filtro anterior impedia dias anteriores em America/Bahia, mas não distinguia uma batida do próprio dia anterior à futura liberação. O teste de regressão reproduziu a emissão elegível antes do corte; políticas sem corte ou com versão inválida também eram aceitas (oito falhas incluindo subcasos).

O processador agora exige política de recorte versão 2 com `liberarAPartirDe` explícito, ISO 8601 com fuso. O operador deve definir esse instante somente na liberação efetiva, sem retroagi-lo para recuperar fila. O corte é persistido e permanece após reinício; não é calculado novamente a cada rodada.

- Política legada, sem corte, sem fuso ou de versão desconhecida: `politica_de_liberacao_pendente`, sem consulta à API, emissão, reserva ou envio; não descarta a fila.
- Marcação anterior ao instante, ainda que do mesmo dia: não emitir nem entregar automaticamente.
- Marcação a partir do corte: continua sujeita ao dia corrente em Bahia, prontidão fiscal, integridade, assinatura, remetente e destinatário confirmados.
- Na consulta ao provedor, o corte é reavaliado antes da reserva. Resultado incerto não é reenviado automaticamente.
- Comprovantes previamente existentes continuam consultáveis no acervo individual. Não enviar histórico não significa apagar ou impedir o acesso exigido às últimas 48 horas.

Os campos pertencem à política privada do processador, não ao formulário público nem ao contrato `comprovantes.versao` da API (que permanece 1). API/processador precisam ser conciliados na futura publicação. Uma política versão 2 não deve ser instalada num processador antigo, que ignora seus novos campos. Não atualizar apenas o arquivo para tentar liberar.

Minuta privada desativada: `C:/Users/hygor/.codex/private-config/repp-prontidao-20261106/politica-liberacao-PENDENTE.json`. Tem corte nulo, envio e ativação condicional falsos. Não instalar automaticamente nem remover bloqueios para simular aceite.

## Evidências reais desta rodada

- Consulta autenticada produção → HTTPS ngrok → worker: conexão confirmada nos dois estabelecimentos; credencial incorreta recebe 403. Integridade informada nos dois; prontidão de emissão continua falsa. Não houve operação emitir/enviar.
- Cofre real: snapshot SQLite consistente, `integrity_check` e restauração em outro arquivo com digest lógico idêntico. Contagens: 68 tarefas/origens, quatro contatos, zero recibos e zero acessos. Não constitui ensaio de acesso real a PDF nem redundância em outro volume.
- Três respostas NTP.br neste computador: diferença estimada próxima de -1,84 segundo. Windows declarou fonte `Free-running System Clock`, sem sincronização bem-sucedida. A medição pontual não comprova sincronismo contínuo nem o relógio API/PostgreSQL.
- e-CPF A3 informado pelo usuário e certificado correspondente localizado no repositório Windows, válido até 21/01/2029. Há também certificado expirado, que não deve ser selecionado. Não foi solicitada senha/PIN, acessada chave ou executada assinatura A3.
- Usuário confirmou Hygor como responsável técnico e legal. Não foi assinado atestado porque os requisitos técnicos permanecem pendentes. O e-CNPJ do assinador de comprovantes não substitui a assinatura pessoal do atestado.

Evidências com dados reais ficam exclusivamente em `C:/Users/hygor/.codex/private-config/repp-prontidao-20261106/`, fora do Git. Somente arquivos sintéticos e documentação sem contatos/credenciais entram no candidato.

## Relógio Windows

Script preparado: `scripts/ponto-monitor/configurar-hora-windows.ps1`. Exige PowerShell elevado, conserva configuração anterior, recusa computador em domínio, configura clientes NTP.br e serviço W32Time automático, solicita sincronização e exige confirmação da fonte. Não usa chave privada nem envia comprovantes.

A sessão de desenvolvimento não possui privilégio de administrador. O usuário informou que executaria o script. Até conferir o resultado real, manter a pendência. A análise sintática do script não equivale à sua execução bem-sucedida. Após executar, repetir consulta da fonte, medição, reinício e falha de referência. Isso ainda não demonstra correlação entre instâncias da API, banco e coletor.

## Pendências para liberação

| Item | Próxima ação real |
|---|---|
| Certificado INPI | Aguardar concessão, baixar e conferir o certificado; não tratar o protocolo como certificado. |
| AFD misto | Resolver a interpretação de encadeamento por fonte competente e confrontar vetores; manter `INTERPRETACAO_AFD_MISTO_PENDENTE`. A nova consulta oficial não trouxe vetor que elimine a dúvida. |
| Histórico e cadastros | Concluir transição prospectiva com migration 023 e validação no destino; conferir CPFs/empregador com documentos reais. Lacuna anterior não é corrigida inventando fatos ou recalculando hashes. |
| Exceções AEJ | Completar o tratamento específico das exceções não suportadas, sem tornar AEJ do dia requisito para recibo por batida. |
| Hora e indisponibilidade | Medir API/banco/coletor, implantar monitor autorizado e ensaiar falhas/retorno; não inferir retorno de energia de um reinício de processo. |
| ARP | Restauração PostgreSQL sintética local demonstrada no complemento abaixo. Ainda faltam prova no destino oficial, retenção e redundância independente; não confundir com o backup do cofre de PDFs. |
| Coletor físico | APK21 1.1.5(21), pacote separado de homologação, instalado no S25 Ultra SM-S938B/Android 17. Cadastro/reconhecimento, force-stop/reabertura, offline e atualização com fila preservada ensaiados localmente. Ainda faltam reboot físico, bateria ampliada de falhas/permissões e versão/configuração definitiva de produção. |
| Acesso do trabalhador | Demonstrar acesso autenticado e individual após cada marcação e extração de no mínimo 48 horas sem depender do WhatsApp. Zero acessos no cofre real; testes locais não substituem o ensaio instalado. |
| Atestado | Preparar versão efetiva/destinatário real e assinar pessoalmente com e-CPF A3 após fechar os ensaios, usando PIN somente na interface local. |
| Publicação e liberação | Publicação consolidada autorizada, validação do destino e instalação conjunta do novo processador/política; registrar o corte efetivo e liberar só novas marcações. Nenhuma publicação nesta rodada. |

## Validação

- Python assinador/cofre/processador: 45 testes aprovados, incluindo sete novos testes de corte, política inválida, reavaliação e preservação de consulta.
- Integração JS → Python real → SQLite/acesso isolados: 22 casos aprovados; dublê de assinatura continua explícito nos cenários que o usam. Não é emissão fiscal real.
- Monitor Python: sete testes aprovados.
- Script Windows: análise sintática sem erros; execução elevada ainda não comprovada.
- Lint, verificação do manual e TypeScript aprovados. Não foi feito build remoto nem executado o prebuild com migrations.
- Ajuda/manual revisados: não há novo controle nem mudança de instrução de tela; ajuste é operacional privado. A ajuda vigente já explica confirmação WhatsApp, bloqueios e acesso revogável. Instruções de implantação e corte ficam neste documento.

## Fontes primárias consultadas

- [MTE — perguntas e respostas REP](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP), itens 40, 44 e 45.
- [MTE — leiaute AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf).
- [MTE — modelo do atestado](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/modelo-do-atestado-tecnico-e-termo-de-responsabilidade.pdf).
- [NTP.br — Windows](https://www.ntp.br/guia/windows/).
- [Microsoft — ferramentas do Windows Time](https://learn.microsoft.com/pt-br/windows-server/networking/windows-time-service/windows-time-service-tools-and-settings).

## Complemento — sincronismo Windows executado com assistência

Após o usuário informar dificuldade para executar, foi aberta a confirmação UAC e executado o script com privilégio administrativo. O PowerShell Windows antigo precisou de `RemoteSigned` somente para o processo elevado; a política permanente de execução não foi alterada. Um primeiro ensaio revelou parada do W32Time por gatilhos de workgroup, apesar de os eventos 35/37 confirmarem resposta válida do NTP.br. A correção conserva/exporta os gatilhos anteriores e remove os gatilhos de início/parada, mantendo início automático, conforme [orientação da Microsoft para workgroup](https://learn.microsoft.com/en-us/troubleshoot/windows-client/active-directory/w32time-not-start-on-workgroup).

Após corrigir: W32Time em execução e automático, fonte `a.st1.ntp.br,0x8`, indicador de salto 0, estrato 2, última sincronização bem-sucedida registrada. Três amostras NTP independentes apresentaram desvios estimados de -1,13 ms, -2,14 ms e -0,56 ms. A configuração anterior, transcrições e evidência JSON estão em `C:/Users/hygor/.codex/private-config/repp-hora-windows/`.

A pendência de execução administrativa inicial deste Windows foi resolvida. Ainda faltam prova após reinício/falha e correlação API/PostgreSQL/coletor; não marcar a evidência global HLB como aceita apenas com este resultado. Sem alteração de batidas, pacote INPI, certificado ou ativação/envio de comprovantes.

## Complemento — APK21 e restauração PostgreSQL local

Atualização de 06/11/2026, exclusivamente local e sem novos custos. O relatório
físico está em `C:/dev/ponto-apk20-isolado/docs/APK20-ENSAIO-ISOLADO-20261106.md`,
commits locais `1ec08f02` e `04f279cb`. O APK21 mantém o motor/modelos faciais;
o usuário confirmou reconhecimento antes e depois da atualização. Uma batida
e sua foto persistiram na atualização 20→21 e ambas as filas zeraram após
restabelecer o endpoint USB isolado. O checklist completo não foi aprovado.

O ensaio de restauração usou somente a imagem PostgreSQL 17 já disponível
localmente, container exclusivo e dados sintéticos criados pelos dez testes de
concorrência da ARP/histórico fiscal (10/10 aprovados). Nenhum acesso de banco
ou credencial de produção foi usado.

- Origem `k110_isolado`, destino novo `k110_restaurado`.
- `pg_dump --format=custom --no-owner` e `pg_restore --exit-on-error`.
- 20 tabelas, 269 linhas, incluindo 97 eventos e 97 registros fiscais.
- Conteúdo de todas as tabelas comparado por quantidade e digest da ordenação
  determinística das linhas; funções, triggers, políticas e configuração RLS
  também idênticas antes/depois.
- UPDATE, DELETE e TRUNCATE CASCADE de eventos recusados pelo trigger de
  imutabilidade após a restauração; comparação final confirmou conteúdo intacto.
  O primeiro TRUNCATE simples foi recusado pela chave estrangeira; o ensaio foi
  reforçado com CASCADE para verificar o trigger, sem enfraquecer a assertiva.
- SHA-256 do backup sintético:
  `50c18d4585d248c4468ef85ed8f60288bd4eb75a1896f6f54ea1fea507a50360`.
- Script, backup e resultado JSON em
  `C:/Users/hygor/.codex/private-config/repp-restauro-20261106/`.
  O container descartável foi parado após a execução.

Limite: restauração no mesmo computador não demonstra backup da base oficial,
retenção ao longo do tempo, recuperação em desastre ou redundância em outro
volume/provedor. Esses itens permanecem pendentes; nenhum gate fiscal foi
liberado ou assinado a partir deste ensaio.

Consulta atual do Windows confirmou W32Time ainda sincronizado com
`a.st1.ntp.br,0x8`, estrato 2, indicador de salto 0 e última sincronização
bem-sucedida às 20:44:14 em America/Bahia. Isso não substitui a medição
conjunta da API, PostgreSQL e coletor.

Foi encaminhado ao chat RH o resultado do APK21 e a solicitação de conferir os
documentos já disponíveis para CPFs/inscrição do empregador. O retorno informou
que a conferência documental continua pendente; não houve alteração de registros.

## Complemento — acesso individual e validação AEJ

O ensaio local de acesso com acervo populado confirmou PDF íntegro, isolamento
por empresa/titular, disponibilidade das últimas 48 horas, paginação, rotação,
revogação e expiração por HTTP real. Corrigiu download com identificador vazio
que retornava a listagem do próprio titular. O validador AEJ passou a recusar
oito adulterações que já eram recusadas pelo gerador. Foram 182 testes
JavaScript e 50 Python aprovados, com cinco ensaios PostgreSQL não executados
nesta rodada. Detalhes, fontes, limites e preservação dos ZIPs INPI em
`PONTO-ACESSO-AFD-AEJ-VALIDACAO-20261106.md`.

Mantidos o bloqueio da interpretação AFD misto e a pendência de ensaio do
acesso instalado com comprovante oficialmente assinado. Não foram alteradas
evidências privadas, assinaturas, processador permanente, produção ou política
de corte. Nenhum comprovante ou histórico foi enviado.
