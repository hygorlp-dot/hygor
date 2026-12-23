import {canReadMovementDocuments,canReadMovementDocument} from '../src/domains/conciliacao/movement-documents.js';
import {canUseCompanyReceivables} from '../src/domains/financeiro/company-receivables.js';
import {CASH_ALLOCATION_KIND} from '../src/domains/conciliacao/cash-allocations.js';
import {toCents} from '../src/domains/financeiro/facts.js';
import {provisionalPayroll} from '../src/domains/financeiro/provisional-payroll.js';
import {mayReadContractDocuments,RECORD_COMMAND_TYPES} from '../src/domains/comercial/contracts/record-commands.js';
import {canUseCompanyAccounting} from '../src/domains/financeiro/accounting-indicators.js';
import {OPERATIONAL_COMMAND} from '../src/domains/sync/operational-commands.js';
import {verifiedOfxEvidence} from './dre-ofx-evidence.js';
import {
  resolveEmployeeAttendanceObraId,
} from "../src/domains/ponto/permissions.js";
import {
  findRegisteredEmployeePix,
  hasEmployeePixNameEvidence,
} from "../src/domains/conciliacao/pix-card.js";

import { podeAcessarAba } from "../src/domains/administracao/abas-acesso.js";
import { D4_ACTION, d4RestrictionsFor, isD4Restricted } from "../src/domains/administracao/d4-action-restrictions.js";
import { normalizeGrantedCommands } from "../src/domains/administracao/granted-commands.js";
import { EMPLOYEE_SENSITIVE_FIELDS } from "../src/domains/rh/employee-commands.js";
import { requiredSectionsForGrantedCommands } from "./command-catalog.js";
import { GRANTABLE_FINANCIAL_COMMANDS, GRANTABLE_OPERATIONAL_COMMANDS, hasGrantedOperationalCommand } from "./command-role-policy.js";
import { projectFileCabinet } from '../src/domains/arquivos/access.js';

const VALID_GRANTED_COMMANDS = new Set([...GRANTABLE_OPERATIONAL_COMMANDS, ...GRANTABLE_FINANCIAL_COMMANDS]);
const COMPANY_LEVEL_GRANTED_SECTIONS = new Set(["transacoes", "despesasEmpresa", "documentosMovimentacoes", "companyAssets"]);

// Projeção de leitura do blob legado. Enquanto os domínios ainda compartilham
// um único documento, a fronteira de segurança precisa existir no servidor:
// esconder menus no React não impede que o navegador leia o JSON inteiro.

const ROLE_SECTIONS = Object.freeze({
  engenheiro:["obras","condominios","licencas","orcamentos","budgetBaselines","planos","rdos","conferencias","qualidadeRegistros","medicoesObra","medicoesTecnicas","medicoesTerc","materiais","estoque","movEstoque","solicitacoesCompra","pedidos","cotacoes","fornecedores","terceirizados","equipamentos","locacoesEquip","manutencoesEquip","transferenciasEquip","employees","attendance","attendanceLocks","unlockRequests","dailyCheckDate","caixaObra","baseFavoritos","composicoesEmpresa","suprimentosConfig","curvaAbcSnapshots","planosSuprimento","marcosSuprimento","alertasSuprimento","reservasEstoque"],
  engenheiro_auditor:["obras","condominios","licencas","orcamentos","budgetBaselines","planos","rdos","conferencias","qualidadeRegistros","medicoesObra","medicoesTecnicas","medicoesTerc","materiais","estoque","movEstoque","solicitacoesCompra","pedidos","cotacoes","fornecedores","terceirizados","equipamentos","locacoesEquip","manutencoesEquip","transferenciasEquip","employees","caixaObra","baseFavoritos","composicoesEmpresa","suprimentosConfig","curvaAbcSnapshots","planosSuprimento","marcosSuprimento","alertasSuprimento","reservasEstoque"],
  compras:["obras","contratosFornecimento","orcamentos","budgetBaselines","materiais","estoque","movEstoque","solicitacoesCompra","pedidos","cotacoes","fornecedores","notasFiscais","equipamentos","companyAssets","baseFavoritos","planos","suprimentosConfig","curvaAbcSnapshots","planosSuprimento","marcosSuprimento","alertasSuprimento","reservasEstoque"],
  financeiro:["categoriasDesp","obras","contratosFornecimento","equipamentos","companyAssets","locacoesEquip","manutencoesEquip","transferenciasEquip","terceirizados","medicoesTerc","pagsTerceiros","payments","medicoes","outrasDesp","despesasEmpresa","caixaObra","notasFiscais","documentosMovimentacoes","transacoes","reconciliationLinks","orcamentos","budgetBaselines","pedidos","fornecedores","titulosFolha","pagamentosFolha","rescisoes","quinzenasArquivadas","archivedLaborCosts","employees","attendance","medicoesObra","fechamentosFinanceiros"],
  rh:["obras","employees","attendance","attendanceLocks","unlockRequests","dailyCheckDate","advances","titulosFolha","pagamentosFolha","rescisoes","quinzenasArquivadas","archivedLaborCosts","terceirizados","transacoes","historicoConc","reconciliationCommandLog"],
  comercial:["obras","comercial"],
  visualizador:["obras"],
});

