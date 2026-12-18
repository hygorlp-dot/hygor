import {active,statusOf} from "../src/domains/financeiro/facts.js";
import {contractAdvanceBillingDate,isContractAdvance} from "../src/domains/financeiro/contract-advance.js";
import {buildFinancialLedger,measurementDate,selectAccountsReceivable,selectCashFlow} from "../src/domains/financeiro/ledger.js";
import {valorContratoVigente} from "../src/domains/obras/contract-amendments.js";
import {uniquePortalRecords} from './client-portal-records.js';
const amount=value=>Math.round((Number(value)||0)*100)/100;
// Parcelas exibidas: mesma data que o razão usa para a cobrança (emissão,
// depois vencimento, depois competência; antecipação pela data de cobrança).
export const clientContractMeasurements=(data,projectId,asOf)=>uniquePortalRecords((data.medicoes||[]).filter(item=>{
  if(String(item.obraId)!==projectId||!active(item)||statusOf(item)==="preparacao")return false;
  if(isContractAdvance(item)){
    const billedAt=contractAdvanceBillingDate(item);
    return Boolean(billedAt&&billedAt<=asOf);
  }
  const date=measurementDate(item);
  return !date||date<=asOf;
}));

// Telas mensais (extrato e taxa de administração) agrupam pela competência:
// a parcela de novembro com vencimento em dezembro pertence a novembro.
export const clientMonthlyMeasurements=(data,projectId,cutoff)=>uniquePortalRecords((data.medicoes||[]).filter(item=>{
  if(String(item.obraId)!==projectId||!active(item)||statusOf(item)==="preparacao")return false;
  if(isContractAdvance(item)){
    const billedAt=contractAdvanceBillingDate(item);
    return Boolean(billedAt&&billedAt<=cutoff);
  }
  return (!item.dataEmissao||item.dataEmissao<=cutoff)&&Boolean(item.dataEmissao||!item.competencia||item.competencia<=cutoff.slice(0,7));
}));

// Recebido e saldo a receber vêm do mesmo razão do painel da obra no ERP
// (selectCashFlow até a data e selectAccountsReceivable na data). Todas as
// medições da obra entram: o razão não cobra a antecipação antes da emissão,
// mas conta o dinheiro já recebido por ela. "Pago" é o que entrou pelo
// contrato (baixas de medição e recebimentos avulsos); o aporte no caixa da
// obra tem área própria no portal.
const CONTRACT_CASH_SOURCES=new Set(["medicao","recebimento_avulso"]);
export function clientReceivablesPosition(data,projectId,asOf){
  const medicoes=uniquePortalRecords((data.medicoes||[]).filter(item=>String(item.obraId)===projectId))
    .map(item=>Array.isArray(item.recebimentos)?{...item,recebimentos:uniquePortalRecords(item.recebimentos)}:item);
  const ledger=buildFinancialLedger({...data,medicoes});
  const receivable=selectAccountsReceivable(ledger,{obraId:projectId,asOfDate:asOf});
  const cash=selectCashFlow(ledger,{obraId:projectId,endDate:asOf});
  const byMeasurement=new Map(receivable.items.filter(item=>item.sourceType==="medicao").map(item=>[String(item.sourceId),item]));
  const billedCents=ledger.events.filter(event=>event.effect==="receivable_increase"&&event.sourceType==="medicao"&&event.obraId===projectId&&(!event.date||event.date<=asOf))
    .reduce((sum,event)=>sum+event.amountCents,0);
  const receipts=cash.events.filter(event=>event.effect==="cash_in"&&CONTRACT_CASH_SOURCES.has(event.sourceType));
  const paidCents=receipts.reduce((sum,event)=>sum+event.amountCents,0);
  return {receivable,cash,receipts,paidCents,byMeasurement,billedCents};
}

export const clientMeasurementPaid=(position,measurement)=>(position.byMeasurement.get(String(measurement.id))?.decreaseCents||0)/100;
export const clientMeasurementBalance=(position,measurement)=>{
  const item=position.byMeasurement.get(String(measurement.id));
  return item?item.balanceCents/100:0;
};
// Saldo da cobrança pelo que o razão já baixou dela, inclusive antes de o
// razão registrar a cobrança (vencimento depois da data de corte).
export const clientMeasurementOpen=(position,measurement)=>Math.max(0,Math.round((Number(measurement.valorPrevisto)||0)*100)-(position.byMeasurement.get(String(measurement.id))?.decreaseCents||0))/100;
export function clientMeasurementStatus(position,measurement){
  const status=position.byMeasurement.get(String(measurement.id))?.status;
  return status==="liquidado"?"Recebida":status==="parcial"?"Recebida parcialmente":"Em aberto";
}

export function buildClientContractPosition({data,projectId,asOf}){
  const work=data.obras?.find(item=>String(item.id)===projectId);
  if(!work)return null;
  const measurements=clientContractMeasurements(data,projectId,asOf);
  const position=clientReceivablesPosition(data,projectId,asOf);
  const open=measurements.map(item=>({id:item.id,description:item.descricao||item.numeroParcela||"Parcela do contrato",dueDate:/^\d{4}-\d{2}-\d{2}$/.test(item.dataVencimento||'')?item.dataVencimento:'',amount:amount(item.valorPrevisto),paid:amount(clientMeasurementPaid(position,item)),balance:amount(clientMeasurementBalance(position,item)),accumulatedPercentage:item.tipo==="percentual"?Number(item.percentualAcumulado):null,periodPercentage:item.tipo==="percentual"?Number(item.percentualPeriodo):null})).filter(item=>item.balance>0).sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')||String(a.id).localeCompare(String(b.id)));
  const percentages=measurements.filter(item=>item.tipo==="percentual"&&(!item.competencia||item.competencia<=asOf.slice(0,7))).sort((a,b)=>String(a.dataEmissao||a.competencia||"").localeCompare(String(b.dataEmissao||b.competencia||""))||String(a.dataVencimento||"").localeCompare(String(b.dataVencimento||"")));
  const latest=percentages.at(-1),percentage=latest?Math.max(0,Math.min(100,Number(latest.percentualAcumulado)||0)):null;
  const contract=valorContratoVigente(work);
  return {domain:"contract_position",payload:{id:`contrato-${projectId}`,asOf,frequency:work.billingFrequency||"",measurementKind:latest?'percentual':measurements.length?'valor':'sem_medicao',contractCurrent:contract,accumulatedPercentage:percentage,accumulatedAmount:percentage===null?null:amount(contract*percentage/100),openInstallments:open}};
}
