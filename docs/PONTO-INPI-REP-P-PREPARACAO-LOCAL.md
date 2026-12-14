# Preparação local do programa e evidências REP-P

Data de referência: 05/11/2026. Candidato: branch local `codex/inpi-repp-preparacao`, base `63dc929` mais as alterações locais identificadas no manifesto. O hash do material identifica os bytes efetivamente congelados; o SHA da base sozinho não identifica alterações locais.

## Limites desta entrega

Preparação de código, documentação e testes locais, autorizada pelo usuário. Sem publicação, novo custo, contratação, protocolo, pagamento, assinatura com certificado real ou envio de comprovantes. Não altera o dossiê definitivo conduzido no chat de RH/INPI nem o APK18. Não declara que o programa já atende integralmente à Portaria.

O registro no INPI protege o programa identificado pelo material técnico. Ele não demonstra, sozinho, o atendimento operacional do REP-P. As evidências de produção, documentos e ensaios devem corresponder à versão realmente utilizada. Os testes históricos de RC1/APK18 não validam um novo candidato.

## Arquitetura e separação dos registros

- Coletor: `apps/ponto-obra`; captura e fila local, relógio confiável, identificação, sincronização. A sequência local do aparelho não é o NSR fiscal.
- ARP: `server/ponto-eletronico/arp`; persistência original e sequência por estabelecimento. Retentativas devem devolver o mesmo registro, sem duplicação ou renumeração.
- Tratamento: conferência e cálculos ficam separados das batidas originais. Entrada e saída efetivas não devem ser substituídas pelos horários previstos.
- Arquivos e comprovantes: `server/ponto-eletronico/fiscal`; auditoria, AFD, AEJ, emissão, acesso individual e prontidão. O módulo não aceita uma declaração genérica de conformidade como prova.
- Assinador: `scripts/ponto-assinatura`; serviço privado separado. Certificados, senhas e documentos pessoais não pertencem ao código ou ao material público.

## Matriz de preparação e aceite

“Implementado” indica existência de código; “teste local” usa dados sintéticos. Nenhum desses estados substitui documento real ou ensaio físico. Resultados desta execução ficam no relatório de validação ao lado deste arquivo.

| Requisito / finalidade | Implementação e evidência local | Aceite ainda necessário |
|---|---|---|
| Identificar a versão e preservar o material do registro | `scripts/preparar-registro-inpi.mjs`, inventário, SHA-256 por fonte e SHA-512 do conjunto; verificador independente | Titular definir o recorte definitivo do programa, autoria, terceiros e correspondência com o pedido. O binário preparatório não substitui o ZIP definitivo já em preparação no outro chat. |
| Titularidade, representação e declaração de veracidade | Roteiro abaixo; nenhuma identidade ou assinatura inventada | Conferir cessão/contratos existentes, autores, titular, procurador se houver e DV oficial assinada. |
| Certificado de registro do programa | `fiscal/prontidao.js` exige número e evidência documental | Protocolo/GRU não equivalem ao certificado. Conferir o andamento real no dossiê responsável, sem duplicar pedido ou cobrança. |
| Atestado Técnico e Termo de Responsabilidade | Modelo oficial referenciado; prontidão mantém a exigência | Conferência técnica e assinaturas dos responsáveis legal e técnico, pessoas físicas, relativas à versão efetiva. Não assinar declaração de requisitos não demonstrados. |
| Preservar registro original e NSR por estabelecimento | ARP, auditoria de integridade, testes de retentativa e aparelhos distintos | Ensaio concorrente em Postgres e infraestrutura real; política de guarda, acesso e restauração. PGlite local não demonstra alta disponibilidade. |
| Não impedir marcação por horário, câmera, GPS ou rede | Lógica do terminal e fila; ensaios automatizados de falhas | Executar roteiro físico abaixo, incluindo meios de identificação alternativos e todos os horários. |
| Hora, offline e retomada | Captura versionada, relógio e sincronização testáveis | Evidência da referência de Hora Legal Brasileira, desvio, perda de referência, reinício e exibição dos segundos no aparelho. |
| AFD | Gerador, validação de campos, hash e cadeia; recusa dados insuficientes | Conferir com leiaute oficial e histórico administrativo completo. Legado sem modo de captura não recebe uma suposição retroativa. |
| AEJ e espelho | Gerador e tratamento separados da ARP | Homologar marcações originais, inclusões/desconsiderações e intervalo pré-assinalado. A integração de duas batidas ao adaptador fiscal está sob trabalho do chat RH; não está comprovada por esta base. |
| Assinaturas digitais | Worker com validação criptográfica, cadeia e revogação | Ensaio autorizado com certificado real e infraestrutura privada. Certificado de teste não é ICP-Brasil. |
| Acesso do trabalhador | Serviço individual de comprovantes e controles de acesso | Demonstrar acesso após cada marcação e extração das últimas 48 horas, inclusive falhas/retomada. WhatsApp isoladamente não comprova esse acesso. |
| Retenção, redundância e disponibilidade | Separação de originais, auditoria e armazenamento de comprovantes | Plano aprovado e ensaio de restauração, indisponibilidade e acesso restrito, com resultados reais. |

