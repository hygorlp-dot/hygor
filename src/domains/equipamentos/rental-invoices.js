import { isValidIsoDate } from "./date.js";

const text=value=>String(value||"").trim();
export const rentalWorkId=record=>text(record?.workId||record?.obraId||record?.rentalSiteReferences?.workId||record?.rentalSiteReferences?.obraId);
// O DRE confere a chave original da fatura. Nos cadastros transferidos, o
// local do cliente fica em uma referência separada da obra própria.
export const rentalReceiptWork=invoice=>({workId:invoice.workId,
  ...(invoice.rentalSiteReferences?.workId?{rentalSiteReferences:{workId:invoice.rentalSiteReferences.workId}}:{})});

export const isIssuedRentalInvoice = invoice => ["issued", "partially_paid", "paid"].includes(invoice?.status);

export function rentalInvoiceDiscountPosition(invoice) {
  const revision = invoice?.discountRevisions?.at(-1);
  const originalDiscountCents = Number(invoice?.discountAmountCents ?? 0);
  const originalNetCents = Number(invoice?.netAmountCents ?? 0);
  const receivedCents = Number(invoice?.receivedAmountCents ?? 0);
  const discountCents = revision?.discountCents ?? originalDiscountCents;
  const netCents = originalNetCents + originalDiscountCents - discountCents;
  const openCents = revision ? Math.max(0, netCents - receivedCents) : Number(invoice?.openAmountCents ?? 0);
  return {originalDiscountCents, originalNetCents, receivedCents, discountCents, netCents, openCents};
}

export const rentalInvoiceOpenCents = invoice => rentalInvoiceDiscountPosition(invoice).openCents;
export const hasOpenRentalInvoice = invoice => isIssuedRentalInvoice(invoice) && rentalInvoiceOpenCents(invoice) > 0 &&
  (invoice.status !== "paid" || Boolean(invoice.discountRevisions?.length));

export function validateRentalDiscountRevision(invoice, input) {
  if (!isIssuedRentalInvoice(invoice)) return {ok:false, reason:"Selecione uma fatura emitida e não cancelada."};
  const {originalNetCents, originalDiscountCents, receivedCents, discountCents: previousDiscountCents} = rentalInvoiceDiscountPosition(invoice);
  const grossCents = Number(invoice.grossAmountCents ?? originalNetCents + originalDiscountCents);
  const {discountCents} = input;
  const reason = text(input.reason);
  if (![originalNetCents, originalDiscountCents, receivedCents, grossCents].every(value => Number.isSafeInteger(value) && value >= 0) || !originalNetCents) {
    return {ok:false, reason:"Confira os valores da fatura original antes de registrar uma revisão."};
  }
  if (!Number.isSafeInteger(discountCents) || discountCents < 0 || discountCents > grossCents) {
    return {ok:false, reason:"Informe um desconto em reais entre zero e o valor bruto da fatura."};
  }
  const netCents = originalNetCents + originalDiscountCents - discountCents;
  if (!Number.isSafeInteger(netCents) || netCents < receivedCents) return {ok:false, reason:"O valor revisado não pode ficar abaixo do que já foi recebido. Confira o recebimento com o Financeiro."};
  if (discountCents === previousDiscountCents) return {ok:false, reason:"Informe um desconto diferente do valor vigente."};
  if (!reason || reason.length > 500) return {ok:false, reason:"Informe o motivo da revisão em até 500 caracteres."};
  return {ok:true, record:{discountCents, previousDiscountCents, netCents, reason}};
}
export const validateRentalInvoice=(input={},items=[])=>{
  const rentalId=text(input.rentalId),workId=text(input.workId),competence=text(input.competence);
  const issueDate=text(input.issueDate),dueDate=text(input.dueDate),number=text(input.number);
  if(!rentalId||!workId||!number)return {ok:false,reason:"Informe locação, obra e número da fatura."};
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(competence))return {ok:false,reason:"Informe uma competência válida."};
  if(!isValidIsoDate(issueDate)||!isValidIsoDate(dueDate)||dueDate<issueDate)return {ok:false,reason:"Informe datas válidas de emissão e vencimento."};
  if(!items.length)return {ok:false,reason:"Selecione ao menos uma linha para faturar."};
  if(items.some(item=>String(item.rentalId)!==rentalId||String(item.workId)!==workId||item.competence!==competence))return {ok:false,reason:"Todas as linhas devem pertencer à mesma locação, obra e competência."};
  if(items.some(item=>!["open","measured"].includes(item.status)))return {ok:false,reason:"Somente linhas abertas ou medidas podem ser faturadas."};
  const grossAmountCents=items.reduce((sum,item)=>sum+Number(item.grossAmountCents||0),0);
  const discountAmountCents=items.reduce((sum,item)=>sum+Number(item.discountAmountCents||0),0);
  const taxAmountCents=items.reduce((sum,item)=>sum+Number(item.taxAmountCents||0),0);
  const netAmountCents=items.reduce((sum,item)=>sum+Number(item.netAmountCents||0),0);
  if(!Number.isSafeInteger(netAmountCents)||netAmountCents<=0)return {ok:false,reason:"O valor líquido da fatura deve ser positivo."};
  return {ok:true,record:{rentalId,workId,competence,number,issueDate,dueDate,grossAmountCents,
    discountAmountCents,taxAmountCents,netAmountCents,status:"issued",receivedAmountCents:0,openAmountCents:netAmountCents}};
};
