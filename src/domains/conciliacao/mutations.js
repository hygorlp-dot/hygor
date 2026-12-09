// Mutações financeiras compartilhadas da conciliação. Sem React, DOM ou
// persistência. Funções puras: recebem `data` (o blob inteiro) e devolvem
// `{ data: proximoData, resumo }` - nunca mutam o objeto recebido.
//
// Estas são as MESMAS funções que tanto a tela de Conciliação quanto a
// Central de Pagamentos devem chamar para registrar um pagamento. Não deve
// existir um segundo caminho que marque `transacoes` como conciliado sem
// passar por aqui - é isso que garante que DRE, saldo e histórico nunca
// duplicam o mesmo fato financeiro (requisito crítico da entrega).
import { rentalInvoiceDiscountPosition } from "../equipamentos/rental-invoices.js";
import { aplicarRecebimentoMedicao, removerRecebimentoMedicao, totalRecebidoMedicao } from "./calculations.js";
import { active } from "../financeiro/ledger.js";
import { saldoPagamentoPedido } from "../compras/calculations.js";
import { validatePurchasePayment } from "../financeiro/purchase-payment-validation.js";
import { validateExistingPaymentLink, updatePaymentAssociation, stampChangedPurchaseParents } from "./existing-payment-link.js";
import { situacaoTituloFolha, totalLiquidadoFolha, validarLiquidacaoFolha } from "./payroll.js";
import { isDateInClosedPeriod, isCompetenceInClosedPeriod } from "../financeiro/workflows.js";
import { classifyReceiptForDre } from "../dre/receipt-classification.js";
import { orderPaymentLinks } from "../financeiro/order-payment-links.js";
import { calculateWorkCash, workCashInternalTransfer, workCashNature } from "../financeiro/work-cash.js";
import { isFinancialDate } from "../financeiro/dates.js";
import { EXISTING_MEASUREMENT_RECEIPT, needsMeasurementReceiptReview } from "../financeiro/client-measurement-bank.js";

// Nenhuma conciliação pode alterar um fato datado dentro de um período já
// fechado sem reabertura formal (§ integridade financeira não é opcional).
// Devolve o motivo de bloqueio, ou "" quando a data está livre.
const motivoPeriodoFechado = (data, date) =>
  isDateInClosedPeriod(data, date) ? "O período financeiro desta data já está fechado. Reabra o fechamento antes de conciliar." : "";

