export function isFinancialDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(`${value}T12:00:00Z`);
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}

const bahiaCalendar = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Bahia'});

export const FUTURE_PAYMENT_DATE_ERROR = 'Informe a data em que o pagamento foi realizado. Datas futuras ficam na previsão de caixa.';

export function paymentBusinessDate(now = new Date()) {
 return bahiaCalendar.format(new Date(now));
}

export function isFuturePaymentDate(value, now) {
 return isFinancialDate(value) && value > paymentBusinessDate(now);
}

export function financialDateLabel(value,empty='Não informada'){
 return isFinancialDate(value)?value.split('-').reverse().join('/'):value?`Conferir data: ${value}`:empty;
}

export function isBankMovementInClosedPeriod(data, movement) {
 const date=String(movement?.data||'');
 return (data.fechamentosBancarios||[]).some(period=>period.status==='fechado'&&
   (!period.contaBancariaId||!movement?.contaBancariaId||String(period.contaBancariaId)===String(movement.contaBancariaId))&&
   date>=String(period.dataInicio||'')&&date<=String(period.dataFim||''));
}

export function duePeriodRange(today, period) {
 if (!period || period === 'all' || !isFinancialDate(today)) return null;
 if (period === 'day') return {start: today, end: today};

 const date = new Date(today + 'T00:00:00Z');
 const year = date.getUTCFullYear();
 const month = date.getUTCMonth();
 const iso = (monthIndex, day) => new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
 if (period === 'week') {
   const monday = date.getUTCDate() - (date.getUTCDay() + 6) % 7;
   return {start: iso(month, monday), end: iso(month, monday + 6)};
 }
 const months = {month: 1, quarter: 3, semester: 6, year: 12}[period];
 if (!months) return null;
 const firstMonth = Math.floor(month / months) * months;
 return {start: iso(firstMonth, 1), end: iso(firstMonth + months, 0)};
}
