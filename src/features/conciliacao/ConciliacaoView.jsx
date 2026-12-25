import {WorkspaceCommandBar} from '../../design-system/patterns/WorkspaceCommandBar.jsx';
import {WorkspaceFilters} from '../../design-system/patterns/WorkspaceNavigation.jsx';
import {isDateInClosedPeriod} from "../../domains/financeiro/workflows.js";
import {canReadMovementDocuments,movementDocumentTransaction} from '../../domains/conciliacao/movement-documents.js';
import { contar, contarDecimal } from "../../design-system/copy.js";
import {Input as FilterInput} from '../../design-system/primitives/Input.jsx';
import {SelectControl} from '../../design-system/primitives/Select.jsx';
import {eligiblePayrollAdvancesForDebit} from '../../domains/rh/advance-commands.js';
import {Select as FilterSelect} from '../../design-system/primitives/Select.jsx';
import {Dialog} from '../../design-system/primitives/Dialog.jsx';
import {Checkbox} from '../../design-system/primitives/Checkbox.jsx';
import {Badge as SemanticBadge} from '../../design-system/primitives/Badge.jsx';
import BankImportPreview from "../financeiro/BankImportPreview.jsx";
import {readStatementSheet} from "../../domains/conciliacao/statement-xlsx.js";
import {readStatementCsv} from "../../domains/conciliacao/statement-csv.js";
import {activeCompany} from "../../lib/company-scope.js";
import {useHelpTopic} from "../help/HelpContext.jsx";
import InterMrcStatement from "./InterMrcStatement.jsx";
import InterStatementDialog from "./InterStatementDialog.jsx";
import { hasGrantedCommand } from "../../domains/administracao/granted-commands.js";
import { DreReconciliationMirror } from "../financeiro/DreReconciliationManager.jsx";
import {hasOpenRentalInvoice,rentalInvoiceOpenCents} from '../../domains/equipamentos/rental-invoices.js';
import BankImportReversal from './BankImportReversal.jsx';
import BankStatementLink from './BankStatementLink.jsx';
import BankAccountCleanup from './BankAccountCleanup.jsx';
import {FormSection} from '../../design-system/patterns/FormSection.jsx';
import {TaskDisclosure} from '../../design-system/patterns/TaskDisclosure.jsx';
import "../financeiro/record-continuity.css";
import {useWorkflow} from '../workflow/WorkflowNavigation.jsx';
import {podeAcessarAba} from '../../domains/administracao/abas-acesso.js';
import {isD4BankUnlinkRestricted} from '../../domains/administracao/d4-action-restrictions.js';
import {useWorkspaceState,useWorkspaceScroll} from '../workflow/workspace-session.jsx';
import {validBankDate} from "../../domains/conciliacao/import-preview.js";
import {reconciliationDivergences,divergenceLabels} from "../../domains/conciliacao/divergence-queues.js";
import {companyExpenseDuplicateImpact,inspectCompanyExpenseDuplicates} from '../../domains/conciliacao/company-expense-duplicates.js';
// ===================================================================
// ConciliacaoView — tela de Conciliação extraída de LegacyApp.jsx
//
// Extraído verbatim (mesmo corpo, mesma lógica) de src/LegacyApp.jsx em
// 2026-08-16, seguindo o mesmo padrão de Terceiros e Orçamento. Mesma
// camada de dados, sem nova migration/RLS. Ver
// docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md, item #2 da fila de extração.
//
// Vive em src/features/ (não em src/domains/conciliacao/components/) de
// propósito: vite.config.mjs agrupa tudo sob /src/domains/conciliacao/ no
// chunk manual "financial-domain", que já é carregado eager porque
// Financeiro/DRE ainda não foram extraídos de LegacyApp.jsx. Colocar um
// componente lazy ali dentro criava um ciclo (financial-domain eager
// precisando deste arquivo, que por sua vez importa de volta do
// LegacyApp.jsx) e o Rollup respondia fundindo o monólito inteiro nesse
// chunk.
//
// src/features/suprimentos/MarcosCurvaASuprimentos foi checado na Onda 7
// (26/08/2026, unificação de convenção de pastas) e NÃO tinha o mesmo
// problema - zero import de volta para LegacyApp.jsx, e "suprimentos" nem
// está na lista de domínios agrupados em "financial-domain" - por isso foi
// movido para src/domains/suprimentos/components/. Esta tela continua
// aqui porque ela sim importa de LegacyApp.jsx e conciliacao sim está
// nessa lista.
// ===================================================================

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {canUseCompanyReceivables,openCompanyReceivables} from '../../domains/financeiro/company-receivables.js';
import {D4_ACTION,isD4Restricted} from '../../domains/administracao/d4-action-restrictions.js';
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { LoadingState, Badge, Btn, Ic, Inp, Modal, PageHero, Sel, TabRow } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { XLSX, carregarXLSX } from "../../legacy/files.js";
import { fmt, fmtDateFull, today, uid } from "../../legacy/format.js";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { semAcentoConc, chaveTransacao, somaRateios, sugerirRateio, diasEntre, sugerirMedicoes, sugerirPagamentoMaoObra, periodoPontoDaTransacao } from "../../domains/conciliacao/legacy-suggestions.js";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import {
  calcConciliacao,
  totalRecebidoMedicao,
  paraCentavos, deCentavos, igualCentavos,
  criarIndicesFinanceiros,
  recebidoEntradaContrato,
  gerarCandidatosConciliacao, FAIXA_CONFIANCA,
  criarRegistroIdentidades, analisarMovimentoConciliacao, resumoQuinzenaConciliacao,
  comandoConciliacaoAutomatica,
  podeOperarConciliacao, podeOperarConciliacaoTrabalhista, podeDesfazerConciliacao,
  podeReabrirFechamento, podeArquivarExtrato, podeFecharPeriodo, podeCriarRegra,
  hashArquivo, parseOFX,
  possiveisDuplicidades, textoAvisoDuplicidade,
} from "../../domains/conciliacao/index.js";
import { createExactPixLaborCandidate, findRegisteredEmployeePix, hasEmployeePixNameEvidence, isExactPixLaborMatch } from "../../domains/conciliacao/pix-card";
import { criarFilaAutomatica } from "../../domains/conciliacao/automation.js";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { conciliarInterMrc, confirmarCorrespondenciaInter, importarMovimentoInter, executarComandoConciliacao } from "../../api";
import { activeCashAllocations, reconciliationHold } from "../../domains/conciliacao/cash-allocations.js";
import { EXISTING_MEASUREMENT_RECEIPT, needsMeasurementReceiptReview } from "../../domains/financeiro/client-measurement-bank.js";
import { reconciliationCategories, findReconciliationCategory, normalizeCategorySearch } from "../../domains/conciliacao/categories.js";
import ReconciliationReview from "./ReconciliationReview.jsx";
import { Button } from "../../components/ui/button";
import { accountReviewSummary, reconciliationHistoryDetails } from "./review-context.js";
import CategoryCombobox from "./CategoryCombobox.jsx";
import ReconciliationEditDialog from './ReconciliationEditDialog.jsx';
import ReconciliationDuplicateDialog from './ReconciliationDuplicateDialog.jsx';
import RentalReceiptDialog from './RentalReceiptDialog.jsx';
import RentalCollectionDialog from './RentalCollectionDialog.jsx';
import RentalBatchReversalDialog from './RentalBatchReversalDialog.jsx';
import {existingRentalCredit} from '../../domains/conciliacao/rental-collection.js';
import {reconciliationEditableEntries} from '../../domains/conciliacao/classification-edit.js';
import { confirmedClassificationContext } from "./classification-context.js";

const toneFaixa = {
  [FAIXA_CONFIANCA.FORTE]: "success",
  [FAIXA_CONFIANCA.CONFIRMAR]: "info",
  [FAIXA_CONFIANCA.LISTA]: "warning",
};

const OperationalPilot = lazy(()=>import("../pilot/OperationalPilot.jsx"));

const movementDirection = transaction => Number(transaction?.valor) > 0 ? "entrada" : "saida";
const allocationCategory = item => item.category || item.categoria || "";
const allocationDestination = item => item.destination || item.destino || "empresa";
const allocationValue = item => Number(item.value ?? item.valor ?? 0);
const categoryForCandidate = item => {
  const category = item?.categoria || item?.metadados?.categoria || "";
  return ["faturamento", "recebimento_avulso"].includes(category) ? "receita" : category;
};
const effectLabels = {
  cost: "Custo ou despesa no DRE por competência",
  revenue: "Nova receita no DRE por competência",
  unallocated: "Recebimento em caixa · sem nova receita no DRE",
  funding: "Aporte em caixa · sem efeito no resultado do DRE",
  loan: "Empréstimo em caixa · sem efeito no resultado do DRE",
};

const MovementDocumentsDialog=lazy(()=>import('./MovementDocumentsDialog.jsx'));

