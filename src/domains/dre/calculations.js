import { valorContratoVigente } from "../obras/contract-amendments.js";
import { isApprovedTechnicalMeasurement } from "../medicoes/constants.js";
import { isRentalCompetenceInCompany } from "../equipamentos/rental-archive.js";
import { recognizeRentalRevenue } from "../equipamentos/rental-revenue-recognition.js";
import {
  buildFinancialLedger,
  selectDRE,
  selectCashFlow,
  selectAccountsReceivable,
  selectAccountsPayable,
  selectCommitments,
  selectFinancialMovements,
  validateFinancialReconciliation,
  active,
  toCents,
  fromCents,
} from "../financeiro/ledger.js";

export const calculateContractProjection = (work, laborCost, extraCosts = {}) => {
  const contractType = work?.contractType || "fixed_labor";
  // Contrato vigente = original + aditivos aprovados (Onda 4.1).
  const contractValue = valorContratoVigente(work);
  const administrationRate = Number(work?.adminPercentage || 0) / 100;
  const {
    benefitCost = 0, materialCost = 0, tercCost = 0,
    outrasTotal = 0, equipCost = 0, rescTotal = 0,
    materialCostExcludedFromAdmin = 0, fieldEngineeringCost = 0,
  } = extraCosts;
  const outrosCustos = outrasTotal + equipCost + rescTotal + fieldEngineeringCost;
  const totalCost = laborCost + benefitCost + tercCost + materialCost + outrosCustos;
  const incluiMaoDeObra = work?.adminBaseMaoDeObra !== undefined
    ? !!work.adminBaseMaoDeObra : contractType === "admin_only";
  const incluiMateriais = work?.adminBaseMateriais !== undefined ? !!work.adminBaseMateriais : true;
  const incluiTerceirizados = work?.adminBaseTerceirizados !== undefined
    ? !!work.adminBaseTerceirizados : true;
  const incluiEquipamentos = work?.adminBaseEquipamentos ?? contractType === 'admin_only';
  const incluiEngenhariaCampo = work?.adminBaseEngenhariaCampo ?? contractType === 'admin_only';
  // Material lançado como "não entra na taxa de administração" continua
  // contando no custo total da obra, só não pode inflar a base sobre a qual
  // a taxa de administração é calculada.
  const adminEligibleMaterialCost = Math.max(0, materialCost - materialCostExcludedFromAdmin);
  const adminBase = (incluiMaoDeObra ? laborCost + benefitCost : 0)
    + (incluiMateriais ? adminEligibleMaterialCost : 0)
    + (incluiTerceirizados ? tercCost : 0)
    + (incluiEquipamentos ? equipCost : 0)
    + (incluiEngenhariaCampo ? fieldEngineeringCost : 0)
    + (contractType === "admin_only" ? outrasTotal + rescTotal : 0);
  let revenue = 0;
  if (contractType === "fixed_labor") revenue = contractValue;
  else if (contractType === "fixed_labor_admin") revenue = contractValue + adminBase * administrationRate;
  else if (contractType === "admin_only") revenue = adminBase * administrationRate;
  const margin = revenue - laborCost;
  return {
    revenue, margin, marginPct:revenue ? margin / revenue * 100 : 0,
    commitment:contractValue ? laborCost / contractValue * 100 : null,
    totalCost, adminBase, adminBaseMisto:adminBase,
    incluiMaoDeObra, incluiMateriais, incluiTerceirizados, outrosCustos,
    incluiEquipamentos, incluiEngenhariaCampo, fieldEngineeringCost,
    adminEligibleMaterialCost,
  };
};

// Adaptadores públicos do DRE. A fórmula financeira vive exclusivamente no
// ledger; as dependências injetadas apenas traduzem ponto e equipamentos,
// cujos motores operacionais continuam em seus módulos próprios.
// Avanço físico oficial da obra (decisão do dono em 30/10/2026): a medição
// técnica aprovada manda; sem ela, a medição percentual de cobrança. Medições
// canceladas, em rascunho ou excluídas nunca contam (técnica sem status é a
// confirmada antiga, como no faturamento). Sem nenhuma, null: o DRE mostra 0 e
// o painel recorre ao cronograma, identificado como tal.
const maiorPercentual = (lista, campo) => lista.length ? Math.max(...lista.map(item => Number(item[campo] || 0))) : null;
export const avancoFisicoOficial = (data, obraId) => {
  const tecnicas = (data.medicoesObra || []).filter(measurement => measurement?.obraId === obraId && active(measurement)
    && (!measurement.status || isApprovedTechnicalMeasurement(measurement)));
  if (tecnicas.length) return maiorPercentual(tecnicas, "avancoFisico");
  return maiorPercentual((data.medicoes || []).filter(measurement => measurement?.obraId === obraId
    && measurement.tipo === "percentual" && active(measurement)), "percentualAcumulado");
};

