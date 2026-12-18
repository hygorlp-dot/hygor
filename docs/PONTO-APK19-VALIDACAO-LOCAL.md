# MARCELL Ponto — candidato 19, preparação local

Referência: 05/11/2026, America/Bahia. Alterações locais na branch
`fix/ponto-repp-apk19-local`, base web `63dc929e`. O coletor foi conciliado com
o checkpoint efetivo do APK18 `ab25bbe7`, preservando suas correções de câmera,
identificação, modelos, calibração e proteção do PIN. Não foi aplicada a base
antiga do ERP sobre o servidor atual.

## Preservação

- APK18 original: SHA-256 `c44704a3be2cd3a98f82f9a09009ad68a7b3bc1251a9dde4bba113ac30a64e51`.
- Candidato: pacote `br.com.arcd.pontoobra.piloto.repp19`, versão 1.1.4 (19),
  instalação separada e chave Android própria, guardada fora do repositório.
  Esta chave assina o APK; não é o certificado ICP-Brasil dos comprovantes.
- Nenhuma desinstalação ou limpeza do APK18, pareamento em produção, alteração
  das batidas/NSR/hashes originais ou pagamentos reais foi executada.
- Sem push, PR, build cloud, preview ou deploy. A consulta de ambiente do
  compilador é somente leitura; o candidato não foi vinculado à produção.
- Os dados de teste existem somente em fixtures, PGlite e no Postgres
  descartável `marcell-repp-apk19-pg`, porta local 55419. O serviço WhatsApp
  permanente e outros containers foram preservados.

## Motor facial mantido

Por determinação do usuário, o motor permanece exatamente o do APK18.
`calibracao.js`, `rosto.js` e `rosto-nativo.js` são iguais a `ab25bbe7`.
`react-native-fast-tflite` está fixado em 3.0.1. Não foi alterado limiar,
pré-processamento, dimensão do vetor ou prova de identificação.

Os bytes dos modelos foram copiados por leitura do APK18, sem modificá-lo:

| Modelo | SHA-256 |
|---|---|
| BlazeFace frontal | `3bc182eb9f33925d9e58b5c8d59308a760f4adea8f282370e428c51212c26633` |
| FaceNet-512 | `f0dede2fdf5fd10248aad1d85393d2d40e3494464440bd8fccb2c957baa430b7` |

O compilador verifica novamente esses hashes dentro do APK, além de pacote,
versão, assinatura, permissões e endereço do servidor.

## Correções técnicas

1. Captura: `versaoCaptura=1` e modo online/offline protegidos pelo hash das
   novas marcações. Online exige desafio autenticado respondido pelo próprio
   registrador. Falha de rede não impede o registro local.
2. Instante: congelado antes de guardar a foto e sondar a conexão; esperas não
   deslocam a marcação. Nenhum campo é acrescentado às batidas históricas.
3. Transporte: a sondagem usa prazo curto próprio e cancela o pedido pendente;
   erro ou resposta inválida nunca confirma envio.
4. Hora: mostrador HH:mm:ss atualizado por segundo; fonte sem evidência HLB
   completa não é rotulada confiável. Desvio, incerteza e meia latência precisam
   caber na margem de 30 segundos. Reinício e referência vencida permanecem
   sinalizados, sem bloquear captura.
5. Reconexão: o retorno da conectividade solicita sincronização imediatamente;
   o controle existente serializa as rodadas e conserva um pedido concorrente.
   O sinal de rede não substitui a confirmação autenticada do registrador.
6. AEJ: a conferência já salva pelo RH com duas batidas e intervalo da escala
   gera O/P/P/O. O almoço pré-assinalado não recebe ID de batida ou REP; conserva
   responsável e data do tratamento. Ambiguidades continuam bloqueadas.
7. Cadastro: catálogo e cadastro biométrico usam a mesma data civil do servidor
   para o último dia trabalhado; o agendamento de desligamento não exclui antes
   da data final. A lotação continua informativa, sem restringir a marcação.
8. Assinador: `tzdata` declarado para disponibilizar fusos IANA no Windows.
   Nenhuma chave A1 foi incluída no código ou usada na compilação Android.

## Verificações executadas

- **700 testes JavaScript aprovados em 70 arquivos**, sem testes ignorados:
  app, domínio de ponto, servidor, conferência, jornada e custo diário. Inclui
  os cinco testes concorrentes com Postgres real descartável.
- Seis cenários novos de confiança HLB reproduziram o falso positivo antes da
  correção. Os sete testes da regressão e a matriz da hora passaram depois.
- **35 testes Python aprovados**, com certificados temporários sintéticos.
  Esse ensaio não comprova uma nova assinatura ICP-Brasil em produção.
- **Expo Doctor 21/21**, repetido após acrescentar a recuperação da conexão.
- Lint aprovado, incluindo fronteira financeira, nomes, UI, design e manual.
  Ajuda/manual revisados com as novas regras; 116 guias e 65 abas.
- `npm run typecheck` aprovado.
- Detector Impeccable dos arquivos de tela/token alterados sem ocorrências.
- Consulta real somente leitura ao NTP.br no Windows local: amostra escolhida
  `c.st1.ntp.br`, estrato 1, offset -639,576 ms, incerteza 38,024 ms e atraso
  75,987 ms, em 05/11/2026 às 20:02:08 (America/Bahia). Um servidor não
  respondeu; a melhor amostra válida foi conservada. Evidência em
  `apps/ponto-obra/quality-out/hlb-local.json`. Não mede nem configura Vercel,
  e não é prova contínua de precisão do aparelho.
