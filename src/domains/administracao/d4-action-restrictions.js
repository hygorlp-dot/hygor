export const D4_ACTION = Object.freeze({
  READ_MEASUREMENT: 'consultar-medicao',
  REGISTER_RECEIPT: 'registrar-recebimento',
  UNLINK_RECEIPT: 'desvincular-recebimento',
  REVERSE_RECEIPT: 'estornar-recebimento',
  READ_INVOICE: 'consultar-nota',
  APPROVE_INVOICE: 'aprovar-nota',
  REGISTER_PAYMENT: 'registrar-pagamento',
  UNLINK_PAYMENT: 'desvincular-pagamento',
  REVERSE_PAYMENT: 'estornar-pagamento',
});

const knownActions = new Set(Object.values(D4_ACTION));

export const canManageD4Profiles = user => user?.role==='admin' && !user.obraId && user.active!==false;

export const D4_ACTION_GROUPS = [
  {title:'Recebimentos',actions:[
    [D4_ACTION.READ_MEASUREMENT,'Consultar parcelas'],
    [D4_ACTION.REGISTER_RECEIPT,'Registrar recebimento'],
    [D4_ACTION.UNLINK_RECEIPT,'Desfazer vínculo do recebimento'],
    [D4_ACTION.REVERSE_RECEIPT,'Estornar recebimento'],
  ]},
  {title:'Notas de fornecedores',actions:[
    [D4_ACTION.READ_INVOICE,'Consultar notas fiscais'],
    [D4_ACTION.APPROVE_INVOICE,'Concluir conferência fiscal'],
    [D4_ACTION.REGISTER_PAYMENT,'Registrar pagamento'],
    [D4_ACTION.UNLINK_PAYMENT,'Desfazer vínculo do pagamento'],
    [D4_ACTION.REVERSE_PAYMENT,'Estornar pagamento'],
  ]},
];

export const d4RestrictionsFor = user => Array.isArray(user?.d4ActionRestrictions)
  ? [...new Set(user.d4ActionRestrictions.filter(action => knownActions.has(action)))].sort()
  : [];

export const isD4Restricted = (user, action) => Boolean(action &&
  Array.isArray(user?.d4ActionRestrictions) && user.d4ActionRestrictions.includes(action));

export function isD4BankUnlinkRestricted(user, transaction) {
  const source=transaction?.vinculo?.tipo;
  const generated=transaction?.gerados||[];
  const reversesReceipt=['companyReceivable','rentalInvoiceBatch'].includes(source)||generated.some(item=>item?.tipo==='recebimentoMedicao');
  const receipt=source==='medicao'||reversesReceipt;
  const payment=['nota','nota_fiscal'].includes(source)||generated.some(item=>item?.tipo==='pagamentoNota');
  return receipt&&isD4Restricted(user,D4_ACTION.UNLINK_RECEIPT)||
    payment&&isD4Restricted(user,D4_ACTION.UNLINK_PAYMENT)||
    reversesReceipt&&isD4Restricted(user,D4_ACTION.REVERSE_RECEIPT)||
    generated.some(item=>item?.tipo==='pagamentoNota')&&isD4Restricted(user,D4_ACTION.REVERSE_PAYMENT);
}