const sanitizeObra = obra => {
  const { portalCliente, oneDriveDriveId, oneDriveFolderId, oneDriveFolders, oneDriveUrl, ...safe } = obra || {};
  return safe;
};
const sanitizeUser = (user, self = false) => {
  const { pin, authUserId, email, maxDesconto, d4ActionRestrictions, grantedCommands, ...safe } = user || {};
  return self ? { ...safe, email: email || "", maxDesconto:Number(maxDesconto || 0),
    ...(d4ActionRestrictions ? {d4ActionRestrictions:d4RestrictionsFor(user)} : {}),
    ...(grantedCommands ? {grantedCommands:normalizeGrantedCommands(grantedCommands, VALID_GRANTED_COMMANDS)} : {}) } : safe;
};
const EMPLOYEE_SENSITIVE_FIELD_SET = new Set(EMPLOYEE_SENSITIVE_FIELDS);
const sanitizeEmployee = (employee, role = "") => {
  if(role === "rh") return employee;
  // Engenharia, compras e financeiro precisam da identificação operacional,
  // não de documentos pessoais, remuneração ou coordenadas de pagamento.
  // O financeiro mantém o titular do PIX: a Conciliação o usa para reconhecer
  // pagamento feito na conta de um familiar.
  return Object.fromEntries(Object.entries(employee || {}).filter(([field]) =>
    !EMPLOYEE_SENSITIVE_FIELD_SET.has(field) || (role === "financeiro" && field === "pixHolder")));
};
// Leitura por ação liberada: só passa o que está na lista. Campo novo nasce
// oculto; descricaoOriginal, importStamp e chave repetem a descrição com CPF.
const maskDocumentNumbers = value => String(value ?? "")
  .replace(/\d(?:[./-]?\d){10,}/g, "***")
  .replace(/\d{3}[\s.]*\d{3}[\s.]*\d{3}[\s.-]*\d{2}(?!\d)/g, "***")
  .replace(/\d{2}[\s.]*\d{3}[\s.]*\d{3}[\s./-]*\d{4}[\s.-]*\d{2}(?!\d)/g, "***");
const pickFields = (item, fields, masked = []) => Object.fromEntries([...fields, ...masked]
  .filter(field => item?.[field] !== undefined)
  .map(field => [field, masked.includes(field) ? maskDocumentNumbers(item[field]) : item[field]]));