- Prebuild conferiu SQLCipher, módulo nativo de relógio, câmera, permissões
  bloqueadas e autolinking. A primeira cópia intermediária omitiu a pasta
  Android do módulo local; a trava de prebuild impediu liberar um APK incompleto.
  A cópia foi corrigida para excluir apenas o projeto Android gerado.
- Emulador local AOSP Android 15, x86_64, execução por software, sem KVM.
  Instalação concluída com `Success`; abertura da tela Vincular aparelho e
  verificação visual em 360×800 dp. Entrada parcial de quatro dígitos, sem
  submissão nem pareamento; fechamento forçado e reabertura em 412×915 dp,
  com a tela de vinculação confirmada pela hierarquia de acessibilidade.
  O System UI apresentou ANR durante o ensaio inicial; após Esperar, a tela
  voltou. A captura final em 412 dp excedeu 30 segundos. A leitura de erros
  do aplicativo que concluiu não apresentou erro fatal. O ensaio de
  estabilidade permanece parcial; não se atribui a falha do sistema virtual
  ao aplicativo sem evidência, nem se usa esse resultado como aceite físico.

## APK produzido e correspondência de fontes

Compilação nativa release concluída: Gradle 9.3.1, 458 tarefas, 11m33s.
Verificações de assinatura, pacote, versão, endpoint, permissões e modelos
embutidos aprovadas. `zipalign -c -P 16 4` aprovado.

- Arquivo entregue: `C:/Users/hygor/Downloads/MARCELL-Ponto-APK19-Candidato/MARCELL-Ponto-Candidato-APK19.apk`.
- Tamanho: 138.723.469 bytes; ABIs arm64-v8a e x86_64.
- SHA-256: `2383be574b0acf84dfb934db962f47e9bc6cca2e2a5a0df4c515f56a50d803de`.
- Certificado Android: `99e6627a5c0b1e95c57c48cabe03bf09e12c48add6046746c35c9bd803f2d344`.
- Snapshot de compilação Linux: commit local
  `a2f0f23d0c9e0d278d6622f28b49fbb6c0bec820`, sem remoto/push;
  fingerprint `735482ee69ca1496e9e45aa8fc0694a5f7fd7be511a912edad60428daf7649c1`.
- Manifesto móvel: **73 arquivos conferidos** contra o checkout Windows;
  SHA-256 do conjunto `fa61200caa4e5a131083c05b7a13a33154e27583989cf5c548b40ced0d36fd4b`.
  O manifesto distingue os arquivos do app dos scripts operacionais.
- Runtime preservado: TFLite 3.0.1, Nitro 0.37.1, RN 0.86.3, React 19.2.3.
  Patches do Expo foram alinhados ao SDK 57 atual; isso não substitui ensaio
  no aparelho real.
- Chave própria mantida em diretório privado Linux e cópia Windows protegida
  com DPAPI do usuário. A recuperação da cópia foi verificada sem imprimir
  a chave ou a senha. Nenhum material privado integra o APK ou o Git.

O APK aponta para **produção**, ainda sem pareamento: não é um ambiente de
homologação com banco separado. Não gerar marcações ou cadastros fictícios
por ele. É um candidato para revisão; não foi liberado para operação oficial.

`npm audit` apontou quatro avisos moderados na cadeia Expo/fingerprint/glob/
minimatch, sem avisos altos ou críticos nessa execução. Não foi aplicado
`audit fix --force`, que propõe alteração incompatível do Expo. Os avisos e a
exposição das ferramentas de compilação precisam permanecer registrados; não
se declara ausência de vulnerabilidades. O motor facial não foi trocado.

## Limites da liberação fiscal

Este candidato e os testes locais não equivalem ao registro INPI, atestado ou
aceite completo da Portaria. Permanecem separados:

- certificado INPI, DV oficial, objeto definitivo da cessão e assinaturas dos
  responsáveis técnico/legal;
- tratamento factual do legado sem indicador de captura ou com CPF inválido e
  identificação real do empregador, sem reescrever eventos;
- histórico administrativo fiscal completo e validação do AFD misto; a trava
  `CADEIA_AFD_MISTA_REQUER_VALIDACAO` não foi removida por suposição;
- tratamento AEJ de ajustes/ausências/desconsiderações que não correspondem
  ao caso automático validado; acesso do trabalhador e espelho completo;
- prova de HLB no ambiente real, retenção, redundância, restauração e acesso
  aos comprovantes após cada marcação e às últimas 48 horas;
- ensaio no Samsung SM-A057M/Android 15 com câmera real, offline, reinício,
  identificação, pareamento e sincronização. O emulador não prova biometria
  física nem a precisão do relógio desse aparelho.

As barreiras de emissão oficial e a política de não enviar histórico foram
preservadas. O snapshot ZIP de compilação é intermediário, não é o material
definitivo do INPI. Não foi substituído o ZIP/hash anteriormente preservado.

Referências oficiais: [REP/MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/rep),
[FAQ/MTE](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP),
[leiaute AEJ](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-eletronico-de-jornada-aej.pdf),
[leiaute AFD](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf).
