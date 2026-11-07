# Comprovantes individuais e AFD/AEJ — validação local

Data: 06/11/2026, America/Bahia. Base anterior à rodada: `994c22b7`.
Sem publicação, mensagens, importação de dados de produção, assinatura oficial,
mudança de política de envio ou alteração de marcações existentes.

## Falhas reproduzidas e corrigidas

### Download individual sem identificador

A API aceitava baixar com eventId vazio. No cofre, o teste de valor verdadeiro
tratava identificador vazio como ausência de identificador e retornava a lista
do próprio titular. Não houve evidência de acesso cruzado a outro titular.

Regressões JavaScript e HTTP real reproduziram a resposta indevida antes da
correção. A API agora exige código de acesso textual e eventId textual de 1 a
100 caracteres para download. O cofre diferencia ausência de identificador
(consulta legítima) de identificador fornecido e inválido. Empresa e titular
continuam derivados de configuração/token; nenhum deles é aceito do navegador.

### AEJ 002: gerador estrito, validador de bytes incompleto

O gerador já recusava os dados inválidos, mas o validador de um arquivo
serializado aceitava oito alterações com contadores intactos. Cada caso falhou
como teste de regressão antes da correção:

- nome do empregador maior que 150 caracteres;
- CNO com tamanho inválido e CAEPF com caracteres não numéricos;
- primeira entrada contratual vazia e segundo par contratual incompleto;
- marcação fora do período declarado;
- sequência do par sem os três dígitos exigidos pelo campo;
- e-mail do desenvolvedor malformado.

A correção aplica as verificações existentes do gerador também aos bytes
recebidos pelo validador. Não muda os bytes de arquivos válidos, os horários
originais, o tratamento RH ou os campos armazenados da ARP. A assinatura CAdES
continua explicitamente não verificada pelo validador estrutural.

## Acesso: evidência real por camada

`test_acervo_http.py` usa servidor HTTP ligado somente a 127.0.0.1, handler
real do worker, SQLite em pasta temporária, PDF produzido pelo renderizador
real e relógio controlado. Cada requisição reabre e fecha o banco persistente.

- PDF de marcação recente, exatamente 48 horas antes e de 72 horas antes
  puderam ser consultados e baixados pelo titular com bytes e SHA-256 iguais.
  Acesso ao acervo anterior não dispara emissão nem envio retroativo.
- Token não acessou outra empresa, outro trabalhador ou evento alheio.
  CPF isolado não autorizou consulta; falta de credencial privada recebeu 403.
- Respostas do cofre não revelaram token individual nem segredo do serviço;
  consulta e download retornaram Cache-Control: no-store.
- Rotação, revogação e expiração no limite de 90 dias invalidaram o token;
  novas conexões ao arquivo preservaram esses controles.
- Paginação HTTP de 208 recibos, com inserção de outro recibo entre páginas:
  os 208 anteriores foram retornados sem repetição ou perda. A nova inserção
  aparece em uma nova consulta, sem perturbar o cursor anterior.
- Download com identificador vazio, booleano, numérico ou coleção recebeu
  rejeição, sem transformar a operação em listagem.
- O estado de entrega dos recibos permaneceu pendente. Não há provedor WhatsApp
  configurado no ensaio nem qualquer chamada de envio.

Limite importante: o manifesto de assinatura usado para popular esse cofre é
dublê explícito de fixture, gravado diretamente no armazenamento temporário.
Não passou por /recibos/salvar e não demonstra validação ICP-Brasil. Os testes
integrados de assinatura real com CA sintética continuam demonstrando que ela
não libera emissão oficial ou ingestão fiscal pelo worker.

Na tela React, oito testes verificaram remoção do segredo da URL, saída do
acesso, recusa de acesso expirado, confirmação explícita de destinatário e
download condicionado ao evento e ao SHA-256. PDF com hash adulterado ou de
outro evento não produziu URL de download; o caminho válido abriu o arquivo e
revogou a URL temporária. São testes React DOM com transporte simulado, não
ensaio de navegador/aplicativo publicado ou entrega a trabalhador real.

## AFD e limites normativos

Foram conferidas as versões publicadas no portal oficial: AFD 004 e AEJ 002.
As cópias consultadas e seus hashes estão no diretório privado de evidências.

| Fonte | SHA-256 do PDF consultado |
| --- | --- |
| [AFD oficial](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-fonte-de-dados-afd.pdf) | 0e7d6c5a967c8e7b211b17e5930a25f26db4db3155a7ed36eac94561bf537cbd |
| [AEJ oficial](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-eletronico-de-jornada-aej.pdf) | e1ff56a62f01411a91020633ecf0f68f746f61cbcab55dd9a7d2ec99c71af5dc |

Os cinco testes do AFD misto passaram com os verificadores independentes
JavaScript/Python: vetor 2/7/5/6/4/7, adulterações de hash/CRC/NSR, filtro com
âncoras, diferença entre CRC e assinatura e vetor conhecido CRC/KERMIT.
Os testes integrados mantiveram os originais, o vínculo por eventId, multiobra
e bloqueio de conferência desatualizada por chegada tardia.

Ambos os verificadores ainda usam a mesma interpretação do hash anterior
entre registros administrativos e tipo 7. Concordância entre eles não resolve
a ambiguidade documental. Mantido INTERPRETACAO_AFD_MISTO_PENDENTE; consultar
`PONTO-AFD-CONSULTA-TECNICA-20261106.md`. Não foram criados fatos históricos,
recalculados hashes internos ou removidos gates para fazer o arquivo passar.

AEJ de período incompleto ou de exceção não suportada continua pendente.
O contrato por documento já separa o AEJ da prontidão do comprovante individual;
esta rodada verificou esse comportamento, sem remover os demais requisitos.

## Validação e preservação

- JavaScript fiscal + consulta React: 182 aprovados, nenhuma falha;
  cinco testes de concorrência PostgreSQL pulados por não configurar servidor
  nesta rodada (foram executados no ensaio anterior de restauração).
- Python assinador/worker/cofre/processador: 50 testes aprovados, incluindo
  os cinco novos ensaios HTTP com acervo populado.
- Lint, design:check, manual:check e TypeScript aprovados.
- Ajuda e manual revisados: os controles, mensagens de recuperação e instruções
  legítimas permanecem os mesmos; não se acrescentaram detalhes de testes ou
  validação interna às telas. Não houve alteração visual, novo APK ou build remoto.
- Os dois ZIPs definitivos do INPI (a5450643 e a7ab5156) tiveram seus SHA-512
  conferidos e permanecem iguais aos hashes preservados.
- Arquivos brutos de testes e fontes oficiais em
  `C:/Users/hygor/.codex/private-config/repp-restauro-20261106/`.

Falta demonstrar a operação instalada com recibo oficialmente assinado e acesso
real do trabalhador, após fechar documentos, dados e demais evidências fiscais.
Este ensaio não marca ACESSO_TRABALHADOR ou conformidade como aprovados em produção.
