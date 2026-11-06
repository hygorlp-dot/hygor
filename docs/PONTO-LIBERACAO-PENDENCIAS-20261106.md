# Liberação do Ponto — situação local em 06/11/2026

**Não liberado para operação fiscal.** O candidato desta rodada deriva de `a54506437650e363a4a54ae03641b32baacda43d`, em checkout próprio `C:/dev/ponto-afd-misto-20261106`. Sem publicação, migration real, ativação, envio de mensagens, emissão oficial ou novos custos.

## Concluído nesta rodada

- Incorporada a entrega local de AFD misto, verificador Python e monitor operacional, sem duplicar nem modificar a árvore de origem.
- Separada a prontidão do comprovante individual da prontidão do AEJ diário. A resposta calcula `comprovantes` com versão de contrato 1 e evidências obrigatórias próprias. Não exige saída, fechamento de jornada ou conferência do RH para preparar o comprovante.
- Processador aceita somente contrato conhecido, com todos os dez requisitos obrigatórios, sem ausências, duplicações ou códigos desconhecidos. Resposta antiga/incompleta bloqueia. API e processador precisam ser atualizados juntos no futuro.
- Emissão direta de comprovantes também exige as evidências de acesso, hora, armazenamento e coletor, além dos controles anteriores. O caminho direto não contorna os requisitos do processador.
- Preservadas as políticas de envio, o bloqueio de histórico, os originais, NSRs, hashes e o cofre permanente. A automação não precisa carregar a grade do RH para avaliar comprovantes; a pendência AEJ continua visível no diagnóstico geral.
- Preparada consulta técnica local sobre o encadeamento misto em `PONTO-AFD-CONSULTA-TECNICA-20261106.md`. Não enviada a terceiros.

## O que ainda é trabalho técnico

| Pendência | Evidência para conclusão |
|---|---|
| Regra SHA-256 em AFD misto | Resolver documentalmente a ambiguidade entre marcações e registros administrativos. Verificadores internos concordantes não são aprovação normativa. Bloqueio mantido. |
| Lacuna anterior à transição | Preservar e identificar a ausência de histórico anterior; não fabricar eventos, preencher flags ou reiniciar NSR para declarar completude. A nova captura prospectiva não corrige o passado. |
| Exceções no AEJ/espelho | Completar e validar os casos de ausências, marcações faltantes, duplicidades e jornadas ambíguas ainda não suportados. Conferência de duas batidas e ajustes explícitos já ensaiados não cobre todos esses casos. |
| Operação no destino | Ensaiar hora legal e correlação API/banco, relógio entre instâncias, monitor real, falhas, retenção, redundância e restauração. Código local não comprova funcionamento contínuo. |
| Coletor físico | Preparar endpoint isolado e ensaiar câmera, identificação, fila offline, reinício, sincronização e atualização sem perda. O APK19 conhecido aponta para produção e não deve receber eventos fictícios lá. |
| Acesso do trabalhador | Ensaiar instalação real, assinatura ICP-Brasil, disponibilidade após cada marcação e consulta das últimas 48 horas, inclusive falhas. O ensaio local usa material sintético. |
| Documentação da versão | Atualizar inventário, evidências, manual técnico e material do pedido quando a versão final for escolhida. Não declarar o pacote anterior como contendo esta correção. |

Esses itens não são documentos que o usuário deva produzir para substituir desenvolvimento ou testes. O aceite financeiro não é requisito genérico para comprovantes.

## O que depende do usuário

1. **Documentação do pedido:** disponibilizar a DV oficial obtida no INPI, se ainda não estiver acessível à sessão documental, e conferir os dados finais do formulário, especialmente as datas reais de criação e primeira publicação. Autor e titular pretendido já foram informados: desenvolvimento individual pelo usuário para a MARCELL, com registro desejado no CNPJ. Não pedir essas informações novamente como se estivessem ausentes.
2. **Representação/titularidade:** disponibilizar documento societário ou outro instrumento que permita conferir a representação e o fundamento da titularidade da empresa. A necessidade de cessão não está estabelecida; não se presume cessão já existente nem se exige cessão da ferramenta de IA.
3. **Assinaturas formais:** identificar quem assume a responsabilidade técnica e legal e realizar as assinaturas qualificadas nos documentos finais, pelo procedimento seguro apropriado. Não enviar senhas/chaves pelo chat. O certificado empresarial do assinador de comprovantes não substitui automaticamente assinaturas pessoais do atestado.
4. **Ensaio físico acompanhado:** disponibilizar o aparelho de campo e um horário para teste quando o endpoint isolado estiver preparado. Não é necessário instalar agora o candidato que aponta para produção.
5. **Cadastros reais:** RH conferir identificação do empregador e responsáveis, CPFs, lotações e, para WhatsApp, os contatos efetivamente confirmados. O telefone do cadastro não equivale a autorização/validação do destinatário; o acesso individual deve funcionar sem WhatsApp.
6. **Destino operacional:** confirmar onde o serviço ficará disponível de forma contínua e quem responderá por ele. Pode ser infraestrutura já disponível, desde que os ensaios demonstrem disponibilidade e recuperação. Nenhum plano pago novo foi autorizado.
7. **Etapa futura:** somente após o fechamento técnico/documental, realizar ou autorizar protocolo, assinaturas, publicação e ativação compatíveis. Esta tarefa não solicita essa autorização antecipadamente.

