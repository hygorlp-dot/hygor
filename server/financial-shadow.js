// A homologação em sombra precisa usar exatamente a mesma semântica do razão:
// arquivamento preserva o fato econômico; cancelamento e estorno o anulam.
import { active } from "../src/domains/financeiro/ledger.js";
import { classifyReceiptForDre, receiptRecognitionDate } from "../src/domains/dre/receipt-classification.js";
import { buildDreCashManagement } from "../src/domains/conciliacao/cash-allocations.js";
import { buildProcurementFinancialFacts } from "./procurement-financial-facts.js";
const amount = value => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const isoDate = (value, fallback = "1970-01-01") => {
  const text = String(value || "");
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  if (/^\d{4}-\d{2}$/.test(text)) return `${text}-20`;
  return fallback;
};

const settlement = (legacyType, legacyId, value, date, transactionId = "") => ({
  legacyType, legacyId:String(legacyId), amount:amount(value), date:isoDate(date),
  bankTransactionLegacyId:String(transactionId || ""),
});

// Achado de 21/08/2026: dreSnapshots (buildDreProjectionRows) recomputa a
// projeção da empresa inteira (~1.764 linhas em produção) e dominava o
// tempo de financial_sync_legacy_facts. A tela de DRE já se auto-repara na
// leitura (api/data.js, ação financial-dre-report, via
// sourceRevision/updated_at), então o caminho de escrita transacional passa
// includeDreSnapshots:false - só o job manual/de deploy (financial-shadow-sync,
// scripts/apply-financial-shadow.mjs) precisa do array completo, e nenhum
// dos dois passa essa opção, preservando o comportamento de sempre.
export const buildLegacyFinancialFacts = (data, { includeDreSnapshots = true } = {}) => {
  const facts = [];
  const push = fact => {
    if (!fact.legacyId || !(fact.titleAmount > 0)) return;
    facts.push({
      obraId:"", contractId:"", partyId:"", dueDate:fact.date,
      recognizedAmount:0, settlements:[], metadata:{},
      ...fact,
      titleAmount:amount(fact.titleAmount),
      recognizedAmount:amount(fact.recognizedAmount),
      date:isoDate(fact.date),
      dueDate:fact.dueDate === null ? null : isoDate(fact.dueDate || fact.date),
      settlements:(fact.settlements || []).filter(item => item.amount > 0),
    });
  };

  for (const item of (data?.medicoes || []).filter(active)) {
    const receipts = Array.isArray(item.recebimentos) && item.recebimentos.length
      ? item.recebimentos.filter(active).map(receipt => settlement("medicao_recebimento", receipt.id || `${item.id}:recebimento`, receipt.valor, receipt.data || item.dataPagamento, receipt.transacaoId))
      : (Number(item.valorRecebido || 0) > 0
        ? [settlement("medicao_recebimento", `${item.id}:legado`, item.valorRecebido, item.dataPagamento || item.dataVencimento, item.transacaoId)]
        : []);
    push({
      legacyType:"medicao", legacyId:String(item.id), category:"billed", direction:"receivable",
      obraId:String(item.obraId || ""), titleAmount:item.valorPrevisto,
      recognizedAmount:item.valorPrevisto, recognitionType:"revenue_recognized",
      date:item.dataEmissao || item.dataVencimento || item.competencia,
      dueDate:item.dataVencimento || item.competencia, settlements:receipts,
      metadata:{ descricao:item.descricao || "", competencia:item.competencia || "" },
    });
  }

  for (const item of (data?.payments || []).filter(active)) {
    const classification=classifyReceiptForDre(item);
    push({
      legacyType:"recebimento_avulso", legacyId:String(item.id), category:classification.recognizeRevenue?"billed":"received", direction:"receivable",
      obraId:String(item.obraId || ""), titleAmount:item.amount, date:classification.recognizeRevenue?receiptRecognitionDate(item):item.date,
      recognizedAmount:classification.recognizeRevenue?item.amount:0,
      ...(classification.recognizeRevenue?{recognitionType:"revenue_recognized"}:{}),
      settlements:[settlement("recebimento_avulso", item.id, item.amount, item.date, item.transacaoId)],
      metadata:{ descricao:item.description || item.descricao || "", categoria:classification.category, competencia:item.competencia || "", efeitoDRE:item.efeitoDRE || "a_classificar" },
    });
  }

  for (const item of (data?.pagsTerceiros || []).filter(active)) {
    push({
      legacyType:"pagamento_terceiro", legacyId:String(item.id), category:"thirdParty", direction:"payable",
      // Quem desembolsou o dinheiro não muda a obra que recebeu o serviço.
      // Perder este vínculo deslocava um custo de obra para a empresa na carga
      // em sombra e impedia a conferência por obra antes de FIN-003.
      obraId:String(item.obraId || ""),
      titleAmount:item.amount || item.valor, recognizedAmount:item.amount || item.valor,
      recognitionType:"cost_recognized", date:item.date || item.data,
      settlements:[settlement("pagamento_terceiro", item.id, item.amount || item.valor, item.date || item.data, item.transacaoId)],
      metadata:{ pagador:item.pagador || "obra", terceirizadoId:item.tercId || "" },
    });
  }

  const expensePayment = (type, item) => {
    const registered = item.contasPagarRegistrado === true;
    const paid = item.pago === true || item.dataPagamento || item.pagamentoId ||
      item.transacaoId || (type === "despesa_obra" && item.caixaObraId);
    const bankDate = registered && item.transacaoId
      ? (data.transacoes || []).find(transaction => transaction.id === item.transacaoId)?.data
      : "";
    return {
      ...(registered && { dueDate:item.vencimento || null }),
      settlements:!registered || paid
        ? [settlement(type, item.id, item.valor, item.dataPagamento || item.data || bankDate || item.competencia, item.transacaoId)]
        : [],
    };
  };

  for (const item of (data?.outrasDesp || []).filter(active)) {
    push({
      legacyType:"despesa_obra", legacyId:String(item.id), category:"expenses", direction:"payable",
      obraId:String(item.obraId || ""), titleAmount:item.valor, recognizedAmount:item.valor,
      recognitionType:"cost_recognized", date:item.data || item.competencia,
      ...expensePayment("despesa_obra", item),
      metadata:{ categoria:item.categoria || "", descricao:item.descricao || "", competencia:item.competencia || "" },
    });
  }

  for (const item of (data?.despesasEmpresa || []).filter(active)) {
    push({
      legacyType:"despesa_empresa", legacyId:String(item.id), category:"companyExpenses", direction:"payable",
      titleAmount:item.valor, recognizedAmount:item.valor, recognitionType:"cost_recognized",
      date:item.data || item.competencia,
      ...expensePayment("despesa_empresa", item),
      metadata:{ categoria:item.categoria || "", descricao:item.descricao || "", competencia:item.competencia || "" },
    });
  }

  buildProcurementFinancialFacts(data).forEach(push);

  const bankTransactions = (data?.transacoes || []).filter(active).map(item => ({
    legacyId:String(item.id), amount:Math.abs(amount(item.valor)), direction:Number(item.valor) >= 0 ? "in" : "out",
    date:isoDate(item.data), description:item.descricao || "", obraId:String(item.obraId || ""),
    status:item.status === "ignorado" ? "ignored" : "pending",
    metadata:{ extratoId:item.extratoId || "", legacyStatus:item.status || "pendente" },
  })).filter(item => item.legacyId && item.amount > 0);

  const cash=buildDreCashManagement(data);
  return { facts, bankTransactions, cashEntries:cash.entries, cashAllocations:cash.allocations,
    dreSnapshots:includeDreSnapshots?buildDreProjectionRows(data):[] };
};

