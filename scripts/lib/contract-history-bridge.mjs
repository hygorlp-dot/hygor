import { historicalFingerprint } from './historical-finance-audit.mjs';

const metrics = ['revenueCents', 'cashInCents', 'receivableCents', 'contractLiabilityCents'];
const categories = ['origem', 'projecao', 'classificacao', 'periodo', 'informacao'];
const validPeriod = value => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

function uniqueIndex(rows, key, description) {
  const byKey = new Map();
  for (const row of rows) {
    const value = key(row);
    if (!value || byKey.has(value)) throw Error(`Identificador ausente ou duplicado em ${description}.`);
    byKey.set(value, row);
  }
  return byKey;
}

// Uma conta do balancete pode ter diversos contratos; as linhas precisam já
// vir alocadas no razão contábil para que a comparação seja significativa.
export function bridgeContractHistory(extract, projection) {
  const {entityId, currency, documents, comparisons, balances} = extract;
  if (!entityId || currency !== 'BRL' || projection.entityId !== entityId ||
    (extract.fixture===true)!==(projection.fixture===true)||
    ![documents,comparisons,balances,projection.comparisons].every(Array.isArray)) {
    throw Error('Informe extrações compatíveis da mesma entidade em BRL e do mesmo tipo de ambiente.');
  }
  const docs = uniqueIndex(documents, row=>row.id, 'documentos');
  const projected = uniqueIndex(projection.comparisons, row=>JSON.stringify([row.period,row.origin,row.sourceId]), 'projeção por origem');
  const mappings = uniqueIndex(comparisons, row=>row.id, 'critérios');
  const balancesById = uniqueIndex(balances, row=>row.id, 'balancete');
  const usedBalances = new Set();
  const rows = [];
  for(const mapping of mappings.values()){
    const {id, period, expectedCents, origin, sourceId, workId, contractId, metric, category, reason, proposedTreatment} = mapping;
    if (!validPeriod(period)||!metrics.includes(metric)||!categories.includes(category)||!reason||!proposedTreatment||
      !origin||!sourceId||!contractId||!workId||!Number.isSafeInteger(expectedCents)||!Array.isArray(mapping.documentIds)) {
      throw Error(`Critério de comparação incompleto em ${id}.`);
    }
    const match = projected.get(JSON.stringify([period,origin,sourceId]));
    if (match && (match.workId!==workId||match.contractId!==contractId)) throw Error(`Obra ou contrato incompatível em ${id}.`);
    const sources = mapping.documentIds.map(documentId=>{
      const source=docs.get(documentId);
      if (source?.entityId!==entityId || source.contractId!==contractId || !source?.kind || !source?.version) {
        throw Error(`Documento incompatível com a origem de ${id}.`);
      }
      return source;
    });
    const balance = balancesById.get(mapping.balanceId);
    if (mapping.balanceId && !balance) throw Error(`Linha contábil ausente em ${id}. Omita o vínculo para registrar falta de evidência.`);
    if (balance && (usedBalances.has(balance.id)||balance.entityId!==entityId||balance.workId!==workId||
      balance.contractId!==contractId||balance.period!==period||balance.metric!==metric||!balance.accountCode||
      !balance.journalIds?.length||!Number.isSafeInteger(balance.cents))) throw Error(`Linha contábil incompatível ou reutilizada em ${id}.`);
    if (balance) usedBalances.add(balance.id);
    const actual = match?.exactOrigin?.[metric] ?? null;
    const prior = match?.baseline?.[metric] ?? null;
    const state = !sources.length||actual===null||!balance ? 'evidencia_pendente' :
      actual!==expectedCents||balance.cents!==expectedCents ? 'divergencia' : 'recomposto';
    rows.push({id,entityId,contractId,workId,period,origin,sourceId,metric,category,priorCents:prior,expectedCents,
      actualCents:actual,trialBalanceCents:balance?.cents??null,state,reason,proposedTreatment,
      proposedProjectionEffectCents:actual===null?null:expectedCents-actual,
      historicalDeltaCents:prior===null?null:expectedCents-prior,documents:sources,
      ledgerEventIds:match?.exactOrigin?.ids??[],accountCode:balance?.accountCode??null,journalIds:balance?.journalIds??[]});
  }
  return {entityId,currency,fixture:extract.fixture===true&&projection.fixture===true,projectionVersion:projection.projectionVersion,
    extractSha256:historicalFingerprint(extract),projectionSha256:historicalFingerprint(projection),rows,
    unallocatedTrialBalanceIds:[...balancesById.keys()].filter(id=>!usedBalances.has(id))};
}