## O que já não deve ser pedido novamente

- Comprovante da GRU de R$ 210: apresentado e conferido pela coordenação em 06/11. A última informação recebida era compensação ainda pendente no portal; não pagar outra vez. A baixa e a emissão do certificado dependem do processamento do INPI e da conclusão do pedido, não de refazer esse pagamento.
- Material congelado anterior: a coordenação informou pacote `MARCELL-PONTO-definitivo-20261106-a5450643`. Ele não foi modificado. Esta rodada acrescenta código posterior e exige identificação própria antes de eventual novo fechamento; não reutilizar seu hash para outro conteúdo.
- Autorização para executar o trabalho local: já concedida. Não inclui publicação, envio ou contratação.

## Validação desta rodada

- Suíte completa: **5.094 testes JS aprovados**, 20 dependentes de PostgreSQL externo ignorados nesta rodada. Nenhum teste reprovado. Esses 20 tinham resultado anterior informado pela coordenação; não são contabilizados como reexecutados aqui. Evidência: `output/validacao-local/vitest.json`.
- Após inclusão do último caso integrado: `npm run ponto:teste:integrado` aprovou **22 casos** (nove integrados com worker HTTP e 13 de prontidão/fluxo por documento). É um subconjunto da suíte mais um caso novo, não somar 22 ao total amplo.
- Python: **38 testes** do assinador/cofre/processador aprovados, incluindo três novos testes de contrato que exercitam também subcasos de requisitos ausentes/duplicados e versão incompatível.
- Fluxo JS → processador Python real → SQLite real → acesso individual: uma entrada sem saída/RH produz uma única consulta disponível com dublê explícito de assinatura; ausência de atestado impede a emissão. O dublê não é assinatura ICP-Brasil. Um ensaio separado com worker HTTP/PAdES real confirma que certificado sintético é recusado e não cria comprovante oficial no cofre.
- Navegador desktop/celular: seis testes de duas batidas/duplicidade aprovados. Ajuda renderizada com o componente real em 1440×1000 e 390×844, imagens conferidas, sem transbordamento horizontal e com fechamento funcional. Capturas em `output/validacao-local/ajuda-*.png`.
- Lint, design, manual, tipos, arquitetura e build direto Vite aprovados. Build mantém avisos de ExcelJS/chunks preexistentes. Não foi usado `npm run build`, cujo prebuild contém rotinas remotas.
- Nenhuma migration foi modificada por esta rodada; preservada a versão operacional incorporada. Não foi efetuado ensaio físico, uso de certificado real ou primeira emissão oficial.

O campo `comprovantes` é resultado calculado pelo servidor, não uma configuração que deva ser preenchida. O processador bloqueia quando não recebe esse contrato. A atualização futura deve coordenar API e processador: combinações antigas continuam bloqueadas, sem fallback permissivo. A capacidade fiscal do produto, as evidências operacionais e os dados de cada marcação continuam necessários mesmo quando o AEJ do dia ainda não está fechado.

## Referências oficiais

- [MTE — perguntas e respostas REP](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP), itens 12, 19, 40, 44 e 45: registro INPI, tratamento da jornada, comprovantes e assinaturas.
- [INPI — guia básico de programas de computador](https://www.gov.br/inpi/pt-br/servicos/programas-de-computador/guia-basico): material, hash, DV e procedimento de registro.

## Correção do ensaio de jornada aberta — 06/11/2026

A reexecução independente de `f03048c9` pela coordenação encontrou 21/22 aprovados: o caso de entrada aberta falhou com `INTEGRIDADE_REPROVADA`, antes do assinador. O resultado anterior de 22/22 ocorreu, mas não demonstrava estabilidade desse ensaio.

Causa reproduzida de forma determinística: eventos do snapshot são ordenados por UUID; registros fiscais, por NSR. O ensaio cortava o primeiro elemento de cada lista e reconstituía os topos. UUIDs aleatórios podiam selecionar a saída junto com o registro fiscal da entrada. Ordenar as saídas primeiro reproduziu a falha. O bloqueio de integridade estava correto.

Correção exclusiva no teste: o cenário agora captura e sincroniza apenas uma entrada no banco real descartável, sem criar saída/conferência RH nem truncar o snapshot. Confere quantidade, identidade da entrada e integridade antes de chamar o assinador. Permanecem a recusa do certificado sintético e a ausência de recibo oficial no cofre. Não foi alterado código operacional ou de auditoria; ajuda/manual não precisam de nova orientação por esta correção de ensaio.

Validação após correção: os 22 testes integrados/focados passaram; o caso antes instável foi reexecutado separadamente e passou novamente com novos identificadores. Relatório específico: `output/validacao-local/jornada-aberta-corrigida.json`. `git diff --check` passou. Nenhum pacote INPI, hash, serviço permanente ou configuração real foi modificado.
