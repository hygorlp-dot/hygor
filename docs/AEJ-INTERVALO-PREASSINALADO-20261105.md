# Reaproveitamento fiscal do intervalo já conferido

Base de integração: `63dc929eb29cc4c69eae43471ab2fb7f3f5bf311`.
Alteração local, sem push ou deploy. Não altera APK18, banco ou pagamentos.

## Defeito e correção

O tratamento automático do AEJ exigia quatro batidas tipadas. Uma jornada com
duas batidas e intervalo da escala, já aprovada pelo RH, era recusada mesmo com
a conferência e a memória de cálculo preservadas.

O adaptador agora reaproveita essa conferência: conserva os identificadores e
instantes de entrada/saída como fonte O; representa saída/retorno do intervalo
como fonte P, sem identificador de batida nem REP. O responsável e a data vêm
da conferência efetivamente salva. Não grava eventos ou altera a grade.

São exigidos: aprovação do RH, ausência de ajustes das originais, assinatura da
mesma fonte, os dois identificadores, horários da grade iguais aos originais,
marcador explícito `scheduledBreak.source=work-schedule`, intervalo completo
dentro da jornada e totais iguais à memória de cálculo. Tipos devem ser
entrada/saída ou ambos ausentes, conforme o fluxo existente; uma mistura ou
sequência ambígua é rejeitada. Duplicidades permanecem bloqueadas.

Jornadas parciais, ajustes manuais, ausências e outras combinações continuam
exigindo tratamento explícito. Esta correção não completa todo o tratamento
AEJ nem libera o comprovante oficial por si só.

## Evidência e preservação

- Testes novos reproduziram a recusa antes da correção.
- Cobertura do registro produzido pela conferência real do servidor, seguida
  do adaptador, além da serialização/validação AEJ com fontes O/P/P/O.
- Testes verificam os instantes e identificadores originais, responsável,
  ausência de referências falsas nas pré-assinalações e imutabilidade do
  snapshot, da grade e dos pagamentos sintéticos isolados.
- Casos de rejeição cobrem aprovação ausente, cálculo divergente, IDs/tipos
  alterados, conferência desatualizada, intervalo manual, fora da jornada e
  ajustes. Dados sintéticos existem somente nos testes; nada é inserido em
  produção.
- Ajuda e manual atualizados. Sem novo controle visual; a regra fiscal de
  exportação mudou, mantendo os bloqueios de prontidão.

Referência: [leiaute oficial AEJ 002, registro 05 e fontes de marcação](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/leiaute-do-arquivo-eletronico-de-jornada-aej.pdf).

## Validação local executada

`npx vitest run server/ponto-eletronico server/attendance-review.test.js src/domains/ponto/timekeeping.test.js src/domains/ponto/payroll.test.js`:
236 aprovados, 5 ignorados da integração que exige Postgres real. Os 15 casos
novos estão incluídos nessa contagem. `npm run lint` aprovado, incluindo
fronteira financeira, nomes, interface e sincronização da ajuda/manual.
`git diff --check` sem erros. Nenhuma migração, escrita em produção, chamada de
emissão/envio, push, deploy ou compilação nativa foi executada.

O SHA-256 do APK18 permaneceu
`c44704a3be2cd3a98f82f9a09009ad68a7b3bc1251a9dde4bba113ac30a64e51`.
