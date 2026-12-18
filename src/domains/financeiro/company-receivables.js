import {podeAcessarAba} from '../administracao/abas-acesso.js';
import {active,toCents} from './facts.js';

export const receivableKinds = Object.freeze({
  rateio_sala: 'Rateio da sala',
  aporte_socio: 'Aporte de sócio',
  servico: 'Serviço ou projeto',
});

export function monthlyDueDate(first, index) {
  const end = new Date(first+'T12:00:00Z');
  const day = end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth()+index+1,0);
  end.setUTCDate(Math.min(day,end.getUTCDate()));
  return end.toISOString().slice(0,10);
}

export function canUseCompanyReceivables(user, tab) {
  return !!user && user.active !== false && !user.obraId &&
    ['admin','financeiro'].includes(user.role) && podeAcessarAba(user,tab);
}

// A baixa é o próprio lançamento gerado pela Conciliação. Desfazer esse
// lançamento reabre o saldo sem precisar sincronizar um segundo contador.
export function openCompanyReceivables(data, asOf) {
  const received = new Map();
  for (const receipt of data.payments || []) {
    if (!receipt.companyReceivableId || !receipt.conciliado || !active(receipt) || (asOf && receipt.date > asOf)) continue;
    received.set(receipt.companyReceivableId,(received.get(receipt.companyReceivableId) || 0) + toCents(receipt.amount));
  }
  return (data.companyReceivables || []).flatMap(title => {
    if (asOf && title.createdDate > asOf) return [];
    const paid = received.get(title.id) || 0;
    const balance = title.amountCents - paid;
    if (balance <= 0) return [];
    return [{
      id: 'company-receivable|' + title.id, sourceType:'company_receivable', sourceId:title.id,
      description:[receivableKinds[title.kind],title.description].filter(Boolean).join(' · '), counterparty:title.payer, obra:'Empresa (sem obra)', obraId:'',
      amountCents:balance, dueDate:title.dueDate, record:title,
      metadata:{valorOriginal:title.amountCents/100, liquidado:paid/100, saldo:balance/100},
    }];
  });
}
