// Regra semanal do feriado (decisão do responsável, 27/12/2026).
//
// DATA DE CORTE ÚNICA: `lastHolidayOnPreviousRule` é o último feriado que segue
// a regra anterior (só o dia útil imediatamente anterior e posterior). Os
// feriados DEPOIS dele seguem a regra semanal em getHolidayPayRule
// (attendance-engine.js). Feriados até esta data, inclusive, dão sempre o
// mesmo valor de antes, mesmo em mês aberto.
//
// TRAVA: `active` fica desligado enquanto o feriado ainda é pago na quinzena em
// que ele cai (passo 5 do plano: pagar na quinzena em que a semana termina) e
// não há confirmação do feriado no fechamento (passo 4). Sem esses passos, a
// folha pagaria o feriado antes de a semana acabar e uma falta lançada depois
// zeraria o custo de um valor já pago, sem aviso. Com `active` em false, todo
// feriado segue a regra anterior e nenhum valor muda.
//
// Também falta, antes de ativar: a quinzena arquivada tira o ponto do dataset
// (o feriado é calculado ao vivo), e a regra semanal leria a semana como "sem
// dia trabalhado"; o arquivamento precisa congelar o resultado do feriado.
//
// Para ativar: publicar os passos 4 e 5 e o congelamento no arquivamento,
// trocar `active` para true e subir DRE_PROJECTION_VERSION em api/data.js na
// mesma alteração. holiday-rule-config.test.js falha de propósito nessa troca.
export const HOLIDAY_WEEKLY_RULE = Object.freeze({
  lastHolidayOnPreviousRule:"2027-01-01",
  active:false,
});
