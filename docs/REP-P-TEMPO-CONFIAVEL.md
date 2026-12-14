# REP-P — Fonte de hora e operação auditável

Revisão local: 06/11/2026. Código preparado; monitor e configuração operacional não instalados em produção nesta entrega.

## Fonte atual

`server/ponto-eletronico/tempo/fonte-hora.js` fornece a hora usada no ingresso da ARP e a evidência de verificação. A medição direta existente consulta NTP.br por UDP e registra `ponto_tempo_verificacoes`. O cron existente usa a fonte `ntp`. O monitor opcional usa `monitor_ntp:<empresa>`, impedindo que uma medição operacional de outra empresa seja escolhida.

Sem medição boa, recente e finita, a fonte informa `confiavel=false`, mesmo que o argumento legado `exigirVerificacao` seja falso. O padrão atual é verdadeiro. A ausência de medição não impede a captura original; permanece explícita na evidência e na auditoria. Nunca se reescreve a hora original do aparelho.

| Condição | Resultado |
|---|---|
| desvio efetivo + incerteza até 1 segundo | verificada |
| acima de 1 segundo e até 30 segundos | dentro da tolerância técnica configurada |
| acima de 30 segundos | fora da tolerância, não confiável |
| verificação com mais de 30 horas, futura ou ausente | não confiável |
| leitura do estado operacional falhou | ingresso operacional pendente, sem voltar silenciosamente ao RPC antigo |

Os limites de 1 segundo, 30 segundos e 30 horas são a política implementada. Este documento não certifica que ela, isoladamente, satisfaz todas as exigências legais vigentes.

## Ajuste lógico opcional

O agente `scripts/ponto-monitor/monitor.py` pode medir NTP.br e, com `--ajustar-relogio`, solicitar ajuste lógico. O servidor confere pacote NTP, origem da resposta, estrato 1, tempos de ida/volta, coerência entre relógio monotônico e civil, idade e incerteza. A correção máxima automática é cinco minutos; variação inferior a um segundo apenas guarda medição. Acima desses limites exige investigação, sem aplicação automática.

O ajuste não altera o Windows, a Vercel ou o banco de dados. Ele muda somente a fonte lógica de hora do ingresso REP-P. SQL grava responsável, prova, antes/depois e revisão na mesma transação, além de um tipo 4 para cada estabelecimento ativo. A revisão é conferida sob trava no ingresso; conflito pede nova evidência e uma única tentativa adicional. Há testes de concorrência em PostgreSQL real.

Não confundir a hora do host da API com a hora do servidor PostgreSQL. Registros administrativos gerais continuam com o instante de gravação do banco; os campos antes/depois do ajuste usam o host da API. A correlação das duas fontes e os desvios reais precisam ser medidos no ambiente de destino antes de liberar emissão oficial. Nenhuma medição física foi realizada nesta entrega local.

A amostra NTP é recebida de um monitor autorizado e responsável identificado. SNTP usado aqui não autentica criptograficamente o NTP.br: guardar o pacote e assinar a sonda da API não torna a amostra uma carimbagem do tempo oficial. A credencial do monitor é privilegiada para essa finalidade e deve ficar em configuração privada.

## Disponibilidade e energia

A sonda distingue:

- ARP acessível: estado observado de disponibilidade do registro, código 07.
- ARP retorna falha verificável: estado observado de indisponibilidade, código 08, persistido quando o banco aceitar novamente.
- Assinador/cofre falha: componente de comprovantes indisponível, sem declarar queda da batida.
- Timeout ou queda total da API/rede/monitor: observação inconclusiva; não gerar 08 ou retorno de energia sem prova.

O horário observado da sonda é preservado separado do horário de recebimento. Tipo 6 exporta o horário em que o registro foi gravado, conforme o campo do leiaute; a prova mantém o instante observado para investigação. O monitor não garante detectar uma interrupção mais curta que o intervalo entre sondas e não reconstrói períodos em que ele próprio estava desligado.

Código 02, retorno de energia, exige evento real do equipamento/infraestrutura, não reinício presumido de processo. O mecanismo administrativo autenticado existente permite registrar evidência disponível; nenhuma energia retornada é inventada.

## Operação local e limites

Consulte `docs/PONTO-AFD-OPERACAO-VALIDACAO-20261106.md` para ensaios, configuração prevista e pendências. A migration 023 continua local e sua instalação não ativa empresas automaticamente. Sem configuração explícita, o caminho operacional permanece desabilitado. Não há emissão de PDF, WhatsApp, recuperação de comprovantes ou reenvio de histórico no agente.

Referências primárias: [estrutura do NTP.br](https://www.ntp.br/conteudo/estrutura/), [FAQ NTP.br](https://ntp.br/faq/), [leiaute AFD disponibilizado pelo MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf). O PDF AFD foi obtido e conferido nesta entrega; não substitui a verificação integral dos atos normativos aplicáveis.