O diagnóstico documental anterior em `PONTO-RH-PENDENCIAS-COMPROVANTES.md` relata dados legados incompletos e identificações inválidas. Esta sessão não consultou nem alterou o banco real; essas contagens não são uma nova auditoria de produção. Não corrigir CPF/CNPJ dentro de eventos originais, recompor hashes ou reiniciar NSR para remover alertas. Atualizações cadastrais e tratamentos precisam de trilha própria.

## Entrada, saída e intervalo

A regra operacional solicitada permanece: somente entrada e saída; intervalo previsto de 12h a 13h; saída prevista às 16h na sexta-feira. Horário previsto não gera batida original nem limita a captura de saída após as 16h. A apuração deve usar os registros efetivos e a jornada histórica aplicável.

A pré-assinalação do intervalo deve aparecer como tratamento identificado no AEJ/espelho, quando aplicável e validado pelo responsável, e não como marcação capturada pelo aparelho. Testar também jornadas que não atravessam todo o intervalo, ausência de saída, duplicatas, trabalho após o horário previsto e alterações posteriores da escala. A falta de tratamento fiscal válido deve continuar impedindo a geração oficial, sem impedir a marcação do trabalhador.

## Roteiro INPI sem protocolo ou cobrança

1. Conferir o dossiê existente com o responsável pelo pedido. Não emitir nova GRU nem criar nova cessão para substituir documentos já existentes sem necessidade.
2. Identificar programa, versão, autores, titularidade e eventuais poderes do procurador. Conservar a evidência de cessão/contratos e as licenças dos componentes de terceiros; o inventário de fontes não prova autoria.
3. Definir quais módulos integram o programa a registrar. O coletor, ARP, tratamento e assinador possuem papéis diferentes. O congelamento preparatório inclui também módulos do ERP e testes; não deve ser apresentado como seleção jurídica definitiva.
4. Conferir o material exato e guardar seu hash em registro separado. Conservar os bytes originais em cópia privada controlada. Uma alteração posterior do programa exige identificar outro material; não editar o pacote guardado.
5. Conferir os campos e a assinatura qualificada da DV oficial e procuração, quando aplicável. Este roteiro não substitui os formulários oficiais nem autoriza usar certificado de outra pessoa.
6. Pagamento, submissão e acompanhamento são etapas externas, fora desta autorização local. Quando concluídas pelo responsável autorizado, guardar evidências reais e o certificado, distinguindo-os da preparação e do protocolo.

## Gerar e conferir o material preparatório

Executar da raiz deste checkout. Usar pasta nova, privada e fora do repositório, sem sincronização pública. O comando recusa reutilizar uma pasta de saída. Não executar os scripts de migração contra ambientes remotos.

```powershell
npm run ponto:inpi:preparar -- --nome "MARCELL PONTO - preparação local" --versao "63dc929-local-20261105-v2" --saida "C:/dev/inpi-repp-material-local-20261105-v2"
npm run ponto:inpi:verificar -- --diretorio "C:/dev/inpi-repp-material-local-20261105-v2" --sha512 "HASH_GUARDADO_SEPARADAMENTE"
```