export const summarizeLegacyFinancialFacts = ({ facts = [] } = {}) => {
  const byScope = {};
  const ensure = obraId => byScope[obraId || "empresa"] ||= {
    billed:0, received:0, thirdParty:0, expenses:0, companyExpenses:0, purchases:0,
  };
  for (const fact of facts) {
    const row = ensure(fact.obraId);
    if (fact.category === "billed") row.billed += amount(fact.recognizedAmount);
    if (fact.category === "received" || fact.category === "billed") {
      row.received += amount((fact.settlements || []).reduce((sum, item) => sum + item.amount, 0));
    }
    if (["thirdParty", "expenses", "companyExpenses", "purchases"].includes(fact.category)) {
      row[fact.category] += amount(fact.recognizedAmount);
    }
  }
  Object.values(byScope).forEach(row => Object.keys(row).forEach(key => { row[key] = amount(row[key]); }));
  return byScope;
};

export const compareFinancialScopes = (legacy = {}, canonical = {}, tolerance = 0.01) => {
  const scopes = [...new Set([...Object.keys(legacy), ...Object.keys(canonical)])].sort();
  const metrics = ["billed", "received", "thirdParty", "expenses", "companyExpenses", "purchases"];
  const rows = [];
  for (const scope of scopes) {
    for (const metric of metrics) {
      const legacyAmount = amount(legacy[scope]?.[metric]);
      const canonicalAmount = amount(canonical[scope]?.[metric]);
      const difference = amount(canonicalAmount - legacyAmount);
      if (Math.abs(difference) > tolerance) rows.push({ scope, metric, legacyAmount, canonicalAmount, difference });
    }
  }
  return rows;
};

