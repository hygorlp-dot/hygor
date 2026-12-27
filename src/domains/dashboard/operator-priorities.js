// @ts-check
import { contar } from "../../design-system/copy.js";
import { allowedTabsForUser } from "../administracao/abas-acesso.js";
import { statusRecebimentoMedicao } from "../conciliacao/index.js";
import { materiaisAbaixoMinimo } from "../estoque/calculations.js";
import { buildFinancialLedger } from "../financeiro/ledger.js";
import { todayQueues } from "../financeiro/workspace.js";
import { attStatus } from "../ponto/attendance-engine.js";
import { isValidAttendanceStatus } from "../ponto/attendance-status.js";
import { resolveEmployeeAttendanceObraId } from "../ponto/permissions.js";
import { dashboardActiveWorks, emOperacao } from "./gestao-a-vista.js";
import { priorityContext } from "./priority-context.js";

/** @typedef {string|number} RecordId */
/** @typedef {{id?: RecordId, role?: string, obraId?: RecordId, nome?: string, accessTabs?: string[]|null}} DashboardUser */
/** @typedef {{id: RecordId, name?: string, status?: string, engineerId?: RecordId, engineer?: string}} DashboardWork */
/** @typedef {{obraId?: RecordId, status?: string}} WorkRecord */
/** @typedef {{id: RecordId, obra?: RecordId, active?: boolean, pixKey?: string, dailyRate?: string|number}} DashboardEmployee */
/** @typedef {{status?: string, obraId?: RecordId, responsavelAjusteId?: RecordId, impacto?: string, fotos?: {tipo?: string}[]}} DashboardFinding */
/**
 * @typedef {object} DashboardData
 * @property {DashboardWork[]} [obras]
 * @property {(WorkRecord & {data?: string})[]} [rdos]
 * @property {DashboardEmployee[]} [employees]
 * @property {(WorkRecord & {responsavelId?: RecordId})[]} [qualidadeRegistros]
 * @property {{obraId?: RecordId, responsavelId?: RecordId, pendencias?: DashboardFinding[]}[]} [conferencias]
 * @property {(WorkRecord & {id?: RecordId, numero?: string, prioridade?: string, necessidade?: string})[]} [solicitacoesCompra]
 * @property {(WorkRecord & {id?: RecordId, numero?: string, previsao?: string})[]} [pedidos]
 * @property {WorkRecord[]} [transacoes]
 * @property {(WorkRecord & {validade?: string})[]} [licencas]
 * @property {{id?: RecordId, obraId?: RecordId, status?: string, snapshotPolitica?: {etapas?: unknown[]}, resultadosEtapas?: {status?: string, aprovadoresElegiveis?: {id?: RecordId}[]}[]}[]} [instanciasAprovacao]
 * @property {(WorkRecord & {id?: RecordId, numero?: string, fornecedorNome?: string, vencimento?: string, divergencias?: unknown[]})[]} [notasFiscais]
 * @property {(WorkRecord & {dataVencimento?: string, [key:string]: unknown})[]} [medicoes]
 * @property {{atividades?: {status?: string, responsavelId?: RecordId, dataHora?: string}[], leads?: {etapa?: string, responsavelId?: RecordId, proximaAtividadeEm?: string}[]}} [comercial]
 */
/** @typedef {ReturnType<typeof priorityContext>} PriorityContext */
/** Registro individual de uma pendência ("Minhas tarefas"): o que é, de quando e como abrir.
 * @typedef {{id: string, rotulo: string, detalhe: string, data?: string, obraId?: RecordId, abrir?: {action: string, record: Record<string, unknown>}}} PriorityRecord */
/** @typedef {{id: string, setor: string, titulo: string, detalhe: string, quantidade: number, severidade: 1|2|3, tab: string, icon: string, color: string, registros?: PriorityRecord[]} & Partial<PriorityContext>} OperatorPriority */
/** @typedef {{blue: string, orange: string, purple: string, red: string, yellowD: string, green: string}} PriorityColors */

// Junta só as contagens que existem: "0 títulos vencidos" é ruído na lista de pendências.
/** @param {...[quantidade: number, singular: string, plural?: string]} partes */
const semZeros=(...partes)=>partes.filter(([n])=>n).map(([n,singular,plural=singular])=>contar(n,singular,plural)).join(" · ");

/**
 * @param {DashboardData} data
 * @param {DashboardUser|null|undefined} currentUser
 * @returns {DashboardWork[]}
 */