export default function Conciliacao({ data, update, showToast, currentUser, dispatchCommand=null }) {
  const { formGrid } = useBreakpoint();
  const {intent,navigate}=useWorkflow();
  const rentalInvoiceFromFinance=intent?.tabId==='conc'&&intent.action==='reconcile-rental-invoice'
    ?(data.rentalInvoices||[]).find(invoice=>invoice.id===intent.record?.invoiceId&&invoice.monthlyClose&&hasOpenRentalInvoice(invoice)):null;
  const useView=(key,initial)=>useWorkspaceState('conc',key,initial);
  useWorkspaceScroll('conc');
  const [bankOrigin,setBankOrigin]=useView('bankOrigin',null);
  const [reviewId,setReviewId]=useState("");
  const [editClassificationId,setEditClassificationId]=useState('');
  const [movementDocumentsId,setMovementDocumentsId]=useState('');
  const movementDocsAllowed=canReadMovementDocuments(currentUser);
  const [duplicateReviewContext,setDuplicateReviewContext]=useState(null);
  const [comparedDuplicateKey,setComparedDuplicateKey]=useState('');
  const [reviewedDuplicateKey,setReviewedDuplicateKey]=useState('');
  const [rentalReceiptId,setRentalReceiptId]=useState('');
  const [rentalCollectionId,setRentalCollectionId]=useState('');
  const [batchReversal,setBatchReversal]=useState(null);
  const reversalTrigger=useRef(null);
  const [pilotOpen,setPilotOpen]=useState(false);
  const [pilotNotes,setPilotNotes]=useState({});
  const [reviewSaving,setReviewSaving]=useState(false);
  const [reviewNotice,setReviewNotice]=useState("");
  const reviewAdvance=useRef(null);
  const reviewPanelRef=useRef(null);
  const importFileRef=useRef(null);
  useEffect(()=>{const panel=reviewPanelRef.current;if(panel){panel.scrollTop=0;panel.querySelector("h2")?.focus({preventScroll:true});}},[reviewId]);
  const [accountFilter,setAccountFilter]=useView('accountFilter',"");
  const [divergence,setDivergence]=useView('divergence',"all");
  const accountsReview=useMemo(()=>accountReviewSummary(data),[data]);
  const [aba,        setAba]        = useView('aba',"pendentes");  // pendentes|conciliadas|ignoradas|extratos|historico
  const filaPendente = ["pendentes", "identificados"].includes(aba);
  const [automacaoAtiva, setAutomacaoAtiva] = useState(()=>!data.localCompanySimulation?.enabled&&!bankOrigin&&intent?.action!=='review-financial-origin');
  const [falhasAutomaticas, setFalhasAutomaticas] = useState({});
  const tentativasAutomaticas = useRef(new Set());
  const execucaoConcRef = useRef(false);
  const [importando, setImportando] = useState(false);
  const [importPreview,setImportPreview]=useState(null);
  const [interStatementOpen,setInterStatementOpen]=useState(false);
  const [reversalId,setReversalId]=useState(null);
  const [statementLinkId,setStatementLinkId]=useState(null);
  const [cleanupScope,setCleanupScope]=useState(null);
  const [confirmingImport,setConfirmingImport]=useState(false);
  const [apropModal, setApropModal] = useState(null);   // transação em apropriação
  const [rateios,    setRateios]    = useState([]);
  const [criarRegra, setCriarRegra] = useState(false);
  const [padraoRegra,setPadraoRegra]= useState("");
  const [medAlvo,    setMedAlvo]    = useState(null);   // medição que a entrada vai quitar
  const [buscaConc,setBuscaConc]=useView('query',"");
  const [tipoMovimento,setTipoMovimento]=useView('direction',"todos");
  const [filtroCategoria,setFiltroCategoria]=useView('category',"");
  const financialIntentHandled=useRef(null);
  useEffect(()=>{
    if(intent?.tabId!=='conc'||intent.action!=='review-financial-origin'||financialIntentHandled.current===intent.sequence||!['admin','financeiro','rh'].includes(currentUser?.role)||!podeAcessarAba(currentUser,'conc'))return;
    financialIntentHandled.current=intent.sequence;
    const origin=intent.record||{},ids=(origin.transactionIds||[]).map(String);
    const scopedPeriod=Boolean(origin.start&&origin.end);
    const archived=new Set((data.dreBankSource?.extratos||data.extratos||[]).filter(item=>item.status==='arquivado').map(item=>String(item.id)));
    const transactions=(data.transacoes||[]).filter(t=>(scopedPeriod
      ?String(t.contaBancariaId||'unassigned')===String(origin.accountId)&&t.data>=origin.start&&t.data<=origin.end
        &&(!origin.statementId||String(t.extratoId)===origin.statementId)&&!t.importReversal&&!archived.has(String(t.extratoId))
      :ids.includes(String(t.id)))&&!t.deletedAt&&t.ativo!==false);
    setAutomacaoAtiva(false);setBankOrigin({...origin,transactionIds:ids,unavailable:ids.length-transactions.length});
    setAccountFilter(String(origin.accountId||''));setBuscaConc('');setTipoMovimento(origin.companyReceivableId?'entradas':'todos');setFiltroCategoria('');setDivergence('all');
    setAba(transactions.length&&transactions.every(t=>t.status==='conciliado')?'conciliadas':transactions.length&&transactions.every(t=>t.status==='ignorado')?'ignoradas':'pendentes');
    setReviewId(scopedPeriod?'':transactions.find(t=>['pendente','parcial'].includes(t.status))?.id||'');
  },[intent?.sequence]);
  const [competenciaApropriacao,setCompetenciaApropriacao]=useState("");
  const [selecionadas,setSelecionadas]=useState([]);
  const [limiteVisivel,setLimiteVisivel]=useState(30);
  const [acoesTransacaoAberta,setAcoesTransacaoAberta]=useState("");
  const [ignorarModal,setIgnorarModal]=useState(null);
  // O botão do menu "⋯" some quando o menu fecha: o foco volta ao resumo do menu, que continua visível.
  const ignorarRetorno=useRef(null);
  // Motor de candidatos (Fila inteligente)
  const [candidatoModal,setCandidatoModal]=useState(null);   // { trId, idx }
  const [pagamentoForm,setPagamentoForm]=useState({valor:"",data:""});
  const [recebedorMaoObraId,setRecebedorMaoObraId]=useState("");
  const [payrollAdvanceId,setPayrollAdvanceId]=useState("");
  const [detalhesPix,setDetalhesPix]=useState(false);
  const [pixAutoPreparadoId,setPixAutoPreparadoId]=useState("");
  const [entradaModal,setEntradaModal]=useState(null);        // { trId }
  const [entradaForm,setEntradaForm]=useState({tipo:"medicao",contratoId:"",medicaoId:"",obraId:"",categoria:"aporte_cliente",descricao:"",novaParcela:false,novaParcelaDescricao:"",novaParcelaCompetencia:"",novaParcelaValor:""});
  const [transferModal,setTransferModal]=useState(null);     // { trId }
  const [estornoModal,setEstornoModal]=useState(null);       // { trId }
  // Revisão e confirmação em lote das transações "pronta" (score máximo,
  // sem bloqueio) - achado de 25/08/2026 (ver
  // docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): o motor de candidatos já
  // classificava a fila e ordenava "pronta" primeiro, mas a confirmação
  // sempre exigia abrir cada transação, uma por vez. O usuário pediu
  // automação com checagem humana final - esta tela é essa checagem final,
  // só que revisando o lote inteiro de uma vez em vez de N cliques.
  const [loteProntoModal,setLoteProntoModal]=useState(null); // {excluidas:Set<transacaoId>}
  const [confirmandoLote,setConfirmandoLote]=useState(false);
  const [mostrarArquivados,setMostrarArquivados]=useState(false);
  // Cadastro de contas bancárias
  const [contaBancariaModal,setContaBancariaModal]=useState(null); // {} novo | conta existente
  const [contaBancariaImport,setContaBancariaImport]=useState("");
  // Regras de auto-classificação
  const [regraModal,setRegraModal]=useState(null);
  // Fechamento bancário
  const [fecharModal,setFecharModal]=useState(null);
  const [conciliando,setConciliando]=useState(false);
  const [transacaoCommandPending,setTransacaoCommandPending]=useState(false);
  const transacaoCommandPendingRef=useRef(false);

  const podeOperarConc=podeOperarConciliacao(currentUser?.role);
  const podeConsultarInter=!currentUser?.obraId&&(podeOperarConc||hasGrantedCommand(currentUser,OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED));
  const podeVincularLocacao=["admin","financeiro"].includes(currentUser?.role)&&!currentUser?.obraId;
  const abrirVinculoLocacao=tr=>{
    setApropModal(null);
    setEntradaModal(null);
    setRentalReceiptId(tr.id);
  };
  const canLinkStatement=currentUser?.role==="admin"&&!currentUser.obraId;
  const unassignedStatements=(data.extratos||[]).filter(row=>!row.contaBancariaId&&row.status==="ativo"&&/\.(ofx|qfx)$/i.test(row.arquivo||"")&&!row.importReversals?.length);
  const statementToLink=unassignedStatements.find(row=>row.id===statementLinkId);
  const podeOperarConcTrabalhista=podeOperarConciliacaoTrabalhista(currentUser?.role);
  const [interOpen,setInterOpen]=useState(false);
  const interAvailable=activeCompany()==="mrc" && currentUser && !currentUser.obraId &&
    ["admin","financeiro"].includes(currentUser.role) && podeAcessarAba(currentUser,"conc") && !data.localCompanySimulation?.enabled;
  useHelpTopic("conc",interAvailable?"conc_inter":"conc",1);
  const [interSyncing,setInterSyncing]=useState(false);
  const [interSaving,setInterSaving]=useState(false);
  const interSyncRef=useRef(false);
  const interSaveRef=useRef(false);
  const [interReport,setInterReport]=useState(null);
  const modoConciliacaoRh=currentUser?.role==="rh";
  const podeElevado=podeDesfazerConciliacao(currentUser?.role);

  const calc = useMemo(() => calcConciliacao(data), [data.transacoes]);

  // Índices do motor de candidatos - montados uma vez por mudança relevante
  // dos dados, nunca recalculados a cada linha da tabela.
  const indicesFinanceiros = useMemo(() => criarIndicesFinanceiros(data), [
    data.notasFiscais, data.pedidos, data.medicoes, data.medicoesTerc,
    data.terceirizados, data.employees, data.caixaObra, data.transacoes,
    data.titulosFolha, data.pagamentosFolha, data.fornecedores, data.clientes,
    data.comercial, data.obras, data.outrasDesp, data.despesasEmpresa,
    data.payments, data.pagsTerceiros, data.reconciliationLinks,
    data.contasBancarias, data.proprietariosEquip,
  ]);
  const registroIdentidades=useMemo(()=>criarRegistroIdentidades(data),[
    data.contasBancarias,data.employees,data.terceirizados,data.fornecedores,
    data.proprietariosEquip,data.clientes,data.comercial,
  ]);
  // Este mapa é a fonte da classificação operacional da fila. O cartão PIX
  // continua sendo apenas uma visualização especializada da mesma decisão.
  const analisesPorTransacao=useMemo(()=>new Map((data.transacoes||[]).map(tr=>[
    tr.id,analisarMovimentoConciliacao(tr,data,{indices:indicesFinanceiros,registry:registroIdentidades}),
  ])),[data,indicesFinanceiros,registroIdentidades]);
  const filaAutomatica = useMemo(() => criarFilaAutomatica(data, analisesPorTransacao), [data, analisesPorTransacao]);
  const automacaoPorTransacao = useMemo(() => new Map(filaAutomatica.map(row => [row.tr.id, row])), [filaAutomatica]);
  const identificados = filaAutomatica.filter(row => row.automatica && !falhasAutomaticas[row.tr.id]);
  const revisar = filaAutomatica.filter(row => !row.automatica || falhasAutomaticas[row.tr.id]);
  const parciais = (data.transacoes || []).filter(tr => tr.status === "parcial" && !(data.extratos || []).some(e => String(e.id) === String(tr.extratoId) && e.status === "arquivado"));
  const automaticasConcluidas = (data.transacoes || []).filter(tr => tr.status === "conciliado" && tr.automacaoConciliacao && !(data.extratos || []).some(e => e.id === tr.extratoId && e.status === "arquivado"));
  // elegivelLote (calculado pelo motor, engine.js) cobre "pronta" e o
  // subconjunto de "revisar" sem ambiguidade real com uma segunda candidata
  // - ampliado em 25/08/2026 (pedido do usuário) além de só "pronta"
  // original. "investigar", e o restante de "revisar" que tem uma segunda
  // candidata próxima, continuam exigindo abrir a transação individualmente.
  const transacoesElegiveisLote=useMemo(()=>{
    const extratosArquivados=new Set((data.extratos||[]).filter(e=>e.status==="arquivado").map(e=>String(e.id)));
    return (data.transacoes||[])
      .filter(tr=>tr.status==="pendente"&&!reconciliationHold(tr)&&!extratosArquivados.has(String(tr.extratoId||"")))
      .map(tr=>({tr,analise:analisesPorTransacao.get(tr.id)}))
      .filter(({tr,analise})=>analise?.elegivelLote===true && (!automacaoPorTransacao.get(tr.id)?.automatica || falhasAutomaticas[tr.id]));
  },[data.transacoes,data.extratos,analisesPorTransacao,automacaoPorTransacao,falhasAutomaticas]);
  const periodoQuinzenaConc=useMemo(()=>periodoPontoDaTransacao(today()),[]);
  const resumoQuinzena=useMemo(()=>resumoQuinzenaConciliacao(data,{
    inicio:periodoQuinzenaConc.days[0]||"",fim:periodoQuinzenaConc.days.at(-1)||"",
  }),[data,periodoQuinzenaConc]);
  const rejeitadasSet = useMemo(() => new Set(
    (data.rejeicoesConc||[]).map(r=>`${r.transacaoId}:${r.candidatoTipo}:${r.candidatoId}`)
  ), [data.rejeicoesConc]);

  const categoriasFila=useMemo(()=>{
    const directions=tipoMovimento==="entradas"?["entrada"]:tipoMovimento==="saidas"?["saida"]:["entrada","saida"];
    const unique=new Map();
    directions.forEach(direction=>["obra","empresa"].forEach(destination=>{
      reconciliationCategories(data,{direction,destination}).forEach(category=>{
        if(!unique.has(category.id))unique.set(category.id,category);
      });
    }));
    return [...unique.values()];
  },[data,tipoMovimento]);

  const transacoes = useMemo(() => {
    const extratosArquivados = new Set((data.dreBankSource?.extratos || data.extratos || []).filter(e => e.status === "arquivado").map(e => String(e.id)));
    const t = (data.transacoes || []).filter(item => !item.importReversal&&!extratosArquivados.has(String(item.extratoId || "")));
    const ordem={pronta:0,revisar:1,investigar:2,sem_correspondencia:3,bloqueada:4};
    t.sort((a,b) => {
      if(filaPendente&&a.status==="pendente"&&b.status==="pendente"){
        const aAnalise=analisesPorTransacao.get(a.id),bAnalise=analisesPorTransacao.get(b.id);
        const diff=(ordem[aAnalise?.classificacaoOperacional]??9)-(ordem[bAnalise?.classificacaoOperacional]??9);
        if(diff)return diff;
        if(aAnalise?.classificacaoOperacional==="investigar")return Math.abs(Number(b.valor||0))-Math.abs(Number(a.valor||0));
      }
      return (b.data||"").localeCompare(a.data||"");
    });
    const porStatus=aba === "identificados"?t.filter(x=>(x.status==="pendente"&&automacaoPorTransacao.get(x.id)?.automatica&&!falhasAutomaticas[x.id])||(x.status==="conciliado"&&x.automacaoConciliacao)):aba === "pendentes"?t.filter(x=>x.status==="parcial"||(x.status==="pendente"&&(modoConciliacaoRh||!automacaoPorTransacao.get(x.id)?.automatica||falhasAutomaticas[x.id]))):aba === "conciliadas"?t.filter(x=>x.status==="conciliado"):aba === "ignoradas"?t.filter(x=>x.status==="ignorado"):t;
    const termos=normalizeCategorySearch(buscaConc).split(/\s+/).filter(Boolean);
    return porStatus.filter(x=>{
      if(bankOrigin?.transactionIds?.length&&!bankOrigin.transactionIds.includes(String(x.id)))return false;
      if(bankOrigin?.start&&bankOrigin?.end&&(!x.data||x.data<bankOrigin.start||x.data>bankOrigin.end))return false;
      if(bankOrigin?.statementId&&String(x.extratoId)!==bankOrigin.statementId)return false;
      if(accountFilter && String(x.contaBancariaId||"unassigned")!==accountFilter)return false;
      if(tipoMovimento!=="todos"&&(tipoMovimento==="entradas"?Number(x.valor)<=0:Number(x.valor)>=0))return false;
      const analysis=analisesPorTransacao.get(x.id);
      const candidates=x.status==="pendente"?[analysis?.melhorCandidata,...(analysis?.alternativas||[])].filter(Boolean):[];
      const confirmed=confirmedClassificationContext(data,x);
      const suggestion=x.status==="pendente"?sugerirRateio(x,data.regrasConc,data.aprendizadoConc):null;
      const categories=[...(x.rateios||[]).map(allocationCategory),x.categoria,...confirmed.categories,...candidates.map(categoryForCandidate),suggestion?.categoria].filter(Boolean);
      if(filtroCategoria&&!categories.includes(filtroCategoria))return false;
      const categoryText=categories.map(id=>{
        const category=categoriasFila.find(item=>item.id===id);
        return `${id} ${category?.label||""} ${category?.groupLabel||""}`;
      }).join(" ");
      const workIds=[...(x.rateios||[]).map(item=>item.obraId),...confirmed.works,...candidates.map(item=>item.obraId),suggestion?.obraId];
      const works=(data.obras||[]).filter(work=>workIds.includes(work.id)).map(work=>work.name).join(" ");
      const haystack=normalizeCategorySearch(`${x.descricao} ${x.data} ${x.ignoradoMotivo||""} ${analysis?.identidadeProvavel?.nome||""} ${works} ${categoryText} ${confirmed.text} ${candidates.map(item=>`${item.titulo} ${item.contraparte||""}`).join(" ")}`);
      return termos.every(term=>haystack.includes(term));
    });
  }, [data, bankOrigin, accountFilter, aba, buscaConc, tipoMovimento, filtroCategoria, categoriasFila, analisesPorTransacao, automacaoPorTransacao, falhasAutomaticas, filaPendente, modoConciliacaoRh]);
  const reviewCompanyExpenses=!modoConciliacaoRh&&!currentUser?.obraId;
  const historicReview=aba==="conciliadas"&&reviewCompanyExpenses;
  const companyDuplicateById=useMemo(()=>new Map(reviewCompanyExpenses
    ? transacoes.map(tr=>[tr.id,inspectCompanyExpenseDuplicates(data,tr)])
    : []),[data,reviewCompanyExpenses,transacoes]);
  const hasDivergence=(tr,key)=>{
    if(key==="all")return true;
    const hasExpense=Boolean(companyDuplicateById.get(tr.id)?.candidates.length);
    if(hasExpense&&key==="duplicate")return true;
    if(hasExpense&&key==="missing")return false;
    return reconciliationDivergences(tr,analisesPorTransacao.get(tr.id)).includes(key);
  };
  const divergenceOptions=historicReview
    ? Object.entries(divergenceLabels).filter(([key])=>key==="all"||key==="duplicate")
    : Object.entries(divergenceLabels);
  const visibleDivergence=historicReview&&divergence!=="duplicate"?"all":divergence;
  const filteredTransactions=filaPendente||historicReview?transacoes.filter(tr=>hasDivergence(tr,visibleDivergence)):transacoes;
  const duplicateTransaction=duplicateReviewContext?(data.transacoes||[]).find(tr=>tr.id===duplicateReviewContext.id):null;
  const duplicateReview=useMemo(()=>duplicateTransaction?inspectCompanyExpenseDuplicates(data,duplicateTransaction):null,[data,duplicateTransaction]);
  const duplicateImpact=useMemo(()=>duplicateReview?.generated?companyExpenseDuplicateImpact(data,duplicateReview.generated):null,[data,duplicateReview]);
  const openDuplicateReview=(tr,allocationKey='')=>{
    setDuplicateReviewContext({id:tr.id,allocationKey});
    if(allocationKey)setApropModal(null);
  };
  const closeDuplicateReview=(confirmed=false)=>{
    if(!confirmed&&duplicateReviewContext?.allocationKey&&duplicateTransaction?.status==='pendente'){
      setComparedDuplicateKey(duplicateReviewContext.allocationKey);
      setApropModal(duplicateTransaction);
    }
    setDuplicateReviewContext(null);
  };
  const duplicateRestriction=(()=>{
    if(!duplicateReview)return '';
    if(duplicateReview.generated){
      return currentUser?.role==='admin'&&currentUser.active!==false&&!currentUser.obraId&&
        !isD4BankUnlinkRestricted(currentUser,duplicateTransaction)
        ? '' : 'Um administrador com acesso à conciliação da empresa pode corrigir esta duplicidade.';
    }
    if(analisesPorTransacao.get(duplicateTransaction.id)?.identidadeProvavel?.conflito){
      return 'Corrija o conflito de identidade antes de vincular o pagamento.';
    }
    return podeOperarConciliacao(currentUser?.role)?'':'Seu perfil pode consultar os registros. Peça a confirmação ao responsável pela conciliação.';
  })();
  const transacoesVisiveis=filteredTransactions.slice(0,limiteVisivel);
  const reviewTransaction = filaPendente && !modoConciliacaoRh ? filteredTransactions.find(tr=>tr.id===reviewId) : null;
  const reviewLocked = conciliando || reviewSaving || transacaoCommandPending || interSaving || interSyncing;
  const openReview = id => { if (!reviewLocked) {reviewAdvance.current=null;setReviewNotice("");setReviewId(id);} };
  useEffect(()=>{
    const advance=reviewAdvance.current;
    if(!reviewLocked&&advance?.confirmed){
      const current=(data.transacoes||[]).find(tr=>tr.id===advance.id);
      if(current?.status==="conciliado"){
        reviewAdvance.current=null;
        const next=advance.nextIds.find(id=>filteredTransactions.some(tr=>tr.id===id&&["pendente","parcial"].includes(tr.status))&&(!automacaoPorTransacao.get(id)?.automatica||falhasAutomaticas[id]));
        setReviewId(next||"");
        setReviewNotice(next?"Movimento confirmado. Próximo caso para revisão aberto.":"Movimento confirmado. Nenhum outro caso neste filtro precisa de revisão.");
        return;
      }
      if(current?.status==="parcial")reviewAdvance.current=null;
    }
    if (reviewId && !reviewTransaction && !reviewLocked) setReviewId("");
  },[reviewId,reviewTransaction,reviewLocked,data.transacoes,filteredTransactions,automacaoPorTransacao,falhasAutomaticas]);
  const selecionaveis=filteredTransactions.filter(t=>t.status!=="parcial"&&!reconciliationHold(t));
  const todosSelecionados=selecionaveis.length>0&&selecionaveis.every(t=>selecionadas.includes(t.id));

  // Candidatas pré-computadas só para a fatia visível da fila pendente -
  // nunca roda o motor inteiro dentro do map() de cada linha.
  const candidatosPorTransacao = useMemo(() => {
    const mapa = new Map();
    if (!filaPendente) return mapa;
    filteredTransactions.slice(0, limiteVisivel).forEach(tr => {
      if(tr.status!=="pendente"||reconciliationHold(tr))return;
      const periodo=periodoPontoDaTransacao(tr.data);
      const candidataMaoObra=sugerirPagamentoMaoObra(tr,data,periodo.days)
        .map(item=>createExactPixLaborCandidate(tr,{...item,periodoPonto:periodo.periodoPonto,periodoConfirmavel:Boolean(tr.data&&periodo.days.length)}))
        .find(Boolean);
      const existentes=gerarCandidatosConciliacao(tr, data, indicesFinanceiros);
      // Um título fechado ou seu pagamento existente prevalece sobre uma
      // estimativa do ponto. Essa estimativa não pode criar outra despesa.
      const temTituloFolha=existentes.some(item=>(item.tipo==="tituloFolha"&&(!candidataMaoObra||(data.titulosFolha||[]).some(title=>title.id===item.entidadeId&&title.employeeId===candidataMaoObra.entidadeId)))||(item.tipo==="funcionario"&&item.podeVincular&&(!candidataMaoObra||item.entidadeId===candidataMaoObra.entidadeId)));
      const brutas=[
        ...(candidataMaoObra&&!temTituloFolha?[candidataMaoObra]:[]),
        ...existentes,
      ].sort((a,b)=>Number(b.score||0)-Number(a.score||0));
      mapa.set(tr.id, brutas.filter(c => !rejeitadasSet.has(`${tr.id}:${c.tipo}:${c.entidadeId}`)));
    });
    return mapa;
  }, [filaPendente, filteredTransactions, limiteVisivel, data, indicesFinanceiros, rejeitadasSet]);
  const historicoConc=useMemo(()=>{
    const registrados=[...(data.historicoConc||[])];
    const comRegistro=new Set(registrados.map(item=>item.transacaoId).filter(Boolean));
    const legados=(data.transacoes||[]).filter(t=>t.status!=="pendente"&&!comRegistro.has(t.id)).map(t=>({id:`legado-${t.id}`,transacaoId:t.id,extratoId:t.extratoId||"",acao:t.status==="conciliado"?"conciliacao_legada":"ignorado_legado",statusAnterior:"",statusNovo:t.status,descricao:t.descricao,valor:t.valor,detalhes:"Registro anterior à implantação do histórico auditável.",operador:"Não registrado",criadoEm:t.statusAtualizadoEm||`${t.data||today()}T12:00:00`,legado:true}));
    const termo=semAcentoConc(buscaConc.trim());
    return [...registrados,...legados].map(item=>({...item,detailsText:reconciliationHistoryDetails(item.detalhes)}))
      .filter(item=>!termo||semAcentoConc(`${item.descricao} ${item.acao} ${item.operador} ${item.detailsText}`).includes(termo))
      .sort((a,b)=>String(b.criadoEm||"").localeCompare(String(a.criadoEm||"")));
  },[data.historicoConc,data.transacoes,buscaConc]);
  useEffect(()=>{setSelecionadas([]);setLimiteVisivel(30);},[aba,buscaConc,tipoMovimento,filtroCategoria,accountFilter,divergence]);
  const eventoHistorico=(acao,tr,statusAnterior,statusNovo,detalhes="",extra={})=>({id:uid(),transacaoId:tr?.id||"",extratoId:tr?.extratoId||extra.extratoId||"",acao,statusAnterior,statusNovo,descricao:tr?.descricao||extra.descricao||"",valor:Number(tr?.valor||extra.valor||0),detalhes,operadorId:currentUser?.id||"",operador:currentUser?.nome||currentUser?.email||"Operador",criadoEm:new Date().toISOString(),loteId:extra.loteId||""});
  const executarComandoBancario=async (commandOrFactory,{showError=true}={})=>{
    if(!dispatchCommand||transacaoCommandPendingRef.current||transacaoCommandPending)return {ok:false};
    transacaoCommandPendingRef.current=true;
    setTransacaoCommandPending(true);
    try{
      const result=await dispatchCommand(commandOrFactory);
      if(!result?.ok&&showError)showToast(result?.reason||"O servidor não confirmou a alteração bancária.","error");
      return result||{ok:false};
    }catch(error){
      console.error("Falha no comando de transação bancária:",error);
      if(showError)showToast(error?.message||"O servidor não confirmou a alteração bancária.","error");
      return {ok:false};
    }finally{
      transacaoCommandPendingRef.current=false;
      setTransacaoCommandPending(false);
    }
  };

  //  Motor de candidatos - Fila inteligente
  const rotuloFaixa={[FAIXA_CONFIANCA.FORTE]:"Candidata forte",[FAIXA_CONFIANCA.CONFIRMAR]:"Confirmar",[FAIXA_CONFIANCA.LISTA]:"Possível",[FAIXA_CONFIANCA.FRACA]:"Fraca"};
  const corFaixa=f=>f===FAIXA_CONFIANCA.FORTE?C.green:f===FAIXA_CONFIANCA.CONFIRMAR?C.blue:f===FAIXA_CONFIANCA.LISTA?C.orange:C.muted;

  const abrirCandidato = (tr, preferredIndex = 0) => {
    const analise=analisesPorTransacao.get(tr.id);
    if(analise?.identidadeProvavel?.conflito){
      showToast("A confirmação está bloqueada: corrija o conflito de identidade antes de conciliar.","error");
      return;
    }
    const cs = candidatosPorTransacao.get(tr.id) || [];
    const c = cs[preferredIndex];
    setPagamentoForm({ valor: c ? String(Math.min(Math.abs(tr.valor), deCentavos(c.saldoCentavos||0)||Math.abs(tr.valor)).toFixed(2)) : String(Math.abs(tr.valor).toFixed(2)), data: tr.data });
    setCandidatoModal({ trId: tr.id, idx: preferredIndex });
  };
  const fecharCandidato = () => { setCandidatoModal(null); setPagamentoForm({valor:"",data:""}); };
  const trocarCandidato = (delta) => setCandidatoModal(m => {
    if (!m) return m;
    const cs = candidatosPorTransacao.get(m.trId) || [];
    if (!cs.length) return m;
    const idx = (m.idx + delta + cs.length) % cs.length;
    const c = cs[idx], tr = (data.transacoes||[]).find(t=>t.id===m.trId);
    setPagamentoForm({ valor: tr ? String(Math.min(Math.abs(tr.valor), deCentavos(c.saldoCentavos||0)||Math.abs(tr.valor)).toFixed(2)) : "", data: tr?.data||"" });
    return { ...m, idx };
  });

  const executarConciliacaoNoServidor = async (command, erroPadrao, onSuccess) => {
    if(execucaoConcRef.current)return false;
    const advancesReview=reviewId===command.payload?.transactionId&&["LINK_PARTIAL_CASH","LINK_EXISTING_PAYMENT","CONFIRM_PAYMENT","CONFIRM_RECEIPT","SETTLE_COMPANY_RECEIVABLE","CONFIRM_ALLOCATION","CONFIRM_TRANSFER","CONFIRM_REVERSAL"].includes(command.type);
    if(advancesReview){
      const ids=filteredTransactions.map(tr=>tr.id),index=ids.indexOf(reviewId);
      reviewAdvance.current={id:reviewId,nextIds:[...ids.slice(index+1),...ids.slice(0,index)],confirmed:false};
    }
    execucaoConcRef.current=true;
    setConciliando(true);
    try {
      const sincronizado=await update({__aguardarFila:true});
      if(!sincronizado?.ok){showToast("Conclua o salvamento pendente antes de conciliar.","error");return false;}
      // A mesma chave acompanha todas as retentativas. Se a primeira chamada
      // tiver sido efetivada e apenas a resposta se perder, o servidor devolve
      // o resultado já salvo em vez de criar uma segunda liquidação.
      const commandWithKey={...command,idempotencyKey:command.idempotencyKey||`rec_${Date.now()}_${Math.random().toString(36).slice(2,12)}`};
      let resposta=null;
      for(let attempt=0;attempt<3;attempt+=1){
        resposta=await executarComandoConciliacao(commandWithKey);
        if(resposta?.ok||![429,503].includes(Number(resposta?.status||0)))break;
        await new Promise(resolve=>window.setTimeout(resolve,500*(attempt+1)));
      }
      if(!resposta?.ok){showToast(resposta?.error||erroPadrao,"error");return false;}
      if(resposta.sections){
        await update({__adotarServidorPatch:true,sections:resposta.sections,updatedAt:resposta.updatedAt});
      }else{
        await update({__adotarServidor:true,data:resposta.data,updatedAt:resposta.updatedAt});
      }
      if(advancesReview&&reviewAdvance.current)reviewAdvance.current.confirmed=true;
      onSuccess?.(resposta.resumo);
      return true;
    } catch(error) {
      console.error("Falha ao confirmar conciliação:",error);
      showToast(error?.message||erroPadrao||"Não foi possível confirmar a conciliação.","error");
      return false;
    } finally { if(advancesReview&&!reviewAdvance.current?.confirmed)reviewAdvance.current=null;execucaoConcRef.current=false; setConciliando(false); }
  };

  useEffect(() => {
    if (data.localCompanySimulation?.enabled || cleanupScope!==null || pilotOpen || reviewId || movementDocumentsId || !automacaoAtiva || !podeOperarConc || modoConciliacaoRh || conciliando || confirmandoLote || transacaoCommandPending || importando || interStatementOpen || interOpen || interSyncing || candidatoModal || apropModal || entradaModal || rentalReceiptId || rentalCollectionId || batchReversal || loteProntoModal || transferModal || estornoModal || ignorarModal || fecharModal) return;
    const next = filaAutomatica.find(row => row.automatica && !tentativasAutomaticas.current.has(String(row.tr.id)));
    if (!next) return;
    const timer = window.setTimeout(async () => {
      if (execucaoConcRef.current || interSyncRef.current) return;
      tentativasAutomaticas.current.add(String(next.tr.id));
      const ok = await executarConciliacaoNoServidor({type:"AUTO_MATCH", payload:{transactionId:next.tr.id}}, "A conciliação automática não foi confirmada; revise este movimento.");
      if (!ok) setFalhasAutomaticas(current => ({...current, [next.tr.id]:"O servidor não confirmou a baixa automática. Revise a sugestão ou tente novamente."}));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [data.localCompanySimulation?.enabled, cleanupScope, pilotOpen, reviewId, movementDocumentsId, automacaoAtiva, podeOperarConc, modoConciliacaoRh, conciliando, confirmandoLote, transacaoCommandPending, importando, interStatementOpen, interOpen, interSyncing, candidatoModal, apropModal, entradaModal, rentalReceiptId, rentalCollectionId, batchReversal, loteProntoModal, transferModal, estornoModal, ignorarModal, fecharModal, filaAutomatica, falhasAutomaticas]);

  // Confirma sequencialmente cada transação selecionada no lote - uma por
  // vez, aguardando o servidor confirmar cada uma antes da próxima. O
  // servidor revalida tudo de novo contra o estado autoritativo no momento
  // do commit (mustBePending, saldo, etc.), então mesmo que uma confirmação
  // anterior do lote afete o saldo de um fato que outra também mirava, a
  // rejeição aparece como falha isolada daquele item, nunca como dado
  // inconsistente.
  const confirmarLotePronto = async () => {
    if (!loteProntoModal || confirmandoLote) return;
    const itens = transacoesElegiveisLote.filter(({ tr }) => !loteProntoModal.excluidas.has(tr.id));
    if (!itens.length) return;
    setConfirmandoLote(true);
    let sucesso = 0, falha = 0;
    try {
      for (const { analise } of itens) {
        const comando = comandoConciliacaoAutomatica(analise);
        const ok = comando && await executarConciliacaoNoServidor(comando, "O servidor não confirmou uma das transações do lote.");
        if (ok) sucesso += 1; else falha += 1;
      }
    } finally {
      setConfirmandoLote(false);
    }
    setLoteProntoModal(null);
    if (falha) showToast(`${contar(sucesso,"confirmada","confirmadas")}, ${contar(falha,"não confirmada","não confirmadas")} - revise a fila de pendentes.`, "warn");
    else showToast(`${contar(sucesso,"transação confirmada","transações confirmadas")} em lote.`);
  };

  const executarVincular = async (tr, c) => {
    const ok=await executarConciliacaoNoServidor({type:"LINK_EXISTING_PAYMENT",payload:{transactionId:tr.id,targetType:c.tipo,targetId:c.entidadeId,paymentId:c.pagamentoId||""}},"O servidor não confirmou o vínculo.");
    if(!ok)return;
    fecharCandidato();
    showToast("Vínculo confirmado e transação conciliada.");
  };
  const executarRegistrarPagamento = async (tr, c) => {
    const valor = Number(String(pagamentoForm.valor||"").replace(",", "."));
    if (!(valor > 0)) { showToast("Informe o valor pago.", "error"); return; }
    if(Math.abs(valor-Math.abs(Number(tr.valor||0)))>0.01){showToast("Para baixa parcial, use o rateio N:N. A confirmação simples usa todo o valor do extrato.","warn");return;}
    const entrada=Number(tr.valor)>0;
    const ok=await executarConciliacaoNoServidor({type:entrada?"CONFIRM_RECEIPT":"CONFIRM_PAYMENT",payload:{transactionId:tr.id,targetType:c.tipo,targetId:c.entidadeId,targetObraId:c.obraId||"",observacao:`Sugestão ${c.confianca||""}`}},"O servidor não confirmou a liquidação.");
    if(!ok)return;
    fecharCandidato();
    showToast(entrada?"Recebimento registrado e conciliado.":"Pagamento registrado e conciliado.");
  };
  const abrirValidarEntrada = (tr) => {
    const title=bankOrigin?.companyReceivableId&&canUseCompanyReceivables(currentUser,'conc')&&!isD4Restricted(currentUser,D4_ACTION.REGISTER_RECEIPT)
      ?openCompanyReceivables(data).find(item=>item.sourceId===bankOrigin.companyReceivableId):null;
    setEntradaForm({
      // Nenhuma parcela é escolhida por ordem de criação. O operador aponta
      // a obra e, só então, enxerga as parcelas daquela obra.
      tipo:title?"companyReceivable":"medicao",titleId:title?.sourceId||"", contratoId:"", medicaoId:"", obraId:"", categoria:"aporte_cliente", descricao:tr.descricao||"",
      novaParcela:false,novaParcelaDescricao:"",novaParcelaCompetencia:(tr.data||today()).slice(0,7),novaParcelaValor:String(Math.abs(Number(tr.valor||0))),
    });
    setEntradaModal({trId:tr.id});
  };
  const cadastrarParcelaDaEntrada = async() => {
    if(!dispatchCommand||conciliando)return;
    const tr=(data.transacoes||[]).find(t=>t.id===entradaModal?.trId);
    if(!entradaForm.obraId){showToast("Selecione primeiro a obra que recebeu o valor.","error");return;}
    const descricao=String(entradaForm.novaParcelaDescricao||"").trim();
    const valor=Number(String(entradaForm.novaParcelaValor||"").replace(",","."));
    if(!descricao||!(valor>0)){showToast("Informe identificação e valor previsto da parcela.","error");return;}
    const medicao={id:uid(),obraId:entradaForm.obraId,descricao,competencia:entradaForm.novaParcelaCompetencia||String(tr?.data||today()).slice(0,7),valorPrevisto:valor,valorRecebido:0,recebido:false,origem:"conciliacao_bancaria",criadoEm:new Date().toISOString(),criadoPorId:currentUser?.id||"",criadoPor:currentUser?.nome||currentUser?.email||"Operador"};
    setConciliando(true);
    try{
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,
        idempotencyKey:`reconciliation-measurement-create-${medicao.id}-${uid()}`,
        expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{measurement:medicao},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a parcela.");
      setEntradaForm(f=>({...f,medicaoId:medicao.id,novaParcela:false,novaParcelaDescricao:""}));
      showToast("Parcela cadastrada. Confira-a e confirme a entrada bancária.");
    }catch(error){
      showToast(error.message||"Não foi possível cadastrar a parcela.","error");
    }finally{
      setConciliando(false);
    }
  };
  const confirmarEntrada = async () => {
    const tr = (data.transacoes||[]).find(t=>t.id===entradaModal?.trId);
    if (!tr || Number(tr.valor) <= 0) { showToast("Selecione uma entrada bancária válida.", "error"); return; }
    const tipo = entradaForm.tipo;
    let command;
    if(tipo==="companyReceivable"){
      command={type:"SETTLE_COMPANY_RECEIVABLE",payload:{transactionId:tr.id,titleId:entradaForm.titleId}};
    }else if (tipo === "entradaContrato" || tipo === "medicao") {
      const entidadeId = tipo === "entradaContrato" ? entradaForm.contratoId : entradaForm.medicaoId;
      if (!entidadeId) { showToast(tipo === "entradaContrato" ? "Selecione o contrato." : "Selecione a parcela ou medição.", "error"); return; }
      command={type:"CONFIRM_RECEIPT",payload:{transactionId:tr.id,targetType:tipo,targetId:entidadeId,observacao:entradaForm.descricao}};
    } else {
      command={type:"CONFIRM_MANUAL_ENTRY",payload:{transactionId:tr.id,entryType:tipo,obraId:entradaForm.obraId,categoria:entradaForm.categoria,descricao:entradaForm.descricao}};
    }
    const ok=await executarConciliacaoNoServidor(command,"O servidor não confirmou a entrada. Nenhuma alteração foi salva.");
    if(!ok)return;
    setEntradaModal(null);
    if(tipo==="companyReceivable"){showToast("Baixa confirmada. O saldo em A receber foi atualizado.");return;}
    showToast(tipo === "entradaContrato" ? "Entrada do contrato validada e vinculada ao extrato." : tipo === "medicao" ? "Recebimento da parcela validado e conciliado." : tipo === "recebimento_administracao" ? "Recebimento manual da obra por administração conciliado." : "Entrada registrada no caixa, sem criar receita no DRE.");
  };
  const rejeitarCandidato = (tr, c) => {
    update({...data, rejeicoesConc:[...(data.rejeicoesConc||[]), {
      id: uid(), transacaoId: tr.id, candidatoTipo: c.tipo, candidatoId: c.entidadeId,
      motivo: "Não corresponde", operadorId: currentUser?.id||"", operador: currentUser?.nome||currentUser?.email||"Operador",
      criadoEm: new Date().toISOString(),
    }]});
    showToast("Candidata descartada para esta transação.");
  };

  // Transferência interna: escolhe a outra ponta entre as transações pendentes
  // de sinal oposto - não decide sozinho, só reduz a lista a candidatas plausíveis.
  const candidatasTransferencia = (tr) => (data.transacoes||[])
    .filter(t => t.id!==tr.id && t.status==="pendente" && Math.sign(Number(t.valor))!==Math.sign(Number(tr.valor)) && igualCentavos(Math.abs(t.valor),Math.abs(tr.valor),50))
    .sort((a,b)=>diasEntre(a.data,tr.data)-diasEntre(b.data,tr.data));
  const confirmarTransferencia = async (tr, destino) => {
    const origemId=Number(tr.valor)<0?tr.id:destino.id, destinoId=Number(tr.valor)<0?destino.id:tr.id;
    const ok=await executarConciliacaoNoServidor({type:"CONFIRM_TRANSFER",payload:{transactionId:origemId,counterpartyTransactionId:destinoId}},"O servidor não confirmou a transferência.");
    if(!ok)return;
    setTransferModal(null);
    showToast("Transferência interna registrada - sem efeito no DRE.");
  };
  const confirmarTransferenciaCaixa = async (tr, workCashObraId) => {
    const ok=await executarConciliacaoNoServidor({type:"CONFIRM_TRANSFER",payload:{transactionId:tr.id,workCashObraId}},"O servidor não confirmou a transferência com o caixa da obra.");
    if(!ok)return;
    setTransferModal(null);
    showToast("Movimento vinculado ao caixa da obra.");
  };

  // Estorno: procura o movimento original de sinal oposto entre os já conciliados
  const candidatasEstorno = (tr) => (data.transacoes||[])
    .filter(t => t.id!==tr.id && Math.sign(Number(t.valor))!==Math.sign(Number(tr.valor)) && igualCentavos(Math.abs(t.valor),Math.abs(tr.valor),50))
    .sort((a,b)=>diasEntre(a.data,tr.data)-diasEntre(b.data,tr.data));
  const confirmarEstorno = async (tr, origem) => {
    const ok=await executarConciliacaoNoServidor({type:"CONFIRM_REVERSAL",payload:{transactionId:tr.id,originalTransactionId:origem?.id||""}},"O servidor não confirmou o estorno.");
    if(!ok)return;
    setEstornoModal(null);
    showToast("Estorno vinculado ao movimento original.");
  };

  //  Cadastro de contas bancárias
  const salvarContaBancaria = (form) => {
    if (!String(form.nome||"").trim()) { showToast("Informe um nome para a conta.", "error"); return; }
    const existe = form.id && (data.contasBancarias||[]).some(c=>c.id===form.id);
    const contasBancarias = existe
      ? (data.contasBancarias||[]).map(c=>c.id===form.id?{...c,...form,atualizadoEm:new Date().toISOString()}:c)
      : [...(data.contasBancarias||[]), {...form, id:uid(), criadoEm:new Date().toISOString()}];
    update({...data, contasBancarias});
    setContaBancariaModal(null);
    showToast(existe ? "Conta bancária atualizada." : "Conta bancária cadastrada.");
  };
  const alternarAtivaContaBancaria = (c) => update({...data, contasBancarias:(data.contasBancarias||[]).map(x=>x.id===c.id?{...x,ativa:!x.ativa,atualizadoEm:new Date().toISOString()}:x)});

  //  Regras de auto-classificação
  const salvarRegra = (form) => {
    if (!String(form.padrao||"").trim()) { showToast("Informe o trecho da descrição.", "error"); return; }
    if(!findReconciliationCategory(data,{direction:form.direction||"saida",destination:form.destino,category:form.categoria})){
      showToast("Selecione uma categoria compatível com o tipo de movimento e o destino.","error");return;
    }
    const existe = form.id && (data.regrasConc||[]).some(r=>r.id===form.id);
    const regrasConc = existe
      ? (data.regrasConc||[]).map(r=>r.id===form.id?{...r,...form,atualizadoEm:new Date().toISOString()}:r)
      : [...(data.regrasConc||[]), {...form, id:uid(), criadoPorId:currentUser?.id||"", criadoPor:currentUser?.nome||currentUser?.email||"", criadoEm:new Date().toISOString()}];
    update({...data, regrasConc});
    setRegraModal(null);
    showToast(existe ? "Regra atualizada." : "Regra criada - continua pedindo confirmação a cada transação.");
  };
  const alternarAtivaRegra = (r) => update({...data, regrasConc:(data.regrasConc||[]).map(x=>x.id===r.id?{...x,ativa:!x.ativa,atualizadoEm:new Date().toISOString()}:x)});
  const excluirRegra = (r) => { if(!window.confirm(`Excluir a regra "${r.nome||r.padrao}"?`))return; update({...data, regrasConc:(data.regrasConc||[]).filter(x=>x.id!==r.id)}); showToast("Regra excluída."); };

  //  Fechamento bancário
  const abrirFechamento = (contaId) => {
    const hoje = today();
    const ultimo = (data.fechamentosBancarios||[]).filter(f=>f.contaBancariaId===contaId && f.status==="fechado").sort((a,b)=>String(b.dataFim||"").localeCompare(String(a.dataFim||"")))[0];
    const conta = (data.contasBancarias||[]).find(c=>c.id===contaId);
    const dataInicio = ultimo ? ultimo.dataFim : (conta?.criadoEm||"").slice(0,10)||hoje;
    setFecharModal({ contaBancariaId: contaId, dataInicio, dataFim: hoje, saldoBanco: "" });
  };
  const resumoFechamento = (f) => {
    if (!f) return null;
    const trans = (data.transacoes||[]).filter(t => !t.importReversal&&t.contaBancariaId===f.contaBancariaId && t.data>=f.dataInicio && t.data<=f.dataFim);
    const ultimo = (data.fechamentosBancarios||[]).filter(x=>x.contaBancariaId===f.contaBancariaId && x.status==="fechado").sort((a,b)=>String(b.dataFim||"").localeCompare(String(a.dataFim||"")))[0];
    const conta = (data.contasBancarias||[]).find(c=>c.id===f.contaBancariaId);
    const saldoInicialCentavos = paraCentavos(ultimo ? deCentavos(ultimo.saldoCalculadoCentavos) : (conta?.saldoInicial||0));
    const creditosCentavos = trans.filter(t=>t.valor>0).reduce((s,t)=>s+paraCentavos(t.valor),0);
    const debitosCentavos = trans.filter(t=>t.valor<0).reduce((s,t)=>s+paraCentavos(Math.abs(t.valor)),0);
    const saldoCalculadoCentavos = saldoInicialCentavos + creditosCentavos - debitosCentavos;
    const saldoBancoCentavos = f.saldoBanco ? paraCentavos(Number(String(f.saldoBanco).replace(",","."))) : null;
    const pendentes = trans.filter(t=>t.status==="pendente");
    return { trans, saldoInicialCentavos, creditosCentavos, debitosCentavos, saldoCalculadoCentavos, saldoBancoCentavos, pendentes };
  };
  const confirmarFechamento = () => {
    if (!fecharModal) return;
    if (!podeFecharPeriodo(currentUser?.role)) { showToast("Sem permissão para fechar o período.", "error"); return; }
    const r = resumoFechamento(fecharModal);
    const diferencaCentavos = r.saldoBancoCentavos!=null ? r.saldoBancoCentavos - r.saldoCalculadoCentavos : 0;
    if (r.pendentes.length && !window.confirm(`Ainda há ${contar(r.pendentes.length,"transação pendente","transações pendentes")} no período. Fechar mesmo assim?`)) return;
    const fechamento = {
      id: uid(), contaBancariaId: fecharModal.contaBancariaId, dataInicio: fecharModal.dataInicio, dataFim: fecharModal.dataFim,
      saldoInicialCentavos: r.saldoInicialCentavos, creditosCentavos: r.creditosCentavos, debitosCentavos: r.debitosCentavos,
      saldoCalculadoCentavos: r.saldoCalculadoCentavos, saldoBancoCentavos: r.saldoBancoCentavos, diferencaCentavos,
      pendencias: r.pendentes.map(t=>t.id), status: "fechado",
      fechadoPorId: currentUser?.id||"", fechadoPor: currentUser?.nome||currentUser?.email||"", fechadoEm: new Date().toISOString(),
    };
    update({...data, fechamentosBancarios:[...(data.fechamentosBancarios||[]), fechamento]});
    setFecharModal(null);
    showToast("Período fechado.");
  };
  const reabrirFechamento = (f) => {
    if (!podeReabrirFechamento(currentUser?.role)) { showToast("Somente administrador pode reabrir um fechamento.", "error"); return; }
    const motivo = window.prompt("Motivo da reabertura:");
    if (!motivo) return;
    update({...data, fechamentosBancarios:(data.fechamentosBancarios||[]).map(x=>x.id===f.id?{...x,status:"reaberto",reabertoPorId:currentUser?.id||"",reabertoPor:currentUser?.nome||currentUser?.email||"",reabertoEm:new Date().toISOString(),motivoReabertura:motivo}:x)});
    showToast("Fechamento reaberto.");
  };

  //  Importar extrato
  const importar = async (file) => {
    if (!file) return;
    if(file.size>2097152){showToast('O original excede 2 MB. Divida o período para preservar o arquivo junto do lote.','error');return;}
    setImportando(true);
    try {
      const nome = file.name.toLowerCase();
      let banco = "", conta = "", brutas = [], ignored = [], balance = null, unreadable = 0, hash = "";

      if (nome.endsWith(".ofx") || nome.endsWith(".qfx")) {
        const txt = await file.text();
        const r = parseOFX(txt);
        banco = r.banco; conta = r.conta; brutas = r.trans; balance = r.saldo; unreadable = r.ilegiveis;
        hash = hashArquivo(txt);
      } else if (nome.endsWith(".csv")) {
        const statement = readStatementCsv(await file.arrayBuffer());
        if (!statement.ok) { showToast(statement.reason, "error"); return; }
        banco = file.name; brutas = statement.rows; ignored = statement.ignored; balance = statement.balance;
        hash = hashArquivo(statement.text);
      } else if (nome.endsWith(".xls") && await file.slice(0,2).text() !== "PK") {
        // O .xls antigo é binário e o leitor só abre XLSX. Um XLSX salvo com a
        // extensão .xls começa com "PK" e segue para o leitor de planilhas.
        showToast("O formato .xls antigo não é lido. Abra no Excel e salve como .csv, ou exporte o OFX do banco.", "error");
        return;
      } else {
        // XLSX: detecta as colunas de data, descrição e valor
        await carregarXLSX();
        const buf = await file.arrayBuffer();
        const wb  = await XLSX.read(buf, { type:"array", cellDates:false });
        // raw mantém número e data como estão na célula; em texto, perderiam centavos e dia.
        const statement = readStatementSheet(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header:1, defval:"", raw:true }));
        if (!statement.ok) { showToast(statement.reason, "error"); return; }
        brutas = statement.rows; ignored = statement.ignored; balance = statement.balance;
        banco = file.name;
        hash = hashArquivo(`${file.name}|${file.size}|${file.lastModified}`);
      }

      if (!brutas.length) { showToast("Nenhuma transação encontrada no arquivo.", "error"); return; }
      if(brutas.length>5000){showToast("O arquivo excede 5.000 movimentos. Divida o período bancário e importe novamente.","error");return;}

      // O navegador apenas interpreta o arquivo. A deduplicação definitiva
      // acontece no servidor contra a versão autoritativa e também dentro do
      // próprio lote, evitando decisões baseadas em uma tela desatualizada.
      const invalid=brutas.filter(t=>!validBankDate(t.data)||!String(t.descricao||"").trim()||!Number.isFinite(Number(t.valor))||Number(t.valor)===0);
      const movimentos = brutas.filter(t=>!invalid.includes(t)).map(t => {
        const chave = chaveTransacao(t);
        return {
          id: uid(), extratoId: "", contaBancariaId: contaBancariaImport, data: t.data, descricao: t.descricao,
          descricaoOriginal:t.descricaoOriginal||t.descricao, valor: t.valor, chave, fitid:t.fitid||"",
          endToEndId:t.endToEndId||"", txid:t.txid||"", tipoOperacao:t.tipoOperacao||"",
          direcao:t.valor>0?"entrada":"saida", contraparteNome:t.contraparteNome||"", contraparteDocumento:t.contraparteDocumento||"",
          chavePix:t.chavePix||"", metadadosImportacao:{...(t.metadadosImportacao||{}),arquivo:file.name,linha:t.linha},
          status: "pendente", rateios: [], gerados: [], obs: "",
        };
      });
      const datas = movimentos.map(t=>t.data).sort();
      const extrato = {
        id: uid(), contaBancariaId: contaBancariaImport, banco, conta, arquivo: file.name, hashArquivo: hash,
        dataInicio: datas[0], dataFim: datas[datas.length-1],
        importadoEm: new Date().toISOString(), importadoPorId: currentUser?.id||"", importadoPor: currentUser?.nome||currentUser?.email||"",
        qtd: movimentos.length, qtdDuplicadas: 0, status: "ativo",
      };
      const original=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Original indisponível'));reader.readAsDataURL(file);});
      extrato.originalFile={size:file.size,dataUrl:'data:application/octet-stream;base64,'+original};
      movimentos.forEach(t => { t.extratoId = extrato.id; });

      setImportPreview({statement:extrato,transactions:movimentos,invalid,ignored,balance,unreadable});
    } catch (e) {
      showToast("Erro ao ler o extrato. Confirme o formato (.ofx, .csv ou .xlsx).", "error");
    } finally {
      setImportando(false);
    }
  };

  const confirmarImportacao = async() => {
    if(!importPreview||confirmingImport)return;
    setConfirmingImport(true);
    try{
      const result=await executarComandoBancario(()=>({type:OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED,
        idempotencyKey:`bank-import-${importPreview.statement.id}`,
        payload:{statement:importPreview.statement,transactions:importPreview.transactions}}),{showError:false});
      if(!result?.ok){
        const retryable=result?.code!=="SESSION_CHANGED"&&[0,429,500,502,503,504].includes(result?.status);
        const message=result?.reason||"O servidor não confirmou a importação. Reabra a prévia.";
        setImportPreview(current=>({...current,error:retryable?"":message,
          retryError:retryable?"O servidor não confirmou a importação. Tente novamente nesta prévia.":""}));
        return;
      }
      showToast(result.idempotent?"A importação já foi confirmada.":`${Number(result.summary?.imported||0)} novas importadas · ${Number(result.summary?.duplicates||0)} duplicadas ignoradas.`);
      setImportPreview(null);
    }finally{setConfirmingImport(false);}
  };

  //  Apropriar
  const conciliarPeloInter = async () => {
    if (interSyncRef.current || execucaoConcRef.current || activeCompany()!=="mrc") return;
    interSyncRef.current=true;
    setInterSyncing(true);
    setInterReport(null);
    try {
      const synced=await update({__aguardarFila:true});
      if(!synced?.ok){showToast("Conclua o salvamento pendente e tente novamente.","error");return;}
      if(activeCompany()!=="mrc")return;
      const response=await conciliarInterMrc();
      if(activeCompany()!=="mrc")return;
      if(!response?.ok){showToast(response?.error||"O Inter não confirmou a conciliação. Tente novamente.","error");return;}
      if(response.sections)await update({__adotarServidorPatch:true,sections:response.sections,updatedAt:response.updatedAt});
      setInterReport({...response.inter,...response.summary});
      setReviewId("");
      setBankOrigin(null);
      setAccountFilter(response.inter.accountId);
      setBuscaConc("");
      setTipoMovimento("todos");
      setFiltroCategoria("");
      setDivergence("all");
      setAba(response.summary?.automaticallyReconciled && !response.summary?.pendingReview ? "conciliadas" : "pendentes");
    } catch {
      showToast("Não foi possível concluir a consulta ao Inter. Tente novamente.","error");
    } finally {
      interSyncRef.current=false;
      setInterSyncing(false);
    }
  };

  const abrirApropriacao = (tr) => {
    const analise=analisesPorTransacao.get(tr.id);
    if(analise?.classificacaoOperacional==="bloqueada"){
      showToast("A confirmação está bloqueada enquanto houver conflito de identidade.","error");
      return;
    }
    setComparedDuplicateKey('');
    setReviewedDuplicateKey('');
    const sug = sugerirRateio(tr, data.regrasConc, data.aprendizadoConc);
    setRateios(
      (tr.rateios && tr.rateios.length)
        ? tr.rateios.map(r => ({...r,destino:allocationDestination(r),categoria:allocationCategory(r),valor:String(allocationValue(r))}))
        : [{
            destino:   sug?.destino   || (tr.valor > 0 ? "obra" : "empresa"),
            obraId:    sug?.obraId    || "",
            categoria: sug?.categoria || (tr.valor > 0 ? "receita" : "outros"),
            valor:     String(Math.abs(tr.valor).toFixed(2)),
          }]
    );
    setCompetenciaApropriacao(String(tr.competencia||tr.data||today()).slice(0,7));
    setPadraoRegra("");
    setCriarRegra(false);
    setMedAlvo(null);          // nada pré-selecionado: quem casa é o usuário
    const operarioRegistrado=(data.employees||[]).find(emp=>emp.id===tr.recebedorMaoObra?.employeeId);
    // Uma seleção pendente herdada só é reaproveitada se a descrição também
    // trouxer nome/titular PIX; chave numérica isolada não pré-seleciona.
    setRecebedorMaoObraId(operarioRegistrado&&hasEmployeePixNameEvidence(tr,operarioRegistrado)?operarioRegistrado.id:"");
    setPayrollAdvanceId("");
    setDetalhesPix(false);
    setPixAutoPreparadoId("");
    setApropModal(tr);
  };

  // Candidatas a serem quitadas por esta entrada
  const abrirNovaReceitaLocacao=transaction=>{
    setEntradaModal(null);abrirApropriacao(transaction);
    setRateios([{destino:'empresa',obraId:'',categoria:'receita_locacoes',valor:String(Math.abs(Number(transaction.valor)))}]);
  };

  // Candidatas a serem quitadas por esta entrada
  const candidatas = useMemo(
    () => apropModal ? sugerirMedicoes(apropModal, data) : [],
    [apropModal, data.medicoes, data.obras]
  );

  // Sugestao de mao de obra: para DEBITOS, de qual operario e este pagamento.
  // O periodo de referencia e a quinzena da data da transacao.
  const sugMaoObra = useMemo(() => {
    if (!apropModal || Number(apropModal.valor || 0) >= 0) return [];
    const {days,periodoPonto}=periodoPontoDaTransacao(apropModal.data);
    return sugerirPagamentoMaoObra(apropModal, data, days).map(item=>({
      ...item,
      periodoPonto,
      periodoConfirmavel:Boolean(apropModal.data&&days.length),
    }));
  }, [apropModal, data.employees, data.attendance]);
  const recebedoresMaoObra = useMemo(() => {
    if (!apropModal || Number(apropModal.valor || 0) >= 0) return [];
    const porId=new Map(sugMaoObra.map(item=>[item.emp.id,item]));
    (data.employees||[]).filter(emp=>emp.active!==false).forEach(emp=>{
      if(!porId.has(emp.id)){
        const pago=Math.abs(Number(apropModal.valor||0));
        porId.set(emp.id,{emp,esperado:0,pago,diasTrabalhados:0,divergencia:pago,motivos:["sem cruzamento de nome/titular no ponto"],pagoATerceiro:false});
      }
    });
    return [...porId.values()].sort((a,b)=>a.emp.name.localeCompare(b.emp.name));
  },[apropModal,sugMaoObra,data.employees]);
  const recebedorSelecionado=recebedoresMaoObra.find(item=>item.emp.id===recebedorMaoObraId)||null;
  const payrollAdvances=eligiblePayrollAdvancesForDebit(data,recebedorSelecionado?.emp.id,apropModal);
  const payrollAdvance=payrollAdvances.find(item=>item.id===payrollAdvanceId);
  const correspondenciaPixExata=useMemo(()=>{
    if(!apropModal||Number(apropModal.valor||0)>=0)return null;
    return sugMaoObra.find(item=>isExactPixLaborMatch(apropModal,item))||null;
  },[apropModal,sugMaoObra]);
  useEffect(()=>{
    if(!apropModal||apropModal.recebedorMaoObra?.employeeId||!correspondenciaPixExata||pixAutoPreparadoId===apropModal.id)return;
    const sugestao=correspondenciaPixExata;
    setRecebedorMaoObraId(sugestao.emp.id);
    setRateios([{destino:"obra",obraId:sugestao.emp.obra,categoria:"mao_obra",valor:String(Math.abs(Number(apropModal.valor||0)).toFixed(2))}]);
    setPixAutoPreparadoId(apropModal.id);
  },[apropModal,correspondenciaPixExata,pixAutoPreparadoId]);

  // Ao escolher uma medição, o rateio já vai pronto para a obra dela
  const escolherMedicao = (c) => {
    if (medAlvo?.m.id === c.m.id) { setMedAlvo(null); return; }   // desmarca
    setMedAlvo(c);
    setRateios([{
      destino: "obra",
      obraId: c.m.obraId,
      categoria: "receita",
      valor: String(Math.abs(Number(apropModal.valor)).toFixed(2)),
    }]);
  };

  const addRateio = () => setRateios(rs => [...rs, {
    destino:"obra", obraId:"", categoria:movementDirection(apropModal)==="entrada"?"receita":"material", valor:"",
  }]);
  const updRateio = (i, campo, v) => setRateios(rs => rs.map((r,k) => {
    if(k!==i)return r;
    const next={...r,[campo]:v};
    if(campo==="destino"){
      next.obraId="";
      if(!findReconciliationCategory(data,{direction:movementDirection(apropModal),destination:v,category:r.categoria}))next.categoria="";
    }
    return next;
  }));
  const delRateio = (i) => setRateios(rs => rs.filter((_,k) => k!==i));

  const totalRateado = somaRateios(rateios.map(r => ({...r, valor: Number(r.valor||0)})));
  const alvo = apropModal ? Math.abs(Number(apropModal.valor)) : 0;
  const diferenca = alvo - totalRateado;
  const categoriasRateio=rateios.map(item=>findReconciliationCategory(data,{direction:movementDirection(apropModal),destination:item.destino,category:item.categoria}));
  const categoriasRateioValidas=categoriasRateio.every(Boolean);
  const sugestoesExistentesApropriacao=apropModal?(candidatosPorTransacao.get(apropModal.id)||[]).filter(item=>item.tipo!=="maoObraPonto"&&(item.tipo!=="funcionario"||item.podeVincular)):[];
  const temDivergenciaRecebedor=Math.abs(Number(recebedorSelecionado?.divergencia||0))>=.01;
  const rateioMaoObraPreparado=!!(recebedorSelecionado?.emp?.obra&&rateios.length===1&&rateios[0]?.destino==="obra"&&rateios[0]?.obraId===recebedorSelecionado.emp.obra&&rateios[0]?.categoria==="mao_obra"&&Math.abs(Number(rateios[0]?.valor||0)-alvo)<.01);
  const rateioPixAutomatico=!!(rateioMaoObraPreparado&&correspondenciaPixExata?.emp.id===recebedorSelecionado?.emp.id);
  const allocationDuplicateReview=apropModal&&reviewCompanyExpenses&&!rateioMaoObraPreparado&&categoriasRateio.some(category=>category?.effect==="cost")
    ? inspectCompanyExpenseDuplicates(data,apropModal):null;
  const allocationDuplicateIds=(allocationDuplicateReview?.candidates||[]).map(item=>String(item.expense.id)).sort();
  const allocationDuplicateKey=allocationDuplicateIds.length?JSON.stringify(allocationDuplicateIds):'';
  const allocationDuplicateUnreviewed=Boolean(allocationDuplicateKey&&reviewedDuplicateKey!==allocationDuplicateKey);

  const prepararRateioMaoObra = (s) => {
    if(!s?.emp?.obra)return false;
    setRecebedorMaoObraId(s.emp.id);
    setRateios([{destino:"obra",obraId:s.emp.obra,categoria:"mao_obra",valor:String(alvo.toFixed(2))}]);
    return true;
  };
  const selecionarOperarioPix = (s) => {
    if(!prepararRateioMaoObra(s)){
      setRecebedorMaoObraId(s?.emp?.id||"");
      setDetalhesPix(true);
      showToast("Este operário não tem obra definida. Informe o destino antes de conciliar.","warn");
      return;
    }
    setDetalhesPix(false);
  };
  const selecionarOperarioNosDetalhes = (employeeId) => {
    setRecebedorMaoObraId(employeeId);
    const s=recebedoresMaoObra.find(item=>item.emp.id===employeeId);
    if(s?.emp?.obra)prepararRateioMaoObra(s);
  };

  const confirmarApropriacao = async () => {
    if(!apropModal)return;
    const rs=rateios.map(item=>({destination:item.destino,obraId:item.obraId,category:item.categoria,value:Number(item.valor||0)}));
    if(!rs.length||rs.some(item=>!(item.value>0))||Math.abs(diferenca)>=0.01){showToast("Confira os destinos: o rateio precisa fechar exatamente o valor do extrato.","error");return false;}
    if(!categoriasRateioValidas){showToast("Selecione uma categoria válida para cada destino.","error");return false;}
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(competenciaApropriacao)){showToast("Informe a competência do novo lançamento.","error");return false;}
    if(allocationDuplicateReview?.blocked||allocationDuplicateUnreviewed)return false;
    const worker=recebedorSelecionado?{employeeId:recebedorSelecionado.emp.id,employeeName:recebedorSelecionado.emp.name,pixHolder:recebedorSelecionado.emp.pixHolder||"",...(payrollAdvance?{advanceId:payrollAdvance.id}:{})}:null;
    const tituloExistente=worker?sugestoesExistentesApropriacao.find(item=>(item.tipo==="tituloFolha"&&(item.metadados?.payroll?.employeeId===worker.employeeId||(data.titulosFolha||[]).some(title=>title.id===item.entidadeId&&title.employeeId===worker.employeeId)))||(item.tipo==="funcionario"&&item.podeVincular&&item.entidadeId===worker.employeeId)):null;
    if(tituloExistente&&!payrollAdvance){
      showToast("Há um título ou pagamento de folha cadastrado para este funcionário. Revise o vínculo para preservar o custo original.","warn");
      setApropModal(null);
      abrirCandidato(apropModal,(candidatosPorTransacao.get(apropModal.id)||[]).indexOf(tituloExistente));
      return false;
    }
    if(modoConciliacaoRh&&(!podeOperarConcTrabalhista||!worker||rs.some(item=>item.destination!=="obra"||item.category!=="mao_obra"))){
      showToast("O RH deve selecionar o funcionário e a obra para conciliar como Mão de obra.","error");
      return false;
    }
    const autoRule=criarRegra&&padraoRegra.trim()?{pattern:padraoRegra.trim(),direction:movementDirection(apropModal)}:null;
    // D-E: avisa (sem bloquear) quando já há nota ou pedido de mesmo valor na obra.
    const duplicidades=possiveisDuplicidades(data,apropModal,rs);
    if(duplicidades.length&&!window.confirm(textoAvisoDuplicidade(duplicidades)))return false;
    const ok=await executarConciliacaoNoServidor({type:"CONFIRM_ALLOCATION",payload:{transactionId:apropModal.id,allocations:rs,competence:competenciaApropriacao,measurementId:medAlvo?.m?.id||"",worker,autoRule,...(allocationDuplicateIds.length?{duplicateReviewIds:allocationDuplicateIds}:{})}},"O servidor não confirmou o rateio.");
    if(!ok)return false;
    const compraMaterial=Number(apropModal.valor)<0&&rs.some(item=>item.destination==="obra"&&item.category==="material");
    setApropModal(null);setRateios([]);setMedAlvo(null);setRecebedorMaoObraId("");
    const criaResultado=!worker&&categoriasRateio.some(category=>["cost","revenue"].includes(category?.effect));
    showToast(payrollAdvance?"Adiantamento conciliado ao débito bancário.":worker?"Pagamento do funcionário conciliado. O custo do ponto e da folha foi preservado.":compraMaterial?"Conciliação confirmada. Lembre de registrar a entrada física no estoque.":criaResultado?"Conciliação confirmada e classificada no DRE por competência.":"Conciliação confirmada no caixa, preservando o resultado do DRE.");
    return true;
  };

  // Estornos também passam pelo servidor. O motivo é obrigatório para que
  // a reversão tenha evidência auditável e a projeção canônica seja refeita
  // na mesma transação do blob legado.
  const desfazer = async (tr,trigger) => {
    if(tr.vinculo?.tipo==='rentalInvoiceBatch'){
      reversalTrigger.current=trigger;
      setBatchReversal(tr);
      return;
    }
    const motivo=window.prompt("Motivo do estorno da conciliação:","");
    if(motivo===null)return;
    if(!String(motivo).trim()){showToast("Informe o motivo do estorno.","error");return;}
    await executarConciliacaoNoServidor({type:"REVERSE_RECONCILIATION",payload:{transactionId:tr.id,reason:motivo}},"O servidor não confirmou a desvinculação.",resumo=>{
      showToast(resumo?.preservouBaixa?"Vínculo desfeito. A baixa foi mantida.":"Conciliação desfeita.");
    });
  };

  const abrirIgnorar = (alvos,titulo,retorno=null) => {
    ignorarRetorno.current=retorno;
    const ids=[...new Set((alvos||[]).map(item=>typeof item==="string"?item:item.id))];
    const itens=(data.transacoes||[]).filter(t=>ids.includes(t.id)&&t.status==="pendente"&&!reconciliationHold(t));
    if(!itens.length){showToast("Nenhuma transação pendente selecionada.","warn");return;}
    setIgnorarModal({ids:itens.map(t=>t.id),titulo:titulo||"Ignorar transações",motivo:"",valor:itens.reduce((s,t)=>s+Math.abs(Number(t.valor||0)),0)});
  };
  const confirmarIgnorar = async () => {
    const motivo=String(ignorarModal?.motivo||"").trim();
    if(!motivo){showToast("Informe o motivo para manter o histórico auditável.","error");return;}
    const ids=new Set(ignorarModal.ids||[]);
    const alvos=(data.transacoes||[]).filter(t=>ids.has(t.id)&&t.status==="pendente");
    const result=await executarComandoBancario(atual=>({
      type:OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IGNORED,
      idempotencyKey:`bank-ignore-${Date.now()}-${uid()}`,
      payload:{
        reason:motivo,
        targets:(atual.transacoes||[])
          .filter(t=>ids.has(t.id))
          .map(t=>({id:t.id,expectedVersion:Number(t.version||0)})),
      },
    }));
    if(!result?.ok)return;
    setIgnorarModal(null);setSelecionadas([]);showToast(`${contar(alvos.length,"transação ignorada","transações ignoradas")}. Você pode reabri-las na aba Ignoradas.`);
  };
  const reabrir = async (alvos) => {
    const ids=new Set((alvos||[]).map(item=>typeof item==="string"?item:item.id));
    const itens=(data.transacoes||[]).filter(t=>ids.has(t.id)&&t.status==="ignorado");
    if(!itens.length)return;
    if(itens.length>1&&!window.confirm(`Reabrir ${itens.length} transações para nova classificação?`))return;
    const result=await executarComandoBancario(atual=>({
      type:OPERATIONAL_COMMAND.BANK_TRANSACTIONS_REOPENED,
      idempotencyKey:`bank-reopen-${Date.now()}-${uid()}`,
      payload:{
        targets:(atual.transacoes||[])
          .filter(t=>ids.has(t.id))
          .map(t=>({id:t.id,expectedVersion:Number(t.version||0)})),
      },
    }));
    if(!result?.ok)return;
    setSelecionadas([]);setAba("pendentes");showToast(`${contar(itens.length,"transação reaberta","transações reabertas")}.`);
  };

  // Extrato é evidência bancária, inclusive sem conciliação. Arquivá-lo só
  // o remove da fila ativa: as transações e seus vínculos nunca são apagados.
  const arquivarExtrato = (ext) => {
    const n = (data.transacoes||[]).filter(t => t.extratoId===ext.id);
    const conc = n.filter(t => t.status==="conciliado").length;
    if (!podeArquivarExtrato(currentUser?.role)) { showToast("Somente administrador pode arquivar extratos.", "error"); return; }
    const motivo=window.prompt(`Motivo para arquivar "${ext.arquivo}".\n\n${contar(n.length,"transação","transações")}, incluindo ${contar(conc,"conciliada","conciliadas")}, serão preservadas fora da fila ativa.`, "");
    if(motivo===null)return;
    if(!String(motivo).trim()){showToast("Informe o motivo do arquivamento para manter a trilha auditável.","error");return;}
    const agora=new Date().toISOString();
    update({
      ...data,
      extratos:(data.extratos||[]).map(e=>e.id===ext.id?{...e,status:"arquivado",arquivadoEm:agora,arquivadoPorId:currentUser?.id||"",arquivadoPor:currentUser?.nome||currentUser?.email||"Operador",motivoArquivamento:String(motivo).trim()}:e),
      historicoConc:[...(data.historicoConc||[]),eventoHistorico("extrato_arquivado",null,"","arquivado",`Extrato arquivado com ${n.length} transação(ões) preservada(s): ${String(motivo).trim()}`,{extratoId:ext.id,descricao:ext.arquivo,valor:n.reduce((s,t)=>s+Math.abs(Number(t.valor||0)),0),motivo:String(motivo).trim()})],
    });
    showToast("Extrato arquivado; transações preservadas fora da fila ativa.");
  };

  const nomeObra = (id) => (data.obras.find(o=>o.id===id)?.name) || "-";
  const alternarSelecao=id=>setSelecionadas(lista=>lista.includes(id)?lista.filter(item=>item!==id):[...lista,id]);
  const alternarTodas=()=>setSelecionadas(todosSelecionados?[]:selecionaveis.map(t=>t.id));
  const rotuloAcao={importacao_revertida:"Importação revertida",extrato_vinculado_conta:"Extrato vinculado à conta",extrato_importado:"Extrato importado",extrato_arquivado:"Extrato arquivado",conciliada:"Conciliação confirmada",conciliacao_desfeita:"Conciliação desfeita",ignorada:"Transação ignorada",ignorada_em_lote:"Ignorada em lote",reaberta:"Transação reaberta",reaberta_em_lote:"Reaberta em lote",conciliacao_legada:"Conciliação anterior",ignorado_legado:"Ignorada anteriormente"};
  const corAcao=acao=>acao==="conciliada"||acao==="extrato_importado"?C.green:acao.includes("desfeita")||acao.includes("reaberta")?C.blue:acao.includes("ignorada")?C.orange:acao.includes("excluido")?C.red:C.muted;

  const renderTransactionReview=(tr,controls)=><ReconciliationReview key={tr.id} data={data} transaction={tr}
    analysis={analisesPorTransacao.get(tr.id)} reason={falhasAutomaticas[tr.id]||automacaoPorTransacao.get(tr.id)?.motivo}
    fmt={fmt} busy={conciliando} canOperate={podeOperarConc}
    onLink={(eventId,amount)=>executarConciliacaoNoServidor({type:"LINK_PARTIAL_CASH",payload:{transactionId:tr.id,eventId,amount}},"Não foi possível vincular o lançamento.")}
    onSaving={setReviewSaving}
    {...controls}
    onCandidate={candidate=>{
      const index=(candidatosPorTransacao.get(tr.id)||[]).findIndex(item=>item.tipo===candidate.tipo&&item.entidadeId===candidate.entidadeId&&item.pagamentoId===candidate.pagamentoId);
      if(index>=0)abrirCandidato(tr,index);
      else showToast("A sugestão mudou. Feche e abra a revisão novamente.","warn");
    }}
    onCreate={()=>{Number(tr.valor)>0?abrirValidarEntrada(tr):abrirApropriacao(tr);}}
    onTransfer={()=>setTransferModal({trId:tr.id})}/>;
  const resolveInterLink=({link,date,amountCents})=>{
    if(link?.state!=="linked")return link||{state:"not-imported"};
    const tr=(data.transacoes||[]).find(item=>item.id===link.transactionId&&item.contaBancariaId===link.accountId);
    if(!tr||tr.data!==date||Math.round(Number(tr.valor)*100)!==amountCents||tr.importReversal||
      (data.extratos||[]).some(item=>item.id===tr.extratoId&&item.status==="arquivado"))return {state:"ambiguous"};
    return {...link,status:tr.status};
  };
  const saveInterMovement=async (action,payload)=>{
    if(reviewLocked||interSaveRef.current||activeCompany()!=="mrc")return {ok:false,error:"Aguarde a operação atual."};
    interSaveRef.current=true;
    setInterSaving(true);
    setAutomacaoAtiva(false);
    try{
      const synced=await update({__aguardarFila:true});
      if(!synced?.ok)return {ok:false,error:"Conclua o salvamento pendente e tente novamente."};
      if(activeCompany()!=="mrc")return {ok:false};
      const result=await action(payload);
      if(activeCompany()!=="mrc")return {ok:false};
      if(result.ok&&result.sections)await update({__adotarServidorPatch:true,sections:result.sections,updatedAt:result.updatedAt});
      return result;
    }finally{
      interSaveRef.current=false;
      setInterSaving(false);
    }
  };
  if(pilotOpen)return <Suspense fallback={<LoadingState label="piloto"/>}><OperationalPilot data={data} mode="conciliacao" scope={{accountId:accountFilter}} automationRows={filaAutomatica} notes={pilotNotes} onNotes={setPilotNotes} onClose={()=>setPilotOpen(false)}/></Suspense>;

  return (
    <div className="anim reconciliation-workspace">
      {statementToLink&&canLinkStatement&&<BankStatementLink data={data} statement={statementToLink}
        onClose={()=>setStatementLinkId(null)}
        onCreate={()=>{setStatementLinkId(null);setContaBancariaModal({nome:statementToLink.banco,banco:statementToLink.banco,conta:statementToLink.conta,tipo:"corrente",ativa:true,saldoInicial:0});}}
        onSave={async command=>{const result=await executarComandoBancario(command);if(result.ok)showToast("Extrato vinculado à conta.");return result;}}/>}
      {reversalId&&<Suspense fallback={<LoadingState label="prévia da reversão"/>}><BankImportReversal data={data} statementId={reversalId} user={currentUser} dispatchCommand={dispatchCommand} onClose={()=>setReversalId(null)}/></Suspense>}
      {cleanupScope!==null&&<BankAccountCleanup scope={cleanupScope} user={currentUser} update={update} showToast={showToast} onClose={()=>setCleanupScope(null)}/>}

      {importPreview&&<Modal title="Prévia da importação do extrato" wide onClose={()=>!confirmingImport&&setImportPreview(null)}><BankImportPreview data={data} prepared={importPreview} pending={confirmingImport} onCancel={()=>setImportPreview(null)} onConfirm={confirmarImportacao}/></Modal>}
      {interAvailable&&interOpen&&<InterMrcStatement today={today()} onClose={()=>setInterOpen(false)}
        resolveLink={resolveInterLink} reviewBusy={reviewLocked}
        onConfirmMatch={evidence=>saveInterMovement(confirmarCorrespondenciaInter,evidence)}
        onImportMovement={movement=>saveInterMovement(importarMovimentoInter,movement)}
        renderReview={(id,controls)=>{
          const tr=(data.transacoes||[]).find(item=>item.id===id);
          if(!tr)return null;
          return <>
            {tr.status==="pendente"&&Number(tr.valor)>0&&<div><Button variant="secondary" disabled={reviewLocked||!podeOperarConc||!!reconciliationHold(tr)||isDateInClosedPeriod(data,tr.data)}
              onClick={()=>setRentalReceiptId(tr.id)}>Recebimento de locação</Button></div>}
            {renderTransactionReview(tr,controls)}
          </>;
        }}/>}
      {interStatementOpen&&<InterStatementDialog accounts={(data.contasBancarias||[]).filter(account=>account.ativa!==false&&account.tipo!=='caixa')}
        onClose={()=>setInterStatementOpen(false)} beforeImport={async()=>!!(await update({__aguardarFila:true}))?.ok}
        onImport={async result=>{
          if(result.sections)await update({__adotarServidorPatch:true,sections:result.sections,updatedAt:result.updatedAt});
          else if(result.data)await update({__adotarServidor:true,data:result.data,updatedAt:result.updatedAt});
          const summary=result.summary||{};
          showToast(result.idempotent?'Os movimentos do Inter já estão registrados.':
            `${contar(summary.imported||0,'movimento importado','movimentos importados')} · ${contar(summary.automaticallyReconciled||0,'conciliado automaticamente','conciliados automaticamente')}`);
          setInterStatementOpen(false);
        }}/>}
      <PageHero
        title={modoConciliacaoRh?"Conciliação da folha":"Conciliação Bancária"}
        description={modoConciliacaoRh?"Confira os PIX com cadastro, ponto e obra.":"Correspondências seguras são automáticas. Revise as divergências."}
        actions={modoConciliacaoRh?null:<>
          {interAvailable&&<Button aria-describedby="inter-sync-help" disabled={reviewLocked||importando||confirmingImport||confirmandoLote} onClick={conciliarPeloInter}>
            {interSyncing?"Conciliando pelo Inter…":"Conciliar pelo Inter"}
          </Button>}
          {interAvailable&&<Button variant="secondary" disabled={conciliando||interSyncing} onClick={()=>{setAutomacaoAtiva(false);setInterOpen(true);}}>Consultar Inter</Button>}
          {!interAvailable&&podeConsultarInter&&<Button variant="secondary" disabled={reviewLocked||importando} onClick={()=>setInterStatementOpen(true)}>Consultar Banco Inter</Button>}
          <input ref={importFileRef} type="file" accept=".ofx,.qfx,.csv,.xlsx" onChange={e=>{const file=e.target.files?.[0];e.target.value="";importar(file);}} hidden/>
          <Button variant={interAvailable?"outline":undefined} disabled={importando||interSyncing} onClick={()=>importFileRef.current?.click()}>
            <Ic n="download" s={12} color="currentColor"/>{importando?"Lendo extrato...":"Importar extrato"}
          </Button>
        </>}
      />
      {interAvailable&&<p id="inter-sync-help">Busca os últimos 31 dias e concilia os movimentos com correspondência segura no ERP.</p>}
      {interAvailable&&interReport&&<div role="status" className="flex flex-col gap-1">
        <p>Inter final {interReport.accountSuffix} · {fmtDateFull(interReport.period.start)} a {fmtDateFull(interReport.period.end)}</p>
        <p>{contar(interReport.checked,"movimento conferido","movimentos conferidos")} · {contar(interReport.automaticallyReconciled||0,"conciliado","conciliados")} · {contar(interReport.pendingReview||0,"novo para revisar","novos para revisar")} · {contar(interReport.duplicates||0,"já registrado","já registrados")}</p>
        {!!interReport.possibleDuplicates&&<p>{contar(interReport.possibleDuplicates,"possível duplicidade","possíveis duplicidades")} fora da importação. Compare em Consultar Inter com o extrato já importado.</p>}
      </div>}



      {bankOrigin&&<section className="financial-bank-origin" aria-label="Origem da revisão bancária"><details><summary>Origem: {bankOrigin.label||"Registro financeiro"} · {automacaoAtiva?"Automação ativa":"Automação pausada"}</summary><p>{bankOrigin.start?"A fila mostra os movimentos da conta e do período do DRE, conforme a situação selecionada.":bankOrigin.unavailable?"Há referência bancária indisponível neste recorte. Confira o vínculo na origem antes de prosseguir.":bankOrigin.transactionIds?.length?"Movimentos vinculados por identidade. A situação selecionada continua sendo respeitada.":"Sem movimento bancário vinculado. Localize o extrato e compare com o pagamento já registrado antes de confirmar qualquer vínculo."}</p><p>A abertura desta consulta pausa a automação; nenhuma conciliação é confirmada pelo atalho.</p><Button variant="secondary" onClick={()=>setBankOrigin(null)}>Mostrar outros movimentos</Button></details>{bankOrigin.unavailable>0&&<p role="status">Movimento de origem indisponível no acesso atual. Confira o vínculo na origem ou use o botão de retorno no início da tela.</p>}</section>}

      <dl className="mrc-kpi-strip mrc-kpi-strip--summary reconciliation-kpis" aria-label="Resumo da conciliação">
        {[
          ["Pendentes",contar(calc.pendentes,"movimento","movimentos"),calc.pendentes>0?"warning":undefined,calc.pendentes>0?"Aguardam revisão":"Nada para revisar"],
          ["A classificar",fmt(calc.valorPendente),undefined,"Valor dos pendentes, sem sinal"],
          ["Revisado",`${new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0}).format(calc.pct||0)}%`,undefined,`${contar(calc.conciliadas+calc.ignoradas,"conciliado ou ignorado","conciliados ou ignorados")} de ${calc.total}`],
        ].map(([label,value,tone,detail])=><div key={label} className="mrc-kpi-strip__item" data-tone={tone}>
          <dt className="mrc-kpi__label">{label}</dt>
          <dd className="mrc-kpi__value">{value}</dd>
          <dd className="mrc-kpi__detail">{detail}</dd>
        </div>)}
      </dl>

      {podeVincularLocacao&&rentalInvoiceFromFinance&&<p className="mrc-scope-note" role="status">
        {rentalInvoiceFromFinance.number} · Saldo {fmt(rentalInvoiceOpenCents(rentalInvoiceFromFinance)/100)}. Na entrada do cliente, escolha Recebimento de locação.
      </p>}



      <TabRow tabs={modoConciliacaoRh
        ?[["pendentes",`PIX a confirmar · ${calc.pendentes}`],["quinzena","Quinzena"],["conciliadas",`Confirmados · ${calc.conciliadas}`],["historico","Histórico"]]
        :[["pendentes",`Revisar · ${revisar.length + parciais.length}`],["identificados",`Identificados · ${identificados.length + automaticasConcluidas.length}`],["conciliadas",`Conciliados · ${calc.conciliadas}`]]} active={aba} onChange={setAba}/>
      {!modoConciliacaoRh&&<details className="reconciliation-support"><summary>Mais opções · extratos, regras e histórico</summary><TabRow tabs={[["quinzena","Quinzena"],["ignoradas",`Ignoradas · ${calc.ignoradas}`],["extratos",`Extratos · ${(data.extratos||[]).length}`],["regras","Regras"],["fechamentos","Fechamentos"],["historico","Histórico"]]} active={aba} onChange={setAba}/></details>}

      {!modoConciliacaoRh&&<TaskDisclosure summary={<><span>Consultas e automação</span><span> · {conciliando?"Conferindo movimentos":automacaoAtiva?"Automação ativa":"Automação pausada"}{Object.keys(falhasAutomaticas).length>0?" · Há falhas para revisar":""}</span></>}>
      {!modoConciliacaoRh && <section className="reconciliation-automation" aria-label="Estado da automação">
        <div><strong>{conciliando ? "Conferindo e conciliando movimento…" : automacaoAtiva ? "Identificação e conciliação automáticas ativas" : "Conciliação automática pausada"}</strong>
          <details><summary>Como funciona a automação</summary><p>O servidor cruza Pix, CPF/CNPJ, cadastros, valores e datas após importar o extrato, mesmo com a tela fechada. Casos duvidosos ficam para revisão.</p><p>Pausar afeta somente a conferência desta tela; novas importações continuam no servidor.</p></details>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Btn size="sm" v="secondary" disabled={!!data.localCompanySimulation?.enabled||conciliando||reviewSaving} onClick={() => setAutomacaoAtiva(value => !value)}>{automacaoAtiva ? "Pausar automação" : "Retomar automação"}</Btn>
          {Object.keys(falhasAutomaticas).length > 0 && <Btn size="sm" v="secondary" disabled={conciliando||reviewSaving} onClick={() => {Object.keys(falhasAutomaticas).forEach(id => tentativasAutomaticas.current.delete(id));setFalhasAutomaticas({});}}>Tentar novamente as falhas</Btn>}
        </div>
      </section>}
      <DreReconciliationMirror currentUser={currentUser} update={update}/>
      {!modoConciliacaoRh&&<div><Button variant="secondary" disabled={conciliando||reviewSaving||transacaoCommandPending||importando} onClick={()=>setPilotOpen(true)}>Abrir piloto de conferência</Button></div>}
      </TaskDisclosure>}

      {!["extratos","regras","fechamentos"].includes(aba)&&<WorkspaceCommandBar label="Comandos da conciliação">
        <FilterInput fieldClassName="reconciliation-search" label="Buscar na conciliação" value={buscaConc} onChange={e=>setBuscaConc(e.target.value)} placeholder={aba==="historico"?"Buscar ação, operador ou transação...":"Buscar categoria, obra, fornecedor, funcionário ou data..."}/>
        <WorkspaceFilters>
          {!modoConciliacaoRh&&accountsReview.length>0&&<FilterSelect label="Conta da fila" value={accountFilter} onChange={event=>setAccountFilter(event.target.value)} options={[{value:"",label:"Todas as contas"},...accountsReview.map(account=>({value:account.id,label:`${account.nome} · ${contar(account.pending,"pendente","pendentes")}`}))]}/>}
          {(filaPendente||historicReview)&&<FilterSelect label="Motivo da revisão" value={visibleDivergence} onChange={event=>{setDivergence(event.target.value);setLimiteVisivel(30);setSelecionadas([]);}} options={divergenceOptions.map(([value,label])=>({value,label:`${label} · ${transacoes.filter(tr=>hasDivergence(tr,value)).length}`}))}/>}
        {aba!=="historico"&&!modoConciliacaoRh&&<FilterSelect fieldClassName="reconciliation-type" label="Tipo de movimento" value={tipoMovimento} onChange={e=>{setTipoMovimento(e.target.value);setFiltroCategoria("");}} options={[{value:'todos',label:'Entradas e saídas'},{value:'entradas',label:'Somente entradas'},{value:'saidas',label:'Somente saídas'}]}/>}
        {["pendentes","identificados","conciliadas","ignoradas"].includes(aba)&&!modoConciliacaoRh&&<CategoryCombobox label="Filtrar categoria" options={categoriasFila} value={filtroCategoria} onChange={setFiltroCategoria} clearable/>}
          {!modoConciliacaoRh&&accountsReview.length>0&&<p className="mrc-scope-note reconciliation-import-note">Última importação: {(()=>{const dates=accountsReview.filter(account=>!accountFilter||account.id===accountFilter).map(account=>account.lastImport).filter(Boolean).sort();return dates.length?new Date(dates.at(-1)).toLocaleString("pt-BR"):"Sem importação registrada";})()}</p>}
        </WorkspaceFilters>
        {!modoConciliacaoRh&&["pendentes","ignoradas"].includes(aba)&&<Button type="button" variant="secondary" className="reconciliation-toolbar__select-all" onClick={alternarTodas}>{todosSelecionados?"Desmarcar todas":"Selecionar todas"}</Button>}
        {!modoConciliacaoRh&&aba==="pendentes"&&transacoesElegiveisLote.length>0&&<Btn size="sm" onClick={()=>setLoteProntoModal({excluidas:new Set()})}><Ic n="check"/> Revisar e confirmar em lote · {transacoesElegiveisLote.length}</Btn>}
        {!modoConciliacaoRh&&aba==="pendentes"&&selecionadas.length>0&&<Btn size="sm" v="secondary" onClick={()=>abrirIgnorar(selecionadas,"Ignorar selecionadas")}>Ignorar selecionadas · {selecionadas.length}</Btn>}
        {!modoConciliacaoRh&&aba==="pendentes"&&transacoes.length>0&&<RecordMore label="Mais ações da fila" className="record-more--end reconciliation-queue-more" onToggle={event=>{if(event.currentTarget.open)event.currentTarget.querySelector(":scope > div")?.scrollIntoView?.({block:"nearest"});}}><Btn size="sm" v="destructive" onClick={event=>{const menu=event.currentTarget.closest("details");if(menu)menu.open=false;abrirIgnorar(transacoes,"Ignorar fila de revisão",menu?.querySelector("summary")||null);}}>Ignorar fila de revisão · {transacoes.length}</Btn></RecordMore>}
        {!modoConciliacaoRh&&aba==="ignoradas"&&selecionadas.length>0&&<Btn size="sm" v="primary" onClick={()=>reabrir(selecionadas)}>Reabrir selecionadas · {selecionadas.length}</Btn>}
      </WorkspaceCommandBar>}

      {aba==="quinzena"&&<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Resumo auditável da quinzena · {periodoQuinzenaConc.periodoPonto}</p>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Folha, liquidações e PIX conciliados; o pagamento não reconhece custo novamente.</p>
          <div style={{display:"grid",gridTemplateColumns:formGrid(4),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}>{[["Previsto",fmt(resumoQuinzena.totalPrevisto),C.text],["Pago",fmt(resumoQuinzena.totalPago),C.green],["Saldo pendente",fmt(resumoQuinzena.saldoPendente),resumoQuinzena.saldoPendente?C.orange:C.green],["Operários",resumoQuinzena.totalOperarios,C.blue]].map(([label,value,color])=><div key={label} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>{label}</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color,marginTop:"var(--arcd-space-half)"}}>{value}</p></div>)}</div>
        </div>
        <div className="scroll-x" style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
          <table className="arcd-data-table__table" style={{width:"100%",minWidth:580,borderCollapse:"collapse"}}><thead><tr>{["Pessoa","Obra","Previsto","Pago","Saldo"].map(label=><th key={label} style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",textAlign:label==="Pessoa"||label==="Obra"?"left":"right",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{label}</th>)}</tr></thead><tbody>{resumoQuinzena.porPessoa.length?resumoQuinzena.porPessoa.map(row=><tr key={row.pessoaId}><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{row.nome}{row.pixTitular&&<small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Titular PIX: {row.pixTitular}</small>}</td><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{(data.obras||[]).find(item=>item.id===row.obraId)?.name||"Não definida"}</td><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",textAlign:"right",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{fmt(row.previsto)}</td><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",textAlign:"right",color:C.green,borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{fmt(row.pago)}</td><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,textAlign:"right",color:row.saldo?C.orange:C.green,borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{fmt(row.saldo)}</td></tr>):<tr><td colSpan="5" style={{padding:"var(--arcd-space-4)",textAlign:"center",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)"}}>Nenhum título de folha nesta quinzena.</td></tr>}</tbody></table>
        </div>
        {(resumoQuinzena.pagamentosParciais.length||resumoQuinzena.foraCompetencia.length||resumoQuinzena.pixTitularDivergente.length)>0&&<p style={{fontSize:"var(--arcd-type-caption)",color:C.orange,fontWeight:600}}>Atenção: {contar(resumoQuinzena.pagamentosParciais.length,"pagamento","pagamentos")} parcial(is), {resumoQuinzena.foraCompetencia.length} fora da competência e {resumoQuinzena.pixTitularDivergente.length} PIX com titular divergente.</p>}
      </div>}

      {aba==="extratos"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          {data.localCompanySimulation?.enabled&&currentUser?.role==='admin'&&!currentUser.obraId&&<FormSection title="Limpeza da conciliação na cópia local">
            <p>Simulação local: a limpeza retira extratos, vínculos e valores criados pela conciliação somente desta cópia.</p>
            {(data.transacoes||[]).some(row=>!row.contaBancariaId)&&<Button variant="destructive" onClick={()=>setCleanupScope('unassigned')}>Apagar conciliação dos movimentos sem conta</Button>}
          </FormSection>}
          {canLinkStatement&&unassignedStatements.length>0&&<FormSection title="Extratos sem conta vinculada">
            {unassignedStatements.map(statement=><div key={statement.id} className="flex flex-wrap items-center gap-2">
              <span className="break-words">{statement.arquivo}</span>
              <Button variant="secondary" onClick={()=>{setAutomacaoAtiva(false);setStatementLinkId(statement.id);}}>Vincular à conta</Button>
            </div>)}
          </FormSection>}
          {/* Cadastro compacto de contas bancárias */}
          <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-2)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Contas bancárias cadastradas</p>
              {podeOperarConc&&<Btn size="sm" onClick={()=>setContaBancariaModal({nome:"",banco:"",agencia:"",conta:"",tipo:"corrente",titular:"",documentoTitular:"",pixKey:"",ativa:true,saldoInicial:0})}><Ic n="plus"/> Nova conta</Btn>}
            </div>
            {(data.contasBancarias||[]).length===0
              ? <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Nenhuma conta cadastrada ainda. Cadastre para poder identificar transferências entre contas e fechar o período.</p>
              : <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                  {(data.contasBancarias||[]).map(c=>(
                    <div key={c.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-2)"}}>
                      <div>
                        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{c.nome} {!c.ativa&&<Badge color={C.muted}>Inativa</Badge>}</p>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>{c.banco||"-"} · Ag {c.agencia||"-"} · Conta {c.conta||"-"} · {c.titular||"sem titular"}</p>
                      </div>
                      <div style={{display:"flex",gap:"var(--arcd-space-1)"}}>
                        <Btn size="sm" v="secondary" onClick={()=>setContaBancariaModal(c)}>Editar</Btn>
                        <Btn size="sm" v="secondary" onClick={()=>alternarAtivaContaBancaria(c)}>{c.ativa?"Desativar":"Ativar"}</Btn>
                        {data.localCompanySimulation?.enabled&&currentUser?.role==='admin'&&!currentUser.obraId&&<Button variant="destructive" size="sm" onClick={()=>setCleanupScope(String(c.id))}>Apagar conciliação e valores</Button>}
                      </div>
                    </div>
                  ))}
                </div>}
          </div>

          {/* Importar novo extrato para uma conta específica */}
          {(data.contasBancarias||[]).length>0&&(
            <label style={{display:"grid",gap:"var(--arcd-space-2)",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2)"}}>
              <span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600}}>Importar para a conta:</span>
              <SelectControl value={contaBancariaImport} onChange={e=>setContaBancariaImport(e.target.value)}>
                <option value="">Sem conta definida</option>
                {(data.contasBancarias||[]).filter(c=>c.ativa).map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
              </SelectControl>
            </label>
          )}

          <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",cursor:"pointer"}}>
            <input type="checkbox" checked={mostrarArquivados} onChange={e=>setMostrarArquivados(e.target.checked)}/> Mostrar extratos arquivados
          </label>

          {(data.extratos||[]).filter(e=>mostrarArquivados||e.status!=="arquivado").length===0
            ? <div style={{padding:"var(--arcd-space-6)",textAlign:"center",border:`var(--arcd-border-width) dashed var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>Nenhum extrato importado.</div>
            : <div className="scroll-x" style={{border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
                <table className="arcd-data-table__table" style={{width:"100%",minWidth:760,borderCollapse:"collapse",background:"var(--arcd-surface-card)"}}>
                  <thead><tr>{["Arquivo / banco","Conta","Período","Transações","Importado em","Status",""].map(h=><th key={h} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:h==="Transações"?"right":"left",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`}}>{h}</th>)}</tr></thead>
                  <tbody>
                    {(data.extratos||[]).filter(e=>mostrarArquivados||e.status!=="arquivado").slice().sort((a,b)=>String(b.importadoEm||"").localeCompare(String(a.importadoEm||""))).map(e=>{
                      const importedRows=(data.transacoes||[]).filter(t=>t.extratoId===e.id);
                      const conc=importedRows.filter(t=>t.status==="conciliado").length;
                      const reversed=importedRows.filter(t=>t.importReversal).length;
                      const pending=importedRows.filter(t=>["pendente","parcial"].includes(t.status)).length;
                      return <tr key={e.id}>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{e.banco||e.arquivo}<small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>{e.arquivo}</small></td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{(data.contasBancarias||[]).find(c=>c.id===e.contaBancariaId)?.nome||e.conta||"-"}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{e.dataInicio?`${fmtDateFull(e.dataInicio)} a ${fmtDateFull(e.dataFim)}`:"-"}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,textAlign:"right",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{e.qtd}{conc>0&&<small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:C.green,fontWeight:600}}>{contar(conc,"conciliada","conciliadas")}</small>}<small className="block">{contar(pending,"pendente","pendentes")}</small></td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{e.importadoEm?new Date(e.importadoEm).toLocaleString("pt-BR"):"-"}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><Badge color={e.status==="arquivado"?C.muted:C.green}>{e.status==="arquivado"?"Arquivado":reversed?reversed===importedRows.length?"Revertida":"Reversão parcial":"Ativo"}</Badge></td>
                        <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{e.status!=="arquivado"&&<Btn size="sm" v="secondary" onClick={()=>arquivarExtrato(e)}>Arquivar</Btn>}<Button variant="secondary" onClick={()=>setReversalId(e.id)}>Revisar reversão</Button></td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>}
        </div>
      )}

      {aba==="historico"&&(historicoConc.length===0?<div style={{padding:"var(--arcd-space-6)",textAlign:"center",border:`var(--arcd-border-width) dashed var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>O histórico começará a registrar as próximas operações.</div>:<div className="scroll-x overflow-x-auto" style={{border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)"}}><table className="arcd-data-table__table" style={{width:"100%",minWidth:920,borderCollapse:"collapse",background:"var(--arcd-surface-card)"}}><thead><tr>{["Data e hora","Ação","Transação / extrato","Valor","Mudança","Operador","Detalhes"].map(h=><th key={h} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:h==="Valor"?"right":"left",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`}}>{h}</th>)}</tr></thead><tbody>{historicoConc.slice(0,limiteVisivel).map(item=><tr key={item.id}><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",whiteSpace:"nowrap",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{new Date(item.criadoEm).toLocaleString("pt-BR")}</td><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><Badge color={corAcao(item.acao)}>{rotuloAcao[item.acao]||item.acao}</Badge></td><td title={item.descricao} style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,maxWidth:270,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{item.descricao||"-"}</td><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,textAlign:"right",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{item.valor?fmt(Math.abs(item.valor)):"-"}</td><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{item.statusAnterior||"-"} → {item.statusNovo||"-"}</td><td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{item.operador||"Sistema"}</td><td title={item.detailsText} style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",maxWidth:290,overflowWrap:"anywhere",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{item.detailsText||"-"}</td></tr>)}</tbody></table>{historicoConc.length>limiteVisivel&&<button onClick={()=>setLimiteVisivel(v=>v+50)} style={{width:"100%",border:0,borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,padding:"var(--arcd-space-2)",background:"var(--arcd-surface-card)",color:C.blue,fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>Carregar mais registros</button>}</div>)}

      {aba==="regras"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.5,maxWidth:560}}>
              Regras viram só uma <strong>sugestão</strong> na fila - nunca conciliam sozinhas.
              Cada regra guarda quantas vezes foi aplicada, confirmada e rejeitada.
            </p>
            {podeCriarRegra(currentUser?.role)&&<Btn size="sm" onClick={()=>setRegraModal({nome:"",ativa:true,prioridade:0,padrao:"",direction:"saida",destino:"obra",obraId:"",categoria:"outros",exigirConfirmacao:true})}><Ic n="plus"/> Nova regra</Btn>}
          </div>
          {(data.regrasConc||[]).length===0
            ? <div style={{padding:"var(--arcd-space-6)",textAlign:"center",border:`var(--arcd-border-width) dashed var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>Nenhuma regra criada ainda.</div>
            : <div className="scroll-x" style={{border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
                <table className="arcd-data-table__table" style={{width:"100%",minWidth:760,borderCollapse:"collapse",background:"var(--arcd-surface-card)"}}>
                  <thead><tr>{["Regra","Destino","Ativa","Aplicações","Confirmações","Rejeições",""].map(h=><th key={h} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"left",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`}}>{h}</th>)}</tr></thead>
                  <tbody>
                    {(data.regrasConc||[]).map(r=>
                      <tr key={r.id}>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{r.nome||"Sem nome"}<small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>contém "{r.padrao}"</small></td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{r.destino==="obra"?nomeObra(r.obraId):"Empresa"} · {r.categoria}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><Badge color={r.ativa?C.green:C.muted}>{r.ativa?"Ativa":"Inativa"}</Badge></td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{r.aplicacoes||0}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:C.green,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{r.confirmacoes||0}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:C.orange,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{r.rejeicoes||0}</td>
                        <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",whiteSpace:"nowrap",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                          <Btn size="sm" v="secondary" onClick={()=>setRegraModal({...r,direction:r.direction||(findReconciliationCategory(data,{direction:"entrada",destination:r.destino,category:r.categoria})?"entrada":"saida")})}>Editar</Btn>{" "}
                          <Btn size="sm" v="secondary" onClick={()=>alternarAtivaRegra(r)}>{r.ativa?"Desativar":"Ativar"}</Btn>{" "}
                          {podeElevado&&<Btn size="sm" v="destructive" onClick={()=>excluirRegra(r)}><Ic n="trash"/></Btn>}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>}
        </div>
      )}

      {aba==="fechamentos"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          {(data.contasBancarias||[]).length===0
            ? <div style={{padding:"var(--arcd-space-6)",textAlign:"center",border:`var(--arcd-border-width) dashed var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>Cadastre uma conta bancária na aba Extratos para poder fechar um período.</div>
            : <div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-2)"}}>
                {(data.contasBancarias||[]).map(c=>
                  <Btn key={c.id} size="sm" v="secondary" onClick={()=>abrirFechamento(c.id)}>Fechar período · {c.nome}</Btn>
                )}
              </div>}
          {(data.fechamentosBancarios||[]).length===0
            ? <div style={{padding:"var(--arcd-space-6)",textAlign:"center",border:`var(--arcd-border-width) dashed var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>Nenhum fechamento registrado ainda.</div>
            : <div className="scroll-x" style={{border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
                <table className="arcd-data-table__table" style={{width:"100%",minWidth:820,borderCollapse:"collapse",background:"var(--arcd-surface-card)"}}>
                  <thead><tr>{["Conta","Período","Saldo calculado","Saldo do banco","Diferença","Status",""].map(h=><th key={h} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"left",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`}}>{h}</th>)}</tr></thead>
                  <tbody>
                    {(data.fechamentosBancarios||[]).slice().sort((a,b)=>String(b.dataFim||"").localeCompare(String(a.dataFim||""))).map(f=>
                      <tr key={f.id}>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{(data.contasBancarias||[]).find(c=>c.id===f.contaBancariaId)?.nome||"-"}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{fmtDateFull(f.dataInicio)} a {fmtDateFull(f.dataFim)}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{fmt(deCentavos(f.saldoCalculadoCentavos))}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{f.saldoBancoCentavos!=null?fmt(deCentavos(f.saldoBancoCentavos)):"-"}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",fontSize:"var(--arcd-type-table)",fontWeight:600,color:Math.abs(f.diferencaCentavos||0)<=1?C.green:C.red,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{fmt(deCentavos(f.diferencaCentavos||0))}</td>
                        <td style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><Badge color={f.status==="fechado"?C.green:C.orange}>{f.status==="fechado"?"Fechado":"Reaberto"}</Badge></td>
                        <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{f.status==="fechado"&&podeElevado&&<Btn size="sm" v="secondary" onClick={()=>reabrirFechamento(f)}>Reabrir</Btn>}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>}
        </div>
      )}

      {reviewNotice&&<p role="status">{reviewNotice}</p>}
      <div className="reconciliation-desk" data-review-open={Boolean(reviewTransaction)}>
      {["pendentes","identificados","conciliadas","ignoradas"].includes(aba)&&(filteredTransactions.length===0
        ? <div className="reconciliation-empty"><Ic n={aba==="pendentes"?"check":"receipt"} s={20} color={aba==="pendentes"?C.green:C.muted}/><p>{aba==="pendentes"&&!buscaConc&&!filtroCategoria&&tipoMovimento==="todos"?"Nenhum movimento precisa de revisão":"Nenhuma transação neste filtro"}</p><span>{aba==="pendentes"&&!buscaConc&&!filtroCategoria&&tipoMovimento==="todos"?"As correspondências seguras estão na aba Identificados.":"Ajuste a busca, a categoria ou o tipo de movimento."}</span></div>
        : <div className="scroll-x reconciliation-queue" role="region" aria-label="Movimentos da conciliação" tabIndex={0}>
            <table className="arcd-data-table__table reconciliation-table">
              <thead><tr>
                <th className="reconciliation-table__select">{!modoConciliacaoRh&&["pendentes","ignoradas"].includes(aba)&&<input aria-label="Selecionar todas as transações" type="checkbox" checked={todosSelecionados} onChange={alternarTodas}/>}</th>
                {["Data","Movimento",...(filaPendente?["Identificação e correspondência"]:["Classificação"]),"Valor","Ações"].map(h=><th key={h} className={h==="Valor"||h==="Ações"?"is-right":""}>{h}</th>)}
              </tr></thead>
              <tbody>{transacoesVisiveis.map(tr=>{
                const entrada=Number(tr.valor)>0,sug=tr.status==="pendente"?sugerirRateio(tr,data.regrasConc,data.aprendizadoConc):null;
                const hold=reconciliationHold(tr);
                const hasPartialLinks=activeCashAllocations(data).some(link=>link.transactionId===tr.id);
                const candidatas=filaPendente?(candidatosPorTransacao.get(tr.id)||[]):[];
                const melhor=candidatas[0];
                const analise=analisesPorTransacao.get(tr.id);
                const melhorEhPixMaoDeObra=melhor?.tipo==="maoObraPonto";
                const pixFuncionario=findRegisteredEmployeePix(tr,data.employees);
                const tituloFolhaIndex=candidatas.findIndex((item,index)=>item.tipo==="tituloFolha"&&(index===0||(pixFuncionario&&(data.titulosFolha||[]).some(title=>title.id===item.entidadeId&&title.employeeId===pixFuncionario.employee.id))));
                const principal=tituloFolhaIndex>=0?candidatas[tituloFolhaIndex]:melhor;
                const classificacaoConfirmada=tr.status==="conciliado"?confirmedClassificationContext(data,tr):null;
                const companyDuplicate=companyDuplicateById.get(tr.id);
                const reviewExisting=tr.status==="pendente"&&Boolean(companyDuplicate?.candidates.length);
                const corMovimento=entrada?C.green:pixFuncionario?C.yellow:C.red;
                const acoesAbertas=acoesTransacaoAberta===tr.id;
                const abrirAcaoPrincipal=()=>{
                  if(tituloFolhaIndex>=0){abrirCandidato(tr,tituloFolhaIndex);return;}
                  if(reviewExisting){openDuplicateReview(tr);return;}
                  if(melhor?.podeVincular){abrirCandidato(tr);return;}
                  if(modoConciliacaoRh){melhor&&melhor.tipo==="tituloFolha"?abrirCandidato(tr):abrirApropriacao(tr);return;}
                  if(pixFuncionario&&!entrada){abrirApropriacao(tr);return;}
                  if(melhor){melhorEhPixMaoDeObra?abrirApropriacao(tr):abrirCandidato(tr);return;}
                  entrada?abrirValidarEntrada(tr):abrirApropriacao(tr);
                };
                const rotuloPrincipal=reviewExisting&&tituloFolhaIndex<0?"Conferir pagamentos existentes":principal?.podeVincular?"Vincular existente":tituloFolhaIndex>=0?"Revisar folha":modoConciliacaoRh?"Confirmar funcionário":pixFuncionario&&!entrada?"Confirmar PIX":melhorEhPixMaoDeObra?"Confirmar PIX":melhor?"Revisar sugestão":entrada?"Validar entrada":"Classificar saída";
                return <tr key={tr.id} className="reconciliation-row" data-selected={selecionadas.includes(tr.id)} data-reviewing={reviewId===tr.id} data-pix={Boolean(pixFuncionario)} data-direction={entrada?"in":"out"}>
                  <td className="reconciliation-cell reconciliation-cell--select">{!modoConciliacaoRh&&["pendentes","ignoradas"].includes(aba)&&<input aria-label={`Selecionar ${tr.descricao}`} type="checkbox" disabled={Boolean(hold)||tr.status==="parcial"} checked={selecionadas.includes(tr.id)} onChange={()=>alternarSelecao(tr.id)}/>}</td>
                  <td className="reconciliation-cell reconciliation-cell--date">{fmtDateFull(tr.data)}</td>
                  <td className="reconciliation-cell reconciliation-cell--movement" title={tr.descricao}>
                    <div className="reconciliation-movement__title"><span className="reconciliation-movement__marker" style={{background:corMovimento}} aria-hidden="true"/><p>{tr.descricao}</p></div>
                    <p className="reconciliation-movement__source"><span className="reconciliation-movement__direction">{entrada?"Entrada":"Saída"}</span>{tr.extratoId?` · ${data.extratos?.find(e=>e.id===tr.extratoId)?.arquivo||"Extrato"}`:""}</p>
                    {pixFuncionario&&<p className="reconciliation-pix-evidence"><Ic n="check" s={10}/> PIX cadastrado · possível pagamento para {pixFuncionario.employee.name||pixFuncionario.employee.nome}</p>}
                  </td>
                  {filaPendente && tr.status==="pendente"
                    ? <td className="reconciliation-cell reconciliation-cell--candidate">
                        <p className="reconciliation-candidate__title">{analise?.identidadeProvavel?.nome || "Contraparte não identificada"}</p>
                        <p className="reconciliation-movement__source">{analise?.identidadeProvavel?.evidencias?.join(" · ")}</p>
                        <p className="reconciliation-movement__source">{falhasAutomaticas[tr.id] || automacaoPorTransacao.get(tr.id)?.motivo}</p>
                        {hold?<span className="reconciliation-candidate__blocked">{hold}</span>:reviewExisting&&tituloFolhaIndex<0
                          ? <span className="reconciliation-candidate__rule">Possível duplicidade · confira os pagamentos existentes</span>
                          : melhor
                          ? <div className="reconciliation-candidate">
                              <p className="reconciliation-candidate__title">{melhor.titulo}</p>
                              <div className="reconciliation-candidate__meta">
                                <Badge color={corFaixa(melhor.confianca)}>{melhor.score} pts</Badge>
                                {analise&&<Badge color={analise.classificacaoOperacional==="bloqueada"?C.red:analise.classificacaoOperacional==="pronta"?C.green:analise.classificacaoOperacional==="revisar"?C.blue:C.orange}>{analise.classificacaoOperacional.replace("_"," ")}</Badge>}
                                {melhor.alertas.length>0&&<span title={melhor.alertas.join("; ")} className="reconciliation-candidate__alert">! {melhor.alertas.length}</span>}
                                {candidatas.length>1&&<span className="reconciliation-candidate__more">+{candidatas.length-1}</span>}
                              </div>
                              {analise?.melhorCandidata?.bloqueios?.length>0&&<p title={analise.melhorCandidata.bloqueios.join("; ")} className="reconciliation-candidate__blocked">Bloqueada · corrigir cadastro</p>}
                            </div>
                          : sug
                            ? <span className="reconciliation-candidate__rule">{sug.origem==="aprendizado"?`Sugestão aprendida (${sug.confirmacoes} confirmações)`:"Sugestão de regra"}: {sug.destino==="obra"?nomeObra(sug.obraId):"Empresa"} · {sug.categoria}</span>
                            : pixFuncionario
                              ? <span className="reconciliation-candidate__pix">Nome ou chave PIX reconhecida · confirme o recebedor</span>
                              : <span className="reconciliation-candidate__empty">Sem candidata · confirme a classificação</span>}
                      </td>
                    : <td className="reconciliation-cell reconciliation-cell--classification">
                        {tr.status === "conciliado" && tr.automacaoConciliacao && <><Badge color={C.green}>Conciliada automaticamente</Badge><p>{tr.automacaoConciliacao.contraparte?.nome}</p><details><summary>Evidências da conciliação</summary><p>{tr.automacaoConciliacao.evidencias?.join(" · ")}</p></details></>}
                        {tr.status==="conciliado"
                          ? (tr.vinculo?.tipo==="transferencia_caixa_obra"
                              ? <span>{entrada?"Devolução do caixa":"Transferência para o caixa"} · {nomeObra(tr.vinculo.obraId)}</span>
                              : (tr.rateios||[]).length
                              ? <details><summary style={{cursor:"pointer",fontWeight:600,color:C.green}}>{contar(tr.rateios.length,"rateio","rateios")}</summary>{tr.rateios.map((r,i)=><p key={i} style={{marginTop:"var(--arcd-space-half)"}}>{allocationDestination(r)==="obra"?nomeObra(r.obraId):"Empresa"} · {findReconciliationCategory(data,{direction:movementDirection(tr),destination:allocationDestination(r),category:allocationCategory(r)})?.label||allocationCategory(r)} · {fmt(allocationValue(r))}</p>)}</details>
                              : (tr.vinculo?<span>{classificacaoConfirmada?.categories.length?classificacaoConfirmada.categories.map(id=>id==="receita"&&tr.vinculo.tipo==="medicao"?"Recebimento de medição":categoriasFila.find(category=>category.id===id)?.label||id).join(" · "):`Vinculada · ${tr.vinculo.tipo}`}{classificacaoConfirmada?.works.length>0&&<small style={{display:"block",marginTop:"var(--arcd-space-half)"}}>{classificacaoConfirmada.works.map(nomeObra).join(" · ")}</small>}</span>:"Conciliada"))
                          : <span title={tr.ignoradoMotivo} style={{color:C.orange}}>{tr.ignoradoMotivo||"Sem motivo registrado"}</span>}
                      </td>}
                  <td className="reconciliation-cell reconciliation-cell--value" data-align="end">{entrada?"+ ":"\u2212 "}{fmt(Math.abs(tr.valor))}</td>
                  <td className="reconciliation-cell reconciliation-cell--actions">
                    <div className="reconciliation-actions">
                    {tr.status==="parcial"&&<><span>Parcial · saldo {fmt(tr.saldoNaoVinculado||0)}</span><Btn size="sm" v="secondary" disabled={reviewLocked} onClick={()=>openReview(tr.id)}>Completar vínculos</Btn></>}
                    {hold&&<span>Pendente de composição do aporte</span>}
                    {tr.status==="pendente"&&!hold&&<>
                      <div className="reconciliation-actions__primary">
                        <Btn size="sm" v="secondary" disabled={conciliando||reviewSaving} onClick={abrirAcaoPrincipal}><Ic n="check"/> {rotuloPrincipal}</Btn>
                        {!modoConciliacaoRh&&<Button variant="secondary" type="button" className="reconciliation-review-trigger" aria-controls={reviewTransaction?.id===tr.id?"reconciliation-inspector":undefined} aria-pressed={reviewId===tr.id} disabled={reviewLocked} onClick={()=>openReview(tr.id)}>Comparar e buscar</Button>}
                        {!modoConciliacaoRh&&<Button variant="secondary" size="icon" type="button" className="reconciliation-actions__toggle" aria-expanded={acoesAbertas} aria-label={`${acoesAbertas?"Ocultar":"Mostrar"} outras ações de ${tr.descricao}`} onClick={()=>setAcoesTransacaoAberta(atual=>atual===tr.id?"":tr.id)}>•••</Button>}
                      </div>
                      {acoesAbertas&&!modoConciliacaoRh&&<div className="reconciliation-actions__secondary">
                        {entrada&&melhor&&<Btn size="sm" v="secondary" onClick={()=>abrirValidarEntrada(tr)}>Validar como outra entrada</Btn>}
                        <Btn size="sm" v="secondary" onClick={()=>abrirApropriacao(tr)}>Rateio manual</Btn>
                        <Btn size="sm" v="secondary" onClick={()=>setTransferModal({trId:tr.id})}>Transferência</Btn>
                        <Btn size="sm" v="secondary" onClick={()=>setEstornoModal({trId:tr.id})}>Estorno</Btn>
                        {movementDocsAllowed&&<Btn size="sm" v="secondary" onClick={()=>setMovementDocumentsId(tr.id)}>Documentos do movimento</Btn>}
                        <Btn size="sm" v="secondary" onClick={()=>abrirIgnorar([tr],"Ignorar transação")}>Ignorar</Btn>
                      </div>}
                    </>}
                    {tr.status==="conciliado"&&hasPartialLinks&&<span>Gerencie os vínculos no DRE acima.</span>}
                    {companyDuplicate?.generated&&companyDuplicate.candidates.length>0&&<Button variant="secondary" size="sm" disabled={reviewLocked} onClick={()=>openDuplicateReview(tr)}>Revisar duplicidade</Button>}
                    {tr.status==="conciliado"&&tr.vinculo?.tipo==="transferencia_caixa_obra"&&navigate&&podeAcessarAba(currentUser,"caixa")&&
                      (!currentUser.obraId||currentUser.obraId===tr.vinculo.obraId)&&<Button variant="secondary" onClick={()=>navigate("caixa",{obraId:tr.vinculo.obraId},{
                        action:"review-work-cash",record:{movementId:tr.vinculo.id},
                      })}>Ver no Caixa da obra</Button>}
                    {movementDocsAllowed&&!(tr.status==="pendente"&&!hold&&!modoConciliacaoRh)&&<Button variant="secondary" size="sm" onClick={()=>setMovementDocumentsId(tr.id)}>Documentos do movimento</Button>}
                    {tr.status==="conciliado"&&!hasPartialLinks&&!modoConciliacaoRh&&["admin","financeiro"].includes(currentUser?.role)&&!currentUser?.obraId&&reconciliationEditableEntries(data,tr).length>0&&<Button variant="secondary" size="sm" onClick={()=>setEditClassificationId(tr.id)}>Editar classificação</Button>}
                    {tr.status==="pendente"&&Number(tr.valor)>0&&podeVincularLocacao&&<Button variant="secondary" size="sm" onClick={()=>abrirVinculoLocacao(tr)}>Recebimento de locação</Button>}
                    {["admin","financeiro"].includes(currentUser?.role)&&!currentUser?.obraId&&existingRentalCredit(data,tr)&&<Button variant="secondary" size="sm" onClick={()=>setRentalCollectionId(tr.id)}>Vincular cobrança recebida</Button>}
                    {tr.status==="conciliado"&&!hasPartialLinks&&!modoConciliacaoRh&&!isD4BankUnlinkRestricted(currentUser,tr)&&
                      (tr.vinculo?.tipo!=='rentalInvoiceBatch'||(podeElevado&&!currentUser.obraId))&&<Btn size="sm" v="secondary" onClick={event=>desfazer(tr,event.currentTarget)}>Desfazer</Btn>}
                    {tr.status==="ignorado"&&!modoConciliacaoRh&&<><Btn size="sm" onClick={()=>abrirApropriacao(tr)}>Reclassificar</Btn> <Btn size="sm" v="secondary" onClick={()=>reabrir([tr])}>Reabrir</Btn></>}
                    </div>
                  </td>
                </tr>;
              })}</tbody>
            </table>
            {filteredTransactions.length>limiteVisivel&&<button className="reconciliation-load-more" onClick={()=>setLimiteVisivel(v=>v+50)}>Mostrar mais · {contar(filteredTransactions.length-limiteVisivel,"restante","restantes")}</button>}
          </div>)}

      {movementDocsAllowed&&movementDocumentsId&&<Suspense fallback={<LoadingState label="documentos do movimento"/>}>
        <MovementDocumentsDialog key={movementDocumentsId} data={data} transaction={movementDocumentTransaction(data,movementDocumentsId)}
          user={currentUser} dispatchCommand={dispatchCommand} onClose={()=>setMovementDocumentsId('')}/>
      </Suspense>}
      {editClassificationId&&<ReconciliationEditDialog key={editClassificationId} data={data} transaction={(data.transacoes||[]).find(row=>row.id===editClassificationId)} fmt={fmt}
        onClose={()=>setEditClassificationId('')} onSave={payload=>executarConciliacaoNoServidor({type:'EDIT_CLASSIFICATION',payload},'Não foi possível salvar a classificação.')}/>}
      {duplicateTransaction&&duplicateReview&&<ReconciliationDuplicateDialog key={duplicateTransaction.id} transaction={duplicateTransaction} review={duplicateReview} impact={duplicateImpact}
        restriction={duplicateRestriction} onClose={confirmed=>closeDuplicateReview(confirmed===true)} onSave={async payload=>{
          const repair=Boolean(duplicateReview.generated);
          const command=repair?{type:'REPAIR_COMPANY_EXPENSE_DUPLICATE',payload}:{
            type:'LINK_EXISTING_PAYMENT',payload:{transactionId:payload.transactionId,targetType:'despesasEmpresa',targetId:payload.targetId,paymentId:payload.targetId},
          };
          const ok=await executarConciliacaoNoServidor(command,'O servidor não confirmou a revisão.');
          if(ok)showToast(repair?'Duplicidade corrigida. O pagamento original está vinculado ao extrato.':'Vínculo confirmado e transação conciliada.');
          return ok;
        }}/>}
      {batchReversal&&<RentalBatchReversalDialog movement={batchReversal} busy={conciliando} triggerRef={reversalTrigger}
        onClose={()=>setBatchReversal(null)} onSave={command=>executarConciliacaoNoServidor(command,'O servidor não confirmou o estorno.',
          ()=>showToast('Estorno confirmado. Confira as faturas reabertas em A receber.'))}/>}
      {rentalCollectionId&&<RentalCollectionDialog key={rentalCollectionId} data={data}
        transaction={(data.transacoes||[]).find(row=>row.id===rentalCollectionId)} fmt={fmt}
        onClose={()=>setRentalCollectionId('')} onSave={(payload,idempotencyKey)=>executarConciliacaoNoServidor(
          {type:'LINK_RENTAL_COLLECTION',payload,idempotencyKey},'Não foi possível vincular a cobrança.')}/>}
      {rentalReceiptId&&<RentalReceiptDialog key={rentalReceiptId} data={data} transaction={(data.transacoes||[]).find(row=>row.id===rentalReceiptId)} fmt={fmt}
        initialInvoiceId={rentalInvoiceFromFinance?.id}
        onCollection={()=>{setRentalCollectionId(rentalReceiptId);setRentalReceiptId('');}}
        onClose={()=>setRentalReceiptId('')} onNew={()=>{const transaction=(data.transacoes||[]).find(row=>row.id===rentalReceiptId);setRentalReceiptId('');if(transaction)abrirNovaReceitaLocacao(transaction);}}
        onSave={payload=>executarConciliacaoNoServidor({type:'CONFIRM_RENTAL_RECEIPT',payload},'Não foi possível vincular a locação.')}/>}
      {reviewTransaction&&(()=>{
        const tr=reviewTransaction;
        return <section ref={reviewPanelRef} id="reconciliation-inspector" className="reconciliation-inspector" aria-label="Comparar e resolver movimento">
          <header><h2 tabIndex={-1}>Comparar e resolver movimento</h2><Button variant="quiet" size="sm" disabled={reviewLocked} onClick={()=>setReviewId("")}>Fechar comparação</Button></header>
          {renderTransactionReview(tr)}
        </section>;
      })()}
      </div>
      {ignorarModal&&<Dialog open legacy size="compact" title={ignorarModal.titulo} triggerRef={ignorarRetorno} onOpenChange={open=>{if(!open)setIgnorarModal(null);}}><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}><div style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${C.orange}55`,background:`${C.orange}0B`,borderRadius:"var(--arcd-box-radius)"}}><b style={{fontSize:"var(--arcd-type-label)",color:C.orange}}>{contar(ignorarModal.ids.length,"transação","transações")} · {fmt(ignorarModal.valor)}</b><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Elas sairão da fila pendente, permanecerão auditáveis e poderão ser reabertas.</p></div><Inp label="Motivo obrigatório *" value={ignorarModal.motivo} onChange={v=>setIgnorarModal(f=>({...f,motivo:v}))} multiline placeholder="Ex.: transferência entre contas, estorno, movimento sem efeito no DRE..."/><div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="secondary" onClick={()=>setIgnorarModal(null)} full>Cancelar</Btn><Btn v="destructive" onClick={confirmarIgnorar} full>Confirmar e ignorar</Btn></div></div></Dialog>}

      {loteProntoModal&&(()=>{
        const excluidas=loteProntoModal.excluidas;
        const selecionados=transacoesElegiveisLote.filter(({tr})=>!excluidas.has(tr.id));
        const alternarExclusao=id=>setLoteProntoModal(m=>{
          const proximo=new Set(m.excluidas);
          proximo.has(id)?proximo.delete(id):proximo.add(id);
          return {...m,excluidas:proximo};
        });
        return <Modal title={`Revisar e confirmar em lote · ${transacoesElegiveisLote.length} selecionável(is)`} onClose={()=>!confirmandoLote&&setLoteProntoModal(null)} wide>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${C.green}55`,background:`${C.green}0B`,borderRadius:"var(--arcd-box-radius)"}}>
              <b style={{fontSize:"var(--arcd-type-label)",color:C.green}}>Sem bloqueio e sem ambiguidade com outra candidata</b>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Cada linha mostra a candidata que o motor escolheu (PIX, CPF/CNPJ, nome ou valor exato) e a faixa de confiança dela. Desmarque qualquer uma que não pareça certa - só as marcadas são confirmadas.</p>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)",maxHeight:420,overflowY:"auto"}}>
              {transacoesElegiveisLote.map(({tr,analise})=>{
                const excluida=excluidas.has(tr.id);
                const c=analise?.melhorCandidata;
                const pronta=analise?.classificacaoOperacional==="pronta";
                return <label key={tr.id} style={{display:"flex",alignItems:"flex-start",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",opacity:excluida?0.5:1,cursor:"pointer"}}>
                  <input type="checkbox" checked={!excluida} onChange={()=>alternarExclusao(tr.id)} style={{marginTop:"var(--arcd-space-half)"}}/>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}>
                      <b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{tr.descricao}</b>
                      <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}>
                        <Badge color={pronta?C.green:C.blue}>{pronta?"pronta":"revisar"}</Badge>
                        <b style={{fontSize:"var(--arcd-type-label)",color:tr.valor>0?C.green:C.red,whiteSpace:"nowrap"}}>{fmt(Math.abs(tr.valor))}</b>
                      </div>
                    </div>
                    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{fmtDateFull(tr.data)} → {c?.titulo||"Candidata"}{c?.subtitulo?` · ${c.subtitulo}`:""}</p>
                    {c?.motivos?.length>0&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>{c.motivos.join(" · ")}</p>}
                  </div>
                </label>;
              })}
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setLoteProntoModal(null)} disabled={confirmandoLote} full>Cancelar</Btn>
              <Btn onClick={confirmarLotePronto} disabled={confirmandoLote||!selecionados.length} loading={confirmandoLote&&"Confirmando..."} full>Confirmar {contar(selecionados.length,"selecionada","selecionadas")}</Btn>
            </div>
          </div>
        </Modal>;
      })()}

      {entradaModal && (() => {
        const tr=(data.transacoes||[]).find(t=>t.id===entradaModal.trId);
        if (!tr) return null;
        const contratosAbertos=(data.comercial?.contratos||[]).filter(k=>Number(k.entrada||0)>recebidoEntradaContrato(k)+.01);
        const medicoesAbertas=(data.medicoes||[]).filter(m=>Number(m.valorPrevisto||0)>totalRecebidoMedicao(m)+.01);
        const obrasParaEntrada=(data.obras||[]).filter(o=>o.status!=="done");
        const medicoesDaObra=medicoesAbertas.filter(m=>m.obraId===entradaForm.obraId);
        const parcelaSelecionada=medicoesDaObra.find(m=>m.id===entradaForm.medicaoId);
        const revisarBaixa=entradaForm.tipo==="medicao"&&needsMeasurementReceiptReview(data,parcelaSelecionada,tr.id);
        const saldoParcela=parcelaSelecionada?Number(parcelaSelecionada.valorPrevisto||0)-totalRecebidoMedicao(parcelaSelecionada):null;
        const obraSelecionada=obrasParaEntrada.find(o=>o.id===entradaForm.obraId);
        const titleMode=entradaForm.tipo==="companyReceivable";
        const canSettleTitle=canUseCompanyReceivables(currentUser,'conc')&&!isD4Restricted(currentUser,D4_ACTION.REGISTER_RECEIPT);
        const titles=titleMode&&canSettleTitle?openCompanyReceivables(data):[];
        const selectedTitle=titles.find(item=>item.sourceId===entradaForm.titleId);
        const remaining=(selectedTitle?.amountCents||0)-Math.round(Number(tr.valor)*100);
        const tipoSemDre=!titleMode&&!["entradaContrato","medicao","recebimento_administracao"].includes(entradaForm.tipo);
        return <Modal title="Validar entrada bancária" onClose={()=>setEntradaModal(null)} wide><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
          <div className="reconciliation-existing-first"><strong>{tr.descricao}</strong><p>{fmtDateFull(tr.data)} · Crédito de {fmt(tr.valor)}</p></div>
          <p>Informe a origem do crédito. Aportes e empréstimos entram no caixa sem gerar receita.</p>
          {podeVincularLocacao&&<Button variant="secondary" onClick={()=>abrirVinculoLocacao(tr)}>Vincular fatura de locação</Button>}
          <Sel label="Origem da entrada" value={entradaForm.tipo} onChange={v=>setEntradaForm(f=>({...f,tipo:v,categoria:({entrada_caixa_obra:"aporte_cliente",aporte_socio:"capital_socio",emprestimo:"credito",outra_entrada:"outros_recursos"})[v]||f.categoria}))} options={[...(canSettleTitle?[{v:"companyReceivable",l:"Valor a receber cadastrado"}]:[]),{v:"entradaContrato",l:"Entrada de contrato comercial"},{v:"medicao",l:"Parcela / medição da obra"},{v:"recebimento_administracao",l:"Recebimento manual · obra por administração"},{v:"entrada_caixa_obra",l:"Aporte do cliente no caixa da obra"},{v:"aporte_socio",l:"Aporte de sócio"},{v:"emprestimo",l:"Empréstimo ou financiamento"},{v:"outra_entrada",l:"Outra entrada sem efeito no DRE"}]}/>
          {titleMode&&<><Sel label="Valor a receber" value={entradaForm.titleId||""} onChange={v=>setEntradaForm(f=>({...f,titleId:v}))} options={[{v:"",l:"Selecione o título…"},...titles.map(item=>({v:item.sourceId,l:[item.counterparty,item.description,fmtDateFull(item.dueDate),fmt(item.amountCents/100)].join(" · ")}))]}/>
            {!titles.length&&<p>Nenhum valor a receber cadastrado em aberto.</p>}
            {selectedTitle&&<p role="status">{remaining<0?"O crédito excede o saldo do título. Confira o pagador e o vencimento.":"Saldo após a baixa: "+fmt(remaining/100)+". "+(selectedTitle.record.kind==="servico"?"O crédito entra no DRE como receita de serviços.":"O crédito entra no caixa sem compor a receita do DRE.")}</p>}</>}
          {entradaForm.tipo==="entradaContrato"&&<Sel label="Contrato" value={entradaForm.contratoId} onChange={v=>setEntradaForm(f=>({...f,contratoId:v}))} options={[{v:"",l:"Selecione o contrato..."},...contratosAbertos.map(k=>{const recebido=recebidoEntradaContrato(k);return {v:k.id,l:`${k.numero||"Contrato"} · ${k.contratante||"Cliente"} · saldo ${fmt(Number(k.entrada||0)-recebido)}`};})]}/>}
          {entradaForm.tipo==="medicao"&&<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-surface-card)"}}>
            <Sel label="Obra" value={entradaForm.obraId} onChange={v=>setEntradaForm(f=>({...f,obraId:v,medicaoId:"",novaParcela:false}))} options={[{v:"",l:"Selecione a obra..."},...obrasParaEntrada.map(o=>({v:o.id,l:o.name}))]}/>
            {entradaForm.obraId&&<>
              <Sel label="Parcela ou medição" value={entradaForm.medicaoId} onChange={v=>setEntradaForm(f=>({...f,medicaoId:v}))}
                description={saldoParcela!==null?`Saldo da parcela: ${fmt(saldoParcela)}`:undefined}
                options={[{v:"",l:"Selecione a parcela..."},...medicoesDaObra.map(m=>({v:m.id,l:m.descricao||m.numeroParcela||"Medição"}))]}/>
              {!medicoesDaObra.length&&<p>Não há parcela em aberto para esta obra.</p>}
              {revisarBaixa&&<Alert><AlertDescription>{EXISTING_MEASUREMENT_RECEIPT}</AlertDescription></Alert>}
              {!entradaForm.novaParcela?<Btn size="sm" v="secondary" onClick={()=>setEntradaForm(f=>({...f,novaParcela:true,novaParcelaDescricao:"",novaParcelaValor:String(Math.abs(Number(tr.valor||0)))}))}><Ic n="plus"/> Cadastrar parcela desta obra</Btn>:<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-page)",border:`var(--arcd-border-width) solid ${C.blue}44`,borderRadius:"var(--arcd-radius-control)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.blue}}>Nova parcela · {obraSelecionada?.name}</p><Inp label="Identificação da parcela *" value={entradaForm.novaParcelaDescricao} onChange={v=>setEntradaForm(f=>({...f,novaParcelaDescricao:v}))} placeholder="Ex.: H-02 · 1ª quinzena de julho"/><div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}><Inp label="Competência" type="month" value={entradaForm.novaParcelaCompetencia} onChange={v=>setEntradaForm(f=>({...f,novaParcelaCompetencia:v}))}/><Inp label="Valor previsto *" type="number" value={entradaForm.novaParcelaValor} onChange={v=>setEntradaForm(f=>({...f,novaParcelaValor:v}))}/></div><div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn size="sm" v="secondary" full onClick={()=>setEntradaForm(f=>({...f,novaParcela:false}))}>Cancelar</Btn><Btn size="sm" full onClick={cadastrarParcelaDaEntrada}><Ic n="check"/> Cadastrar e selecionar</Btn></div></div>}
            </>}
          </div>}
          {entradaForm.tipo==="recebimento_administracao"&&<Sel label="Obra por administração" value={entradaForm.obraId} onChange={v=>setEntradaForm(f=>({...f,obraId:v}))} options={[{v:"",l:"Selecione a obra..."},...data.obras.filter(o=>["administracao","admin","management"].includes(String(o.contractType||"").toLowerCase())||String(o.billingType||"").toLowerCase().includes("administr")).map(o=>({v:o.id,l:o.name})),...data.obras.filter(o=>!["administracao","admin","management"].includes(String(o.contractType||"").toLowerCase())&&!String(o.billingType||"").toLowerCase().includes("administr")).map(o=>({v:o.id,l:`${o.name} · outra modalidade`}))]}/>}
          {entradaForm.tipo==="entrada_caixa_obra"&&<Sel label="Obra do caixa" value={entradaForm.obraId} onChange={v=>setEntradaForm(f=>({...f,obraId:v}))} options={[{v:"",l:"Selecione a obra..."},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>}
          {tipoSemDre&&<CategoryCombobox label="Classificação da entrada" value={entradaForm.categoria} onChange={v=>setEntradaForm(f=>({...f,categoria:v,tipo:({aporte_cliente:"entrada_caixa_obra",capital_socio:"aporte_socio",credito:"emprestimo",outros_recursos:"outra_entrada"})[v]||f.tipo}))} options={reconciliationCategories(data,{direction:"entrada",destination:entradaForm.obraId?"obra":"empresa"}).filter(category=>["funding","loan"].includes(category.effect))}/>}
          {!titleMode&&<Inp label="Observação" value={entradaForm.descricao} onChange={v=>setEntradaForm(f=>({...f,descricao:v}))} placeholder="Identificação no extrato, contrato ou comprovante"/>}
          <div className="reconciliation-existing-first"><strong>Categoria de entrada e competência</strong><p>Use o rateio para dividir a entrada ou classificar nova receita.</p><Btn size="sm" v="secondary" onClick={()=>{setEntradaModal(null);abrirApropriacao(tr);}}>Classificar por categoria / ratear entrada</Btn></div>
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="secondary" onClick={()=>setEntradaModal(null)} full disabled={conciliando||reviewSaving}>Cancelar</Btn><Btn onClick={confirmarEntrada} full disabled={conciliando||reviewSaving||revisarBaixa||(titleMode&&(!selectedTitle||remaining<0))}>{conciliando?"Confirmando no servidor…":<><Ic n="check"/> Confirmar entrada</>}</Btn></div>
        </div></Modal>;
      })()}

      {/*  Modal: apropriar  */}
      {apropModal && (
        <Modal title="Apropriar transação" onClose={()=>{setApropModal(null);setRateios([]);setMedAlvo(null);setRecebedorMaoObraId("");}} wide>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>

            <div style={{background:"var(--arcd-surface-card)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
              <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",fontWeight:600}}>{apropModal.descricao}</p>
              <div style={{display:"flex",justifyContent:"space-between",marginTop:"var(--arcd-space-1)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{fmtDateFull(apropModal.data)}</p>
                <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,
                           color: Number(apropModal.valor)>0 ? "var(--arcd-success-text)" : "var(--arcd-danger-text)"}}>
                  {Number(apropModal.valor)>0 ? "+" : ""} {fmt(alvo)}
                </p>
              </div>
            </div>

            {podeVincularLocacao&&apropModal.status==="pendente"&&apropModal.valor>0&&
              <Button variant="secondary" onClick={()=>abrirVinculoLocacao(apropModal)}>Vincular fatura de locação</Button>}
            {sugestoesExistentesApropriacao.length>0&&<div className="reconciliation-existing-first">
              <strong>Há {contar(sugestoesExistentesApropriacao.length,"lançamento existente","lançamentos existentes")} para revisar</strong>
          <p>Vincule a compra, folha ou recebimento já cadastrado para preservar a categoria, a competência e o custo ou receita de origem.</p>
              <div>{sugestoesExistentesApropriacao.slice(0,3).map(candidate=><Btn key={`${candidate.tipo}-${candidate.entidadeId}-${candidate.pagamentoId||""}`} size="sm" v="secondary" onClick={()=>{
                setApropModal(null);abrirCandidato(apropModal,(candidatosPorTransacao.get(apropModal.id)||[]).indexOf(candidate));
              }}>{candidate.podeVincular?"Vincular":"Revisar"} · {candidate.titulo}</Btn>)}</div>
            </div>}
            {allocationDuplicateIds.length>0&&<Alert variant="warning">
              <AlertDescription className="flex flex-col gap-2">
                <p>{allocationDuplicateReview.blocked?'O identificador bancário já consta em uma despesa paga. Confira o vínculo existente.':'Há pagamentos que coincidem com o valor e a data do movimento. Confira os registros antes de criar uma despesa.'}</p>
                <Button variant="secondary" disabled={conciliando} onClick={()=>openDuplicateReview(apropModal,allocationDuplicateKey)}>Conferir pagamentos existentes</Button>
                {!allocationDuplicateReview.blocked&&<Checkbox checked={!allocationDuplicateUnreviewed} disabled={comparedDuplicateKey!==allocationDuplicateKey}
                  label="Conferi os registros e este movimento se refere a outro pagamento."
                  onChange={event=>setReviewedDuplicateKey(event.target.checked?allocationDuplicateKey:'')}/>}
              </AlertDescription>
            </Alert>}

            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
              <Inp label={rateioMaoObraPreparado?"Referência do pagamento":"Competência do novo lançamento"} type="month" value={competenciaApropriacao} onChange={setCompetenciaApropriacao} disabled={Boolean(medAlvo)||rateioMaoObraPreparado}/>
              <div className="reconciliation-dre-effect"><strong>{movementDirection(apropModal)==="entrada"?"Entrada bancária":"Saída bancária"} · {fmtDateFull(apropModal.data)}</strong><p>{rateioMaoObraPreparado?"O pagamento movimenta o caixa. O custo e a competência continuam apurados pelo ponto e pela folha, sem uma nova despesa.":medAlvo?"O vínculo preserva a competência da medição existente.":"A data do extrato registra o caixa. A competência define o mês do custo ou receita nova no DRE."}</p></div>
            </div>

            {/*  Casamento com medição em aberto
                Aparece só em ENTRADAS que têm candidata. Nada vem pré-marcado:
                o app sugere, você decide. */}
            {candidatas.length > 0 && (
              <div style={{background:`${C.blue}08`,border:`1.5px solid ${C.blue}55`,
                           borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-info-text)",marginBottom:"var(--arcd-space-half)"}}>
                   Esta entrada parece quitar uma medição
                </p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-2)",lineHeight:1.5}}>
                  Ao confirmar, o recebimento é vinculado à parcela existente, preservando
                  sua competência e a receita já registrada.
                </p>

                <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                  {candidatas.map(c => {
                    const sel = medAlvo?.m.id === c.m.id;
                    const obra = c.obra;
                    return (
                      <button key={c.m.id} onClick={()=>escolherMedicao(c)} style={{
                        textAlign:"left", cursor:"pointer",
                        background: sel ? `${C.blue}14` : "var(--arcd-surface-page)",
                        border:`1.5px solid ${sel ? C.blue : C.border}`,
                        borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-2) var(--arcd-space-3)",
                      }}>
                        <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"flex-start"}}>
                          <div style={{minWidth:0,flex:1}}>
                            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>
                              {sel ? "" : ""} {obra?.name || "-"}
                            </p>
                            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                              {c.m.descricao || `Parcela ${c.m.numeroParcela}`}
                              {c.m.dataVencimento && `  vence ${fmtDateFull(c.m.dataVencimento)}`}
                            </p>
                            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-info-text)",marginTop:"var(--arcd-space-half)"}}>
                              {c.motivos.join(" · ")}
                            </p>
                          </div>
                          <div style={{textAlign:"right",flexShrink:0}}>
                            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{fmt(c.prev)}</p>
                            {c.parcial && (
                              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-warning-text)",fontWeight:600,marginTop:"var(--arcd-space-half)"}}>
                                ! PARCIAL
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {medAlvo?.parcial && (
                  <div style={{marginTop:"var(--arcd-space-2)",background:`${C.orange}10`,border:`var(--arcd-border-width) solid ${C.orange}44`,
                               borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-2)"}}>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",fontWeight:600}}>Pagamento parcial</p>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:1.45}}>
                      Recebido {fmt(alvo)} de {fmt(medAlvo.prev)} previstos.
                      O valor recebido será abatido e o saldo restante da parcela continuará em aberto.
                    </p>
                  </div>
                )}

                {!medAlvo && (
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)",fontStyle:"italic"}}>
                    Nenhuma selecionada. Confira abaixo a categoria e seu efeito no DRE antes de criar um lançamento.
                  </p>
                )}
              </div>
            )}

            {/* Cartão PIX: o operador confirma uma decisão já explicada, em vez
                de remontar um rateio que o ponto e o extrato já determinaram. */}
            {apropModal && Number(apropModal.valor||0)<0 && (
              <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid ${rateioMaoObraPreparado?(temDivergenciaRecebedor?`${C.orange}88`:`${C.green}66`):recebedorSelecionado?`${C.orange}66`:C.border}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
                <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,letterSpacing:1,textTransform:"uppercase",color:"var(--arcd-text-primary)"}}>Cartão PIX · saída bancária</p>
                <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}>
                  <div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Quem recebeu</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{recebedorSelecionado?.emp.name||"Aguardando identificação"}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{recebedorSelecionado?.emp.pixHolder?`Titular PIX: ${recebedorSelecionado.emp.pixHolder}`:"Selecione apenas se o cruzamento não for inequívoco"}</p></div>
                  <div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Obra sugerida</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{(data.obras||[]).find(o=>o.id===recebedorSelecionado?.emp.obra)?.name||"Definir nos detalhes"}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{recebedorSelecionado?.periodoPonto?`Ponto: ${recebedorSelecionado.periodoPonto}`:`Quinzena a conferir`} · {contarDecimal(recebedorSelecionado?.diasTrabalhados||0,"dia","dias")}</p></div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                  <div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Valor do ponto</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:rateioMaoObraPreparado&&!temDivergenciaRecebedor?"var(--arcd-success-text)":"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{recebedorSelecionado?fmt(recebedorSelecionado.esperado||0):"—"}</p><p style={{fontSize:"var(--arcd-type-caption)",color:temDivergenciaRecebedor?"var(--arcd-warning-text)":"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{temDivergenciaRecebedor?`${fmt(Math.abs(recebedorSelecionado.divergencia))} de divergência · PIX ${fmt(alvo)}`:`Pagamento PIX ${fmt(alvo)}`}</p></div>
                  <div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Evidência PIX</p><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)",lineHeight:1.35,wordBreak:"break-word"}}>{apropModal.descricao||"Descrição não informada"}</p></div>
                </div>
                {rateioPixAutomatico&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-success-text)",fontWeight:600,marginTop:"var(--arcd-space-2)"}}>Correspondência confirmável: titular/chave PIX, valor e quinzena de referência foram identificados. O rateio para mão de obra desta obra já foi preparado.</p>}
                {rateioMaoObraPreparado&&!rateioPixAutomatico&&!temDivergenciaRecebedor&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-success-text)",fontWeight:600,marginTop:"var(--arcd-space-2)"}}>Operário selecionado. A obra e o rateio de mão de obra foram preparados; basta confirmar.</p>}
                {rateioMaoObraPreparado&&temDivergenciaRecebedor&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",fontWeight:600,marginTop:"var(--arcd-space-2)"}}>Atenção: nome/titular foi encontrado, mas o PIX diverge do valor do ponto. Confirme somente se este pagamento estiver correto.</p>}
                {rateioMaoObraPreparado&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>A confirmação registra o pagamento do funcionário no caixa e preserva o custo calculado pelo ponto e pela folha. Se houver um título cadastrado para este período, revise a sugestão e vincule esse título.</p>}
                {payrollAdvances.length>0&&<Sel label="Adiantamento registrado" value={payrollAdvance?.id||""} onChange={setPayrollAdvanceId}
                  options={[{v:"",l:"Sem vínculo com adiantamento"},...payrollAdvances.map(item=>({v:item.id,l:`${fmtDateFull(item.date)} · ${fmt(item.amount)} · ${item.id}`}))]}/>}
                {!rateioMaoObraPreparado&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",fontWeight:600,marginTop:"var(--arcd-space-2)"}}>Escolha abaixo quem recebeu este PIX. A conciliação só será efetivada após sua confirmação.</p>}
                {sugMaoObra.length>0&&<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Quem recebeu este PIX?</p>
                  {sugMaoObra.map(s=>{
                    const selecionado=recebedorSelecionado?.emp.id===s.emp.id;
                    const temDivergencia=Math.abs(Number(s.divergencia||0))>=.01;
                    const cor=temDivergencia?C.orange:C.green;
                    return <button type="button" key={s.emp.id} onClick={()=>selecionarOperarioPix(s)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"var(--arcd-space-2)",width:"100%",textAlign:"left",padding:"var(--arcd-space-2) var(--arcd-space-2)",background:selecionado?`${cor}0E`:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid ${selecionado?`${cor}88`:C.line}`,borderRadius:"var(--arcd-radius-control)",cursor:"pointer"}}>
                      <span style={{minWidth:0}}><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{s.emp.name}</b><span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}> · {s.motivos.join(" · ")}</span></span>
                      <span style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:cor,whiteSpace:"nowrap"}}>{temDivergencia?`Dif. ${fmt(Math.abs(s.divergencia))}`:fmt(s.esperado)}</span>
                    </button>;
                  })}
                </div>}
                <button onClick={()=>setDetalhesPix(v=>!v)} style={{marginTop:"var(--arcd-space-2)",border:0,background:"transparent",padding:0,color:"var(--arcd-text-primary)",fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>{detalhesPix?"Ocultar ajustes e evidências":"Trocar operário ou obra / ver evidências"}</button>
                {detalhesPix&&<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                  <Sel label="Outro operário" value={recebedorMaoObraId} onChange={selecionarOperarioNosDetalhes} options={[{v:"",l:"Não vincular a um colaborador agora"},...recebedoresMaoObra.map(s=>({v:s.emp.id,l:[s.emp.name,s.emp.pixHolder?`PIX: ${s.emp.pixHolder}`:""].filter(Boolean).join(" · ")}))]}/>
                </div>}
              </div>
            )}

            {!rateioMaoObraPreparado&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.5}}>Escolha categorias de {movementDirection(apropModal)==="entrada"?"entrada":"saída"} para cada destino. Se a compra, salário ou recebimento já existir, revise as sugestões antes de criar um lançamento.</p>}

            {/* Linhas de rateio */}
            {!rateioMaoObraPreparado&&rateios.map((r,i)=>(
              <div key={i} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"var(--arcd-space-2)"}}>
                  <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:.5}}>
                    Destino {i+1}
                  </p>
                  {rateios.length > 1 && (
                    <button onClick={()=>delRateio(i)} style={{background:"transparent",border:0,color:"var(--arcd-text-secondary)",
                                                               cursor:"pointer",fontSize:"var(--arcd-type-control)",lineHeight:1}}>x</button>
                  )}
                </div>

                <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
                  <Sel label="Vai para" value={r.destino}
                    onChange={v=>updRateio(i,"destino",v)}
                    options={[{v:"obra",l:" Uma obra"},{v:"empresa",l:" A empresa"}]}/>

                  {r.destino === "obra" && (
                    <Sel label="Obra" value={r.obraId} onChange={v=>updRateio(i,"obraId",v)}
                      options={[{v:"",l:"Selecione..."}, ...data.obras.map(o=>({v:o.id,l:o.name}))]}/>
                  )}

                  <CategoryCombobox label={`Categoria de ${movementDirection(apropModal)==="entrada"?"entrada":"saída"} · destino ${i+1}`} required
                    value={r.categoria} onChange={v=>updRateio(i,"categoria",v)}
                    options={reconciliationCategories(data,{direction:movementDirection(apropModal),destination:r.destino})}/>

                  <Inp label="Valor (R$)" type="number" value={r.valor}
                    onChange={v=>updRateio(i,"valor",v)} placeholder="0,00"/>
                </div>
                {categoriasRateio[i]&&<div className="reconciliation-dre-effect" data-effect={categoriasRateio[i].effect} style={{marginTop:"var(--arcd-space-2)"}}>
                  <strong>{medAlvo&&r.categoria==="receita"?"Vínculo com receita existente · competência preservada":effectLabels[categoriasRateio[i].effect]}</strong>
                  <p>{categoriasRateio[i].groupLabel} · {categoriasRateio[i].label}</p>
                  <p>{categoriasRateio[i].description}</p>
                </div>}
              </div>
            ))}

            {!rateioMaoObraPreparado&&<Btn v="secondary" onClick={addRateio} full><Ic n="plus"/> Adicionar outro destino</Btn>}

            {/* Fechamento do rateio */}
            {!rateioMaoObraPreparado&&<div style={{
              background: Math.abs(diferenca) < 0.01 ? `${C.green}0E` : `${C.orange}0E`,
              border:`1.5px solid ${Math.abs(diferenca) < 0.01 ? C.green : C.orange}`,
              borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-2) var(--arcd-space-3)",
            }}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
                <span>Valor da transação</span><span>{fmt(alvo)}</span>
              </div>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                <span>Rateado</span><span>{fmt(totalRateado)}</span>
              </div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                           marginTop:"var(--arcd-space-1)",paddingTop:"var(--arcd-space-1)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                <span style={{fontSize:"var(--arcd-type-body)",fontWeight:600,
                              color: Math.abs(diferenca) < 0.01 ? "var(--arcd-success-text)" : "var(--arcd-warning-text)"}}>
                  {Math.abs(diferenca) < 0.01 ? "Rateio fecha" : "Falta distribuir"}
                </span>
                <span style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,
                              color: Math.abs(diferenca) < 0.01 ? "var(--arcd-success-text)" : "var(--arcd-warning-text)"}}>
                  {fmt(Math.abs(diferenca))}
                </span>
              </div>
            </div>}

            {/* Criar regra */}
            {!rateioMaoObraPreparado&&rateios.length === 1 && (
              <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer"}}>
                  <div onClick={()=>setCriarRegra(!criarRegra)} style={{
                    width:19,height:19,borderRadius:"var(--arcd-radius-control)",flexShrink:0,
                    border:`2px solid ${criarRegra?C.yellow:C.border}`,
                    background:criarRegra?C.yellow:"transparent",
                    display:"flex",alignItems:"center",justifyContent:"center",
                  }}>
                    {criarRegra && <span style={{color:"var(--arcd-text-inverse)",fontSize:"var(--arcd-type-body)",fontWeight:600}}>ok</span>}
                  </div>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>
                    Classificar assim automaticamente das próximas vezes
                  </p>
                </label>
                {criarRegra && (
                  <div style={{marginTop:"var(--arcd-space-2)"}}>
                    <Inp label="Quando a descrição contiver" value={padraoRegra} onChange={setPadraoRegra}
                      placeholder="Ex.: CELPE, ALUGUEL, PIX JOSE DAVID"/>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:1.45}}>
                      Vira só uma <strong>sugestão</strong> - você continua confirmando cada transação.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>{setApropModal(null);setRateios([]);setMedAlvo(null);}} full>Cancelar</Btn>
              <Btn onClick={confirmarApropriacao} full loading={conciliando} disabled={Math.abs(diferenca) >= 0.01||!categoriasRateioValidas||allocationDuplicateReview?.blocked||allocationDuplicateUnreviewed}>
                <Ic n="check"/> {conciliando?"Conciliando no servidor...":"Confirmar conciliação"}
              </Btn>
            </div>
            {conciliando&&<p role="status" aria-live="polite" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",fontWeight:600,textAlign:"right"}}>Validando transação, funcionário, obra e valor. Aguarde a confirmação.</p>}
          </div>
        </Modal>
      )}

      {/*  Modal: revisar sugestão do motor de candidatos  */}
      {candidatoModal && (() => {
        const tr = (data.transacoes||[]).find(t=>t.id===candidatoModal.trId);
        if (!tr) return null;
        const cs = candidatosPorTransacao.get(tr.id) || [];
        const c = cs[candidatoModal.idx];
        return (
          <Modal title="Revisar sugestão de conciliação" onClose={fecharCandidato} wide>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
              <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
                <div style={{background:"var(--arcd-surface-card)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>Movimento bancário</p>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-1)"}}>{tr.descricao}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{fmtDateFull(tr.data)}</p>
                  <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,marginTop:"var(--arcd-space-1)",color:Number(tr.valor)>0?"var(--arcd-success-text)":"var(--arcd-danger-text)"}}>{Number(tr.valor)>0?"+":""}{fmt(Math.abs(tr.valor))}</p>
                </div>
                <div style={{background:c?`${corFaixa(c.confianca)}0C`:"var(--arcd-surface-card)",border:`1.5px solid ${c?corFaixa(c.confianca):C.border}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>Candidata sugerida</p>
                  {c ? <>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-1)"}}>{c.titulo}</p>
                    {c.contraparte && <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{c.contraparte}</p>}
                    <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-1)"}}>
                      <SemanticBadge tone={toneFaixa[c.confianca]}>{c.score} pts · {rotuloFaixa[c.confianca]}</SemanticBadge>
                      {cs.length>1 && <span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{candidatoModal.idx+1} de {cs.length}</span>}
                    </div>
                  </> : <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>Nenhuma candidata encontrada para esta transação.</p>}
                </div>
              </div>

              {c && c.motivos.length>0 && (
                <div style={{background:`${C.blue}08`,border:`var(--arcd-border-width) solid ${C.blue}44`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-info-text)",marginBottom:"var(--arcd-space-half)"}}>Por que esta candidata</p>
                  {c.motivos.map((m,i)=><p key={i} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>· {m}</p>)}
                </div>
              )}
              {c?.tipo==="tituloFolha" && c.metadados?.payroll && (()=>{
                const folha=c.metadados.payroll;
                return <div style={{background:`${C.green}08`,border:`var(--arcd-border-width) solid ${C.green}44`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-success-text)"}}>Título de folha · {c.podeVincular?"pagamento já registrado":"confira antes de liquidar"}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>{folha.funcionario} · CPF {folha.cpfMascarado} · PIX {folha.chavePixMascarada}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Titular: {folha.titularPix||"não informado"} · Período: {folha.periodo||"não informado"}</p>
                  <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-primary)"}}>
                    <span>Bruto: <b>{fmt(folha.bruto)}</b></span><span>Benefícios: <b>{fmt(folha.beneficios)}</b></span>
                    <span>Adiantamentos/descontos: <b>{fmt(folha.adiantamentos+folha.descontos)}</b></span><span>Líquido: <b>{fmt(folha.liquido)}</b></span>
                    <span style={{gridColumn:"1 / -1"}}>Saldo em aberto: <b>{fmt(folha.saldo)}</b> · Rateio: {(folha.rateiosPorObra||[]).map(r=>`${nomeObra(r.obraId)} ${fmt(r.valor)}`).join(" · ")||"não informado"}</span>
                  </div>
                  <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>{c.podeVincular?"O vínculo confirma o pagamento já registrado e preserva a competência e o rateio de mão de obra no DRE.":"Esta ação liquida o título e registra o vínculo bancário, preservando o custo de mão de obra existente no DRE."}</p>
                </div>;
              })()}
              {c && c.alertas.length>0 && (
                <div style={{background:`${C.orange}0C`,border:`var(--arcd-border-width) solid ${C.orange}55`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-warning-text)",marginBottom:"var(--arcd-space-half)"}}>Alertas</p>
                  {c.alertas.map((m,i)=><p key={i} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",marginTop:"var(--arcd-space-half)"}}>! {m}</p>)}
                </div>
              )}
              {c && c.bloqueios.length>0 && (
                <div style={{background:`${C.red}0C`,border:`var(--arcd-border-width) solid ${C.red}55`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-danger-text)",marginBottom:"var(--arcd-space-half)"}}>Bloqueado</p>
                  {c.bloqueios.map((m,i)=><p key={i} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-danger-text)",marginTop:"var(--arcd-space-half)"}}>· {m}</p>)}
                </div>
              )}

              {c && c.podeRegistrarPagamento && (
                <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
                  <Inp label="Valor do extrato (R$)" type="number" value={String(Math.abs(Number(tr.valor)))} disabled/>
                  <Inp label="Data do extrato" type="date" value={tr.data} disabled/>
                </div>
              )}

              <div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
                {c?.tipo==="maoObraPonto" && <Btn onClick={()=>{fecharCandidato();abrirApropriacao(tr);}}><Ic n="check"/> Abrir cartão PIX</Btn>}
                {c && c.podeVincular && c.bloqueios.length===0 && <Btn disabled={conciliando||reviewSaving} onClick={()=>executarVincular(tr,c)}><Ic n="check"/> Confirmar vínculo</Btn>}
                {c && !c.podeVincular && c.podeRegistrarPagamento && c.bloqueios.length===0 && <Btn disabled={conciliando||reviewSaving} onClick={()=>executarRegistrarPagamento(tr,c)}><Ic n="check"/> {Number(tr.valor)>0?"Registrar recebimento e conciliar":"Registrar pagamento e conciliar"}</Btn>}
                {cs.length>1 && <Btn v="secondary" onClick={()=>trocarCandidato(1)}>Outro candidato</Btn>}
                {c && !modoConciliacaoRh&&<Btn v="secondary" onClick={()=>rejeitarCandidato(tr,c)}>Não corresponde</Btn>}
              </div>
              <div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap",paddingTop:"var(--arcd-space-2)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                {!modoConciliacaoRh&&c?.tipo!=="maoObraPonto" && <Btn v="secondary" onClick={()=>{fecharCandidato();abrirApropriacao(tr);}}>Rateio manual / criar lançamento</Btn>}
                {!modoConciliacaoRh&&<Btn v="secondary" onClick={()=>{fecharCandidato();setTransferModal({trId:tr.id});}}>Transferência interna</Btn>}
                {!modoConciliacaoRh&&<Btn v="secondary" onClick={()=>{fecharCandidato();setEstornoModal({trId:tr.id});}}>Estorno</Btn>}
                <Btn v="secondary" onClick={fecharCandidato}>Manter pendente</Btn>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/*  Modal: transferência interna  */}
      {transferModal && (() => {
        const tr = (data.transacoes||[]).find(t=>t.id===transferModal.trId);
        if (!tr) return null;
        const opcoes = candidatasTransferencia(tr);
        const caixas = podeOperarConc && podeAcessarAba(currentUser,"caixa")
          ? data.obras.filter(obra=>obra.hasCaixa && obra.active!==false && (!currentUser.obraId||currentUser.obraId===obra.id)) : [];
        const caixaId = transferModal.workCashObraId || "";
        return (
          <Dialog open title="Marcar como transferência interna" onOpenChange={()=>!conciliando&&setTransferModal(null)}>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.5}}>
                Escolha a outra ponta do movimento (mesma conta ou outra conta cadastrada, sinal oposto, valor e data próximos).
                Nenhuma receita ou despesa é gerada - o DRE não é afetado.
              </p>
              {caixas.length>0&&<TaskDisclosure summary={Number(tr.valor)<0?"Transferir para o caixa da obra":"Registrar devolução do caixa da obra"}>
                <p>{Number(tr.valor)<0?"Saída do banco e entrada no caixa":"Saída do caixa e entrada no banco"} · <strong>{fmt(Math.abs(tr.valor))}</strong>. O vínculo não altera o resultado.</p>
                <FilterSelect label="Caixa da obra" placeholder="Selecione a obra" value={caixaId}
                  onChange={event=>setTransferModal(current=>({...current,workCashObraId:event.target.value}))}
                  options={caixas.map(obra=>({value:obra.id,label:obra.name}))}/>
                <Button disabled={!caixaId||conciliando} onClick={()=>confirmarTransferenciaCaixa(tr,caixaId)}>Vincular ao caixa</Button>
              </TaskDisclosure>}
              {opcoes.length===0
                ? <p style={{fontSize:"var(--arcd-type-label)",color:C.orange}}>Nenhuma transação pendente com sinal oposto e valor parecido foi encontrada.</p>
                : <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                    {opcoes.map(o=>
                      <button key={o.id} onClick={()=>confirmarTransferencia(tr,o)} style={{textAlign:"left",cursor:"pointer",background:"var(--arcd-surface-page)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{o.descricao}</p>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{fmtDateFull(o.data)} · {fmt(Math.abs(o.valor))}</p>
                      </button>
                    )}
                  </div>}
              <Btn v="secondary" onClick={()=>setTransferModal(null)} full>Cancelar</Btn>
            </div>
          </Dialog>
        );
      })()}

      {/*  Modal: estorno  */}
      {estornoModal && (() => {
        const tr = (data.transacoes||[]).find(t=>t.id===estornoModal.trId);
        if (!tr) return null;
        const opcoes = candidatasEstorno(tr);
        return (
          <Modal title="Vincular a um estorno" onClose={()=>setEstornoModal(null)}>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.5}}>
                Escolha o movimento original que está sendo estornado. O movimento original nunca é apagado.
              </p>
              {opcoes.length===0
                ? <p style={{fontSize:"var(--arcd-type-label)",color:C.orange}}>Nenhum movimento de sinal oposto e valor parecido foi encontrado - você pode marcar sem origem localizada.</p>
                : <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                    {opcoes.map(o=>
                      <button key={o.id} onClick={()=>confirmarEstorno(tr,o)} style={{textAlign:"left",cursor:"pointer",background:"var(--arcd-surface-page)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{o.descricao}</p>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{fmtDateFull(o.data)} · {fmt(Math.abs(o.valor))}</p>
                      </button>
                    )}
                  </div>}
              <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
                <Btn v="secondary" onClick={()=>setEstornoModal(null)} full>Cancelar</Btn>
                <Btn v="secondary" onClick={()=>confirmarEstorno(tr,null)} full>Sem origem localizada</Btn>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/*  Modal: conta bancária  */}
      {contaBancariaModal && (
        <Modal title={contaBancariaModal.id?"Editar conta bancária":"Nova conta bancária"} onClose={()=>setContaBancariaModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
            <Inp label="Nome / apelido *" value={contaBancariaModal.nome} onChange={v=>setContaBancariaModal(f=>({...f,nome:v}))}/>
            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
              <Inp label="Banco" value={contaBancariaModal.banco} onChange={v=>setContaBancariaModal(f=>({...f,banco:v}))}/>
              <Sel label="Tipo" value={contaBancariaModal.tipo} onChange={v=>setContaBancariaModal(f=>({...f,tipo:v}))} options={[{v:"corrente",l:"Conta corrente"},{v:"poupanca",l:"Poupança"},{v:"caixa",l:"Caixa interno"}]}/>
              <Inp label="Agência" value={contaBancariaModal.agencia} onChange={v=>setContaBancariaModal(f=>({...f,agencia:v}))}/>
              <Inp label="Conta" value={contaBancariaModal.conta} onChange={v=>setContaBancariaModal(f=>({...f,conta:v}))}/>
              <Inp label="Titular" value={contaBancariaModal.titular} onChange={v=>setContaBancariaModal(f=>({...f,titular:v}))}/>
              <Inp label="Documento do titular" value={contaBancariaModal.documentoTitular} onChange={v=>setContaBancariaModal(f=>({...f,documentoTitular:v}))}/>
              <Inp label="Chave PIX desta conta" value={contaBancariaModal.pixKey} onChange={v=>setContaBancariaModal(f=>({...f,pixKey:v}))}/>
              <Inp label="Saldo inicial (R$)" type="number" value={contaBancariaModal.saldoInicial} onChange={v=>setContaBancariaModal(f=>({...f,saldoInicial:v}))}/>
            </div>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",lineHeight:1.4}}>
              Cadastrar a chave PIX permite que a Conciliação reconheça automaticamente uma
              transferência entre contas da própria empresa, em vez de sugerir como receita/despesa nova.
            </p>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setContaBancariaModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>salvarContaBancaria(contaBancariaModal)} full>Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}

      {/*  Modal: regra de auto-classificação  */}
      {regraModal && (
        <Modal title={regraModal.id?"Editar regra":"Nova regra"} onClose={()=>setRegraModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
            <Inp label="Nome da regra" value={regraModal.nome} onChange={v=>setRegraModal(f=>({...f,nome:v}))}/>
            <Inp label="Quando a descrição contiver *" value={regraModal.padrao} onChange={v=>setRegraModal(f=>({...f,padrao:v}))} placeholder="Ex.: CELPE, ALUGUEL, PIX JOSE DAVID"/>
            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
              <Sel label="Tipo de movimento da regra" value={regraModal.direction||"saida"} onChange={v=>setRegraModal(f=>({...f,direction:v,categoria:findReconciliationCategory(data,{direction:v,destination:f.destino,category:f.categoria})?f.categoria:""}))} options={[{v:"entrada",l:"Entrada"},{v:"saida",l:"Saída"}]}/>
              <Sel label="Vai para" value={regraModal.destino} onChange={v=>setRegraModal(f=>({...f,destino:v,obraId:"",categoria:findReconciliationCategory(data,{direction:f.direction||"saida",destination:v,category:f.categoria})?f.categoria:""}))} options={[{v:"obra",l:"Uma obra"},{v:"empresa",l:"A empresa"}]}/>
              {regraModal.destino==="obra"&&<Sel label="Obra" value={regraModal.obraId} onChange={v=>setRegraModal(f=>({...f,obraId:v}))} options={[{v:"",l:"Selecione..."},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>}
              <CategoryCombobox label="Categoria da regra" required value={regraModal.categoria} onChange={v=>setRegraModal(f=>({...f,categoria:v}))} options={reconciliationCategories(data,{direction:regraModal.direction||"saida",destination:regraModal.destino})}/>
            </div>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.45}}>
              Vira só uma sugestão na Fila inteligente - nunca conciliada sozinha. Uma regra nunca deve fixar a obra
              a partir só do fornecedor quando ele atende mais de uma obra.
            </p>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setRegraModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>salvarRegra(regraModal)} full>Salvar regra</Btn>
            </div>
          </div>
        </Modal>
      )}

      {/*  Modal: fechamento bancário  */}
      {fecharModal && (() => {
        const r = resumoFechamento(fecharModal);
        const diferencaCentavos = r.saldoBancoCentavos!=null ? r.saldoBancoCentavos - r.saldoCalculadoCentavos : 0;
        return (
          <Modal title="Fechar período bancário" onClose={()=>setFecharModal(null)}>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
              <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
                <Inp label="Início do período" type="date" value={fecharModal.dataInicio} onChange={v=>setFecharModal(f=>({...f,dataInicio:v}))}/>
                <Inp label="Fim do período" type="date" value={fecharModal.dataFim} onChange={v=>setFecharModal(f=>({...f,dataFim:v}))}/>
                <Inp label="Saldo final no extrato (R$, opcional)" type="number" value={fecharModal.saldoBanco} onChange={v=>setFecharModal(f=>({...f,saldoBanco:v}))}/>
              </div>
              <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}><span>Saldo inicial</span><span>{fmt(deCentavos(r.saldoInicialCentavos))}</span></div>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-success-text)",marginTop:"var(--arcd-space-half)"}}><span>+ Créditos</span><span>{fmt(deCentavos(r.creditosCentavos))}</span></div>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-danger-text)",marginTop:"var(--arcd-space-half)"}}><span>- Débitos</span><span>{fmt(deCentavos(r.debitosCentavos))}</span></div>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-body)",fontWeight:600,marginTop:"var(--arcd-space-1)",paddingTop:"var(--arcd-space-1)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><span>Saldo calculado</span><span>{fmt(deCentavos(r.saldoCalculadoCentavos))}</span></div>
                {r.saldoBancoCentavos!=null && <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",fontWeight:600,marginTop:"var(--arcd-space-1)",color:Math.abs(diferencaCentavos)<=1?"var(--arcd-success-text)":"var(--arcd-danger-text)"}}><span>Diferença vs. banco</span><span>{fmt(deCentavos(diferencaCentavos))}</span></div>}
              </div>
              {r.pendentes.length>0 && <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",fontWeight:600}}>! {contar(r.pendentes.length,"transação ainda pendente","transações ainda pendentes")} neste período.</p>}
              <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
                <Btn v="secondary" onClick={()=>setFecharModal(null)} full>Cancelar</Btn>
                <Btn onClick={confirmarFechamento} full>Fechar período</Btn>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