export const compareDreProjectionRows = (expectedRows = [], events = [], tolerance = 0.01) => {
  const canonical=new Map();
  const inactive=new Set();
  for(const event of events){
    if(event.event_type!=="dre_snapshot")continue;
    if(event.payload?.active===false)inactive.add(event.source_id);
    else if(event.payload)canonical.set(event.source_id,event.payload);
  }
  const divergences=[];
  const structure=(sourceId,path,expected,actual)=>divergences.push({
    sourceId,path,kind:"structure",expected,canonical:actual??null,
  });
  const compare=(expected,actual,path,sourceId)=>{
    if(typeof expected==="number"){
      if(!Number.isFinite(actual)){
        structure(sourceId,path,expected,actual);
        return;
      }
      const difference=amount(actual-expected);
      if(Math.abs(difference)>tolerance)divergences.push({sourceId,path,kind:"value",expected:amount(expected),canonical:amount(actual),difference});
      return;
    }
    if(Array.isArray(expected)){
      if(!Array.isArray(actual)){
        structure(sourceId,path,"lista",actual);
        return;
      }
      if(expected.length!==actual.length){
        structure(sourceId,`${path}.length`,expected.length,actual.length);
        return;
      }
      expected.forEach((item,index)=>compare(item,actual[index],`${path}[${index}]`,sourceId));
      return;
    }
    if(expected&&typeof expected==="object"){
      if(!actual||typeof actual!=="object"||Array.isArray(actual)){
        structure(sourceId,path,"objeto",actual);
        return;
      }
      for(const [key,value] of Object.entries(expected))compare(value,actual[key],path?`${path}.${key}`:key,sourceId);
      return;
    }
    if(expected!==actual)structure(sourceId,path,expected,actual);
  };
  for(const row of expectedRows){
    const actual=canonical.get(row.sourceId);
    if(actual){
      compare(row.payload,actual,"",row.sourceId);
      continue;
    }
    const isInactive=inactive.has(row.sourceId);
    divergences.push({sourceId:row.sourceId,path:"",kind:isInactive?"inactive_projection":"not_materialized",
      expected:"Projeção ativa",canonical:isInactive?"Inativa":"Ausente"});
  }
  return divergences;
};

export const summarizeCanonicalFinancialRows = ({ titles = [], settlements = [], events = [] } = {}) => {
  const result={};
  const ensure=scope=>result[scope||"empresa"]||={
    billed:0,received:0,thirdParty:0,expenses:0,companyExpenses:0,purchases:0,
  };
  const titleById=new Map(titles.map(title=>[title.id,title]));
  for(const event of events){
    if(!["revenue_recognized","cost_recognized"].includes(event.event_type))continue;
    if(event.payload?.active===false)continue;
    const row=ensure(event.payload?.obraId),category=event.payload?.category;
    if(category==="billed")row.billed+=Number(event.payload?.amount||0);
    else if(["thirdParty","expenses","companyExpenses","purchases"].includes(category))row[category]+=Number(event.payload?.amount||0);
  }
  for(const item of settlements.filter(row=>row.status==="active")){
    const title=titleById.get(item.title_id),category=title?.metadata?.category||item.metadata?.category;
    if(title?.direction==="receivable"&&["billed","received"].includes(category))ensure(title.obra_id).received+=Number(item.amount||0);
  }
  Object.values(result).forEach(row=>Object.keys(row).forEach(key=>{row[key]=amount(row[key]);}));
  return result;
};
import { buildDreProjectionRows } from "./dre-projection.js";