const pickList = (list, fields, masked) => Array.isArray(list) ? list.map(item => pickFields(item, fields, masked)) : [];
const sanitizeGrantedPayrollTitle = title => ({
  ...pickFields(title, [
    "id","employeeId","obraId","periodKey","closingId","competencia","periodoInicio","periodoFim","vencimento",
    "status","origem","version","waiveDelayDeduction","criadoEm","fechadoEm","fechadoPor",
    "fechadoFolhaEm","fechadoFolhaPor","fechadoFolhaPorId","holeriteAtualizadoEm","canceladoEm","canceladoPor",
  ], ["funcionarioNome"]),
  ...(Array.isArray(title?.rateiosPorObra) ? { rateiosPorObra: pickList(title.rateiosPorObra, ["obraId"]) } : {}),
});
const sanitizeGrantedThirdParty = item => ({
  ...pickFields(item, [
    "id","prestadorId","specialty","obraId","contractValue","weeklyRate","active","ativo","status","situacao",
    "startDate","endDate","tipoPessoa","tipoContrato","pagador","retISS","retINSS","retISSQuem","retINSSQuem",
    "version","createdAt","updatedAt","deletedAt",
  ], ["name"]),
  ...(Array.isArray(item?.documentos) ? { documentos: pickList(item.documentos, ["id","tipo","validade"]) } : {}),
  ...(Array.isArray(item?.etapas) ? { etapas: pickList(item.etapas, ["id","valor","ordem"], ["nome"]) } : {}),
});
const sanitizeGrantedTransaction = tx => ({
  ...pickFields(tx, [
    "id","extratoId","contaBancariaId","data","dataEfetivacao","valor","direcao","tipoOperacao","status","statusBancario",
    "valorConciliado","valorPendente","obraId","version","createdAt","updatedAt","statusAtualizadoEm","importReversal",
  ], ["descricao","obs","ignoradoMotivo"]),
  ...(Array.isArray(tx?.rateios) ? { rateios: pickList(tx.rateios,
    ["destino","destination","obraId","categoria","category","valor","value","competencia"]) } : {}),
  ...(tx?.vinculo ? { vinculo: pickFields(tx.vinculo, ["tipo","id"]) } : {}),
});
const sanitizeRescission = (rescission, role) => {
  if (role === "rh") return rescission;
  // empCPF é o único dado pessoal sensível gravado na rescisão
  // (src/domains/rh/rescission-commands.js). Financeiro precisa dos valores
  // (valorMensal, totalLiquido...) para o DRE/pagamento, não do CPF do
  // trabalhador, e nenhuma rotina de conciliação lê empCPF.
  // Achado da revisão de PR de 20/08/2026: a coluna "CPF" do Excel de
  // Rescisões em RelatorioMensal (LegacyApp.jsx, ~linha 9951-9952) lê
  // rc.empCPF direto de data.rescisoes - com este filtro, ela passa a
  // mostrar "-" para o papel financeiro em vez do CPF real. Não trava nada
  // (o `||"-"` do export já trata ausência). Comportamento confirmado com o
  // usuário em 20/08/2026: financeiro não deveria ver CPF de funcionário em
  // lugar nenhum, mesmo princípio do achado P0 original - "-" é o
  // comportamento correto, não um bug a corrigir.
  const { empCPF, ...safe } = rescission || {};
  return safe;
};
const hasObra = (item, allowed) => !allowed.size || [
  item?.obraId,item?.obra,item?.obraAtualId,item?.paraObraId,item?.deObraId,
  // E1.1: as duas pontas da transferência de material entre obras. Sem isso, o
  // engenheiro do destino não vê a saída e não consegue confirmar a chegada, e
  // o razão da tela descarta a transferência (precisa do par saída + chegada).
  item?.obraDestinoId,item?.obraOrigemId,
].some(value=>value!=null&&value!==""&&allowed.has(String(value)));
const filterByObra = (value, allowed) => Array.isArray(value) ? value.filter(item => hasObra(item, allowed)) : value;
const resolvedRecordObraId=(payload,employee,date,record)=>resolveEmployeeAttendanceObraId({
  data:payload,employee,date,record,
});
const employeeHasScopedAttendance=(payload,employee,allowedObras)=>{
  if(!allowedObras.size||hasObra(employee,allowedObras))return true;
  return Object.entries(payload?.attendance?.[employee?.id]||{}).some(([date,record])=>
    allowedObras.has(resolvedRecordObraId(payload,employee,date,record)));
};
const isRhLaborTransaction=(transaction,employees,titleIds)=>{
  if(Number(transaction?.valor||0)>=0)return false;
  if(transaction?.vinculo?.tipo==='funcionario')return employees.some(employee=>String(employee.id)===String(transaction.vinculo.id));
  if(transaction?.vinculo?.tipo==='tituloFolha')return titleIds.has(String(transaction.vinculo.id));
  const selectedEmployeeId=String(transaction?.recebedorMaoObra?.employeeId||"");
  if(selectedEmployeeId&&employees.some(employee=>String(employee.id)===selectedEmployeeId))return true;
  return Boolean(findRegisteredEmployeePix(transaction,employees))
    ||employees.some(employee=>hasEmployeePixNameEvidence(transaction,employee));
};