export const obrasDoDiarioNoDashboard=(data,currentUser)=>{
  const role=currentUser?.role,userId=currentUser?.id;
  const obrasAtivas=/** @type {DashboardWork[]} */ (dashboardActiveWorks(data,currentUser?.obraId));
  if(currentUser?.obraId||role!=="engenheiro")return obrasAtivas;
  const atribuidas=obrasAtivas.filter(o=>(userId&&o.engineerId===userId)||(currentUser?.nome&&o.engineer===currentUser.nome));
  return atribuidas.length?atribuidas:obrasAtivas;
};

/**
 * @param {DashboardData} data
 * @param {DashboardUser|null|undefined} currentUser
 * @param {PriorityColors} C
 * @param {string} hoje
 * @returns {OperatorPriority[]}
 */
export const construirFilaOperador=(data,currentUser,C,hoje)=>{
  const role=currentUser?.role||"visualizador",userId=currentUser?.id||"";
  const acessos=new Set(allowedTabsForUser(currentUser));
  const escopoEngenharia=obrasDoDiarioNoDashboard(data,currentUser);
  /** @type {Set<RecordId|undefined>} */
  const idsObras=new Set(escopoEngenharia.map(o=>o.id));
  const workNames=new Map((data.obras||[]).filter(o=>!currentUser?.obraId||String(o.id)===String(currentUser.obraId)).map(o=>[String(o.id),o.name]));
  /** @type {OperatorPriority[]} */
  const fila=[];
  /** @type {(id: string, setor: string, titulo: string, detalhe: string, quantidade: number, severidade: 1|2|3, tab: string, icon: string, color: string, contexto?: PriorityContext, registros?: PriorityRecord[]) => void} */
  const incluir=(id,setor,titulo,detalhe,quantidade,severidade,tab,icon,color,contexto,registros)=>{
    if(!quantidade||!acessos.has(tab))return;
    // Até 20 registros por pendência, os mais antigos primeiro; a contagem continua sendo o total.
    const lista=(registros||[]).slice().sort((a,b)=>String(a.data||"9999").localeCompare(String(b.data||"9999"))).slice(0,20);
    fila.push({id,setor,titulo,detalhe,quantidade,severidade,tab,icon,color,...contexto,...(lista.length?{registros:lista}:{})});
  };
  /** @param {RecordId|undefined} obraId */
  const nomeObra=obraId=>workNames.get(String(obraId))||"Obra não identificada";
  /** @param {number} cents */
  const reais=cents=>(cents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});

  if(role==="admin"||["engenheiro","engenheiro_auditor"].includes(role)||acessos.has("rdo")){
    const diariosConcluidos=new Set((data.rdos||[]).filter(r=>r.data===hoje&&r.status==="concluido").map(r=>String(r.obraId)));
    // Obra pausada não conta como diário pendente, como no Modo TV (decisão de 26/12/2026, L12).
    const semRdo=escopoEngenharia.filter(o=>emOperacao(o)&&!diariosConcluidos.has(String(o.id)));
    incluir("rdo-hoje","Engenharia","Diário de obra do dia",`${contar(semRdo.length,"obra","obras")} sem diário concluído`,semRdo.length,2,"rdo","clipboard",C.blue,
      priorityContext(semRdo.map(o=>({obraId:o.id})),workNames,()=>hoje,"Referência"),
      semRdo.map(o=>({id:`rdo-${o.id}`,rotulo:o.name||"Obra",detalhe:"Sem diário concluído hoje",data:hoje,obraId:o.id})));
    const equipe=(data.employees||[]).filter(e=>e.active!==false&&(!idsObras.size||idsObras.has(e.obra)));
    const semPonto=equipe.filter(e=>!isValidAttendanceStatus(attStatus(data,e.id,hoje)));
    incluir("ponto-hoje","Campo","Apontamentos de equipe incompletos",`${semPonto.length} de ${contar(equipe.length,"profissional","profissionais")} sem situação registrada hoje`,semPonto.length,semPonto.length===equipe.length?3:2,"ponto","clock",C.orange,
      priorityContext(semPonto.map(employee=>({obraId:resolveEmployeeAttendanceObraId({data,employee,date:hoje,record:null})})),workNames,()=>hoje,"Referência"));
    const fichas=(data.qualidadeRegistros||[]).filter(q=>idsObras.has(q.obraId)&&q.status!=="aprovada"&&(role==="admin"||!q.responsavelId||q.responsavelId===userId));
    incluir("qualidade","Qualidade","FVS/FVM aguardando inspeção",semZeros([fichas.filter(q=>q.status==="reprovada").length,"ficha reprovada a corrigir","fichas reprovadas a corrigir"])||"Nenhuma ficha reprovada",fichas.length,fichas.some(q=>q.status==="reprovada")?3:1,"obras","check",C.purple,priorityContext(fichas,workNames));
    const patologias=(data.conferencias||[]).flatMap(c=>(c.pendencias||[]).filter(p=>p.status!=="resolvida"&&(role==="admin"||(role==="engenheiro_auditor"&&c.responsavelId===userId)||(role==="engenheiro"&&p.responsavelAjusteId===userId))).map(p=>({...p,obraId:c.obraId})));
    incluir("patologias","Qualidade","Patologias e inconformidades abertas",semZeros([patologias.filter(p=>p.impacto==="critico").length,"crítica","críticas"],[patologias.filter(p=>!(p.fotos||[]).some(f=>f.tipo==="ajuste")).length,"aguardando foto"])||"Em correção ou validação",patologias.length,patologias.some(p=>p.impacto==="critico")?3:2,"conferencia","alert",C.red,priorityContext(patologias,workNames));
  }

  {
    const limite=new Date(`${hoje}T12:00:00`);limite.setDate(limite.getDate()+30);
    const ate=`${limite.getFullYear()}-${String(limite.getMonth()+1).padStart(2,"0")}-${String(limite.getDate()).padStart(2,"0")}`;
    const licencas=(data.licencas||[]).filter(l=>l.validade&&l.validade<=ate&&idsObras.has(l.obraId));
    const vencidas=licencas.filter(l=>/** @type {string} */ (l.validade)<hoje).length;
    incluir("licencas","Engenharia","Licenças vencidas ou a vencer em 30 dias",vencidas?contar(vencidas,"licença vencida","licenças vencidas"):"Renove antes do vencimento",licencas.length,vencidas?3:2,"licenca","fileText",C.red,
      priorityContext(licencas,workNames,l=>l.validade,"Validade mais próxima"),
      licencas.map(l=>({id:`licenca-${l.obraId}`,rotulo:nomeObra(l.obraId),detalhe:/** @type {string} */ (l.validade)<hoje?"Licença vencida":"Licença a vencer",data:l.validade,obraId:l.obraId})));
    const aprovacoes=(data.instanciasAprovacao||[]).filter(i=>i?.status==="em_andamento"&&(i.snapshotPolitica?.etapas||[]).some((_,idx)=>{
      const resultado=i.resultadosEtapas?.[idx];
      return resultado?.status==="em_andamento"&&(resultado.aprovadoresElegiveis||[]).some(u=>u.id===userId);
    }));
    incluir("aprovacoes","Aprovações","Aprovações aguardando sua decisão",contar(aprovacoes.length,"pedido de aprovação","pedidos de aprovação"),aprovacoes.length,3,"aprov_pend","check",C.purple,undefined,
      aprovacoes.map((i,n)=>({id:`aprovacao-${i.id??n}`,rotulo:"Pedido de aprovação",detalhe:"Aguardando sua decisão",obraId:i.obraId})));
  }

  if(role==="admin"||role==="compras"||acessos.has("cmp")){
    const solicitacoes=(data.solicitacoesCompra||[]).filter(s=>(/** @type {(string|undefined)[]} */ (["enviada","em_analise"])).includes(s.status));
    const urgentes=solicitacoes.filter(s=>s.prioridade==="urgente").length;
    const volume=urgentes?contar(urgentes,"urgente","urgentes"):contar(solicitacoes.length,"solicitação","solicitações");
    incluir("solicitacoes","Compras","Solicitações aguardando processamento",`${volume} para cotar ou transformar em pedido`,solicitacoes.length,urgentes?3:2,"cmp","cart",C.orange,
      priorityContext(solicitacoes,workNames,s=>s.necessidade,"Data necessária mais antiga"),
      solicitacoes.map((s,n)=>({id:`solicitacao-${s.id??n}`,rotulo:`Solicitação ${s.numero||""}`.trim(),detalhe:`${s.prioridade==="urgente"?"Urgente · ":""}${nomeObra(s.obraId)}`,data:s.necessidade,obraId:s.obraId})));
    const pedidos=(data.pedidos||[]).filter(p=>!(/** @type {(string|undefined)[]} */ (["recebido","cancelado"])).includes(p.status));
    const atrasados=pedidos.filter(p=>(/** @type {(string|undefined)[]} */ (["enviado","parcial"])).includes(p.status)&&p.previsao&&p.previsao<hoje).length;
    incluir("pedidos","Compras","Pedidos ainda não concluídos",semZeros([atrasados,"entrega atrasada","entregas atrasadas"],[pedidos.filter(p=>p.status==="parcial").length,"com recebimento parcial"])||"Nenhuma entrega atrasada",pedidos.length,atrasados?3:pedidos.some(p=>p.status==="parcial")?2:1,"cmp","box",C.yellowD,
      priorityContext(pedidos,workNames,p=>p.previsao,"Previsão mais antiga"),
      pedidos.map((p,n)=>({id:`pedido-${p.id??n}`,rotulo:`Pedido ${p.numero||""}`.trim(),
        detalhe:`${p.previsao&&p.previsao<hoje&&["enviado","parcial"].includes(String(p.status))?"Entrega atrasada":p.status==="parcial"?"Recebimento parcial":"Aguardando entrega"} · ${nomeObra(p.obraId)}`,
        data:p.previsao,obraId:p.obraId,...(p.id!=null&&p.obraId?{abrir:{action:"open-order",record:{pedidoId:p.id}}}:{})})));
    const reposicao=/** @type {{obraId?: RecordId}[]} */ (materiaisAbaixoMinimo(/** @type {any} */ (data))).filter(r=>/** @type {any} */ (r).repor>0&&(!currentUser?.obraId||String(r.obraId)===String(currentUser.obraId)));
    incluir("estoque-minimo","Compras","Materiais abaixo do estoque mínimo",`${contar(reposicao.length,"material","materiais")} para repor`,reposicao.length,2,"est","box",C.orange,priorityContext(reposicao,workNames),
      /** @type {any[]} */ (reposicao).map(r=>({id:`estoque-${r.obraId}-${r.materialId}`,rotulo:String(r.descricao||"Material"),detalhe:`Saldo ${r.saldo} ${r.unidade} · mínimo ${r.minimo} · ${nomeObra(r.obraId)}`,obraId:r.obraId})));
  }

  if(role==="admin"||role==="financeiro"||acessos.has("conc")){
    const conciliacoes=(data.transacoes||[]).filter(t=>t.status==="pendente");
    incluir("conciliacao","Financeiro","Movimentos sem conciliação",`${contar(conciliacoes.length,"lançamento","lançamentos")} ainda sem obra/categoria confirmada`,conciliacoes.length,conciliacoes.length>10?3:2,"conc","receipt",C.purple);
    if(acessos.has("fin")){
      // Mesma fila da tela Financeiro › A pagar e receber (razão canônico), sem folha provisória.
      const filas=/** @type {{id: string, items: {direction: string, dueDate?: string, obraId?: RecordId, amountCents: number}[]}[]} */ (todayQueues(/** @type {any} */ (data),buildFinancialLedger(/** @type {any} */ (data)),currentUser?.obraId||"all",hoje,{}));
      /** @param {string} id */
      const aPagar=id=>(filas.find(q=>q.id===id)?.items||[]).filter(item=>item.direction==="A pagar");
      const vencidos=aPagar("overdue"),titulos=[...vencidos,...aPagar("payToday"),...aPagar("nextWeek")];
      const total=(titulos.reduce((soma,item)=>soma+item.amountCents,0)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
      incluir("a-pagar","Financeiro","Contas a pagar vencidas ou até 7 dias",`${semZeros([vencidos.length,"título vencido","títulos vencidos"])||"Nada vencido"} · ${total} no total`,titulos.length,vencidos.length?3:2,"fin","receipt",C.red,
        priorityContext(titulos,workNames,item=>item.dueDate,"Vencimento mais antigo"),
        /** @type {any[]} */ (titulos).map((item,n)=>({id:`titulo-${item.id??n}`,rotulo:String(item.counterparty||item.description||"Título a pagar"),
          detalhe:`${item.dueDate&&item.dueDate<hoje?"Vencido":"A vencer"} · ${reais(item.amountCents)} · ${item.obra||nomeObra(item.obraId)}`,data:item.dueDate,obraId:item.obraId})));
    }
    const notas=(data.notasFiscais||[]).filter(n=>n.status==="recebida");
    incluir("fiscal","Financeiro","Notas aguardando conferência",semZeros([notas.filter(n=>n.divergencias?.length).length,"documento com divergência de pedido ou recebimento","documentos com divergência de pedido ou recebimento"])||"Sem divergência de pedido ou recebimento",notas.length,notas.some(n=>n.divergencias?.length)?3:2,"fin","fileText",C.red,priorityContext(notas,workNames),
      notas.map((n,i)=>({id:`nota-${n.id??i}`,rotulo:`Nota ${n.numero||""}`.trim(),detalhe:`${n.divergencias?.length?"Com divergência · ":""}${n.fornecedorNome||nomeObra(n.obraId)}`,data:n.vencimento,obraId:n.obraId,
        ...(n.id!=null&&n.obraId?{abrir:{action:"review-purchase-invoice",record:{invoiceId:n.id}}}:{})})));
    const med=(data.medicoes||[]).filter(m=>statusRecebimentoMedicao(m)!=="recebida"&&(!m.dataVencimento||m.dataVencimento<=hoje));
    incluir("medicoes","Financeiro","Medições a receber",semZeros([med.filter(m=>m.dataVencimento&&m.dataVencimento<hoje).length,"vencida","vencidas"])||"Nenhuma vencida",med.length,med.some(m=>m.dataVencimento&&m.dataVencimento<hoje)?3:1,"medicoes","ruler",C.green,
      priorityContext(med,workNames,m=>m.dataVencimento,"Vencimento mais antigo"),
      med.map((m,n)=>({id:`medicao-${m.id??n}`,rotulo:`Medição ${m.numeroParcela||""}`.trim(),detalhe:`${m.dataVencimento&&m.dataVencimento<hoje?"Vencida":"A receber"} · ${nomeObra(m.obraId)}`,data:m.dataVencimento,obraId:m.obraId})));
  }

  if(role==="admin"||role==="rh"||acessos.has("ponto_geral")){
    const ativos=(data.employees||[]).filter(e=>e.active!==false);
    const semPonto=ativos.filter(e=>!isValidAttendanceStatus(attStatus(data,e.id,hoje)));
    incluir("rh-ponto","RH","Fechamento diário do ponto",`${semPonto.length} de ${contar(ativos.length,"cadastro","cadastros")} sem apontamento`,semPonto.length,semPonto.length===ativos.length?3:2,"ponto_geral","users",C.green,
      priorityContext(semPonto.map(employee=>({obraId:resolveEmployeeAttendanceObraId({data,employee,date:hoje,record:null})})),workNames,()=>hoje,"Referência"));
    const incompletos=ativos.filter(e=>!e.pixKey||!e.dailyRate||!e.obra);
    incluir("rh-cadastro","RH","Cadastros de equipe incompletos",semZeros([incompletos.filter(e=>!e.pixKey).length,"sem PIX"],[incompletos.filter(e=>!e.dailyRate).length,"sem diária"],[incompletos.filter(e=>!e.obra).length,"sem lotação"]),incompletos.length,1,"equipe","user",C.blue);
  }

  if(role==="admin"||role==="comercial"||acessos.has("com_tarefas")){
    const atividades=(data.comercial?.atividades||[]).filter(a=>a.status!=="concluida"&&(role==="admin"||!a.responsavelId||a.responsavelId===userId));
    const atrasadas=atividades.filter(a=>a.dataHora&&a.dataHora<new Date().toISOString());
    incluir("comercial-atividades","Comercial","Follow-ups e atividades pendentes",semZeros([atrasadas.length,"atividade fora do prazo","atividades fora do prazo"])||"Nenhuma fora do prazo",atividades.length,atrasadas.length?3:1,"com_tarefas","funnel",C.green);
    const leads=(data.comercial?.leads||[]).filter(l=>!(/** @type {(string|undefined)[]} */ (["perdido","arquivado","transferido"])).includes(l.etapa)&&(role==="admin"||!l.responsavelId||l.responsavelId===userId)&&!l.proximaAtividadeEm);
    incluir("comercial-leads","Comercial","Leads sem próximo passo",contar(leads.length,"oportunidade precisa de data e ação definida","oportunidades precisam de data e ação definida"),leads.length,2,"com_leads","target",C.orange);
  }
  return fila.sort((a,b)=>b.severidade-a.severidade||b.quantidade-a.quantidade);
};
