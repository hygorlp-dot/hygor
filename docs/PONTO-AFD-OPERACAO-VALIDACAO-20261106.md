# AFD misto e operação — validação local de 06/11/2026

Base: `927c2fab06e63d8053b1f058be225d20df8f349b`. Branch local: `codex/ponto-afd-operacao-20261106`.

## Escopo e preservação

Entrega exclusivamente local. Nenhum push, PR, deploy, migration em produção, configuração privada real, alteração dos serviços permanentes, envio de WhatsApp ou emissão de comprovantes. Preservadas as batidas originais, hashes, payloads, identificadores e sequência local. Testes usam dados sintéticos identificados e bancos descartáveis.

## AFD misto

`gerarAfd` e `validarAfd` passam a tratar tipos 2/4/5/6/7 juntos. A cadeia SHA-256 usa o campo hash do tipo 7 anterior; administrativos têm CRC quando previsto e não recebem um SHA inventado. A cadeia interna imutável continua distinta da cadeia exportada AFD.

O verificador `scripts/verificar-afd-independente.py` usa somente biblioteca padrão Python, com implementação própria de CRC e SHA-256. Confere tamanhos, datas, CRLF, sequência, contagens, CRC e hashes. A validação completa de campos cadastrais continua também no verificador JS. Nenhum dos dois verifica CAdES ou afirma homologação.

Há vetor sintético misto 2/7/5/6/4/7 e hash esperado estático. Os ensaios detectam adulteração de SHA, CRC e NSR lexical. Filtros preservam a cadeia da origem inteira e fornecem prefixo/âncoras externas quando uma marcação anterior não consta no período. A necessidade desse contexto é explícita; não se reinicia hash no filtro. Alteração de um administrativo com CRC recalculado pode passar na conferência estrutural: a assinatura externa de todo o arquivo continua indispensável.

Fonte oficial obtida em 06/11/2026: [MTE — leiaute AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf), versão 004, seis páginas, SHA-256 `0e7d6c5a967c8e7b211b17e5930a25f26db4db3155a7ed36eac94561bf537cbd`.

A redação cita o hash do registro anterior, caso exista, mas não traz vetor oficial que esclareça uma marcação após administrativo sem campo SHA. A [FAQ oficial REP](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP) não esclarece esse encadeamento. Portanto a implementação é uma interpretação técnica ensaiada, não aprovação normativa. Mantido bloqueio oficial `INTERPRETACAO_AFD_MISTO_PENDENTE`.

## Relógio e indisponibilidade

Foram implementados:

- Estado lógico versionado, com responsável fixado na configuração, correção limitada e registro tipo 4 na mesma transação do ajuste. Medição sem mudança suficiente não cria ajuste fictício.
- Ingresso serializado com ajuste e nova leitura em conflito de revisão. Falha ao ler estado não retorna ao caminho legado. Reversão da transação desfaz ajuste, evidência e NSR juntos.
- Sonda assinada por chave do servidor distinta do token do monitor: desafio, sequência, empresa, estabelecimento e validade. Tokens não são salvos no repositório.
- Registro idempotente de 07/08 para mudanças comprovadas da ARP; falha do cofre fica separada. Provas alteradas, de outro escopo ou fora de ordem são rejeitadas.
- Fila SQLite durável do monitor, com retomada após reinício e confirmação antes de descartar pendência. Somente provas operacionais podem ser reenviadas; nenhuma operação de comprovante existe no agente.

Limites: timeout sem resposta é inconclusivo. Queda completa exige evidência independente da infraestrutura; retorno de energia não é inferido. Intervalos sem monitor permanecem lacuna. Provas com mais de 48 horas são recusadas e ficam pendentes para conferência, sem remoção ou conversão automática em eventos. Após perda da fila, não reiniciar silenciosamente a identidade/sequência do monitor.

O ajuste da fonte lógica não sincroniza o relógio do PostgreSQL ou do Windows. Como o estado é por empresa, também depende de relógios comparáveis entre instâncias da API; não ativar a correção global em implantação multinstância sem essa verificação ou uma autoridade de tempo dedicada. Medição física e correlação API/banco permanecem pendentes no destino; o código não mascara essa dependência. SNTP depende de monitor confiável e não é carimbo de tempo criptográfico.

## Configuração prevista, ainda não aplicada

Servidor: `PONTO_OPERACAO_CONFIG_JSON`, com `chaveProvas` privada de pelo menos 32 caracteres, `monitores` com identificador único, token próprio, responsável com CPF válido e lista fixa de UUIDs dos estabelecimentos. Para ajuste global, um monitor deve cobrir todos os estabelecimentos ativos da empresa. Escopos sobrepostos são recusados.

Agente: JSON privado com `apiUrl` HTTPS de `/api/data`, `filaArquivo` absoluto, `estabelecimentos` e `intervaloSegundos` (mínimo 60). Token somente no ambiente `PONTO_MONITOR_TOKEN`. Executar `python scripts/ponto-monitor/monitor.py --config <arquivo-privado>`; ajuste exige opção adicional `--ajustar-relogio`. Nenhum comando de instalação de serviço ou alteração de início automático foi executado. `PONTO_MONITOR_LOCAL=1` permite HTTP apenas em loopback para ensaio.

Instalar a migration 023, ativar a empresa, configurar o monitor ou publicar exigirá nova autorização. A configuração operacional não libera os demais bloqueios fiscais nem altera a política de não enviar histórico.

## Verificações

- Suíte completa: 5.080 testes JS aprovados, 20 dependentes de PostgreSQL ignorados nessa execução e executados separadamente. Essa rodada antecede o último reforço monotônico; seus 33 testes focados foram reexecutados depois da mudança, incluindo o caso novo.
- PostgreSQL 17 real descartável: 20 casos dependentes aprovados (5 ARP, 10 outros e 5 concorrentes fiscais/operacionais). O segundo grupo também executa um teste estático já contado na suíte; não somá-lo novamente.
- Python assinatura: 35 aprovados. Monitor Python: sete aprovados, incluindo persistência após reinício, falha de rede e continuidade monotônica.
- HTTP real local: monitor Python → serviço JS → PGlite, três sondas com falha e retomada, gravação durável e preservação da batida antiga.
- Navegador: seis casos aprovados em desktop/celular. Lint, tipos, build direto Vite, manual e ciclos aprovados. Build mantém aviso preexistente de chunks grandes. A configuração privada de Vitest necessária ao junction em node_modules gera aviso opcional sobre devtools, sem falha.

Não se trata de teste físico, homologação, certificação REP-P ou ensaio financeiro RH. Nenhum resultado remove os bloqueios fiscais/documentais. Evidências brutas privadas: `C:/Users/hygor/.codex/private-config/ponto-afd-operacao-20261106/`.

Ajuda e manual revisados: não há novo controle ou fluxo de tela; a orientação vigente de conferir pendências fiscais permanece correta. Detalhes operacionais estão neste documento e em `REP-P-TEMPO-CONFIAVEL.md`, sem prometer ativação automática em produção.