Saída: `material-tecnico.bin`, `manifesto-inpi.json` e `material-tecnico.sha512`. O formato 2 registra tamanhos em bytes e os hashes individuais. Inclui fontes rastreadas e fontes locais não ignoradas nas árvores selecionadas, manifests/locks npm e requirements do assinador; revise o inventário antes de compartilhar. Não seleciona `.env`, PFX, dependências instaladas, modelos biométricos ou APKs; isso não substitui revisão de segredos eventualmente escritos dentro de uma fonte.

O verificador exige explicitamente o SHA-512 preservado fora do pacote, confere inventário, ordem, tamanhos e conteúdo, e recusa truncamento, bytes extras e divergência. Ele não consulta o checkout nem aceita o hash do próprio manifesto como única âncora. Não atesta autoria, assinatura ou conformidade jurídica. Pacotes anteriores ao formato 2 permanecem preservados; não devem ser reescritos para satisfazer o novo verificador.

## Protocolo de ensaios pendentes

Cada ensaio deve registrar: identificador, data/fuso, responsável, versão/commit e hash do APK real, modelo Android, configuração, passos, resultado observado, artefatos e SHA-256. Status inicial: **não executado fisicamente nesta sessão**. Utilizar ambiente isolado, dados sintéticos e conta de teste; não publicar ou contratar infraestrutura automaticamente.

| Ensaio | Passos mínimos | Critério de aceite |
|---|---|---|
| F01 — captura livre | Registrar antes/depois da escala; sexta antes/depois das 16h; negar câmera/GPS; falhar reconhecimento | Nenhum bloqueio indevido; alternativa identificada; horários efetivos preservados. |
| F02 — offline | Capturar sem rede, encerrar/reabrir app, reiniciar aparelho, retomar rede e repetir envio | Fila persiste; nenhum registro perdido/duplicado; modo da nova captura preservado; mesmo NSR após retentativa. |
| F03 — relógio | Alterar hora do aparelho, retirar referência, reiniciar, recuperar referência | Resultado da comparação com HLB documentado, incluindo limite de 30 segundos; falha não produz falsa evidência de hora confiável. |
| F04 — concorrência | Dois aparelhos no mesmo estabelecimento; outro estabelecimento; falha após commit e antes da resposta | NSR próprio por estabelecimento, incrementos unitários, sem colisão; reenvio idempotente. |
| F05 — comprovante | Capturar, acessar como trabalhador correto, tentar outro trabalhador, expirar/revogar acesso; recuperar últimas 48h | Acesso individual após marcação; conteúdo, assinatura e identidade corretos; acesso indevido recusado. |
| F06 — AFD/AEJ | Gerar com dados completos e com cada pendência; conferir leiautes, assinatura, origens, horário, hash e totais | Arquivos completos e consistentes; faltas bloqueiam emissão oficial; tratamento não modifica ARP. |
| F07 — jornada | Entrada/saída normais, sexta16h, intervalo parcial, saída ausente, extra e duplicata | Intervalo identificado como tratamento; cálculos pela jornada efetiva; caso ambíguo exige conferência. |
| F08 — recuperação | Backup/restauração isolada, indisponibilidade da ARP/assinador, certificado inválido/revogado | Preservação comprovada; nenhuma emissão com assinatura inválida; retomada sem duplicações. |
| F09 — instalação/atualização | Instalação limpa e atualização do candidato no aparelho, preservando a chave apropriada | Dados locais/fila preservados; candidato identificado por hash; não usar testes do APK18 como aceite do novo binário. |

## Fontes oficiais consultadas

- [INPI — Guia Básico](https://www.gov.br/inpi/pt-br/servicos/programas-de-computador/guia-basico): documentação, hash e procedimento de registro.
- [MTE — Registro Eletrônico de Ponto](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/rep): legislação e anexos.
- [MTE — Perguntas e Respostas](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP): itens 12, 14, 40, 41 e 45 sobre registro, requisitos, acesso, NSR e responsáveis.
- [Leiaute AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf) e [leiaute AEJ](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-eletronico-de-jornada-aej.pdf).
- [Modelo oficial do Atestado Técnico](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/modelo-do-atestado-tecnico-e-termo-de-responsabilidade.pdf).

Ajuda/manual revisados quanto ao impacto: esta alteração acrescenta ferramentas técnicas de preparação e documentação, sem mudar telas ou instruções operacionais. A ajuda existente permanece válida; a matriz não declara o sistema liberado para emissão oficial.
