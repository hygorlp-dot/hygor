# APK20 → APK21 — ensaio local em aparelho separado

## Escopo e limites

Preparação autorizada em 06/11/2026. Nenhum push, PR, deployment, EAS Build,
pagamento ou envio de WhatsApp. Os arquivos ZIP/hash do INPI permanecem fora
do fluxo de build e não são modificados. Este APK não representa liberação
fiscal nem comprova conformidade integral do REP-P.

Base do checkout: `095a4a7e446dec45489c428d7dd097d012810df5`.
Pacote exclusivo: `br.com.arcd.pontoobra.homologacao.repp20`.
Nome: MARCELL Ponto · Testes USB. Versão 1.1.5, versionCode final 21, arm64-v8a.

## Isolamento

- Backend HTTPS somente em loopback, alcançado pelo encaminhamento USB do ADB.
  Endereço: `https://homologacao.127.0.0.1.nip.io/api/data`.
- CA de ensaio aceita exclusivamente nesse domínio e nesse pacote separado;
  HTTP sem TLS continua recusado. Não instala CA no sistema Android.
  O certificado do servidor expira em 20/11/2026 às 23:21:07 UTC.
- PGlite persistente fora do repositório, usando migrations e handler reais.
  Rejeita credenciais externas e banco preexistente sem marcador de isolamento.
- Pessoas, obras e empregador são sintéticos e identificados como ensaio.
  Não importa dados, biometrias, fotos ou batidas de produção.
- Nenhuma rota de assinatura, comprovantes ou automação fiscal é liberada.
  PIN, tokens, chave TLS, chave de assinatura e dados biométricos de ensaio
  ficam somente em diretórios privados, fora dos artefatos entregues.
- Funciona enquanto este computador, backend e encaminhamento USB estiverem
  ativos. Não é servidor de produção nem aplicativo para distribuir a operários.

## Preservação

Antes da instalação, foram copiadas e calculados os SHA-256 dos APKs dos três
pacotes MARCELL existentes no perfil principal, com versões e datas de instalação.
Não foram executados uninstall, clear-data ou atualização desses pacotes.
Isso comprova a preservação dos APKs e evita comandos que alterem seus dados;
não equivale a backup ou leitura do banco privado de cada aplicativo.

Motor facial idêntico à referência `ab25bbe7` e à cópia usada no build:

| Arquivo | SHA-256 |
| --- | --- |
| src/logica/calibracao.js | 22f6b79072f10e834763d1e9cf78420b6cad1b942ad49da43bd20f676b1ce416 |
| src/logica/rosto.js | ccec91600170c333ef09ebd67bc971bf4cb5f850feea18ba1a07c97c5a7063b5 |
| src/servicos/rosto-nativo.js | 43045e04c9b884b77f83c09dc8475e3bc681c798c3414d325981deea25fb2dda |

Os caminhos da tabela são relativos a apps/ponto-obra. Nenhum limiar foi
relaxado. Modelos esperados, conferidos também pelo script de build:

- face_detection_front.tflite: `3bc182eb9f33925d9e58b5c8d59308a760f4adea8f282370e428c51212c26633`.
- facenet_512.tflite: `f0dede2fdf5fd10248aad1d85393d2d40e3494464440bd8fccb2c957baa430b7`.

## Verificações já executadas

- Suíte app/domínio/servidor/migrations: 774 aprovados, zero falhas; os dez casos
  inicialmente pulados foram executados depois em PostgreSQL 17 local descartável:
  10/10 aprovados, incluindo concorrência da ARP e do histórico fiscal. A primeira
  execução adicional recusou o nome de banco incorreto, como exige seu guard;
  criou-se o banco k110_isolado no mesmo container descartável, sem mudar o teste.
  O container exclusivo foi parado após o ensaio; serviços existentes não foram tocados.
- Após o ajuste visual: 60 testes de UI, apresentação e código-fonte aprovados;
  detector Impeccable no arquivo alterado retornou lista vazia. Não foram
  modificados testes de produto para aceitar a mudança.
- Backend de ensaio: 3 testes aprovados, incluindo persistência após reinício,
  autenticação obrigatória, empregado de outra obra e reenvio idempotente com
  mesmo eventId/NSR; o payload do evento permanece igual.
- Expo Doctor: 21/21 aprovados no ambiente Linux usado no build.
- Plugin da CA: 6 verificações locais, incluindo recusa de produção, pacote
  oficial, outro host e hash de certificado divergente.
- Prebuild: módulo nativo do relógio, SQLCipher, permissões e autolinking aprovados.

A primeira cópia Linux excluiu indevidamente a pasta android do módulo nativo
do relógio. A verificação bloqueou a compilação; os três arquivos originais
foram repostos a partir do checkout, sem alteração do módulo ou do gate.
Um teste de criação de banco excedeu o prazo padrão sob carga; passou isolado
e na suíte após prazo explícito de 60 s, sem alterar assertivas.

## Qualidade conservadora

