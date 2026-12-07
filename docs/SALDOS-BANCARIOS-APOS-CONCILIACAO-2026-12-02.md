# Saldos bancários indisponíveis após conciliação

## Publicação do selo de 30/11 na consulta diária

O commit `3d4f6f14`, preparado sobre `07d0b8a0`, publicou as travas e o selo de 30/11 no agendamento do Banco Inter. A evidência entrou como variável sensível exclusiva de produção. O selo de 01/12 foi preservado. A Vercel fez um build, promoveu a mesma implantação para `erp.marcelleng.com.br` e manteve o horário de 08h da Bahia. A rota da implantação respondeu 401 ao teste sem credencial. A revisão passou em 28 testes selecionados e em `npm run validate:local`. [Implantação na Vercel](https://vercel.com/hygor-s-projects1/mrc/9FqbAAGNxVYepgs2zac6BGcG1TCY)

A execução manual pelo agendador às **17h58 da Bahia de 02/12/2026** consultou o Inter e confirmou **cinco movimentos em 30/11 e três em 01/12**, todos já registrados. O log da implantação registrou o resultado `ok`, com zero novos, zero bloqueados, zero criados e `dreUnchanged: true`. A rotina usa conexão somente leitura. A comparação das fotografias antes e depois confirmou os mesmos cinco movimentos, cinco vínculos de origem, seis faturas e seis baixas de locação. [Logs da consulta](https://vercel.com/hygor-s-projects1/mrc/logs?requestPaths=%2Fapi%2Finter-daily)

O DRE autenticado da MRC exibiu os valores abaixo após a execução, com a indicação de saldos confirmados pelo Banco Inter.

| Competência | Saldo inicial | Saldo final | Receita líquida | Resultado líquido |
| --- | ---: | ---: | ---: | ---: |
| Novembro de 2026 | R$ 0,00 | R$ 3.444,88 | R$ 5.368,00 | −R$ 1.554,31 |
| Dezembro de 2026, até 02/12 | R$ 3.444,88 | R$ 4.627,74 | R$ 4.780,00 | −R$ 3.377,14 |

## Cinco sobreposições de 30/11/2026

A consulta à API do Inter encontrou cinco movimentos em 30/11 na conta da MRC. Cada um correspondeu a uma única linha do OFX original de 27/11 a 01/12, pela mesma conta, data, valor com sinal e nome da contraparte. O FITID confirmou a ligação de cada linha original com o ERP. As referências do Inter e do OFX são diferentes e foram atestadas para esse dia usando o conjunto completo e o fechamento bancário.

| Movimento | Valor | Vínculo conciliado conferido |
| --- | ---: | --- |
| Crédito | R$ 400,00 | Recebimento de locações |
| Crédito | R$ 1.500,00 | Recebimento de serviços |
| Crédito | R$ 2.368,00 | Baixa conjunta de seis faturas de locação |
| Débito | R$ 800,00 | Despesa de pessoal administrativo |
| Débito | R$ 1.000,00 | Despesa de pessoal administrativo |

O Inter confirmou **R$ 976,88** na abertura e **R$ 3.444,88** no fim de 30/11. As entradas de R$ 4.268,00 e as saídas de R$ 1.800,00 explicam a variação de R$ 2.468,00. Ao descontar os R$ 200,00 de 01/12 que constam no mesmo OFX, o saldo final de R$ 3.644,88 volta ao fechamento de R$ 3.444,88. No recorte de novembro, o Inter informou R$ 0,00 de abertura e R$ 3.444,88 de encerramento.

A baixa conjunta manteve uma única entrada no caixa. O DRE reconheceu os R$ 2.368,00 pelas seis baixas confirmadas, sem somar o recebimento avulso à receita. A projeção e o memorial foram comparados antes e depois com o código da versão em produção, sobre dados reais em conexão somente leitura.

| Competência | Receita líquida | EBITDA e resultado líquido |
| --- | ---: | ---: |
| Novembro de 2026 | R$ 5.368,00 | −R$ 1.554,31 |
| Dezembro de 2026, até a conferência | R$ 4.780,00 | −R$ 3.377,14 |

A evidência local de 30/11 foi selada em arquivo próprio, protegido contra sobrescrita e com SHA-256 fixado na configuração local. A trava reconfere a origem, as identidades do Inter, o vínculo financeiro e, para a baixa conjunta, a lista e o valor de cada parcela. Divergências bloqueiam a conferência. A correspondência por contraparte fica restrita ao dia atestado. O selo de 01/12 continua válido em conjunto com o de 30/11.

A validação real com `node artifacts/saldo-conciliacao-20261202/seal-inter-nov30.mjs --seal` confirmou 5 de 5 em 30/11 e 11 de 11 de 30/11 a 02/12. A repetição com a ordem invertida teve o mesmo resultado, sem comando de importação. Uma nova leitura confirmou a mesma fotografia da base. A API do banco chegou a limitar uma tentativa e a conferência foi concluída numa consulta posterior. Com os selos carregados da configuração local, `node scripts/review-inter-daily.mjs --start 2026-11-30 --end 2026-12-02` confirmou 11 já registrados, zero novos, zero pendências e DRE idêntico. Os 14 testes selecionados passaram e `npm run manual:check` confirmou o manual. O selo desta rodada foi aplicado localmente, sem publicação ou gravação financeira em produção.

## Consulta diária em produção

O commit `07d0b8a0` ativou a conferência dos dois últimos dias completos do Banco Inter na Vercel às **08h da Bahia**. O painel de agendamentos mostrou a tarefa ativa às 11h UTC. Pausei a automação do Codex neste computador após essa confirmação. A rota usa a credencial do agendador, consulta a base da MRC com transporte que recusa gravações e valida a evidência canônica pelo hash selado. A conferência sinaliza divergências nos logs e preserva as projeções e os fechamentos do DRE. [Agendamento na Vercel](https://vercel.com/hygor-s-projects1/mrc/schedules/cron-jobs)

A execução manual pelo painel do agendador processou 30/11 a 01/12, o recorte completo disponível naquele horário. O log confirmou oito movimentos consultados, três reaproveitados, cinco sobreposições bloqueadas em 30/11, zero lançamentos novos e DRE inalterado. A tentativa de chamada direta com uma credencial local anterior recebeu 401. A execução autenticada pelo painel conferiu a rota real. [Logs da função](https://vercel.com/hygor-s-projects1/mrc/logs?requestPaths=%2Fapi%2Finter-daily)

Depois da ativação, a mesma rotina publicada foi executada localmente no recorte específico de **01/12 a 02/12**, consultando o Inter e a base de produção em modo somente leitura. Resultado: **seis já registrados, nenhum novo, nenhuma pendência e DRE idêntico**. A comparação antes e depois confirmou os mesmos seis lançamentos e os mesmos seis vínculos. No DRE autenticado da MRC em produção, os saldos do Inter continuaram em **R$ 3.444,88** e **R$ 4.627,74**, com receita líquida de **R$ 4.780,00** e resultado líquido de **−R$ 3.377,14**. Passaram 61 testes selecionados e a validação local. [Implantação ativa](https://vercel.com/hygor-s-projects1/mrc/HqxU2LFJ5gcsFN7B85g4DgQYhjv7)

## Publicação autorizada em 02/12/2026

O commit `ca552b65`, preparado sobre `33e22817`, publicou a consulta direta de saldo da MRC no ERP. O servidor reaproveitou as credenciais de produção do Inter já configuradas e limitou a consulta autenticada à conta autorizada. Essa primeira publicação levou a consulta de saldo e a referência de OFX verificado. O fluxo de gravação da Conciliação publicado anteriormente foi preservado.

O build de produção ficou pronto em uma única implantação. Após conferência dos arquivos compilados, a mesma implantação foi promovida para o domínio do ERP. A sessão autenticada da MRC exibiu no DRE a abertura de **R$ 3.444,88** e o saldo final de **R$ 4.627,74** para 01/12 a 02/12, ambos confirmados diretamente pelo Inter. A receita líquida continuou em **R$ 4.780,00** e o resultado líquido em **−R$ 3.377,14**. O quadro foi verificado em desktop e celular nos temas Preciso e Noite. [Implantação na Vercel](https://vercel.com/hygor-s-projects1/mrc/4jfh99iXNfyCe7zU95j6RHW7N9wi)

A leitura dos seis movimentos conciliados e seus seis vínculos financeiros antes e depois da publicação produziu a mesma assinatura. Nenhum comando de importação ou reconciliação foi executado na conferência. Passaram 56 testes selecionados, a validação local de lint, arquitetura, tipos e build e o detector de interface.

## Implementação local da consulta direta

O DRE consulta o Inter pelo endpoint autenticado `financial-inter-bank-balance`. O servidor usa a mesma permissão de leitura de posição bancária do DRE e valida a empresa, a conta cadastrada e o número da conta autorizada no Inter. O certificado e a chave ficam no servidor. O token é reutilizado até perto da expiração e a resposta do mesmo período é reutilizada por um minuto, incluindo pedidos simultâneos. Nenhum movimento é importado por essa consulta.

O saldo disponível do dia anterior ao início e o saldo disponível no fim do recorte vêm da API. A resposta válida prevalece sobre o OFX somente para a conta e o período solicitados. Em caso de indisponibilidade ou resposta inválida, permanece a fonte bancária anterior válida. Quando o Inter fornece os saldos, entradas e saídas continuam vindo do ERP e o quadro informa essa diferença de fonte. A regra de fechamento mensal fica fora dessa mudança de apresentação, pois continua sujeita à validação da cobertura do extrato. [API Banking do Inter](https://developers.inter.co/references/banking)

Para ativar o acesso real, um operador responsável deve criar ou habilitar uma integração de leitura de saldo e extrato no **Inter Empresas**, autorizada para a conta corrente usada no ERP. Depois, configurar as seguintes variáveis no processo que executa a API do ERP e reiniciá-lo. O arquivo `.env.example` inclui os campos vazios. [Como criar uma integração Inter Empresas](https://developers.inter.co/)

| Variáveis do servidor | Valor a configurar |
| --- | --- |
| `INTER_COMPANY_ID` e `INTER_ERP_ACCOUNT_ID` | Empresa `mrc` e ID `7h7hab5wwcmb` da conta do Inter conferida no ERP. |
| `INTER_ACCOUNT_NUMBER` | Número da conta autorizado pelo banco, com dígito e na mesma composição do cadastro do ERP. |
| `INTER_CLIENT_ID` e `INTER_CLIENT_SECRET` | Credenciais da integração habilitada com escopo `extrato.read`. |
| `INTER_CERT_PATH` e `INTER_KEY_PATH` | Caminhos absolutos aos arquivos PEM de certificado e chave privada correspondentes, fora do repositório. |

Após a configuração, a homologação consiste em abrir o DRE local, escolher a conta e comparar a indicação **Banco Inter** e os dois saldos com a posição do banco no mesmo recorte. O ensaio automatizado injeta o transporte para simular a resposta do Inter. O saldo real e o certificado da conta ainda precisam de homologação. A contribuição local implementa a leitura de saldos. A importação automática do extrato do Inter continua fora desse fluxo.

O ensaio atualizado com os três registros reais, lidos em modo somente leitura, passou pela simulação de reaproveitamento dos IDs e pela seleção da posição direta no DRE. O razão, a projeção mensal e o conteúdo dos registros permaneceram iguais. Foram reaproveitados três movimentos, com zero novas transações e seis repetições de conciliação rejeitadas. Os valores da resposta simulada servem apenas ao teste. Nenhuma publicação ou gravação financeira foi executada.

Validação em 02/12/2026. Passaram os 43 testes selecionados do adaptador, posição bancária, evidência OFX e conciliação, além de `npm run validate:local`. A ajuda foi atualizada e o manual regenerado. Os quatro cenários de navegador passaram sobre a compilação local com resposta Inter simulada. As capturas confirmam a origem do saldo e o layout nos temas Preciso e Noite em 390 e 1440 px, em `artifacts/saldo-conciliacao-20261202/browser/`.

## Homologação no servidor local

### Consulta diária do extrato

A automação **Consulta diária do extrato do Banco Inter** ficou ativa no Codex às **08h no horário da Bahia**, nesta máquina. A rotina consulta os dois últimos dias completos, valida a evidência canônica local, usa a mesma trava de duplicidade do ERP e confere a projeção mensal das competências envolvidas. Fechamentos já aprovados são lidos pelos registros oficiais. O executor usa o cofre do Windows e independe do servidor web local. Movimentos novos ou sobreposições sem prova são informados para revisão. Todas as leituras da base do ERP usam transporte restrito a GET e HEAD.

Para repetir o teste, execute `node scripts/review-inter-daily.mjs --start 2026-12-01 --end 2026-12-02`. Duas execuções consecutivas reconheceram os **seis movimentos já registrados**, com **zero novos, zero pendências no recorte e DRE idêntico**. O recorte automático disponível em 02/12 era 30/11 a 01/12 e foi bloqueado por uma sobreposição fora da evidência confirmada. O bloqueio manteve zero gravações e o DRE das duas competências. Passaram 25 testes selecionados.

Após recarregar o DRE local da MRC, a tela confirmou **R$ 3.444,88** de saldo inicial e **R$ 4.627,74** de saldo final diretamente no Inter, além de **R$ 4.780,00** de receita líquida e **−R$ 3.377,14** de resultado. Em verificação somente leitura da interface publicada, os 85 arquivos JavaScript alcançáveis não continham a consulta direta de saldo do Inter. A captura com saldos indisponíveis não mostra a URL. Nenhuma gravação em produção ou publicação foi executada.

### Três sobreposições de 1º de dezembro

O OFX original, o extrato direto e o ERP foram conferidos em 02/12/2026. Os três movimentos de 01/12 fecharam o dia inteiro do Inter, com saldo de abertura de **R$ 3.444,88**, movimento líquido de **−R$ 603,43** e saldo final de **R$ 2.841,45**. O OFX verificado com o dia completo continha os três movimentos e a mesma referência de saldo. O crédito de R$ 200,00 já estava registrado em um OFX anterior e aparece como movimento compartilhado na verificação do OFX completo.

| Movimento | Vínculo existente conferido no ERP |
| --- | --- |
| Crédito de R$ 2.174,00 | Um recebimento avulso de locação |
| Crédito de R$ 200,00 | Um recebimento avulso de locação, preservado no OFX de origem |
| Débito de R$ 2.977,43 | Um pagamento da despesa de aluguel da empresa, competência dezembro de 2026 |

O OFX e a API usam identificadores diferentes nessas três linhas. A evidência local exige as duas fontes completas, mesma conta e dia, valor com sinal, nome exato normalizado, saldo conferido e um vínculo único. A evidência foi criada uma vez, com o conteúdo validado por SHA-256 no reinício do ERP local. A consulta bloqueia mudanças no OFX original, nos identificadores bancários, na data, nos valores ou nos vínculos e mantém a exigência de identidade bancária na regra geral. A exceção documentada só vale no servidor local de revisão e o cliente não pode fornecer nem alterar essa evidência.

O ensaio real e a tela após reiniciar retornaram **3 já registrados e 0 novos** para 01/12 e **6 já registrados e 0 novos** para 01/12 a 02/12. O DRE mensal permaneceu com **R$ 4.780,00** de receita líquida e **−R$ 3.377,14** de EBITDA e resultado líquido. A posição direta de 01/12 a 02/12 permaneceu **R$ 3.444,88** na abertura e **R$ 4.627,74** no fim do recorte. A primeira consulta teve HTTP 503 nos serviços do banco. A conferência foi concluída após a retomada da resposta. Passaram 40 testes selecionados. A rota de gravação recebeu 403 no servidor local. Não houve gravação em produção nem publicação.

### Extrato direto na Conciliação

O caminho **Conciliação → Consultar Banco Inter** usa as mesmas credenciais, conta e autenticação da posição bancária. A consulta valida todas as páginas retornadas e mostra quantos movimentos já existiam e quantos são novos. Na operação com gravação habilitada, a confirmação relê o extrato, valida a prévia e executa o mesmo comando transacional de importação usado pelo ERP. Apenas movimentos novos entram no motor de conciliação automática. O servidor bloqueia divergências de identidade, conta ou período e reavalia a identidade bancária antes de gravar, inclusive quando o OFX chega depois do Inter. O modo local de revisão aceita apenas a consulta.

Em 02/12/2026, a API real retornou os três movimentos esperados. Os créditos de **R$ 1.226,00** e **R$ 1.180,00** e o débito de **R$ 619,71** já estavam conciliados. O teste em memória executou a importação e a repetição com as linhas reais. Resultado de cada tentativa: **três reaproveitados, zero movimentos novos, zero lançamentos e DRE idêntico**. No período de 01/12 a 02/12, três linhas de 01/12 coincidiram com movimentos locais por data e valor, mas sem identidade bancária suficiente para reconhecer o vínculo. O lote foi bloqueado.

O Inter confirmou novamente **R$ 3.444,88** de saldo inicial e **R$ 4.627,74** de saldo final. A tela local manteve esses valores, receita líquida de **R$ 4.780,00** e resultado líquido de **−R$ 3.377,14**. O ensaio de importação real permaneceu em memória. O teste isolado com um movimento novo confirmou uma única baixa automática e protegeu contra a repetição pelo OFX. A API de revisão recusou a confirmação de importação com 403. Passaram 270 testes selecionados, incluindo a API de DRE com banco descartável, e a validação local de lint, design, manual, arquitetura, tipos e build. O diálogo foi conferido nos temas Preciso e Noite, em 390 px e 1440 px, com botão de consulta, foco e mensagem de resultado visíveis. Nenhuma gravação em produção ou publicação.

### Reinício e resultado mensal

Para iniciar o ERP de revisão no Windows, execute `node scripts/finance-real-data-preview.mjs` neste checkout. Com `LOCAL_FINANCE_REVIEW_INTER_VAULT=1` no `.env.local`, o servidor abre o cofre protegido pelo DPAPI do usuário do Windows, usa o build local existente e consulta no escopo da MRC. O ZIP original do Inter precisa permanecer disponível no caminho cadastrado no cofre. O certificado e a chave são lidos do ZIP em memória. O segredo da integração fica fora do Git e do `.env.local`.

O relatório mensal agora usa a mesma projeção canônica no servidor de revisão e na API padrão. A revisão monta o resultado em memória quando falta uma projeção atual, respeita o memorial e os fechamentos congelados e responde sem persistir eventos. A seleção desse modo é feita no servidor. O modo local mantém os comandos de escrita bloqueados, recusa escritas e RPC no acesso à base de produção e preserva o limite de tentativas de autenticação em memória.

Após iniciar um processo novo com o comando acima, a sessão autenticada da MRC exibiu em dezembro de 2026 abertura de **R$ 3.444,88** e fechamento de **R$ 4.627,74**, ambos com a indicação do Banco Inter. O painel mensal voltou a mostrar faturamento e receita líquida de **R$ 4.780,00**, EBITDA e prejuízo líquido de **R$ 3.377,14**. A suíte selecionada aprovou 54 testes, incluindo equivalência entre a resposta em memória e a persistida em banco descartável, preservação do fechamento congelado e ausência de alterações no banco durante a revisão. O manual foi conferido. Sem gravação financeira em produção ou publicação.

### Primeira confirmação com a API

Na homologação com as credenciais fornecidas em 02/12/2026, o Inter retornou HTTP 200 na autenticação, nas duas consultas de saldo e no extrato do período. A chave e o certificado foram lidos em memória do ZIP original. As credenciais ficaram no processo local, sem valores gravados no repositório ou nos logs. O servidor ficou em `http://127.0.0.1:4192`, com o build local e escopo de empresa habilitado. A consulta foi conferida na sessão autenticada da MRC.

O quadro **Saldo em conta** do DRE exibiu **R$ 3.444,88** de abertura e **R$ 4.627,74** de fechamento, com a indicação de confirmação direta pelo Inter até 02/12/2026. O saldo final do OFX era **R$ 2.841,45**. A diferença de **R$ 1.786,29** foi resolvida pela prioridade da API no quadro, sem reclassificar receitas ou despesas. O painel de resultado mensal avisou que a projeção canônica não pôde ser atualizada. A revisão mantém bloqueada a gravação necessária para materializar essa projeção.

O extrato direto retornou seis movimentos no recorte. Cada um dos três casos verificados correspondeu a exatamente um movimento do Inter pelo identificador bancário, data e valor, e a um vínculo financeiro já existente no ERP. A repetição em memória reaproveitou três registros e produziu zero duplicatas e zero lançamentos. A projeção do DRE usada no ensaio permaneceu idêntica. Nenhuma escrita financeira ou publicação foi executada.

Passaram 40 testes do Vitest em cinco arquivos, incluindo a leitura do ZIP original em memória, além de `npm run manual:check`. O roteiro de operação da ajuda continua o mesmo.

### Rodadas anteriores

Na rodada de 02/12/2026, o ERP de revisão foi iniciado em `http://127.0.0.1:4192`. A ação de saldo do Inter passou a ser permitida pela política local de leitura. A requisição sem sessão recebeu 401 e a tentativa de executar o comando de conciliação pela revisão local recebeu 403. A conta existente foi vinculada no `.env.local`, ignorado pelo Git. Client ID, Client Secret, certificado e chave ainda precisam ser configurados para validar a resposta real do Inter.

Na leitura do DRE para 01/12–02/12, o OFX forneceu a referência de saldo de **R$ 2.841,45** em 02/12 e permitiu reconstituir a abertura de **R$ 3.444,88**. Os quatro testes de navegador passaram com resposta do Inter simulada e verificaram a prioridade sobre o OFX. Esses saldos do OFX permanecem distintos de uma consulta direta à API.

Na releitura da base, os movimentos de **+R$ 1.226,00**, **+R$ 1.180,00** e **−R$ 619,71** tinham um vínculo financeiro cada. A simulação com a mesma identidade reaproveitou os três registros, rejeitou duas tentativas de reconciliação por movimento e manteve o DRE idêntico. Não houve importação de extrato do Inter nem gravação financeira.

Passaram 39 testes do Vitest em cinco arquivos e quatro cenários do Playwright em dois temas e duas larguras. O manual foi conferido com `npm run manual:check`. A liberação da consulta no servidor local de revisão não altera os passos da ajuda. Nenhuma publicação foi executada.

Na revalidação após reiniciar o servidor, a consulta de status confirmou resposta 200 e gravações financeiras bloqueadas. O `.env.local` efetivamente lido pelo servidor ainda tinha apenas o vínculo da conta. Os quatro campos de autenticação e certificado estavam ausentes, e o leitor não enviou requisições ao Inter. A leitura atual da base confirmou os mesmos dois saldos de referência do OFX. A repetição do ensaio com os três movimentos manteve o DRE, reaproveitou três registros e gerou zero duplicatas e zero gravações.

## Integração direta com o Inter Empresas

A API Banking do Inter é a fonte indicada para dar prioridade à posição consultada diretamente no banco. O SDK oficial confirma **`GET /banking/v2/saldo`** com parâmetro `dataSaldo`, **`GET /banking/v2/extrato/completo`** para consultar movimentos e token em **`/oauth/v2/token`**, com escopo de leitura `extrato.read`. O modelo de saldo distingue o disponível dos valores bloqueados. A integração requer ativação no Inter Empresas, credenciais da aplicação e certificado do cliente. [API Banking](https://developers.inter.co/references/banking) · [SDK oficial do Inter](https://github.com/inter-co/pj-sdk-java)

1. Vincular a conta existente do ERP à conta autorizada no Inter, por empresa e conta corrente. Consultar pelo servidor, com certificado e chaves em armazenamento seguro, token reutilizado até a expiração e seleção explícita da conta quando houver mais de uma. Restringir a operação à leitura.
2. Consultar a posição no dia anterior à abertura e na data final para a mesma conta, além de todas as páginas do extrato do intervalo. Registrar data e hora da consulta e modalidade do saldo. Identificar separadamente o saldo disponível e valores bloqueados, sem tratar diferenças de modalidade como divergências contábeis.
3. Entregar essa confirmação pelo fluxo de leitura de `dreBankSource`, com as permissões já aplicadas ao saldo do DRE. Para o mesmo recorte confirmado, a API tem prioridade sobre o OFX. Se a API falhar ou não cobrir o recorte, conservar a referência válida disponível e indicar sua origem e data. Divergências entre os saldos e o extrato ficam para conferência. A consulta de saldo não gera receita, despesa, liquidação nem fechamento.
4. Antes de importar movimentos da API, procurar identidade bancária estável na mesma empresa e conta. Para Pix, usar o EndToEndId exato quando o banco o disponibilizar, conferir data, direção e valor e reaproveitar o ID do ERP e o vínculo existente. Se faltar identidade, houver mais de um candidato ou os dados divergirem, encaminhar para revisão. A confirmação futura deve ocorrer na mesma transação de gravação da importação, para cobrir reexecuções e chamadas concorrentes.

### Teste dos três movimentos de 02/12

A leitura da empresa MRC encontrou os três movimentos já conciliados, cada um com EndToEndId e um único lançamento associado. Os créditos de **R$ 1.226,00** e **R$ 1.180,00** têm recebimentos gerados. O débito de **R$ 619,71** está vinculado a uma despesa existente. O teste reaplicou, em memória, os comandos de confirmar rateio e de vincular pagamento. O servidor rejeitou as seis repetições, com a base, o razão e a projeção mensal do DRE iguais.

A simulação da resposta do Inter usou os três identificadores que já estavam no ERP, sem persistir ou imprimir esses identificadores. Com chaves novas, o importador atual teria aceitado **três duplicatas bancárias**. Ao confirmar a identidade exata na mesma conta e reutilizar os IDs e as chaves existentes, a mesma simulação reaproveitou os **três registros**, criou **zero movimentos e zero lançamentos financeiros** e preservou o DRE. O teste também rejeitou a correspondência por EndToEndId quando a conta ou o valor divergiam.

Na etapa de especificação, a resposta da API usada no teste foi simulada. A homologação real continua dependendo da configuração descrita acima.

Comando do ensaio `node artifacts/saldo-conciliacao-20261202/test-inter-reconciliation.mjs`. Evidência sanitizada em `artifacts/saldo-conciliacao-20261202/inter-reconciliation-proof.json`.

**Correção local de 02/12/2026.** O quadro Saldo em conta prioriza a posição comprovada pelo OFX da conta, com a data de referência e os totais do mesmo arquivo. Quando existem movimentos fora dessa cobertura, o quadro indica a quantidade e o atalho abre a Conciliação para todo o período solicitado. Um fechamento conferido posterior continua disponível. OFXs com a mesma data e saldos incompatíveis exigem revisão.

Na releitura da conta do Banco Intermedium S/A, a versão local apresentou **R$ 3.444,88 de saldo inicial**, reconstituído pelas linhas do arquivo, e **R$ 2.841,45 de saldo final informado pelo banco**, com referência em 02/12/2026. Os três movimentos adicionais continuaram disponíveis na Conciliação e foram sinalizados como fora da cobertura. A fonte bancária disponível para esta conta é o OFX arquivado. A correção não introduz consulta em tempo real ao Banco Inter.

A mudança atua no cálculo do quadro de consulta. O teste reproduziu a conciliação e confirmou a preservação da evidência e a ausência de duplicação ou criação de movimentos pela consulta. A validação do fechamento mensal continua exigindo cobertura integral. A ajuda do DRE foi atualizada e o manual regenerado. Sem escrita na base real ou publicação.

Validação da correção aprovada em 38 testes de cinco arquivos, sete cenários de reprodução e quatro cenários de navegador, nos temas Preciso e Noite em 390 e 1440 px. A compilação local, os controles de design e a checagem do manual também passaram. A primeira execução de navegador falhou ao carregar o servidor de desenvolvimento. Os quatro cenários passaram ao executar sobre a compilação local isolada, com a API simulada. Evidências da interface em `artifacts/saldo-conciliacao-20261202/browser/`.

Diagnóstico de 02/12/2026, solicitado a partir da imagem do DRE Gerencial. **Na ocorrência examinada, o DRE perde uma referência bancária utilizável porque existem movimentos da conta fora do OFX original arquivado e não há fechamento bancário confirmado.** A conciliação isolada, mantendo a cobertura do OFX, preservou os saldos nos testes.

Foram consultados o código, a base real em modo somente leitura e uma reprodução sintética local. Não houve alteração de lançamento, saldo inicial da conta, arquivo original, fechamento, regra de cálculo ou código do app. Nenhuma publicação, migration ou escrita na produção foi executada.

## Evidência do caso

A conta exibida é **Banco Intermedium S/A**, na empresa `mrc`. A empresa `arcd` foi distinguida na leitura e não tem a movimentação exibida na imagem; não se utilizou uma fotografia antiga do período anterior à separação de empresas.

O OFX verificado mais recente tem intervalo de **01/12 a 02/12/2026**, saldo de arquivo de **R$ 2.841,45** e três movimentos de 01/12, incluindo um movimento compartilhado com importação anterior. Esse saldo é uma referência temporal do arquivo, não uma confirmação do saldo atual após novos lançamentos.

Há também três movimentos de 02/12 na mesma conta, em lotes **sem original OFX** e sem FITID:

| Movimento | Valor | Criação registrada, horário da Bahia | Conciliação registrada |
| --- | ---: | --- | --- |
| Crédito | R$ 1.226,00 | 15h31min47s | 15h32min19s |
| Crédito | R$ 1.180,00 | 15h31min47s | 15h32min32s |
| Débito posterior à imagem | R$ 619,71 | 15h36min46s | 15h37min04s |

Os dois créditos explicam as entradas de **R$ 4.780** da imagem: R$ 2.374 pertencem aos movimentos do OFX e R$ 2.406 aos dois registros adicionais. A saída de **R$ 2.977,43** coincide com a imagem. Na leitura real posterior, o novo débito de R$ 619,71 eleva as saídas para **R$ 3.597,14**. Essa diferença de horário foi preservada no diagnóstico, sem tratar a imagem e a leitura posterior como uma mesma fotografia.

Os movimentos adicionais já existiam antes de serem conciliados. O OFX original continua presente e sua evidência continua válida para os registros que contém. **Não há fechamento bancário cadastrado** para oferecer outra referência nessa conta.

A consulta não conclui que os registros adicionais estejam errados, duplicados ou sem recebimento/pagamento real. Conclui apenas que eles não estão comprovados pelo OFX usado para determinar aqueles saldos.

## Fluxo conferido no código

1. `src/features/conciliacao/ConciliacaoView.jsx` envia o comando ao servidor e adota somente as seções confirmadas da resposta.
2. `api/data.js` executa o comando autorizado; `server/reconciliation-command.js` e as mutações de conciliação alteram a classificação/vínculos financeiros. Não atualizam o saldo fornecido pelo banco no OFX.
3. `server/dre-ofx-evidence.js` verifica o original, conta, datas, valores e identificação dos movimentos. Os OFXs dessa conta continuam produzindo evidências válidas.
4. `server/reconciliation-response.js` / `server/section-patch.js` projetam a resposta e `src/features/workflow/use-workspace-saving.js` mescla o patch ao estado do navegador. O ensaio confirmou a preservação da evidência quando a conciliação não altera a cobertura bancária.
5. `dreAccountPosition`, em `src/domains/financeiro/dre-bank-position.js`, verifica se há movimentos da conta no período que **não pertencem ao OFX candidato nem aos seus movimentos compartilhados comprovados**. Se houver, não usa o saldo desse arquivo como saldo completo da conta. Também impede estender a referência para dias posteriores com novos movimentos não cobertos.
6. Sem OFX que cubra todos os movimentos e sem fechamento confirmado com saldo do banco, a função devolve `state: 'missing'`, `opening: null` e `ending: null`.
7. `src/features/financeiro/DreBankPosition.jsx` traduz esses campos para **“Indisponível”** e apresenta a mensagem genérica sobre falta de fechamento.

Entradas e saídas continuam calculáveis pelos movimentos, por isso permanecem visíveis. Classificação como conciliado, por si só, não comprova o saldo bancário de abertura/encerramento. O contador de pendentes diminui normalmente; isso não é perda de saldo.

## Validação

**Seis cenários locais aprovados**, sem escrita real:

1. OFX completo oferece saldo inicial e final antes de conciliar.
2. Conciliar um débito preserva o OFX, os valores de saldo e o patch do navegador. A classificação reconhece o custo uma vez, sem alterar o movimento bancário original.
3. Adicionar os créditos sem cobertura, ainda pendentes, reproduz exatamente os totais da imagem e o estado indisponível.
4. Conciliar esses créditos mantém o mesmo bloqueio; a evidência do OFX não é apagada.
5. O débito posterior reproduz a posição atual, com saídas de R$ 3.597,14.
6. Um fechamento **sintético**, com abertura e saldo bancário final consistentes, oferece uma referência válida. Nenhum desses valores foi aplicado à conta real.

**37 testes aprovados em cinco arquivos**, sem falhas/pulos na execução final: posição bancária, evidência OFX, resposta de conciliação, comandos de conciliação e patches de seções. O filtro adicional de teste específico do componente `DreBankPosition` não encontrou um arquivo correspondente; não houve teste visual ou autenticação operacional no navegador nesta rodada. No primeiro ensaio, a comparação integral também incluiu o contador de pendentes; a verificação foi ajustada para conferir os saldos e a redução correta desse contador, e a nova execução passou.

Comandos locais principais:

```text
node artifacts/saldo-conciliacao-20261202/inspect-real.mjs
node artifacts/saldo-conciliacao-20261202/reproduce.mjs
node node_modules/vitest/vitest.mjs run src/domains/financeiro/dre-bank-position.test.js server/dre-ofx-evidence.test.js server/reconciliation-response.test.js server/reconciliation-command.test.js server/section-patch.test.js
```

Evidências sanitizadas em `artifacts/saldo-conciliacao-20261202/real-diagnosis.json`, `reproduction.json`, `tests.log` e logs dos ensaios. A leitura utilizou o merge das linhas de domínio da empresa, não somente o JSON principal. Nenhum payload completo, original OFX, CPF, PIN, chave ou token foi gravado nos novos artefatos.

## Como restabelecer a referência

Em **Conciliação → Fechar período · Banco Intermedium S/A**, conferir primeiro a abertura da conta e preencher **“Saldo final no extrato (R$, opcional)”** com o valor efetivamente informado pelo banco. Embora o campo seja opcional para o registro operacional, ele precisa estar informado e coerente para servir como referência bancária no DRE. Não preencher zero ou um saldo calculado apenas para ocultar o aviso.

Outra possibilidade é obter um OFX atualizado que cubra os movimentos adicionais, conferindo a associação aos registros já existentes. Como esses registros não têm FITID, **não se pode garantir deduplicação só por importar novamente**; evitar criar outro movimento para o mesmo recebimento/pagamento ou associar por semelhança de valor/nome.

A mensagem atual poderia distinguir “movimentos sem cobertura no OFX” de “nenhum fechamento cadastrado”. Isso é uma melhoria de explicação identificada, não implementada nesta investigação. Exibir um saldo final estimado sem referência confirmada mudaria a regra de apresentação e não foi aplicado por suposição.

Ajuda/manual foram conferidos como referência do fluxo existente; não houve mudança de controle, regra ou orientação publicada. O diagnóstico está concluído; o saldo real e o fechamento dependem de comprovação bancária, não de correção automática de valores.
