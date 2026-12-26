import { fromCents, recebimentosDaMedicao } from "./ledger.js";
import { isClientMeasurementMutable } from "./measurement-lifecycle.js";
import { isFinancialDate } from "./dates.js";
import { toCents } from "./facts.js";
import { contractAdvanceBillingDate, isContractAdvance } from "./contract-advance.js";

const inactive = item => !isClientMeasurementMutable(item);
const hasReceipts = measurement => recebimentosDaMedicao(measurement).length > 0;
const userName = actor => actor?.nome || actor?.email || "Usuário autenticado";

export function saveClientBillingDetails({data, measurement, current, actor, now}) {
  if (!current || !isClientMeasurementMutable(current)) throw new Error("A parcela não está disponível para alteração.");
  const { documento = "", emissao = "", vencimento = "", retencao = "" } = measurement.billingDetails;
  const number = String(documento).trim();
  const amount = Number(retencao);
  if (number.length > 120) throw new Error("Use até 120 caracteres na referência do documento.");
  if ((emissao && !isFinancialDate(emissao)) || (vencimento && !isFinancialDate(vencimento))) {
    throw new Error("Confira as datas da cobrança.");
  }
  if (!Number.isFinite(amount) || amount < 0 || toCents(amount) > toCents(current.valorPrevisto)) {
    throw new Error("A retenção deve ficar entre zero e o valor da parcela.");
  }
  const updated = {
    ...current, dataVencimento: vencimento,
    billingDetails: { documento: number, emissao, vencimento, retencao: fromCents(toCents(amount)) },
    updatedAt: now, updatedById: actor.id, updatedBy: userName(actor), version: Number(current.version || 0) + 1,
  };
  if (isContractAdvance(current)) {
    const issuedAt = contractAdvanceBillingDate(current);
    const nextIssuedAt = contractAdvanceBillingDate(updated);
    if (issuedAt && !nextIssuedAt) {
      throw new Error("Cancele a cobrança antecipada com justificativa antes de remover os dados de emissão.");
    }
    updated.status = nextIssuedAt ? "emitida" : "preparacao";
  }
  return {...data, medicoes: data.medicoes.map(item => item.id === current.id ? updated : item)};
}

export const saveClientMeasurement = ({ data, measurement, actor, id, receiptId, now = new Date().toISOString() }) => {
  if (!actor?.id) throw new Error("Sessão do usuário indisponível para salvar a medição.");
  if (!id) throw new Error("Identificador da medição ausente.");
  const obraId=String(measurement?.obraId || "");
  const competencia=String(measurement?.competencia || "");
  const valorPrevisto=Number(measurement?.valorPrevisto);
  if (!obraId) throw new Error("Selecione a obra da medição.");
  if (!/^\d{4}-\d{2}$/.test(competencia)) throw new Error("Informe uma competência válida para a medição.");
  if (!(valorPrevisto > 0) || !Number.isFinite(valorPrevisto)) throw new Error("Informe um valor previsto positivo para a medição.");
  const medicoes=Array.isArray(data?.medicoes) ? data.medicoes : [];
  const anterior=medicoes.find(item=>item.id===id);
  if (anterior && inactive(anterior)) throw new Error("Não é permitido editar uma medição cancelada.");
  const possuiRecebimento=hasReceipts(anterior);
  const alterouFatoFinanceiro=anterior && [
    ["obraId",obraId], ["competencia",competencia], ["tipo",String(measurement?.tipo || "livre")],
    ["valorPrevisto",valorPrevisto], ["percentualAcumulado",Number(measurement?.percentualAcumulado || 0)],
  ].some(([campo,valor])=>String(anterior[campo] ?? "") !== String(valor));
  if (isContractAdvance(anterior) && contractAdvanceBillingDate(anterior) && alterouFatoFinanceiro) {
    throw new Error("Confira e cancele a cobrança antecipada antes de alterar o valor, a obra ou a competência.");
  }
  if (possuiRecebimento && alterouFatoFinanceiro) {
    throw new Error("Esta medição já possui recebimento. Estorne o recebimento antes de alterar valor, obra ou competência.");
  }
  if (possuiRecebimento && measurement?.recebido === false) {
    throw new Error("Use o estorno auditável para desfazer um recebimento.");
  }
  const recebidoInicial=!!measurement?.recebido && !anterior;
  if (recebidoInicial && !receiptId) throw new Error("Identificador do recebimento da medição ausente.");
  const valorRecebidoInicial=Number(measurement?.valorRecebido || valorPrevisto);
  if (recebidoInicial && (!(valorRecebidoInicial > 0) || !Number.isFinite(valorRecebidoInicial))) throw new Error("Informe um valor recebido positivo.");
  const receipt=recebidoInicial ? [{
    id:receiptId, valor:valorRecebidoInicial, data:String(measurement?.dataPagamento || ""), origem:"manual",
    createdAt:now, createdById:actor.id, createdBy:userName(actor),
  }] : (Array.isArray(anterior?.recebimentos) ? anterior.recebimentos : []);
  const valorRecebido=recebidoInicial ? valorRecebidoInicial : Number(anterior?.valorRecebido || 0);
  const registro={
    ...anterior,
    id, obraId, competencia, tipo:String(measurement?.tipo || "livre"),
    percentualAcumulado:Number(measurement?.percentualAcumulado || 0),
    percentualPeriodo:Number(measurement?.percentualPeriodo || 0), valorPrevisto,
    descricao:String(measurement?.descricao || "").trim(), recebimentos:receipt,
    valorRecebido, dataPagamento:recebidoInicial ? String(measurement?.dataPagamento || "") : (anterior?.dataPagamento || ""),
    recebido:recebidoInicial ? valorRecebidoInicial >= valorPrevisto - 0.01 : !!anterior?.recebido,
    status:anterior?.status || "emitida", origem:anterior?.origem || "medicao_manual",
    createdAt:anterior?.createdAt || now, createdById:anterior?.createdById || actor.id, createdBy:anterior?.createdBy || userName(actor),
    updatedAt:now, updatedById:actor.id, updatedBy:userName(actor), version:Number(anterior?.version || 0) + 1,
  };
  return {...data,medicoes:anterior?medicoes.map(item=>item.id===id?registro:item):[...medicoes,registro]};
};