Não se declara 9,5/10 com base apenas em testes automatizados. O scorecard
existente limita reconhecimento facial a 8,7 sem medição de campo de FAR/FRR,
robustez a 9,3 sem três aparelhos aprovados e UI a 9,0 sem validação visual.
Não foram alterados esses tetos, a baseline nem critérios de aprovação.
Um ensaio com uma pessoa no S25 Ultra não mede desempenho representativo da
população de trabalhadores. Ainda são necessários cenários de iluminação,
óculos/EPI, impostores, diversidade de participantes e aparelhos adicionais.

## Evidência física

Aparelho autorizado: Samsung SM-S938B, Android 17, arm64-v8a.
Instalação no perfil principal: concluída com sucesso, ao lado dos três pacotes
existentes. Pareamento HTTPS realizado. Fluxo observado:

1. Registro pelo encarregado para ENSAIO LOCAL 02, lotado na outra obra.
2. Indisponibilidade simulada removendo somente o encaminhamento USB ao backend;
   uma batida e sua foto permaneceram pendentes após force-stop/reabertura.
3. Restabelecimento da conexão e sincronização: ambas as filas chegaram a zero.
4. Consentimento dado pelo próprio usuário no aparelho; três fotos e PIN de
   ensaio; cadastro facial de ENSAIO LOCAL 01 concluído. O usuário confirmou
   reconhecimento e registro de ponto, sem alteração do motor.
5. Nova batida facial offline, confirmada pelo usuário como salva no aparelho.
6. Atualização 20 → 21 com mesmo pacote/certificado, sem desinstalar nem limpar:
   menu confirmou um cadastro facial e uma batida pendente. Diagnóstico mostrou
   sequência local 3, último NSR recebido 2 e cadeia local ok.
7. Após reconectar e sincronizar: batidas a enviar = 0, fotos a enviar = 0.
8. No APK21, diagnóstico: reconhecimento carregado, BlazeFace e FaceNet com
   SHA-256 conferidos, carga 594 ms. O usuário confirmou novo reconhecimento e
   registro após a atualização.

Na revisão visual, o aviso de hora era truncado ao disputar largura com a obra.
No APK21 a obra e o aviso ocupam linhas separadas, com tokens existentes. A
captura no S25 Ultra confirmou o texto completo “Hora não verificada”, relógio,
instrução de recuperação e alternativa de registro pelo encarregado legíveis.
Os metadados dos três pacotes anteriores continuaram idênticos após instalar o APK20.
O único pacote passado ao comando de atualização foi o pacote de ensaio.

Não se declara concluído o checklist completo: não houve reboot físico do
telefone, vinte batidas offline, negação sistemática de permissões, tamanhos
de fonte ampliados ou validação de todos os estados em outros aparelhos.

## Artefato e rastreabilidade

APK: `C:/Users/hygor/Downloads/MARCELL-Ponto-APK20-Isolado/ponto-obra-homologacao-20.apk`.

- SHA-256: `8c9388ae4ce6ffa84796a9a636737e827ab4e944e506486534bac23e19982351`.
- Tamanho: 99.399.294 bytes.
- Certificado de assinatura de ensaio SHA-256: `19ceebef9fc4da9b210c6a1acb6a2feb097a27dc643f53ba47796c0db57e6ff0`.
- Snapshot Linux efetivamente compilado: `4ab44356aa9bc5a5ed7a80ca80247fcc43aeaf63`,
  fingerprint de fontes `df0c8a02caf65b1227d85295f27f4c1e5265471720142de3aad29aef36505279`.
  Este SHA identifica o repositório local de build, não o repositório principal.
  Parte da base 095a4a7e, com app.config.js e plugin CA USB desta mudança;
  os módulos nativos do relógio e o motor facial são os originais.
- Gradle 9.3.1, Build Tools 36.0.0, NDK 27.1.12297006, Expo SDK 57,
  React Native 0.86.3; sem upgrade de major.
- Verificação final do manifesto: allowBackup=false, usesCleartextTraffic=false,
  networkSecurityConfig presente. Arquivo APK sem entradas .key/.jks/.pfx/.p12.
- Esse APK20 foi preservado como primeira etapa do ensaio.

Artefato final: `C:/Users/hygor/Downloads/MARCELL-Ponto-APK20-Isolado/ponto-obra-homologacao-21.apk`.

- SHA-256: `a473ba8f5f3dc29cf2b10a3c89352d8b870bcace6979011102de0d5bc3c3d628`.
- Tamanho: 99.399.266 bytes; mesmo pacote e certificado do APK20; versionCode 21.
- Snapshot Linux compilado: `419b6493ac966571e5a0c216731f2bea5e6b3f90`;
  fingerprint `51c5a84b40c527e7a76bffbed71fcc604b5b7fb04e5f97498d0c7a3ac9391550`.
- Delta de código móvel 20 → 21: somente estilo do cabeçalho de TelaPonto.js.
  Assinatura, pacote, incremento de versão e hash verificados antes do install -r.
- Scorecard automático: 9,7; nenhum gate bloqueante ou regressão crítica.
  Isso é cobertura dos critérios automatizados, não nota pessimista de uso real.
  Permanece um item não bloqueante de perfis EAS, fora do fluxo local autorizado.
