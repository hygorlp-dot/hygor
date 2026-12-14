# Matriz de dispositivos - ARCD Ponto de Obra

Registro dos aparelhos físicos em que o app foi testado. **Só entra
"aprovado" na coluna status quem passou pelo [checklist manual](checklist-aparelho.md)
inteiro, no aparelho, com o APK do commit indicado.** Linha sem teste fica
"pendente"; nada aqui é preenchido a partir de emulador ou de teste automatizado.

O scorecard (`scripts/mobile-quality-score.mjs`) lê esta tabela: a nota de
Robustez Android tem teto 9,3 enquanto houver menos de 3 aparelhos
"aprovado", e as notas de UI têm teto 9,0 enquanto nenhuma linha tiver
"ok" em "validação visual".

Colunas:

- **SQLCipher**: banco abre com a chave e `PRAGMA cipher_version` responde (Diagnóstico → Aparelho).
- **TFLite**: os dois modelos carregam (Diagnóstico → Modelos) - anote o tempo de carga.
- **tempo facial**: do toque até o comprovante, mediana de 10 batidas (Diagnóstico → Desempenho).
- **offline**: 20 batidas em modo avião, reabre o app, liga a rede, todas com NSR.
- **reboot**: reinicia o aparelho com batidas pendentes; nada se perde, hora sinalizada até sincronizar.
- **GPS**: GPS desligado não impede a batida.
- **validação visual**: telas conferidas no aparelho (texto não corta, alvos alcançáveis, contraste ao sol).

| modelo | android | ram | câmera | sqlcipher | tflite | tempo facial | offline | reboot | gps | validação visual | commit | data | status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Samsung Galaxy A15 (SM-A155M) - alvo do piloto | 14 | 4 GB | frontal 13 MP | não testado | não testado | não medido | não testado | não testado | não testado | não testado | - | - | pendente |
| Aparelho de entrada com 3 GB (a definir) | - | 3 GB | - | não testado | não testado | não medido | não testado | não testado | não testado | não testado | - | - | pendente |
| Tablet do canteiro (a definir) | - | - | - | não testado | não testado | não medido | não testado | não testado | não testado | não testado | - | - | pendente |
| Samsung Galaxy S25 Ultra (SM-S938B), ensaio USB separado | 17 | não aferida | frontal, cadastro de 3 fotos | banco reabriu; cipher_version não aferido | dois modelos carregados, SHA conferido, 594 ms | reconhecimento confirmado pelo usuário; mediana não medida | 1 batida + foto persistiram na atualização e sincronizaram | reinício físico via ADB em 09/11/2026, modo avião confirmado; operador contou 20 pendentes antes e 20 depois; operador confirmou aviso de hora na primeira batida após reiniciar e fila de 21; banco recebeu 14 eventos anteriores à reconexão (NSRs 5–18) às 16h39min31s; NSRs 19–21 correspondem a marcações posteriores; operador relata que não fez novas tentativas; tela Sincronização conferida por USB com 0 batidas e 0 fotos a enviar; lote de 21 offline não comprovado | aguardando; registro funcionou | parcial: cabeçalho, falha facial, recuperação, comprovante e menu; fontes ampliadas pendentes | 419b6493 (snapshot local de build), APK21 | 06/11/2026 | ensaio parcial |

## Situação

O S25 Ultra recebeu um ensaio físico parcial em 06/11/2026, documentado em
`docs/APK20-ENSAIO-ISOLADO-20261106.md` na raiz. Nenhum aparelho tem aprovação
integral do checklist nesta rodada. As verificações automatizadas que
substituem parte disso - reabertura do banco real, rede, 500, timeout, GPS e
câmera indisponíveis - estão em `src/logica/robustez-fisica.test.js`,
`src/dados/armazem-sqlite.test.js` e `src/logica/regressao.test.js`, e
**não** contam como aparelho aprovado.

## Correção de memória — candidato local APK22 (17/11/2026)

O APK21 reproduziu OOM ao alternar font_scale quatro vezes entre 2.0 e 0.9,
remontando App no mesmo runtime e recarregando FaceNet-512. O candidato local
APK22 reutiliza a carga conferida dos modelos entre remontagens. Teste físico
pós-correção e preservação de fila ainda em andamento nesta anotação.

Ensaios físicos adicionais do APK21: marcação sem GPS e marcação por
encarregado com câmera negada concluídas, NSRs 56 e 57 no backend USB local.
A batida local 37 foi deixada pendente intencionalmente para testar atualização.
Acompanhamento completo: C:/dev/repp-tecnico-20261110/docs/REP-P-APK21-REVISAO-LOCAL-20261117.md.

Resultado posterior: APK22 instalado por atualização, preservando cadastro e
batida pendente local 37, posteriormente sincronizada com NSR 58. Dez mudanças
de fonte 2.0/0.9 no mesmo processo não repetiram OOM; Java alocada ~53–57 MB.
Correção validada para o cenário reproduzido. Aprovação integral continua
pendente dos demais itens físicos e confirmação facial no APK22.

Fechamento 16:05: reconhecimento facial no APK22 confirmado, NSR 59.
Fonte 2.0: ponto, login/PIN e comprovante inspecionados; comprovante legível
por rolagem, Concluir acessível. Registro sintético desse ensaio recebeu NSR 60.
Filas finais de batidas/fotos/problemas zeradas; cadeia local ok. Fonte 0.9,
câmera concedida e localização ligada restauradas. Permanecem SQLCipher por
PRAGMA, TalkBack, sol/50 cm e anti-spoof/pessoa não cadastrada; sem aprovação
integral de aparelho ou liberação de produção.

## APK23 — diagnóstico físico do banco (17/11/2026)

Atualização local do APK22, mesmo pacote/chave. SQLCipher 4.7.0 community
confirmado por PRAGMA; integridade verificada; conexão independente sem chave
recusou leitura. Última sequência 39 e NSR 60 preservados, cadeia ok, filas de
batidas e fotos zeradas. Consulta somente de leitura, sem extração de chave.
Evidências privadas sqlcipher23.xml/png e filas23.xml. Ajuda/manual atualizados.

Ensaios com pessoa não cadastrada, foto impressa/tela e sol/50 cm pulados por
solicitação do usuário; não aprovados. TalkBack em verificação auditiva.

TalkBack: usuário confirmou ouvir corretamente estado e botão em 17/11.
Recurso desativado após o teste. Configurações temporárias restauradas.
Resumo: C:/dev/repp-tecnico-20261110/docs/REP-P-APK23-SQLCIPHER-20261117.md.
