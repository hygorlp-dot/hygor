# REP-P — consulta enviada e continuação local em 10/11/2026

## Estado

Não liberado para emissão oficial. A consulta ao MTE foi enviada e a assinatura real foi validada em ensaio, mas permanecem requisitos de identificação, documentação e infraestrutura. As alterações deste candidato não estão instaladas em produção.

Continuação: o usuário posteriormente autorizou corrigir os cadastros em cópia local. O resultado aplicado à base cadastral de preparação, com origem histórica preservada, está em [correção local da empregadora](REP-P-CADASTRO-MARCELL-LOCAL-20261110.md). A FAQ oficial, item 47, esclarece que CNO e CAEPF são opcionais; a falta deles não é bloqueio independente.

## Consulta técnica ao MTE

Enviada pela conta conectada do usuário, mediante autorização explícita, para `normatizacao.sit@trabalho.gov.br`, Coordenação-Geral de Normatização e Registros. O contato foi conferido na [página oficial da SIT](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/sit). Envio em 10/11/2026, 15:20:21 (Bahia), mensagem Gmail `1a1c6b08ca4512ce`, rótulo `SENT`, destinatário e assunto conferidos após o envio. Isso não é comprovante de entrega nem protocolo MTE.

Assunto: **Consulta técnica — REP-P / AFD 004: SHA-256 após registro administrativo — MARCELL Ponto**. A consulta pergunta qual hash usar nos casos 7/5/7, 7/2/7, 7/4/7 e 7/6/7, primeira marcação após administrativos, arquivos fracionados e correspondência com o comprovante. Solicita referência/vetor oficial, confirmação e encaminhamento à unidade competente. Inclui somente identificação da empresa, contexto técnico e exemplo abstrato; não inclui dados de funcionários, certificados ou batidas reais. Texto integral preservado em arquivo privado. O bloqueio permanece enquanto não houver fundamento verificável que o resolva.

## Identificação da empregadora: achado e proteção local

Consulta somente leitura às tabelas `ponto_estabelecimentos` e `ponto_estabelecimento_obras`, com nomes das obras confirmados pelo índice cadastral, encontrou:

- **B2-04:** estabelecimento ainda identificado pelo CNPJ anterior da ARCD, diferente da MARCELL confirmada pelo usuário.
- **P1-08:** estabelecimento sem tipo/número de inscrição do empregador.
- **Ambos:** CNO e CAEPF vazios no cadastro de estabelecimentos de ponto. Isso não demonstra inexistência da inscrição nem ausência em todos os documentos da empresa. O usuário informou que possui a inscrição, mas não sabe o número. A busca por nomes de documentos nos diretórios consultados não encontrou comprovante identificável.

Não foram lidos pagamentos nem extraído o conteúdo completo compactado do ERP para procurar esse campo. Não houve UPDATE, INSERT, DELETE, DDL, RPC de gravação ou alteração de permissão. O achado é cadastral e não significa que os hashes ou as batidas foram alterados.

O código local agora aceita a comparação opcional com `config.empregadoresConferidos`, mapa privado por UUID do estabelecimento. Cada entrada informa `tipo` (`cnpj` ou `cpf`) e `numero`, sem máscara. Uma divergência gera `EMPREGADOR_DIVERGENTE_DO_CADASTRO_CONFERIDO`; configuração explicitamente inválida gera `CONFIGURACAO_EMPREGADOR_CONFERIDO_INVALIDA`. Ambos impedem documentos AFD/AEJ/comprovante, sem classificar os bytes originais como corrompidos.

Essa conferência é independente do desenvolvedor, que pode ter outro CNPJ. Não há valor padrão MARCELL no gerador; o cadastro confirmado é fornecido apenas pela configuração privada do servidor, não pelo corpo da requisição. Configuração ausente mantém o comportamento anterior; a entrada de um estabelecimento não impõe o mesmo empregador a outro. A trava não substitui verificação documental nem regularização do cadastro.

Há overlay privado preparado para os dois estabelecimentos a partir da confirmação do usuário, marcado **não instalar**. Não foi mesclado na configuração ativa. A futura regularização deve verificar identidade jurídica, vínculo e vigência, tratar corretamente a sequência fiscal por estabelecimento e a fila dos coletores, sem reapresentar batidas antigas como se tivessem outra origem. Não alterar CNPJ dentro de eventos históricos nem trocar UUIDs em payloads já protegidos. Nenhum novo pareamento foi realizado e nenhum APK foi alterado.

## Assinatura e cofre: ensaio com certificado real

Foi revalidado, sem alteração, um PDF de teste já existente com o e-CNPJ A1 da MARCELL. Resultado: PAdES, integridade, cobertura integral, cadeia confiável ICP-Brasil, titularidade do desenvolvedor e revogação verificados.