export const gerarIdConc = (prefixo = "c") =>
  `${prefixo}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

const nomeOperador = operador => operador?.name || operador?.nome || operador?.email || "sistema";

export function conciliarTransferenciaCaixaObra(data, {transacaoId, obraId, operador}) {
  const tr = transacaoPorId(data, transacaoId);
  const obra = (data.obras || []).find(item => String(item.id) === obraId && item.hasCaixa && active(item));
  if (!obra) return {data,resumo:{ok:false,motivo:"Selecione uma obra com caixa ativado."}};
  if (!tr || tr.status !== "pendente" || tr.importReversal || !isFinancialDate(tr.data) ||
    !Number.isFinite(Number(tr.valor)) || Number(tr.valor) === 0) {
    return {data,resumo:{ok:false,motivo:"Selecione um movimento bancário pendente com data e valor válidos."}};
  }
  if ((data.caixaObra || []).some(item => active(item) && item.transacaoId === transacaoId)) {
    return {data,resumo:{ok:false,motivo:"Este movimento bancário já está vinculado ao caixa. Confira o registro existente."}};
  }
  const blocked = motivoPeriodoFechado(data,tr.data);
  if (blocked) return {data,resumo:{ok:false,motivo:blocked}};
  const isFunding = Number(tr.valor) < 0;
  const valor = Math.abs(Number(tr.valor));
  if (!isFunding && valor > calculateWorkCash(data,obraId).saldo + 0.001) {
    return {data,resumo:{ok:false,motivo:"O valor devolvido supera o saldo do caixa da obra."}};
  }
  const id = gerarIdConc("caixa");
  const now = new Date().toISOString();
  const movement = {
    id, obraId, transacaoId, valor, data:tr.data,
    tipo:isFunding ? "aporte" : "devolucao",
    naturezaEntrada:isFunding ? "transferencia_empresa" : "devolucao_empresa",
    categoria:"transferencia", efeitoDRE:"sem_efeito", conciliado:true, status:"ativo",
    descricao:String(tr.descricao || "").trim(),
    registradoEm:now, registradoPor:nomeOperador(operador), registradoPorId:operador?.id || "",
  };
  const vinculo = {tipo:"transferencia_caixa_obra",id,obraId};
  const gerados = [{tipo:"caixaObra",id,entidadeId:id}];
  const transacoes = marcarTransacao(data.transacoes,transacaoId,{status:"conciliado",vinculo,gerados});
  const historicoConc = registrarHistorico(data.historicoConc,{
    transacaoId,extratoId:tr.extratoId,acao:"transferencia_caixa_obra",statusAnterior:tr.status,
    statusNovo:"conciliado",descricao:workCashNature(movement),valor:tr.valor,operadorId:operador?.id,operador:nomeOperador(operador),
  });
  return {data:{...data,caixaObra:[...(data.caixaObra || []),movement],transacoes,historicoConc},resumo:{ok:true,criados:gerados,vinculo}};
}

const registrarHistorico = (historico, entrada) => [
  ...(historico || []),
  {
    id: gerarIdConc("hist"),
    criadoEm: new Date().toISOString(),
    ...entrada,
  },
];

const marcarTransacao = (transacoes, transacaoId, patch) =>
  (transacoes || []).map(t => (t.id === transacaoId ? { ...t, ...patch, statusAtualizadoEm: new Date().toISOString() } : t));

const transacaoPorId = (data, transacaoId) => (data.transacoes || []).find(t => t.id === transacaoId);

//
// A. VINCULAR A PAGAMENTO/LANÇAMENTO JÁ EXISTENTE
//
// Só liga a transação ao registro que já existe. NUNCA cria outrasDesp,
// despesasEmpresa ou payments novos, e NUNCA duplica o resultado no DRE -
// o fato financeiro já existia antes da conciliação.
export const vincularPagamentoExistente = (data, { transacaoId, tipo, entidadeId, pagamentoId, operador, observacao = "" }) => {
  const tr = transacaoPorId(data, transacaoId);
  if (!tr) return { data, resumo: { ok: false, motivo: "Transação não encontrada" } };
  if (tr.status === "conciliado") return { data, resumo: { ok: false, motivo: "Transação já conciliada" } };
  const bloqueioPeriodo = motivoPeriodoFechado(data, tr.data);
  if (bloqueioPeriodo) return { data, resumo: { ok: false, motivo: bloqueioPeriodo } };

  const checked=validateExistingPaymentLink(data,{transaction:tr,tipo,entidadeId,pagamentoId});
  if(checked.error)return {data,resumo:{ok:false,motivo:checked.error}};
  const vinculo={tipo,id:entidadeId,pagamentoId:checked.payment.id};
  const linked=updatePaymentAssociation(data,{paymentId:checked.payment.id,transactionId:transacaoId,linked:true,actor:operador});
  const transacoes=marcarTransacao(linked.transacoes,transacaoId,{status:"conciliado",vinculo,obs:observacao,
    valorVinculado:Math.abs(Number(tr.valor)),saldoNaoVinculado:0});
  const historicoConc = registrarHistorico(data.historicoConc, {
    transacaoId, extratoId: tr.extratoId, acao: "vinculo_confirmado",
    statusAnterior: tr.status, statusNovo: "conciliado",
    descricao: `Vínculo confirmado com ${tipo} ${entidadeId}`,
    valor: tr.valor, operadorId: operador?.id, operador: nomeOperador(operador),
  });

  return {
    data: { ...linked, transacoes, historicoConc },
    resumo: { ok: true, criados: [], vinculo },
  };
};

//
// B. REGISTRAR PAGAMENTO DE OBRIGAÇÃO EXISTENTE E CONCILIAR
//
// A nota/pedido/medição/contrato tem saldo mas ainda não tem pagamento
// registrado. Cria o pagamento DENTRO do registro de origem (respeitando as
// regras de cada módulo), liga a transação e marca parcial/quitada
// conforme o saldo. Nunca cria um lançamento genérico paralelo.
export const registrarPagamentoEConciliar = (data, params) => {
  const { transacaoId, tipo, entidadeId, valor, dataPagamento, operador, observacao = "", obraId = "" } = params;
  const tr = transacaoPorId(data, transacaoId);
  if (!tr) return { data, resumo: { ok: false, motivo: "Transação não encontrada" } };
  if (tr.status === "conciliado") return { data, resumo: { ok: false, motivo: "Transação já conciliada" } };
  const bloqueioPeriodo = motivoPeriodoFechado(data, dataPagamento || tr.data);
  if (bloqueioPeriodo) return { data, resumo: { ok: false, motivo: bloqueioPeriodo } };

  // A transação só pode ser baixada quando o fato de origem existe no estado
  // autoritativo. Sem esta guarda, um ID removido poderia deixar o extrato
  // conciliado sem pagamento/recebimento correspondente.
  const collectionsByType={
    nota:["notasFiscais","Nota fiscal"],pedido:["pedidos","Pedido"],medicao:["medicoes","Medição"],
    medicaoTerc:["medicoesTerc","Medição de terceiro"],funcionario:["employees","Funcionário"],
    terceiro:["terceirizados","Terceiro"],
    tituloFolha:["titulosFolha","Título de folha"],
  };
  const required=collectionsByType[tipo];
  if(required&&!(data[required[0]]||[]).some(item=>item.id===entidadeId)){
    return { data, resumo:{ok:false,motivo:`${required[1]} não encontrado`} };
  }
  const target=required?(data[required[0]]||[]).find(item=>item.id===entidadeId):null;
  if(target&&(!active(target)||target.active===false))return {data,resumo:{ok:false,motivo:"A obrigação está cancelada ou inativa."}};
  const value=Math.abs(Number(valor??tr.valor));
  if(!(value>0)||!Number.isFinite(value)||Math.abs(value-Math.abs(Number(tr.valor)))>0.01)return {data,resumo:{ok:false,motivo:"O valor deve corresponder à transação bancária."}};
  if(Math.sign(Number(tr.valor))!==(["medicao","entradaContrato"].includes(tipo)?1:-1))return {data,resumo:{ok:false,motivo:"A direção bancária é incompatível com a obrigação."}};
  let conference={};
  if(["nota","pedido"].includes(tipo)){
    const check=validatePurchasePayment(data,{type:tipo,target,value,adiantamento:params.adiantamento,
      motivo:params.motivoAdiantamento,actorRole:operador?.role});
    if(check.error)return {data,resumo:{ok:false,motivo:check.error}};
    conference=check.campos||{};
  }
  if(tipo==="medicao"){
    if(needsMeasurementReceiptReview(data,target,transacaoId))return {data,resumo:{ok:false,motivo:EXISTING_MEASUREMENT_RECEIPT}};
    if(value>Number(target.valorPrevisto||0)-totalRecebidoMedicao(target)+0.01)return {data,resumo:{ok:false,motivo:"O recebimento supera o saldo da medição. Classifique o excedente separadamente."}};
  }
  if(tipo==="medicaoTerc"){
    if(target.technicalRetention?.amountCents>0)return {data,resumo:{ok:false,motivo:'Registre o principal ou a garantia pela medição e concilie o pagamento existente.'}};
    const paid=(data.pagsTerceiros||[]).filter(active).filter(item=>item.medicaoTercId===entidadeId).reduce((sum,item)=>sum+Number(item.amount||item.valor||0),0);
    if(value>Number(target.total||target.valorBruto||target.valor||0)-paid+0.01)return {data,resumo:{ok:false,motivo:"O pagamento supera o saldo da medição de terceiro."}};
  }

  const registradoPor = nomeOperador(operador);
  const criados = [];
  let next = { ...data };

  const basePagamento = () => ({
    id: gerarIdConc("pg"),
    data: dataPagamento || tr.data,
    valor: Math.abs(Number(valor ?? tr.valor)),
    // Pagamento conciliado com o extrato sai da conta da empresa: mesma origem
    // que o Pagamento de obrigação usa, o que mantém os totais por origem.
    // `viaExtrato` guarda o que "banco" dizia antes, sem perder a informação.
    origem: "empresa",
    viaExtrato: true,
    conciliado: true,
    transacaoId,
    referencia: observacao,
    observacao,
    comprovantes: [],
    ...conference,
    registradoPorId: operador?.id, registradoPor,
    registradoEm: new Date().toISOString(),
  });

  if (tipo === "nota") {
    const pagamento = basePagamento();
    const notasFiscais = (next.notasFiscais || []).map(n => n.id === entidadeId
      ? { ...n, pagamentos: [...(n.pagamentos || []), pagamento], transacaoId }
      : n);
    const notaOriginal = (data.notasFiscais || []).find(n => n.id === entidadeId);
    let pedidos = next.pedidos;
    // Uma nota vinculada a pedido pode aparecer nas duas estruturas com o
    // mesmo id de pagamento - sincroniza para não duplicar entre elas.
    // O espelho no pedido nunca passa do saldo dele (a nota pode ser maior que
    // o pedido) e aponta a nota de origem, como o Pagamento de obrigação faz.
    if (notaOriginal?.pedidoId) {
      pedidos = (next.pedidos || []).map(p => {
        if (p.id !== notaOriginal.pedidoId) return p;
        const valorPedido = Math.min(pagamento.valor, saldoPagamentoPedido(p));
        if (!(valorPedido > 0.001)) return p;
        return { ...p, pagamentos: [...(p.pagamentos || []), {
          ...pagamento, valor: valorPedido, notaFiscalId: notaOriginal.id, referencia: `Nota ${notaOriginal.numero || ""}`,
        }] };
      });
    }
    next = { ...next, notasFiscais:notasFiscais.map(item=>item.id===entidadeId?{...item,conferenciaFiscalPendente:Boolean(item.conferenciaFiscalPendente||conference.conferenciaFiscalPendente)}:item), pedidos };
    criados.push({ tipo: "pagamentoNota", id: pagamento.id, entidadeId });
  } else if (tipo === "pedido") {
    const pagamento = basePagamento();
    const pedidos = (next.pedidos || []).map(p => p.id === entidadeId
      ? { ...p, pagamentos: [...(p.pagamentos || []), pagamento] }
      : p);
    next = { ...next, pedidos };
    criados.push({ tipo: "pagamentoPedido", id: pagamento.id, entidadeId });
  } else if (tipo === "medicao") {
    const recebimentoId = gerarIdConc("rec");
    const medicoes = (next.medicoes || []).map(m => m.id === entidadeId
      ? aplicarRecebimentoMedicao(m, { id: recebimentoId, valor: Math.abs(Number(valor ?? tr.valor)), data: dataPagamento || tr.data, origem: "banco", transacaoId })
      : m);
    next = { ...next, medicoes };
    criados.push({ tipo: "recebimentoMedicao", id: recebimentoId, entidadeId });
  } else if (tipo === "entradaContrato") {
    if (Number(tr.valor) <= 0) return { data, resumo: { ok: false, motivo: "Entrada de contrato só pode ser conciliada com crédito bancário" } };
    const contrato = (data.comercial?.contratos || []).find(item => item.id === entidadeId);
    if (!contrato) return { data, resumo: { ok: false, motivo: "Contrato não encontrado" } };
    const previsto = Number(contrato.entrada || 0);
    if (!(previsto > 0)) return { data, resumo: { ok: false, motivo: "O contrato não possui valor de entrada configurado" } };
    const recebimentosAtuais = Array.isArray(contrato.recebimentosEntrada) ? contrato.recebimentosEntrada : [];
    const totalRecebido = recebimentosAtuais.reduce((s, item) => s + Number(item.valor || 0), 0);
    const valorRecebido = Math.abs(Number(valor ?? tr.valor));
    if (valorRecebido > previsto - totalRecebido + 0.01) return { data, resumo: { ok: false, motivo: "O valor é maior que o saldo da entrada do contrato" } };
    const recebimento = {
      id: gerarIdConc("reccontrato"), valor: valorRecebido, data: dataPagamento || tr.data,
      origem: "banco", transacaoId, conciliado: true, observacao,
      registradoPorId: operador?.id || "", registradoPor, registradoEm: new Date().toISOString(),
    };
    const recebidoApos = totalRecebido + valorRecebido;
    const contratos = (next.comercial?.contratos || []).map(item => item.id === entidadeId ? {
      ...item, recebimentosEntrada: [...recebimentosAtuais, recebimento],
      entradaPaga: recebidoApos >= previsto - 0.01,
      entradaPagaEm: recebidoApos >= previsto - 0.01 ? (dataPagamento || tr.data) : item.entradaPagaEm || "",
    } : item);
    next = { ...next, comercial: { ...(next.comercial || {}), contratos } };
    criados.push({ tipo: "recebimentoEntradaContrato", id: recebimento.id, entidadeId });
  } else if (tipo === "medicaoTerc") {
    const pagamentoId = gerarIdConc("pgterc");
    const medicaoTerc = (data.medicoesTerc || []).find(m => m.id === entidadeId);
    const novoPagTerceiro = {
      id: pagamentoId,
      tercId: medicaoTerc?.tercId, obraId: medicaoTerc?.obraId, medicaoTercId: entidadeId,
      pagador: "obra", data: dataPagamento || tr.data,
      amount: Math.abs(Number(valor ?? tr.valor)), liquido: Math.abs(Number(valor ?? tr.valor)),
      issRetido: 0, inssRetido: 0,
      conciliado: true, transacaoId,
      registradoPorId: operador?.id, registradoPor, registradoEm: new Date().toISOString(),
    };
    const medicoesTerc = (next.medicoesTerc || []).map(m => m.id === entidadeId ? { ...m, pagamentoId } : m);
    next = { ...next, medicoesTerc, pagsTerceiros: [...(next.pagsTerceiros || []), novoPagTerceiro] };
    criados.push({ tipo: "pagsTerceiros", id: pagamentoId, entidadeId });
  } else if (tipo === "terceiro") {
    const pagamentoId = gerarIdConc("pgterc");
    const novoPagTerceiro = {
      id: pagamentoId, tercId: entidadeId, obraId: obraId || tr.obraId || null,
      pagador: "obra", data: dataPagamento || tr.data,
      amount: Math.abs(Number(valor ?? tr.valor)), liquido: Math.abs(Number(valor ?? tr.valor)),
      issRetido: 0, inssRetido: 0,
      conciliado: true, transacaoId,
      registradoPorId: operador?.id, registradoPor, registradoEm: new Date().toISOString(),
    };
    next = { ...next, pagsTerceiros: [...(next.pagsTerceiros || []), novoPagTerceiro] };
    criados.push({ tipo: "pagsTerceiros", id: pagamentoId, entidadeId });
  } else if (tipo === "funcionario") {
    // Não recria custo de mão de obra (o DRE já deriva de ponto/folha).
    // Guarda só um registro de rastreabilidade do pagamento via banco,
    // inclusive quando o titular do PIX é diferente do funcionário.
    const pagamentoId = gerarIdConc("pgfolha");
    const emp = (data.employees || []).find(e => e.id === entidadeId);
    const novoPagamentoFolha = {
      id: pagamentoId, employeeId: entidadeId, data: dataPagamento || tr.data, obraId, conciliado:true,
      valor: Math.abs(Number(valor ?? tr.valor)), transacaoId,
      ...(params.adiantamentoId?{adiantamentoId:params.adiantamentoId}:{}),
      pixHolder: emp?.pixHolder || "", alertaTitularDivergente: !!(emp?.pixHolder && emp?.pixHolder !== (emp?.name || emp?.nome)),
      registradoPorId: operador?.id, registradoPor, registradoEm: new Date().toISOString(),
    };
    next = { ...next, pagamentosFolha: [...(next.pagamentosFolha || []), novoPagamentoFolha] };
    criados.push({ tipo: "pagamentoFolha", id: pagamentoId, entidadeId });
  } else if (tipo === "tituloFolha") {
    const title = (data.titulosFolha || []).find(item => item.id === entidadeId);
    if (!title) return { data, resumo: { ok: false, motivo: "Título de folha não encontrado" } };
    const valorLiquidado = Math.abs(Number(valor ?? tr.valor));
    const erro = validarLiquidacaoFolha(title, valorLiquidado);
    if (erro) return { data, resumo: { ok: false, motivo: erro } };
    const liquidacao = {
      id: gerarIdConc("liqfolha"), payrollTitleId: title.id, transacaoId,
      valor: valorLiquidado, data: dataPagamento || tr.data,
      operadorId: operador?.id || "", operador: registradoPor, criadoEm: new Date().toISOString(),
    };
    const titulosFolha = (next.titulosFolha || []).map(item => {
      if (item.id !== entidadeId) return item;
      const liquidacoes = [...(item.liquidacoes || []), liquidacao];
      const valorPago = totalLiquidadoFolha({liquidacoes});
      const atualizado = { ...item, liquidacoes, valorPago, saldo: Math.max(0, Number(item.liquido || 0) - valorPago),
        ...(item.origem==="holerite_clt"?{version:Number(item.version||0)+1}:{}) };
      return { ...atualizado, status: situacaoTituloFolha(atualizado), fechadoEm: situacaoTituloFolha(atualizado) === "pago" ? new Date().toISOString() : item.fechadoEm || "" };
    });
    const reconciliacaoLink = {
      id: gerarIdConc("link"), transacaoId, entidadeTipo: "tituloFolha", entidadeId,
      valorVinculado: valorLiquidado, operacao: "liquidar_e_vincular",
      score: Number(params.score || 0), confianca: params.confianca || "",
      motivos: Array.isArray(params.motivos) ? params.motivos : [], status: "confirmado",
      confirmadoPorId: operador?.id || "", confirmadoPor: registradoPor, confirmadoEm: new Date().toISOString(),
    };
    next = { ...next, titulosFolha, reconciliationLinks: [...(next.reconciliationLinks || []), reconciliacaoLink] };
    criados.push({ tipo: "liquidacaoFolha", id: liquidacao.id, entidadeId, reconciliationLinkId: reconciliacaoLink.id });
  } else {
    return { data, resumo: { ok: false, motivo: `Tipo de origem não suportado: ${tipo}` } };
  }

  const vinculo = { tipo, id: entidadeId };
  const transacoes = marcarTransacao(next.transacoes, transacaoId, {
    status: "conciliado", vinculo, gerados: criados, obs: observacao,
    valorVinculado: Math.abs(Number(valor ?? tr.valor)), saldoNaoVinculado: 0,
  });
  const historicoConc = registrarHistorico(next.historicoConc, {
    transacaoId, extratoId: tr.extratoId, acao: "pagamento_registrado",
    statusAnterior: tr.status, statusNovo: "conciliado",
    descricao: `Pagamento registrado em ${tipo} ${entidadeId} e conciliado`,
    valor: tr.valor, detalhes: criados, operadorId: operador?.id, operador: registradoPor,
  });

  return { data: stampChangedPurchaseParents(data,{ ...next, transacoes, historicoConc },operador), resumo: { ok: true, criados, vinculo } };
};

//
// C. CRIAR LANÇAMENTO NOVO
//
// Só deve ser chamado depois que a tela já rodou gerarCandidatosConciliacao
// de novo e confirmou que não existe fato financeiro correspondente -
// `duplicidadeRevisada` documenta que essa checagem foi feita.
export const criarLancamentoPelaTransacao = (data, params) => {
  const { transacaoId, tipoLancamento, obraId, categoria, descricao, operador, duplicidadeRevisada = false } = params;
  const tr = transacaoPorId(data, transacaoId);
  if (!tr) return { data, resumo: { ok: false, motivo: "Transação não encontrada" } };
  if (tr.status === "conciliado") return { data, resumo: { ok: false, motivo: "Transação já conciliada" } };
  if (!duplicidadeRevisada) return { data, resumo: { ok: false, motivo: "Verificação de duplicidade obrigatória antes de criar lançamento novo" } };
  const bloqueioPeriodo = motivoPeriodoFechado(data, tr.data);
  if (bloqueioPeriodo) return { data, resumo: { ok: false, motivo: bloqueioPeriodo } };

  const valor = Math.abs(Number(tr.valor));
  const id = gerarIdConc("lanc");
  const registradoPor = nomeOperador(operador);
  let next = { ...data };
  const criados = [];

  if (tipoLancamento === "despesa_obra") {
    if (Number(tr.valor) >= 0) return { data, resumo: { ok: false, motivo: "Despesa da obra exige uma saída bancária" } };
    const item = { id, obraId, competencia: (tr.data || "").slice(0, 7), data:tr.data, dataPagamento:tr.data, pago:true, categoria: categoria || "outros", descricao: descricao || tr.descricao, valor, contaAdmin: false, transacaoId };
    next = { ...next, outrasDesp: [...(next.outrasDesp || []), item] };
    criados.push({ tipo: "outrasDesp", id, entidadeId: id });
  } else if (tipoLancamento === "despesa_administrativa" || tipoLancamento === "tarifa_bancaria" || tipoLancamento === "tributo") {
    if (Number(tr.valor) >= 0) return { data, resumo: { ok: false, motivo: "Este lançamento exige uma saída bancária" } };
    const item = { id, competencia: (tr.data || "").slice(0, 7), data:tr.data, dataPagamento:tr.data, pago:true, categoria: categoria || tipoLancamento, descricao: descricao || tr.descricao, valor, recorrente: false, transacaoId };
    next = { ...next, despesasEmpresa: [...(next.despesasEmpresa || []), item] };
    criados.push({ tipo: "despesasEmpresa", id, entidadeId: id });
  } else if (tipoLancamento === "recebimento_administracao") {
    if (Number(tr.valor) <= 0) return { data, resumo: { ok: false, motivo: "Recebimento de obra exige uma entrada bancária" } };
    if (!obraId) return { data, resumo: { ok: false, motivo: "Selecione a obra por administração" } };
    // Receita efetivamente recebida em uma obra administrada que não possui
    // parcela/medição pré-cadastrada. É o caminho manual explícito para não
    // forçar o operador a selecionar uma medição de outra obra.
    const item = {
      id, obraId, date: tr.data, amount: valor, description: descricao || tr.descricao,
      tipo: "recebimento_avulso", origem: "conciliacao_bancaria", transacaoId, conciliado: true,
      registradoPorId: operador?.id || "", registradoPor, registradoEm: new Date().toISOString(),
    };
    next = { ...next, payments: [...(next.payments || []), item] };
    criados.push({ tipo: "payments", id, entidadeId: id });
  } else if (["recebimento_avulso", "adiantamento", "entrada_caixa_obra", "aporte_socio", "emprestimo", "outra_entrada"].includes(tipoLancamento)) {
    if (Number(tr.valor) <= 0) return { data, resumo: { ok: false, motivo: "Este lançamento exige uma entrada bancária" } };
    if (tipoLancamento === "entrada_caixa_obra" && !obraId) return { data, resumo: { ok: false, motivo: "Selecione a obra para registrar a entrada no caixa" } };
    // Aporte, empréstimo e recursos mantidos no caixa são movimentos de caixa,
    // não receita. O efeito econômico fica explícito para o DRE não somar uma
    // segunda vez uma entrada que será reconhecida pelo contrato/medição.
    const item = {
      id, obraId, data: tr.data, tipo: "aporte", categoria: categoria || tipoLancamento,
      naturezaEntrada: tipoLancamento, efeitoDRE: "sem_efeito", descricao: descricao || tr.descricao,
      valor, transacaoId, registradoPorId: operador?.id || "", registradoPor, registradoEm: new Date().toISOString(),
    };
    next = { ...next, caixaObra: [...(next.caixaObra || []), { ...item, conciliado: true }] };
    criados.push({ tipo: "caixaObra", id, entidadeId: id });
  } else {
    return { data, resumo: { ok: false, motivo: `Tipo de lançamento não suportado: ${tipoLancamento}` } };
  }

  const vinculo = { tipo: "lancamento_novo", id };
  const transacoes = marcarTransacao(next.transacoes, transacaoId, { status: "conciliado", vinculo, gerados: criados });
  const historicoConc = registrarHistorico(next.historicoConc, {
    transacaoId, extratoId: tr.extratoId, acao: "lancamento_criado",
    statusAnterior: tr.status, statusNovo: "conciliado",
    descricao: `Novo lançamento (${tipoLancamento}) criado a partir da transação`,
    valor: tr.valor, detalhes: criados, operadorId: operador?.id, operador: registradoPor,
  });

  return { data: { ...next, transacoes, historicoConc }, resumo: { ok: true, criados, vinculo } };
};

//
// TRANSFERÊNCIA INTERNA
//
// Liga duas transações (débito numa conta, crédito noutra) como o mesmo
// movimento de caixa. Não gera receita nem despesa, não toca o DRE.
export const marcarTransferenciaInterna = (data, { transacaoOrigemId, transacaoDestinoId, operador }) => {
  const origem = transacaoPorId(data, transacaoOrigemId);
  const destino = transacaoPorId(data, transacaoDestinoId);
  if (!origem || !destino) return { data, resumo: { ok: false, motivo: "Transação não encontrada" } };
  if (origem.id === destino.id) return { data, resumo: { ok: false, motivo: "A transferência exige duas transações distintas" } };
  if (origem.status === "conciliado" || destino.status === "conciliado") return { data, resumo: { ok: false, motivo: "Uma das transações já está conciliada" } };
  if (Math.sign(Number(origem.valor)) === Math.sign(Number(destino.valor))) return { data, resumo: { ok: false, motivo: "Transferência interna exige uma saída e uma entrada" } };
  if (Math.abs(Math.abs(Number(origem.valor)) - Math.abs(Number(destino.valor))) > 0.01) return { data, resumo: { ok: false, motivo: "Os valores da transferência não conferem" } };
  const bloqueioPeriodo = motivoPeriodoFechado(data, origem.data) || motivoPeriodoFechado(data, destino.data);
  if (bloqueioPeriodo) return { data, resumo: { ok: false, motivo: bloqueioPeriodo } };

  const parId = gerarIdConc("transf");
  const vinculo = { tipo: "transferencia_interna", id: parId };
  const geradoOrigem = { tipo: "transferenciaInterna", id: parId, outraTransacaoId: transacaoDestinoId };
  const geradoDestino = { tipo: "transferenciaInterna", id: parId, outraTransacaoId: transacaoOrigemId };
  let transacoes = marcarTransacao(data.transacoes, transacaoOrigemId, { status: "conciliado", vinculo, gerados: [geradoOrigem] });
  transacoes = marcarTransacao(transacoes, transacaoDestinoId, { status: "conciliado", vinculo, gerados: [geradoDestino] });

  const registradoPor = nomeOperador(operador);
  let historicoConc = registrarHistorico(data.historicoConc, {
    transacaoId: transacaoOrigemId, extratoId: origem.extratoId, acao: "transferencia_interna",
    statusAnterior: origem.status, statusNovo: "conciliado",
    descricao: `Transferência interna vinculada à transação ${transacaoDestinoId}`,
    valor: origem.valor, operadorId: operador?.id, operador: registradoPor,
  });
  historicoConc = registrarHistorico(historicoConc, {
    transacaoId: transacaoDestinoId, extratoId: destino.extratoId, acao: "transferencia_interna",
    statusAnterior: destino.status, statusNovo: "conciliado",
    descricao: `Transferência interna vinculada à transação ${transacaoOrigemId}`,
    valor: destino.valor, operadorId: operador?.id, operador: registradoPor,
  });

  return { data: { ...data, transacoes, historicoConc }, resumo: { ok: true, criados: [], vinculo } };
};

//
// ESTORNO
//
// Liga o estorno ao movimento original. Nunca apaga o movimento original.
export const marcarEstorno = (data, { transacaoId, transacaoOrigemId, operador }) => {
  const tr = transacaoPorId(data, transacaoId);
  if (!tr) return { data, resumo: { ok: false, motivo: "Transação não encontrada" } };
  if (tr.status === "conciliado") return { data, resumo: { ok: false, motivo: "Transação já está conciliada" } };
  const origem = transacaoOrigemId ? transacaoPorId(data, transacaoOrigemId) : null;
  if (transacaoOrigemId && !origem) return { data, resumo: { ok: false, motivo: "Movimento original não encontrado" } };
  if (origem && Math.sign(Number(origem.valor)) === Math.sign(Number(tr.valor))) return { data, resumo: { ok: false, motivo: "Estorno deve ter sinal oposto ao movimento original" } };
  const bloqueioPeriodo = motivoPeriodoFechado(data, tr.data);
  if (bloqueioPeriodo) return { data, resumo: { ok: false, motivo: bloqueioPeriodo } };

  const vinculo = { tipo: "estorno", id: transacaoOrigemId };
  const transacoes = marcarTransacao(data.transacoes, transacaoId, { status: "conciliado", vinculo });
  const historicoConc = registrarHistorico(data.historicoConc, {
    transacaoId, extratoId: tr.extratoId, acao: "estorno_vinculado",
    statusAnterior: tr.status, statusNovo: "conciliado",
    descricao: transacaoOrigemId ? `Estorno vinculado ao movimento original ${transacaoOrigemId}` : "Marcado como estorno sem origem localizada",
    valor: tr.valor, operadorId: operador?.id, operador: nomeOperador(operador),
  });

  return { data: { ...data, transacoes, historicoConc }, resumo: { ok: true, criados: [], vinculo } };
};

//
// N:N - vários movimentos quitando vários lançamentos, com ajustes (juros,
// multa, desconto, tarifa...). O fechamento em centavos é responsabilidade
// de quem monta `itens`/`ajustes` (a tela); aqui só validamos que fecha.
export const conciliarMuitosParaMuitos = (data, params) => {
  const { transacaoIds = [], itens = [], ajustes = [], operador, toleranciaCentavos = 1 } = params;
  const transacoesAlvo = transacaoIds.map(id => transacaoPorId(data, id)).filter(Boolean);
  if (transacoesAlvo.length !== transacaoIds.length) return { data, resumo: { ok: false, motivo: "Alguma transação não foi encontrada" } };
  if (transacoesAlvo.some(t => t.status === "conciliado")) return { data, resumo: { ok: false, motivo: "Alguma transação já está conciliada" } };
  const transacaoBloqueadaPeriodo = transacoesAlvo.find(t => motivoPeriodoFechado(data, t.data));
  if (transacaoBloqueadaPeriodo) return { data, resumo: { ok: false, motivo: motivoPeriodoFechado(data, transacaoBloqueadaPeriodo.data) } };

  const valorMovimentos = transacoesAlvo.reduce((s, t) => s + Math.abs(Number(t.valor)), 0);
  const valorItens = itens.reduce((s, i) => s + Number(i.valorAplicadoCentavos || 0), 0) / 100;
  const valorAjustes = ajustes.reduce((s, a) => s + (a.tipo === "desconto" ? -Number(a.valorCentavos || 0) : Number(a.valorCentavos || 0)), 0) / 100;
  const diferenca = Math.round((valorMovimentos - (valorItens + valorAjustes)) * 100);
  if (Math.abs(diferenca) > toleranciaCentavos) {
    return { data, resumo: { ok: false, motivo: `Rateio não fecha: diferença de ${diferenca} centavos` } };
  }

  const conciliacaoId = gerarIdConc("conc");
  const registradoPor = nomeOperador(operador);
  const conciliacao = {
    id: conciliacaoId,
    movimentos: transacoesAlvo.map(t => ({ transacaoId: t.id, valorAplicadoCentavos: Math.round(Math.abs(Number(t.valor)) * 100) })),
    itens, ajustes,
    valorMovimentosCentavos: Math.round(valorMovimentos * 100),
    valorItensCentavos: Math.round(valorItens * 100),
    diferencaCentavos: diferenca,
    status: "confirmada", modo: "muitos_para_muitos", automatica: false,
    confirmadoPorId: operador?.id, confirmadoPor: registradoPor, confirmadoEm: new Date().toISOString(),
  };

  let transacoes = data.transacoes;
  transacaoIds.forEach(id => {
    transacoes = marcarTransacao(transacoes, id, { status: "conciliado", vinculo: { tipo: "conciliacao_multipla", id: conciliacaoId } });
  });

  const historicoConc = registrarHistorico(data.historicoConc, {
    transacaoId: transacaoIds[0], acao: "conciliacao_multipla",
    statusNovo: "conciliado", descricao: `Conciliação N:N (${transacaoIds.length} movimentos, ${itens.length} itens)`,
    detalhes: { conciliacaoId }, operadorId: operador?.id, operador: registradoPor,
  });

  return {
    data: { ...data, transacoes, historicoConc, conciliacoes: [...(data.conciliacoes || []), conciliacao] },
    resumo: { ok: true, criados: [{ tipo: "conciliacao", id: conciliacaoId }], conciliacaoId },
  };
};

//
// DESFAZER
//
// Nunca apaga nota/pedido/contrato/medição/pagamento pré-existente - só
// remove o vínculo e reverte os campos que a própria conciliação alterou.
// Só apaga registros marcados como CRIADOS durante aquela conciliação.
export const desfazerConciliacao = (data, transacaoId, operador, motivo = "") => {
  const tr = transacaoPorId(data, transacaoId);
  if (!tr) return { data, resumo: { ok: false, motivo: "Transação não encontrada" } };
  if (tr.status !== "conciliado") return { data, resumo: { ok: false, motivo: "Transação não está conciliada" } };
  const linkedRentalReceipts=(data.rentalInvoiceReceipts||[]).filter(r=>active(r)&&r.transactionId===tr.id);
  if (tr.vinculo?.tipo==='rentalInvoiceBatch'||(data.payments||[]).some(p=>active(p)&&p.rentalBatchTransactionId===tr.id)||
      linkedRentalReceipts.length>1||(linkedRentalReceipts.length&&tr.vinculo?.tipo!=='rentalInvoice')) {
    return {data,resumo:{ok:false,motivo:'Confira o lote de faturas e confirme o estorno pela Conciliação.'}};
  }
  const bloqueioPeriodo = motivoPeriodoFechado(data, tr.data);
  if (bloqueioPeriodo) return { data, resumo: { ok: false, motivo: bloqueioPeriodo } };

  const gerados = tr.gerados || [];
  let rentalUndo=null;
  if(tr.vinculo?.tipo==='rentalInvoice'){
    if(!tr.vinculo.receiptCreated)return {data,resumo:{ok:false,motivo:'O recebimento de locação já existia. Corrija o vínculo no módulo de origem para preservar esse recebimento.'}};
    const receipt=(data.rentalInvoiceReceipts||[]).find(row=>row.id===tr.vinculo.receiptId&&row.status!=='cancelled');
    const invoice=(data.rentalInvoices||[]).find(row=>row.id===tr.vinculo.id);
    if(!receipt||!invoice||receipt.transactionId!==tr.id||receipt.invoiceId!==invoice.id||Number(invoice.receivedAmountCents)<receipt.amountCents)return {data,resumo:{ok:false,motivo:'O recebimento da locação mudou. Confira a origem antes de desfazer.'}};
    if(isCompetenceInClosedPeriod(data,invoice.competence))return {data,resumo:{ok:false,motivo:'A competência da locação está fechada.'}};
    rentalUndo={receipt,invoice};
  }
  if (tr.vinculo?.tipo === "transferencia_caixa_obra") {
    const movement = (data.caixaObra || []).find(item => item.id === tr.vinculo.id && active(item));
    if (movement && workCashInternalTransfer(movement) && movement.tipo === "aporte" &&
      calculateWorkCash(data,movement.obraId).saldo + 0.001 < movement.valor) {
      return {data,resumo:{ok:false,motivo:"O caixa ficaria negativo ao desfazer esta transferência. Confira os gastos e as devoluções vinculados ao saldo."}};
    }
  }
  // A conciliação pode criar receita/despesa com competência anterior ao
  // crédito/débito. Reverter não pode reabrir esse resultado implicitamente.
  for(const generated of gerados){
    if(!["outrasDesp","despesasEmpresa","payments"].includes(generated?.tipo))continue;
    const source=(data[generated.tipo]||[]).find(item=>item.id===generated.id);
    const affectsDre=generated.tipo!=="payments"||classifyReceiptForDre(source).recognizeRevenue;
    if(source&&affectsDre&&isCompetenceInClosedPeriod(data,source.competencia))return {data,resumo:{ok:false,motivo:"A competência do lançamento está fechada. Reabra o período antes de desfazer a conciliação."}};
  }
  // Pagamento de pedido alocado a notas não pode ser estornado por aqui: a
  // nota continuaria quitada e com saída de caixa sem pagamento por trás.
  for(const generated of gerados){
    if(!["pagamentoPedido","pagamentoNota"].includes(generated?.tipo))continue;
    const order=(data.pedidos||[]).find(p=>(p.pagamentos||[]).some(pg=>pg.id===generated.id));
    const payment=order?.pagamentos.find(pg=>pg.id===generated.id);
    if(payment&&orderPaymentLinks(data,order,payment).some(link=>link.modern))return {data,resumo:{ok:false,motivo:"Desfaça as alocações deste pagamento nas notas antes de desfazer a conciliação."}};
  }
  // Existing payments survive unmatching. Only undo their bank association.
  let preservouBaixa=false;
  if(!gerados.length||gerados.every(item=>typeof item==="string")){
    const nested=[...(data.pedidos||[]).flatMap(p=>p.pagamentos||[]),...(data.notasFiscais||[]).flatMap(p=>p.pagamentos||[]),
      ...(data.medicoes||[]).flatMap(p=>p.recebimentos||[]),...(data.titulosFolha||[]).flatMap(p=>p.liquidacoes||[]),
      ...(data.pagsTerceiros||[]),...(data.pagamentosFolha||[]),...(data.caixaObra||[]),...(data.outrasDesp||[]),...(data.despesasEmpresa||[]),...(data.payments||[])];
    const ids=new Set(nested.filter(p=>p.transacaoId===transacaoId).map(p=>p.id));
    const paymentId=tr.vinculo?.pagamentoId;
    preservouBaixa=Boolean(paymentId)&&nested.some(p=>p.id===paymentId&&p.transacaoId===transacaoId&&active(p));
    for(const paymentId of ids)data=updatePaymentAssociation(data,{paymentId,transactionId:transacaoId,linked:false,actor:operador});
  }
  let next = { ...data };
  const estornar = item => ({
    ...item,status:"estornado",motivoEstorno:motivo||"Conciliação bancária desfeita",
    estornadoEm:new Date().toISOString(),estornadoPorId:operador?.id||"",estornadoPor:nomeOperador(operador),
  });

  gerados.forEach(g => {
    if (g.tipo === "pagamentoNota") {
      next = { ...next, notasFiscais: (next.notasFiscais || []).map(n => n.id === g.entidadeId
        ? { ...n, ...(n.transacaoId===transacaoId?{transacaoId:null}:{}), pagamentos: (n.pagamentos || []).map(p => p.id === g.id ? estornar(p) : p) } : n) };
      next = { ...next, pedidos: (next.pedidos || []).map(p => ({ ...p, pagamentos: (p.pagamentos || []).map(pg => pg.id === g.id ? estornar(pg) : pg) })) };
    } else if (g.tipo === "pagamentoPedido") {
      next = { ...next, pedidos: (next.pedidos || []).map(p => p.id === g.entidadeId
        ? { ...p, pagamentos: (p.pagamentos || []).map(pg => pg.id === g.id ? estornar(pg) : pg) } : p) };
    } else if (g.tipo === "recebimentoMedicao") {
      next = { ...next, medicoes: (next.medicoes || []).map(m => m.id === g.entidadeId
        ? removerRecebimentoMedicao(m, g.id) : m) };
    } else if (g.tipo === "recebimentoEntradaContrato") {
      next = {
        ...next,
        comercial: {
          ...(next.comercial || {}),
          contratos: (next.comercial?.contratos || []).map(contrato => {
            if (contrato.id !== g.entidadeId) return contrato;
            const recebimentosEntrada = (contrato.recebimentosEntrada || []).map(item => item.id === g.id ? estornar(item) : item);
            const total = recebimentosEntrada.filter(item=>item.status!=="estornado").reduce((s, item) => s + Number(item.valor || 0), 0);
            return { ...contrato, recebimentosEntrada, entradaPaga: total >= Number(contrato.entrada || 0) - 0.01, entradaPagaEm: "" };
          }),
        },
      };
    } else if (g.tipo === "pagsTerceiros") {
      const pg = (next.pagsTerceiros || []).find(p => p.id === g.id);
      next = { ...next, pagsTerceiros: (next.pagsTerceiros || []).map(p => p.id === g.id ? estornar(p) : p) };
      if (pg?.medicaoTercId) {
        next = { ...next, medicoesTerc: (next.medicoesTerc || []).map(m => m.id === pg.medicaoTercId ? { ...m, pagamentoId: null } : m) };
      }
    } else if (g.tipo === "pagamentoFolha") {
      next = { ...next, pagamentosFolha: (next.pagamentosFolha || []).map(p => p.id === g.id ? estornar(p) : p) };
    } else if (g.tipo === "liquidacaoFolha") {
      next = {
        ...next,
        titulosFolha: (next.titulosFolha || []).map(title => {
          if (title.id !== g.entidadeId) return title;
          const liquidacoes = (title.liquidacoes || []).map(item => item.id === g.id ? estornar(item) : item);
          const valorPago = liquidacoes.filter(item=>item.status!=="estornado").reduce((sum, item) => sum + Number(item.valor || 0), 0);
          const atualizado = { ...title, liquidacoes, valorPago, saldo: Math.max(0, Number(title.liquido || 0) - valorPago),
            ...(title.origem==="holerite_clt"?{version:Number(title.version||0)+1}:{}) };
          return { ...atualizado, status: situacaoTituloFolha(atualizado), fechadoEm: "" };
        }),
        reconciliationLinks: (next.reconciliationLinks || []).map(link => link.id === g.reconciliationLinkId
          ? { ...link, status: "desfeito", desfeitoEm: new Date().toISOString(), desfeitoPorId: operador?.id || "" }
          : link),
      };
    } else if (["outrasDesp", "despesasEmpresa", "caixaObra", "payments"].includes(g.tipo)) {
      next = { ...next, [g.tipo]: (next[g.tipo] || []).map(item => item.id === g.id ? estornar(item) : item) };
    }
  });

  if (tr.vinculo?.tipo === "caixaObra") {
    next = { ...next, caixaObra: (next.caixaObra || []).map(c => c.id === tr.vinculo.id ? { ...c, conciliado: false, transacaoId: null } : c) };
  }
  if (tr.vinculo?.tipo === "transferencia_interna") {
    const parId = tr.vinculo.id;
    const outra = (next.transacoes || []).find(item => item.id !== transacaoId && item.vinculo?.tipo === "transferencia_interna" && item.vinculo.id === parId);
    if (outra) {
      next = {
        ...next,
        transacoes: marcarTransacao(next.transacoes, outra.id, { status: "pendente", vinculo: null, gerados: [], automacaoConciliacao: null }),
        historicoConc: registrarHistorico(next.historicoConc, {
          transacaoId: outra.id, extratoId: outra.extratoId, acao: "transferencia_desfeita",
          statusAnterior: "conciliado", statusNovo: "pendente", descricao: motivo || "Transferência interna desfeita",
          valor: outra.valor, operadorId: operador?.id, operador: nomeOperador(operador),
        }),
      };
    }
  }
  if (tr.vinculo?.tipo === "conciliacao_multipla") {
    next = { ...next, conciliacoes: (next.conciliacoes || []).map(c => c.id === tr.vinculo.id
      ? { ...c, status: "desfeita", desfeitaPorId: operador?.id, desfeitaPor: nomeOperador(operador), desfeitaEm: new Date().toISOString(), motivoDesfazer: motivo }
      : c) };
  }

  if(rentalUndo){
    const {receipt,invoice}=rentalUndo,receivedAmountCents=Number(invoice.receivedAmountCents)-receipt.amountCents;
    next={...next,rentalInvoiceReceipts:(next.rentalInvoiceReceipts||[]).map(row=>row.id!==receipt.id?row:{...row,status:'cancelled',cancelledAt:new Date().toISOString(),cancelledById:operador?.id}),
      rentalInvoices:(next.rentalInvoices||[]).map(row=>row.id!==invoice.id?row:{...row,receivedAmountCents,openAmountCents:rentalInvoiceDiscountPosition(invoice).netCents-receivedAmountCents,status:receivedAmountCents?'partially_paid':'issued',paidAt:'',version:Number(invoice.version||0)+1})};
  }
  const transacoes = marcarTransacao(next.transacoes, transacaoId, { status: "pendente", vinculo: null, gerados: [], automacaoConciliacao: null,valorVinculado:0,saldoNaoVinculado:Math.abs(Number(tr.valor)),
    ...(tr.vinculo?.tipo==='companyReceivable'?{rateios:[]}:{}),
  });
  const historicoConc = registrarHistorico(next.historicoConc, {
    transacaoId, extratoId: tr.extratoId, acao: "desfeito",
    statusAnterior: "conciliado", statusNovo: "pendente",
    descricao: motivo || "Conciliação desfeita",
    valor: tr.valor, operadorId: operador?.id, operador: nomeOperador(operador),
  });

  return { data: stampChangedPurchaseParents(data,{ ...next, transacoes, historicoConc },operador), resumo: { ok: true, revertidos: gerados, preservouBaixa } };
};