export const cancelClientMeasurement = ({ data, measurementId, reason, actor, now = new Date().toISOString() }) => {
  if (!actor?.id) throw new Error("Sessão do usuário indisponível para cancelar a medição.");
  const motivoCancelamento=String(reason || "").trim();
  if (!motivoCancelamento) throw new Error("Informe o motivo do cancelamento da medição.");
  const medicoes=Array.isArray(data?.medicoes) ? data.medicoes : [];
  const medicao=medicoes.find(item=>item.id===measurementId);
  if (!medicao) throw new Error("Medição não encontrada.");
  if (inactive(medicao)) throw new Error("Esta medição já está cancelada.");
  if (hasReceipts(medicao)) {
    throw new Error("Estorne os recebimentos antes de cancelar a medição.");
  }
  return {...data,medicoes:medicoes.map(item=>item.id!==measurementId?item:{
    ...item,status:"cancelada",motivoCancelamento,canceladoEm:now,canceladoPorId:actor.id,canceladoPor:userName(actor),
    updatedAt:now,updatedById:actor.id,updatedBy:userName(actor),version:Number(item.version || 0)+1,
  })};
};

export const saveGeneratedClientMeasurements = ({ data, obraId, measurements, overwrite = false, actor, now = new Date().toISOString() }) => {
  if (!actor?.id) throw new Error("Sessão do usuário indisponível para gerar parcelas.");
  if (!obraId) throw new Error("Selecione a obra para gerar as parcelas.");
  const novas=Array.isArray(measurements) ? measurements : [];
  if (!novas.length) throw new Error("Não há parcelas novas para gerar.");
  novas.forEach(item=>{
    if (!item?.id || !/^\d{4}-\d{2}$/.test(String(item.competencia || ""))) throw new Error("Uma parcela gerada não possui identificação ou competência válida.");
    if (!Number.isFinite(Number(item.valorPrevisto)) || Number(item.valorPrevisto) < 0) throw new Error("Uma parcela gerada possui valor inválido.");
  });
  const medicoes=Array.isArray(data?.medicoes) ? data.medicoes : [];
  // Duas medições com o mesmo id prendem a ativa atrás da cancelada: receber e cancelar achariam a errada.
  const ids=new Set(medicoes.map(item=>String(item.id)));
  if (novas.some(item=>ids.size===ids.add(String(item.id)).size)) throw new Error("Uma parcela já existe com esta identificação. Atualize e gere de novo.");
  const chavesNovas=new Set(novas.map(item=>`${item.numeroParcela || ""}|${item.dataVencimento || ""}`));
  const substituiveis=overwrite ? medicoes.filter(item=>item.obraId===obraId&&!inactive(item)&&(
    item.origem==="geracao_contrato" || chavesNovas.has(`${item.numeroParcela || ""}|${item.dataVencimento || ""}`)
  )) : [];
  if (substituiveis.some(hasReceipts)) {
    throw new Error("Não é possível regenerar parcelas que já possuem recebimento. Estorne ou ajuste a parcela antes.");
  }
  if (substituiveis.some(item=>isContractAdvance(item)&&contractAdvanceBillingDate(item))) {
    throw new Error("Cancele a cobrança antecipada com justificativa antes de regenerar as parcelas.");
  }
  const novasEntradas=novas.filter(item=>String(item.numeroParcela)==="E");
  if (novasEntradas.length>1 || (novasEntradas.length && !overwrite && medicoes.some(item=>
    item.obraId===obraId&&!inactive(item)&&item.origem==="geracao_contrato"&&String(item.numeroParcela)==="E"))) {
    throw new Error("Já existe uma parcela de entrada gerada para esta obra. Atualize e confira as parcelas.");
  }
  const nome=userName(actor);
  const canceladas=new Set(substituiveis.map(item=>item.id));
  const anteriores=medicoes.map(item=>!canceladas.has(item.id)?item:{
    ...item,status:"cancelada",motivoCancelamento:"Parcelas regeneradas a partir da configuração contratual",canceladoEm:now,
    canceladoPorId:actor.id,canceladoPor:nome,updatedAt:now,updatedById:actor.id,updatedBy:nome,version:Number(item.version || 0)+1,
  });
  const geradas=novas.map(({naturezaReceita:_natureza,...item})=>{
    const entrada=String(item.numeroParcela)==="E";
    return {
      ...item,obraId,status:entrada?"preparacao":"emitida",origem:"geracao_contrato",
      ...(entrada?{naturezaReceita:"contraprestacao_antecipada",billingDetails:null,dataEmissao:""}:{}),
      recebimentos:!entrada&&Array.isArray(item.recebimentos)?item.recebimentos:[],
      valorRecebido:entrada?0:Number(item.valorRecebido || 0),dataPagamento:entrada?"":item.dataPagamento || "",recebido:!entrada&&!!item.recebido,
      createdAt:now,createdById:actor.id,createdBy:nome,updatedAt:now,updatedById:actor.id,updatedBy:nome,version:1,
    };
  });
  return {...data,medicoes:[...anteriores,...geradas].sort((a,b)=>String(a.dataVencimento||a.competencia).localeCompare(String(b.dataVencimento||b.competencia)))};
};