Depois foi criado um documento novo com a inscrição visível **NÃO É COMPROVANTE DE PONTO**, sem pessoa, CPF, CNO, jornada, geolocalização ou batida real. O vínculo interno é uma fixture explicitamente sintética. O candidato atual foi exercitado em servidor HTTP efêmero ligado apenas a loopback, configuração de assinatura existente em modo de produção e SQLite novo exclusivamente de ensaio:

1. Assinatura PAdES real e verificação com raízes pinadas, titularidade e revogação estrita.
2. Armazenamento e repetição idempotente, preservando exatamente um PDF.
3. Recusa de funcionário, evento e NSR externos divergentes do conteúdo protegido.
4. Recusa de PDF adulterado, mesmo com SHA externo recalculado.
5. Acesso individual devolvendo bytes exatos; credencial do worker incorreta recusada.
6. Backup SQLite consistente restaurando o documento e os bytes exatos.

Os seis grupos passaram. O PFX permaneceu com o mesmo hash; a senha DPAPI foi consumida pelo assinador sem ser impressa ou copiada para arquivos abertos. Não houve assinatura de atestado, emissão de comprovante de trabalhador, envio a funcionários ou uso do cofre permanente. O servidor de ensaio foi encerrado ao finalizar. O documento foi renderizado e conferido visualmente: uma página, identificação de ensaio visível e texto sem cortes.

Esse resultado confirma a assinatura/custódia **no ensaio local**. Não prova redundância em volumes independentes, disponibilidade, retenção ou recuperação do ambiente de produção. Não elimina pendências de INPI, AFD ou dados históricos. Artefatos privados em `C:/Users/hygor/.codex/private-config/repp-tecnico-20261110/ensaio-pki/`.

## O que ainda impede a liberação

| Pendência | Próxima evidência necessária |
| --- | --- |
| AFD misto | Resposta ou referência técnica verificável que discrimine o encadeamento; confrontar com os vetores antes de retirar o bloqueio. |
| Empregadora | Conferir vínculo e regularizar prospectivamente o cadastro fiscal, sem atribuir dados novos ao passado. A correção da cópia local não é instalação em produção. CNO/CAEPF são opcionais, conforme item 47 da FAQ, e não bloqueiam isoladamente. |
| Identificações históricas | Documentação dos três trabalhadores já relacionados no checklist privado; não inventar CPF nem o modo de captura ausente em eventos antigos. |
| INPI | Certificado de registro do MARCELL Ponto. O dossiê local ainda contém o protocolo, não o certificado; a pesquisa dirigida no e-mail não o localizou. Isso não afirma situação registral atual do processo. |
| Atestado técnico | PDF PAdES dos responsáveis nas funções técnica e legal, após fechamento técnico e identificação da versão efetiva. Não foi assinado neste ensaio. |
| Hora, ARP e acesso instalado | Correlacionar relógios da API/banco/coletores e comprovar retenção, redundância, recuperação e acesso do trabalhador no destino. Os testes locais não satisfazem sozinhos essas evidências. |
| Coletor e instalação | Concluir a matriz física da configuração definitiva, sem substituir os APKs preservados; instalação conjunta de API/worker/configuração depende de futura autorização. |

O protocolo INPI não é certificado, e PDF assinado não é, por si só, declaração de conformidade integral. Os critérios vêm da [Portaria 671](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/legislacao/portarias-1/portarias-vigentes-3/WORDPortarian671de8denovembrode2021compilada21.07.2026.pdf), do [leiaute AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf) e da [FAQ REP do MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP).

## Ajuda, validação e preservação

A ajuda e o manual receberam instrução específica sobre divergência da empregadora, separação da desenvolvedora e preservação do histórico. Impeccable/shadcn aplicados à revisão pontual do texto; detector mecânico sem apontamentos. Sem componentes, layout, estilos ou permissões novos.

Validação final: 262 testes JavaScript de fiscal/tempo/ajuda aprovados; cinco dependentes de PostgreSQL foram adiados nessa execução e passaram na rodada isolada de dez testes SQL. Python de assinatura/cofre: 55 aprovados. Total: **327 testes automatizados aprovados**, além dos seis grupos de ensaio com PKI real descritos acima. Os nove testes de conferência do empregador estão incluídos nos 262; não somar as reexecuções focais. Antes da correção, seis casos da nova regressão falhavam.

Lint, TypeScript, manual sincronizado e `git diff --check` aprovados. SHA-256 dos APK18/21 conferidos e preservados. Resultados e hashes estão no manifesto `docs/evidencias/REP-P-CONSULTA-E-FECHAMENTO-20261110.json`. Evidências brutas locais em `artifacts/repp-tecnico/fechamento-20261110/` e artefatos privados no diretório acima. Não há push, deploy, atualização de APK, escrita de produção, pagamento ou batida real alterados.