export const projectDataForUser = (payload = {}, user = {}) => {
  if(Object.hasOwn(payload,'budgetCompositionHistory')){
    const {budgetCompositionHistory:_history,...publicPayload}=payload;
    payload=publicPayload;
  }
  const hiddenSections=[
    ...(isD4Restricted(user,D4_ACTION.READ_MEASUREMENT)?['medicoes']:[]),
    ...(isD4Restricted(user,D4_ACTION.READ_INVOICE)?['notasFiscais']:[]),
  ];
  if(hiddenSections.length){
    payload={...payload};
    for(const section of hiddenSections)if(Object.hasOwn(payload,section))payload[section]=[];
  }
  const isAllowedMovementDocRow = item => {
    const movId = String(item?.movimentoId || "");
    const kind = String(item?.kind || "");
    const tipo = String(item?.tipo || "");
    if (isD4Restricted(user, D4_ACTION.READ_INVOICE) && (
      movId.startsWith("nota_fiscal:") || tipo === "nota_fiscal" || kind === "invoiceFile" || kind === "invoiceLink"
    )) return false;
    if (isD4Restricted(user, D4_ACTION.READ_MEASUREMENT) && (
      movId.startsWith("medicao:") || tipo === "medicao"
    )) return false;
    return true;
  };
  if (hiddenSections.length && Object.hasOwn(payload, "documentosMovimentacoes")) {
    payload = {
      ...payload,
      documentosMovimentacoes: (payload.documentosMovimentacoes || []).filter(isAllowedMovementDocRow),
    };
  }
  const hasGrantedMovementDoc = hasGrantedOperationalCommand(OPERATIONAL_COMMAND.MOVEMENT_DOCUMENT_REGISTERED, user);
  const canReadMovDocs = canReadMovementDocuments(user, hasGrantedMovementDoc);
  if(Object.hasOwn(payload,'reconciliationDocuments')){
    const {reconciliationDocuments,...rest}=payload;
    payload=canReadMovDocs?{...rest,
      reconciliationDocuments:(reconciliationDocuments||[]).filter(item=>canReadMovementDocument(user,item.kind,hasGrantedMovementDoc))}:rest;
  }
  const canReadTitles=['fin','conc'].some(tab=>canUseCompanyReceivables(user,tab));
  if(!canReadTitles&&Object.hasOwn(payload,'companyReceivables')){
    payload={...payload};
    delete payload.companyReceivables;
  }
  const canReadBank=canUseCompanyAccounting(user)&&podeAcessarAba(user,'dre_emp')&&podeAcessarAba(user,'conc');
  if(user.role==='admin'){
    if(canReadBank)return {...payload,dreOfxEvidence:verifiedOfxEvidence(payload)};
    if(canUseCompanyAccounting(user))return payload;
    const {accountingBases:_companyAccounting,...safe}=payload;return safe;
  }
  const allowedSections = new Set(ROLE_SECTIONS[user.role] || []);
  for (const section of requiredSectionsForGrantedCommands(user, tab => podeAcessarAba(user, tab))) {
    if (hiddenSections.includes(section)) continue;
    if (user.obraId && COMPANY_LEVEL_GRANTED_SECTIONS.has(section)) continue;
    allowedSections.add(section);
  }
  if(allowedSections.has('locacoesEquip'))for(const field of ['equipmentRentalCostFacts','rentalClientSites','rentalClientWorks','rentalExternalClients','rentalCompanyTransfer'])allowedSections.add(field);
  if(allowedSections.has('locacoesEquip'))allowedSections.add('rentalArchivedIds');
  if(user.role==='financeiro'&&!user.obraId&&podeAcessarAba(user,'equip_fin'))allowedSections.add('rentalHistoryConsultation');
  if(canReadTitles)allowedSections.add('companyReceivables');
  if(canReadMovDocs)allowedSections.add('reconciliationDocuments');
  // Suprimentos lança contratos de terceiros; os dados do prestador (inclusive bancários) só vão com a aba.
  if(user.role==='compras'&&podeAcessarAba(user,'terc'))allowedSections.add('terceirizados');
  if(user.role==='compras'&&podeAcessarAba(user,'dre')){
    allowedSections.add('outrasDesp');
    allowedSections.add('categoriasDesp');
  }
  if(user.role==='financeiro'&&!user.obraId&&podeAcessarAba(user,'conc'))for(const section of ['rentalInvoices','rentalInvoiceReceipts'])allowedSections.add(section);
  if(user.role==='financeiro'&&podeAcessarAba(user,'fin'))allowedSections.add('rentalInvoices');
  if(user.role==='financeiro'&&podeAcessarAba(user,'equip_fin'))allowedSections.add('rentalInvoices');
  if(podeAcessarAba(user,'plan')||podeAcessarAba(user,'fin'))for(const section of ['scheduleBaselines','planos','orcamentos','budgetBaselines'])allowedSections.add(section);
  if(user.role==='financeiro'&&podeAcessarAba(user,'fin'))allowedSections.add('rdos');
  if(user.role==='financeiro'&&podeAcessarAba(user,'fin'))for(const section of ['materiais','movEstoque','reservasEstoque'])allowedSections.add(section);
  // E1.1: a transferência entre obras é custo na DRE; sem movEstoque a DRE da tela diverge da do servidor.
  if(user.role==='financeiro'&&(podeAcessarAba(user,'dre')||podeAcessarAba(user,'dre_emp')))allowedSections.add('movEstoque');
  const allowedObras = new Set(user.obraId ? [String(user.obraId)] : []);
  const out = {};
  if(user.role==='financeiro'&&!user.obraId&&podeAcessarAba(user,'conc')){
    out.advances=(payload.advances||[]).map(({id,empId,date,amount,status})=>({id,empId,date,amount,status}));
    for(const field of ['rentalClientSites','rentalExternalClients'])if(payload[field])out[field]=payload[field].filter(site=>site.active!==false&&!site.deletedAt&&site.ativo!==false)
      .map(({id,label})=>({id,label}));
  }
  if(podeAcessarAba(user,'orc')){
    out.config={companyName:typeof payload.config?.companyName==='string'?payload.config.companyName:''};
  }
  if(user.role==='financeiro'&&!user.obraId&&podeAcessarAba(user,'conc')&&podeAcessarAba(user,'dre_emp')&&payload.config?.dreAnnualLayout){
    out.config={...out.config,dreAnnualLayout:payload.config.dreAnnualLayout};
  }
  if(canReadBank){
    out.dreOfxEvidence=verifiedOfxEvidence(payload);
    out.dreBankSource={
      contasBancarias:(payload.contasBancarias||[]).map(({id,nome,ativa})=>({id,nome,ativa})),
      fechamentosBancarios:(payload.fechamentosBancarios||[]).map(({contaBancariaId,dataInicio,dataFim,status,saldoInicialCentavos,creditosCentavos,debitosCentavos,saldoBancoCentavos,saldoCalculadoCentavos})=>({contaBancariaId,dataInicio,dataFim,status,saldoInicialCentavos,creditosCentavos,debitosCentavos,saldoBancoCentavos,saldoCalculadoCentavos})),
      extratos:(payload.extratos||[]).map(({id,status,contaBancariaId,importadoEm})=>({id,status,contaBancariaId,importadoEm})),
    };
  }
  // Quem importa o extrato por ação liberada escolhe a conta pelo nome; agência, número, titular e saldo não vão.
  if(!allowedSections.has('contasBancarias')&&!user.obraId&&podeAcessarAba(user,'conc')&&
    hasGrantedOperationalCommand(OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED,user)){
    out.contasBancarias=(payload.contasBancarias||[]).map(({id,nome,banco,tipo,ativa})=>({id,nome,banco,tipo,ativa}));
  }
  const hasGrantedContract=[...RECORD_COMMAND_TYPES].some(type=>hasGrantedOperationalCommand(type,user));
  if((user.role==='comercial'||hasGrantedContract)&&(podeAcessarAba(user,'com_deals')||podeAcessarAba(user,'com_contratos'))){
    out.commercialContractRecords=(payload.commercialContractRecords||[]).filter(r=>mayReadContractDocuments(r,payload,user,hasGrantedContract));
    if(payload.commercialContractCompany){const {history:_history,...company}=payload.commercialContractCompany;out.commercialContractCompany=company;}
  }
  if(canUseCompanyAccounting(user)&&podeAcessarAba(user,'fin'))out.accountingBases=payload.accountingBases||[];
  if(podeAcessarAba(user,"arquivos")){
    out.workFileCabinets=(payload.workFileCabinets||[]).filter(item=>!allowedObras.size||allowedObras.has(String(item.obraId))).map(item=>projectFileCabinet(item,user));
  }
  if(podeAcessarAba(user,"projetos")){
    out.engineeringProjects=(payload.engineeringProjects||[]).filter(project=>!allowedObras.size||allowedObras.has(String(project.obraId)));
  }
  const scopedEmployees=(payload.employees||[])
    .filter(item=>employeeHasScopedAttendance(payload,item,allowedObras));
  const rhEmployeeIds=new Set(scopedEmployees.map(item=>String(item.id)));
  const rhEmployeeTitles=(payload.titulosFolha||[]).filter(item=>rhEmployeeIds.has(String(item.employeeId)));
  const rhEmployeePayments=(payload.pagamentosFolha||[]).filter(item=>rhEmployeeIds.has(String(item.employeeId||item.funcionarioId)));
  const rhTitleInScope=title=>{
    if(!allowedObras.size)return true;
    // Preserve a ordem dos rateios: índices integram os IDs do razão.
    const allocations=(title.rateiosPorObra||[]).filter(item=>toCents(item.valor)>0);
    return allocations.length?allocations.every(item=>allowedObras.has(String(item.obraId))):allowedObras.has(String(title.obraId));
  };
  const rhTitles=rhEmployeeTitles.filter(rhTitleInScope);
  const rhTitleIds=new Set(rhTitles.map(title=>String(title.id)));
  const rhPayments=rhEmployeePayments.filter(item=>!allowedObras.size||allowedObras.has(String(item.obraId)));
  const rhSourceIds=new Set([...rhTitles,...rhPayments].map(item=>String(item.id)));
  const rhCashLinks=user.role==='rh'?(payload.reconciliationLinks||[]).filter(link=>link.kind===CASH_ALLOCATION_KIND&&link.sourceType==='pagamento_folha'&&rhSourceIds.has(String(link.sourceId))):[];
  const rhTransactionIds=user.role==="rh"
    ?new Set([...(payload.transacoes||[]).filter(item=>(!allowedObras.size||(item.status==='pendente'&&allowedObras.has(String(item.obraId))))&&isRhLaborTransaction(item,scopedEmployees,rhTitleIds)).map(item=>String(item.id)),
      ...rhPayments.map(item=>String(item.transacaoId||'')),...rhTitles.flatMap(item=>(item.liquidacoes||[]).map(payment=>String(payment.transacaoId||''))),
      ...rhCashLinks.map(link=>String(link.transactionId))].filter(Boolean))
    :null;
  if(rhTransactionIds){
    for(const transaction of payload.transacoes||[]){
      if(transaction.vinculo?.tipo==='estorno'&&rhTransactionIds.has(String(transaction.vinculo.id)))rhTransactionIds.add(String(transaction.id));
    }
    // Apenas associações de folha dos funcionários no escopo, sem auditoria
    // livre nem vínculos de fornecedores/receitas de outros módulos.
    out.reconciliationLinks=rhCashLinks.map(({id,kind,eventId,transactionId,amountCents,status,obraId,sourceType,sourceId,sourceSubId})=>({id,kind,eventId,transactionId,amountCents,status,obraId,sourceType,sourceId,sourceSubId}));
    out.employeeBankReceiptLimitedIds=[...new Set([
      ...rhEmployeeTitles.filter(item=>!rhTitleInScope(item)).map(item=>String(item.employeeId)),
      ...rhEmployeePayments.filter(item=>allowedObras.size&&!allowedObras.has(String(item.obraId))).map(item=>String(item.employeeId||item.funcionarioId)),
    ])];
  }

  // Apenas o perfil atual traz preferências de acesso; hashes, e-mails de
  // terceiros e identificadores de autenticação nunca atravessam a API.
  out.usuarios = (payload.usuarios || [])
    .filter(item => item.id === user.id || !allowedObras.size || String(item.obraId || "") === String(user.obraId))
    .map(item => sanitizeUser(item, item.id === user.id));

  // Calendário compartilhado: visível para todos os papéis, sem recorte por
  // obra (aniversários, reuniões gerais e avisos são de interesse de todos).
  out.eventosEmpresa = payload.eventosEmpresa || [];

  for (const key of allowedSections) {
    const value = payload[key];
    if (value === undefined) continue;
    if (key === "obras") { out.obras = (value || []).filter(item => hasObra({ obraId:item.id }, allowedObras)).map(sanitizeObra); continue; }
    if (key === "rentalArchivedIds") {
      if (!allowedObras.size) { out.rentalArchivedIds = value; continue; }
      const visibleIds = new Set(filterByObra(payload.locacoesEquip, allowedObras).map(row => row.id));
      out.rentalArchivedIds = (value || []).filter(id => visibleIds.has(id));
      continue;
    }
    if(key==='rentalInvoices'){
      const invoices=(value||[]).filter(invoice=>!allowedObras.size||allowedObras.has(String(invoice.workId||'')));
      const full=podeAcessarAba(user,'equip_fin')||(!allowedObras.size&&podeAcessarAba(user,'conc'));
      out.rentalInvoices=full?invoices:invoices.map(({
        id,workId,workName,number,competence,status,monthlyClose,billingCustomer,issueDate,dueDate,paidAt,
        netAmountCents,openAmountCents,receivedAmountCents,discountAmountCents,discountRevisions,
      })=>({id,workId,workName,number,competence,status,monthlyClose,billingCustomer,issueDate,dueDate,paidAt,
        netAmountCents,openAmountCents,receivedAmountCents,discountAmountCents,
        discountRevisions:discountRevisions?.map(({at,discountCents})=>({at,discountCents})),
      }));
      continue;
    }
    // Catálogo comum permite resolver código e unidade também fora de compras/engenharia.
    if(key==='materiais'&&!['compras','engenheiro','engenheiro_auditor'].includes(user.role)){
      out.materiais=(value||[]).map(({id,codigo,descricao,unidade,precoMedio,ativo,deletedAt,status})=>({id,codigo,descricao,unidade,precoMedio,ativo,deletedAt,status}));continue;
    }
    if(key==='rdos'&&!['engenheiro','engenheiro_auditor'].includes(user.role)){out.rdos=filterByObra(value,allowedObras).map(({id,obraId,data,status,version,productionVersion,revisaoEngenheiro,servicos})=>({id,obraId,data,status,version,productionVersion,
      // Texto livre de obra fica com engenharia e admin (decisão de 03/11/2026).
      revisaoEngenheiro:revisaoEngenheiro&&(({observacao:_texto,...resto})=>resto)(revisaoEngenheiro),
      servicos:(servicos||[]).map(({obs:_texto,...resto})=>resto)}));continue;}
    if (key === "employees") {
      out.employees=(value||[])
        .filter(item=>employeeHasScopedAttendance(payload,item,allowedObras))
        .map(item=>sanitizeEmployee(item,user.role));
      continue;
    }
    if (key === "categoriasDesp") {
      out.categoriasDesp = value; // Catálogo compartilhado, sem dados ou escopo de obra.
      continue;
    }
    if (key === "attendance") {
      const employeesById=new Map((payload.employees||[]).map(item=>[String(item.id),item]));
      out.attendance = Object.fromEntries(Object.entries(value || {}).flatMap(([employeeId,days])=>{
        const employee=employeesById.get(String(employeeId));
        if(!employee)return [];
        const scopedDays=Object.fromEntries(Object.entries(days||{}).flatMap(([date,record])=>{
          const obraId=resolvedRecordObraId(payload,employee,date,record);
          if(allowedObras.size&&!allowedObras.has(obraId))return [];
          const inferred=record&&typeof record==="object"&&!record.obraId&&!record.obra;
          const projectedRecord=record&&typeof record==="object"
            ?{...record,obraId,...(inferred?{obraIdInferred:true}:{})}
            :record;
          return [[date,projectedRecord]];
        }));
        return Object.keys(scopedDays).length?[[employeeId,scopedDays]]:[];
      }));
      continue;
    }
    if(key==="attendanceLocks"){
      out.attendanceLocks=Object.fromEntries(Object.entries(value||{}).filter(([,lock])=>hasObra(lock,allowedObras)));
      continue;
    }
    if(key==='titulosFolha'){
      const scoped=user.role==='rh'?rhTitles:(value||[]).filter(rhTitleInScope);
      out.titulosFolha=['rh','financeiro'].includes(user.role)?scoped:scoped.map(sanitizeGrantedPayrollTitle);
      continue;
    }
    if(key==='terceirizados'){
      const nativeThirdParty=['rh','financeiro','engenheiro','engenheiro_auditor'].includes(user.role)
        ||(user.role==='compras'&&podeAcessarAba(user,'terc'));
      const scoped=filterByObra(value,allowedObras);
      out.terceirizados=nativeThirdParty?scoped:scoped.map(sanitizeGrantedThirdParty);
      continue;
    }
    if(key==='transacoes'&&!['financeiro','rh'].includes(user.role)){
      out.transacoes=filterByObra(value,allowedObras).map(sanitizeGrantedTransaction);
      continue;
    }
    if(user.role==='rh'&&key==='pagamentosFolha'){out.pagamentosFolha=rhPayments;continue;}
    if(key==='documentosMovimentacoes'){
      if(user.role!=='financeiro'&&!canReadMovDocs)continue;
      out.documentosMovimentacoes=filterByObra(value,allowedObras).filter(isAllowedMovementDocRow);
      continue;
    }
    if(key==="rescisoes"){
      out.rescisoes=filterByObra(value,allowedObras).map(item=>sanitizeRescission(item,user.role));
      continue;
    }
    if(user.role==="rh"&&key==="transacoes"){
      out.transacoes=(value||[]).filter(item=>rhTransactionIds.has(String(item.id)));
      continue;
    }
    if(user.role==="rh"&&key==="historicoConc"){
      out.historicoConc=(value||[]).filter(item=>rhTransactionIds.has(String(item.transacaoId)));
      continue;
    }
    if(user.role==="rh"&&key==="reconciliationCommandLog"){
      out.reconciliationCommandLog=(value||[]).filter(item=>rhTransactionIds.has(String(item.transactionId)));
      continue;
    }
    if (key === "comercial") {
      if(user.obraId){
        const clientIds=new Set((payload.obras||[]).filter(w=>String(w.id)===String(user.obraId)).map(w=>w.clienteId).filter(Boolean));
        const clients=(value?.clientes||[]).filter(c=>clientIds.has(c.id));
        const leadIds=new Set(clients.map(c=>c.leadId).filter(Boolean));
        out.comercial={...value,clientes:clients,propostas:(value?.propostas||[]).filter(p=>leadIds.has(p.leadId))};
        for(const [name,rows] of Object.entries(out.comercial))if(Array.isArray(rows)&&!['clientes','propostas'].includes(name))out.comercial[name]=rows.filter(r=>hasObra(r,allowedObras));
        continue;
      }
      out.comercial = Object.fromEntries(Object.entries(value || {}).map(([name, records]) => [name, Array.isArray(records)
        ? records.filter(record => !record.responsavelId || record.responsavelId === user.id || hasObra(record, allowedObras)) : records]));
      continue;
    }
    out[key] = filterByObra(value, allowedObras);
  }
  // Recovery needs proof of this user's own confirmed edit after a lost response.
  // Return only opaque receipt fields for a record still visible in the current scope.
  if(user.role==='financeiro'&&podeAcessarAba(user,'fin')){
    const asOf=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bahia'}).format(new Date());
    out.financePayrollEstimate={asOf,rows:provisionalPayroll(payload,asOf).filter(row=>!allowedObras.size||allowedObras.has(String(row.obraId)))};
    const expenseIds=new Set((out.outrasDesp||[]).map(row=>String(row.id)));
    const invoiceIds=new Set((out.notasFiscais||[]).map(row=>String(row.id)));
    const originIds=new Set([['pedidos','cmp'],['medicoes','medicoes'],['outrasDesp','dre'],['despesasEmpresa','dre_emp']].flatMap(([key,tab])=>podeAcessarAba(user,tab)?(out[key]||[]).map(row=>String(row.id)):[]));
    out.operationalCommandReceipts=(payload.operationalCommandReceipts||[]).filter(receipt=>receipt.actorId===user.id&&(
      receipt.type==='DESPESA_OBRA_VENCIMENTO_DEFINIDO'&&expenseIds.has(String(receipt.entityId))||
      receipt.type==='NOTA_FISCAL_SALVA'&&invoiceIds.has(String(receipt.entityId))||receipt.type==='ORIGEM_FECHAMENTO_CORRIGIDA'&&originIds.has(String(receipt.entityId))
    )).map(({idempotencyKey,type,entityId,appliedAt,actorId})=>({idempotencyKey,type,entityId,appliedAt,actorId}));
  }
  return out;
};

export const publicUser = user => ({
  id:user.id, nome:user.nome, role:user.role, email:user.email || "", obraId:user.obraId || "",
  ...(user.financeAccess===true ? {financeAccess:true}:{}),
  accessTabs:Array.isArray(user.accessTabs)
    ? user.accessTabs.filter(tab=>user.role!=="engenheiro_auditor"||!["ponto","ponto_geral"].includes(tab))
    : null,
  ...(user.d4ActionRestrictions ? {d4ActionRestrictions:d4RestrictionsFor(user)} : {}),
  ...(user.grantedCommands ? {grantedCommands:normalizeGrantedCommands(user.grantedCommands, VALID_GRANTED_COMMANDS)} : {}),
});