export const createDreCalculations = ({
  getDays,
  getQ,
  monthName,
  calcObraLaborCost,
  calcEquipCustoObra,
  calcEquipFaturamentoEmpresa,
  canonicalEvents = [],
}) => {
  const diasPeriodoDRE = (year, month, periodo = "mes") => {
    if (periodo === "q1") return getQ(year, month).q1;
    if (periodo === "q2") return getQ(year, month).q2;
    return getDays(year, month);
  };

  const context = (year, month, periodo) => {
    const ym = `${year}-${String(month + 1).padStart(2, "0")}`;
    const days = diasPeriodoDRE(year, month, periodo);
    return { ym, days, per0: days[0] || "", perF: days[days.length - 1] || "" };
  };

  const supplementalLabor = (data, obraId, ctx) => {
    const events = [];
    const labor = calcObraLaborCost(data, obraId, ctx.days) || {};
    const laborCents = toCents(labor.laborCost);
    const benefitCents = toCents(labor.benefitCost);
    if (laborCents > 0) events.push({
      id:`ponto:${obraId}:${ctx.per0}:${ctx.perF}:labor`, effect:"cost", amountCents:laborCents,
      date:ctx.perF, competence:ctx.ym, obraId, category:"mao_obra",
      description:"Mão de obra própria", sourceType:"ponto", sourceId:`${obraId}:${ctx.per0}:${ctx.perF}`,
    });
    if (benefitCents > 0) events.push({
      id:`ponto:${obraId}:${ctx.per0}:${ctx.perF}:benefits`, effect:"cost", amountCents:benefitCents,
      date:ctx.perF, competence:ctx.ym, obraId, category:"beneficios",
      description:"Benefícios da equipe", sourceType:"ponto", sourceId:`${obraId}:${ctx.per0}:${ctx.perF}`,
    });
    return { events, labor };
  };

  const supplementalForWork = (data, obraId, ctx) => {
    const {events,labor} = supplementalLabor(data, obraId, ctx);
    const equipmentCents = toCents(calcEquipCustoObra(data, obraId, ctx.ym, ctx.per0, ctx.perF));
    if (equipmentCents > 0) events.push({
      id:`equipamento:${obraId}:${ctx.per0}:${ctx.perF}:cost`, effect:"cost", amountCents:equipmentCents,
      date:ctx.perF, competence:ctx.ym, obraId, category:"equipamento",
      description:"Uso e locação de equipamentos", sourceType:"equipamento", sourceId:`${obraId}:${ctx.per0}:${ctx.perF}`,
      metadata:{internalTransfer:true},
    });
    return { events, labor, equipmentCents };
  };

  const buildPeriodLedger = (data, ctx, corporateEvents) => {
    const supplemental = (data.obras || []).flatMap(work => supplementalForWork(data, work.id, ctx).events);
    return buildFinancialLedger(data, { supplementalEvents: [...supplemental,...corporateEvents,...canonicalEvents] });
  };

  const calcDREObra = (data, obraId, year, month, periodo = "mes") => {
    const ctx = context(year, month, periodo);
    const obra = (data.obras || []).find(item => item.id === obraId);
    const supplemental = supplementalForWork(data, obraId, ctx);
    const ledger = buildFinancialLedger(data, { supplementalEvents: [...supplemental.events,...canonicalEvents] });
    const filters = {
      obraId, startDate:ctx.per0, endDate:ctx.perF, asOfDate:ctx.perF,
      ...(periodo === "mes" ? { competence:ctx.ym } : {}),
    };
    // DRE mensal é regime de competência: o documento entra no mês da sua
    // competência mesmo emitido depois do fim do mês. O corte por data
    // (asOfDate) vale para caixa e posições, não para a DRE: com ele, a nota de
    // competência julho emitida em agosto não aparecia em mês nenhum.
    const dreFilters = periodo === "mes" ? { ...filters, asOfDate:"" } : filters;
    const dre = selectDRE(ledger, dreFilters);
    const cash = selectCashFlow(ledger, filters);
    const receivable = selectAccountsReceivable(ledger, { obraId, asOfDate:ctx.perF });
    const payable = selectAccountsPayable(ledger, { obraId, asOfDate:ctx.perF });
    const commitments = selectCommitments(ledger, { obraId, asOfDate:ctx.perF });
    const conference = validateFinancialReconciliation(ledger, dreFilters);
    const events = dre.events;
    const sumCategory = (...categories) => fromCents(events
      .filter(event => event.effect === "cost" && categories.includes(event.category))
      .reduce((sum, event) => sum + event.amountCents, 0));
    const sumSource = (...sources) => fromCents(events
      .filter(event => event.effect === "cost" && sources.includes(event.sourceType))
      .reduce((sum, event) => sum + event.amountCents, 0));
    const medDoMes = (data.medicoes || []).filter(measurement =>
      measurement.obraId === obraId
      && (periodo === "mes"
        ? String(measurement.competencia || measurement.dataEmissao || measurement.dataVencimento || "").startsWith(ctx.ym)
        : String(measurement.dataEmissao || measurement.dataVencimento || `${measurement.competencia}-01`) >= ctx.per0
          && String(measurement.dataEmissao || measurement.dataVencimento || `${measurement.competencia}-01`) <= ctx.perF));
    // No mês, detalhamento e acumulado seguem a mesma competência do total da DRE.
    const outrasDesp = (data.outrasDesp || []).filter(expense =>
      expense.obraId === obraId
      && (periodo === "mes"
        ? String(expense.competencia || expense.data || "").startsWith(ctx.ym)
        : String(expense.data || `${expense.competencia || ""}-01`) >= ctx.per0
          && String(expense.data || `${expense.competencia || ""}-01`) <= ctx.perF)
      && active(expense));
    const faturadoAcum = fromCents(selectDRE(ledger, { obraId, endDate:periodo === "mes" ? ctx.ym : ctx.perF }).revenueCents);
    const recebidoAcum = fromCents(selectCashFlow(ledger, { obraId, endDate:ctx.perF }).cashInCents);
    const contratoTotal = valorContratoVigente(obra);
    const faturamento = dre.revenue;
    const recebido = cash.cashIn;
    const totalCustos = dre.costs;
    const lucroBruto = dre.result;
    const saldoCaixa = cash.balance;
    const tercCost = sumCategory("terceirizado");
    const rescTotal = sumCategory("rescisao");
    const outrasTotal = sumSource("outra_despesa")+fromCents(events.filter(event=>event.effect==="cost"&&event.sourceType==="canonical_title"&&!["terceirizado","rescisao"].includes(event.category)).reduce((sum,event)=>sum+event.amountCents,0));
    const comprasCost = sumSource("nota_fiscal");
    // E1.1: material transferido entre obras, líquido (+ recebido, − enviado).
    // Linha própria na DRE para que as linhas somem o total de custos.
    const transferCost = fromCents(events
      .filter(event => event.sourceType === "transferencia_estoque" && ["cost", "cost_reversal"].includes(event.effect))
      .reduce((sum, event) => sum + (event.effect === "cost_reversal" ? -1 : 1) * event.amountCents, 0));
    const equipCost = fromCents(supplemental.equipmentCents);
    // Despesa lançada direto no caixa da obra sem nota/pedido/medição (custo
    // reconhecido pelo lançamento manual). Terceirizado e rescisão já entram
    // pela categoria nas linhas próprias.
    const caixaObraCost = fromCents(events
      .filter(event => event.sourceType === "caixa_obra" && ["cost","cost_reversal"].includes(event.effect)
        && !["terceirizado","rescisao"].includes(event.category))
      .reduce((sum, event) => sum + (event.effect === "cost_reversal" ? -1 : 1) * event.amountCents, 0));
    const aReceber = fromCents(receivable.balanceCents);
    const contasPagar = fromCents(payable.balanceCents);
    const comprometido = fromCents(commitments.balanceCents);
    const recebimentosNaoAlocados = fromCents(ledger.events
      .filter(event => event.effect === "cash_in" && event.unallocated && event.obraId === obraId && event.date >= ctx.per0 && event.date <= ctx.perF)
      .reduce((sum,event)=>sum+event.amountCents,0));
    const pagamentosNaoAlocados = fromCents(ledger.events
      .filter(event => event.effect === "cash_out" && event.unallocated && event.obraId === obraId && event.date >= ctx.per0 && event.date <= ctx.perF)
      .reduce((sum,event)=>sum+event.amountCents,0));
    const recebidoDasMedicoes = fromCents(ledger.events
      .filter(event => event.effect === "cash_in" && event.sourceType === "medicao" && event.obraId === obraId && event.date >= ctx.per0 && event.date <= ctx.perF)
      .reduce((sum,event)=>sum+event.amountCents,0));
    // Regime de caixa, apenas informativo: quanto do custo de terceirizados
    // (ja lancado em tercCost por competencia) foi efetivamente pago. Nao
    // soma em totalCustos para nao duplicar o custo ja reconhecido na medicao.
    const tercPago = fromCents(ledger.events
      .filter(event => event.effect === "cash_out" && event.category === "terceirizado" && event.obraId === obraId && event.date >= ctx.per0 && event.date <= ctx.perF)
      .reduce((sum,event)=>sum+event.amountCents,0));
    // Mesmo regime de caixa de tercPago, apenas informativo, mas restrito aos
    // pagamentos com pagador==="empresa" — quanto a empresa já desembolsou
    // por terceiros desta obra. Pagador não muda a natureza do custo (o custo
    // já está reconhecido em tercCost por competência); esta soma é só
    // referência de origem do desembolso, nunca somada em totalCustos.
    const tercEmpresaObra = fromCents(ledger.events
      .filter(event => event.effect === "cash_out" && event.category === "terceirizado" && event.obraId === obraId && event.date >= ctx.per0 && event.date <= ctx.perF && event.metadata?.pagador === "empresa")
      .reduce((sum,event)=>sum+event.amountCents,0));
    const pctAvanco = avancoFisicoOficial(data, obraId) ?? 0;
    return {
      obra, ym:ctx.ym, periodo, days:ctx.days, per0:ctx.per0, perF:ctx.perF,
      faturamento, recebido, aReceber, medDoMes,
      moData:supplemental.labor, tercCost, tercPago, tercEmpresaObra,
      rescTotal, outrasTotal, outrasDesp, equipCost, comprasCost, transferCost, caixaObraCost,
      totalCustos, lucroBruto, margemBruta:dre.margin,
      saldoCaixa, margemCaixa:recebido ? saldoCaixa/recebido*100 : 0,
      contratoTotal, faturadoAcum, recebidoAcum,
      aReceberAcum:aReceber, backlog:Math.max(0,contratoTotal-faturadoAcum),
      pctFaturado:contratoTotal?faturadoAcum/contratoTotal*100:0,
      pctRecebido:contratoTotal?recebidoAcum/contratoTotal*100:0, pctAvanco,
      entradasCaixa:cash.cashIn, saidasCaixa:cash.cashOut, pagoPeloCliente:cash.thirdPartyPaid, contasReceber:aReceber,
      contasPagar, comprometido, recebimentosNaoAlocados, pagamentosNaoAlocados,
      recebidoDasMedicoes, dataIssues:ledger.issues, conference,
      revenueByCategory:dre.revenueByCategory, costByCategory:dre.costByCategory,
      revenueBySource:dre.revenueBySource, costBySource:dre.costBySource,
      ledger, dreEvents:dre.events, cashEvents:cash.events,
    };
  };

  const calcDREConsolidado = (data, year, month, periodo = "mes") => {
    const ctx = context(year, month, periodo);
    const rows = (data.obras || []).map(work => calcDREObra(data, work.id, year, month, periodo));
    const sum = (key, sub) => rows.reduce((total,row)=>total+Number(sub ? row[sub]?.[key] : row[key] || 0),0);
    const {events:unassignedLaborEvents} = supplementalLabor(data, "", ctx);
    const ledger = buildPeriodLedger(data, ctx, unassignedLaborEvents);
    const corporateEvents = ledger.events.filter(event =>
      !event.obraId && event.competence >= ctx.per0.slice(0,7) && event.competence <= ctx.perF.slice(0,7)
      && ["revenue","revenue_reversal","cost","cost_reversal"].includes(event.effect));
    // A receita de locação sem obra (recebimento avulso classificado como
    // locação) é reconhecida junto com as baixas de fatura, logo abaixo, para
    // não entrar duas vezes nem escapar do filtro de espelhos da mesma baixa.
    const isRentalRevenueEvent = event => event.effect === "revenue" && event.category === "receita_locacoes";
    const corporateRevenueCents = corporateEvents.reduce((total,event)=>
      total + (isRentalRevenueEvent(event)?0:event.effect==="revenue"?event.amountCents:event.effect==="revenue_reversal"?-event.amountCents:0),0);
    const corporateCostCents = corporateEvents.reduce((total,event)=>
      total + (event.effect==="cost"?event.amountCents:event.effect==="cost_reversal"?-event.amountCents:0),0);
    const unassignedCost = category => fromCents(unassignedLaborEvents
      .filter(event=>event.category===category).reduce((total,event)=>total+event.amountCents,0));
    const unassignedLaborCents = unassignedLaborEvents.reduce((total,event)=>total+event.amountCents,0);
    // Locação de equipamentos (decisão do responsável em 24/12/2026): a receita
    // da frota entra pelo RECEBIDO (baixa confirmada da fatura da competência
    // ou recebimento avulso de locação), a mesma base da DRE da empresa. A
    // locação interna (frota própria em obra própria) não é eliminada: o custo
    // fica na obra (equipCost) e a receita aparece quando for recebida. O
    // valor calculado por competência fica só como referência informativa.
    const calculatedEquipment = calcEquipFaturamentoEmpresa(data, ctx.ym) || {};
    const rentalRecognition = recognizeRentalRevenue(data, ctx.ym, ledger.events);
    const rentalReceiptCents = rentalRecognition.receipts.reduce((total,row)=>total+row.receipt.amountCents,0);
    const rentalStandaloneCents = rentalRecognition.standalone.reduce((total,event)=>total+Number(event.amountCents||0),0);
    const rentalRepasseCents = rentalRecognition.receipts.reduce((total,row)=>total+row.repasseCents,0);
    const equipmentRevenue = fromCents(rentalReceiptCents + rentalStandaloneCents);
    const equipmentMaintenance = Number(calculatedEquipment.manut || 0);
    const equipmentRepasse = fromCents(rentalRepasseCents);
    const equipmentCost = equipmentRepasse + equipmentMaintenance;
    const resultadoObras = sum("lucroBruto");
    const resultadoCorporativo = fromCents(corporateRevenueCents-corporateCostCents);
    const resultadoEquipamentosExternos = equipmentRevenue - equipmentCost;
    const eliminacoesInternas = 0;
    const resultadoConsolidado = resultadoObras + resultadoCorporativo + resultadoEquipamentosExternos - eliminacoesInternas;
    const faturamentoObras = sum("faturamento");
    const receitaCorporativa = fromCents(corporateRevenueCents);
    const faturamento = faturamentoObras + receitaCorporativa + equipmentRevenue;
    const custosCorporativos = fromCents(corporateCostCents - unassignedLaborCents);
    const totalCustos = sum("totalCustos") + fromCents(corporateCostCents) + equipmentCost;
    const cash = selectCashFlow(ledger, { startDate:ctx.per0, endDate:ctx.perF, includeCorporate:true });
    const cashAccumulated = selectCashFlow(ledger, { endDate:ctx.perF, includeCorporate:true });
    const receivable = selectAccountsReceivable(ledger, { asOfDate:ctx.perF, includeCorporate:true });
    const payable = selectAccountsPayable(ledger, { asOfDate:ctx.perF, includeCorporate:true });
    const commitments = selectCommitments(ledger, { asOfDate:ctx.perF, includeCorporate:true });
    const recebido = cash.cashIn;
    const entradasCaixa = cash.cashIn;
    const saidasCaixa = cash.cashOut;
    const unallocatedReceipts = fromCents(cash.events
      .filter(event => event.effect === "cash_in" && event.unallocated)
      .reduce((total, event) => total + event.amountCents, 0));
    const unallocatedPayments = fromCents(cash.events
      .filter(event => event.effect === "cash_out" && event.unallocated)
      .reduce((total, event) => total + event.amountCents, 0));
    const reconciliation = {
      resultadoObras, resultadoCorporativo, resultadoEquipamentosExternos,
      eliminacoesInternas, resultadoConsolidado,
      diferencaCents:toCents(resultadoConsolidado-(faturamento-totalCustos)),
    };
    return {
      obras:rows, periodo, days:ctx.days, per0:ctx.per0, perF:ctx.perF,
      faturamento, recebido, aReceber:fromCents(receivable.balanceCents),
      laborCost:sum("laborCost","moData")+unassignedCost("mao_obra"),
      benefitCost:sum("benefitCost","moData")+unassignedCost("beneficios"),
      tercCost:sum("tercCost"), tercEmpresa:sum("tercEmpresaObra"), tercEmpresaObras:sum("tercEmpresaObra"),
      rescTotal:sum("rescTotal"), outrasTotal:sum("outrasTotal"), comprasCost:sum("comprasCost"),
      transferCost:sum("transferCost"), caixaObraCost:sum("caixaObraCost"),
      equipCostObras:sum("equipCost"), equipReceita:equipmentRevenue,
      // A baixa já vem líquida do desconto da fatura: bruto = líquido.
      equipReceitaBruta:equipmentRevenue, equipDescontos:0,
      equipReceitaBaixas:fromCents(rentalReceiptCents), equipReceitaAvulsa:fromCents(rentalStandaloneCents),
      // Referência: locação calculada por período de uso no mês (não entra no resultado).
      equipReceitaCompetencia:isRentalCompetenceInCompany(data, ctx.ym) ? Number(calculatedEquipment.receita || 0) : 0,
      equipRepasseTerceiros:equipmentRepasse,
      equipManutencao:equipmentMaintenance,
      equipCustoEmpresa:equipmentCost, equipLucro:resultadoEquipamentosExternos,
      faturamentoObras, receitaCorporativa, custosCorporativos,
      rentalRecognition,
      totalCustos, lucroBruto:resultadoConsolidado, saldoCaixa:entradasCaixa-saidasCaixa,
      faturadoAcum:sum("faturadoAcum"), recebidoAcum:cashAccumulated.cashIn, backlog:sum("backlog"),
      margemBruta:faturamento?resultadoConsolidado/faturamento*100:0,
      margemCaixa:entradasCaixa?(entradasCaixa-saidasCaixa)/entradasCaixa*100:0,
      entradasCaixa, saidasCaixa, contasReceber:fromCents(receivable.balanceCents),
      contasPagar:fromCents(payable.balanceCents), comprometido:fromCents(commitments.balanceCents),
      recebimentosNaoAlocados:unallocatedReceipts,
      pagamentosNaoAlocados:unallocatedPayments,
      dataIssues:ledger.issues, reconciliation,
      ledger,
      conference:validateFinancialReconciliation(ledger,{startDate:ctx.per0,endDate:ctx.perF},{
        expectedCents:toCents(resultadoConsolidado),actualCents:toCents(faturamento-totalCustos),
      }),
    };
  };

  const calcDREHistorico = (data, year, month, nMeses = 6) =>
    Array.from({length:nMeses},(_,index)=>{
      const date=new Date(year,month-nMeses+1+index,1);
      const y=date.getFullYear(),m=date.getMonth();
      return {mes:`${monthName(m)}/${String(y).slice(2)}`,...calcDREConsolidado(data,y,m),y,m};
    });

  const calcProjecaoContratoObra = (data, obraId, year, month) => {
    const dre = calcDREObra(data, obraId, year, month);
    const work = dre.obra;
    const laborCost = Number(dre.moData?.laborCost || 0);
    const benefitCost = Number(dre.moData?.benefitCost || 0);
    const tercCost = Number(dre.costByCategory?.terceirizado || 0);
    const outraDespesaMaterial = dre.dreEvents
      .filter(event => event.effect === "cost" && event.sourceType === "outra_despesa" && event.category === "material");
    const otherMaterialExcludedFromAdmin = outraDespesaMaterial
      .filter(event => event.metadata?.contaAdmin === false)
      .reduce((total, event) => total + event.amountCents / 100, 0);
    const materialCost = Number(dre.costByCategory?.material||0);
    const equipCost=Number(dre.costByCategory?.equipamento||0);
    const engineeringCategory=work?.adminFieldEngineeringCategoryId;
    const fieldEngineeringCost=engineeringCategory&&!['material','equipamento','mao_obra','beneficios','rescisao','terceirizado'].includes(engineeringCategory)?Number(dre.costByCategory?.[engineeringCategory]||0):0;
    const outrasTotal = Math.max(0, dre.totalCustos - laborCost - benefitCost
      - tercCost - materialCost - equipCost - dre.rescTotal - fieldEngineeringCost);
    const projection = calculateContractProjection(work, laborCost, {
      benefitCost, materialCost, tercCost, outrasTotal,
      equipCost, fieldEngineeringCost, rescTotal:dre.rescTotal,
      materialCostExcludedFromAdmin: otherMaterialExcludedFromAdmin,
    });
    const jaFechado = (data.medicoes || [])
      .filter(measurement => measurement.obraId === obraId && measurement.competencia === dre.ym)
      .reduce((total, measurement) => total + Number(measurement.valorAdminPct || 0), 0);
    return {
      ...projection, dre, laborCost, benefitCost, tercCost, materialCost,
      outrasTotal, jaFechado,
      valorAdmin:projection.adminBase * Number(work?.adminPercentage || 0) / 100,
    };
  };

  // Custo acumulado por obra até o mês informado (painel de gestão à vista).
  // É por definição a soma dos totalCustos do calcDREObra mensal (mesmo filtro:
  // só a competência do mês, sem corte por data de emissão), para o painel nunca
  // divergir do DRE da obra. O razão é montado uma vez com os eventos de todos
  // os meses e obras e só o filtro é aplicado mês a mês. Começa no mês de início
  // da obra ou antes, se já houver custo com competência anterior (compra
  // antecipada). Sem data de início a obra fica null: o painel mostra "sem custo".
  const proximoMes = ym => {
    const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
    return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  };
  const mesesEntre = (de, ate) => {
    const meses = [];
    for (let ym = de; ym <= ate; ym = proximoMes(ym)) meses.push(context(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, "mes"));
    return meses;
  };
  const calcCustoAcumuladoObras = (data, obraIds, year, month, includeLedger = false) => {
    const fim = `${year}-${String(month + 1).padStart(2, "0")}`;
    const inicios = new Map(obraIds.map(obraId => {
      const obra = (data.obras || []).find(item => item.id === obraId);
      const inicio = String(obra?.startDate || obra?.contractStart || "").slice(0, 7);
      return [obraId, /^\d{4}-\d{2}$/.test(inicio) ? inicio : null];
    }));
    const montar = primeiros => buildFinancialLedger(data, { supplementalEvents: [
      ...[...primeiros].flatMap(([obraId, de]) => de ? mesesEntre(de, fim).flatMap(ctx => supplementalForWork(data, obraId, ctx).events) : []),
      ...canonicalEvents,
    ] });
    // 1ª montagem a partir do início; se houver custo com competência anterior,
    // remonta incluindo ponto e equipamento desses meses, como o DRE mensal faz.
    let ledger = montar(inicios);
    const primeiros = new Map([...inicios].map(([obraId, inicio]) => [obraId, inicio && ledger.events.reduce((menor, event) =>
      event.obraId === obraId && event.effect === "cost" && /^\d{4}-\d{2}$/.test(event.competence || "")
        && event.competence < menor ? event.competence : menor, inicio)]));
    if ([...primeiros].some(([obraId, de]) => de !== inicios.get(obraId))) ledger = montar(primeiros);
    if(includeLedger)return {ledger,missingStart: [...primeiros].filter(([,de])=>!de).map(([id])=>id)};
    return Object.fromEntries([...primeiros].map(([obraId, de]) => {
      if (!de) return [obraId, null];
      const meses = mesesEntre(de, fim);
      return [obraId, { inicio: de, fim, meses: meses.length,
        custo: meses.reduce((total, ctx) => total + selectDRE(ledger, {
          obraId, startDate:ctx.per0, endDate:ctx.perF, competence:ctx.ym,
        }).costs, 0) }];
    }));
  };
  const calcCustoAcumuladoObra = (data, obraId, year, month) =>
    calcCustoAcumuladoObras(data, [obraId], year, month)[obraId];

  const calcVisaoFinanceira = (data, year, month, obraId = "all") => {
    const selectedWorks = (data.obras || []).filter(work => obraId === "all" || work.id === obraId);
    const rows = selectedWorks.map(work => {
      const dre = calcDREObra(data, work.id, year, month);
      const laborCost = Number(dre.moData?.laborCost || 0);
      const benefitCost = Number(dre.moData?.benefitCost || 0);
      const commitmentPct = valorContratoVigente(work) > 0
        ? dre.comprometido / valorContratoVigente(work) * 100 : null;
      return {
        ...work,
        laborCost,
        benefitCost,
        totalLaborAll:laborCost + benefitCost + dre.tercCost,
        tercCost:dre.tercCost,
        comprasCost:dre.comprasCost,
        transferCost:dre.transferCost,
        // Material da Visão Financeira: NF + transferência (a projeção do contrato usa a categoria material inteira).
        materialCost:dre.comprasCost + dre.transferCost,
        equipCost:dre.equipCost,
        outrasTotal:dre.outrasTotal,
        rescTotal:dre.rescTotal,
        revenue:dre.faturamento,
        costs:dre.totalCustos,
        margin:dre.lucroBruto,
        marginPct:dre.margemBruta,
        received:dre.entradasCaixa,
        paid:dre.saidasCaixa,
        receivedTotal:dre.recebidoAcum,
        receivable:dre.contasReceber,
        payable:dre.contasPagar,
        committed:dre.comprometido,
        commitment:commitmentPct,
        unallocatedReceipts:dre.recebimentosNaoAlocados,
        unallocatedPayments:dre.pagamentosNaoAlocados,
        activeEmps:(data.employees || []).filter(employee => employee.active !== false && employee.obra === work.id).length,
        activeTercCount:(data.terceirizados || []).filter(worker => worker.active !== false && worker.obraId === work.id).length,
      };
    });
    const selected = obraId === "all"
      ? calcDREConsolidado(data, year, month)
      : calcDREObra(data, obraId, year, month);
    const ledger = selected.ledger;
    const periodMovements = selectFinancialMovements(ledger, {
      ...(obraId === "all" ? {} : { obraId }),
      startDate:selected.per0, endDate:selected.perF,
    });
    // Material enviado a outra obra (E1.1) reduz custo, mas não é estorno.
    const reversalMovements = periodMovements.filter(movement =>
      ["revenue_reversal", "cost_reversal"].includes(movement.natureza) && movement.origem !== "transferencia_estoque");
    const cancelledStatuses = new Set(["cancelado", "cancelada", "estornado", "excluido", "excluida"]);
    const cancelledCount = [
      ...(data.medicoes || []), ...(data.notasFiscais || []), ...(data.pedidos || []),
      ...(data.pagsTerceiros || []), ...(data.medicoesTerc || []), ...(data.outrasDesp || []),
      ...(data.despesasEmpresa || []), ...(data.payments || []),
    ].filter(item => (obraId === "all" || !item.obraId || item.obraId === obraId)
      && cancelledStatuses.has(String(item.status || "").toLowerCase())).length;
    const summary = {
      revenue:selected.faturamento,
      costs:selected.totalCustos,
      result:selected.lucroBruto,
      marginPct:selected.margemBruta,
      cashIn:selected.entradasCaixa,
      cashOut:selected.saidasCaixa,
      cashBalance:selected.saldoCaixa,
      receivable:selected.contasReceber,
      payable:selected.contasPagar,
      committed:selected.comprometido,
      unallocatedReceipts:periodMovements
        .filter(movement => movement.natureza === "cash_in" && movement.unallocated)
        .reduce((total, movement) => total + movement.valor, 0),
      unallocatedPayments:periodMovements
        .filter(movement => movement.natureza === "cash_out" && movement.unallocated)
        .reduce((total, movement) => total + movement.valor, 0),
      reversals:reversalMovements.reduce((total, movement) => total + movement.valor, 0),
      reversalCount:reversalMovements.length,
      cancelledCount,
      labor:rows.reduce((total, row) => total + row.laborCost + row.benefitCost, 0),
      thirdParty:rows.reduce((total, row) => total + row.tercCost, 0),
      purchases:rows.reduce((total, row) => total + row.comprasCost, 0),
    };
    const receipts = selectFinancialMovements(ledger, { ...(obraId === "all" ? {} : { obraId }), startDate:selected.per0, endDate:selected.perF })
      .filter(movement => movement.natureza === "cash_in")
      .sort((left, right) => String(right.data || "").localeCompare(String(left.data || "")))
      .map(movement => ({
        ...movement,
        amount:movement.valor,
        date:movement.data,
        description:movement.descricao,
        removable:movement.origem === "recebimento_avulso",
      }));
    const fortnightly = [];
    for (let offset = 3; offset >= 0; offset -= 1) {
      const date = new Date(year, month - offset, 1);
      const y = date.getFullYear();
      const m = date.getMonth();
      ["q1", "q2"].forEach((period, index) => {
        const line = obraId === "all"
          ? calcDREConsolidado(data, y, m, period)
          : calcDREObra(data, obraId, y, m, period);
        fortnightly.push({
          mes:`${index + 1}a ${monthName(m)}/${String(y).slice(2)}`,
          Recebido:Math.round(line.entradasCaixa),
          CustoMO:Math.round(Number(line.moData?.laborCost || line.laborCost || 0)
            + Number(line.moData?.benefitCost || line.benefitCost || 0)),
          Terceiros:Math.round(line.tercCost),
        });
      });
    }
    return { rows, summary, receipts, fortnightly, selected };
  };

  return {
    diasPeriodoDRE, calcDREObra, calcDREConsolidado, calcDREHistorico,
    calcVisaoFinanceira, calcProjecaoContratoObra, calcCustoAcumuladoObra, calcCustoAcumuladoObras,
    calcLedgerAcumulado:(data,ids,year,month)=>calcCustoAcumuladoObras(data,ids,year,month,true),
  };
};
