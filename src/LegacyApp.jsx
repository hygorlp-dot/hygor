import {invoiceFiscalPending} from "./domains/financeiro/payables.js";
import {isDateInClosedPeriod,isCompetenceInClosedPeriod} from "./domains/financeiro/workflows.js";
import {hasWorkspaceEditor} from './features/workflow/editing-scope.js';
import {ChatFlutuante} from './features/workflow/ChatFlutuante.jsx';
import {CompanySelector} from './features/company/CompanySelector.jsx';
import './features/company/company-selector.css';
import {activeCompany,companyStorageKey,companyIsolationActive} from './lib/company-scope.js';
import {trocarEmpresa,trocarPerfilOperacional} from './api.js';
import {workNavigationGroups,workNavigationTarget} from './domains/obras/work-navigation.js';
import {DesktopTVWork} from './domains/dashboard/components/DesktopTVWork.jsx';
import {DISTANCE_VIEW_COLORS} from './design-system/themes/themeRegistry.js';
import {openConferenceFindings} from './domains/qualidade/conference-workflow.js';
import {portalLoginUrl} from "./client-portal/routes.js";
import {PublicationReview} from "./client-portal/components/PublicationReview.jsx";
import {openReportPreview} from './reports/report-preview.js';
import {ReportIdentityDialog} from './reports/ReportIdentityDialog.jsx';
import {WorkspaceCommandBar,WorkspaceHeading} from './design-system/patterns/WorkspaceCommandBar.jsx';
import {WorkContextStamp} from './features/workflow/WorkContextStamp.jsx';
import {ScopeNote} from './design-system/patterns/ScopeNote.jsx';
import {EmptyState} from './design-system/patterns/FeedbackState.jsx';
import {getPlanningBudget} from './domains/orcamentos/calculations.js';
import {DashboardFinancialReading} from './domains/dashboard/components/DashboardFinancialReading.jsx';
import {DashboardDailyOperation} from './domains/dashboard/components/DashboardDailyOperation.jsx';
import {DashboardPriorities} from './domains/dashboard/components/DashboardPriorities.jsx';
import {OPEN_FIELD_REPORT_DAY} from './domains/obras/field-report-workflow.js';
import {Comunicacao} from './features/workflow/Comunicacao.jsx';
import {useRecordPage} from './design-system/data/useRecordPage.js';
import {RecordListPagination} from './design-system/data/RecordListPagination.jsx';
import WorkCashView from "./features/financeiro/WorkCashView.jsx";
import {TaskDisclosure} from './design-system/patterns/TaskDisclosure.jsx';
import {setWorkContextObra,useSyncedWorkObra,useWorkContextScreen} from './features/workflow/work-context.js';
import {SaveRecoveryContext} from './features/workflow/SaveRecoveryContext.jsx';
import {SaveRecovery} from './domains/sync/SaveRecovery.jsx';
import PaymentDialog from './features/financeiro/PaymentDialog.jsx';
import PaymentObligationCard from './features/financeiro/PaymentObligationCard.jsx';
import PaymentReversalDialog from './features/financeiro/PaymentReversalDialog.jsx';
import {canRecordPayable} from './domains/financeiro/payable-access.js';
import {D4_ACTION,isD4Restricted} from './domains/administracao/d4-action-restrictions.js';
import {awaitingBankReconciliation,requiresBankReconciliation} from './domains/financeiro/payment-evidence.js';
import {active as activeFinancialRecord} from './domains/financeiro/facts.js';
import PendingOperations from './features/workflow/PendingOperations.jsx';
import {useQueuePreferences} from './features/workflow/useQueuePreferences.js';
import {SidebarResize, useSidebarWidth} from './design-system/patterns/SidebarResize.jsx';
import {SelectControl} from './design-system/primitives/Select.jsx';
import {RecordAction} from './design-system/primitives/RecordAction.jsx';
import {ChoiceControl} from './design-system/primitives/ChoiceControl.jsx';
import {Input as StandardInput} from './components/ui/input.jsx';
import {Button as StandardButton} from './components/ui/button.jsx';
import {FilterBar} from "./design-system/patterns/FilterBar.jsx";
import { C, C_ARCD_SETOR, FONT_DISPLAY, TYPO, KB, semanticToneFromLegacyColor } from "./legacy/palette.js";
export { C, C_ARCD_SETOR, TYPO, KB } from "./legacy/palette.js";
import { uid, today, fmt, fmtCompact, fmtDate, fmtDateFull, pct1, monthName, MONTHS, fullMonth, fmtMesAno, escapeHtml, compactNumber, maiusculoOrcamento, proximoCodigoArcd, obraContextoSalvo, compLabel, rotuloRamo, numeroCodigoArcd, formatarCodigoArcd } from "./legacy/format.js";
export { uid, today, fmt, fmtCompact, fmtDate, fmtDateFull, monthName, MONTHS, fullMonth, fmtMesAno, escapeHtml, compactNumber, maiusculoOrcamento, proximoCodigoArcd, obraContextoSalvo, compLabel, rotuloRamo } from "./legacy/format.js";
import { prazoObra } from "./domains/obras/legacy-deadline.js";
import { LoadingState, Ic, Btn, Inp, Sel, SelBtn, Badge, ArcdChartTooltip, ChartPanel, PageHero, TabRow, Divider, Modal, MiniKpi, Bloco, CampoCNPJ, textoUi, conteudoUi, ChartLegend, buscarCNPJ, SIGLAS_UI } from "./legacy/ui.jsx";
export { Ic, Btn, Inp, Sel, SelBtn, Badge, ArcdChartTooltip, ChartPanel, PageHero, TabRow, Divider, Modal, MiniKpi, Bloco, CampoCNPJ } from "./legacy/ui.jsx";
import { XLSX, carregarXLSX, lerSinapiEmSegundoPlano, arquivoComoDataUrl, comprimirImagem } from "./legacy/files.js";
export { XLSX, carregarXLSX, lerSinapiEmSegundoPlano, arquivoComoDataUrl, comprimirImagem } from "./legacy/files.js";
import { COM_ETAPAS, COM_IMOBILIARIO_SECTIONS, COM_JORNADA, COM_PERDAS, COM_ROUTE_SECTION, COM_TEMPERATURA, cicloMedioVenda, comDateTime, comDias, comEtapaLabel, comFaseDaEtapa, conversaoPorFase, momentosIndicacao, npsResumo, rankingIndicadores, taxaIndicacao } from "./domains/comercial/legacy-model.js";
export { COM_ETAPAS, COM_IMOBILIARIO_SECTIONS, COM_JORNADA, COM_PERDAS, COM_ROUTE_SECTION, COM_TEMPERATURA, cicloMedioVenda, comDateTime, comDias, comEtapaLabel, comFaseDaEtapa, conversaoPorFase, momentosIndicacao, npsResumo, rankingIndicadores, taxaIndicacao } from "./domains/comercial/legacy-model.js";
import { LazyRealEstateCommercial } from "./domains/comercial/LegacyRealEstate.jsx";
export { LazyRealEstateCommercial } from "./domains/comercial/LegacyRealEstate.jsx";
import { GestaoAprovacoes, GestaoUsuarios, ROLES, SETORES_APROVACAO, novaPoliticaAprovacao, MOTORES_APROVACAO_POR_ENTIDADE, MODELOS_PORTE_APROVACAO, novaCondicaoAprovacao, EditorCondicaoAprovacao, novaEtapaAprovacao, EditorEtapaAprovacao, ROTULOS_AUTOAPROVACAO, ACCESS_SECTORS, TAB_META, etapaModelo, CAMPOS_CONTEXTO_APROVACAO, ROTULOS_OPERADOR_APROVACAO, TIPOS_APROVADOR_APROVACAO, ROTULOS_MODO_QUORUM, ROTULOS_SEM_APROVADOR, ROTULOS_ACAO_VENCIMENTO, TAB_META_BASE } from "./domains/administracao/LegacySettings.jsx";
export { GestaoAprovacoes, GestaoUsuarios, ROLES, SETORES_APROVACAO, MOTORES_APROVACAO_POR_ENTIDADE } from "./domains/administracao/LegacySettings.jsx";
import { FornecedorEditorPilot, ModalCotacaoWhatsApp, fornecedoresParaMateriais, guardaPreco, linkWhatsApp, melhorPrecoHist, mensagemWhatsAppCobranca, mensagemWhatsAppCompra, oportunidadesConsolidacao, pedidosEmAtraso, slaSolicitacao, UNIDADES_PADRAO, CATS_MATERIAL, ModalFornecedor, LazySupplierEditor, normDesc, SLA_DIAS, ramosDosCnaes, CampoCEP, CNAE_RAMOS, PALAVRAS_RAMO } from "./domains/compras/LegacySupport.jsx";
export { FornecedorEditorPilot, ModalCotacaoWhatsApp, fornecedoresParaMateriais, guardaPreco, linkWhatsApp, melhorPrecoHist, mensagemWhatsAppCobranca, mensagemWhatsAppCompra, oportunidadesConsolidacao, pedidosEmAtraso, slaSolicitacao, UNIDADES_PADRAO, CATS_MATERIAL } from "./domains/compras/LegacySupport.jsx";
import { LinksDocumentosAuditaveis, ModalLegendaDocumento, ModoIADocumento, jsonDaRespostaIA, C_MODO_IA, destinosDocumentoIA, identificarObraPeloNomeArquivo, sugerirDestinoDocumento, normalizarIdentificacaoObra } from "./features/financeiro/LegacyDocumentTools.jsx";
export { LinksDocumentosAuditaveis, ModalLegendaDocumento, ModoIADocumento, jsonDaRespostaIA } from "./features/financeiro/LegacyDocumentTools.jsx";
import { LICENCAS, LIC_STATUS, LIC_TERRAS_ALPHA_VERIFICACAO, licStatusInfo, licencaPorId, preRequisitosOk, progressoChecklist, CONTRACT_LABELS, DIA_VENC_1_PADRAO, DIA_VENC_2_PADRAO, clampDiaNoMes, LIC_SIMPLIFICADA_PRE, LIC_SIMPLIFICADA_DOCS, LIC_TERRAS_ALPHA_PRE, LIC_TERRAS_ALPHA_DOCS } from "./domains/licenciamento/legacy-checklists.js";
export { LICENCAS, LIC_STATUS, LIC_TERRAS_ALPHA_VERIFICACAO, licStatusInfo, licencaPorId, preRequisitosOk, progressoChecklist, CONTRACT_LABELS, DIA_VENC_1_PADRAO, DIA_VENC_2_PADRAO, clampDiaNoMes } from "./domains/licenciamento/legacy-checklists.js";
import { ETAPAS_PADRAO, MAX_NIVEL, CLASSE_ABC, SINAPI_UFS, calcControleCustosOrcamento } from "./domains/orcamentos/legacy-reference.js";
export { ETAPAS_PADRAO, MAX_NIVEL, CLASSE_ABC, SINAPI_UFS, calcControleCustosOrcamento } from "./domains/orcamentos/legacy-reference.js";
import { ModalComposicao, ModalMaterial } from "./domains/estoque/LegacyEditors.jsx";
export { ModalComposicao, ModalMaterial } from "./domains/estoque/LegacyEditors.jsx";
import { semAcentoConc, parseBRConc, chaveTransacao, somaRateios, sugerirRateio, diasEntre, sugerirMedicoes, sugerirPagamentoMaoObra, periodoPontoDaTransacao, valorEsperadoPonto } from "./domains/conciliacao/legacy-suggestions.js";
export { semAcentoConc, parseBRConc, chaveTransacao, somaRateios, sugerirRateio, diasEntre, sugerirMedicoes, sugerirPagamentoMaoObra, periodoPontoDaTransacao } from "./domains/conciliacao/legacy-suggestions.js";
import { montarRelatorioPadraoHtml, abrirRelatorioPadrao, gerarFichaFuncionarioPDF, ARCD_LOGO, calcFrequenciaMensalFuncionario, calcRankingFrequencia, FICHA_TIPO_LABEL } from "./reports/legacy-standard.js";
export { montarRelatorioPadraoHtml, abrirRelatorioPadrao, gerarFichaFuncionarioPDF, ARCD_LOGO } from "./reports/legacy-standard.js";
import { calcObraLaborCost, calcDREObra, calcDREConsolidado, calcDREHistorico, calcVisaoFinanceira, calcLedgerAcumulado, calcProjecaoContratoObra, calcularRankingFinanceiro } from "./domains/financeiro/legacy-calculations.js";
import {useVisualViewportBounds} from "./lib/useVisualViewportBounds.js";
import {useUnsavedChanges} from "./features/workflow/useUnsavedChanges.js";
import UnsavedChangesPrompt from "./features/workflow/UnsavedChangesPrompt.jsx";
import {workStageCosts} from "./domains/financeiro/work-stage-costs.js";
import {AditivosContrato} from "./domains/obras/components/AditivosContrato.jsx";
import {WorkflowWarnings} from './domains/compras/components/ProcurementProcessStatus.jsx';
import {validatePurchasePayment} from './domains/financeiro/purchase-payment-validation.js';
import { sessionContext } from "./lib/session-context.js";
import {HelpButton} from './features/help/HelpButton.jsx';
import {useHelpTopic} from './features/help/HelpContext.jsx';
import {FINANCE_HELP, WORK_HELP} from './features/help/help-topics.js';
import {Textarea as SharedTextarea} from "./design-system/primitives/Textarea.jsx";
import {Button as SharedUiButton} from "./components/ui/button.jsx";
import {legacyButtonRole} from "./design-system/primitives/button-contract.js";
import PaymentOverview from "./features/financeiro/PaymentOverview.jsx";
import WorkStageCosts from "./features/financeiro/WorkStageCosts.jsx";
import DocumentCenter from "./features/financeiro/DocumentCenter.jsx";
import ClosingPending from "./features/financeiro/ClosingPending.jsx";
import {monthlyClosingControls} from "./domains/financeiro/monthly-closing-controls.js";
import ClosingOriginEditor from './features/financeiro/ClosingOriginEditor.jsx';
import {closingCorrectionScope} from './domains/financeiro/closing-correction.js';
import RecordRecoveryPanel,{SessionRenewalFields} from './features/financeiro/RecordRecoveryPanel.jsx';
import {useRecordRecovery} from './features/financeiro/useRecordRecovery.js';
import {invoiceRecoveryFields,formatInvoiceEditor} from './features/financeiro/record-recovery.js';
import {invoiceBankContext,hasInvoiceBankPayment} from './domains/financeiro/record-continuity.js';
import CashWorkspace from "./features/financeiro/CashWorkspace.jsx";
import DreBankPosition from "./features/financeiro/DreBankPosition.jsx";
import FinanceToday from "./features/financeiro/FinanceToday.jsx";
import FinancialMemorial from "./features/financeiro/FinancialMemorial.jsx";
import FinancialHomologationReport from "./features/financeiro/FinancialHomologationReport.jsx";
import {financeNextAction} from './domains/financeiro/next-action.js';
import {PurchaseDossier} from './domains/compras/components/PurchaseDossier.jsx';
import FinancialReportCenter from "./features/financeiro/FinancialReportCenter.jsx";
const ForecastWorkspace=lazy(()=>import("./features/financeiro/ForecastWorkspace.jsx"));
import InvoiceConference from "./features/financeiro/InvoiceConference.jsx";
import FinancialPreview from "./features/financeiro/FinancialPreview.jsx";
import {previewCompanyRecurrences} from "./domains/financeiro/recurrence-preview.js";
import {invoiceImportConflicts} from "./domains/financeiro/invoice-import-preview.js";
import {documentRegister} from "./domains/financeiro/document-register.js";
import {captureFinancePosition,restoreFinancePosition} from "./features/financeiro/navigation-context.js";
import {todayQueues,overviewEntries,financialEntry,positionEntries} from "./domains/financeiro/workspace.js";
import {AttendancePayMode} from "./domains/rh/components/AttendancePayMode.jsx";
import { createPortal } from "react-dom";
import { BRAND, MARCELL_LOGO } from "./brand/identity.js";
import { FinancialOverviewMetrics } from "./features/financeiro/FinancialOverviewMetrics.jsx";
import { PageHeader } from "./design-system/patterns/PageHeader.jsx";
import { contar, UI_TEXT } from "./design-system/copy.js";
import { WorkspaceNavigation } from "./design-system/patterns/WorkspaceNavigation.jsx";
import { Children, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { lazyWithCssRetry as lazy } from "./lib/lazy-with-css-retry.js";
import DreReconciliationManager from "./features/financeiro/DreReconciliationManager.jsx";
import { useWorkspaceNavigation } from "./navigation/use-workspace-navigation.js";
import { buildGlobalSearchIndex } from "./navigation/global-search.js";
import { BuscaGlobal } from "./navigation/BuscaGlobal.jsx";
import { Obsoletos, VazioObs } from "./domains/administracao/components/Obsoletos.jsx";
import { FlowTabs, WorkflowContext, useWorkflow, useRememberWorkflowScope } from "./features/workflow/WorkflowNavigation.jsx";
import {useWorkspaceState,useWorkspaceScroll,WorkflowReturn} from "./features/workflow/workspace-session.jsx";
import {LaborAreaTabs} from './domains/rh/components/LaborAreaTabs.jsx';
import {laborArea,matchesLaborArea} from './domains/rh/labor-area.js';
import { normalizeWorkflowScope } from "./features/workflow/workflow-model.js";
import MonthlyDreMemorial from "./features/financeiro/MonthlyDreMemorial.jsx";
import AnnualDre from "./features/financeiro/AnnualDre.jsx";
import {AttendanceCertificateDialog} from "./domains/ponto/components/AttendanceCertificateDialog.jsx";

// O navegador não conversa mais com o banco. Fala com /api/data, que roda no
// servidor e é quem guarda a chave. Sem chave de banco neste bundle.
import { provisionarContaEmail, definirPinOperador,
         logout as encerrarSessao,
         registrarPresenca, encerrarPresenca, listarPresencas,
         loadDataWithMeta, adoptServerVersion,renewEditingSession,
         criarEstruturaOneDrive, criarPastaOneDrive, listarPastaOneDrive, enviarArquivoOneDrive, obterLinkArquivoOneDrive,
         arquivarQuinzena, restaurarQuinzena,
         carregarQuinzenaArquivada, chamarIA, verificarStatusIA, configurarGemini,
         removerConfiguracaoIA, consultarCNPJReceita, buscarResumoDiario,
         consultarSombraFinanceira, prepararSombraFinanceira, sincronizarSombraFinanceira, gerarProjecoesDreAusentes,
         consultarDreCanonico, consultarDreEmpresaCanonico, consultarCustoAcumuladoObras, executarComandoFinanceiro,
         executarComandoOperacional, executarComandoPonto,
         gerenciarAcessoPortalCliente } from "./api";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Card } from "./components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { MobileRecordList } from "./design-system/data/MobileRecordList.jsx";
import { ThemeMenu } from "./design-system/theme/ThemeMenu.jsx";
import { useTheme } from "./design-system/theme/ThemeProvider.jsx";
import { ThemeSettings } from "./design-system/theme/ThemeSettings";
import { Button as DesignSystemButton } from "./design-system/primitives/Button.jsx";
import { Dialog as DesignSystemDialog } from "./design-system/primitives/Dialog.jsx";
import { Badge as DesignSystemBadge } from "./design-system/primitives/Badge.jsx";
import { Input as DesignSystemInput } from "./design-system/primitives/Input.jsx";
import { Select as DesignSystemSelect } from "./design-system/primitives/Select.jsx";
import { ChevronLeft, ChevronRight, Search, RefreshCw, Maximize, Minimize } from "lucide-react";
import { RecordMore } from "./design-system/primitives/RecordMore.jsx";
import { features } from "./config/features";
import { SUPPLIER_CATEGORIES as RAMOS_FORNECIMENTO } from "./domains/suppliers/categories";
import { useCountUp } from "./lib/useCountUp";
import { useBreakpoint } from "./hooks/useBreakpoint";
const LazyLegacyMobileNavigation = lazy(() => import("./mobile/LegacyMobileNavigation.jsx")
  .then(module => ({ default:module.LegacyMobileNavigation })));
const Equipamentos = lazy(() => import("./domains/equipamentos/components/EquipamentosView"));
const PatrimonioEmpresa = lazy(() => import("./domains/patrimonio/components/PatrimonioEmpresaView"));
const DiarioObra = lazy(() => import("./domains/obras/components/DiarioObraView.jsx"));
const ImportarDoREP = lazy(() => import("./domains/ponto-eletronico/components/ImportarDoREP.jsx").then(module => ({ default: module.ImportarDoREP })));
const Estoque = lazy(() => import("./domains/estoque/components/EstoqueView.jsx"));
const ProjectTimerStatus = lazy(() => import("./domains/projetos/ProjectTimerStatus.jsx"));
const ProjetosEngenharia = lazy(() => import("./domains/projetos/ProjetosView.jsx"));
const ArquivosObra = lazy(() => import("./domains/arquivos/ArquivosView.jsx"));
const Licenciamento = lazy(() => import("./domains/licenciamento/components/LicenciamentoView.jsx"));
const Conferencia = lazy(() => import("./domains/qualidade/components/ConferenciaView.jsx"));
const EquipeObrasTV = lazy(() => import("./domains/ponto-eletronico/components/EquipeObrasTV.jsx"));
const EquipeObras = lazy(() => import("./domains/ponto-eletronico/components/EquipeObrasView.jsx"));
const PontoEletronico = lazy(() => import("./domains/ponto-eletronico/components/PontoEletronicoView.jsx"));
// Onda 4 do raio-X (item 12, 26/08/2026): cada tela de gráfico vira seu
// próprio chunk lazy - Recharts+d3 só entram no bundle quando a tela
// efetivamente monta. Ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md.
const LazyCubChart = lazy(() => import("./components/charts/CubChart.jsx"));
import RelatoriosView from "./features/relatorios/RelatoriosView.jsx";
import ObrasCarteira from "./domains/obras/components/ObrasCarteira.jsx";
const LazyFinanceiroCharts = lazy(() => import("./components/charts/FinanceiroCharts.jsx"));
const LazyDreEmpresaHistoricoChart = lazy(() => import("./components/charts/DreEmpresaHistoricoChart.jsx"));
const LazyDreFaturamentoResultadoChart = lazy(() => import("./components/charts/DreFaturamentoResultadoChart.jsx"));
const LazyDreDistribuicaoCustosChart = lazy(() => import("./components/charts/DreDistribuicaoCustosChart.jsx"));
const LazyDreMargemChart = lazy(() => import("./components/charts/DreMargemChart.jsx"));
import {
  STATUS_PEDIDO, statusPedido, totalPedido, recebidoPedido,
  totalPagoPedido, saldoPagamentoPedido,
  situacaoCaixaObra,
} from "./domains/compras/calculations";
import { calcOrcadoComprado, niveisUmOrcamento } from "./domains/compras/budget-tracking";
import { mapaDaCotacao } from "./domains/compras/quote-map";
import { casarItensNota, divergenciasDoItem, fornecedorPorDocumento, lerXmlNfe, sugerirPedidosParaNota } from "./domains/compras/nfe-xml";
import { pedidosComItensAtrasados } from "./domains/compras/delivery-schedule";
import { supplierOrderEvidence, supplierQuoteSamples } from "./domains/compras/supplier-ranking-evidence.js";
import { calculateContractProjection } from "./domains/dre/calculations";
import { companyDreHistory } from "./domains/dre/company-dre-history.js";
import { PROJECT_EXPENSE_ROLES } from "./domains/financeiro/expense-commands.js";
import { DEFAULT_WORK_EXPENSE_CATEGORIES, workExpenseCategories } from "./domains/dre/work-expense-categories.js";
import { suggestClassificationRule } from "./domains/conciliacao/classification-rules.js";
import { reconciliationCategories } from "./domains/conciliacao/categories.js";
import {
  COMPANY_EXPENSE_CATEGORIES,
  COMPANY_EXPENSE_GROUPS,
  COMPANY_COST_CENTERS,
  COMPANY_PAYMENT_METHODS,
  companyCostCenterLabel,
  companyExpenseCategory,
  companyExpenseCategoryOptions,
  companyExpenseGroup,
  emptyCompanyExpenseGroupTotals,
} from "./domains/dre/expense-taxonomy";
import {
  buildFinancialLedger,
  selectDRE as selectLedgerDRE,
  selectCashFlow as selectLedgerCashFlow,
  selectAccountsReceivable as selectLedgerAccountsReceivable,
  selectAccountsPayable as selectLedgerAccountsPayable,
  selectCorporateOperatingCosts,
  selectFinancialMovements,
  toCents,
} from "./domains/financeiro/ledger";
import { createFinancialCalculationEngine } from "./domains/financeiro/calculation-engine";
import { duePeriodRange, isFinancialDate } from "./domains/financeiro/dates";
import { gerarRelatorioCaixaObraPDF } from "./reports/work-cash-report.js";
import { pedidoVivo } from "./domains/compras/purchase-position";
import { notaSemEfeito, saldoPagamentoNota, statusPagamentoNota, totalPagoNota, valorPagamentoNota } from "./domains/financeiro/payables";
import { createExecutiveSummaryEngine } from "./domains/controladoria/executive-summary";
import { SAVE_QUEUE_STATE } from "./domains/sync/save-queue";
import { useWorkspaceSaving } from "./features/workflow/use-workspace-saving.js";
import { OPERATIONAL_COMMAND } from "./domains/sync/operational-commands";
import { createOfflineOperationStore } from "./domains/campo-offline/local-store";

// Escopo original do campo-offline (queue.js OFFLINE_TYPES): só comandos que
// criam um registro pequeno e independente, sem leitura-modificação de um
// agregado compartilhado, entram aqui. Ver docs do achado de auditoria —
// conferência de qualidade e ponto ficam de fora de propósito (conflito de
// versão em replay / fila concorrente já existente).
const OFFLINE_QUEUEABLE_COMMANDS={
  [OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED]:{
    offlineType:"PROGRESS_RECORD_SAVE",
    entityId:command=>command?.payload?.record?.id||"",
  },
  [OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED]:{
    offlineType:"APR_SAVE",
    entityId:command=>command?.payload?.analysis?.id||"",
  },
};
import { MedicaoEvolucao } from "./domains/medicoes/components/MedicaoEvolucao.jsx";
export { MedicaoEvolucao, TerceirosNaMedicao } from "./domains/medicoes/components/MedicaoEvolucao.jsx";
import { calcSaldos } from "./domains/estoque/calculations";
import { dadosDaObraIsolados, recomporDadosDaObra } from "./domains/obras/work-data-snapshot.js";
import WorkDreCostEvidence from "./features/financeiro/WorkDreCostEvidence.jsx";
import { canAccessCompanyAttendanceArchive, canManageAttendanceWorkforce, resolveEmployeeAttendanceObraId, resolveHolidayObraId } from "./domains/ponto/permissions";
import { dashboardActiveWorks, resumoGestaoAVista, ultimoMesFechado } from "./domains/dashboard/gestao-a-vista.js";
import GestaoAVistaObras, {WORK_SCORE_SEARCH_ID} from "./domains/dashboard/components/GestaoAVistaObras.jsx";
import { applyAttendanceServerResult, applyAttendanceStatus, applyAttendanceStatusBatch } from "./domains/ponto/attendance-mutations";
import { createAttendanceCommandQueue } from "./domains/ponto/attendance-command-queue";
import { calculateAttendanceDayCost } from "./domains/ponto/payroll";
import { ATTENDANCE_STATUSES, ATTENDANCE_STATUS_LABEL, isLeaveStatus, isValidAttendanceStatus } from "./domains/ponto/attendance-status";
import { normalizeUnionDuesConfig } from "./domains/ponto/union-dues";
import {
  attStatus,
  buildPermissionEmail,
  canEditAttendance,
  employeeRelevantInPeriod,
  employeeRelevantOnDate,
  getAtt,
  getAttendanceCompletionMessage,
  getDays,
  getHolidayPayRule,
  getObraAttendanceSummary,
  getPayrollHolidays,
  getPayrollPaymentCalendar,
  getPlanningHolidays,
  getQ,
  isAttendanceLocked,
  isEmployeeEmployedOnDate,
  prIsWeekdayIso,
  prParseIso,
  prUniqueDates,
  toLocalISODate,
} from "./domains/ponto/attendance-engine";
import { calculateTimekeeping, formatMinutes } from "./domains/ponto/timekeeping";
// DISMISSAL_TO_RESCISSION_TYPE/RESCISSION_TYPE_TO_DISMISSAL,
// employeeLifecycleStatus, isRescissionActive, isAdvanceActive e
// buildAdvanceInstallments moveram com Equipe/Rescisao para
// src/domains/rh/components/ em 2026-08-20 (únicos consumidores). Só
import {
  createMonthlyClosingSnapshot,
} from "./domains/financeiro/workflows";
const Orcamento = lazy(() => import("./domains/orcamentos/components/OrcamentoView"));
const Planejamento = lazy(() => import("./domains/planejamento/components/PlanejamentoView"));
import { migrateSupplyData } from "./domains/suprimentos/migration";
import {
  referenceTotalOf,
} from "./domains/compras/unit-conversion";
import { montarRecebimento } from "./domains/compras/receipt";
import { dispatchConfirmedAttempt } from "./features/workflow/command-attempt.js";
const Compras = lazy(() => import("./domains/compras/components/ComprasView"));
// R6: "Chegou" (tela da obra) usa o mesmo modal de recebimento de Compras.
const ModalRecebimentoCompras = lazy(() => import("./domains/compras/components/ReceiptModal").then(m => ({ default: m.ModalRecebimento })));
import { normalizeRealEstateCommercial } from "./domains/comercial/real-estate";
import { APP_SCHEMA_VERSION, finalizeNormalizedData } from "./domains/data/record-schema";
import {
  digitsOnly as soDigitos,
} from "./domains/data/brazilian-documents";
import {
} from "./domains/terceirizados/catalog";
import {
  paymentFriday as getFridayOfWeek,
  paymentWeekRange as getWeekRange,
} from "./domains/terceirizados/payment-week";
const Terceiros = lazy(() => import("./domains/terceirizados/components/TerceirosView"));
const LazyMarcosCurvaASuprimentos = lazy(() => import("./domains/suprimentos/components/MarcosCurvaASuprimentos"));
import {
  statusRecebimentoMedicao,
} from "./domains/conciliacao/index.js";
import { hasEmployeePixNameEvidence } from "./domains/conciliacao/pix-card";
const Conciliacao = lazy(() => import("./features/conciliacao/ConciliacaoView"));
const MedicoesView = lazy(() => import("./domains/medicoes/components/MedicoesView"));
const Folha = lazy(() => import("./domains/ponto/components/FolhaView"));
import {
  validarPolitica,
  normalizeApprovalInstances, podeAdministrarPoliticas, podeGerenciarDelegacoes, OPERADORES,
} from "./domains/aprovacoes/index.js";
import { arcdApprovalEngine as motorAprovacaoGenerico } from "./domains/aprovacoes/arcd-engine.js";
import { ROLE_TABS, allowedTabsForUser, podeAcessarAba } from "./domains/administracao/abas-acesso.js";
import { construirFilaOperador, obrasDoDiarioNoDashboard } from "./domains/dashboard/operator-priorities.js";

const G = `
@keyframes chatMentionPulse{0%,100%{box-shadow:var(--arcd-shadow-md)}50%{box-shadow:0 0 0 8px color-mix(in srgb, var(--arcd-focus-ring) 28%, transparent), var(--arcd-shadow-md)}}
@keyframes chatMessageFlash{0%,100%{outline-color:transparent}35%{outline-color:var(--arcd-focus-ring)}}
.chat-mention-pulse{animation:chatMentionPulse 1.4s ease-in-out infinite}
.chat-msg-flash{outline:3px solid transparent;animation:chatMessageFlash 1.2s ease-in-out 2}
:root{
  --bg:var(--arcd-surface-page);--surface:var(--arcd-surface-card);--card:var(--arcd-surface-card);
  --gold:var(--arcd-gold-400);--text:var(--arcd-text-primary);--muted:var(--arcd-text-secondary);
  --green:var(--arcd-success-text);--red:var(--arcd-danger-text);--blue:var(--arcd-info-text);
  --grafite:var(--arcd-text-primary);--areia:var(--arcd-surface-subtle);--cinza:var(--arcd-neutral-border);
  --type-display:var(--arcd-font-sans);
  --type-body:var(--arcd-font-sans);
  --type-data:var(--arcd-font-mono);
  --fs-caption:var(--arcd-type-caption);--fs-label:var(--arcd-type-label);--fs-body:var(--arcd-type-body);--fs-title:var(--arcd-type-section-title);
  --fs-page-title:var(--arcd-type-page-title);
  --fs-section-title:var(--arcd-type-section-title);
  --fs-card-title:var(--arcd-type-card-title);
  --radius-control:var(--arcd-radius-control);--radius-card:var(--arcd-box-radius);
}
*{box-sizing:border-box;margin:0;padding:0}
html,body,#root{width:100%;min-width:0;max-width:100%;min-height:100%}
body{min-width:320px}

/*  LAYOUT FLUIDO
   O elemento que exceder deve ser corrigido ou receber rolagem local. A raiz
   não mascara estouros com overflow hidden. */

/* Em CSS Grid e Flex, um filho tem min-width:auto por padrão: ele se
   RECUSA a encolher abaixo da largura da palavra mais longa que contém.
   Era isso que empurrava o "38%" do painel para fora do celular - a coluna
   do título não cedia espaço. min-width:0 devolve o controle ao layout. */
.fluid-grid > *{min-width:0}

/* Palavra longa (e-mail, nome de obra, descrição SINAPI) não rasga o card */
.brk{overflow-wrap:anywhere;word-break:break-word}

/* Escala tipográfica fluida: cresce com a tela, sem saltos e sem estourar.
   clamp(mínimo, ideal, máximo) - o meio usa vw, então acompanha a largura. */
.t-hero{font-size:clamp(18px,3.2vw,25px);line-height:1.08;letter-spacing:-.2px}
.t-kpi {font-size:clamp(19px,4vw,28px);line-height:1;letter-spacing:-.45px}
.t-lead{font-size:clamp(10px,2vw,12px)}

/* Tabelas largas (orçamento, DRE) rolam sozinhas em vez de rasgar a página */
.scroll-x{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}
body{
  background:var(--arcd-surface-page);
  color:var(--arcd-text-primary);
  font-family:var(--type-body);
  -webkit-tap-highlight-color:transparent;
  font-size:var(--arcd-type-body);
  line-height:1.5;
  letter-spacing:.16px;
}
/* Escala comum para todas as telas. Os módulos antigos possuem muitos
   tamanhos inline; estes tetos impedem títulos gigantes e preservam a
   hierarquia sem apagar KPIs e números de operação. */
main h1{font-family:var(--type-display)!important;font-size:var(--fs-page-title)!important;font-weight:600!important;line-height:1.12!important;letter-spacing:-.55px!important}
main h2:not(.page-hero__title){font-family:var(--type-display)!important;font-size:var(--fs-section-title)!important;font-weight:600!important;line-height:1.18!important;letter-spacing:-.32px!important}
main h3:not(.arcd-dialog__title):not(.arcd-heading-page){font-family:var(--type-display)!important;font-size:var(--fs-card-title)!important;font-weight:600!important;line-height:1.24!important;letter-spacing:-.12px!important}
main table{font-size:var(--arcd-type-body);font-variant-numeric:tabular-nums}
main th{font-size:var(--arcd-type-label);font-weight:600;letter-spacing:.1px;text-transform:none;color:var(--arcd-text-secondary)}
main input:not([type="checkbox"]):not([type="radio"]),main select,main textarea{font-size:var(--arcd-type-body)!important;line-height:1.5}
main textarea{min-height:76px}
main label>span:first-child{font-size:var(--arcd-type-label)!important;font-weight:500!important;letter-spacing:.1px!important}
main button{font-size:var(--arcd-type-label)}
/* Sem textura decorativa: ferramenta técnica tem fundo limpo. */
body>*{position:relative;z-index:1}
input,select,textarea,button{
  font-family:var(--type-body);
}
button:disabled{opacity:.4;cursor:not-allowed!important}
button{touch-action:manipulation;transition:background .12s ease,border-color .12s ease,color .12s ease}
button:not(:disabled):hover{filter:brightness(.98)}
button:not(:disabled):active{filter:brightness(.94)}
button:focus-visible{outline:2px solid var(--arcd-gold-400);outline-offset:2px}
.arcd-btn{
  min-height:40px;border-width:var(--arcd-border-width)!important;border-radius:var(--radius-control)!important;
  font-size:var(--arcd-type-body)!important;font-weight:600!important;letter-spacing:.08px!important;
  text-transform:none!important;line-height:1.1;white-space:nowrap;
  box-shadow:none!important;
  transition:background .15s ease,border-color .15s ease,color .15s ease,transform .1s ease!important;
}
.arcd-btn[data-size="sm"]{min-height:36px;padding:var(--arcd-space-1) var(--arcd-space-2)!important;font-size:var(--arcd-type-label)!important;border-radius:var(--radius-control)!important}
.arcd-btn[data-size="lg"]{min-height:42px;padding:var(--arcd-space-2) var(--arcd-space-4)!important;font-size:var(--arcd-type-body)!important;border-radius:var(--radius-control)!important}
.arcd-btn svg{width:13px!important;height:13px!important;flex:0 0 13px}
.arcd-btn[data-size="sm"] svg{width:11px!important;height:11px!important;flex-basis:11px}
.arcd-btn[data-icon-only="true"]{width:36px;padding:0!important}
.arcd-btn[data-size="sm"][data-icon-only="true"]{width:30px}
.arcd-btn[data-size="lg"][data-icon-only="true"]{width:42px}
.arcd-btn:not(:disabled):active{transform:translateY(1px);filter:none}
.arcd-btn[aria-busy="true"]{cursor:progress}
.arcd-btn[aria-busy="true"] svg{animation:spin .8s linear infinite}
/* No celular o espaço clicável é maior que o ícone. Isso preserva a
   densidade visual da tabela, mas evita toques imprecisos em campo. */
@media(max-width:767px){
  .arcd-btn{min-height:var(--arcd-touch-target-min)!important}
  .arcd-btn[data-icon-only="true"]{width:var(--arcd-touch-target-min);min-width:var(--arcd-touch-target-min)}
  .arcd-tab{min-height:var(--arcd-touch-target-min)}
  button:not(.arcd-btn)[title="Editar"],button:not(.arcd-btn)[title="Excluir"],button:not(.arcd-btn)[title="Remover"],button:not(.arcd-btn)[title="Editar obra"],button:not(.arcd-btn)[title="Excluir obra"]{
    width:var(--arcd-touch-target-min)!important;height:var(--arcd-touch-target-min)!important;
    min-width:var(--arcd-touch-target-min)!important;min-height:var(--arcd-touch-target-min)!important;
  }
}
.arcd-tab{min-height:32px;padding:var(--arcd-space-1) var(--arcd-space-2)!important;border:0!important;border-bottom:2px solid transparent!important;background:transparent!important;border-radius:0!important;color:var(--arcd-text-secondary);font-size:var(--arcd-type-label)!important;font-weight:600!important;white-space:nowrap}
.arcd-tab[data-active="true"]{color:var(--arcd-text-primary)!important;border-bottom-color:var(--arcd-gold-400)!important;font-weight:600!important}
.arcd-tab:hover{color:var(--arcd-text-primary);filter:none!important}
.arcd-pill{min-height:23px;padding:var(--arcd-space-half) var(--arcd-space-2)!important;border-radius:var(--arcd-radius-pill)!important;font-size:var(--arcd-type-caption)!important;font-weight:600!important;letter-spacing:.08px}
button:not(.arcd-btn)[title="Editar"],button:not(.arcd-btn)[title="Excluir"],button:not(.arcd-btn)[title="Remover"],button:not(.arcd-btn)[title="Editar obra"],button:not(.arcd-btn)[title="Excluir obra"]{
  width:28px!important;height:28px!important;min-width:28px!important;min-height:28px!important;
  padding:0!important;display:inline-grid!important;place-items:center!important;border-radius:var(--radius-control)!important;
  border:var(--arcd-border-width) solid var(--arcd-border-default)!important;background:var(--arcd-surface-card)!important;box-shadow:none!important;
}
input:focus,select:focus,textarea:focus{
  outline:none;
  border-color:var(--arcd-gold-400)!important;
  box-shadow:0 0 0 2px color-mix(in srgb, var(--arcd-gold-400) 13%, transparent);
}
/* Cards e elevação */
.lift-card{transition:background .15s ease,border-color .15s ease}
.lift-card:hover{border-color:color-mix(in srgb, var(--arcd-gold-400) 53%, transparent);background:var(--arcd-surface-muted)}
/* Elevação padrão para cards em fundo branco */
.card-base{
  background:var(--arcd-surface-card);
  border:var(--arcd-border-width) solid var(--arcd-border-default);
  box-shadow:none;
  border-radius:var(--arcd-radius-control);
}
/* Linha de acento ouro */
.brand-slice{position:relative;overflow:hidden}
.brand-slice:after{content:"";position:absolute;bottom:0;left:0;right:0;height:2px;background:var(--arcd-gold-400)}
/* Animações */
@keyframes fadeIn   {from{opacity:0;transform:translateY(6px)}  to{opacity:1;transform:none}}
@keyframes fadeInUp {from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:none}}
@keyframes spin     {to{transform:rotate(360deg)}}
@keyframes slideIn  {from{opacity:0;transform:translateX(-6px)} to{opacity:1;transform:none}}
@keyframes arcdTvPhotoIn{0%{opacity:0;transform:scale(1.045)}12%{opacity:.82}100%{opacity:.86;transform:scale(1)}}
.anim   {animation:fadeIn    .2s ease}
.animUp {animation:fadeInUp  .3s ease}
.animSl {animation:slideIn   .16s ease}
.arcd-tv-photo{animation:arcdTvPhotoIn 7.8s ease-out both;will-change:opacity,transform}
.arcd-tv:fullscreen{width:100vw;height:100vh;border-radius:0!important}
.no-scroll{overflow:hidden}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}

/*
   NAVEGAÇÃO LATERAL

   O trilho: obra se mede com prumo, e a barra segue essa lógica. Cada grupo
   aberto tem um fio vertical na sua cor; a aba ativa é o marcador que assenta
   nele. É a única coisa ousada aqui - o resto fica quieto de propósito.

   Cada grupo injeta suas cores como variáveis (--gc, --gc-hov, --gc-act),
   porque estilo inline não faz :hover.
    */

/* Cabeçalho do grupo - clicável */
.nav-grp-hd{
  width:100%; display:flex; align-items:center; gap:var(--arcd-space-2);
  padding:var(--arcd-space-1) var(--arcd-space-2); margin-bottom:1px;
  background:transparent; border:0; border-radius:var(--arcd-radius-control);
  cursor:pointer; text-align:left;
  color:var(--arcd-text-secondary);
  font-family:var(--type-body);
  font-size:var(--arcd-type-caption); font-weight:600; letter-spacing:.6px; text-transform:uppercase;
  transition:background .12s ease, color .12s ease;
}
.nav-grp-hd:hover{ background:var(--gc-hov); color:var(--gc); }
.nav-grp-hd[data-open="true"]{ color:var(--gc); }
.nav-grp-hd:focus-visible{ outline:2px solid var(--arcd-gold-400); outline-offset:1px; }

/* Seta */
.nav-chev{
  margin-left:auto; flex-shrink:0;
  transition:transform .18s ease;
  font-size:var(--arcd-type-caption); line-height:1; opacity:.55;
}
.nav-grp-hd[data-open="true"] .nav-chev{ transform:rotate(90deg); opacity:1; }

/* Quantas abas há num grupo fechado - para não esconder o que existe */
.nav-count{
  margin-left:auto; flex-shrink:0;
  font-size:var(--arcd-type-caption); font-weight:600; letter-spacing:0;
  color:var(--arcd-text-secondary); opacity:.6;
}

/* Corpo do grupo: o trilho vive aqui */
.nav-body{
  overflow:hidden;
  margin-left:var(--arcd-space-3);
  border-left:var(--arcd-border-width) solid var(--gc-rail);
  padding-left:0;
  animation:navOpen .18s ease;
}
@keyframes navOpen{
  from{ opacity:0; transform:translateY(-3px) }
  to  { opacity:1; transform:none }
}

/* Aba */
.nav-item{
  position:relative;
  width:100%; display:flex; align-items:center; gap:var(--arcd-space-2);
  padding:var(--arcd-space-1) var(--arcd-space-2) var(--arcd-space-1) var(--arcd-space-3); margin-bottom:0;
  background:transparent; border:0; border-radius:0 var(--arcd-radius-control) var(--arcd-radius-control) 0;
  cursor:pointer; text-align:left;
  color:var(--arcd-text-secondary);
  font-family:var(--type-body);
  font-size:12px; font-weight:500;
  transition:background .12s ease, color .12s ease;
  --ic-color:var(--arcd-text-secondary);
}

/* O marcador que assenta no trilho */
.nav-item::before{
  content:""; position:absolute; left:-1.5px; top:50%;
  transform:translateY(-50%);
  width:2.5px; height:0; border-radius:0 var(--arcd-radius-control) var(--arcd-radius-control) 0;
  background:var(--gc);
  transition:height .16s ease, opacity .16s ease;
  opacity:0;
}

.nav-item:hover{
  background:var(--gc-hov);
  color:var(--arcd-text-muted);
  --ic-color:var(--gc);
}
.nav-item:hover::before{ height:13px; opacity:.45; }

.nav-item[data-active="true"]{
  background:var(--gc-act);
  color:var(--arcd-text-primary);
  font-weight:600;
  --ic-color:var(--gc);
}
.nav-item[data-active="true"]::before{ height:100%; opacity:1; }

.nav-item:focus-visible{
  outline:2px solid var(--arcd-gold-400);
  outline-offset:-2px;
}

/* Pendência */
.nav-dot{
  margin-left:auto; flex-shrink:0;
  width:5px; height:5px; border-radius:50%;
  background:var(--arcd-danger-text);
}

/* Quem prefere menos movimento não leva movimento nenhum */
@media (prefers-reduced-motion: reduce){
  .nav-grp-hd, .nav-chev, .nav-item, .nav-item::before{ transition:none }
  .nav-body{ animation:none }
}

/* ==============================================================
   ACORDEAO DO PAINEL DA OBRA
   Cada secao abre e fecha, como no app que o Hygor ja usa. No
   celular isso importa: uma tela cheia de blocos fixos obriga a
   rolar muito; o acordeao deixa aberto so o que interessa agora.
   ============================================================== */
.acc-sec{
  background:var(--arcd-surface-card);
  border:var(--arcd-border-width) solid var(--arcd-border-default);
  border-radius:var(--arcd-box-radius);
  overflow:hidden;
  margin-bottom:var(--arcd-space-2);
}
.acc-hd{
  width:100%; display:flex; align-items:center; gap:var(--arcd-space-2);
  padding:var(--arcd-space-3) var(--arcd-space-4);
  background:transparent; border:0; cursor:pointer; text-align:left;
  font-family:var(--type-display);
  transition:background .14s ease;
}
.acc-hd:hover{ background:var(--arcd-surface-card); }
.acc-hd:focus-visible{ outline:2px solid var(--arcd-gold-400); outline-offset:-2px; }
.acc-ic{ flex-shrink:0; --ic-color:var(--acc-color); }
.acc-title{
  flex:1; min-width:0;
  font-size:13.5px; font-weight:600; color:var(--arcd-text-primary);
}
.acc-badge{
  flex-shrink:0; min-width:20px; height:20px; padding:0 var(--arcd-space-1);
  display:flex; align-items:center; justify-content:center;
  border-radius:var(--arcd-radius-control); font-size:var(--arcd-type-caption); font-weight:600;
  background:var(--acc-color); color:var(--arcd-text-inverse);
}
.acc-chev{
  flex-shrink:0; font-size:var(--arcd-type-caption); color:var(--arcd-text-secondary);
  transition:transform .18s ease;
}
.acc-hd[data-open="true"] .acc-chev{ transform:rotate(180deg); }
.acc-body{
  padding:0 var(--arcd-space-4) var(--arcd-space-3);
  animation:accOpen .18s ease;
}
@keyframes accOpen{
  from{ opacity:0; transform:translateY(-4px) }
  to  { opacity:1; transform:none }
}
.acc-link{
  width:100%; margin-top:var(--arcd-space-3); padding:var(--arcd-space-2);
  background:transparent; border:var(--arcd-border-width) solid var(--arcd-border-default);
  border-radius:var(--arcd-box-radius); cursor:pointer;
  color:var(--arcd-gold-400); font-size:var(--arcd-type-caption); font-weight:600;
  font-family:var(--type-display);
  transition:background .14s ease, border-color .14s ease;
}
.acc-link:hover{ background:color-mix(in srgb, var(--arcd-gold-400) 6%, transparent); border-color:var(--arcd-gold-400); }

@media (prefers-reduced-motion: reduce){
  .acc-hd, .acc-chev{ transition:none }
  .acc-body{ animation:none }
}
/* Scrollbar */
::-webkit-scrollbar{width:4px;height:4px}
::-webkit-scrollbar-track{background:var(--arcd-surface-card)}
::-webkit-scrollbar-thumb{background:var(--arcd-text-muted);border-radius:var(--arcd-radius-pill)}
/* Print */
@media print{
  .no-print{display:none!important}
  body{background:#fff;color:#000;font-size:var(--arcd-type-caption)}
  body:before{display:none}
}
/* Hide sub-nav scrollbar */
div::-webkit-scrollbar{height:0;width:0}
/* Ponto da quinzena: controles e legenda (sem estas regras os filtros e a
   legenda caiam um sob o outro, sem espaçamento nem quebra responsiva). */
.ponto-legend-chip{display:inline-flex;align-items:center;gap:var(--arcd-space-1)}
.ponto-legend-chip>[aria-hidden="true"]{width:8px;height:8px;border-radius:var(--arcd-radius-pill);display:block;flex-shrink:0;background:var(--record-cell-status,var(--arcd-text-muted))}
.ponto-legend-help{margin-left:auto;font-style:italic}
@media(max-width:767px){
    .ponto-legend-help{margin-left:0;width:100%}
}
`;
const pointOperationId=()=>crypto.randomUUID();

// Ponto de partida para subdividir um contrato. E sugestao: a tela deixa
// renomear, reordenar, apagar e acrescentar. A ordem e a de execucao.
// ---------------------------------------------------------------------------
//  Documentos fiscais: CNPJ / CPF.
//  Validar o digito verificador aqui evita erro de digitacao virar problema de
//  nota fiscal la na frente. So digitos entram nos calculos; a mascara e visual.
// ---------------------------------------------------------------------------
// Tipos de documento de habilitacao com validade, para o painel de pendencias.
// Colunas do Kanban de contratos. A ordem e o fluxo natural de um contrato de
// terceiro: contratado -> em obra -> parou por algum motivo -> entregue.
//
// KANBAN - fases do fluxo de obra
//
//
// As colunas do quadro. São CADASTRÁVEIS: estas são só o ponto de partida,
// espelhando o fluxo típico (estudo → aprovações → executivo → obra).
// Renomear, recolorir, reordenar e excluir é tudo pela interface.
const FASES_PADRAO = [
  { nome: "Estudo Preliminar",      cor: "#6B6459" },
  { nome: "Anteprojeto",            cor: "#0D47A1" },
  { nome: "Projeto Legal",          cor: "#4A148C" },
  { nome: "Análise do Condomínio",  cor: "#B71C1C" },
  { nome: "Análise da Prefeitura",  cor: "#C2185B" },
  { nome: "Projeto Executivo",      cor: "#1E6B31" },
  { nome: "Orçamento e Planejamento", cor: "#00796B" },
  { nome: "Obra",                   cor: "#D4AF37" },
  { nome: "Concluída",              cor: "#3D3530" },
];

const CONDOMINIOS_PADRAO = [{
  id:"cond-terras-alpha-caruaru", nome:"Terras Alpha Caruaru", cidade:"Caruaru", uf:"PE",
  cep:"55038-215", endereco:"Rua Quitéria Luiza da Silva Nova, 35 - Universitário, Empresarial Ethos, sala 810",
  contato:"Departamento Técnico", telefone:"", email:"", checklistTipo:"terras_alpha_caruaru", ativo:true,
  atendimento:"Segunda a sexta, das 08:00 às 12:00. Análises iniciadas na segunda e na quarta-feira após a entrega.",
  observacoes:"A entrega do projeto é presencial. A aprovação do condomínio antecede o protocolo na Prefeitura.",
}];

const DEFAULT = () => ({
  schemaVersion: APP_SCHEMA_VERSION,
  userName: "",
  config: {
    companyName: "ArcD Obras",
    productName: "Gestão de Equipes",
    hrEmail: "",
    hrName: "",
    hrPhone: "",
    whatsappCompras: "",
    cnpj: "",
    aliquotaISS: 0,
    aliquotaPIS: 0,
    aliquotaCOFINS: 0,
    aliquotaIR: 0,
    aliquotaCSLL: 0,
    approverEmail: companyIsolationActive() ? "" : "hygorlp@gmail.com",
    // Pasta geral compartilhada pelo administrador. Os arquivos continuam no
    // OneDrive; o banco guarda apenas este link e o link de cada obra.
    oneDriveRootUrl: companyIsolationActive() ? "" : "https://1drv.ms/f/c/a55d2e2d0945f9e2/IgBoeuUoNoRhQ7ZCB6BqyWItATrPGETdoIzn_C95Np35poA?e=zfeVfe",
    paymentHolidays: [],
    unionDues: normalizeUnionDuesConfig(),
  },
  unidades: UNIDADES_PADRAO.map(u => ({ id: uid(), sigla: u.sigla, nome: u.nome })),
  fases: FASES_PADRAO.map((f, i) => ({ id: uid(), nome: f.nome, cor: f.cor, ordem: i })),
  obras: [
    { id: uid(), name: "Obra 1", address: "", condominioId:"", condominioNome:"", quadra:"", lote:"", engineer: "", engineerId: "", startDate: "", status: "active", areaM2: 0, oneDriveUrl: "", contractType: "fixed_labor", contractValue: 0, adminPercentage: 0, billingType: "mensal_fixo", parcelaMensal: 0, contractStart: "", contractEnd: "", totalParcelas: 0, billingFrequency: "mensal", diaVenc1: DIA_VENC_1_PADRAO, diaVenc2: DIA_VENC_2_PADRAO, entrada: 0, entradaDate: "", hasCaixa: false },
    { id: uid(), name: "Obra 2", address: "", condominioId:"", condominioNome:"", quadra:"", lote:"", engineer: "", engineerId: "", startDate: "", status: "active", areaM2: 0, oneDriveUrl: "", contractType: "fixed_labor", contractValue: 0, adminPercentage: 0, billingType: "mensal_fixo", parcelaMensal: 0, contractStart: "", contractEnd: "", totalParcelas: 0, billingFrequency: "mensal", diaVenc1: DIA_VENC_1_PADRAO, diaVenc2: DIA_VENC_2_PADRAO, entrada: 0, entradaDate: "", hasCaixa: false },
  ],
  condominios: CONDOMINIOS_PADRAO.map(x=>({...x})),
  engineeringProjects: [],
  workFileCabinets: [],
  licencas: [],
  employees: [],
  titulosFolha: [],
  attendance: {},
  advances: [],
  payments: [],
  medicoes: [],
  outrasDesp: [],
  despesasEmpresa: [],   // despesas fixas e variáveis da empresa
  caixaObra: [],         // caixa de obra (aportes do cliente + gastos)
  notasFiscais: [],      // recepção fiscal; arquivos ficam no OneDrive
  fechamentosFinanceiros: [], // snapshots imutáveis do fechamento mensal
  documentosMovimentacoes: [], // anexos auditáveis das linhas do administrativo financeiro
  orcamentos: [],        // orçamentos (itens com preço congelado na data-base)
  conferencias: [],      // vistorias técnicas e pendências rastreadas por obra
  qualidadeRegistros: [],// FVS/FVM e não conformidades auditáveis
  baseFavoritos: [],     // composições usadas com frequência (base curada)
  solicitacoesCompra: [],// requisições da engenharia/obra para o setor de compras
  comercial: {
    leads:[], atividades:[], reunioes:[], propostas:[], contratos:[], clientes:[], parceiros:[], metas:[], comissoes:[], vendas:[],
    empreendimentos:[], unidadesImobiliarias:[], imoveisAvulsos:[], reservasImobiliarias:[],
    vendasImobiliarias:[], visitasImobiliarias:[], corretores:[], funilImobiliario:[],
  },
  usuarios: [],   // sistema de login e permissões
  terceirizados: [],
  pagsTerceiros: [],
  rescisoes: [],
  attendanceLocks: {},
  quinzenasArquivadas: {},   // marcador local: quinzenas movidas para linhas proprias
  unlockRequests: [],
  dailyCheckDate: "",
  changeLog: [],
  // Pendências de dados históricos que não podem ser "consertadas" pela
  // normalização. A Central do Administrador passa a tratá-las com auditoria.
  qualidadeDados: [],
  // Módulo versionado de marcos e Curva A. As listas começam vazias para não
  // alterar nenhum fato legado durante a migração idempotente.
  suprimentosConfig: {},
  curvaAbcSnapshots: [],
  planosSuprimento: [],
  marcosSuprimento: [],
  alertasSuprimento: [],
  reservasEstoque: [],
});

// ---------------------------------------------------------------------------
//  MERGE DE DADOS (resolução de conflito entre dois editores)
//  O banco é um blob único, então quando duas pessoas salvam quase juntas, a
//  segunda é recusada. Em vez de escolher "tudo meu" ou "tudo dele", mesclamos
//  por seção e por id:
//   - servidor = o que já foi salvo (inclui o trabalho da outra pessoa)
//   - meu      = o que EU tentei salvar
//   - base     = a versão que EU tinha quando comecei (para saber o que EU mudei)
//  Regra por lista com id: parte do servidor; para cada item que EU alterei ou
//  criei (comparando com a base), aplico a MINHA versão. Item que só a outra
//  pessoa tocou fica como está no servidor. Item que EU apaguei (estava na base,
//  sumiu do meu) é removido. Campos escalares (não-lista) que eu mudei em
//  relação à base vencem; o resto fica do servidor.
// ---------------------------------------------------------------------------
const normalizeData = incoming => {
  const base = DEFAULT();
  const d = migrateSupplyData(incoming && typeof incoming === "object" ? incoming : {});
  // Migração única e estável dos códigos internos. Códigos ARCD já gravados
  // são preservados; composições antigas (CP-001, códigos livres etc.) recebem
  // o próximo número disponível sem colidir com insumos já cadastrados.
  const reservados=new Set((d.materiais||[]).map(x=>String(x.codigo||"").trim().toUpperCase()).filter(c=>/^ARCD\d+$/.test(c)));
  [...(d.composicoesEmpresa||[]),...(d.composicoes||[])].forEach(x=>{const c=String(x.codigo||"").trim().toUpperCase();if(/^ARCD\d+$/.test(c))reservados.add(c);});
  const atribuidos=new Set(); let sequenciaArcd=1;
  const migrarCodigoArcd=codigo=>{
    const atual=String(codigo||"").trim().toUpperCase();
    if(/^ARCD\d+$/.test(atual)&&!atribuidos.has(atual)){atribuidos.add(atual);return atual;}
    let novo; do{novo=formatarCodigoArcd(sequenciaArcd++);}while(reservados.has(novo)||atribuidos.has(novo));
    reservados.add(novo);atribuidos.add(novo);return novo;
  };
  const codigosEmpresa=(d.composicoesEmpresa||[]).map(x=>migrarCodigoArcd(x.codigo));
  const codigosEstoque=(d.composicoes||[]).map(x=>migrarCodigoArcd(x.codigo));
  const mapaCodigoComposicao=new Map((d.composicoesEmpresa||[]).map((x,i)=>[maiusculoOrcamento(x.codigo).trim(),codigosEmpresa[i]]).filter(([antigo])=>antigo));
  const codigoMigrado=(codigo,fonte="")=>["PRÓPRIA","PROPRIA"].includes(maiusculoOrcamento(fonte))?(mapaCodigoComposicao.get(maiusculoOrcamento(codigo).trim())||maiusculoOrcamento(codigo)):maiusculoOrcamento(codigo);
  const composicaoSerializadaMigrada=valor=>{
    if(!valor||typeof valor!=="string")return valor||"";
    try{return JSON.stringify(JSON.parse(valor).map(item=>item?.tipoItem==="COMPOSICAO"?{...item,codigo:codigoMigrado(item.codigo,"PRÓPRIA")}:item));}
    catch{return valor;}
  };

  const normalized = {
    ...base,
    ...d,
    config: {
      ...base.config,
      ...(d.config || {}),
      approverEmail: d.config?.approverEmail || (companyIsolationActive() ? "" : "hygorlp@gmail.com"),
      oneDriveRootUrl: d.config?.oneDriveRootUrl ?? (companyIsolationActive() ? "" : base.config.oneDriveRootUrl),
      hrPhone: d.config?.hrPhone || "",
      whatsappCompras: d.config?.whatsappCompras || "",
      aliquotaISS:    Number(d.config?.aliquotaISS    || 0),
      aliquotaPIS:    Number(d.config?.aliquotaPIS    || 0),
      aliquotaCOFINS: Number(d.config?.aliquotaCOFINS || 0),
      aliquotaIR:     Number(d.config?.aliquotaIR     || 0),
      aliquotaCSLL:   Number(d.config?.aliquotaCSLL   || 0),
      paymentHolidays: Array.isArray(d.config?.paymentHolidays) ? d.config.paymentHolidays : [],
      unionDues: normalizeUnionDuesConfig(d.config?.unionDues),
    },
    comercial: (()=>{
      const c=d.comercial&&typeof d.comercial==="object"?d.comercial:{};
      return normalizeRealEstateCommercial({
        ...c,
        leads:Array.isArray(c.leads)?c.leads.map(l=>({...l,id:l.id||uid(),nome:l.nome||"",tipoPessoa:l.tipoPessoa||"PF",telefone:l.telefone||"",whatsapp:l.whatsapp||"",email:l.email||"",cidade:l.cidade||"",origem:l.origem||"",indicadoPorClienteId:l.indicadoPorClienteId||"",indicadoPorObraId:l.indicadoPorObraId||"",indicadoPorNome:l.indicadoPorNome||"",responsavelId:l.responsavelId||"",servico:l.servico||"",orcamentoEstimado:Number(l.orcamentoEstimado||0),prazoDesejado:l.prazoDesejado||"",probabilidade:Number(l.probabilidade||10),fechamentoPrevisto:l.fechamentoPrevisto||"",temperatura:l.temperatura||"morno",observacoes:l.observacoes||"",endereco:l.endereco||"",condominio:l.condominio||"",lote:l.lote||"",areaTerreno:Number(l.areaTerreno||0),areaConstrucao:Number(l.areaConstrucao||0),pavimentos:Number(l.pavimentos||0),tipoServico:l.tipoServico||"",prazoPretendido:l.prazoPretendido||"",padrao:l.padrao||"alto",orcamentoDisponivel:Number(l.orcamentoDisponivel||0),projetosExistentes:l.projetosExistentes||"",etapa:l.etapa||"novo",etapaDesde:l.etapaDesde||l.createdAt||new Date().toISOString(),proximaAtividade:l.proximaAtividade||"",proximaAtividadeEm:l.proximaAtividadeEm||"",status:l.status||"ativo",createdAt:l.createdAt||new Date().toISOString(),updatedAt:l.updatedAt||"",documentos:Array.isArray(l.documentos)?l.documentos:[],historico:Array.isArray(l.historico)?l.historico:[],motivoPerda:l.motivoPerda||"",concorrente:l.concorrente||"",valorConcorrente:Number(l.valorConcorrente||0),reativacaoEm:l.reativacaoEm||"",qualificacao:l.qualificacao||"",documento:l.documento||"",campanha:l.campanha||"",empreendimentoInteresseId:l.empreendimentoInteresseId||"",unidadesInteresse:Array.isArray(l.unidadesInteresse)?l.unidadesInteresse:[],tipoImovel:l.tipoImovel||"",finalidade:l.finalidade||"compra",faixaPreco:Number(l.faixaPreco||0),valorEntrada:Number(l.valorEntrada||0),rendaMensal:Number(l.rendaMensal||0),necessitaFinanciamento:l.necessitaFinanciamento===true,usaFgts:l.usaFgts===true,prazoCompra:l.prazoCompra||"",bairroDesejado:l.bairroDesejado||"",caracteristicasDesejadas:l.caracteristicasDesejadas||"",consentimentoDados:l.consentimentoDados===true,ultimaInteracao:l.ultimaInteracao||"",score:Number(l.score||0)})):[],
        atividades:Array.isArray(c.atividades)?c.atividades.map(a=>({...a,id:a.id||uid(),leadId:a.leadId||"",tipo:a.tipo||"followup",titulo:a.titulo||"",dataHora:a.dataHora||"",responsavelId:a.responsavelId||"",status:a.status||"pendente",observacoes:a.observacoes||"",createdAt:a.createdAt||new Date().toISOString()})):[],
        reunioes:Array.isArray(c.reunioes)?c.reunioes.map(r=>({...r,id:r.id||uid(),leadId:r.leadId||"",dataHora:r.dataHora||"",tipo:r.tipo||"presencial",local:r.local||"",participantes:r.participantes||"",responsavelComercialId:r.responsavelComercialId||"",responsavelTecnicoId:r.responsavelTecnicoId||"",pauta:r.pauta||"",resumo:r.resumo||"",necessidades:r.necessidades||"",objecoes:r.objecoes||"",orcamentoDisponivel:Number(r.orcamentoDisponivel||0),proximosPassos:r.proximosPassos||"",proximoContato:r.proximoContato||"",status:r.status||"agendada",documentos:Array.isArray(r.documentos)?r.documentos:[]})):[],
        propostas:Array.isArray(c.propostas)?c.propostas.map(p=>({...p,id:p.id||uid(),numero:p.numero||"",versao:Number(p.versao||1),leadId:p.leadId||"",clienteId:p.clienteId||"",objeto:p.objeto||"",escopo:p.escopo||"",inclusos:p.inclusos||"",exclusos:p.exclusos||"",entregaveis:p.entregaveis||"",prazo:p.prazo||"",valor:Number(p.valor||0),formaPagamento:p.formaPagamento||"",validade:p.validade||"",responsabilidades:p.responsabilidades||"",premissas:p.premissas||"",status:p.status||"rascunho",createdAt:p.createdAt||new Date().toISOString(),enviadoEm:p.enviadoEm||"",visualizadoEm:p.visualizadoEm||"",aceitoEm:p.aceitoEm||"",rejeitadoEm:p.rejeitadoEm||"",desconto:Number(p.desconto||0),documentos:Array.isArray(p.documentos)?p.documentos:[],historico:Array.isArray(p.historico)?p.historico:[],negociacoes:Array.isArray(p.negociacoes)?p.negociacoes:[]})):[],
        contratos:Array.isArray(c.contratos)?c.contratos.map(k=>({...k,id:k.id||uid(),numero:k.numero||"",leadId:k.leadId||"",propostaId:k.propostaId||"",clienteId:k.clienteId||"",contratante:k.contratante||"",objeto:k.objeto||"",escopo:k.escopo||"",valor:Number(k.valor||0),entrada:Number(k.entrada||0),parcelas:Number(k.parcelas||1),diaVencimento:Number(k.diaVencimento||5),prazo:k.prazo||"",inicio:k.inicio||"",conclusao:k.conclusao||"",responsabilidades:k.responsabilidades||"",responsavelComercialId:k.responsavelComercialId||"",responsavelTecnicoId:k.responsavelTecnicoId||"",status:k.status||"elaboracao",elaboradoEm:k.elaboradoEm||new Date().toISOString(),enviadoEm:k.enviadoEm||"",visualizadoEm:k.visualizadoEm||"",assinadoEm:k.assinadoEm||"",documentosRecebidos:!!k.documentosRecebidos,entradaPaga:!!k.entradaPaga,entradaPagaEm:k.entradaPagaEm||"",recebimentosEntrada:Array.isArray(k.recebimentosEntrada)?k.recebimentosEntrada.map(r=>({id:r.id||uid(),valor:Number(r.valor||0),data:r.data||"",origem:r.origem||"manual",transacaoId:r.transacaoId||"",conciliado:!!r.conciliado,observacao:r.observacao||""})):[],escopoValidado:!!k.escopoValidado,obraId:k.obraId||"",documentos:Array.isArray(k.documentos)?k.documentos:[]})):[],
        // Pesquisa de satisfacao na entrega. Nota 0-10 (NPS): 9-10 promotor,
        // 7-8 neutro, 0-6 detrator. Promotor e candidato natural a indicar;
        // detrator e risco de anti-indicacao e precisa de acao antes de virar
        // caso perdido.
        pesquisas:Array.isArray(c.pesquisas)?c.pesquisas.map(p=>({
          id:p.id||uid(), clienteId:p.clienteId||"", obraId:p.obraId||"",
          nota:Math.max(0,Math.min(10,Number(p.nota||0))),
          comentario:p.comentario||"", data:p.data||"",
          indicaria:p.indicaria!==false,
          pediuIndicacao:!!p.pediuIndicacao,
          createdAt:p.createdAt||new Date().toISOString(),
        })):[],
        clientes:Array.isArray(c.clientes)?c.clientes.map(x=>({...x,id:x.id||uid(),leadId:x.leadId||"",nome:x.nome||"",tipoPessoa:x.tipoPessoa||"PF",documento:x.documento||"",rg:x.rg||"",orgaoExpedidor:x.orgaoExpedidor||"",dataNascimento:x.dataNascimento||"",nacionalidade:x.nacionalidade||"Brasileira",estadoCivil:x.estadoCivil||"",regimeBens:x.regimeBens||"",profissao:x.profissao||"",conjugeNome:x.conjugeNome||"",conjugeCpf:x.conjugeCpf||"",telefone:x.telefone||"",whatsapp:x.whatsapp||"",email:x.email||"",cep:x.cep||"",endereco:x.endereco||"",numero:x.numero||"",complemento:x.complemento||"",bairro:x.bairro||"",cidade:x.cidade||"",uf:x.uf||"PE",razaoSocial:x.razaoSocial||"",nomeFantasia:x.nomeFantasia||"",inscricaoEstadual:x.inscricaoEstadual||"",inscricaoMunicipal:x.inscricaoMunicipal||"",representanteNome:x.representanteNome||"",representanteCpf:x.representanteCpf||"",representanteRg:x.representanteRg||"",representanteOrgaoExpedidor:x.representanteOrgaoExpedidor||"",representanteCargo:x.representanteCargo||"",representanteNacionalidade:x.representanteNacionalidade||"Brasileira",representanteEstadoCivil:x.representanteEstadoCivil||"",representanteProfissao:x.representanteProfissao||"",observacoes:x.observacoes||"",createdAt:x.createdAt||new Date().toISOString(),updatedAt:x.updatedAt||""})):[],
        parceiros:Array.isArray(c.parceiros)?c.parceiros.map(x=>({...x,id:x.id||uid(),nome:x.nome||"",tipo:x.tipo||"indicador",telefone:x.telefone||"",email:x.email||"",comissaoPct:Number(x.comissaoPct||0),ativo:x.ativo!==false,observacoes:x.observacoes||""})):[],
        metas:Array.isArray(c.metas)?c.metas.map(x=>({...x,id:x.id||uid(),responsavelId:x.responsavelId||"",equipe:x.equipe||"",periodo:x.periodo||"",receita:Number(x.receita||0),contratos:Number(x.contratos||0),ticketMedio:Number(x.ticketMedio||0),conversao:Number(x.conversao||0)})):[],
        comissoes:Array.isArray(c.comissoes)?c.comissoes.map(x=>({...x,id:x.id||uid(),vendaId:x.vendaId||"",responsavelId:x.responsavelId||"",parceiroId:x.parceiroId||"",base:Number(x.base||0),percentual:Number(x.percentual||0),valor:Number(x.valor||0),status:x.status||"prevista"})):[],
        vendas:Array.isArray(c.vendas)?c.vendas.map(x=>({...x,id:x.id||uid(),leadId:x.leadId||"",contratoId:x.contratoId||"",clienteId:x.clienteId||"",obraId:x.obraId||"",valor:Number(x.valor||0),fechadaEm:x.fechadaEm||new Date().toISOString(),responsavelId:x.responsavelId||""})):[],
        schemaVersion:Number(c.schemaVersion||0),opportunities:Array.isArray(c.opportunities)?c.opportunities:[],stageEvents:Array.isArray(c.stageEvents)?c.stageEvents:[],
      });
    })(),
    obras: Array.isArray(d.obras) ? d.obras.map(o => ({
      id: o.id || uid(),
      name: o.name || "Obra sem nome",
      clienteId: o.clienteId || "",
      cliente: o.cliente || "",
      address: o.address || "",
      condominioId: o.condominioId || "",
      condominioNome: o.condominioNome || "",
      quadra: o.quadra || "",
      lote: o.lote || "",
      engineer: (d.usuarios||[]).find(u=>u.id===o.engineerId&&u.role==="engenheiro"&&u.active!==false)?.nome || o.engineer || "",
      engineerId: o.engineerId || (d.usuarios||[]).find(u=>u.role==="engenheiro"&&u.active!==false&&u.nome===o.engineer)?.id || "",
      startDate: o.startDate || "",
      status: o.status || "active",
      areaM2: Number(o.areaM2 || 0),
      // Imagem de capa da obra (URL do Storage). Da identidade visual ao
      // painel - a obra deixa de ser uma linha e vira um lugar.
      capaUrl:  o.capaUrl  || "",
      oneDriveUrl: o.oneDriveUrl || "",
      oneDriveDriveId: o.oneDriveDriveId || "",
      oneDriveFolderId: o.oneDriveFolderId || "",
      oneDriveFolders: o.oneDriveFolders && typeof o.oneDriveFolders === "object" ? o.oneDriveFolders : {},
      oneDriveStructureVersion: Number(o.oneDriveStructureVersion || 0),
      oneDriveStructureSyncedAt: o.oneDriveStructureSyncedAt || "",
      documentosOneDrive: Array.isArray(o.documentosOneDrive) ? o.documentosOneDrive : [],
      portalCliente: {
        ativo: !!o.portalCliente?.ativo,
        token: o.portalCliente?.token || "",
        publicarFotos: o.portalCliente?.publicarFotos !== false,
        publicarCronograma: o.portalCliente?.publicarCronograma !== false,
        publicarFinanceiro: !!o.portalCliente?.publicarFinanceiro,
        publicarDocumentos: o.portalCliente?.publicarDocumentos !== false,
        publicarCaixaObra: !!o.portalCliente?.publicarCaixaObra,
        publicarAdministracaoEquipe: !!o.portalCliente?.publicarAdministracaoEquipe,
        publicarCustos: !!o.portalCliente?.publicarCustos,
        publicarOrcamentoEtapas: !!o.portalCliente?.publicarOrcamentoEtapas,
        publicarNotasFiscais: !!o.portalCliente?.publicarNotasFiscais,
        publicarCompras: !!o.portalCliente?.publicarCompras,
        publicarCotacoes: !!o.portalCliente?.publicarCotacoes,
        mensagem: o.portalCliente?.mensagem || "",
        atualizadoEm: o.portalCliente?.atualizadoEm || "",
      },
      contractType: o.contractType || "fixed_labor",
      contractValue: Number(o.contractValue || 0),
      adminPercentage: Number(o.adminPercentage || 0),
      billingType: o.billingType || "mensal_fixo",
      parcelaMensal: Number(o.parcelaMensal || 0),
      contractStart: o.contractStart || "",
      contractEnd:   o.contractEnd   || "",
      totalParcelas: Number(o.totalParcelas || 0),
      billingFrequency: o.billingFrequency || "mensal",
      // Dias de vencimento das parcelas. Obras antigas nao tinham esses campos:
      // caem no padrao contratual (15 e 30) em vez de ficarem indefinidas.
      diaVenc1: Number(o.diaVenc1 || DIA_VENC_1_PADRAO),
      diaVenc2: Number(o.diaVenc2 || DIA_VENC_2_PADRAO),
      entrada:    Number(o.entrada    || 0),
      entradaDate: o.entradaDate || "",
      hasCaixa:   !!o.hasCaixa,
      faseId:     o.faseId || "",   // coluna do Kanban ("" = ainda não posicionada)
    })) : base.obras,
    condominios: Array.isArray(d.condominios) ? d.condominios.map(x=>({
      id:x.id||uid(), nome:x.nome||"Condomínio sem nome", cidade:x.cidade||"", uf:x.uf||"PE",
      cep:x.cep||"", endereco:x.endereco||"", contato:x.contato||"", telefone:x.telefone||"", email:x.email||"",
      checklistTipo:x.checklistTipo||"generico", atendimento:x.atendimento||"", observacoes:x.observacoes||"",
      ativo:x.ativo!==false, createdAt:x.createdAt||new Date().toISOString(), updatedAt:x.updatedAt||"",
    })) : CONDOMINIOS_PADRAO.map(x=>({...x,createdAt:new Date().toISOString(),updatedAt:""})),
    fases: Array.isArray(d.fases) && d.fases.length ? d.fases.map((f, i) => ({
      id:    f.id   || uid(),
      nome:  f.nome || "Fase",
      cor:   f.cor  || "#6B6459",
      ordem: Number.isFinite(f.ordem) ? f.ordem : i,
    })).sort((a,b) => a.ordem - b.ordem)
      : FASES_PADRAO.map((f, i) => ({ id: uid(), nome: f.nome, cor: f.cor, ordem: i })),
    employees: Array.isArray(d.employees) ? d.employees.map(e => ({
      id: e.id || uid(),
      name: e.name || "",
      role: e.role || "",
      workArea: ["campo","administrativo"].includes(e.workArea)
        ? e.workArea
        : (e.obra||e.lastObra ? "campo" : "administrativo"),
      cpf: e.cpf || "",
      phone: e.phone || "",
      pixKey: e.pixKey || "",
      paymentInstructions:e.paymentInstructions||"",
      payModeDecisions:Array.isArray(e.payModeDecisions)?e.payModeDecisions:[],
      pixType: e.pixType || "",
      pixHolder: e.pixHolder || "",
      dailyRate: Number(e.dailyRate || 0),
      remunerationMode:["clt","mei"].includes(e.remunerationMode)?e.remunerationMode:"daily",
      meiMonthlyValue:Number(e.meiMonthlyValue||0),
      meiCnpj:e.meiCnpj||"",
      monthlySalary:Number(e.monthlySalary||0),
      remunerationEffectiveFrom:e.remunerationEffectiveFrom||"",
      remunerationHistory:Array.isArray(e.remunerationHistory)?e.remunerationHistory:[],
      cltPayroll:e.cltPayroll&&typeof e.cltPayroll==="object"?e.cltPayroll:null,
      laborProvisions:e.laborProvisions&&typeof e.laborProvisions==="object"?e.laborProvisions:null,
      payModeSimulations:e.payModeSimulations&&typeof e.payModeSimulations==="object"?e.payModeSimulations:null,
      vtDaily: Number(e.vtDaily || 0),
      vrDaily: Number(e.vrDaily || 0),
      obra: e.obra || "",
      active: e.active !== false,
      startDate: e.startDate || "",
      endDate: e.endDate || "",
      terminationReason: e.terminationReason || "",
      lastObra: e.lastObra || "",
      version:Number(e.version||0),
      createdAt:e.createdAt||"",
      createdById:e.createdById||"",
      createdBy:e.createdBy||"",
      updatedAt:e.updatedAt||"",
      updatedById:e.updatedById||"",
      updatedBy:e.updatedBy||"",
    })) : [],

    equipmentUnavailability: Array.isArray(d.equipmentUnavailability) ? d.equipmentUnavailability.map(item=>({
      id:item.id||uid(),equipmentId:item.equipmentId||item.equipment_id||"",
      equipmentUnitId:item.equipmentUnitId||item.equipment_unit_id||"",
      equipmentUnitIds:Array.isArray(item.equipmentUnitIds)?item.equipmentUnitIds.map(String):[],
      equipmentLotId:item.equipmentLotId||"",
      quantity:Math.max(1,Number(item.quantity||1)),type:item.type||"administrative_block",
      startDate:item.startDate||item.start_date||"",endDate:item.endDate||item.end_date||"",
      reason:item.reason||"",status:item.status||"ativa",workId:item.workId||item.work_id||"",
      maintenanceId:item.maintenanceId||item.maintenance_id||"",rentalId:item.rentalId||item.rental_id||"",
      transferId:item.transferId||"",affectsCapacity:item.affectsCapacity!==false,
      version:Number(item.version||0),createdAt:item.createdAt||item.created_at||"",
      createdBy:item.createdBy||item.created_by||"",updatedAt:item.updatedAt||"",
      operationalHistory:Array.isArray(item.operationalHistory)?item.operationalHistory:[],
    })) : [],
    equipmentModels:Array.isArray(d.equipmentModels)?d.equipmentModels:[],
    equipmentLots:Array.isArray(d.equipmentLots)?d.equipmentLots:[],
    equipmentUnits:Array.isArray(d.equipmentUnits)?d.equipmentUnits:[],
    // attendance: { empId: { "2026-07-01": { status, ot, note, obraId } } }
    // obraId é NOVO. Registros antigos não têm - o cálculo cai na obra de
    // lotação para eles, preservando os valores históricos.
    attendance: d.attendance || {},
    advances: Array.isArray(d.advances) ? d.advances.map(a=>({
      ...a,id:a.id||uid(),empId:a.empId||a.employeeId||a.funcionarioId||"",
      date:a.date||a.data||"",amount:Number(a.amount??a.valor??0),
      description:a.description||a.descricao||"Adiantamento",
      firstDueDate:a.firstDueDate||a.primeiroDesconto||a.date||a.data||"",
      installmentCount:Number(a.installmentCount||a.numeroParcelas||a.installments?.length||1),
      frequency:a.frequency||a.frequencia||"quinzenal",
      installments:Array.isArray(a.installments)?a.installments.map((item,index)=>({
        ...item,id:item.id||`${a.id}:parcela:${index+1}`,number:Number(item.number||index+1),
        dueDate:item.dueDate||item.vencimento||"",amount:Number(item.amount??item.valor??0),
        status:item.status||"programada",
      })):[],
      status:a.status||"ativo",version:Number(a.version||0),
    })) : [],
    payments: Array.isArray(d.payments) ? d.payments.map(p => ({
      ...p, id:p.id||uid(), obraId:p.obraId||"", date:p.date||p.data||"",
      amount:Number(p.amount??p.valor??0), description:p.description||p.descricao||"",
      tipo:p.tipo||"recebimento_avulso", origem:p.origem||"manual",
      transacaoId:p.transacaoId||"", conciliado:p.conciliado===true,
      medicaoId:p.medicaoId||"", contratoId:p.contratoId||"",
    })) : [],
    medicoes: Array.isArray(d.medicoes) ? d.medicoes.map(m => ({
      ...m,
      id:                  m.id || uid(),
      obraId:              m.obraId || "",
      competencia:         m.competencia || "",
      dataVencimento:      m.dataVencimento || "",
      numeroParcela:       m.numeroParcela  || "",
      tipo:                m.tipo || "mensal_fixo",
      percentualAcumulado: Number(m.percentualAcumulado || 0),
      percentualPeriodo:   Number(m.percentualPeriodo   || 0),
      valorMOFixo:         Number(m.valorMOFixo   || 0),
      valorAdminPct:       Number(m.valorAdminPct || 0),
      valorPrevisto:       Number(m.valorPrevisto || 0),
      valorRecebido:       Number(m.valorRecebido || 0),
      dataPagamento:       m.dataPagamento || "",
      descricao:           m.descricao     || "",
      medicaoTecnicaId:    m.medicaoTecnicaId || "",
      dataEmissao:         m.dataEmissao || "",
      status:              m.status || "emitida",
      snapshotTecnico:     m.snapshotTecnico || null,
      recebido:            !!m.recebido,
      // Histórico de recebimentos (permite receber em partes sem perder o
      // registro de cada entrada). `valorRecebido`/`recebido`/`dataPagamento`
      // continuam sendo mantidos como espelho do total, para não quebrar
      // quem ainda lê só os campos antigos.
      recebimentos: Array.isArray(m.recebimentos) ? m.recebimentos.map(r => ({
        ...r,
        id: r.id || uid(), valor: Number(r.valor || 0), data: r.data || "",
        origem: r.origem || "", transacaoId: r.transacaoId || "",
      })) : [],
    })) : [],
    // Medições de obra confirmadas (boletins de medição física). Cada uma é uma
    // fotografia APROVADA do avanço de cada serviço numa data, conferida contra
    // o diário. Diferente de `medicoes` (que é faturamento/financeiro), esta é a
    // medição TÉCNICA: o que o fiscal confirma que foi executado. Guarda, por
    // tarefa, o progresso confirmado e o que o diário sugeria, para deixar
    // registrada a divergência que o fiscal aceitou.
    medicoesObra: Array.isArray(d.medicoesObra) ? d.medicoesObra.map(m => ({
      id:     m.id     || uid(),
      obraId: m.obraId || "",
      // Um registro sem data é um dado pendente, não uma medição feita hoje.
      // `data` continua como alias de compatibilidade para as telas legadas;
      // `dataMedicao` torna explícito o dia efetivo da verificação.
      data:   m.dataMedicao || m.data || "",
      dataMedicao: m.dataMedicao || m.data || "",
      numero: Number(m.numero || 0),
      responsavel: m.responsavel || "",
      observacao:  m.observacao  || "",
      itens: Array.isArray(m.itens) ? m.itens.map(i => ({
        tarefaId:      i.tarefaId || "",
        nome:          i.nome     || "",
        pctDiario:     Number(i.pctDiario || 0),   // o que o diário indicava
        pctConfirmado: Number(i.pctConfirmado || 0), // o que o fiscal aprovou
        custo:         Number(i.custo || 0),
      })) : [],
      // Avanço físico ponderado no momento da confirmação (congelado).
      avancoFisico: Number(m.avancoFisico || 0),
      status: m.status || "confirmada", motivoCancelamento:m.motivoCancelamento||"",
      canceladaEm:m.canceladaEm||"",canceladaPorId:m.canceladaPorId||"",canceladaPor:m.canceladaPor||"",
    })) : [],
    terceirizados: Array.isArray(d.terceirizados) ? d.terceirizados.map(t => ({
      ...t,
      // `id` identifica o CONTRATO. `prestadorId` identifica o cadastro único
      // do terceirizado e pode se repetir em vários contratos/obras.
      id: t.id || uid(),
      prestadorId: t.prestadorId || t.id || "",
      name: t.name || "",
      specialty: t.specialty || "outros",
      obraId: t.obraId || "",
      contractValue: Number(t.contractValue || 0),
      weeklyRate: Number(t.weeklyRate || 0),
      phone: t.phone || "",
      pixKey: t.pixKey || "",
      notes: t.notes || "",
      active: t.active !== false,
      startDate: t.startDate || "",
      // Situacao do contrato. `active` continua existindo (o resto do app le
      // ele); `situacao` e quem manda no Kanban. Contrato antigo sem situacao
      // deriva de active para nao nascer em coluna errada.
      situacao: t.situacao || (t.active === false ? "pausado" : "andamento"),
      endDate: t.endDate || "",
      // Identificacao fiscal
      tipoPessoa:  t.tipoPessoa || "PJ",
      documento:   t.documento  || "",   // CNPJ ou CPF, so digitos
      razaoSocial: t.razaoSocial || "",
      inscEstadual:  t.inscEstadual  || "",
      inscMunicipal: t.inscMunicipal || "",
      // Contato e endereco
      email:      t.email      || "",
      responsavel:t.responsavel|| "",
      cep:        t.cep        || "",
      endereco:   t.endereco   || "",
      cidade:     t.cidade     || "",
      ufEnd:      t.ufEnd      || "",
      // Pagamento
      tipoContrato: t.tipoContrato || "medicao",   // medicao | empreitada | semanal | diaria
      // Campo legado: versões antigas definiam o pagador no contrato. Novos
      // pagamentos perguntam a origem do recurso no momento do lançamento e
      // congelam essa escolha no próprio pagamento.
      pagador: t.pagador === "empresa" ? "empresa" : "obra",
      banco:    t.banco    || "",
      agencia:  t.agencia  || "",
      conta:    t.conta    || "",
      retISS:   Number(t.retISS  || 0),
      retINSS:  Number(t.retINSS || 0),
      // Quem recolhe cada imposto. "fonte" = empresa retém (prestador recebe
      // líquido, obra arca com o bruto); "prestador" = empresa paga o cheio e o
      // prestador se acerta com o fisco (retenção não afeta o desembolso). O
      // percentual só tem efeito quando o regime é "fonte".
      retISSQuem:  t.retISSQuem  === "prestador" ? "prestador" : "fonte",
      retINSSQuem: t.retINSSQuem === "prestador" ? "prestador" : "fonte",
      // Documentos com validade (CND, FGTS, CNDT, ART/RRT, apolice...)
      documentos: Array.isArray(t.documentos) ? t.documentos.map(doc => ({
        id: doc.id || uid(), tipo: doc.tipo || "CND",
        numero: doc.numero || "", validade: doc.validade || "",
      })) : [],
      // Subdivisao do contrato. A soma dos valores das etapas deveria fechar
      // com contractValue - a tela avisa quando nao fecha, mas nao impede:
      // contrato em andamento costuma ser detalhado aos poucos.
      etapas: Array.isArray(t.etapas) ? t.etapas.map((e, i) => ({
        id:    e.id   || uid(),
        nome:  e.nome || "Etapa",
        valor: Number(e.valor || 0),
        ordem: Number(e.ordem ?? i),
      })).sort((a, b) => a.ordem - b.ordem) : [],
    })) : [],
    pagsTerceiros: Array.isArray(d.pagsTerceiros) ? d.pagsTerceiros.map(p => ({
      // Cada pagamento guarda sua própria origem. Registros antigos sem esse
      // campo permanecem como pagos pela obra, preservando os DREs históricos.
      ...p, pagador: p.pagador === "empresa" ? "empresa" : "obra",
      // `amount` sempre foi o valor que onera a obra (o bruto). Pagamento antigo
      // nao tinha retencao: liquido = bruto.
      issRetido:  Number(p.issRetido  || 0),
      inssRetido: Number(p.inssRetido || 0),
      liquido:    p.liquido != null ? Number(p.liquido) : Number(p.amount || 0),
      // Vínculo com a conciliação bancária que originou/confirmou este
      // pagamento (quando existir). Ausência = pagamento lançado manualmente.
      conciliado:   !!p.conciliado,
      transacaoId:  p.transacaoId || "",
      medicaoTercId: p.medicaoTercId || "",
      aprovacaoInstanciaId: p.aprovacaoInstanciaId || "",
    })) : [],
    // Medicao de contrato de terceiro. Cada medicao grava o percentual
    // ACUMULADO por etapa e o percentual anterior: o valor da medicao e a
    // diferenca entre os dois. Guardar o acumulado (e nao so o avanco) e o que
    // permite corrigir uma medicao a maior sem reescrever o historico.
    medicoesTerc: Array.isArray(d.medicoesTerc) ? d.medicoesTerc.map(m => ({
      ...m,
      id:     m.id     || uid(),
      tercId: m.tercId || "",
      obraId: m.obraId || "",
      data:   m.dataMedicao || m.data || "",
      dataMedicao: m.dataMedicao || m.data || "",
      numero: Number(m.numero || 0),
      itens: Array.isArray(m.itens) ? m.itens.map(i => ({
        etapaId:     i.etapaId || "",
        pctAnterior: Number(i.pctAnterior || 0),
        pctAcum:     Number(i.pctAcum || 0),
        valor:       Number(i.valor || 0),
      })) : [],
      total:       Number(m.total || 0),
      observacao:  m.observacao  || "",
      pagamentoId: m.pagamentoId || "",
      notaFiscalId: m.notaFiscalId || "",
      responsavelEvidenciaId: m.responsavelEvidenciaId || "",
      responsavelEvidencia: m.responsavelEvidencia || "",
      responsavelEvidenciaRole: m.responsavelEvidenciaRole || "",
      fotos: Array.isArray(m.fotos) ? m.fotos.map(f => ({
        id:f.id||uid(), url:f.url||"", path:f.path||f.id||"", nome:f.nome||"Evidência fotográfica",
        legenda:f.legenda||"", enviadoPorId:f.enviadoPorId||"", enviadoPor:f.enviadoPor||"",
        enviadoPorRole:f.enviadoPorRole||"", enviadoEm:f.enviadoEm||"",
      })) : [],
    })) : [],
    rescisoes: Array.isArray(d.rescisoes) ? d.rescisoes : [],
    outrasDesp: Array.isArray(d.outrasDesp) ? d.outrasDesp.map(x => ({
      ...x,
      id: x.id || uid(),
      obraId: x.obraId || "",
      competencia: x.competencia || "",
      categoria: x.categoria || "outros",
      descricao: x.descricao || "",
      valor: Number(x.valor || 0),
      // Só material pode ficar fora da taxa de administração; ausência do
      // campo (dado antigo) equivale a true - sempre contou até aqui.
      contaAdmin: x.contaAdmin !== false,
    })) : [],
    despesasEmpresa: Array.isArray(d.despesasEmpresa) ? d.despesasEmpresa.map(x => ({
      ...x,
      id:          x.id          || uid(),
      competencia: x.competencia || "",
      categoria:   x.categoria   || "outros",
      descricao:   x.descricao   || "",
      valor:       Number(x.valor || 0),
      recorrente:  !!x.recorrente,
      fornecedor:  x.fornecedor  || "",
      documento:   x.documento   || "",
      centroCusto: x.centroCusto || "escritorio",
      vencimento:  x.vencimento  || "",
      formaPagamento:x.formaPagamento || "",
      cartao:      x.cartao      || "",
      parcelas:    Math.max(1, Number(x.parcelas || 1)),
      pago:        x.pago === true,
      dataPagamento:x.dataPagamento || "",
      observacao:  x.observacao  || "",
    })) : [],
    //  CONCILIAÇÃO BANCÁRIA
    // Contas bancárias cadastradas. Sem isso não dá para saber se um débito
    // numa conta e um crédito noutra são a mesma transferência interna.
    contasBancarias: Array.isArray(d.contasBancarias) ? d.contasBancarias.map(c => ({
      id: c.id || uid(), nome: c.nome || "", banco: c.banco || "",
      agencia: c.agencia || "", conta: c.conta || "", tipo: c.tipo || "corrente",
      titular: c.titular || "", documentoTitular: c.documentoTitular || "",
      // Chave PIX da própria conta - usada pela Conciliação para reconhecer
      // automaticamente um crédito/débito vindo de outra conta da empresa.
      pixKey: c.pixKey || "",
      ativa: c.ativa !== false, saldoInicial: Number(c.saldoInicial || 0),
      criadoEm: c.criadoEm || new Date().toISOString(), atualizadoEm: c.atualizadoEm || "",
    })) : [],

    extratos: Array.isArray(d.extratos) ? d.extratos.map(x => ({
      ...x,
      id:          x.id     || uid(),
      contaBancariaId: x.contaBancariaId || "",
      banco:       x.banco  || "",
      conta:       x.conta  || "",
      arquivo:     x.arquivo || "",
      hashArquivo: x.hashArquivo || "",
      dataInicio:  x.dataInicio || "",
      dataFim:     x.dataFim    || "",
      saldoInicial: x.saldoInicial != null ? Number(x.saldoInicial) : null,
      saldoFinal:   x.saldoFinal   != null ? Number(x.saldoFinal)   : null,
      importadoEm: x.importadoEm || new Date().toISOString(),
      importadoPorId: x.importadoPorId || "", importadoPor: x.importadoPor || "",
      qtd:         Number(x.qtd || 0),
      qtdDuplicadas: Number(x.qtdDuplicadas || 0),
      qtdErros:      Number(x.qtdErros || 0),
      // "ativo" | "arquivado" - substitui a exclusão destrutiva: um extrato
      // com transações já conciliadas não pode ser apagado, só arquivado.
      status:      x.status || "ativo",
      arquivadoEm: x.arquivadoEm || "",
    })) : [],

    transacoes: Array.isArray(d.transacoes) ? d.transacoes.map(x => ({
      ...x,
      id:        x.id        || uid(),
      extratoId: x.extratoId || "",
      contaBancariaId: x.contaBancariaId || "",
      data:      x.data      || "",
      dataEfetivacao: x.dataEfetivacao || "",
      descricao: x.descricao || "",
      descricaoNormalizada: x.descricaoNormalizada || "",
      valor:     Number(x.valor || 0),          // negativo = saída
      // Chave de deduplicação. FITID é o ID único que o banco emite no OFX;
      // sem ele (CSV), caímos num hash de data+valor+descrição.
      chave:     x.chave     || "",
      fitid:     x.fitid     || "",
      externalId: x.externalId || "", endToEndId: x.endToEndId || "", txid: x.txid || "",
      documento: x.documento || "", tipoOperacao: x.tipoOperacao || "", direcao: x.direcao || (Number(x.valor || 0) >= 0 ? "entrada" : "saida"),
      contraparteNome: x.contraparteNome || "", contraparteDocumento: x.contraparteDocumento || "",
      contraparteBanco: x.contraparteBanco || "", contraparteAgencia: x.contraparteAgencia || "",
      contraparteConta: x.contraparteConta || "", chavePix: x.chavePix || x.pixKey || "", tipoChavePix: x.tipoChavePix || "",
      descricaoOriginal: x.descricaoOriginal || x.descricao || "", metadadosImportacao: x.metadadosImportacao && typeof x.metadadosImportacao === "object" ? x.metadadosImportacao : {},
      statusBancario: x.statusBancario || "",
      status:    x.status    || "pendente",     // pendente | conciliado | ignorado
      valorConciliado: Number(x.valorConciliado || 0),
      valorPendente:   x.valorPendente != null ? Number(x.valorPendente) : Number(x.valor || 0),
      risco:     x.risco || "", alertas: Array.isArray(x.alertas) ? x.alertas : [],
      // Rateio: um pagamento pode se dividir entre várias obras e a empresa.
      // A soma dos rateios TEM que fechar com o valor da transação. Mantido
      // como formato legado - a fonte primária de conciliação N:N agora é
      // `conciliacoes`, mas rateios antigos continuam sendo lidos.
      rateios:   Array.isArray(x.rateios) ? x.rateios.map(r => ({
        destino:   r.destino || r.destination || "obra",       // "obra" | "empresa"
        obraId:    r.obraId    || "",
        categoria: r.categoria || r.category || "outros",
        valor:     Number(r.valor ?? r.value ?? 0),
        competencia: r.competencia || "",
      })) : [],
      // Ids dos lançamentos gerados - permite desfazer sem deixar lixo no DRE
      gerados:   Array.isArray(x.gerados) ? x.gerados : [],
      // Vínculo com o registro que esta transação quitou/confirmou.
      vinculo:   x.vinculo && x.vinculo.tipo ? { ...x.vinculo, tipo:x.vinculo.tipo, id:x.vinculo.id } : null,
      obs:       x.obs || "",
      ignoradoMotivo:x.ignoradoMotivo||"",
      statusAtualizadoEm:x.statusAtualizadoEm||"",
      statusAtualizadoPorId:x.statusAtualizadoPorId||"",
      statusAtualizadoPor:x.statusAtualizadoPor||"",
    })) : [],

    // Títulos de folha: obrigação e liquidação bancária são separados do
    // custo reconhecido pelo ponto. Dados legados sem título continuam válidos.
    titulosFolha: Array.isArray(d.titulosFolha) ? d.titulosFolha.map(t => ({
      ...t,
      id:t.id||uid(), employeeId:t.employeeId||"", funcionarioNome:t.funcionarioNome||"", documentoFuncionario:t.documentoFuncionario||"",
      periodKey:t.periodKey||"", closingId:t.closingId||"", waiveDelayDeduction:t.waiveDelayDeduction===true,
      version:Number(t.version||0), fechadoFolhaEm:t.fechadoFolhaEm||"", fechadoFolhaPor:t.fechadoFolhaPor||"",
      periodoInicio:t.periodoInicio||"", periodoFim:t.periodoFim||"", competencia:t.competencia||"", vencimento:t.vencimento||"",
      bruto:Number(t.bruto||0), beneficios:Number(t.beneficios||0), adiantamentos:Number(t.adiantamentos||0), descontos:Number(t.descontos||0), liquido:Number(t.liquido||0),
      valorPago:Number(t.valorPago||0), saldo:t.saldo != null ? Number(t.saldo) : Math.max(0,Number(t.liquido||0)-Number(t.valorPago||0)), status:t.status||"em_aberto",
      rateiosPorObra:Array.isArray(t.rateiosPorObra)?t.rateiosPorObra:[], snapshotCalculo:t.snapshotCalculo||{}, chavePix:t.chavePix||"", titularPix:t.titularPix||"",
      liquidacoes:Array.isArray(t.liquidacoes)?t.liquidacoes:[], criadoEm:t.criadoEm||new Date().toISOString(), fechadoEm:t.fechadoEm||"", fechadoPor:t.fechadoPor||"",
    })) : [],
    reconciliationLinks: Array.isArray(d.reconciliationLinks) ? d.reconciliationLinks : [],

    historicoConc: Array.isArray(d.historicoConc) ? d.historicoConc.map(x=>({
      id:x.id||uid(),transacaoId:x.transacaoId||"",extratoId:x.extratoId||"",acao:x.acao||"atualizacao",
      statusAnterior:x.statusAnterior||"",statusNovo:x.statusNovo||"",descricao:x.descricao||"",
      valor:Number(x.valor||0),detalhes:x.detalhes||"",operadorId:x.operadorId||"",
      operador:x.operador||"Sistema",criadoEm:x.criadoEm||new Date().toISOString(),loteId:x.loteId||"",
    })) : [],

    // Conciliações N:N (vários movimentos quitando vários lançamentos, com
    // ajustes de juros/multa/desconto/tarifa). `transacoes[].vinculo` com
    // tipo "conciliacao_multipla" aponta para o id aqui.
    conciliacoes: Array.isArray(d.conciliacoes) ? d.conciliacoes.map(c => ({
      id: c.id || uid(),
      movimentos: Array.isArray(c.movimentos) ? c.movimentos : [],
      itens: Array.isArray(c.itens) ? c.itens : [],
      ajustes: Array.isArray(c.ajustes) ? c.ajustes : [],
      valorMovimentosCentavos: Number(c.valorMovimentosCentavos || 0),
      valorItensCentavos: Number(c.valorItensCentavos || 0),
      diferencaCentavos: Number(c.diferencaCentavos || 0),
      status: c.status || "confirmada", modo: c.modo || "muitos_para_muitos",
      score: c.score || null, motivos: Array.isArray(c.motivos) ? c.motivos : [],
      alertas: Array.isArray(c.alertas) ? c.alertas : [],
      automatica: !!c.automatica,
      confirmadoPorId: c.confirmadoPorId || "", confirmadoPor: c.confirmadoPor || "",
      confirmadoEm: c.confirmadoEm || "",
      desfeitaPorId: c.desfeitaPorId || "", desfeitaPor: c.desfeitaPor || "",
      desfeitaEm: c.desfeitaEm || "", motivoDesfazer: c.motivoDesfazer || "",
    })) : [],

    // Regras de auto-classificação aprendidas do uso
    regrasConc: Array.isArray(d.regrasConc) ? d.regrasConc.map(x => ({
      id:        x.id        || uid(),
      nome:      x.nome      || "",
      ativa:     x.ativa !== false,
      prioridade: Number(x.prioridade || 0),
      direction: ["entrada","saida"].includes(x.direction) ? x.direction : "",
      padrao:    x.padrao    || "",             // trecho da descrição (compat legado)
      condicoes: Array.isArray(x.condicoes) ? x.condicoes : [],
      acao:      x.acao || "",
      destino:   x.destino   || "obra",
      obraId:    x.obraId    || "",
      categoria: x.categoria || "outros",
      contaBancariaId: x.contaBancariaId || "",
      limiteValorCentavos: x.limiteValorCentavos != null ? Number(x.limiteValorCentavos) : null,
      exigirConfirmacao: x.exigirConfirmacao !== false,
      aplicacoes: Number(x.aplicacoes || 0), confirmacoes: Number(x.confirmacoes || 0),
      rejeicoes: Number(x.rejeicoes || 0), taxaAcerto: Number(x.taxaAcerto || 0),
      criadoPorId: x.criadoPorId || "", criadoPor: x.criadoPor || "",
      criadoEm: x.criadoEm || new Date().toISOString(), atualizadoEm: x.atualizadoEm || "",
    })) : [],

    // Só guarda decisões NEGATIVAS (sugestão rejeitada) - decisões positivas
    // já ficam registradas no próprio vínculo/historicoConc, recalculável.
    rejeicoesConc: Array.isArray(d.rejeicoesConc) ? d.rejeicoesConc.map(r => ({
      id: r.id || uid(), transacaoId: r.transacaoId || "",
      candidatoTipo: r.candidatoTipo || "", candidatoId: r.candidatoId || "",
      motivo: r.motivo || "", operadorId: r.operadorId || "", operador: r.operador || "",
      criadoEm: r.criadoEm || new Date().toISOString(),
    })) : [],

    aprendizadoConc: Array.isArray(d.aprendizadoConc) ? d.aprendizadoConc.map(a => ({
      id:a.id||uid(), chave:a.chave||"", padrao:a.padrao||"", destino:a.destino||"obra", obraId:a.obraId||"", categoria:a.categoria||"outros",
      direction:["entrada","saida"].includes(a.direction)?a.direction:"",
      confirmacoes:Number(a.confirmacoes||0), ultimaConfirmacaoEm:a.ultimaConfirmacaoEm||"", ultimoOperador:a.ultimoOperador||"",
    })) : [],

    fechamentosBancarios: Array.isArray(d.fechamentosBancarios) ? d.fechamentosBancarios.map(f => ({
      id: f.id || uid(), contaBancariaId: f.contaBancariaId || "",
      dataInicio: f.dataInicio || "", dataFim: f.dataFim || "",
      saldoInicialCentavos: Number(f.saldoInicialCentavos || 0),
      creditosCentavos: Number(f.creditosCentavos || 0), debitosCentavos: Number(f.debitosCentavos || 0),
      saldoCalculadoCentavos: Number(f.saldoCalculadoCentavos || 0),
      saldoBancoCentavos: f.saldoBancoCentavos != null ? Number(f.saldoBancoCentavos) : null,
      diferencaCentavos: Number(f.diferencaCentavos || 0),
      pendencias: Array.isArray(f.pendencias) ? f.pendencias : [],
      status: f.status || "aberto",
      fechadoPorId: f.fechadoPorId || "", fechadoPor: f.fechadoPor || "", fechadoEm: f.fechadoEm || "",
      reabertoPorId: f.reabertoPorId || "", reabertoPor: f.reabertoPor || "", reabertoEm: f.reabertoEm || "",
      motivoReabertura: f.motivoReabertura || "",
    })) : [],

    // Rastreabilidade de pagamento de folha via banco (não gera custo - o
    // DRE já deriva o custo de mão de obra do ponto). Permite registrar
    // quando o PIX caiu num titular diferente do próprio funcionário.
    pagamentosFolha: Array.isArray(d.pagamentosFolha) ? d.pagamentosFolha.map(p => ({
      ...p,
      id: p.id || uid(), employeeId: p.employeeId || "", data: p.data || "",
      valor: Number(p.valor || 0), transacaoId: p.transacaoId || "",
      pixHolder: p.pixHolder || "", alertaTitularDivergente: !!p.alertaTitularDivergente,
      registradoPorId: p.registradoPorId || "", registradoPor: p.registradoPor || "",
      registradoEm: p.registradoEm || new Date().toISOString(),
    })) : [],

    //  ESTOQUE
    //
    // ATENÇÃO AO REGIME. Na ARCD o material vira custo NA COMPRA (quando o
    // dinheiro sai), e a Conciliação já lança essa despesa no DRE.
    //
    // Portanto o estoque é um livro FÍSICO, não contábil. Ele NÃO cria
    // lançamento em outrasDesp. Se criasse, o mesmo saco de cimento seria
    // contado duas vezes: uma na compra, outra na baixa.
    //
    // O que o estoque entrega: saldo por obra, alerta de mínimo, curva ABC
    // e - o que realmente importa - consumo REAL contra o ORÇADO.
    //  COMPRAS
    //
    // REGRA CONTÁBIL: um pedido é COMPROMISSO, não despesa. Ninguém pagou
    // nada ainda. A despesa nasce quando o dinheiro sai - e quem lança isso
    // é a Conciliação, lendo o extrato. Compras NÃO escreve no DRE.
    //
    // O elo físico é o RECEBIMENTO: quando o material chega, o pedido gera
    // uma entrada em movEstoque. É aí que Compras encosta no Estoque.
    solicitacoesCompra: Array.isArray(d.solicitacoesCompra) ? d.solicitacoesCompra.map(x => ({
      ...x,
      id:x.id||uid(),numero:x.numero||"",obraId:x.obraId||"",solicitanteId:x.solicitanteId||"",
      version:Number(x.version||0),
      solicitanteNome:x.solicitanteNome||"",criadoEm:x.criadoEm||"",necessidade:x.necessidade||"",
      prioridade:x.prioridade||"normal",status:x.status||"enviada",observacao:x.observacao||"",
      analisadoEm:x.analisadoEm||"",analisadoPor:x.analisadoPor||"",pedidoId:x.pedidoId||"",
      // Cotações abertas a partir desta solicitação. Estava sendo gravado em
      // runtime mas faltava aqui - se perdia (voltava []) a cada load/save.
      cotacaoIds:Array.isArray(x.cotacaoIds)?x.cotacaoIds:[],
      // Instância do motor de aprovação vinculada a esta solicitação (ver
      // domains/aprovacoes/). Ausente = fluxo legado sem aprovação configurada.
      aprovacaoInstanciaId:x.aprovacaoInstanciaId||"",
      itens:Array.isArray(x.itens)?x.itens.map(i=>({id:i.id||uid(),materialId:i.materialId||"",referenciaId:i.referenciaId||"",
        fonteRef:i.fonteRef||"PRÓPRIO",codigoRef:i.codigoRef||"",descricaoRef:i.descricaoRef||"",
        unidadeRef:i.unidadeRef||"UN",quantidade:Number(i.quantidade||0),precoRef:Number(i.precoRef||0),
        unidadeCompra:i.unidadeCompra||i.unidadeRef||"UN",
        fatorConversao:Number(i.fatorConversao||1),comprimentoBarra:Number(i.comprimentoBarra||0),
        dataBaseRef:i.dataBaseRef||"",ufRef:i.ufRef||"",orcItemId:i.orcItemId||"",
        orcNivel1Id:i.orcNivel1Id||"",
        ...(i.budgetReferenceQuantity!=null?{budgetReferenceQuantity:Number(i.budgetReferenceQuantity)}:{}),
        observacao:i.observacao||""})):[],
      // Fornecedores contatados por WhatsApp para esta solicitacao - registrado
      // ao clicar em "COTAR POR WHATSAPP" (ver ModalCotacaoWhatsApp/onContato).
      // Nao prova que o fornecedor recebeu, so que o link foi aberto.
      contatos:Array.isArray(x.contatos)?x.contatos.map(c=>({
        fornecedorId:c.fornecedorId||"",fornecedorNome:c.fornecedorNome||"",enviadoEm:c.enviadoEm||"",
      })):[],
    })) : [],

    //  MOTOR DE APROVAÇÃO CONFIGURÁVEL (domains/aprovacoes/)
    //
    // Genérico por natureza: não fixa cargos nem quantidade de aprovadores no
    // código. Sem nenhuma política ativa, tudo se aprova automaticamente e o
    // motivo fica registrado em auditoriaAprovacao - o app nunca trava sozinho
    // por falta de configuração (ver domains/aprovacoes/engine.js).
    politicasAprovacao: Array.isArray(d.politicasAprovacao) ? d.politicasAprovacao.map(p => ({
      id: p.id || uid(), nome: p.nome || "", descricao: p.descricao || "",
      ativa: p.ativa !== false, prioridade: Number(p.prioridade || 0),
      entidadeTipo: p.entidadeTipo || "solicitacaoCompra",
      empresaId: p.empresaId || "",
      vigenciaInicio: p.vigenciaInicio || "", vigenciaFim: p.vigenciaFim || "",
      versao: Number(p.versao || 1),
      condicoes: Array.isArray(p.condicoes) ? p.condicoes.map(c => ({
        id: c.id || uid(), campo: c.campo || "", operador: c.operador || "igual", valor: c.valor, grupoLogico: c.grupoLogico || "",
      })) : [],
      etapas: Array.isArray(p.etapas) ? p.etapas.map((e, i) => ({
        id: e.id || uid(), ordem: Number(e.ordem ?? i), nome: e.nome || `Etapa ${i + 1}`,
        tipoAprovador: e.tipoAprovador || "administrador",
        referenciasAprovadores: Array.isArray(e.referenciasAprovadores) ? e.referenciasAprovadores : [],
        modoQuorum: e.modoQuorum || "qualquer", // qualquer | todos | minimo | primeiro
        quantidadeMinima: Number(e.quantidadeMinima || 1),
        prazoValor: Number(e.prazoValor || 0), prazoUnidade: e.prazoUnidade || "dias_uteis",
        acaoNoVencimento: e.acaoNoVencimento || "escalonar",
        substitutos: Array.isArray(e.substitutos) ? e.substitutos : [], grupoSubstituto: e.grupoSubstituto || "",
        semAprovadorAcao: e.semAprovadorAcao || "enviar_administrador",
        consolidarAprovadorRepetido: e.consolidarAprovadorRepetido || "manter",
        condicoes: Array.isArray(e.condicoes) ? e.condicoes.map(c => ({ id: c.id || uid(), campo: c.campo || "", operador: c.operador || "igual", valor: c.valor, grupoLogico: c.grupoLogico || "" })) : [],
      })) : [],
      autoaprovacao: { modo: p.autoaprovacao?.modo || "proibida", valorLimite: Number(p.autoaprovacao?.valorLimite || 0), perfis: Array.isArray(p.autoaprovacao?.perfis) ? p.autoaprovacao.perfis : [] },
      criadoPorId: p.criadoPorId || "", criadoPor: p.criadoPor || "", criadoEm: p.criadoEm || new Date().toISOString(),
      atualizadoPor: p.atualizadoPor || "", atualizadoEm: p.atualizadoEm || "",
    })) : [],
    instanciasAprovacao: normalizeApprovalInstances(d.instanciasAprovacao),
    decisoesAprovacao: Array.isArray(d.decisoesAprovacao) ? d.decisoesAprovacao : [],
    delegacoesAprovacao: Array.isArray(d.delegacoesAprovacao) ? d.delegacoesAprovacao.map(dl => ({
      id: dl.id || uid(), usuarioOrigemId: dl.usuarioOrigemId || "", usuarioDestinoId: dl.usuarioDestinoId || "",
      usuarioDestinoNome: dl.usuarioDestinoNome || "", inicio: dl.inicio || "", fim: dl.fim || "",
      escopo: dl.escopo || "", ativo: dl.ativo !== false, criadoEm: dl.criadoEm || new Date().toISOString(),
    })) : [],
    auditoriaAprovacao: Array.isArray(d.auditoriaAprovacao) ? d.auditoriaAprovacao : [],
    // Comportamento quando nenhuma política se aplica - recomendado manter
    // "auto_aprovar" até o administrador configurar as alçadas de verdade.
    configAprovacao: { comportamentoSemPolitica: d.configAprovacao?.comportamentoSemPolitica || "auto_aprovar" },

    // EQUIPAMENTOS LOCADOS PARA AS OBRAS
    // Proprietários: a própria empresa OU terceiros externos (locadoras/pessoas).
    // O dono "empresa" é implícito (proprietarioId vazio = empresa).
    proprietariosEquip: Array.isArray(d.proprietariosEquip) ? d.proprietariosEquip.map(p => ({
      id:       p.id       || uid(),
      nome:     p.nome     || "",
      tipo:     p.tipo     || "terceiro",     // sempre terceiro aqui; a empresa é o dono implícito
      documento:p.documento|| "",             // CPF/CNPJ
      telefone: p.telefone || "",
      email:    p.email    || "",
      chavePix: p.chavePix || "",
      obs:      p.obs      || "",
      ativo:    p.ativo !== false,
    })) : [],

    // Cadastro do equipamento em si (a máquina/ferramenta).
    equipamentos: Array.isArray(d.equipamentos) ? d.equipamentos.map(e => ({
      id:        e.id        || uid(),
      nome:      e.nome      || "",           // ex.: Betoneira 400L
      categoria: e.categoria || "",           // ex.: Concretagem, Elevação, Compactação
      patrimonio:e.patrimonio|| "",           // nº de patrimônio/série
      // Propriedade: vazio = da empresa; preenchido = de terceiro (id do proprietário).
      proprietarioId: e.proprietarioId || "",
      // Valores de referência da locação. O valor efetivo fica no contrato de
      // locação (por obra), mas guardamos um padrão pra facilitar.
      valorDiaria:    Number(e.valorDiaria || 0),    // o que a empresa COBRA por dia
      custoDiaria:    Number(e.custoDiaria || 0),    // o que a empresa PAGA ao dono terceiro por dia (0 se próprio)
      // Tabela de tarifas: o mesmo equipamento tem preço por dia, semana,
      // quinzena e mês, e eles NAO sao proporcionais. Na hora de cobrar, o
      // sistema monta a combinacao mais barata para o periodo (ver melhorTarifa).
      // Tarifa vazia (0) = nao oferecida. A diaria antiga vira tarifas.dia.
      tarifas: {
        dia:      Number(e.tarifas?.dia      ?? e.valorDiaria ?? 0),
        semana:   Number(e.tarifas?.semana   || 0),
        quinzena: Number(e.tarifas?.quinzena || 0),
        mes:      Number(e.tarifas?.mes      || 0),
      },
      // O que a empresa PAGA ao dono terceiro, nas mesmas modalidades.
      tarifasCusto: {
        dia:      Number(e.tarifasCusto?.dia      ?? e.custoDiaria ?? 0),
        semana:   Number(e.tarifasCusto?.semana   || 0),
        quinzena: Number(e.tarifasCusto?.quinzena || 0),
        mes:      Number(e.tarifasCusto?.mes      || 0),
      },
      // Quantos a empresa possui deste item. Equipamento unico (betoneira,
      // compactador) = 1. Itens de lote (andaime, plataforma, sapata) tem
      // varias unidades e podem ir varias para a mesma obra.
      quantidadeTotal: Math.max(1, Number(e.quantidadeTotal || 1)),
      // Situação atual do bem.
      status:    e.status    || "disponivel",  // disponivel | locado | manutencao | inativo
      obraAtualId: e.obraAtualId || "",         // onde está agora (se locado)
      aquisicao: e.aquisicao || "",             // data de aquisição (próprios)
      valorAquisicao: Number(e.valorAquisicao || 0),
      // Vínculo com o insumo oficial do SINAPI usado como referência de compra.
      sinapiReferenciaId: e.sinapiReferenciaId || "",
      sinapiFonte: e.sinapiFonte || "",
      sinapiCodigo: e.sinapiCodigo || "",
      sinapiDescricao: e.sinapiDescricao || "",
      sinapiUnidade: e.sinapiUnidade || "",
      sinapiPreco: Number(e.sinapiPreco || 0),
      sinapiDataBase: e.sinapiDataBase || "",
      sinapiUf: e.sinapiUf || "",
      sinapiDesonerado: e.sinapiDesonerado !== false,
      imagemUrl: e.imagemUrl || "",
      imagemTipo: e.imagemTipo || "auto",
      obs:       e.obs       || "",
      ativo:     e.ativo !== false,
      version:   Number(e.version || 0),
      createdAt: e.createdAt || "",
      createdById:e.createdById || "",
      updatedAt: e.updatedAt || "",
      inativadoEm:e.inativadoEm || "",
      inativadoPorId:e.inativadoPorId || "",
      motivoInativacao:e.motivoInativacao || "",
      operationalHistory:Array.isArray(e.operationalHistory) ? e.operationalHistory : [],
    })) : [],

    // Contratos de locação: um equipamento alocado a uma obra por um período,
    // com valor cobrado do cliente e desconto concedido. É daqui que sai a
    // RECEITA. Pode estar em aberto (sem fim) ou encerrado.
    locacoesEquip: Array.isArray(d.locacoesEquip) ? d.locacoesEquip.map(l => ({
      id:          l.id          || uid(),
      equipamentoId:l.equipamentoId || "",
      obraId:      l.obraId      || "",
      inicio:      l.inicio      || "",         // YYYY-MM-DD
      fim:         l.fim         || "",         // vazio = em andamento
      // Quantas unidades deste equipamento foram para a obra. Para itens de
      // lote (andaimes, plataformas) costuma ser > 1; o valor cobrado e a
      // tarifa do periodo MULTIPLICADA pela quantidade.
      quantidade:  Math.max(1, Number(l.quantidade || 1)),
      valorDiaria: Number(l.valorDiaria || 0),  // cobrado do cliente (por dia) - legado
      custoDiaria: Number(l.custoDiaria || 0),  // pago ao dono terceiro (por dia); 0 se próprio - legado
      // Tarifas negociadas SO para este contrato. Vazias = usa a tabela do
      // equipamento. Permite fechar um preço especial numa obra sem mexer no cadastro.
      tarifas: {
        dia:      Number(l.tarifas?.dia      || 0),
        semana:   Number(l.tarifas?.semana   || 0),
        quinzena: Number(l.tarifas?.quinzena || 0),
        mes:      Number(l.tarifas?.mes      || 0),
      },
      tarifasCusto: {
        dia:      Number(l.tarifasCusto?.dia      || 0),
        semana:   Number(l.tarifasCusto?.semana   || 0),
        quinzena: Number(l.tarifasCusto?.quinzena || 0),
        mes:      Number(l.tarifasCusto?.mes      || 0),
      },
      descontoPct: Number(l.descontoPct || 0),  // desconto concedido ao cliente (%)
      descontoValor: Number(l.descontoValor || 0), // desconto fixo total (R$), alternativa ao %
      commercialSnapshot: l.commercialSnapshot ? {
        tarifas: {
          dia:Number(l.commercialSnapshot.tarifas?.dia||0),
          semana:Number(l.commercialSnapshot.tarifas?.semana||0),
          quinzena:Number(l.commercialSnapshot.tarifas?.quinzena||0),
          mes:Number(l.commercialSnapshot.tarifas?.mes||0),
        },
        tarifasCusto: {
          dia:Number(l.commercialSnapshot.tarifasCusto?.dia||0),
          semana:Number(l.commercialSnapshot.tarifasCusto?.semana||0),
          quinzena:Number(l.commercialSnapshot.tarifasCusto?.quinzena||0),
          mes:Number(l.commercialSnapshot.tarifasCusto?.mes||0),
        },
        descontoPct:Number(l.commercialSnapshot.descontoPct||0),
        descontoValor:Number(l.commercialSnapshot.descontoValor||0),
        regraTarifaria:l.commercialSnapshot.regraTarifaria||"menor_combinacao",
        negociadoEm:l.commercialSnapshot.negociadoEm||"",
        negociadoPorId:l.commercialSnapshot.negociadoPorId||"",
        negociadoPor:l.commercialSnapshot.negociadoPor||"",
        origemTabela:l.commercialSnapshot.origemTabela||"equipamento",
        versaoTabela:Number(l.commercialSnapshot.versaoTabela||0),
      } : null,
      obs:         l.obs         || "",
      status:      l.status      || (l.fim ? "encerrada" : "ativa"),
      lifecycleState:l.lifecycleState||"",
      lifecycleHistory:Array.isArray(l.lifecycleHistory)?l.lifecycleHistory:[],
      rentalCheckpoints:Array.isArray(l.rentalCheckpoints)?l.rentalCheckpoints:[],
      plannedEndDate:l.plannedEndDate||l.dataPrevistaFim||"",
      rentalAmendments:Array.isArray(l.rentalAmendments)?l.rentalAmendments:[],
      renewalPeriods:Array.isArray(l.renewalPeriods)?l.renewalPeriods:[],
      rentalReplacements:Array.isArray(l.rentalReplacements)?l.rentalReplacements:[],
      version:     Number(l.version || 0),
      createdAt:   l.createdAt || "",
      createdById: l.createdById || "",
      updatedAt:   l.updatedAt || "",
      encerradoEm: l.encerradoEm || "",
      encerradoPorId:l.encerradoPorId || "",
      canceladoEm:l.canceladoEm || "",
      canceladoPorId:l.canceladoPorId || "",
      motivoCancelamento:l.motivoCancelamento || "",
      operationalHistory:Array.isArray(l.operationalHistory) ? l.operationalHistory : [],
    })) : [],

    // Manutenções: custo que reduz o lucro do equipamento. Corretiva ou preventiva.
    manutencoesEquip: Array.isArray(d.manutencoesEquip) ? d.manutencoesEquip.map(m => ({
      id:          m.id          || uid(),
      equipamentoId:m.equipamentoId || "",
      equipmentUnitId:m.equipmentUnitId||"",
      equipmentUnitIds:Array.isArray(m.equipmentUnitIds)?m.equipmentUnitIds.map(String):[],
      equipmentLotId:m.equipmentLotId||"",
      data:        m.data        || "",
      inicio:      m.inicio      || m.data || "",
      fim:         m.fim         || m.dataConclusao || m.inicio || m.data || "",
      quantidade:  Math.max(1,Number(m.quantidade||1)),
      status:      m.status      || "programada",
      tipo:        m.tipo        || "corretiva",  // corretiva | preventiva
      descricao:   m.descricao   || "",
      custo:       Number(m.custo || 0),
      // Quem bancou: empresa (padrão) ou o dono terceiro. Só o que a empresa
      // banca entra no cálculo de lucro da empresa.
      pagoPor:     m.pagoPor     || "empresa",    // empresa | proprietario
      fornecedor:  m.fornecedor  || "",
      obs:         m.obs         || "",
      obraId:      m.obraId      || "",
      version:     Number(m.version || 0),
      createdAt:   m.createdAt || "",
      createdById: m.createdById || "",
      updatedAt:   m.updatedAt || "",
      operationalHistory:Array.isArray(m.operationalHistory) ? m.operationalHistory : [],
    })) : [],

    // Histórico de transferências entre obras (para rastreabilidade).
    transferenciasEquip: Array.isArray(d.transferenciasEquip) ? d.transferenciasEquip.map(t => ({
      id:          t.id          || uid(),
      equipamentoId:t.equipamentoId || "",
      equipmentUnitId:t.equipmentUnitId||"",
      equipmentUnitIds:Array.isArray(t.equipmentUnitIds)?t.equipmentUnitIds.map(String):[],
      equipmentLotId:t.equipmentLotId||"",
      quantidade:Number(t.quantidade||1),deLocationId:t.deLocationId||"",
      physicalRegistryMovement:t.physicalRegistryMovement===true,
      deObraId:    t.deObraId    || "",
      paraObraId:  t.paraObraId  || "",
      data:        t.data        || "",
      responsavel: t.responsavel || "",
      obs:         t.obs         || "",
      version:     Number(t.version || 0),
      createdAt:   t.createdAt || "",
      createdById: t.createdById || "",
    })) : [],

    fornecedores: Array.isArray(d.fornecedores) ? d.fornecedores.map(x => ({
      id:        x.id       || uid(),
      nome:      x.nome     || "",
      nomeFantasia: x.nomeFantasia || "",
      cnpj:      x.cnpj     || "",
      contato:   x.contato  || "",
      telefone:  x.telefone || "",
      email:     x.email    || "",
      // Ramos que ele fornece (chaves de RAMOS_FORNECIMENTO). Um fornecedor
      // pode atender varios. Alimenta a sugestao de fornecedor nos pedidos.
      categorias: Array.isArray(x.categorias) ? x.categorias : [],
      // Endereco: util para frete, retirada e para achar o mais proximo da obra.
      razaoSocial: x.razaoSocial || "",
      situacaoCadastral: x.situacaoCadastral || "",
      dataAbertura: x.dataAbertura || "",
      atividadeCnae: x.atividadeCnae || "",   // atividade principal na Receita
      cep:       x.cep      || "",
      endereco:  x.endereco || "",
      numero:    x.numero   || "",
      complemento:x.complemento || "",
      bairro:    x.bairro   || "",
      cidade:    x.cidade   || "",
      uf:        x.uf       || "",
      obs:       x.obs      || "",
      ativo:     x.ativo !== false,
      version:   Number(x.version || 0),
      atualizadoEm:x.atualizadoEm||x.updatedAt||"",
      atualizadoPor:x.atualizadoPor||x.updatedBy||"",
      atualizadoPorId:x.atualizadoPorId||x.updatedById||"",
    })) : [],

    cotacoes: Array.isArray(d.cotacoes) ? d.cotacoes.map(x => ({
      ...x,
      id:         x.id         || uid(),
      obraId:     x.obraId     || "",
      materialId: x.materialId || "",
      qtd:        Number(x.qtd || 0),
      unidadeCompra:x.unidadeCompra||"",
      fatorConversao:Number(x.fatorConversao||1),
      unidadeRef:x.unidadeRef||"",
      precoRef:Number(x.precoRef||0),
      data:       x.data       || "",
      orcItemId:  x.orcItemId  || "",
      orcNivel1Id:x.orcNivel1Id||"",
      // Vínculo com a solicitação de origem. Estava sendo gravado em runtime
      // mas faltava aqui - se perdia (voltava "") a cada load/save.
      solicitacaoId: x.solicitacaoId || "",
      status:     x.status     || "aberta",   // aberta | decidida | cancelada
      propostas: Array.isArray(x.propostas) ? x.propostas.map(p => ({
        ...p,
        id:           p.id           || uid(),
        fornecedorId: p.fornecedorId || "",
        precoUnit:    Number(p.precoUnit || 0),
        // Mapa de cotação (C1.3): preço por item da cotação.
        ...(p.precos&&typeof p.precos==="object"?{precos:{...p.precos}}:{}),
        prazoDias:    p.prazoDias==null||p.prazoDias===""?null:Number(p.prazoDias),
        obs:          p.obs || "",
        documentos: Array.isArray(p.documentos) ? p.documentos.map(a=>({
          id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Documento da cotação",
          url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),
          enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||"",
        })).filter(a=>a.url) : [],
      })) : [],
      escolhida:  x.escolhida  || "",         // id da proposta vencedora
      pedidoId:   x.pedidoId   || "",         // pedido gerado a partir dela
      decididoPorId:x.decididoPorId||"",
      decididoPorNome:x.decididoPorNome||"",
      decididoEm:x.decididoEm||"",
      justificativaEscolha:x.justificativaEscolha||"",
      economia:Number(x.economia||0),
    })) : [],

    pedidos: Array.isArray(d.pedidos) ? d.pedidos.map(x => ({
      ...x,
      id:           x.id           || uid(),
      numero:       x.numero       || "",
      obraId:       x.obraId       || "",
      fornecedorId: x.fornecedorId || "",
      data:         x.data         || "",
      previsao:     x.previsao     || "",     // previsão de entrega
      // rascunho → enviado → parcial → recebido | cancelado
      status:       x.status       || "rascunho",
      referenciaId:x.referenciaId || "",
      solicitacaoId:x.solicitacaoId || "",
      itens: Array.isArray(x.itens) ? x.itens.map(i => ({
        ...i,
        id:          i.id         || uid(),
        materialId:  i.materialId || "",
        qtd:         Number(i.qtd || 0),
        precoUnit:   Number(i.precoUnit || 0),
        qtdRecebida: Number(i.qtdRecebida || 0),   // permite entrega parcial
        recebimentos:Array.isArray(i.recebimentos)?i.recebimentos.map(r=>({
          id:r.id||uid(),data:r.data||x.data||"",qtd:Number(r.qtd||0),
          precoUnit:Number(r.precoUnit||i.precoUnit||0),responsavelId:r.responsavelId||"",
          responsavel:r.responsavel||"",registradoEm:r.registradoEm||"",
        })).filter(r=>r.qtd>0):[],
        // Apropriação: a qual linha do orçamento esta compra pertence.
        // A comparação é em R$, não em quantidade: o orçamento fala em
        // SERVIÇO (m de alvenaria) e a compra em MATERIAL (sacos de cimento).
        // As unidades não batem - o dinheiro, sim.
        orcItemId:   i.orcItemId  || "",
        orcNivel1Id: i.orcNivel1Id || "",
        referenciaId:i.referenciaId || x.referenciaId || "",
        fonteRef:    i.fonteRef    || "",
        codigoRef:   i.codigoRef   || "",
        descricaoRef:i.descricaoRef|| "",
        unidadeRef:  i.unidadeRef  || "",
        unidadeCompra:i.unidadeCompra||i.unidadeRef||"",
        fatorConversao:Number(i.fatorConversao||1),comprimentoBarra:Number(i.comprimentoBarra||0),
        precoRef:    Number(i.precoRef || 0),
        dataBaseRef: i.dataBaseRef || "",
        ufRef:       i.ufRef       || "",
      })) : [],
      cotacaoId:   x.cotacaoId   || "",
      transacaoId: x.transacaoId || "",       // casado com o pagamento no extrato
      origemPagamento: x.origemPagamento === "cliente_direto" ? "cliente_direto" : x.origemPagamento === "empresa" ? "empresa" : "caixa_obra",
      pagamentos:Array.isArray(x.pagamentos)?x.pagamentos.map(pg=>({
        ...pg,
        id:pg.id||uid(),data:pg.data||x.data||"",valor:Number(pg.valor||0),
        origem:pg.origem==="cliente_direto"?"cliente_direto":(pg.origem==="empresa"||pg.origem==="banco")?"empresa":"caixa_obra",...(pg.viaExtrato===true||pg.origem==="banco"?{viaExtrato:true}:{}),
        conciliado:!!pg.conciliado,transacaoId:pg.transacaoId||"",referencia:pg.referencia||"",observacao:pg.observacao||"",
        comprovantes:Array.isArray(pg.comprovantes)?pg.comprovantes.map(a=>({id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Comprovante de pagamento",url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||""})).filter(a=>a.url):[],
        registradoPorId:pg.registradoPorId||"",registradoPor:pg.registradoPor||"",registradoEm:pg.registradoEm||"",
      })).filter(pg=>pg.valor>0):[],
      liberadoEntregaEm:x.liberadoEntregaEm||"",liberadoEntregaPor:x.liberadoEntregaPor||"",
      documentos:Array.isArray(x.documentos)?x.documentos.map(a=>({id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Documento da compra",url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||""})).filter(a=>a.url):[],
      analiseIA:x.analiseIA||null,
      ajustes:Array.isArray(x.ajustes)?x.ajustes.map(a=>({
        id:a.id||uid(),motivo:a.motivo||"",usuarioId:a.usuarioId||"",usuario:a.usuario||"",
        criadoEm:a.criadoEm||"",totalAnterior:Number(a.totalAnterior||0),totalNovo:Number(a.totalNovo||0),
        resumo:a.resumo||"",
      })):[],
      criadoPorId:x.criadoPorId||"",criadoPor:x.criadoPor||"",criadoEm:x.criadoEm||"",
      obs:         x.obs || "",
    })) : [],

    notasFiscais:Array.isArray(d.notasFiscais)?d.notasFiscais.map(n=>({
      ...n,
      id:n.id||uid(),tipo:n.tipo||"nfe",numero:n.numero||"",serie:n.serie||"",chave:n.chave||"",
      emissao:n.emissao||"",vencimento:n.vencimento||"",fornecedorId:n.fornecedorId||"",fornecedorNome:n.fornecedorNome||"",documentoFornecedor:n.documentoFornecedor||"",
      obraId:n.obraId||"",pedidoId:n.pedidoId||"",medicaoTercId:n.medicaoTercId||"",valorBruto:Number(n.valorBruto||0),valorLiquido:valorPagamentoNota(n),
      retencoes:{iss:Number(n.retencoes?.iss||0),inss:Number(n.retencoes?.inss||0),irrf:Number(n.retencoes?.irrf||0),pis:Number(n.retencoes?.pis||0),cofins:Number(n.retencoes?.cofins||0),csll:Number(n.retencoes?.csll||0),outros:Number(n.retencoes?.outros||0)},
      rateios:Array.isArray(n.rateios)?n.rateios.map(r=>({id:r.id||uid(),obraId:r.obraId||"",etapaId:r.etapaId||"",percentual:Number(r.percentual||0),valor:Number(r.valor||0)})):[],
      documentos:Array.isArray(n.documentos)?n.documentos.map(a=>({id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Documento fiscal",url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||""})).filter(a=>a.url):[],
      status:n.status||"recebida",divergencias:Array.isArray(n.divergencias)?n.divergencias:[],threeWayMatch:n.threeWayMatch||null,analiseIA:n.analiseIA||null,
      descricao:n.descricao||"",categoria:n.categoria||"",pastaDrive:n.pastaDrive||"",criadoPorId:n.criadoPorId||"",criadoPor:n.criadoPor||"",
      aprovadoPorId:n.aprovadoPorId||"",aprovadoPor:n.aprovadoPor||"",aprovadoEm:n.aprovadoEm||"",transacaoId:n.transacaoId||"",
      pagamentos:Array.isArray(n.pagamentos)?n.pagamentos.map(pg=>({
        ...pg,
        id:pg.id||uid(),data:pg.data||n.vencimento||n.emissao||"",valor:Number(pg.valor||0),
        origem:pg.origem==="cliente_direto"?"cliente_direto":pg.origem==="caixa_obra"?"caixa_obra":"empresa",
        conciliado:!!pg.conciliado,transacaoId:pg.transacaoId||"",referencia:pg.referencia||"",observacao:pg.observacao||"",
        comprovantes:Array.isArray(pg.comprovantes)?pg.comprovantes.map(a=>({id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Comprovante de pagamento",url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||""})).filter(a=>a.url):[],
        registradoPorId:pg.registradoPorId||"",registradoPor:pg.registradoPor||"",registradoEm:pg.registradoEm||"",
      })).filter(pg=>pg.valor>0):[],
      criadoEm:n.criadoEm||"",atualizadoEm:n.atualizadoEm||"",
    })):[],

    documentosMovimentacoes:Array.isArray(d.documentosMovimentacoes)?d.documentosMovimentacoes.map(reg=>({
      id:reg.id||uid(),movimentoId:reg.movimentoId||"",obraId:reg.obraId||"",tipo:reg.tipo||"",
      documentos:Array.isArray(reg.documentos)?reg.documentos.map(a=>({
        id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Documento",
        url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),
        enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||"",
      })).filter(a=>a.url):[],
    })).filter(reg=>reg.movimentoId):[],

    fechamentosFinanceiros:Array.isArray(d.fechamentosFinanceiros)?d.fechamentosFinanceiros.map(f=>({
      id:f.id||`fechamento-${f.competencia||uid()}`,competencia:f.competencia||"",
      dataInicio:f.dataInicio||"",dataFim:f.dataFim||"",status:f.status||"fechado",
      fechadoEm:f.fechadoEm||"",fechadoPorId:f.fechadoPorId||"",fechadoPor:f.fechadoPor||"",
      snapshot:f.snapshot||{},conference:f.conference||{},
    })):[],

    unidades: Array.isArray(d.unidades) && d.unidades.length
      ? d.unidades.map(u => ({
          id:    u.id    || uid(),
          sigla: u.sigla || "un",
          nome:  u.nome  || "",
        }))
      : UNIDADES_PADRAO.map(u => ({ id: uid(), sigla: u.sigla, nome: u.nome })),

    materiais: Array.isArray(d.materiais) ? d.materiais.map(x => ({
      id:         x.id        || uid(),
      codigo:     x.codigo    || "",        // SINAPI/ORSE ou interno
      descricao:  x.descricao || "",
      unidade:    x.unidade   || "un",
      categoria:  x.categoria || "outros",
      estoqueMin: Number(x.estoqueMin || 0),
      precoMedio: Number(x.precoMedio || 0), // referência p/ curva ABC
      fonteRef:   x.fonteRef   || "",
      referenciaId:x.referenciaId||"",
      dataBaseRef:x.dataBaseRef|| "",
      ufRef:      x.ufRef      || "",
      criadoVia:  x.criadoVia  || "",
      solicitacaoOrigemId:x.solicitacaoOrigemId||"",
      ativo:      x.ativo !== false,
      version:    Number(x.version||0),
      atualizadoEm:x.atualizadoEm||"",
      atualizadoPorId:x.atualizadoPorId||"",
      atualizadoPor:x.atualizadoPor||"",
    })) : [],

    // Saldo NÃO é armazenado: é derivado dos movimentos. Fonte única de
    // verdade, e todo saldo é auditável até a origem.
    movEstoque: Array.isArray(d.movEstoque) ? d.movEstoque.map(x => ({
      ...x,
      id:         x.id         || uid(),
      obraId:     x.obraId     || "",
      materialId: x.materialId || "",
      tipo:       x.tipo       || "entrada",  // entrada|consumo|perda|devolucao|ajuste
      qtd:        Number(x.qtd || 0),
      qtdCompra:  Number(x.qtdCompra || 0),
      unidadeCompra:x.unidadeCompra||"",
      unidadeRef: x.unidadeRef||"",
      fatorConversao:Number(x.fatorConversao||1),
      valorUnit:  Number(x.valorUnit || 0),
      data:       x.data       || "",
      descricao:  x.descricao  || "",
      // Rastreabilidade
      transacaoId: x.transacaoId || "",       // veio da Conciliação?
      servicoId:   x.servicoId   || "",       // baixado por qual serviço?
      orcItemId:   x.orcItemId   || "",       // linha orçamentária que originou o movimento
      etapa:       x.etapa       || "",
    })) : [],

    // Composições: "1 m de alvenaria consome 25 tijolos + 8kg cimento".
    // A base SINAPI que importamos é uma lista de PREÇOS - não traz os
    // coeficientes de composição. Então isto se cadastra uma vez, à mão,
    // e passa a baixar o estoque sozinho a cada serviço executado.
    composicoes: Array.isArray(d.composicoes) ? d.composicoes.map((x, composicaoIndex) => ({
      id:      x.id      || uid(),
      codigo:  codigosEstoque[composicaoIndex],
      nome:    x.nome    || "",
      unidade: x.unidade || "m2",
      itens:   Array.isArray(x.itens) ? x.itens.map(i => ({
        materialId: i.materialId || "",
        coef:       Number(i.coef || 0),      // consumo por 1 unidade do serviço
      })) : [],
    })) : [],
    composicoesEmpresa: Array.isArray(d.composicoesEmpresa) ? d.composicoesEmpresa.map((comp, composicaoIndex) => ({
      id:comp.id||uid(),codigo:codigosEmpresa[composicaoIndex],descricao:maiusculoOrcamento(comp.descricao||""),
      unidade:maiusculoOrcamento(comp.unidade||"UN"),origemFonte:maiusculoOrcamento(comp.origemFonte||"PRÓPRIA"),
      origemCodigo:maiusculoOrcamento(comp.origemCodigo||""),origemDataBase:comp.origemDataBase||"",origemUf:comp.origemUf||"",
      itens:Array.isArray(comp.itens)?comp.itens.map(item=>({
        id:item.id||uid(),fonte:maiusculoOrcamento(item.fonte||"SINAPI"),tipoItem:item.tipoItem==="COMPOSICAO"?"COMPOSICAO":"INSUMO",
        codigo:item.tipoItem==="COMPOSICAO"?codigoMigrado(item.codigo,"PRÓPRIA"):maiusculoOrcamento(item.codigo||""),descricao:maiusculoOrcamento(item.descricao||""),unidade:maiusculoOrcamento(item.unidade||"UN"),
        coeficiente:Number(item.coeficiente||0),precoUnit:Number(item.precoUnit||0),dataBase:item.dataBase||"",uf:item.uf||"",
      })):[],
    })) : [],

    caixaObra: Array.isArray(d.caixaObra) ? d.caixaObra.map(x => ({
      ...x,
      id:          x.id          || uid(),
      obraId:      x.obraId      || "",
      data:        x.data        || "",
      tipo:        x.tipo        || "aporte",
      categoria:   x.categoria   || "material",
      descricao:   x.descricao   || "",
      valor:       Number(x.valor || 0),
      comprovante: x.comprovante || "",
      pedidoId:    x.pedidoId    || "",
      pagamentoId: x.pagamentoId || "",
      conciliado:  !!x.conciliado,
      transacaoId: x.transacaoId || "",
      naturezaEntrada: x.naturezaEntrada || "",
      efeitoDRE: x.efeitoDRE || "",
      registradoPorId: x.registradoPorId || "",
      registradoPor: x.registradoPor || "",
      registradoEm: x.registradoEm || "",
      documentos:  Array.isArray(x.documentos)?x.documentos.filter(Boolean).map(a=>({...a,id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Comprovante",url:a.url||a.webUrl||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0)})) : [],
    })) : [],
    orcamentos: Array.isArray(d.orcamentos) ? d.orcamentos.map(o => ({
      id:          o.id          || uid(),
      obraId:      o.obraId      || "",
      nome:        o.nome        || "Orçamento sem nome",
      descricao:   o.descricao   || "",
      cliente:     o.cliente     || "",
      local:       o.local       || "",
      areaM2:      Number(o.areaM2 || 0),
      fonte:       o.fonte       || "SINAPI",
      dataBase:    o.dataBase    || "",
      uf:          o.uf          || "PE",
      referencias: Array.isArray(o.referencias) ? [...new Set(o.referencias.filter(Boolean).map(String))] : [],
      desonerado:  o.desonerado  !== false,
      bdi:         Number(o.bdi  ?? 23.25),
      // Memória de cálculo do BDI (Acórdão 2622/2013) - guardada para que o
      // orçamento consiga demonstrar como o BDI foi obtido, não só o número.
      bdiTipo:     o.bdiTipo || "edificios",
      bdiParams:   o.bdiParams ? {
        ac:       Number(o.bdiParams.ac       ?? 4.00),
        seguro:   Number(o.bdiParams.seguro   ?? 0.80),
        risco:    Number(o.bdiParams.risco    ?? 1.27),
        garantia: Number(o.bdiParams.garantia ?? 0),
        df:       Number(o.bdiParams.df       ?? 1.23),
        lucro:    Number(o.bdiParams.lucro    ?? 7.40),
        pis:      Number(o.bdiParams.pis      ?? 0.65),
        cofins:   Number(o.bdiParams.cofins   ?? 3.00),
        iss:      Number(o.bdiParams.iss      ?? 2.00),
        cprb:     Number(o.bdiParams.cprb     ?? 0),
      } : null,
      status:      o.status      || "rascunho",
      createdAt:   o.createdAt   || "",
      versionId: o.versionId || o.id || uid(), versionNumber:Number(o.versionNumber||1), revisionOf:o.revisionOf||"",
      versionStatus:["rascunho","aprovado","substituido"].includes(o.versionStatus)?o.versionStatus:(o.status==="aprovado"?"aprovado":"rascunho"),
      lockedAt:o.lockedAt||"", lockedById:o.lockedById||"", lockedBy:o.lockedBy||"", approvedAt:o.approvedAt||"", approvedById:o.approvedById||"", approvedBy:o.approvedBy||"",
      auditoriaChecklist: Array.isArray(o.auditoriaChecklist) ? o.auditoriaChecklist.map(item=>({
        id:item.id||uid(),titulo:item.titulo||"Item de auditoria",detalhe:item.detalhe||"",
        nivel:["critico","atencao","cotacao","escopo"].includes(item.nivel)?item.nivel:"atencao",
        status:["pendente","corrigido","ignorado"].includes(item.status)?item.status:"pendente",
        acaoSugerida:item.acaoSugerida||"",itemRelacionado:item.itemRelacionado||"",
        observacao:item.observacao||"",origem:item.origem||"sistema",ativo:item.ativo!==false,
        atualizadoEm:item.atualizadoEm||"",atualizadoPor:item.atualizadoPor||"",
      })) : [],
      etapas: Array.isArray(o.etapas) ? o.etapas.map(e => ({
        id:       e.id       || uid(),
        nome:     maiusculoOrcamento(e.nome || "Etapa"),
        parentId: e.parentId || "",   // "" = nível raiz; senão, id da etapa-mãe
      })) : [],
      itens:  Array.isArray(o.itens)  ? o.itens.map(it => ({
        id:         it.id         || uid(),
        etapaId:    it.etapaId    || "",
        // "item"   = composição com código, unidade, quantidade e preço
        // "titulo" = linha de texto puro (rótulo dentro da planilha, sem valor)
        tipo:       it.tipo === "titulo" ? "titulo" : "item",
        codigo:     codigoMigrado(it.codigo || "", it.fonte),
        fonte:      maiusculoOrcamento(it.fonte || "SINAPI"),
        descricao:  maiusculoOrcamento(it.descricao || ""),
        unidade:    maiusculoOrcamento(it.unidade || "UN"),
        quantidade: Number(it.quantidade || 0),
        precoUnit:  Number(it.precoUnit  || 0),
        // BDI proprio do item: "" = usa o BDI global do orcamento. Preenchido
        // so quando o usuario quer um BDI diferente nesta linha.
        bdi:        (it.bdi === "" || it.bdi == null) ? "" : Number(it.bdi),
        // precoRef guarda o preco que veio da base de referencia (SINAPI/ORSE
        // ou composicao propria). Se o usuario editar o precoUnit e ele passar
        // a divergir do precoRef, a linha destaca o preco - o orcamento saiu do
        // valor oficial da composicao. 0 = sem referencia (item avulso/externo).
        precoRef:   Number(it.precoRef || 0),
        composicao: composicaoSerializadaMigrada(it.composicao),
        ...(it.composicaoPropriaVersao?{composicaoPropriaVersao:it.composicaoPropriaVersao}:{}),
        codigoNaoEncontrado: !!it.codigoNaoEncontrado,
        baseData:   it.baseData   || o.dataBase || "",
        baseUf:     it.baseUf     || (it.fonte === "SINAPI" ? (o.uf || "PE") : ""),
        detailUrl:  it.detailUrl  || "",
      })) : [],
      composicoesProprias: Array.isArray(o.composicoesProprias) ? o.composicoesProprias.map(comp => ({
        id: comp.id || uid(), codigo:codigoMigrado(comp.codigo || "", "PRÓPRIA"),
        descricao:maiusculoOrcamento(comp.descricao || ""), unidade:maiusculoOrcamento(comp.unidade || "UN"),
        origemFonte:maiusculoOrcamento(comp.origemFonte||"PRÓPRIA"),origemCodigo:maiusculoOrcamento(comp.origemCodigo||""),
        origemDataBase:comp.origemDataBase||"",origemUf:comp.origemUf||"",
        itens:Array.isArray(comp.itens) ? comp.itens.map(item => ({
          id:item.id || uid(), fonte:maiusculoOrcamento(item.fonte || "SINAPI"),
          tipoItem:item.tipoItem === "COMPOSICAO" ? "COMPOSICAO" : "INSUMO",
          codigo:item.tipoItem==="COMPOSICAO"?codigoMigrado(item.codigo,"PRÓPRIA"):maiusculoOrcamento(item.codigo || ""), descricao:maiusculoOrcamento(item.descricao || ""),
          unidade:maiusculoOrcamento(item.unidade || "UN"), coeficiente:Number(item.coeficiente || 0),
          precoUnit:Number(item.precoUnit || 0), dataBase:item.dataBase || "", uf:item.uf || "",
        })) : [],
      })) : [],
    })) : [],
    // Baseline financeira/orçamentária por obra. Apenas uma baseline ativa por
    // finalidade pode alimentar planejamento, qualidade, medições e custos.
    budgetBaselines: Array.isArray(d.budgetBaselines) ? d.budgetBaselines.map(b=>({
      id:b.id||uid(),obraId:b.obraId||"",budgetId:b.budgetId||"",budgetVersionId:b.budgetVersionId||"",tipo:b.tipo||"controle",ativo:b.ativo!==false,
      approvedAt:b.approvedAt||"",approvedById:b.approvedById||"",approvedBy:b.approvedBy||"",replacedAt:b.replacedAt||"",replacedByBaselineId:b.replacedByBaselineId||"",
    })) : [],
    baseFavoritos: Array.isArray(d.baseFavoritos) ? d.baseFavoritos.map(item=>({
      ...item,codigo:codigoMigrado(item.codigo,item.fonte),composicao:composicaoSerializadaMigrada(item.composicao),
    })) : [],
    // Checklist de licenciamento na prefeitura, um por obra. itens guarda o
    // estado de cada documento; pre guarda os pre-requisitos marcados.
    licencas: Array.isArray(d.licencas) ? d.licencas.map(x => ({
      id:        x.id        || uid(),
      obraId:    x.obraId    || "",
      tipo:      x.tipo      || "simplificada",
      protocolo: x.protocolo || "",
      dataProtocolo: x.dataProtocolo || "",
      dataEmissao:   x.dataEmissao   || "",
      validade:  x.validade  || "",
      observacoes: x.observacoes || "",
      modoAprovacao: x.modoAprovacao || "nova",
      numeroAprovacao: x.numeroAprovacao || "",
      dataAprovacao: x.dataAprovacao || "",
      verificacao: (x.verificacao && typeof x.verificacao === "object") ? x.verificacao : {},
      pre:   (x.pre && typeof x.pre === "object") ? x.pre : {},
      itens: (x.itens && typeof x.itens === "object") ? Object.fromEntries(Object.entries(x.itens).map(([k,v])=>[k,{
        ...(v||{}), documentos:Array.isArray(v?.documentos)?v.documentos:[],
      }])) : {},
      createdAt: x.createdAt || new Date().toISOString(),
      updatedAt: x.updatedAt || "",
    })) : [],
    // COTAÇÕES DE MATERIAIS - histórico de pesquisa de preço por item (código).
    // Cada cotação registra o preço de um fornecedor numa data, para comparar
    // com a base de referência e disparar o alerta de "hora de pesquisar" por
    // curva ABC. É a memória de preços que o app não tinha.
    cotacoesMaterial: Array.isArray(d.cotacoesMaterial) ? d.cotacoesMaterial.map(c => ({
      id:          c.id          || uid(),
      codigo:      String(c.codigo || "").toUpperCase(),   // liga ao item do orçamento
      descricao:   c.descricao   || "",
      unidade:     c.unidade     || "UN",
      fornecedorId:c.fornecedorId|| "",
      fornecedorNome: c.fornecedorNome || "",
      preco:       Number(c.preco || 0),
      data:        c.data        || "",   // YYYY-MM-DD da cotação
      obs:         c.obs         || "",
    })) : [],
    // Categorias de despesa do DRE, editaveis pelo operador. Se vazio, o app
    // usa as padrao (OUTRAS_CATEGORIAS). Cada uma tem v (chave) e l (rotulo).
    categoriasDesp: Array.isArray(d.categoriasDesp) ? d.categoriasDesp.map(c => ({
      v: c.v || uid(), l: c.l || "Categoria", fixa: !!c.fixa,
    })) : [],
    // Planejamento de obra (Gantt). Um plano por obra. Cada tarefa aponta para
    // uma etapa do orcamento (etapaId) e dai herda o custo. Marcos sao pontos
    // no tempo sem duracao (ex.: "comprar porcelanato").
    planos: Array.isArray(d.planos) ? d.planos.map(p => ({
      id:      p.id      || uid(),
      obraId:  p.obraId  || "",
      budgetId: p.budgetId || "",
      budgetVersionId: p.budgetVersionId || "",
      inicio:  p.inicio  || "",   // data-ancora do plano (YYYY-MM-DD)
      // Calendario de trabalho. diasSemana: 0=dom..6=sab que sao trabalhados.
      // Default seg-sab (padrao de obra). feriados: datas ISO nao trabalhadas.
      diasSemana: Array.isArray(p.diasSemana) ? p.diasSemana : [1,2,3,4,5,6],
      pularFeriados: p.pularFeriados !== false,   // default: pula feriados
      usarFeriadosCadastrados: p.usarFeriadosCadastrados === true,
      feriados: Array.isArray(p.feriados) ? p.feriados.map(f => ({
        data: f.data || "", nome: f.nome || "Feriado",
      })).filter(f => f.data) : [],
      tarefas: Array.isArray(p.tarefas) ? p.tarefas.map(t => ({
        id:        t.id        || uid(),
        etapaId:   t.etapaId   || "",   // etapa do orcamento (vazio = tarefa avulsa)
        nome:      t.nome      || "Tarefa",
        inicio:    t.inicio    || "",   // YYYY-MM-DD
        fim:       t.fim       || "",   // YYYY-MM-DD
        progresso: Math.max(0, Math.min(100, Number(t.progresso || 0))),
        cor:       t.cor       || "",
        // Custo real lancado (para o fisico-financeiro: previsto x realizado).
        // Se 0, usamos o custo da etapa ponderado pelo progresso como estimativa.
        custoReal: Number(t.custoReal || 0),
        // Datas reais de execucao (opcional). Alimentam a linha "Realizado" sob
        // cada tarefa, para comparar o executado com o planejado.
        inicioReal: t.inicioReal || "",
        fimReal:    t.fimReal    || "",
        depende:   Array.isArray(t.depende) ? t.depende : [],  // ids de tarefas predecessoras
      })) : [],
      marcos: Array.isArray(p.marcos) ? p.marcos.map(m => ({
        id:     m.id     || uid(),
        nome:   m.nome   || "Marco",
        data:   m.data   || "",   // YYYY-MM-DD
        tipo:   m.tipo   || "geral",  // geral | compra | entrega | vistoria | pagamento
        feito:  !!m.feito,
        nota:   m.nota   || "",
      })) : [],
      // Linha de base (baseline): fotografia do cronograma no momento em que foi
      // aprovado. Guarda início/fim/custo planejados de cada tarefa por id, para
      // comparar o planejado ORIGINAL com o que está acontecendo agora. Sem
      // baseline, "atraso" não tem contra o quê medir. `baselineData` marca
      // quando foi tirada.
      baseline: Array.isArray(p.baseline) ? p.baseline.map(b => ({
        tarefaId: b.tarefaId || "", nome: b.nome || "",
        inicio: b.inicio || "", fim: b.fim || "", custo: Number(b.custo || 0),
      })).filter(b => b.tarefaId) : [],
      baselineData: p.baselineData || "",
    })) : [],
    // Conferencias tecnicas. Cada vistoria pertence a uma obra e suas
    // pendencias apontam para itens reais do orcamento dessa obra.
    conferencias: Array.isArray(d.conferencias) ? d.conferencias.map((c, conferenciaIndex) => ({
      id: c.id || uid(),
      obraId: c.obraId || "",
      data: c.data || "",
      codigo: Number(c.codigo || conferenciaIndex + 1),
      responsavelId: c.responsavelId || "",
      responsavel: c.responsavel || "",
      status: ["concluida","cancelada"].includes(c.status) ? c.status : "em_andamento",
      notaGeral: Math.max(0, Math.min(10, Number(c.notaGeral || 0))),
      observacoesGerais: c.observacoesGerais || "",
      pendencias: Array.isArray(c.pendencias) ? c.pendencias.map(p => ({
        id: p.id || uid(),
        itemOrcamentoId: p.itemOrcamentoId || "",
        etapaId: p.etapaId || "",
        descricao: p.descricao || "",
        categoria: ["patologia","inconformidade","pendencia"].includes(p.categoria) ? p.categoria : "pendencia",
        impacto: ["baixo","medio","alto","critico"].includes(p.impacto) ? p.impacto : "medio",
        responsavelAjusteId: p.responsavelAjusteId || "",
        responsavelAjusteNome: p.responsavelAjusteNome || "",
        ajusteNecessario: p.ajusteNecessario || "",
        prazo: p.prazo || "",
        status: ["resolvida","cancelada","aguardando_validacao"].includes(p.status)?p.status:(p.fotos||[]).some(f=>f.tipo==="ajuste")?"aguardando_validacao":["aberta","em_ajuste"].includes(p.status)?p.status:"aberta",
        fotos: Array.isArray(p.fotos) ? p.fotos.map(f => ({
          id: f.id || uid(), url: f.url || "", legenda: f.legenda || "", path: f.path || "",
          tipo: f.tipo === "ajuste" ? "ajuste" : "registro",
          enviadoPorId: f.enviadoPorId || "", enviadoPor: f.enviadoPor || "", criadoEm: f.criadoEm || "",
          anotada: !!f.anotada, originalFotoId: f.originalFotoId || "",
          anotadoPorId: f.anotadoPorId || "", anotadoPor: f.anotadoPor || "", anotadoEm: f.anotadoEm || "",
        })).filter(f => f.url) : [],
        validacaoStatus: ["conforme","nao_conforme"].includes(p.validacaoStatus) ? p.validacaoStatus : "",
        validacaoObservacao: p.validacaoObservacao || "",
        validadoPorId: p.validadoPorId || "",
        validadoPor: p.validadoPor || "",
        validadoEm: p.validadoEm || "",
        validacoes: Array.isArray(p.validacoes) ? p.validacoes.map(v => ({
          id: v.id || uid(), resultado: v.resultado === "conforme" ? "conforme" : "nao_conforme",
          observacao: v.observacao || "", vistoriadorId: v.vistoriadorId || "",
          vistoriador: v.vistoriador || "", criadoEm: v.criadoEm || "",
        })) : [],
        criadoPorId: p.criadoPorId || "",
        criadoPor: p.criadoPor || "",
        criadoEm: p.criadoEm || "",
        resolvidoEm: p.resolvidoEm || "",
      })) : [],
      criadoEm: c.criadoEm || "",
      atualizadoEm: c.atualizadoEm || "",
      concluidoEm: c.concluidoEm || "",
    })) : [],
    qualidadeRegistros:Array.isArray(d.qualidadeRegistros)?d.qualidadeRegistros.map((q,index)=>({
      id:q.id||uid(),obraId:q.obraId||"",tipo:q.tipo==="fvm"?"fvm":"fvs",codigo:q.codigo||`QLD-${String(index+1).padStart(4,"0")}`,
      etapaId:q.etapaId||"",itemOrcamentoId:q.itemOrcamentoId||"",materialId:q.materialId||"",titulo:q.titulo||"",local:q.local||"",lote:q.lote||"",fornecedor:q.fornecedor||"",notaFiscal:q.notaFiscal||"",normaProjeto:q.normaProjeto||"",
      responsavelId:q.responsavelId||"",responsavel:q.responsavel||"",inspetorId:q.inspetorId||"",inspetor:q.inspetor||"",status:["planejada","em_inspecao","aprovada","reprovada","liberada_concessao"].includes(q.status)?q.status:"planejada",
      itens:Array.isArray(q.itens)?q.itens.map(i=>({id:i.id||uid(),criterio:i.criterio||"",metodo:i.metodo||"Visual",tolerancia:i.tolerancia||"Conforme projeto/especificação",status:["pendente","conforme","nao_conforme","nao_aplicavel"].includes(i.status)?i.status:"pendente",observacao:i.observacao||"",responsavelId:i.responsavelId||"",responsavel:i.responsavel||"",verificadoEm:i.verificadoEm||""})):[],
      evidencias:Array.isArray(q.evidencias)?q.evidencias.map(e=>({url:e.url||"",nome:e.nome||"",legenda:e.legenda||"",criadoEm:e.criadoEm||"",responsavel:e.responsavel||""})).filter(e=>e.url):[],
      naoConformidade:q.naoConformidade?{descricao:q.naoConformidade.descricao||"",disposicao:q.naoConformidade.disposicao||"",acao:q.naoConformidade.acao||"",responsavelId:q.naoConformidade.responsavelId||"",responsavel:q.naoConformidade.responsavel||"",prazo:q.naoConformidade.prazo||"",status:q.naoConformidade.status||"aberta",verificacaoEficacia:q.naoConformidade.verificacaoEficacia||"",encerradoEm:q.naoConformidade.encerradoEm||""}:null,
      criadoEm:q.criadoEm||"",atualizadoEm:q.atualizadoEm||"",concluidoEm:q.concluidoEm||"",
    })):[],
    // Diario de obra (RDO). Um registro por dia/obra. As fotos guardam so a
    // URL (o arquivo vive no Storage). Os servicos executados apontam para
    // tarefas do planejamento e alimentam a medicao de evolucao.
    rdos: Array.isArray(d.rdos) ? d.rdos.map((r, rdoIndex) => ({
      id:     r.id     || uid(),
      obraId: r.obraId || "",
      data:   r.data   || "",   // YYYY-MM-DD
      codigo: Number(r.codigo || rdoIndex + 1),
      productionVersion:r.productionVersion===1?1:undefined,
      version:Number(r.version||0),operationalHistory:Array.isArray(r.operationalHistory)?r.operationalHistory:[],
      createdAt:r.createdAt||r.criadoEm||'',updatedAt:r.updatedAt||r.atualizadoEm||'',
      motivoCancelamento:r.motivoCancelamento||'',canceladoEm:r.canceladoEm||'',canceladoPor:r.canceladoPor||'',canceladoPorId:r.canceladoPorId||'',
      reabertoEm:r.reabertoEm||'',reabertoPor:r.reabertoPor||'',reabertoPorId:r.reabertoPorId||'',motivoReabertura:r.motivoReabertura||'',

      status: r.status || "preparacao", // preparacao | concluido | cancelado
      praticabilidade: r.praticabilidade || "praticavel",
      periodos: Array.isArray(r.periodos) ? r.periodos : ["manha","tarde"],
      horarioInicio: r.horarioInicio || "",
      horarioFim: r.horarioFim || "",
      descricao: r.descricao || "",
      pendencias: r.pendencias || "",
      comentarios: r.comentarios || "",
      clima:  {
        manha: r.clima?.manha || "",   // vazio = não informado
        tarde: r.clima?.tarde || "",
        noite: r.clima?.noite || "",
      },
      // Servicos executados hoje. Cada um aponta para uma tarefa do plano
      // (tarefaId) e registra o AVANCO do dia em % (progressoDia) ou o
      // progresso acumulado total (progressoAte). Guardamos os dois para a
      // medicao poder somar dias trabalhados.
      servicos: Array.isArray(r.servicos) ? r.servicos.map(s => ({
        budgetQuantity:s.budgetQuantity??"",budgetId:s.budgetId||"",budgetItemId:s.budgetItemId||"",unidade:s.unidade||"",quantidadeDia:s.quantidadeDia??"",horasPorPessoa:s.horasPorPessoa&&typeof s.horasPorPessoa==="object"?s.horasPorPessoa:{},
        tarefaId:     s.tarefaId     || "",
        etapaId:      s.etapaId      || "",
        descricao:    s.descricao    || "",
        progressoAte: Math.max(0, Math.min(100, Number(s.progressoAte || 0))),
        // Quem executou este serviço hoje: funcionários próprios e/ou
        // terceirizados. Liga o serviço à mão de obra que o tocou, fechando o
        // elo diário ↔ planejamento ↔ contrato de terceiro.
        equipe:       Array.isArray(s.equipe) ? s.equipe.filter(Boolean) : [],       // ids de employees
        tercIds:      Array.isArray(s.tercIds) ? s.tercIds.filter(Boolean) : [],     // ids de terceirizados
        obs:          s.obs          || "",
      })) : [],
      // Terceirizados presentes no dia (independe de terem serviço lançado).
      // Espelha o ponto próprio: registra quem esteve na obra, para o histórico
      // e para o custo. status: presente | meio | falta.
      terceirizados: Array.isArray(r.terceirizados) ? r.terceirizados.map(t => ({
        tercId: t.tercId || "", status: t.status || "presente", etapaId: t.etapaId || "",
      })).filter(t => t.tercId) : [],
      // Mao de obra do dia. Pode vir do ponto (presencas) ou ser digitada
      // por funcao (efetivo), como manda a boa pratica de RDO.
      efetivo: Array.isArray(r.efetivo) ? r.efetivo.map(e => ({
        funcao: e.funcao || "", quantidade: Number(e.quantidade || 0),
      })) : [],
      // Presencas lancadas direto no diario (integra o ponto sem trocar de aba).
      presencas: Array.isArray(r.presencas) ? r.presencas.map(p => ({
        empId: p.empId || "", status: p.status || "presente",  // presente | meio | falta
      })) : [],
      // Equipamentos no diário. `equipId` liga ao cadastro (quando escolhido da
      // lista); `nome` continua aceito para itens digitados livremente (compat).
      equipamentos: Array.isArray(r.equipamentos) ? r.equipamentos.map(eq => ({
        equipId: eq.equipId || "",
        nome: eq.nome || "", quantidade: Number(eq.quantidade || 1),
        horas: Number(eq.horas || 0),          // horas trabalhadas no dia (opcional)
      })) : [],
      ocorrencias: r.ocorrencias || "",
      reflexaoIA: r.reflexaoIA && typeof r.reflexaoIA === "object" ? {
        texto:r.reflexaoIA.texto||"",geradoEm:r.reflexaoIA.geradoEm||"",
        geradoPor:r.reflexaoIA.geradoPor||"",fotosAnalisadas:Number(r.reflexaoIA.fotosAnalisadas||0),
        analise:r.reflexaoIA.analise&&typeof r.reflexaoIA.analise==="object"?r.reflexaoIA.analise:null,
      } : (r.reflexaoIA ? {texto:String(r.reflexaoIA),geradoEm:"",geradoPor:"",fotosAnalisadas:0} : null),
      transcricaoVoz:r.transcricaoVoz||"",
      audios:Array.isArray(r.audios)?r.audios.map(a=>({id:a.id||uid(),nome:a.nome||"Áudio do diário",url:a.url||"",path:a.path||"",duracao:Number(a.duracao||0),criadoEm:a.criadoEm||""})).filter(a=>a.url):[],
      revisaoEngenheiro:r.revisaoEngenheiro&&typeof r.revisaoEngenheiro==="object"?{aprovado:!!r.revisaoEngenheiro.aprovado,engenheiroId:r.revisaoEngenheiro.engenheiroId||"",engenheiro:r.revisaoEngenheiro.engenheiro||"",revisadoEm:r.revisaoEngenheiro.revisadoEm||"",observacao:r.revisaoEngenheiro.observacao||""}:{aprovado:false,engenheiroId:"",engenheiro:"",revisadoEm:"",observacao:""},
      fotos: Array.isArray(r.fotos) ? r.fotos.map(f => ({
        url: f.url || "", legenda: f.legenda || "", path: f.path || "",
      })).filter(f => f.url) : [],
      responsavel: r.responsavel || "",
      responsavelId:r.responsavelId || (d.usuarios||[]).find(u=>u.role==="engenheiro"&&u.nome===r.responsavel)?.id || "",
      registradoPorId:r.registradoPorId|| "",
      registradoPor:r.registradoPor || "",
      criadoEm:    r.criadoEm    || "",
      atualizadoEm:r.atualizadoEm|| "",
      concluidoEm: r.concluidoEm || "",
      anexos: Array.isArray(r.anexos) ? r.anexos : [],
    })) : [],
    usuarios: Array.isArray(d.usuarios) ? d.usuarios.map(u => ({
      id:       u.id       || uid(),
      nome:     u.nome     || "",
      pin:      u.pin      || "",   // SHA-256 hex do PIN
      role:     u.role     || "engenheiro",
      // Migração: a gestão geral do ponto voltou a fazer parte da Folha/RH.
      // Usuários existentes recebem a nova tela sem perder suas permissões atuais.
      accessTabs:Array.isArray(u.accessTabs)?[...new Set([
        ...u.accessTabs,
        ...((u.role==="rh")?["ponto","ponto_geral","folha"]:(u.role==="financeiro")?["ponto_geral","folha"]:[]),
        ...((["engenheiro","engenheiro_auditor"].includes(u.role))?["conferencia"]:[]),
      ])].filter(tab=>u.role!=="engenheiro_auditor"||!["ponto","ponto_geral"].includes(tab)):null,
      email:    u.email    || "",
      ...(Array.isArray(u.d4ActionRestrictions)?{d4ActionRestrictions:u.d4ActionRestrictions}:{}),
      maxDesconto:Number(u.maxDesconto ?? 10),
      obraId:   u.obraId   || "",   // restringe a uma obra (opcional)
      active:   u.active   !== false,
      createdAt:u.createdAt|| "",
    })) : [],
    attendanceLocks: d.attendanceLocks || {},
    quinzenasArquivadas: d.quinzenasArquivadas || {},
    unlockRequests: Array.isArray(d.unlockRequests) ? d.unlockRequests : [],
    dailyCheckDate: d.dailyCheckDate || "",
    changeLog: Array.isArray(d.changeLog) ? d.changeLog : [],
    qualidadeDados: Array.isArray(d.qualidadeDados) ? d.qualidadeDados : [],
    eventosEmpresa: Array.isArray(d.eventosEmpresa) ? d.eventosEmpresa.map(x => ({
      ...x,
      id: x.id || uid(), titulo: x.titulo || "", data: x.data || "",
      tipo: x.tipo || "outro", descricao: x.descricao || "",
      criadoPorId: x.criadoPorId || "", criadoPor: x.criadoPor || "",
      criadoEm: x.criadoEm || new Date().toISOString(),
    })) : [],
  };
  return finalizeNormalizedData(d, normalized);
};


// Seta (chevron) que gira ao abrir. Tambem SVG.


function BrandMark({ compact = false, dark = false, signature = true }) {
  const {theme} = useTheme();
  const platformDark = dark && theme === "plataforma";
  dark = dark && (theme === "marcell" || platformDark);
  return <div className="arcd-brand-mark" style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-3)",minWidth:0}}>
    <img src={platformDark?"/brand/marcell/monogram-branco.svg":dark?BRAND.monogramOnDark:BRAND.monogram} alt="MRC" width={compact?34:46} style={{height:"auto",flexShrink:0}}/>
    {!compact&&<div className="arcd-brand-word"><p style={{fontFamily:"var(--arcd-font-sans)",color:dark?"var(--arcd-text-inverse)":"var(--arcd-text-primary)",fontSize:"var(--arcd-type-card-title)",fontWeight:600,letterSpacing:".13em",lineHeight:1.2}}>MARCELL</p>{signature&&<p style={{fontSize:"var(--arcd-type-caption)",color:dark?"var(--arcd-text-secondary)":"var(--arcd-text-secondary)",lineHeight:1.5}}>Engenharia e construção</p>}</div>}
  </div>;
}

function Toast({ toast }) {
  const [noticeTarget, setNoticeTarget] = useState(null);
  useLayoutEffect(() => {
    const syncTarget = () => setNoticeTarget([...document.querySelectorAll(".arcd-modal-notice")].at(-1) || null);
    syncTarget();
    const observer = new MutationObserver(syncTarget);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  if (!toast) return null;
  const color = toast.type==="error"?C.red:toast.type==="warn"?C.orange:C.green;
  const notice = (
    <div className={`no-print arcd-toast${noticeTarget ? " arcd-toast--inline" : ""}`}  role={toast.type==="error" ? "alert" : "status"} aria-live={toast.type==="error" ? "assertive" : "polite"} style={{
      position:"fixed", left:"50%", bottom:20,
      transform:"translateX(-50%)", zIndex:1200,
      maxWidth:"calc(100vw - 28px)",
      background:"var(--arcd-surface-page)",
      border:`var(--arcd-border-width) solid ${color}`,
      borderLeft:`var(--arcd-border-width) solid ${color}`,
      color:"var(--arcd-text-primary)", padding:"var(--arcd-space-2) var(--arcd-space-3)",
      boxShadow:"none",
      fontSize:"var(--arcd-type-label)", fontWeight:600, borderRadius:"var(--arcd-box-radius)",
      fontFamily:FONT_DISPLAY,
    }}>
      {toast.msg}
    </div>
  );
  return noticeTarget ? createPortal(notice, noticeTarget) : notice;
}
export { calcProjecaoContratoObra };

const {
  calcAlertas,
  calcResumoExecutivo,
} = createExecutiveSummaryEngine({
  calcDREObra,
  calcDREConsolidado,
  today,
  colors:C,
});

// extraCosts é opcional (default = tudo zero) para não quebrar quem ainda
// chama calcObraRevenue só com laborCost - só passa a mudar o resultado de
// admin_only/fixed_labor_admin quem efetivamente informar os custos extras.
// Regra de negócio (fechamento por administração):
//   - "admin_only" (obra fechada só por administração): por padrão, a receita
//     prevista é o percentual de admin sobre TODOS os custos gastos no
//     período (MO, benefícios, materiais - inclui compras via pedidos -,
//     terceirizados, equipamentos, rescisões).
//   - "fixed_labor_admin" (misto: mão de obra fixa + administração): a MO já
//     está coberta pelo valor fixo do contrato, então por padrão o percentual
//     de admin incide só sobre MATERIAIS e TERCEIRIZADOS gastos no período.
// Cada obra pode sobrescrever essa base padrão via adminBaseMateriais /
// adminBaseMaoDeObra / adminBaseTerceirizados (booleans em obra), ligando ou
// desligando cada categoria - ex.: um contrato admin_only que não deve cobrar
// administração sobre mão de obra própria.
// IMPORTANTE: quem chama esta função com outrasTotal deve excluir daí a
// parcela de materiais já contabilizada em materialCost pelo ledger, senão o
// valor é somado em dobro na base de admin_only.
const calcObraRevenue = calculateContractProjection;

//
// DASHBOARD - redesenhado
//

const dreMargin=(base,value)=>base>0&&Number.isFinite(value)?pct1(value):"Não aplicável";
const pct0=v=>`${new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0}).format(Number(v)||0)}%`;
function KpiCard({label,value,detail,icon,color=C.blue,onClick,animate=true}){
  const displayValue=useCountUp(animate?value:null);
  const Comp=onClick?"button":"div";
  return <Comp type={onClick?"button":undefined} onClick={onClick} className="dashboard-kpi" data-tone={semanticToneFromLegacyColor(color)} data-interactive={Boolean(onClick)}>
    <div className="dashboard-kpi__head">
      <span className="dashboard-kpi__label">{label}</span>
      <span className="dashboard-kpi__icon"><Ic n={icon} s={13}/></span>
    </div>
    <p className="dashboard-kpi__value">{animate?displayValue:value}</p>
    {detail&&<p className="dashboard-kpi__detail">{detail}</p>}
  </Comp>;
}


function DashboardTechHero({currentUser,ultimaSync,onBuscar,onAtualizar,buscaObras,clima,saveState=SAVE_QUEUE_STATE.IDLE}){
  const agora=new Date(),nome=(currentUser?.nome||"operador").trim().split(/\s+/)[0];
  const saudacao=agora.getHours()<12?"Bom dia":agora.getHours()<18?"Boa tarde":"Boa noite";
  const syncLabel={
    [SAVE_QUEUE_STATE.IDLE]:ultimaSync?`Atualizado às ${ultimaSync.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`:"Atualizado agora",
    [SAVE_QUEUE_STATE.SAVING]:"Salvando alterações",
    [SAVE_QUEUE_STATE.RETRY_SCHEDULED]:"Nova tentativa agendada",
    [SAVE_QUEUE_STATE.OFFLINE]:"Alterações aguardando conexão",
    [SAVE_QUEUE_STATE.CONFLICT]:"Conflito aguardando resolução",
    [SAVE_QUEUE_STATE.FAILED]:"Alterações não sincronizadas",
  }[saveState];
  return <PageHeader className="workspace-header dashboard-tech-hero" title="Visão gerencial"
    description={<>{saudacao}, {nome}. <time dateTime={today()}>{agora.toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long"})}</time></>}
    secondaryActions={<>{buscaObras&&<Button type="button" variant="secondary" onClick={()=>document.getElementById(WORK_SCORE_SEARCH_ID)?.focus()}>Buscar obra no placar</Button>}
    {onBuscar&&<Button variant="outline" size="icon" aria-label="Buscar no sistema" onClick={onBuscar}><Search/></Button>}
    {onAtualizar&&<Button variant="outline" size="icon" aria-label="Atualizar" onClick={onAtualizar}><RefreshCw/></Button>}</>}>
    <div className="dashboard-context"><span role="status">{syncLabel}</span>
      {clima&&<span>Caruaru: {clima.temperatura} °C · vento {clima.vento} km/h</span>}
    </div>
  </PageHeader>;
}

function dashboardHasWorkSearch(data,currentUser,tabs){
  return tabs.some(tab=>["obras","ponto","ponto_geral","rdo"].includes(tab))&&dashboardActiveWorks(data,currentUser?.obraId).length>0;
}

function abrirPendenciaDashboard(onTab,item){
  if(!item.obraId)return onTab(item.tab);
  setWorkContextObra(item.obraId);
  return onTab(item.tab,item.tab==="obras"?item.obraId:"",{scope:{obraId:item.obraId}});
}

function FilaOperador({fila,onTab}){
  const [filtro,setFiltro]=useState("todas");
  const setores=[...new Set(fila.map(x=>x.setor))];
  const setorAtivo=setores.includes(filtro)?filtro:"todas";
  const lista=setorAtivo==="todas"?fila:fila.filter(x=>x.setor===setorAtivo);
  return <section id="dashboard-missoes" tabIndex={-1} className="dashboard-mission-queue" style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:"none"}}>
    <div className="dashboard-actions-header" style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
      <div><h3 style={{...TYPO.h3,marginTop:"var(--arcd-space-half)"}}>Principais pendências</h3></div>
      {setores.length>1&&<div className="dashboard-queue-filters" role="group" aria-label="Filtrar pendências por área">{["todas",...setores].map(setor=><Button key={setor} type="button" variant={setorAtivo===setor?"secondary":"ghost"} size="sm" onClick={()=>setFiltro(setor)} aria-pressed={setorAtivo===setor}>{setor==="todas"?"Todas":setor}</Button>)}</div>}
    </div>
    {!lista.length
      ? <div style={{padding:"var(--arcd-space-6)",textAlign:"center",color:C.green,fontSize:"var(--arcd-type-label)"}}><Ic n="check" color={C.green}/> Nenhuma pendência no seu escopo.</div>
      : <div className="dashboard-mission-rows" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))"}}>{lista.map((m,i)=>{const cor=m.severidade===3?C.red:C.muted;return <button key={m.id} onClick={()=>onTab(m.tab)} style={{"--row-i":i,display:"grid",gridTemplateColumns:"38px minmax(0,1fr) auto",alignItems:"center",gap:"var(--arcd-space-2)",textAlign:"left",border:0,borderRight:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,background:"transparent",padding:"var(--arcd-space-3) var(--arcd-space-4)",cursor:"pointer",color:"var(--arcd-text-primary)"}}><span className="dashboard-mission-icon" style={{width:36,height:36,borderRadius:"var(--arcd-box-radius)",display:"grid",placeItems:"center",background:`${cor}12`,border:`var(--arcd-border-width) solid ${cor}35`,color:cor}}><Ic n={m.icon} s={15} color={C.muted}/></span><span style={{minWidth:0}}><b style={{display:"block",fontSize:"var(--arcd-type-label)",fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{m.titulo}</b><small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{m.detalhe}</small></span><span className="dashboard-mission-count" style={{minWidth:27,height:27,borderRadius:"var(--arcd-box-radius)",display:"grid",placeItems:"center",fontSize:"var(--arcd-type-label)",fontWeight:600,color:cor,background:`${cor}12`}}>{m.quantidade}</span></button>;})}</div>}
  </section>;
}

// Lista de notícias genérica (setor nacional ou regional CBIC/Sinduscon-PE):
// contexto de mercado direto na primeira tela, sem exigir que o operador vá
// buscar em outro lugar.
function NoticiasSetor({carregando,noticias,titulo="Notícias do setor",subtitulo="Construção civil e engenharia"}){
  if(!carregando&&!noticias.length)return null;
  return <section className="dashboard-news" style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:"none"}}>
    <div className="dashboard-news-header" style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
      <Ic n="fileText" s={14} color={C.yellowD}/>
      <h3 style={TYPO.h4}>{titulo}</h3>
      <span style={TYPO.small}>{subtitulo}</span>
    </div>
    {carregando
      ? <div style={{padding:"var(--arcd-space-1) 0"}}>{[0,1,2].map(i=>(
          <div key={i} className="dashboard-news-skeleton" style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",borderTop:i?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none"}}>
            <div style={{height:11,width:`${70-i*12}%`,borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-muted)"}}/>
          </div>
        ))}</div>
      : <div>{noticias.map((n,i)=>(
          <a key={n.link||i} href={n.link} target="_blank" rel="noopener noreferrer"
             className="dashboard-news-row" style={{"--row-i":i,display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-3) var(--arcd-space-4)",borderTop:i?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none",textDecoration:"none",color:"var(--arcd-text-primary)"}}>
            <span style={{minWidth:0,flex:1}}>
              <span style={{display:"block",fontSize:"var(--arcd-type-body)",fontWeight:600,lineHeight:1.4}}>{n.titulo}</span>
              {n.fonte&&<small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{n.fonte}</small>}
            </span>
            <span style={{fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-secondary)",flexShrink:0}}>›</span>
          </a>
        ))}</div>}
  </section>;
}


const TIPO_EVENTO_EMPRESA={
  aniversario:{l:"Aniversário",c:C.purple}, reuniao:{l:"Reunião",c:C.blue},
  feriado:{l:"Feriado",c:C.orange}, outro:{l:"Outro",c:C.muted},
};

// Calendário compartilhado, visível para toda a empresa independente do
// papel do usuário (aniversários, reuniões gerais, feriados, avisos). Não usa
// o motor de comandos: é um cadastro leve, sem impacto financeiro ou de
// auditoria, salvo pelo caminho simples de seção (como leads/clientes).
function CalendarioEmpresa({data,update,showToast,currentUser}){
  const {isDesktop}=useBreakpoint();
  const [mesOffset,setMesOffset]=useState(0);
  const [diaSelecionado,setDiaSelecionado]=useState("");
  const [eventoForm,setEventoForm]=useState(null);
  const eventSaveLock=useRef(false);
  const eventos=data.eventosEmpresa||[];

  const salvarEvento=async()=>{
    if(eventSaveLock.current)return;
    const f=eventoForm;
    if(!String(f.titulo||"").trim()){showToast("Informe o título do evento.","error");return;}
    if(!f.data){showToast("Informe a data do evento.","error");return;}
    const agora=new Date().toISOString();
    const registro={
      id:f.id||uid(),titulo:String(f.titulo).trim(),data:f.data,tipo:f.tipo||"outro",
      descricao:String(f.descricao||"").trim(),
      criadoPorId:f.criadoPorId||currentUser?.id||"",criadoPor:f.criadoPor||currentUser?.nome||"",
      criadoEm:f.criadoEm||agora,
    };
    const lista=eventos.some(e=>e.id===registro.id)?eventos.map(e=>e.id===registro.id?registro:e):[...eventos,registro];
    eventSaveLock.current=true;
    setEventoForm(previous=>previous?{...previous,id:registro.id}:previous);
    try{
    const result=await update({...data,eventosEmpresa:lista});
    if(result&&result.ok===false){showToast(result.reason||"Não foi possível salvar o evento.",result.deferred?"info":"error");return;}
    setEventoForm(null);
    showToast(f.id?"Evento atualizado.":"Evento cadastrado.");
    }finally{eventSaveLock.current=false;}
  };

  const excluirEvento=async evento=>{
    if(!window.confirm(`Excluir o evento "${evento.titulo}"?`))return;
    const result=await update({...data,eventosEmpresa:eventos.filter(e=>e.id!==evento.id)});
    if(result&&result.ok===false){showToast("Não foi possível excluir o evento.","error");return;}
    showToast("Evento excluído.");
  };

  const calRef=new Date();calRef.setDate(1);calRef.setMonth(calRef.getMonth()+mesOffset);
  const ano=calRef.getFullYear(),mesIdx=calRef.getMonth();
  const diasNoMes=new Date(ano,mesIdx+1,0).getDate();
  const primeiroDiaSemana=new Date(ano,mesIdx,1).getDay();
  const eventosPorDia={};
  eventos.forEach(e=>{if(!e.data)return;(eventosPorDia[e.data]=eventosPorDia[e.data]||[]).push(e);});
  const celulas=[...Array(primeiroDiaSemana).fill(null),...Array.from({length:diasNoMes},(_,i)=>{
    const dia=`${ano}-${String(mesIdx+1).padStart(2,"0")}-${String(i+1).padStart(2,"0")}`;
    return {dia,numero:i+1,eventos:eventosPorDia[dia]||[]};
  })];
  const proximos=eventos.filter(e=>e.data>=today()).sort((a,b)=>a.data.localeCompare(b.data)).slice(0,8);

  return <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",boxShadow:"none",padding:"var(--arcd-space-4)"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"var(--arcd-space-3)",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
      <h3 style={TYPO.h3}>Calendário da empresa</h3>
      <Btn size="sm" onClick={()=>setEventoForm({id:"",titulo:"",data:diaSelecionado||today(),tipo:"outro",descricao:""})}><Ic n="plus"/> Novo evento</Btn>
    </div>
    <div style={{display:"grid",gridTemplateColumns:isDesktop?"minmax(0,1fr) 220px":"1fr",gap:"var(--arcd-space-4)"}}>
      <div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"var(--arcd-space-2)"}}>
          <button type="button" aria-label="Mês anterior" onClick={()=>setMesOffset(m=>m-1)} style={{background:"transparent",border:0,cursor:"pointer",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-control)",padding:"var(--arcd-space-half) var(--arcd-space-2)",minWidth:44,minHeight:44}}>‹</button>
          <b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>{(s=>s.charAt(0).toUpperCase()+s.slice(1))(calRef.toLocaleDateString("pt-BR",{month:"long",year:"numeric"}))}</b>
          <button type="button" aria-label="Próximo mês" onClick={()=>setMesOffset(m=>m+1)} style={{background:"transparent",border:0,cursor:"pointer",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-control)",padding:"var(--arcd-space-half) var(--arcd-space-2)",minWidth:44,minHeight:44}}>›</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:"var(--arcd-space-half)",marginBottom:"var(--arcd-space-1)"}}>
          {["D","S","T","Q","Q","S","S"].map((d,i)=><span key={i} style={{textAlign:"center",fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>{d}</span>)}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:"var(--arcd-space-half)"}}>
          {celulas.map((c,i)=>c?(
            <button key={c.dia} onClick={()=>setDiaSelecionado(v=>v===c.dia?"":c.dia)}
              style={{minHeight:52,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-start",gap:"var(--arcd-space-half)",padding:"var(--arcd-space-1) var(--arcd-space-half)",
                border:`var(--arcd-border-width) solid ${diaSelecionado===c.dia?C.blue:C.border}`,borderRadius:"var(--arcd-radius-control)",
                background:diaSelecionado===c.dia?`${C.blue}14`:c.dia===today()?`${C.yellowD}10`:"transparent",cursor:"pointer"}}>
              <span style={{fontSize:"var(--arcd-type-label)",fontWeight:diaSelecionado===c.dia?600:600,color:diaSelecionado===c.dia?C.blue:"var(--arcd-text-primary)"}}>{c.numero}</span>
              <div style={{display:"flex",gap:"var(--arcd-space-half)",flexWrap:"wrap",justifyContent:"center"}}>
                {c.eventos.slice(0,3).map(e=><span key={e.id} title={e.titulo} style={{width:5,height:5,borderRadius:"var(--arcd-radius-pill)",background:(TIPO_EVENTO_EMPRESA[e.tipo]||TIPO_EVENTO_EMPRESA.outro).c}}/>)}
              </div>
            </button>
          ):<div key={`vazio-${i}`}/>)}
        </div>
        {diaSelecionado&&<div style={{marginTop:"var(--arcd-space-2)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{fmtDate(diaSelecionado)}</p>
            <button onClick={()=>setDiaSelecionado("")} style={{background:"transparent",border:0,color:C.blue,fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>Fechar</button>
          </div>
          {(eventosPorDia[diaSelecionado]||[]).map(e=><div key={e.id} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"center",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-2)"}}>
            <div style={{minWidth:0}}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{e.titulo}</p>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>{(TIPO_EVENTO_EMPRESA[e.tipo]||TIPO_EVENTO_EMPRESA.outro).l}{e.descricao?` · ${e.descricao}`:""}</p>
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-1)",flexShrink:0}}>
              <button onClick={()=>setEventoForm({...e})} style={{background:"transparent",border:0,color:C.blue,fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>Editar</button>
              <button onClick={()=>excluirEvento(e)} style={{background:"transparent",border:0,color:C.red,fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>Excluir</button>
            </div>
          </div>)}
          {!(eventosPorDia[diaSelecionado]||[]).length&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum evento neste dia.</p>}
        </div>}
      </div>
      <div>
        <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:500,color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-2)"}}>Próximos eventos</p>
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
          {proximos.map(e=><div key={e.id} style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"flex-start"}}>
            <span style={{width:6,height:6,borderRadius:"var(--arcd-radius-pill)",background:(TIPO_EVENTO_EMPRESA[e.tipo]||TIPO_EVENTO_EMPRESA.outro).c,marginTop:"var(--arcd-space-1)",flexShrink:0}}/>
            <div style={{minWidth:0}}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{e.titulo}</p>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{fmtDate(e.data)}</p>
            </div>
          </div>)}
          {!proximos.length&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum evento futuro.</p>}
        </div>
      </div>
    </div>
    {eventoForm&&<Modal title={eventoForm.id?"Editar evento":"Novo evento"} onClose={()=>setEventoForm(null)}>
      <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
        <Inp label="Título *" value={eventoForm.titulo} onChange={v=>setEventoForm(f=>({...f,titulo:v}))}/>
        <Inp label="Data *" type="date" value={eventoForm.data} onChange={v=>setEventoForm(f=>({...f,data:v}))}/>
        <Sel label="Tipo" value={eventoForm.tipo} onChange={v=>setEventoForm(f=>({...f,tipo:v}))} options={Object.entries(TIPO_EVENTO_EMPRESA).map(([v,o])=>({v,l:o.l}))}/>
        <Inp label="Descrição" value={eventoForm.descricao} onChange={v=>setEventoForm(f=>({...f,descricao:v}))}/>
        <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
          <Btn v="ghost" full onClick={()=>setEventoForm(null)}>Cancelar</Btn>
          <Btn full onClick={salvarEvento}><Ic n="check"/> Salvar</Btn>
        </div>
      </div>
    </Modal>}
  </div>;
}

// O placar só agrega registros autorizados. O custo oficial continua vindo do DRE fechado.
function DashboardWorkOverview({data,currentUser,ultimaSync,hoje,onAbrirObra,tabs}){
  const {navigate}=useWorkflow();
  const veObras=tabs.includes("obras");
  const veCusto=tabs.includes("dre")||tabs.includes("dre_emp");
  const showAttendance=tabs.includes("ponto")||tabs.includes("ponto_geral");
  const showDiaries=tabs.includes("rdo");
  const canPrepare=showDiaries&&["admin","engenheiro","engenheiro_auditor"].includes(currentUser?.role);
  const workId=currentUser?.obraId;
  const works=useMemo(()=>dashboardActiveWorks(data,workId),[data,workId]);
  const diaryWorks=useMemo(()=>obrasDoDiarioNoDashboard(data,currentUser),[data,currentUser]);
  const [custosObras,setCustosObras]=useState({status:"carregando",obras:{},custoAte:""});
  const custoBuscadoEm=useRef({chave:"",em:0});
  useEffect(()=>{
    if(!veObras)return;
    if(!veCusto){setCustosObras({status:"sem-acesso",obras:{},custoAte:""});return;}
    const {ano,mes}=ultimoMesFechado(hoje);
    const chave=`${ano}-${mes}`,agoraMs=Date.now();
    if(custoBuscadoEm.current.chave===chave&&agoraMs-custoBuscadoEm.current.em<5*60*1000)return;
    custoBuscadoEm.current={chave,em:agoraMs};
    let ativo=true,concluida=false;
    consultarCustoAcumuladoObras({year:ano,month:mes}).then(r=>{
      concluida=true;
      if(!ativo)return;
      if(!r?.ok)custoBuscadoEm.current={chave:"",em:0};
      setCustosObras(r?.ok?{status:"ok",obras:r.obras||{},custoAte:r.custoAte||""}:{status:"erro",obras:{},custoAte:""});
    });
    // Resposta descartada no meio do caminho não pode travar a próxima busca.
    return ()=>{ativo=false;if(!concluida)custoBuscadoEm.current={chave:"",em:0};};
  },[veObras,veCusto,hoje,ultimaSync]);
  const gestaoAVista=useMemo(()=>veObras?resumoGestaoAVista(data,{hoje,workId,showAttendance,custoAcumulado:(_,obraId)=>veCusto?custosObras.obras[obraId]??null:null,
    obraDoDia:(employee,date,record)=>resolveEmployeeAttendanceObraId({data,employee,date,record})}):null,[data,hoje,workId,showAttendance,veObras,veCusto,custosObras]);

  if(!veObras&&!showAttendance&&!showDiaries)return null;
  return <GestaoAVistaObras resumo={gestaoAVista} hoje={hoje} onAbrirObra={veObras?onAbrirObra:undefined} custoStatus={veCusto?custosObras.status:"sem-acesso"}
    onAbrirDiario={canPrepare&&navigate?(obraId,date,reportId)=>navigate("rdo",{obraId},{action:OPEN_FIELD_REPORT_DAY,record:{date,reportId}}):undefined}
    data={data} works={works} diaryWorks={diaryWorks} workId={workId} showAttendance={showAttendance} showDiaries={showDiaries}/>;
}

function DashboardEngenheiro({data,update,showToast,onTab,currentUser,ultimaSync,saveState}){
  const {cols,isDesktop}=useBreakpoint();
  const [obraFiltro,setObraFiltro]=useState("all");
  const ehAuditor=currentUser?.role==="engenheiro_auditor";
  const tabs=allowedTabsForUser(currentUser);
  const conferencias=(data.conferencias||[]).filter(c=>ehAuditor?c.responsavelId===currentUser?.id:(c.pendencias||[]).some(p=>p.responsavelAjusteId===currentUser?.id));
  // A lista de obras não pode nascer das conferências: uma obra nova ou sem
  // vistoria atribuída desaparecia do dashboard do engenheiro. A única trava
  // válida é a restrição explícita definida pelo administrador no usuário.
  const obras=(data.obras||[]).filter(o=>o.status!=="done"&&(!currentUser?.obraId||o.id===currentUser.obraId));
  const abertas=conferencias.flatMap(c=>(c.pendencias||[]).filter(p=>p.status!=="resolvida"&&(ehAuditor?c.responsavelId===currentUser?.id:p.responsavelAjusteId===currentUser?.id)).map(p=>({p,c,obra:(data.obras||[]).find(o=>o.id===c.obraId)}))).filter(x=>obraFiltro==="all"||x.c.obraId===obraFiltro);
  const criticas=abertas.filter(x=>x.p.impacto==="critico").length;
  const aguardandoValidacao=ehAuditor?abertas.filter(x=>x.p.status==="aguardando_validacao").length:0;
  const aguardandoCorrecao=!ehAuditor?abertas.filter(x=>["aberta","em_ajuste"].includes(x.p.status)).length:0;
  const fila=useMemo(()=>construirFilaOperador(data,currentUser,C,today()),[data,currentUser]);
  const abrir=c=>{setWorkContextObra(c.obraId);sessionContext.setItem("arcd_conferencia_obra",c.obraId);onTab("conferencia");};
  const impacto={baixo:C.green,medio:C.orange,alto:"#E26A2C",critico:C.red};
  return <div className="anim dashboard-tech-motion" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-4)"}}>
    <DashboardTechHero currentUser={currentUser} ultimaSync={ultimaSync} buscaObras={dashboardHasWorkSearch(data,currentUser,tabs)} saveState={saveState}/>
    <DashboardPriorities queue={fila} onOpen={item=>abrirPendenciaDashboard(onTab,item)}/>
    <DashboardDailyOperation data={data} workId={currentUser?.obraId} diaryWorks={obrasDoDiarioNoDashboard(data,currentUser)} tabs={tabs} onTab={onTab}/>
    <DashboardWorkOverview data={data} currentUser={currentUser} ultimaSync={ultimaSync} hoje={today()} onAbrirObra={obraId=>onTab("obras",obraId)} tabs={tabs}/>
    <FilaOperador fila={fila} onTab={onTab}/>
    <div><p style={{...TYPO.eyebrow,color:C.blue}}>{ehAuditor?"Auditoria de engenharia":"Engenharia de campo"}</p><h2 style={{...TYPO.h2,marginTop:"var(--arcd-space-1)"}}>{ehAuditor?"Vistorias e validações":"Correções e evidências"}</h2><p style={{...TYPO.bodyMuted,marginTop:"var(--arcd-space-1)"}}>{ehAuditor?"Crie vistorias, registre os achados e valide as evidências enviadas pelos engenheiros de campo.":"Acesse apenas as pendências atribuídas a você e envie a foto da correção para validação do auditor."}</p></div>
    <div className="dashboard-kpi-grid" style={{display:"grid",gridTemplateColumns:cols(2,3,4),gap:"var(--arcd-space-2)"}}>{(ehAuditor?[["Pendências auditadas",abertas.length,C.blue,"clipboard"],["Críticas",criticas,C.red,"alert"],["Para sua validação",aguardandoValidacao,C.green,"check"],["Vistorias sob sua responsabilidade",conferencias.length,C.purple,"building"]]:[["Pendências para corrigir",abertas.length,C.blue,"clipboard"],["Críticas",criticas,C.red,"alert"],["Aguardando sua correção",aguardandoCorrecao,C.orange,"camera"]]).map(([l,v,c,i],idx)=><span key={l} style={{"--row-i":idx}}><KpiCard label={l} value={v} icon={i} color={c}/></span>)}</div>
    <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",boxShadow:"none",display:"flex",gap:"var(--arcd-space-2)",alignItems:"end",flexWrap:"wrap",padding:"var(--arcd-space-3)"}}><div style={{minWidth:240,flex:1}}><Sel label="Filtrar conferências por obra" value={obraFiltro} onChange={setObraFiltro} options={[{v:"all",l:"Todas as obras disponíveis"},...obras.map(o=>({v:o.id,l:o.name}))]}/></div><Btn v="ghost" onClick={()=>onTab("obras")}><Ic n="building"/> Abrir todas as obras</Btn>{currentUser?.obraId&&<p style={{width:"100%",fontSize:"var(--arcd-type-caption)",color:C.orange}}>Seu cadastro está restrito a uma obra. O administrador pode liberar “Todas as obras” na Central do Administrador.</p>}</div>
    <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:"none"}}><div style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"flex",justifyContent:"space-between"}}><b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>Pendências sob sua responsabilidade</b><span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{ehAuditor?"Análise e validação técnica":"Somente envio da correção"}</span></div>{!abertas.length?<div style={{padding:"var(--arcd-space-8)",textAlign:"center"}}><Ic n="check" s={24} color={C.green}/><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-2)"}}>Nenhuma pendência aberta neste filtro</p></div>:abertas.map(({p,c,obra},index)=>{const acao=ehAuditor?(p.status==="aguardando_validacao"?"Validar evidência":"Acompanhar vistoria"):(p.status==="aguardando_validacao"?"Aguardando auditor":"Enviar correção");const corAcao=acao==="Validar evidência"?C.green:acao==="Enviar correção"?C.orange:C.blue;return <button key={`${c.id}-${p.id}`} onClick={()=>abrir(c)} style={{width:"100%",border:0,borderTop:index?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none",background:"transparent",padding:"var(--arcd-space-3) var(--arcd-space-4)",display:"grid",gridTemplateColumns:isDesktop?"minmax(170px,.7fr) minmax(260px,1.5fr) 130px 140px 26px":"1fr auto",gap:"var(--arcd-space-3)",alignItems:"center",textAlign:"left",cursor:"pointer"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.blue}}>{obra?.name||"Obra"}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>CONF-{String(c.codigo||0).padStart(3,"0")}</p></div><div style={{minWidth:0}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.descricao}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.ajusteNecessario}</p></div><span style={{display:isDesktop?"inline-flex":"none",justifySelf:"start"}}><Badge color={impacto[p.impacto]||C.orange}>{p.impacto}</Badge></span><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:corAcao,whiteSpace:"nowrap"}}>{acao}</span><span style={{fontSize:"var(--arcd-type-section-title)",color:"var(--arcd-text-secondary)"}}>›</span></button>;})}</div>
    <CalendarioEmpresa data={data} update={update} showToast={showToast} currentUser={currentUser}/>
  </div>;
}

// Dashboard executivo premium. A tela trabalha por exceção: primeiro mostra
// saúde da empresa, depois o que exige decisão e só então os resumos de apoio.
function Dashboard({ data, update, showToast, onTab, onAbrirObra, ultimaSync, currentUser, onBuscar, onAtualizar, saveState }) {
  const {navigate:navigateDashboard}=useWorkflow();
  const { cols, isDesktop } = useBreakpoint();
  const [todosIndicadores,setTodosIndicadores]=useWorkspaceState('home','todosIndicadores',false);
  const agora=new Date();
  const [periodo,setPeriodo]=useWorkspaceState('home','periodo',{y:agora.getFullYear(),m:agora.getMonth()});
  const year=periodo.y, month=periodo.m;
  const ym=`${year}-${String(month+1).padStart(2,"0")}`;
  const ehAtual=year===agora.getFullYear()&&month===agora.getMonth();
  const irMes=delta=>setPeriodo(p=>{const d=new Date(p.y,p.m+delta,1);if(d>new Date(agora.getFullYear(),agora.getMonth(),1))return p;return{y:d.getFullYear(),m:d.getMonth()};});
  const exec=useMemo(()=>calcResumoExecutivo(data,year,month),[data,year,month]);
  const alertasBase=useMemo(()=>calcAlertas(data,year,month),[data,year,month]);
  const hoje=today();
  const fimMes=`${ym}-${String(new Date(year,month+1,0).getDate()).padStart(2,"0")}`;
  const abasPermitidas=allowedTabsForUser(currentUser);
  const filaOperador=useMemo(()=>construirFilaOperador(data,currentUser,C,today()),[data,currentUser]);
  // Resumo diário (clima + notícias do setor): carrega uma vez por sessão de
  // dashboard, cacheado 15min no servidor — não precisa refazer a cada render.
  const [resumoDiario,setResumoDiario]=useState({carregando:true,clima:null,noticias:[],noticiasCbicPe:[],cub:null});
  useEffect(()=>{
    let ativo=true;
    buscarResumoDiario().then(r=>{
      if(!ativo)return;
      if(r.ok)setResumoDiario({carregando:false,clima:r.clima||null,noticias:r.noticias||[],noticiasCbicPe:r.noticiasCbicPe||[],cub:r.cub||null});
      else setResumoDiario({carregando:false,clima:null,noticias:[],noticiasCbicPe:[],cub:null});
    });
    return ()=>{ativo=false};
  },[]);

  const comercial=data.comercial||{};
  const leadsAtivos=(comercial.leads||[]).filter(l=>l.status!=="perdido"&&!['perdido','arquivado','transferido'].includes(l.etapa));
  const novosLeads=leadsAtivos.filter(l=>(l.createdAt||"").slice(0,7)===ym).length;
  const propostasAbertas=(comercial.propostas||[]).filter(p=>!["aceita","aceito","rejeitada","rejeitado","cancelada"].includes(p.status)).length;
  const contratosPendentes=(comercial.contratos||[]).filter(k=>["enviado","aguardando","aguardando_assinatura","pendente"].includes(k.status)).length;
  const vendasMes=(comercial.vendas||[]).filter(v=>(v.fechadaEm||"").slice(0,7)===ym).reduce((s,v)=>s+Number(v.valor||0),0);
  const medicoesPendentes=(data.medicoes||[]).filter(m=>statusRecebimentoMedicao(m)!=="recebida"&&m.dataVencimento&&m.dataVencimento<=fimMes).length;
  const pontoPendente=(data.employees||[]).some(e=>e.active!==false)&&data.dailyCheckDate!==hoje;
  const conferenciasCriticas=(data.conferencias||[]).flatMap(c=>(c.pendencias||[]).filter(p=>p.status!=="resolvida"&&p.impacto==="critico").map(p=>({sev:3,texto:`${(data.obras||[]).find(o=>o.id===c.obraId)?.name||"Obra"}: ${p.descricao}`,tab:"conferencia"})));
  const atividadesAtrasadas=(comercial.atividades||[]).filter(a=>a.status!=="concluida"&&a.dataHora&&a.dataHora<new Date().toISOString()).length;
  const prioridades=[
    ...conferenciasCriticas,
    ...(pontoPendente?[{sev:2,texto:"Verificação e distribuição da equipe ainda não concluídas",tab:"ponto"}]:[]),
    ...(medicoesPendentes?[{sev:2,texto:`${medicoesPendentes} medição(ões) aguardando recebimento`,tab:"medicoes"}]:[]),
    ...(atividadesAtrasadas?[{sev:2,texto:`${contar(atividadesAtrasadas,"atividade","atividades")} comercial(is) atrasada(s)`,tab:"com_tarefas"}]:[]),
    ...alertasBase,
  ].filter(a=>abasPermitidas.includes(a.tab)).filter((a,i,arr)=>arr.findIndex(x=>x.texto===a.texto)===i).sort((a,b)=>b.sev-a.sev);

  const Titulo=({children,acao})=><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"var(--arcd-space-2)",marginBottom:"var(--arcd-space-3)"}}><div><h3 style={TYPO.h3}>{children}</h3></div>{acao}</div>;
  const superficie={background:C.card,border:`1px solid ${C.border}`,borderRadius:"var(--arcd-box-radius)",boxShadow:"none"};

  return <div className="anim dashboard-tech-motion dashboard-command-center" style={{position:"relative",display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",paddingBottom:"var(--arcd-space-4)"}}>
    <DashboardTechHero currentUser={currentUser} ultimaSync={ultimaSync} onBuscar={onBuscar} onAtualizar={onAtualizar} buscaObras={dashboardHasWorkSearch(data,currentUser,abasPermitidas)} clima={resumoDiario.clima} saveState={saveState}/>
    <DashboardPriorities queue={filaOperador} onOpen={item=>abrirPendenciaDashboard(onTab,item)}/>
    <DashboardDailyOperation data={data} workId={currentUser?.obraId} diaryWorks={obrasDoDiarioNoDashboard(data,currentUser)} tabs={abasPermitidas} onTab={onTab}/>
    <DashboardWorkOverview data={data} currentUser={currentUser} ultimaSync={ultimaSync} hoje={hoje} onAbrirObra={onAbrirObra} tabs={abasPermitidas}/>
      <div className="dashboard-work-grid__aside"><FilaOperador fila={filaOperador} onTab={onTab}/><details className="workspace-disclosure"><summary>Outras pendências ({prioridades.length})</summary><section id="dashboard-prioridades" style={{position:"relative",zIndex:1,padding:isDesktop?"var(--arcd-space-2)":"var(--arcd-space-1)"}}>
      <Titulo acao={<span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:prioridades.length?C.red:C.green,background:`${prioridades.length?C.red:C.green}0D`,padding:"var(--arcd-space-1) var(--arcd-space-2)",borderRadius:"var(--arcd-radius-pill)"}}>{prioridades.length?`${prioridades.length} para revisar`:"Tudo em ordem"}</span>}>Pendências que exigem atenção</Titulo>
      {!prioridades.length?<div style={{padding:"var(--arcd-space-4) var(--arcd-space-1)",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",color:C.green}}><span style={{width:30,height:30,borderRadius:"var(--arcd-box-radius)",display:"grid",placeItems:"center",background:`${C.green}10`}}><Ic n="check"/></span><div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Nenhuma pendência prioritária</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>A operação está sob controle.</p></div></div>:<div style={{display:"grid",gridTemplateColumns:isDesktop&&prioridades.length>3?"1fr 1fr":"1fr",columnGap:"var(--arcd-space-5)"}}>{prioridades.slice(0,8).map((a,i)=>{const cor=a.sev===3?C.red:a.sev===2?C.orange:C.blue;return <button key={`${a.texto}-${i}`} onClick={()=>onTab(a.tab)} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-3)",width:"100%",textAlign:"left",border:0,borderTop:i>=(isDesktop&&prioridades.length>3?2:1)?"var(--arcd-border-width) solid var(--arcd-border-subtle)":"none",background:"transparent",padding:"var(--arcd-space-3) var(--arcd-space-half)",cursor:"pointer"}}><span style={{width:8,height:8,borderRadius:"var(--arcd-radius-pill)",background:cor,boxShadow:`0 0 0 5px ${cor}0D`,flexShrink:0}}/><span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",lineHeight:1.35,flex:1}}>{a.texto}</span><span style={{fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-secondary)"}}>›</span></button>;})}</div>}
    </section></details>
    </div>

    <FilterBar label="Filtros dos indicadores mensais" align="start">
      <div className="workspace-period" role="group" aria-label="Competência dos indicadores">
        <Button type="button" variant="ghost" size="icon" aria-label="Mês anterior" onClick={()=>irMes(-1)}><ChevronLeft/></Button>
        <span>{fullMonth(month)} {year}</span><Button type="button" variant="ghost" size="icon" aria-label="Próximo mês" onClick={()=>irMes(1)} disabled={ehAtual}><ChevronRight/></Button>
      </div>
      <ScopeNote title="Escopo dos indicadores">Consolidado do seu acesso. A seleção Obra em foco não filtra este painel. No Placar das obras, Hoje e Ontem alteram o ponto e o diário.</ScopeNote>
    </FilterBar>
    <section id="dashboard-indicators" className="dashboard-executive-grid" data-expanded={todosIndicadores}>
      {[
        // Os quatro primeiros são os que pedem decisão; os demais ficam em "Mais indicadores".
        // Cor só quando há desvio (negativo, crítico, pendente); o resto fica neutro.
        {label:"Resultado por competência",value:fmt(exec.dre.lucroBruto),detail:exec.dre.faturamento>0?`Margem sobre o faturamento: ${pct1(exec.dre.margemBruta)}`:"Sem faturamento positivo; margem não se aplica",icon:"chart",color:exec.dre.lucroBruto<0?C.red:exec.dre.lucroBruto>0?C.green:C.muted,tab:"dre_emp"},
        {label:"Movimento líquido de caixa",value:fmt(exec.dre.saldoCaixa),detail:"Entradas menos saídas no mês",icon:"wallet",color:exec.dre.saldoCaixa<0?C.red:C.muted,tab:"dre"},
        // Uma contagem só para "crítico": alertas graves + ações urgentes da Central (a mesma que aparece em vermelho lá).
        {label:"Pendências críticas",value:prioridades.filter(a=>a.sev===3).length+filaOperador.filter(m=>m.severidade===3).length,detail:`${contar(filaOperador.filter(m=>m.severidade===3).length,"urgente","urgentes")} na Central · ${contar(prioridades.length,"alerta","alertas")}`,icon:"alert",color:(prioridades.some(a=>a.sev===3)||filaOperador.some(m=>m.severidade===3))?C.red:prioridades.length?C.orange:C.muted},
        {label:"Compras pendentes",value:exec.comprasPendentes+exec.solicitacoesAbertas,detail:`${exec.solicitacoesAbertas} aguardando análise`,icon:"cart",color:exec.comprasPendentes+exec.solicitacoesAbertas?C.orange:C.muted,tab:"cmp"},
        {label:"Obras ativas",value:exec.obrasAtivas,detail:exec.obrasCriticas?`${contar(exec.obrasCriticas,"crítica","críticas")} no cadastro completo`:"Sem críticas no critério executivo",icon:"building",color:exec.obrasCriticas?C.red:C.muted,tab:"obras"},
        {label:"Entradas de caixa",value:fmt(exec.dre.recebido),detail:`Faturamento por competência: ${fmt(exec.dre.faturamento)}`,icon:"trending",color:C.muted,tab:"dre"},
        {label:"Custos reconhecidos",value:fmt(exec.dre.totalCustos),detail:exec.dre.faturamento>0?`${pct0(exec.dre.totalCustos/exec.dre.faturamento*100)} do faturamento por competência`:"Sem faturamento positivo; percentual não se aplica",icon:"receipt",color:C.muted,tab:"dre_emp"},
        {label:"Leads em andamento",value:exec.leadsAtivos,detail:`${contar(novosLeads,"novo","novos")} no mês`,icon:"funnel",color:C.muted,tab:"com_funil"},
      ].map(k=>{const acessivel=k.tab&&abasPermitidas.includes(k.tab);return k.tab&&!acessivel?null:<span key={k.label}><KpiCard {...k} animate={false} onClick={acessivel?()=>{if(['dre','dre_emp'].includes(k.tab)&&navigateDashboard)navigateDashboard(k.tab,{obraId:'',year,month,period:'mes'});else onTab(k.tab);}:undefined}/></span>;})}
    </section>
    <Button variant="ghost" className="dashboard-indicators-toggle" aria-expanded={todosIndicadores} aria-controls="dashboard-indicators" onClick={()=>setTodosIndicadores(value=>!value)}>{todosIndicadores?"Menos indicadores":"Mais indicadores"} <span aria-hidden="true">{todosIndicadores?"▴":"▾"}</span></Button>
    <DashboardFinancialReading dre={exec.dre} period={`${fullMonth(month)} ${year}`} showCash={abasPermitidas.includes('dre')} showResult={abasPermitidas.includes('dre_emp')}/>
    <details className="workspace-disclosure"><summary>Resumo financeiro e comercial</summary>    <section style={{position:"relative",zIndex:1,display:"grid",gridTemplateColumns:isDesktop?"1fr 1fr":"1fr",gap:"var(--arcd-space-3)"}}>
      <div style={{...superficie,padding:"var(--arcd-space-4)"}}><Titulo acao={<DesignSystemButton variant="link" size="sm" className="dashboard-link-btn" onClick={()=>onTab("dre_emp")}>Detalhes →</DesignSystemButton>}>Resumo financeiro</Titulo><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-3) var(--arcd-space-5)"}}>{[["A receber",exec.dre.aReceber,C.orange],["Fluxo do período",exec.dre.saldoCaixa,(exec.dre.saldoCaixa>0?C.green:exec.dre.saldoCaixa<0?C.red:C.muted)],["Principais saídas",exec.dre.totalCustos,C.red],["Resultado do mês",exec.dre.lucroBruto,(exec.dre.lucroBruto>0?C.green:exec.dre.lucroBruto<0?C.red:C.muted)]].map(([l,v,c])=><div key={l}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{l}</p><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:c,marginTop:"var(--arcd-space-1)",letterSpacing:-.3}}>{fmt(v)}</p></div>)}</div></div>
      <div style={{...superficie,padding:"var(--arcd-space-4)"}}><Titulo acao={<DesignSystemButton variant="link" size="sm" className="dashboard-link-btn" onClick={()=>onTab("com_dash")}>Abrir comercial →</DesignSystemButton>}>Resumo comercial</Titulo><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-3) var(--arcd-space-5)"}}>{[["Novos leads",novosLeads,C.blue],["Propostas abertas",propostasAbertas,C.orange],["Aguardando assinatura",contratosPendentes,C.red],["Vendas no mês",fmt(vendasMes),C.green]].map(([l,v,c])=><div key={l}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{l}</p><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:c,marginTop:"var(--arcd-space-1)",letterSpacing:-.3}}>{v}</p></div>)}</div><div style={{height:5,display:"flex",overflow:"hidden",borderRadius:"var(--arcd-radius-pill)",marginTop:"var(--arcd-space-4)",background:"var(--arcd-surface-muted)"}}>{[["novo",C.blue],["qualificado",C.orange],["proposta",C.purple],["negociacao",C.yellowD]].map(([etapa,cor])=>{const qtd=leadsAtivos.filter(l=>l.etapa===etapa).length;return qtd?<span key={etapa} title={`${etapa}: ${qtd}`} style={{width:`${qtd/Math.max(1,leadsAtivos.length)*100}%`,background:cor}}/>:null;})}</div></div>
    </section></details>

    <section style={{position:"relative",zIndex:1}}><Titulo>Ações rápidas</Titulo><div className="dashboard-quick-actions">{[
      ["Nova compra","cart","cmp"],["Novo lead","user","com_leads"],["Lançar despesa","dollar","dre_emp"],["Abrir ponto","clock","ponto"],["Revisar medições","ruler","medicoes"],["Conferências","check","conferencia"],
    ].filter(([, ,tab])=>abasPermitidas.includes(tab)).map(([label,icon,tab])=><button key={label} onClick={()=>onTab(tab)} className="dashboard-quick-action" style={{minHeight:70,border:`var(--arcd-border-width) solid var(--arcd-border-default)`,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"flex-start",justifyContent:"space-between",textAlign:"left",...TYPO.label}}><span style={{width:28,height:28,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-surface-muted)",display:"grid",placeItems:"center",color:C.blue}}><Ic n={icon} s={13}/></span>{label}</button>)}</div></section>
    <CalendarioEmpresa data={data} update={update} showToast={showToast} currentUser={currentUser}/>
    <details className="workspace-disclosure"><summary>Mercado e índices da construção</summary>
    <section style={{position:"relative",zIndex:1,display:"grid",gridTemplateColumns:isDesktop?"1fr 1fr":"1fr",gap:"var(--arcd-space-3)"}}>
      <NoticiasSetor carregando={resumoDiario.carregando} noticias={resumoDiario.noticias}/>
      <NoticiasSetor carregando={resumoDiario.carregando} noticias={resumoDiario.noticiasCbicPe} titulo="CBIC Pernambuco" subtitulo="Sinduscon-PE e câmara regional"/>
    </section>
    <Suspense fallback={<LoadingState label="índices da construção"/>}>
      <LazyCubChart cub={resumoDiario.cub} carregando={resumoDiario.carregando}/>
    </Suspense>

    </details>
  </div>;
}

//
// MEDIÇÕES / FATURAMENTO - por obra
//

//
// DRE GERENCIAL - helpers e componente
//

const OUTRAS_CATEGORIAS = DEFAULT_WORK_EXPENSE_CATEGORIES;
const categoriasDesp = workExpenseCategories;

// Rotulo de uma categoria por chave (cai na propria chave se nao achar).
const rotuloCategoria = (data, v) =>
  (categoriasDesp(data).find(c => c.v === v)?.l) || v;

function FinanceiroObraPainel({data,showToast,currentUser=null,obraId,dispatchCommand=null}){
  const podeLancarDespesa=Boolean(dispatchCommand)&&PROJECT_EXPENSE_ROLES.includes(currentUser?.role)&&podeAcessarAba(currentUser,"dre")&&(!currentUser?.obraId||currentUser.obraId===obraId);
  const textoFinanceiro=currentUser?.role==="compras"?"Valores conforme os dados disponíveis ao seu perfil.":"Recebimentos, compromissos e pagamentos em uma única visão.";
  const agora=new Date();
  const [aba,setAba]=useState("resumo");
  const [periodo,setPeriodo]=useState(`${agora.getFullYear()}-${String(agora.getMonth()+1).padStart(2,"0")}`);
  const [busca,setBusca]=useState("");
  const [despModal,setDespModal]=useState(false);
  const [expenseCommandPending,setExpenseCommandPending]=useState(false);
  const [despForm,setDespForm]=useState({obraId,competencia:periodo,categoria:"material",descricao:"",valor:""});
  const obra=(data.obras||[]).find(o=>o.id===obraId);
  const [ano,mes]=periodo.split("-").map(Number);
  const dre=useMemo(()=>calcDREObra(data,obraId,ano,mes-1),[data,obraId,ano,mes]);
  const movimentos=useMemo(()=>selectFinancialMovements(dre.ledger,{
    obraId,startDate:`${periodo}-01`,endDate:dre.perF,competence:periodo,
  }).filter(item=>["revenue","revenue_reversal","cost","cost_reversal","cash_in","cash_out"].includes(item.natureza))
    .map(item=>({
      ...item,grupo:rotuloCategoria(data,item.categoria),pessoa:"",
      tipo:["revenue","revenue_reversal"].includes(item.natureza)?"receita":
        // Redução de custo (ex.: material enviado a outra obra, E1.1) é crédito, não custo.
        item.natureza==="cost_reversal"?"reducao":
        item.natureza==="cost"?"custo":
        item.natureza==="cash_in"?"entrada":"saida",
      status:"realizado",origem:item.origem,valor:item.valor,
    })).sort((a,b)=>String(b.data||"").localeCompare(String(a.data||""))),
    [dre.ledger,dre.perF,obraId,periodo,data]);
  const receitaReconhecida=dre.faturamento;
  const custoIncorrido=dre.totalCustos;
  const resultadoCompetencia=dre.lucroBruto;
  const entradasCaixa=dre.entradasCaixa;
  const saidasCaixa=dre.saidasCaixa;
  const saldo=dre.saldoCaixa;
  const totalFluxo=Math.max(1,entradasCaixa+saidasCaixa);
  const orc=orcamentoDaObra(data,obraId);
  const orcado=(orc?.itens||[]).filter(i=>i.tipo!=="titulo").reduce((s,i)=>s+Number(i.quantidade||0)*Number(i.precoUnit||0),0);
  const realizadoCustos=Number(dre.totalCustos||0);
  const categorias=Object.entries(movimentos.filter(m=>m.tipo==="custo").reduce((acc,m)=>({...acc,[m.grupo]:(acc[m.grupo]||0)+m.valor}),{})).sort((a,b)=>b[1]-a[1]);
  const termo=busca.toLowerCase().trim();
  const filtrar=(lista,tipo="")=>lista.filter(m=>(!tipo||m.tipo===tipo)&&(!termo||`${m.descricao} ${m.pessoa} ${m.grupo}`.toLowerCase().includes(termo)));
  const listaAba=aba==="dre"?filtrar(movimentos).filter(m=>["receita","custo"].includes(m.tipo))
    :aba==="caixa"?filtrar(movimentos).filter(m=>["entrada","saida"].includes(m.tipo))
    :filtrar(movimentos);
  const salvarDespesa=async()=>{
    if(!podeLancarDespesa||expenseCommandPending)return;
    setExpenseCommandPending(true);
    try {
      const id=uid();
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
        idempotencyKey:`project-expense-create-${id}-${uid()}`,
        expectedVersion:0,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{expense:{...despForm,id,obraId,competencia:despForm.competencia||periodo}},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a despesa.");
      setDespModal(false);setDespForm({obraId,competencia:periodo,categoria:"material",descricao:"",valor:""});showToast("Despesa registrada na obra.");
    } catch (error) {
      showToast(error.message || "Não foi possível registrar a despesa.","error");
    } finally {
      setExpenseCommandPending(false);
    }
  };
  const Metric=({label,value,detail,tone="neutral"})=><div className="mrc-box mrc-box--padded" data-tone={tone==="danger"?"danger":undefined}><span className="mrc-kpi__label">{label}</span><strong className="mrc-kpi__value">{fmt(value)}</strong><small className="mrc-kpi__detail">{detail}</small></div>;
  const Tabela=({lista})=><div className="obra-fin-table-wrap"><table className="arcd-data-table__table obra-fin-table"><thead><tr><th>Movimentação</th><th>Origem</th><th>Data</th><th>Natureza</th><th>Valor</th></tr></thead><tbody>{lista.map(m=><tr key={m.id}><td data-label="Movimentação"><b>{m.descricao}</b><small>{m.documento||m.grupo}</small></td><td data-label="Origem">{m.origem}</td><td data-label="Data">{m.data?fmtDate(m.data):"—"}</td><td data-label="Natureza"><span className={`obra-fin-status ${m.status}`}>{m.tipo==="receita"?"Receita reconhecida":m.tipo==="custo"?"Custo incorrido":m.tipo==="reducao"?"Redução de custo":m.tipo==="entrada"?"Entrada de caixa":"Saída de caixa"}</span></td><td data-label="Valor" className={["custo","saida"].includes(m.tipo)?"despesa":"receita"}>{["custo","saida"].includes(m.tipo)?"− ":"+ "}{fmt(m.valor)}</td></tr>)}</tbody></table>{!lista.length&&<div className="obra-fin-empty">Nenhuma movimentação encontrada neste filtro.</div>}</div>;

  return <div className="obra-financeiro">
    <header className="obra-fin-header"><div><p>CONTROLE FINANCEIRO DA OBRA</p><h2>{obra?.name||"Obra"}</h2><span>{textoFinanceiro}</span></div>{podeLancarDespesa&&<DesignSystemButton onClick={()=>{setDespForm({obraId,competencia:periodo,categoria:"material",descricao:"",valor:""});setDespModal(true);}}><Ic n="plus"/> Nova despesa</DesignSystemButton>}</header>
    <TabRow tabs={[["resumo","Resumo"],["dre","DRE por competência"],["caixa","Entradas e saídas"],["posicoes","Contas em aberto"],["movimentos","Rastreabilidade"],["orcado","Orçado × comprometido"]]} active={aba} onChange={setAba}/>
    <div className="obra-fin-controls"><label><span>Competência</span><StandardInput type="month" value={periodo} onChange={e=>setPeriodo(e.target.value)}/></label>{aba!=="resumo"&&aba!=="orcado"&&<label className="obra-fin-search"><span>Pesquisar</span><StandardInput value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Descrição, fornecedor ou categoria"/></label>}</div>
    {aba==="resumo"&&<><section className="obra-fin-summary">
      <div className="obra-fin-column"><h3>DRE do período</h3><Metric label="Receita reconhecida" value={receitaReconhecida} detail="Regime de competência" tone="positive"/><Metric label="Custos incorridos" value={custoIncorrido} detail="Documentos e apropriações" tone="negative"/><Metric label="Resultado por competência" value={resultadoCompetencia} detail={`Margem: ${dreMargin(dre.faturamento,dre.margemBruta)}`} tone={resultadoCompetencia>=0?"positive":"danger"}/></div>
      <div className="obra-fin-column"><h3>Posições</h3><Metric label="Contas a receber" value={dre.contasReceber} detail="Faturado ainda não recebido"/><Metric label="Contas a pagar" value={dre.contasPagar} detail="Obrigações ainda não liquidadas"/><Metric label="Comprometido" value={dre.comprometido} detail="Pedidos ainda não convertidos em custo"/><Metric label="Pago direto pelo cliente" value={dre.pagoPeloCliente||0} detail="Baixou obrigação sem passar pelo caixa da empresa"/></div>
      <div className="obra-fin-balance"><div><span>Saldo de caixa do período</span><strong className={saldo>=0?"positive":"negative"}>{fmt(saldo)}</strong><small>Entradas efetivas menos saídas efetivas</small></div><div className="obra-fin-balance-bar"><i style={{width:`${entradasCaixa/totalFluxo*100}%`}}/><b style={{width:`${saidasCaixa/totalFluxo*100}%`}}/></div><div className="obra-fin-legend"><span><i/>Entradas {fmt(entradasCaixa)}</span><span><i/>Saídas {fmt(saidasCaixa)}</span></div><div className="obra-fin-projection"><span>{dre.conference?.ok?"Conferência OK":`${contar(dre.conference?.errors?.length||0,"pendência","pendências")} de conferência`}</span><b>{fmt(dre.recebimentosNaoAlocados)} não alocado</b></div></div>
    </section></>}
    {["dre","caixa","movimentos"].includes(aba)&&<Tabela lista={listaAba}/>}
    {aba==="posicoes"&&<section className="obra-fin-summary"><div className="obra-fin-column"><h3>Contas a receber</h3><Metric label="Saldo" value={dre.contasReceber} detail="Medições menos recebimentos vinculados"/><Metric label="Recebimentos não alocados" value={dre.recebimentosNaoAlocados} detail="Entraram no caixa sem baixar documento"/></div><div className="obra-fin-column"><h3>Contas a pagar</h3><Metric label="Saldo" value={dre.contasPagar} detail="NFs e medições de terceiros menos pagamentos"/><Metric label="Pagamentos não alocados" value={dre.pagamentosNaoAlocados} detail="Saíram do caixa sem obrigação reconhecida"/></div><div className="obra-fin-column"><h3>Compromissos</h3><Metric label="Pedidos comprometidos" value={dre.comprometido} detail="Pedido aprovado menos documentos reconhecidos"/></div></section>}
    {aba==="orcado"&&<section className="obra-fin-budget"><div className="obra-fin-budget-kpis"><Metric label="Custo orçado" value={orcado} detail="Orçamento aprovado"/><Metric label="Custo realizado" value={realizadoCustos} detail={`${orcado?(realizadoCustos/orcado*100).toFixed(1):"0,0"}% consumido`} tone={realizadoCustos>orcado?"danger":"negative"}/><Metric label="Saldo do orçamento" value={orcado-realizadoCustos} detail="Disponível para executar" tone={orcado-realizadoCustos>=0?"positive":"danger"}/></div><div className="obra-fin-budget-progress"><div><span>Execução financeira</span><b>{orcado?Math.round(realizadoCustos/orcado*100):0}%</b></div><i><b style={{width:`${Math.min(100,orcado?realizadoCustos/orcado*100:0)}%`}}/></i></div><div className="obra-fin-categories"><h3>Custos realizados por categoria</h3>{categorias.map(([l,v])=><div key={l}><span>{l}</span><i><b style={{width:`${realizadoCustos?v/realizadoCustos*100:0}%`}}/></i><strong>{fmt(v)}</strong></div>)}{!categorias.length&&<em>Sem custos realizados nesta competência.</em>}</div></section>}
    <DesignSystemDialog open={podeLancarDespesa&&despModal} onOpenChange={setDespModal} title="Nova despesa da obra"><div style={{display:"grid",gap:"var(--arcd-space-2)"}}><DesignSystemInput label="Obra" value={obra?.name||""} onChange={()=>{}} disabled/><DesignSystemInput label="Descrição" required value={despForm.descricao} onChange={e=>setDespForm(f=>({...f,descricao:e.target.value}))}/><DesignSystemSelect label="Categoria" value={despForm.categoria} onChange={e=>setDespForm(f=>({...f,categoria:e.target.value}))} options={categoriasDesp(data).map(c=>({value:c.v,label:c.l}))}/><DesignSystemInput label="Competência" type="month" value={despForm.competencia} onChange={e=>setDespForm(f=>({...f,competencia:e.target.value}))}/><DesignSystemInput label="Valor" required inputMode="decimal" value={despForm.valor} onChange={e=>setDespForm(f=>({...f,valor:e.target.value}))}/>
      {despForm.categoria==="material" && ["admin_only","fixed_labor_admin"].includes(obra?.contractType) && (
        <div>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-muted)",textTransform:"uppercase",marginBottom:"var(--arcd-space-1)"}}>Este material entra na taxa de administração?</p>
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
            <DesignSystemButton size="sm" variant={despForm.contaAdmin!==false?"success":"ghost"} onClick={()=>setDespForm(f=>({...f,contaAdmin:true}))} style={{flex:1}}>Sim, entra</DesignSystemButton>
            <DesignSystemButton size="sm" variant={despForm.contaAdmin===false?"danger":"ghost"} onClick={()=>setDespForm(f=>({...f,contaAdmin:false}))} style={{flex:1}}>Não entra</DesignSystemButton>
          </div>
        </div>
      )}
      <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><DesignSystemButton variant="ghost" onClick={()=>setDespModal(false)} style={{flex:1}}>Cancelar</DesignSystemButton><DesignSystemButton disabled={expenseCommandPending} onClick={salvarDespesa} style={{flex:1}}>{expenseCommandPending?"Salvando...":"Salvar despesa"}</DesignSystemButton></div></div></DesignSystemDialog>
  </div>;
}

function DRE({data,showToast,currentUser=null,obraIdFixo="",dispatchCommand=null,update,reconciliationData=data}){
  return obraIdFixo?<><FinanceiroObraPainel data={data} showToast={showToast} currentUser={currentUser} obraId={obraIdFixo} dispatchCommand={dispatchCommand}/>
    <DreReconciliationManager key={obraIdFixo} data={reconciliationData} update={update} currentUser={currentUser} obraId={obraIdFixo}/>
  </>:<DRELegado data={data} showToast={showToast} currentUser={currentUser} update={update} dispatchCommand={dispatchCommand}/>;
}

function DRELegado({ data, showToast, currentUser=null, obraIdFixo="", dispatchCommand=null, update }) {
  const podeLancarDespesa=Boolean(dispatchCommand)&&PROJECT_EXPENSE_ROLES.includes(currentUser?.role);
  const {isDesktop}=useBreakpoint();
  const dreControls=useRef(null);
  const {intent}=useWorkflow();
  const useSessionState=(key,initial)=>useWorkspaceState("dre",key,initial,obraIdFixo);
  useWorkspaceScroll("dre",obraIdFixo);
  // O DRE escolhe a obra na própria tela: o topo mostra o carimbo como está, sem segui-lo.
  useWorkContextScreen(obraIdFixo?{mode:"locked",obraId:obraIdFixo,allowAll:false}:{mode:"passthrough"});
  const now   = new Date();
  const [year,  setYear]   = useSessionState("year",now.getFullYear());
  const [month, setMonth]  = useSessionState("month",now.getMonth());
  const [periodoDRE,setPeriodoDRE] = useSessionState("periodoDRE","mes");
  const [view,  setView]   = useSessionState("view",obraIdFixo?"obra":"consolidado"); // "consolidado" | "obra" | "historico"
  const [selObra, setSelObra] = useSessionState("selObra",obraIdFixo||data.obras[0]?.id||"");
  useEffect(()=>{
    if(intent?.tabId!=="dre"||intent.action==="resume")return;
    const scope=normalizeWorkflowScope(intent.scope,currentUser);
    if(scope.year!=null)setYear(scope.year);
    if(scope.month!=null)setMonth(scope.month);
    if(intent.linked!==false)setPeriodoDRE(scope.period);
    if(scope.obraId){if(scope.obraId!==selObra||intent.linked!==false)setView("obra");setSelObra(scope.obraId);}
    else if(!obraIdFixo&&intent.linked!==false)setView("consolidado");
  },[intent?.sequence]);
  useRememberWorkflowScope("dre",{obraId:obraIdFixo||(view==="obra"?selObra:""),year,month,period:periodoDRE});
  const [despModal, setDespModal] = useState(false);
  const [expenseCommandPending,setExpenseCommandPending]=useState(false);
  const [despForm,  setDespForm]  = useState({ obraId:"", competencia:"", categoria:"material", descricao:"", valor:"" });
  const [detalheNormal, setDetalheKpi] = useState("");
  const [origemCusto,setOrigemCusto]=useState(null);
  const custoDaOrigem=origemCusto&&view==="obra"&&periodoDRE==="mes"&&origemCusto.obraId===(obraIdFixo||selObra)&&
    origemCusto.year===year&&origemCusto.month===month?origemCusto:null;
  const detalheKpi=custoDaOrigem?"custos":detalheNormal;
  useEffect(()=>{
    if(intent?.tabId!=="dre"||!podeAcessarAba(currentUser,"dre"))return;
    const scope=normalizeWorkflowScope(intent.scope,currentUser);
    if(intent.action==="review-purchase-dre"){
      const ids=new Set((data.notasFiscais||[]).filter(note=>activeFinancialRecord(note)&&
        intent.record?.invoiceIds?.includes(String(note.id))).map(note=>String(note.id)));
      if(ids.size)setOrigemCusto({...scope,ids,type:"nota_fiscal"});
    }
    if(intent.action==="review-service-dre"&&scope.obraId&&intent.record?.measurementId&&podeAcessarAba(currentUser,"terc")){
      const id=String(intent.record.measurementId);
      const measurement=(data.medicoesTerc||[]).find(item=>String(item.id)===id&&item.obraId===scope.obraId);
      if(measurement)setOrigemCusto({...scope,ids:new Set([id]),type:"medicao_terceiro"});
    }
  },[intent?.sequence]);
  const [filtroDetalhe, setFiltroDetalhe] = useSessionState("filtroDetalhe",{ busca:"", categoria:"todos", obra:"todas", ordem:"data_desc" });
  const [avaliacaoCFOObra,setAvaliacaoCFOObra]=useState(null);
  const [avaliandoCFOObra,setAvaliandoCFOObra]=useState(false);
  const [respostaDRE,setRespostaDRE]=useState(null);
  const [tentativaDRE,setTentativaDRE]=useState(0);
  const pedidoCFO=useRef(0);
  const DF = k => v => setDespForm(f=>({...f,[k]:v}));

  const obraFinanceiraId = obraIdFixo || selObra;
  const consultaDRE=useMemo(()=>({year,month,period:periodoDRE,obraId:obraFinanceiraId}),[year,month,periodoDRE,obraFinanceiraId,data,tentativaDRE]);
  const respostaAtual=respostaDRE?.consulta===consultaDRE?respostaDRE:null;
  const razaoDRE=respostaAtual||{};
  const carregandoObra=view==="obra"&&Boolean(obraFinanceiraId)&&!respostaAtual;
  const relatorioObra=razaoDRE.obra;
  const razaoObraDisponivel=["canonical_ledger","closed_snapshot"].includes(relatorioObra?.source)
    &&["faturamento","recebido","totalCustos","lucroBruto"].every(campo=>Number.isFinite(relatorioObra.current?.[campo]));
  const exibirAvisoCalculoLocal=view==="obra"&&Boolean(obraFinanceiraId)&&Boolean(respostaAtual)&&!razaoObraDisponivel;
  const bloquearPdfObra=view==="obra"&&!razaoObraDisponivel;
  const dreLegado = useMemo(()=>calcDREConsolidado(data,year,month,periodoDRE), [data,year,month,periodoDRE]);
  const dreObraLegado = useMemo(()=>calcDREObra(data,obraFinanceiraId,year,month,periodoDRE), [data,obraFinanceiraId,year,month,periodoDRE]);
  useEffect(()=>{
    let ativo=true;
    Promise.allSettled([
      consultarDreCanonico({...consultaDRE,obraId:""}),
      consultaDRE.obraId?consultarDreCanonico(consultaDRE):Promise.resolve(null),
    ]).then(([consolidado,obra])=>{
      if(!ativo)return;
      setRespostaDRE({
        consulta:consultaDRE,
        consolidado:consolidado.value?.status===200?consolidado.value:null,
        obra:obra.value?.status===200?obra.value:null,
      });
    });
    return()=>{ativo=false;};
  },[consultaDRE]);
  // FIN-002 já provou a igualdade em produção. A fonte visual do DRE passa a
  // ser o evento canônico; o cálculo legado fica somente como complemento de
  // detalhes que ainda não possuem projeção própria, não como indicador.
  const aplicarRazao=(legado,relatorio)=>relatorio?.source==="canonical_ledger"&&relatorio.current
    ? {...legado,...relatorio.current,fonteFinanceira:"razao_canonico"} : legado;
  const dre = useMemo(()=>aplicarRazao(dreLegado,razaoDRE.consolidado),[dreLegado,razaoDRE.consolidado]);
  const [dreWorkSearch,setDreWorkSearch]=useSessionState('workSearch','');
  const dreWorksPage=useRecordPage('dre',dre.obras.filter(o=>String(o.obra?.name||'').toLocaleLowerCase('pt-BR').includes(dreWorkSearch.trim().toLocaleLowerCase('pt-BR'))),JSON.stringify([year,month,periodoDRE,dreWorkSearch]));
  const dreObra = useMemo(()=>razaoObraDisponivel
    ? {...dreObraLegado,...relatorioObra.current,fonteFinanceira:"razao_canonico"}
    : dreObraLegado,[dreObraLegado,relatorioObra,razaoObraDisponivel]);
  // A visão selecionada é a única fonte dos cards, do período e do extrato.
  // Antes, apenas o demonstrativo inferior mudava para a obra; os KPIs
  // permaneciam presos ao consolidado.
  const dreResumo=(obraIdFixo||view==="obra")?dreObra:dre;
  const hist  = useMemo(()=>calcDREHistorico(data,year,month,6).map((linha,index)=>
    razaoDRE.consolidado?.source==="canonical_ledger"&&razaoDRE.consolidado.history?.[index]
      ? {...linha,...razaoDRE.consolidado.history[index],fonteFinanceira:"razao_canonico"} : linha
  ), [data,year,month,razaoDRE.consolidado]);
  const histObra=useMemo(()=>Array.from({length:6},(_,i)=>{
    const d=new Date(year,month-5+i,1);
    const base=calcDREObra(data,obraFinanceiraId,d.getFullYear(),d.getMonth(),"mes");
    const linha=razaoDRE.obra?.source==="canonical_ledger"&&razaoDRE.obra.history?.[i]
      ? {...base,...razaoDRE.obra.history[i]} : base;
    return {mes:`${monthName(d.getMonth())}/${String(d.getFullYear()).slice(2)}`,faturamento:linha.faturamento,
      recebido:linha.recebido,custos:linha.totalCustos,maoDeObra:linha.moData.laborCost+linha.moData.benefitCost,
      lucro:linha.lucroBruto,margem:linha.margemBruta};
  }),[data,obraFinanceiraId,year,month,razaoDRE.obra]);
  const equipeObra=useMemo(()=>{
    const ids=new Set();
    (data.employees||[]).forEach(emp=>(dreObra.days||[]).forEach(dia=>{
      const reg=data.attendance?.[emp.id]?.[dia];
      const obraDia=resolveEmployeeAttendanceObraId({data,employee:emp,date:dia,record:reg});
      if(obraDia===obraFinanceiraId&&["P","M"].includes(attStatus(data,emp.id,dia)))ids.add(emp.id);
    }));
    const homemDias=(data.employees||[]).reduce((s,emp)=>s+(dreObra.days||[]).reduce((sd,dia)=>{
      const reg=data.attendance?.[emp.id]?.[dia],obraDia=resolveEmployeeAttendanceObraId({data,employee:emp,date:dia,record:reg});
      if(obraDia!==obraFinanceiraId)return sd;
      const st=attStatus(data,emp.id,dia);return sd+(st==="P"?1:st==="M"?0.5:0);
    },0),0);
    return {pessoas:ids.size,homemDias};
  },[data,dreObra.days,obraFinanceiraId]);

  const years = Array.from({length:4},(_,i)=>now.getFullYear()-2+i).map(y=>({v:String(y),l:String(y)}));
  const period = `${periodoDRE==="q1"?"1ª quinzena (06–20) · ":periodoDRE==="q2"?"2ª quinzena (21–05) · ":""}${fullMonth(month)} ${year}`;
  const fmt2 = n=>Number(n||0).toFixed(2).replace(".",",");

  useEffect(()=>{
    setAvaliacaoCFOObra(null);
    setAvaliandoCFOObra(false);
    return()=>{pedidoCFO.current+=1;};
  },[consultaDRE]);
  useEffect(()=>{setDetalheKpi("");},[consultaDRE,view]);

  const analisarObraComoCFO=async()=>{
    const pedido=++pedidoCFO.current;
    setAvaliandoCFOObra(true);
    try{
      const obra=dreObra.obra||{};
      const contexto={modulo:"dre",escopo:"obra",periodo:period,obra:{id:obra.id,nome:obra.name,status:obra.status,
        contrato:Number(obra.contractValue||0),receitaReconhecida:dreObra.faturamento,entradasCaixa:dreObra.entradasCaixa,
        recebimentosDeClientes:dreObra.recebido,contasReceber:dreObra.contasReceber,
        custosIncorridos:dreObra.totalCustos,saidasCaixa:dreObra.saidasCaixa,contasPagar:dreObra.contasPagar,
        comprometido:dreObra.comprometido,recebimentosNaoAlocados:dreObra.recebimentosNaoAlocados,
        pagamentosNaoAlocados:dreObra.pagamentosNaoAlocados,lucro:dreObra.lucroBruto,margem:dreObra.margemBruta,
        saldoCaixa:dreObra.saldoCaixa,maoDeObra:dreObra.moData.laborCost,beneficios:dreObra.moData.benefitCost,
        terceiros:dreObra.tercCost,outrasDespesas:dreObra.outrasTotal,equipamentos:dreObra.equipCost,
        equipe:equipeObra,backlog:dreObra.backlog,pctFaturado:dreObra.pctFaturado,pctRecebido:dreObra.pctRecebido},
        historicoMensal:histObra};
      const prompt=`Você é o CFO da empresa e deve emitir uma Avaliação do CFO sobre uma única obra. Retorne SOMENTE JSON válido:
{"veredicto":"saudavel|atencao|critico","avaliacao":"4 a 6 frases com o diagnóstico executivo","maoDeObra":{"veredicto":"adequada|revisar|inconclusivo","analise":"avalie custo, pessoas e homem-dias sem inventar produtividade física","evidencias":["números recebidos"],"decisao":"ação objetiva"},"historico":{"leitura":"evolução mês a mês","melhorMes":"mês e motivo numérico","piorMes":"mês e motivo numérico","tendencia":"melhora|estavel|piora|inconclusiva"},"decisoes":[{"prioridade":1,"acao":"decisão","impactoEsperado":"efeito financeiro sem inventar valor","prazo":"Hoje|7 dias|30 dias","indicador":"métrica"}],"riscos":["com evidência"],"dadosFaltantes":["o que impede conclusão"],"conclusao":"veredicto final direto"}.
Regras: diferencie faturamento de recebimento; não conclua excesso de pessoas apenas pelo número do efetivo; use custo de MO, homem-dias, faturamento, margem e histórico. Se não houver produção física ou planejamento, declare que a produtividade é inconclusiva e recomende qual dado acompanhar.`;
      const resposta=await chamarIA({modulo:"dre",prompt,contexto});
      if(pedido!==pedidoCFO.current)return;
      if(!resposta.ok)throw new Error(resposta.error||"O Gemini não respondeu.");
      setAvaliacaoCFOObra({...jsonDaRespostaIA(resposta.reply||resposta.answer),geradoEm:new Date().toISOString()});
      showToast("Avaliação do CFO gerada para a obra.");
    }catch(error){if(pedido===pedidoCFO.current)showToast(error.message||"Não foi possível gerar a avaliação do CFO.","error");}
    finally{if(pedido===pedidoCFO.current)setAvaliandoCFOObra(false);}
  };

  const movimentosDRE = useMemo(() => {
    const porId=new Map((data.obras||[]).map(obra=>[obra.id,obra.name]));
    const filters={
      ...(obraIdFixo||view==="obra"?{obraId:obraFinanceiraId}:{}),
      startDate:dreResumo.per0,endDate:dreResumo.perF,
      ...(periodoDRE==="mes"?{competence:dreResumo.ym}:{}),
    };
    return selectFinancialMovements(dreResumo.ledger,filters)
      .filter(item=>["revenue","cost","cash_in"].includes(item.natureza)||custoDaOrigem&&item.natureza==="cost_reversal")
      .map(item=>({
        ...item,obra:porId.get(item.obraId)||"Empresa",
        categoria:rotuloCategoria(data,item.categoria),
        natureza:item.natureza==="revenue"?"faturamento":item.natureza==="cash_in"?"recebido":"custo",
        valor:item.natureza==="cost_reversal"?-item.valor:item.valor,
      }));
  }, [data,periodoDRE,obraIdFixo,view,obraFinanceiraId,dreResumo,custoDaOrigem]);

  const movimentosDetalhe = useMemo(() => {
    const permitidos = detalheKpi==="faturamento" ? ["faturamento"]
      : detalheKpi==="recebido" ? ["recebido"]
      : detalheKpi==="custos" ? ["custo"] : ["faturamento","custo"];
    const busca=filtroDetalhe.busca.trim().toLocaleLowerCase("pt-BR");
    const fator = detalheKpi==="lucro" ? (x=>x.natureza==="custo"?-1:1) : (()=>1);
    return movimentosDRE.filter(x=>
      permitidos.includes(x.natureza) && (custoDaOrigem
      ? x.origem===custoDaOrigem.type&&custoDaOrigem.ids.has(String(x.sourceId))
      : (filtroDetalhe.categoria==="todos"||x.categoria===filtroDetalhe.categoria) &&
      (filtroDetalhe.obra==="todas"||x.obraId===filtroDetalhe.obra) &&
      (!busca||`${x.descricao} ${x.obra} ${x.documento}`.toLocaleLowerCase("pt-BR").includes(busca)))
    ).map(x=>({...x,valorExibido:x.valor*fator(x)})).sort((a,b)=>{
      if(filtroDetalhe.ordem==="valor_desc") return Math.abs(b.valorExibido)-Math.abs(a.valorExibido);
      if(filtroDetalhe.ordem==="valor_asc") return Math.abs(a.valorExibido)-Math.abs(b.valorExibido);
      return filtroDetalhe.ordem==="data_asc" ? a.data.localeCompare(b.data) : b.data.localeCompare(a.data);
    });
  },[movimentosDRE,detalheKpi,filtroDetalhe,custoDaOrigem]);

  const saveDesp = async() => {
    if(!podeLancarDespesa||expenseCommandPending)return;
    setExpenseCommandPending(true);
    try {
      const id=uid();
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
        idempotencyKey:`project-expense-create-${id}-${uid()}`,
        expectedVersion:0,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{expense:{...despForm,id}},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a despesa.");
      setDespModal(false);
      setDespForm({obraId:"",competencia:"",categoria:"material",descricao:"",valor:""});
      showToast("Despesa registrada.");
    } catch (error) {
      showToast(error.message||"Não foi possível registrar a despesa.","error");
    } finally {
      setExpenseCommandPending(false);
    }
  };

  const delDesp = async id => {
    if(!podeLancarDespesa||expenseCommandPending)return;
    const motivo=window.prompt("Motivo do cancelamento da despesa:");
    if(!String(motivo||"").trim())return;
    setExpenseCommandPending(true);
    try {
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.outrasDesp||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CANCELLED,
          idempotencyKey:`project-expense-cancel-${id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{expenseId:id,reason:motivo},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o cancelamento.");
      showToast("Despesa cancelada e preservada para auditoria.");
    } catch (error) {
      showToast(error.message || "Não foi possível cancelar a despesa.", "error");
    } finally {
      setExpenseCommandPending(false);
    }
  };

  //  Linha DRE reutilizável
  // Valores em coluna única: o recuo da direita é fixo (antes era indent*12 e ficava zero nas linhas de total).
  // Cor só para desvio: negativo em vermelho; o resto neutro. A cor da categoria não pinta mais o número.
  const DRERow = ({label,value,color=C.text,bold=false,indent=0,pct=null,marginBase=null}) => { const tom=Number(value)<0?C.red:C.text; return (
    <div style={{
      display:"flex",justifyContent:"space-between",alignItems:"center",
      padding:`${bold?"8px":"5px"} 12px 5px ${12+indent*12}px`,
      borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)22`,
      background:bold?"var(--arcd-surface-subtle)":"transparent",
    }}>
      <p style={{fontSize:"var(--arcd-type-body)",color:bold?"var(--arcd-text-primary)":"var(--arcd-text-secondary)",fontWeight:bold?600:400}}>{label}</p>
      <div style={{textAlign:"right",flexShrink:0,fontVariantNumeric:"tabular-nums"}}>
        <p style={{fontSize:bold?"var(--arcd-type-card-title)":"var(--arcd-type-body)",color:tom,fontWeight:600}}>{fmt(value)}</p>
        {(pct!==null||marginBase!==null)&&<p style={{fontSize:"var(--arcd-type-caption)",color:tom,marginTop:1}}>{marginBase===null?pct1(pct):dreMargin(marginBase,pct)}</p>}
      </div>
    </div>
  ); };
  const DRESection = ({title,color=C.yellow}) => (
    <div style={{background:`${color}15`,borderLeft:`var(--arcd-border-width) solid ${color}`,padding:"var(--arcd-space-1) var(--arcd-space-3)",marginTop:"var(--arcd-space-1)"}}>
      <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color,textTransform:"uppercase",letterSpacing:1}}>{title}</p>
    </div>
  );
  const DRESeparator = () => <div style={{height:1,background:`linear-gradient(90deg,transparent,${C.line},transparent)`,margin:"var(--arcd-space-1) 0"}}/>;

  //  DRE de uma obra (card)
  const renderObraDRE = (d, compact=false) => {
    if(!d.obra) return null;
    const lucroCor = (d.lucroBruto>0?C.green:d.lucroBruto<0?C.red:C.muted);
    const caixaCor = d.saldoCaixa>=0?C.blue:C.red;
    return (
      <div key={d.obra.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderLeft:`var(--arcd-border-width) solid ${lucroCor}`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
        {/* Header obra */}
        <div style={{background:`${lucroCor}10`,padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
          <div>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-card-title)"}}>{d.obra.name}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
              {CONTRACT_LABELS[d.obra.contractType]||"Contrato"}
              {d.obra.contractValue>0&&`  ${fmt(d.obra.contractValue)}`}
              {d.pctAvanco>0&&`  ${d.pctAvanco}% executado`}
            </p>
          </div>
          <div style={{textAlign:"right",flexShrink:0}}>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Lucro Bruto</p>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-section-title)",color:lucroCor,letterSpacing:.5}}>{fmt(d.lucroBruto)}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:lucroCor}}>{dreMargin(d.faturamento,d.margemBruta)}</p>
          </div>
        </div>

        {/* DRE */}
        <div style={{padding:"var(--arcd-space-2) 0"}}>
          <DRESection title="Receitas" color={C.green}/>
          <DRERow label="Faturamento emitido" value={d.faturamento} color={C.green} bold/>
          {d.equipReceita>0&&<DRERow label="↳ inclui locação de equip. (líq.)" value={d.equipLucro} color={C.blue} indent={1}/>}
          <DRERow label="Recebido em caixa"   value={d.recebido}    color={C.blue}  indent={1}/>
          <DRERow label="A receber"            value={d.aReceber}    color={d.aReceber>0?C.orange:C.muted} indent={1}/>

          <DRESection title="Custos Diretos" color={C.red}/>
          <DRERow label={`(-) MO própria · ${d.days?.length||0} dias no período`} value={d.moData.laborCost} color={C.orange} indent={1}/>
          <DRERow label="(-) Benefícios VT/VR" value={d.moData.benefitCost} color={C.muted}   indent={1}/>
          <DRERow label="(-) Terceirizados (obra)" value={d.tercCost}          color={C.purple}  indent={1}/>
          {d.tercPago>0&&(
            <div style={{padding:"var(--arcd-space-1) var(--arcd-space-3) var(--arcd-space-1) var(--arcd-space-6)",display:"flex",justifyContent:"space-between",alignItems:"center",opacity:.75}}>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontStyle:"italic"}}>↳ já pago em caixa (referência, não afeta a margem desta obra)</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:C.green,fontWeight:600}}>{fmt(d.tercPago)}</p>
            </div>
          )}
          {d.comprasCost>0&&<DRERow label="(-) Materiais reconhecidos por nota fiscal" value={d.comprasCost} color={C.yellowD} indent={1}/>}
          {Math.abs(d.transferCost||0)>0.004&&<DRERow label={d.transferCost>0?"(-) Material recebido de outra obra":"(+) Material enviado a outra obra"} value={Math.abs(d.transferCost)} color={C.yellowD} indent={1}/>}
          {d.rescTotal>0&&<DRERow label="(-) Rescisões" value={d.rescTotal} color={C.red} indent={1}/>}
          {d.equipCost>0&&<DRERow label="(-) Locação de equipamentos" value={d.equipCost} color={C.blue} indent={1}/>}
          {d.outrasTotal>0&&<DRERow label="(-) Outras despesas" value={d.outrasTotal} color={C.orange} indent={1}/>}
          <DRERow label="Total custos" value={d.totalCustos} color={C.red} bold/>
          {d.tercEmpresaObra>0&&(
            <div style={{padding:"var(--arcd-space-1) var(--arcd-space-3) var(--arcd-space-1) var(--arcd-space-6)",display:"flex",justifyContent:"space-between",alignItems:"center",opacity:.75}}>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontStyle:"italic"}}>Terceirizados pagos pela empresa (referência, não afeta a margem desta obra)</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontWeight:600}}>{fmt(d.tercEmpresaObra)}</p>
            </div>
          )}

          <DRESeparator/>
          <DRERow label="Lucro Bruto" value={d.lucroBruto} color={lucroCor} bold pct={d.margemBruta} marginBase={d.faturamento}/>
          <DRERow label="Saldo de Caixa" value={d.saldoCaixa} color={caixaCor} bold pct={d.margemCaixa} marginBase={d.recebido}/>

          {!compact && d.obra.contractValue>0&&(<>
            <DRESection title="Posição do Contrato (Acumulado)" color={C.blue}/>
            <DRERow label="Contrato total"    value={d.contratoTotal}  color={C.subtle}/>
            <DRERow label="Faturado acumulado" value={d.faturadoAcum} color={C.blue}  pct={d.pctFaturado}/>
            <DRERow label="Recebido acumulado" value={d.recebidoAcum} color={C.green} pct={d.pctRecebido}/>
            <DRERow label="A receber (acum.)"  value={d.aReceberAcum} color={d.aReceberAcum>0?C.orange:C.muted}/>
            <DRERow label="Backlog disponível"  value={d.backlog}      color={d.backlog>0?C.yellow:C.muted}/>
            {/* Barra de progresso do contrato */}
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3) var(--arcd-space-1)"}}>
              <div style={{height:5,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden",marginBottom:"var(--arcd-space-half)"}}>
                <div style={{height:"100%",width:`${Math.min(d.pctFaturado,100)}%`,background:C.blue,borderRadius:"var(--arcd-radius-pill)"}}/>
              </div>
              <div style={{height:3,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}>
                <div style={{height:"100%",width:`${Math.min(d.pctRecebido,100)}%`,background:C.green,borderRadius:"var(--arcd-radius-pill)"}}/>
              </div>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}> Faturado {d.pctFaturado.toFixed(0)}%  <span style={{color:C.green}}></span> Recebido {d.pctRecebido.toFixed(0)}%</p>
            </div>
          </>)}

          {/* Outras despesas detalhadas */}
          {!compact && d.outrasDesp.length>0&&(
            <div style={{padding:"var(--arcd-space-1) var(--arcd-space-3) var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600,marginBottom:"var(--arcd-space-1)"}}>Detalhamento outras despesas</p>
              {d.outrasDesp.map(x=>(
                <div key={x.id} style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",padding:"var(--arcd-space-half) 0"}}>
                  <span>{x.descricao||x.categoria} <span style={{color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-caption)"}}>({fmtDateFull(x.competencia+"-01")})</span></span>
                  <div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                    <span style={{color:C.orange,fontWeight:600}}>{fmt(x.valor)}</span>
                    <button disabled={expenseCommandPending} onClick={()=>delDesp(x.id)} style={{background:"transparent",border:0,color:"var(--arcd-text-secondary)",cursor:"pointer",fontSize:"var(--arcd-type-control)",padding:0}}>x</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  //  PDF do DRE
  const gerarPDF = () => {
    if(bloquearPdfObra)return;
    const isConsolidado = view==="consolidado"||view==="historico";
    const resumoPdf = isConsolidado ? dre : dreObra;
    const titulo = isConsolidado ? `DRE Consolidado - ${period}` : `DRE ${dreObra.obra?.name||""} - ${period}`;

    const dreTableRows = (obj,cashBase) => `
      <tr class="sec"><td colspan="2">RECEITAS</td></tr>
      <tr class="entry"><td>Faturamento emitido (medições)</td><td class="val pos">R$ ${fmt2(obj.faturamento)}</td></tr>
      <tr class="entry sub"><td>&nbsp;&nbsp;Recebido em caixa</td><td class="val">R$ ${fmt2(obj.recebido||0)}</td></tr>
      <tr class="entry sub"><td>&nbsp;&nbsp;A receber</td><td class="val warn">R$ ${fmt2(obj.aReceber||0)}</td></tr>
      ${(obj.equipReceita||0)>0?`<tr class="entry sub"><td>&nbsp;&nbsp;↳ inclui locação de equip. (líq.)</td><td class="val">R$ ${fmt2(obj.equipLucro||0)}</td></tr>`:""}
      <tr class="sec"><td colspan="2">CUSTOS DIRETOS</td></tr>
      <tr class="entry"><td>(-) Mão de obra própria</td><td class="val neg">R$ ${fmt2(obj.laborCost||obj.moData?.laborCost||0)}</td></tr>
      <tr class="entry sub"><td>&nbsp;&nbsp;(-) Benefícios (VT/VR)</td><td class="val">R$ ${fmt2(obj.benefitCost||obj.moData?.benefitCost||0)}</td></tr>
      <tr class="entry"><td>(-) Terceirizados${obj.tercEmpresa!==undefined?" (obras)":""}</td><td class="val neg">R$ ${fmt2(obj.tercCost||0)}</td></tr>
      ${(obj.tercEmpresa||0)>0?`<tr class="entry"><td>(-) Terceirizados (empresa)</td><td class="val neg">R$ ${fmt2(obj.tercEmpresa)}</td></tr>`:""}
      ${(obj.comprasCost||0)>0?`<tr class="entry"><td>(-) Materiais reconhecidos por nota fiscal</td><td class="val neg">R$ ${fmt2(obj.comprasCost)}</td></tr>`:""}
      ${Math.abs(obj.transferCost||0)>0.004?`<tr class="entry"><td>${obj.transferCost>0?"(-) Material recebido de outra obra":"(+) Material enviado a outra obra"}</td><td class="val neg">R$ ${fmt2(Math.abs(obj.transferCost))}</td></tr>`:""}
      ${(obj.tercEmpresaObra||0)>0?`<tr class="entry sub"><td>&nbsp;&nbsp;Terceirizados (empresa, referência)</td><td class="val">R$ ${fmt2(obj.tercEmpresaObra)}</td></tr>`:""}
      ${(obj.rescTotal||0)>0?`<tr class="entry"><td>(-) Rescisões</td><td class="val neg">R$ ${fmt2(obj.rescTotal)}</td></tr>`:""}
      ${(obj.equipCost||0)>0?`<tr class="entry"><td>(-) Locação de equipamentos</td><td class="val neg">R$ ${fmt2(obj.equipCost)}</td></tr>`:""}
      ${(obj.outrasTotal||0)>0?`<tr class="entry"><td>(-) Outras despesas</td><td class="val neg">R$ ${fmt2(obj.outrasTotal)}</td></tr>`:""}
      <tr class="subtotal"><td>Total Custos</td><td class="val neg">R$ ${fmt2(obj.totalCustos||0)}</td></tr>
      <tr class="result ${(obj.lucroBruto||0)>=0?"pos":"neg"}">
        <td><strong>LUCRO BRUTO</strong></td>
        <td class="val"><strong>R$ ${fmt2(obj.lucroBruto||0)} (${dreMargin(obj.faturamento,obj.margemBruta)})</strong></td>
      </tr>
      <tr class="result ${(obj.saldoCaixa||0)>=0?"caixa":"neg"}">
        <td>Saldo de Caixa</td>
        <td class="val">R$ ${fmt2(obj.saldoCaixa||0)} (${dreMargin(cashBase,obj.margemCaixa)})</td>
      </tr>`;

    const obrasSect = isConsolidado ? dre.obras.map(o=>`
      <h3 style="font-size:13px;margin:18px 0 6px;border-bottom:1px solid #ddd;padding-bottom:4px">${escapeHtml(o.obra?.name||"")}</h3>
      <table class="dre-table"><tbody>${dreTableRows(o, o.recebido)}</tbody></table>`).join("") : "";

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>${escapeHtml(titulo)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,sans-serif;color:#111;background:#fff;padding:28px;font-size:11px}
.print-btn{position:fixed;top:10px;right:10px;background:#080808;color:#f6d833;border:none;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer}
.page-header{display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:3px solid #080808;margin-bottom:20px}
.logo-box{background:#080808;color:#f6d833;padding:10px 16px;font-family:Georgia,serif;font-size:24px;font-weight:900;letter-spacing:2px;flex-shrink:0}
.company h1{font-size:16px;font-weight:900}.company p{font-size:10px;color:#666;margin-top:2px}
.period{font-size:18px;font-weight:900;text-align:right;flex:1}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0;page-break-inside:avoid}
.kpi{border:1px solid #ddd;padding:10px 12px;border-top:3px solid #999}
.kpi.green{border-top-color:#16a34a}.kpi.blue{border-top-color:#2563eb}.kpi.red{border-top-color:#dc2626}.kpi.purple{border-top-color:#9333ea}
.kpi-l{font-size:9px;font-weight:700;text-transform:uppercase;color:#777;letter-spacing:.5px}
.kpi-v{font-size:16px;font-weight:900;margin-top:4px}
.dre-table{width:100%;border-collapse:collapse;margin:10px 0}
.dre-table td{padding:5px 8px;border-bottom:1px solid #f0f0f0;font-size:11px}
.dre-table td.val{text-align:right;font-weight:700;min-width:120px}
.dre-table .pos{color:#16a34a}.dre-table .neg{color:#dc2626}.dre-table .warn{color:#d97706}.dre-table .caixa{color:#2563eb}
.dre-table .sec td{background:#f3f4f6;font-weight:700;font-size:9px;text-transform:uppercase;letter-spacing:.7px;color:#555;padding:4px 8px}
.dre-table .sub td{color:#888;font-style:italic}
.dre-table .subtotal td{font-weight:900;background:#fef2f2;border-top:2px solid #fca5a5}
.dre-table .result td{font-size:13px;font-weight:900;border-top:2px solid #111}
.dre-table .result.pos td{color:#16a34a}.dre-table .result.neg td{color:#dc2626}.dre-table .result.caixa td{color:#2563eb}
h2{font-size:14px;font-weight:900;margin:20px 0 8px;text-transform:uppercase;letter-spacing:.8px;border-bottom:1.5px solid #111;padding-bottom:5px}
h3{font-size:12px;font-weight:900;color:#2563eb}
.footer{margin-top:28px;text-align:center;font-size:9px;color:#bbb;border-top:1px solid #eee;padding-top:8px}
@media print{.print-btn{display:none!important}}
</style></head>
<body>
<button class="print-btn" onclick="window.print()"> Imprimir / PDF</button>
<div class="page-header">
  <div class="logo-box">ArcD</div>
  <div class="company">
    <h1>${escapeHtml(data.config.companyName||"ArcD Construtora")}</h1>
    ${data.config.cnpj?`<p>CNPJ: ${escapeHtml(data.config.cnpj)}</p>`:""}
    <p>DRE Gerencial - Demonstrativo de Resultado</p>
  </div>
  <div class="period">${escapeHtml(titulo.split("-").pop())}</div>
</div>

<div class="kpis">
  <div class="kpi green"><p class="kpi-l">Faturamento</p><p class="kpi-v">R$ ${fmt2(resumoPdf.faturamento)}</p></div>
  <div class="kpi blue"><p class="kpi-l">Recebido</p><p class="kpi-v">R$ ${fmt2(resumoPdf.recebido)}</p></div>
  <div class="kpi red"><p class="kpi-l">Total Custos</p><p class="kpi-v">R$ ${fmt2(resumoPdf.totalCustos)}</p></div>
  <div class="kpi ${resumoPdf.lucroBruto>=0?"green":"red"}"><p class="kpi-l">Lucro Bruto</p><p class="kpi-v">R$ ${fmt2(resumoPdf.lucroBruto)}</p></div>
</div>

<h2>${isConsolidado?"DRE Consolidado":"DRE - "+escapeHtml(dreObra.obra?.name||"")}</h2>
<table class="dre-table"><tbody>${dreTableRows(resumoPdf, isConsolidado?resumoPdf.entradasCaixa:resumoPdf.recebido)}</tbody></table>

${isConsolidado&&dre.obras.length>1?`<h2>Detalhamento por Obra</h2>${obrasSect}`:""}

<div class="footer">Gerado por MARCELL · ${new Date().toLocaleString("pt-BR")}</div>
</body></html>`;
    openReportPreview(html);
  };

  //  Excel do DRE
  const exportXLS = async () => {
    await carregarXLSX();
    const wb = XLSX.utils.book_new();
    const dreRows = (obj,cashBase) => [
      ["RECEITAS"],
      ["Faturamento emitido", obj.faturamento],
      ["Recebido em caixa",   obj.recebido||0],
      ["A receber",           obj.aReceber||0],
      ["CUSTOS DIRETOS"],
      ["(-) MO própria",      obj.laborCost||obj.moData?.laborCost||0],
      ["(-) Benefícios",      obj.benefitCost||obj.moData?.benefitCost||0],
      ["(-) Terceirizados",   obj.tercCost||0],
      ...((obj.tercEmpresa||0)>0 ? [["(-) Terceirizados (empresa)", obj.tercEmpresa]] : []),
      ...((obj.comprasCost||0)>0 ? [["(-) Materiais reconhecidos por nota fiscal", obj.comprasCost]] : []),
      ...(Math.abs(obj.transferCost||0)>0.004 ? [[obj.transferCost>0?"(-) Material recebido de outra obra":"(+) Material enviado a outra obra", Math.abs(obj.transferCost)]] : []),
      ...((obj.tercEmpresaObra||0)>0 ? [["Terceirizados (empresa, referência)", obj.tercEmpresaObra]] : []),
      ["(-) Rescisões",       obj.rescTotal||0],
      ["(-) Outras despesas", obj.outrasTotal||0],
      ["Total Custos",        obj.totalCustos||0],
      ["LUCRO BRUTO",         obj.lucroBruto||0],
      ["Margem Bruta %",      dreMargin(obj.faturamento,obj.margemBruta)],
      ["Saldo de Caixa",      obj.saldoCaixa||0],
      ["Margem de Caixa %",   dreMargin(cashBase,obj.margemCaixa)],
    ];
    const ws1=XLSX.utils.aoa_to_sheet([[`DRE Consolidado - ${period}`],[],["Linha","Valor"],...dreRows(dre,dre.entradasCaixa)]);
    ws1["!cols"]=[30,14].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,ws1,"DRE Consolidado");

    // Uma aba por obra
    dre.obras.forEach(o=>{
      if(!o.obra) return;
      const ws=XLSX.utils.aoa_to_sheet([[`DRE - ${o.obra.name} - ${period}`],[],["Linha","Valor"],...dreRows(o,o.recebido)]);
      ws["!cols"]=[30,14].map(w=>({wch:w}));
      XLSX.utils.book_append_sheet(wb,ws,(o.obra.name||"Obra").slice(0,30));
    });

    // Histórico
    const histHeader=["Mês","Faturamento","Recebido","Custos","Lucro Bruto","Margem %"];
    const histBody=hist.map(h=>[h.mes,h.faturamento,h.recebido,h.totalCustos,h.lucroBruto,dreMargin(h.faturamento,h.margemBruta)]);
    const wsH=XLSX.utils.aoa_to_sheet([["Histórico 6 meses"],[],histHeader,...histBody]);
    wsH["!cols"]=[14,14,12,12,14,10].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,wsH,"Histórico");

    await XLSX.writeFile(wb,`arcd-dre-${year}-${String(month+1).padStart(2,"0")}.xlsx`);
    showToast("Excel DRE gerado!");
  };

  //  RENDER
  const mudarVisaoDRE = (proximaVisao) => {
    setView(proximaVisao);
    if (proximaVisao === "historico") setPeriodoDRE("mes");
  };
  const dreViews=[
    ["consolidado","Consolidado","Visão geral de todas as obras"],
    ["obra","Por obra","Detalhamento individual"],
    ["historico","Evolução mensal","Comparativo dos últimos meses"],
  ];
  const dreWorkSelector=<Sel label="Obra em análise" value={selObra} onChange={setSelObra} options={data.obras.map(o=>({v:o.id,l:o.name}))}/>;
  const despesasVisiveis=(data.outrasDesp||[]).filter(d=>
    d.competencia===`${year}-${String(month+1).padStart(2,"0")}`&&
    (!(obraIdFixo||view==="obra")||d.obraId===obraFinanceiraId));

  return (
    <div className="anim dre-page" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>

      <PageHero
        eyebrow="Demonstrativo gerencial"
        title="DRE por Obra"
        description="Faturamento, custos, resultado, caixa e posição dos contratos."
      />
      <ScopeNote title="Recorte deste DRE">{obraIdFixo||view==='obra'?`Obra ${data.obras.find(o=>o.id===obraFinanceiraId)?.name||'não disponível'}`:'Consolidado do seu acesso'} · {view==='historico'?`Evolução mensal até ${fullMonth(month)} ${year}`:`${fullMonth(month)} ${year} · ${periodoDRE==='mes'?'mês completo':periodoDRE==='q1'?'1ª quinzena (06–20)':'2ª quinzena (21–05)'}`}.</ScopeNote>

      <section ref={dreControls} className="dre-toolbar" aria-label="Filtros e visualização do DRE">
        {!isDesktop&&!obraIdFixo&&<Sel label="Visão do DRE" value={view} onChange={mudarVisaoDRE} options={dreViews.map(([v,l])=>({v,l}))}/>}
        {!isDesktop&&!obraIdFixo&&view==="obra"&&dreWorkSelector}
        <TaskDisclosure enabled={!isDesktop} summary={`Período de análise · ${period}`}>
        <div className="dre-toolbar-heading">
          <div>
            <p>Período de análise</p>
            <span>Escolha a competência e a mesma régua usada na folha.</span>
          </div>
          <span className="dre-toolbar-period">{period}</span>
        </div>

        <div className="dre-period-controls">
          <Sel label="Ano" value={String(year)} onChange={v=>setYear(Number(v))} options={years}/>
          <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={Array.from({length:12},(_,i)=>({v:String(i),l:fullMonth(i)}))}/>
          <Sel label="Apuração" value={periodoDRE} onChange={setPeriodoDRE} disabled={view==="historico"} options={[
            {v:"mes",l:"Mês completo (01 ao último dia)"},
            {v:"q1",l:"1ª quinzena da folha (06–20)"},
            {v:"q2",l:"2ª quinzena da folha (21–05)"},
          ]}/>
        </div>

        <div className="dre-period-note">
          <Ic n="info" s={14}/>
          <p><b>Base da mão de obra:</b> {periodoDRE==="mes"
            ?"mês civil. Inclui partes de três ciclos de folha; não deve ser comparado diretamente com uma única quinzena."
            :`mesmos dias da Folha de Pagamento: ${fmtDate(dreObra.per0||dre.per0)} a ${fmtDate(dreObra.perF||dre.perF)}.`}</p>
        </div>
        </TaskDisclosure>
        {isDesktop&&!obraIdFixo&&<TabRow equal tabs={dreViews} active={view} onChange={mudarVisaoDRE}/>}
        {isDesktop&&!obraIdFixo&&view==="obra"&&<div className="dre-work-selector">{dreWorkSelector}</div>}
      </section>

      <DreReconciliationManager key={view==="obra"?obraFinanceiraId:"consolidado"} data={data} update={update}
        currentUser={currentUser} obraId={view==="obra"?obraFinanceiraId:""}/>

      {exibirAvisoCalculoLocal&&<Alert variant="warning" role="status">
        <AlertTitle>Cálculo local da obra</AlertTitle>
        <AlertDescription>
          <p>O razão financeiro não retornou os valores desta obra no período. Os valores abaixo foram calculados com os dados disponíveis no app. O PDF será liberado quando o razão retornar o demonstrativo.</p>
          <Btn v="ghost" onClick={()=>setTentativaDRE(tentativa=>tentativa+1)}>Tentar novamente</Btn>
        </AlertDescription>
      </Alert>}
      {carregandoObra?<LoadingState label="o DRE da obra"/>:<>
      {/* KPI cards do recorte atual */}
      <div className="dre-kpi-grid">
        {[
          ["faturamento","Faturamento",  dreResumo.faturamento,  `${period}`],
          ["recebido","Recebido",     dreResumo.recebido,     `a receber: ${fmt(dreResumo.aReceber)}`],
          ["custos","Total de custos", dreResumo.totalCustos,  `MO + terceiros + outros`],
          ["lucro","Lucro bruto",  dreResumo.lucroBruto,   `margem ${dreMargin(dreResumo.faturamento,dreResumo.margemBruta)}`],
        ].map(([k,l,v,s])=>(
          <button type="button" className="dre-kpi-card" key={l} onClick={()=>{setDetalheKpi(k);setFiltroDetalhe({busca:"",categoria:"todos",obra:"todas",ordem:"data_desc"});}}>
            <p>{l}</p>
            <p data-tone={k==="lucro"&&v<0?"danger":undefined}>{fmt(v)}</p>
            <span className="dre-kpi-footer"><span>{s}</span><b>Ver movimentos <span aria-hidden="true">→</span></b></span>
          </button>
        ))}
      </div>

      {/*  VIEW: CONSOLIDADO  */}
      {view==="consolidado"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
          <TaskDisclosure summary="Demonstrativo consolidado completo" defaultOpen={isDesktop}><div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:`${C.green}10`,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
              <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-card-title)",color:C.green,textTransform:"uppercase"}}>DRE Consolidado - {period}</p>
            </div>
            <DRESection title="Receitas" color={C.green}/>
            <DRERow label="Faturamento total" value={dre.faturamento} color={C.green} bold/>
            <DRERow label="Recebido em caixa"  value={dre.recebido}    color={C.blue}  indent={1}/>
            <DRERow label="A receber"           value={dre.aReceber}    color={dre.aReceber>0?C.orange:C.muted} indent={1}/>
            <DRESection title="Custos Diretos" color={C.red}/>
            <DRERow label={`(-) MO própria · ${dre.days?.length||0} dias no período`} value={dre.laborCost} color={C.orange} indent={1}/>
            <DRERow label="(-) Benefícios VT/VR" value={dre.benefitCost}  color={C.muted}  indent={1}/>
            <DRERow label="(-) Terceirizados (obras)" value={dre.tercCost}     color={C.purple} indent={1}/>
            {dre.tercEmpresa>0&&<DRERow label="(-) Terceirizados (empresa)" value={dre.tercEmpresa} color={C.purple} indent={1}/>}
            {dre.comprasCost>0&&<DRERow label="(-) Materiais reconhecidos por nota fiscal" value={dre.comprasCost} color={C.yellowD} indent={1}/>}
            {Math.abs(dre.transferCost||0)>0.004&&<DRERow label={dre.transferCost>0?"(-) Material recebido de outra obra":"(+) Material enviado a outra obra"} value={Math.abs(dre.transferCost)} color={C.yellowD} indent={1}/>}
            {dre.rescTotal>0&&<DRERow label="(-) Rescisões" value={dre.rescTotal} color={C.red} indent={1}/>}
            {dre.outrasTotal>0&&<DRERow label="(-) Outras despesas" value={dre.outrasTotal} color={C.orange} indent={1}/>}
            <DRERow label="Total custos" value={dre.totalCustos} color={C.red} bold/>
            <DRESeparator/>
            <DRERow label="LUCRO BRUTO" value={dre.lucroBruto} color={(dre.lucroBruto>0?C.green:dre.lucroBruto<0?C.red:C.muted)} bold pct={dre.margemBruta} marginBase={dre.faturamento}/>
            <DRERow label="Saldo de Caixa" value={dre.saldoCaixa} color={dre.saldoCaixa>=0?C.blue:C.red} bold pct={dre.margemCaixa} marginBase={dre.entradasCaixa}/>
            <DRESection title="Posição Acumulada (Todas as Obras)" color={C.blue}/>
            <DRERow label="Faturado acumulado" value={dre.faturadoAcum} color={C.blue}/>
            <DRERow label="Recebido acumulado" value={dre.recebidoAcum} color={C.green}/>
            <DRERow label="Backlog disponível"  value={dre.backlog}      color={dre.backlog>0?C.yellow:C.muted}/>
          </div>

          </TaskDisclosure>
          <TaskDisclosure summary="Gráficos do consolidado" defaultOpen={isDesktop}>
          {/* Gráfico: Faturamento vs Lucro 6 meses */}
          <Suspense fallback={<LoadingState label="gráfico"/>}>
            <LazyDreFaturamentoResultadoChart hist={hist}/>
          </Suspense>

          {/* Distribuição de custos */}
          <Suspense fallback={<LoadingState label="gráfico"/>}>
            <LazyDreDistribuicaoCustosChart dre={dre}/>
          </Suspense>

          </TaskDisclosure>
          {/* Por obra compact */}
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:1}}>Resumo por obra</p>
          <Inp label="Pesquisar obra no resumo do DRE" value={dreWorkSearch} onChange={setDreWorkSearch}/>
          <ScopeNote title="Resumo por obra">A busca e a paginação não alteram os totais consolidados nem o relatório exportado.</ScopeNote>
          <RecordListPagination pagination={dreWorksPage} label="obras no DRE"/>
          {dreWorksPage.rows.map(o=>isDesktop?renderObraDRE(o,true):o.obra&&
            <RecordAction key={o.obra.id} className="w-full" onClick={()=>{
              setSelObra(o.obra.id);mudarVisaoDRE("obra");
              requestAnimationFrame(()=>dreControls.current?.querySelector("select")?.focus());
            }}>
              <span className="grid gap-1">
                <strong><span className="sr-only">Abrir DRE de </span>{o.obra.name}</strong>
                <span>Lucro bruto {fmt(o.lucroBruto)} · Margem {dreMargin(o.faturamento,o.margemBruta)}</span>
              </span>
            </RecordAction>)}
        </div>
      )}

      {/*  VIEW: POR OBRA  */}
      {view==="obra"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          {!isDesktop&&<TaskDisclosure summary="Demonstrativo da obra">{renderObraDRE(dreObra,false)}</TaskDisclosure>}
          <TaskDisclosure enabled={!isDesktop} summary="Avaliação do CFO">
          <section className="dre-ai-full-report" style={{marginTop:0}}>
            <header>
              <div><p>Gemini · direção financeira</p><h3>Avaliação do CFO</h3></div>
              <button type="button" onClick={analisarObraComoCFO} disabled={avaliandoCFOObra}><Ic n="brain" s={12}/> {avaliandoCFOObra?"Analisando...":avaliacaoCFOObra?"Atualizar avaliação":"Analisar esta obra"}</button>
            </header>
            <div className="dre-ai-indicators">
              <div><span>Pessoas no período</span><strong>{equipeObra.pessoas}</strong><small>com presença registrada na obra</small></div>
              <div><span>Homem-dias</span><strong>{equipeObra.homemDias.toFixed(1)}</strong><small>presenças integrais e meios dias</small></div>
              <div><span>Custo de mão de obra</span><strong>{fmt(dreObra.moData.laborCost+dreObra.moData.benefitCost)}</strong><small>folha e benefícios no período</small></div>
              <div><span>Histórico analisado</span><strong>6 meses</strong><small>faturamento, caixa, custo e margem</small></div>
            </div>
            {!avaliacaoCFOObra?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55,marginTop:"var(--arcd-space-2)"}}>O CFO cruza resultado, caixa, custo da equipe, homem-dias e evolução mensal. Quando faltarem avanço físico ou produção executada, ele indicará que não há base para afirmar excesso de pessoal.</p>:<>
              <div className="dre-ai-conclusion" style={{marginTop:"var(--arcd-space-2)"}}><span>Veredicto · {avaliacaoCFOObra.veredicto||"inconclusivo"}</span><p>{avaliacaoCFOObra.avaliacao}</p></div>
              <div className="dre-ai-diagnosis-grid">
                <article><span>Mão de obra · {avaliacaoCFOObra.maoDeObra?.veredicto||"inconclusivo"}</span><p>{avaliacaoCFOObra.maoDeObra?.analise}</p><small>{avaliacaoCFOObra.maoDeObra?.decisao}</small></article>
                <article><span>Evolução mês a mês · {avaliacaoCFOObra.historico?.tendencia||"inconclusiva"}</span><p>{avaliacaoCFOObra.historico?.leitura}</p><small>Melhor: {avaliacaoCFOObra.historico?.melhorMes||"—"} · Pior: {avaliacaoCFOObra.historico?.piorMes||"—"}</small></article>
              </div>
              <p className="dre-ai-report-label">Decisões recomendadas</p>
              <div className="dre-ai-action-plan">{(avaliacaoCFOObra.decisoes||[]).map((x,i)=><article key={`${x.prioridade}-${i}`}><span>{x.prazo}</span><div><strong>{x.prioridade}. {x.acao}</strong><small>{x.impactoEsperado} · Indicador: {x.indicador}</small></div></article>)}</div>
              {avaliacaoCFOObra.conclusao&&<div className="dre-ai-conclusion"><span>Conclusão do CFO</span><p>{avaliacaoCFOObra.conclusao}</p></div>}
              {(avaliacaoCFOObra.dadosFaltantes||[]).length>0&&<><p className="dre-ai-report-label">Dados necessários para uma decisão mais precisa</p><ul>{avaliacaoCFOObra.dadosFaltantes.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
            </>}
          </section>
          </TaskDisclosure>
          {isDesktop&&renderObraDRE(dreObra,false)}
        </div>
      )}

      </>}
      {/*  VIEW: HISTÓRICO  */}
      {view==="historico"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr",gap:"var(--arcd-space-1)"}}>
              {["Mês","Faturamento","Recebido","Lucro","Margem"].map(h=>(
                <p key={h} style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{h}</p>
              ))}
            </div>
            {hist.map((h,i)=>(
              <div key={i} style={{
                padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:i<hist.length-1?`var(--arcd-border-width) solid var(--arcd-border-subtle)22`:"none",
                display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr",gap:"var(--arcd-space-1)",
                background:h.m===month&&h.y===year?`${C.yellow}0a`:"transparent",
              }}>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:h.m===month&&h.y===year?600:500,color:h.m===month&&h.y===year?C.yellow:"var(--arcd-text-primary)"}}>{h.mes}{h.m===month&&h.y===year?" ":""}</p>
                <p style={{fontSize:"var(--arcd-type-body)",color:C.green,fontWeight:600}}>{fmt(h.faturamento)}</p>
                <p style={{fontSize:"var(--arcd-type-body)",color:C.blue}}>{fmt(h.recebido)}</p>
                <p style={{fontSize:"var(--arcd-type-body)",color:(h.lucroBruto>0?C.green:h.lucroBruto<0?C.red:C.muted),fontWeight:600}}>{fmt(h.lucroBruto)}</p>
                <p style={{fontSize:"var(--arcd-type-body)",color:(h.margemBruta>0?C.green:h.margemBruta<0?C.red:C.muted),fontWeight:600}}>{dreMargin(h.faturamento,h.margemBruta)}</p>
              </div>
            ))}
          </div>
          {/* Gráfico margem */}
          <Suspense fallback={<LoadingState label="gráfico"/>}>
            <LazyDreMargemChart hist={hist}/>
          </Suspense>
        </div>
      )}

      {/* Botão: lançar outras despesas */}
      {podeLancarDespesa&&<button onClick={()=>{setDespForm({obraId:obraFinanceiraId||data.obras[0]?.id||"",competencia:`${year}-${String(month+1).padStart(2,"0")}`,categoria:"material",descricao:"",valor:""});setDespModal(true);}} style={{
        background:`${C.orange}10`,border:`var(--arcd-border-width) dashed ${C.orange}66`,borderRadius:"var(--arcd-box-radius)",
        color:C.orange,padding:"var(--arcd-space-2) var(--arcd-space-3)",cursor:"pointer",fontFamily:"var(--arcd-font-sans)",
        fontWeight:600,fontSize:"var(--arcd-type-control)",letterSpacing:.5,textAlign:"left",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",
      }}>
        <Ic n="plus" color={C.orange}/> Lançar outras despesas (materiais, equipamentos, taxas...)
      </button>}

      {/* Outras despesas do mês */}
      {!carregandoObra&&despesasVisiveis.length>0&&(
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
          <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,background:`${C.orange}10`}}>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-body)",color:C.orange,textTransform:"uppercase"}}>Outras despesas - {period}</p>
          </div>
          {despesasVisiveis.map(d=>(
            <div key={d.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)22`}}>
              <div>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600}}>{d.descricao||d.categoria}</p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{rotuloCategoria(data, d.categoria)}  {data.obras.find(o=>o.id===d.obraId)?.name||"-"}</p>
              </div>
              <div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                <p style={{color:C.orange,fontWeight:600}}>{fmt(d.valor)}</p>
                {podeLancarDespesa&&<Btn size="sm" v="danger" disabled={expenseCommandPending} onClick={()=>delDesp(d.id)}><Ic n="trash"/></Btn>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Exportações */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
        <Btn onClick={gerarPDF} disabled={bloquearPdfObra} v="secondary" full><Ic n="file"/> DRE PDF</Btn>
        <Btn onClick={exportXLS} disabled={carregandoObra} v="success" full><Ic n="download"/> Excel Completo</Btn>
      </div>

      {detalheKpi&&!carregandoObra&&(
        <Modal title={custoDaOrigem?(custoDaOrigem.type==="medicao_terceiro"?"Custo da medição no DRE":"Custos da compra no DRE"):{
          faturamento:"Detalhamento do faturamento",recebido:"Recebimentos do período",
          custos:"Pagamentos e custos do período",lucro:"Composição do lucro bruto",
        }[detalheKpi]} onClose={()=>{setDetalheKpi("");setOrigemCusto(null);}} wide>
          <div className="dre-detail">
            <div className="dre-detail-context">
              <div>
                <p>{period}</p>
                <span>{view==="obra" ? dreObra.obra?.name : "Todas as obras"} · movimentos da base carregada</span>
              </div>
              <strong>{fmt(movimentosDetalhe.reduce((s,x)=>s+x.valorExibido,0))}</strong>
            </div>
            {detalheKpi==="custos"&&view==="obra"&&periodoDRE==="mes"&&obraFinanceiraId&&<WorkDreCostEvidence
              key={JSON.stringify([obraFinanceiraId,year,month,custoDaOrigem?.type,[...(custoDaOrigem?.ids||[])]])}
              obraId={obraFinanceiraId} year={year} month={month} origin={custoDaOrigem}/>}
            {custoDaOrigem?<p>{custoDaOrigem.type==="medicao_terceiro"?"Medição de origem, na obra e competência selecionadas.":"Notas vinculadas à compra, na obra e competência selecionadas."}</p>:<div className="dre-detail-filters">
              <label className="dre-detail-search">
                <span>Buscar</span>
                <StandardInput value={filtroDetalhe.busca} onChange={e=>setFiltroDetalhe(f=>({...f,busca:e.target.value}))} placeholder="Descrição, obra ou documento"/>
              </label>
              <Sel label="Categoria" value={filtroDetalhe.categoria} onChange={v=>setFiltroDetalhe(f=>({...f,categoria:v}))}
                options={[{v:"todos",l:"Todas"},...Array.from(new Set(movimentosDRE.map(x=>x.categoria))).sort().map(x=>({v:x,l:x}))]}/>
              {!obraIdFixo&&view!=="obra"&&<Sel label="Obra" value={filtroDetalhe.obra} onChange={v=>setFiltroDetalhe(f=>({...f,obra:v}))}
                options={[{v:"todas",l:"Todas as obras"},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>}
              <Sel label="Ordenar" value={filtroDetalhe.ordem} onChange={v=>setFiltroDetalhe(f=>({...f,ordem:v}))} options={[
                {v:"data_desc",l:"Mais recentes"},{v:"data_asc",l:"Mais antigos"},
                {v:"valor_desc",l:"Maior valor"},{v:"valor_asc",l:"Menor valor"},
              ]}/>
            </div>}
            <div className="dre-detail-list" role="table" aria-label="Movimentos financeiros">
              <div className="dre-detail-row dre-detail-head arcd-sticky-table-header" role="row">
                <span>Data</span><span>Movimento</span><span>Obra</span><span>Categoria</span><span>Valor</span>
              </div>
              {movimentosDetalhe.length ? movimentosDetalhe.map(x=>(
                <div className="dre-detail-row" role="row" key={x.id}>
                  <span data-label="Data">{fmtDate(x.data)}</span>
                  <span data-label="Movimento"><b>{x.descricao}</b>{x.documento&&<small>{x.documento}</small>}</span>
                  <span data-label="Obra">{x.obra}</span>
                  <span data-label="Categoria"><em>{x.categoria}</em></span>
                  <span data-label="Valor" className={x.valorExibido<0?"is-negative":"is-positive"}>{fmt(x.valorExibido)}</span>
                </div>
              )):<div className="dre-detail-empty"><Ic n="search" s={20}/><p>Nenhum movimento encontrado com estes filtros.</p></div>}
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: outras despesas */}
      <DesignSystemDialog open={podeLancarDespesa&&despModal} onOpenChange={setDespModal} title="Lançar Outras Despesas">
        <div style={{display:"grid",gap:"var(--arcd-space-2)"}}>
          {obraIdFixo
            ? <DesignSystemInput label="Obra" value={data.obras.find(o=>o.id===obraIdFixo)?.name||"Obra atual"} onChange={()=>{}} disabled/>
            : <DesignSystemSelect label="Obra" required value={despForm.obraId} onChange={e=>DF("obraId")(e.target.value)} options={[{value:"",label:"Selecione"},...data.obras.map(o=>({value:o.id,label:o.name}))]}/>
          }
          <DesignSystemInput label="Competência (mês/ano)" required type="month" value={despForm.competencia} onChange={e=>DF("competencia")(e.target.value)}/>
          <DesignSystemSelect label="Categoria" required value={despForm.categoria} onChange={e=>DF("categoria")(e.target.value)} options={categoriasDesp(data).map(c=>({value:c.v,label:c.l}))}/>
          <DesignSystemInput label="Descrição" value={despForm.descricao} onChange={e=>DF("descricao")(e.target.value)} placeholder="Ex.: Concreto fck 25 - 20m, Andaime locado..."/>
          <DesignSystemInput label="Valor (R$)" required inputMode="decimal" value={despForm.valor} onChange={e=>DF("valor")(e.target.value)} placeholder="0,00"/>
          {despForm.categoria==="material" && ["admin_only","fixed_labor_admin"].includes(
            (data.obras.find(o=>o.id===(obraIdFixo||despForm.obraId))||{}).contractType
          ) && (
            <div>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-muted)",textTransform:"uppercase",marginBottom:"var(--arcd-space-1)"}}>Este material entra na taxa de administração?</p>
              <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
                <DesignSystemButton size="sm" variant={despForm.contaAdmin!==false?"success":"ghost"} onClick={()=>DF("contaAdmin")(true)} style={{flex:1}}>Sim, entra</DesignSystemButton>
                <DesignSystemButton size="sm" variant={despForm.contaAdmin===false?"danger":"ghost"} onClick={()=>DF("contaAdmin")(false)} style={{flex:1}}>Não entra</DesignSystemButton>
              </div>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:1.4}}>Material comprado direto pelo cliente ou já embutido no contrato, por exemplo, não deve entrar na base do percentual de administração.</p>
            </div>
          )}
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
            <DesignSystemButton variant="ghost" onClick={()=>setDespModal(false)} style={{flex:1}}>Cancelar</DesignSystemButton>
            <DesignSystemButton disabled={expenseCommandPending} onClick={saveDesp} style={{flex:1}}><Ic n="check"/> {expenseCommandPending?"Salvando...":"Lançar"}</DesignSystemButton>
          </div>
        </div>
      </DesignSystemDialog>
    </div>
  );
}



//
// FINANCEIRO - KPIs por obra, receitas e contratos
//

const lerXmlFiscal=texto=>{try{const doc=new DOMParser().parseFromString(texto,"application/xml");const val=(...tags)=>{for(const tag of tags){const el=doc.getElementsByTagName(tag)[0]||doc.getElementsByTagNameNS("*",tag)[0];if(el?.textContent)return el.textContent.trim();}return"";};return{numero:val("nNF","numero"),serie:val("serie"),chave:val("chNFe","chave"),emissao:String(val("dhEmi","dEmi","dataEmissao")).slice(0,10),fornecedorNome:val("xNome","razaoSocial"),documentoFornecedor:val("CNPJ","CPF"),valorBruto:Number(String(val("vNF","valorNota","valorServicos")||0).replace(",",".")),retencoes:{iss:Number(String(val("vISSQN","valorISS")||0).replace(",",".")),inss:Number(String(val("vRetPrev","valorINSS")||0).replace(",",".")),irrf:Number(String(val("vIRRF","valorIR")||0).replace(",",".")),pis:Number(String(val("vPIS","valorPIS")||0).replace(",",".")),cofins:Number(String(val("vCOFINS","valorCOFINS")||0).replace(",",".")),csll:Number(String(val("valorCSLL")||0).replace(",",".")),outros:0}};}catch{return null;}};

const novaNotaFiscal=()=>({id:"",tipo:"nfe",numero:"",serie:"",chave:"",emissao:today(),vencimento:"",fornecedorId:"",fornecedorNome:"",documentoFornecedor:"",obraId:"",pedidoId:"",valorBruto:"",valorLiquido:"",retencoes:{iss:0,inss:0,irrf:0,pis:0,cofins:0,csll:0,outros:0},rateios:[],documentos:[],pagamentos:[],status:"recebida",divergencias:[],analiseIA:null});

function CentralFiscal({data,update,showToast,currentUser,obraIdFiltro="all",onObraChange,onMemorial,abrirNotaId="",onNotaAberta,abrirCadastro=false,onCadastroAberto,dispatchCommand=null}){
  const [xmlPreview,setXmlPreview]=useState(null);
  const receberNotaRef=useRef(null);
  const {formGrid}=useBreakpoint();const notas=data.notasFiscais||[];const [form,setForm]=useState(null);const [subindo,setSubindo]=useState(false);const [filtro,setFiltro]=useState("todas");const [anexoFiscal,setAnexoFiscal]=useState(null);const [invoiceCommandPending,setInvoiceCommandPending]=useState(false);const [sugestoesNota,setSugestoesNota]=useState([]);
  const invoiceRecovery=useRecordRecovery({collection:'notasFiscais',fields:invoiceRecoveryFields,format:formatInvoiceEditor});
  const invoiceExit=useUnsavedChanges(form,()=>setForm(null),{busy:invoiceCommandPending||subindo});
  useEffect(()=>{invoiceRecovery.reset(form);},[Boolean(form),form?.id,invoiceRecovery.reset]);
  useEffect(()=>{if(!abrirNotaId)return;const nota=notas.find(n=>n.id===abrirNotaId);if(nota)setForm({...nota,valorBruto:String(nota.valorBruto),valorLiquido:String(nota.valorLiquido)});onNotaAberta?.();},[abrirNotaId,notas,onNotaAberta]);
  const contasPagarFiscal=useMemo(
    ()=>selectLedgerAccountsPayable(buildFinancialLedger(data),{asOfDate:today(),...(obraIdFiltro==="all"?{}:{obraId:obraIdFiltro})}),
    [data,obraIdFiltro],
  );
  const vazia=novaNotaFiscal;
  useEffect(()=>{
    if(!abrirCadastro)return;
    receberNotaRef.current?.focus({preventScroll:true});
    setForm(novaNotaFiscal());
    onCadastroAberto?.();
  },[abrirCadastro,onCadastroAberto]);
  const F=k=>v=>setForm(f=>({...f,[k]:v}));const totalRet=f=>Object.values(f.retencoes||{}).reduce((s,v)=>s+Number(v||0),0);const pedido=form?(data.pedidos||[]).find(p=>p.id===form.pedidoId):null;
  const setRetencao=(campo,valor)=>setForm(f=>{const retencoes={...f.retencoes,[campo]:valor};return{...f,retencoes,valorLiquido:String(Math.max(0,Number(f.valorBruto||0)-Object.values(retencoes).reduce((s,x)=>s+Number(x||0),0)))}});
  const importar=e=>{const file=e.target.files?.[0];e.target.value="";if(!file||!form)return;if(file.size>5.5*1024*1024){showToast("O documento deve ter no máximo 5,5 MB.","error");return;}setAnexoFiscal({file,legenda:String(file.name||"").replace(/\.[^.]+$/,"")||"Documento fiscal"});};
  const salvarAnexoFiscal=async()=>{if(!anexoFiscal?.file||!form||!String(anexoFiscal.legenda||"").trim())return;const file=anexoFiscal.file;setSubindo(true);try{const dataUrl=await arquivoComoDataUrl(file);const obra=(data.obras||[]).find(o=>o.id===form.obraId);const resp=await enviarArquivoOneDrive({dataUrl,obraName:obra?.name||"Administrativo",driveId:obra?.oneDriveDriveId,folderId:obra?.oneDriveFolderId,folders:obra?.oneDriveFolders,category:"financeiro",subfolder:`Notas fiscais/${String(form.emissao||today()).slice(0,7)}`,date:form.emissao||today(),fileName:file.name});if(!resp.ok&&!resp.url)throw new Error(resp.error||"Falha no envio.");const agora=new Date().toISOString();const doc={id:resp.item?.id||uid(),driveId:resp.item?.parentReference?.driveId||resp.workspace?.driveId||obra?.oneDriveDriveId||"",nome:resp.item?.name||file.name,legenda:String(anexoFiscal.legenda).trim(),url:resp.item?.webUrl||resp.url,path:resp.path||"",tipo:file.type,tamanho:file.size||0,enviadoEm:agora,enviadoPorId:currentUser?.id||"",enviadoPor:currentUser?.nome||""};setForm(f=>({...f,documentos:[...(f.documentos||[]),doc]}));const obras=(data.obras||[]).map(o=>o.id===form.obraId?{...o,oneDriveDriveId:resp.workspace?.driveId||o.oneDriveDriveId,oneDriveFolderId:resp.workspace?.folderId||o.oneDriveFolderId,oneDriveFolders:resp.workspace?.folders||o.oneDriveFolders,oneDriveUrl:resp.workspace?.webUrl||o.oneDriveUrl}:o);if(form.obraId)update({...data,obras});setAnexoFiscal(null);showToast("Documento fiscal salvo no OneDrive, com legenda e pronto para conferência.");}catch(err){showToast(err.message||"Falha ao importar documento.","error");}finally{setSubindo(false);}};
  // C3.1: o XML da NF-e preenche a nota, acha o fornecedor pelo CNPJ, sugere o
  // pedido e liga os itens. A chave vai só para o campo da nota.
  const ligarItensAoPedido=(itensXml,pedidoId)=>{const ped=(data.pedidos||[]).find(p=>p.id===pedidoId);return casarItensNota(itensXml,ped,data.materiais).map(c=>({...c.xmlItem,pedidoItemId:c.pedidoItemId}));};
  const importarXmlNfe=async e=>{const file=e.target.files?.[0];e.target.value="";if(!file||!form)return;
    if(file.size>2*1024*1024){showToast("O XML da NF-e deve ter no máximo 2 MB.","error");return;}
    const nota=lerXmlNfe(await file.text());if(nota.erro){showToast(nota.erro,"error");return;}
    const forn=fornecedorPorDocumento(data.fornecedores,nota.documentoFornecedor);
    const sugestoes=forn?sugerirPedidosParaNota(data,{fornecedorId:forn.id,obraId:form.obraId,valorBruto:nota.valorBruto,itens:nota.itens}):[];
    const pedidoSugerido=sugestoes[0]?.pedido||null;
    const proposed={...form,tipo:"nfe",numero:nota.numero,serie:nota.serie,chave:nota.chave,emissao:nota.emissao||form.emissao,vencimento:nota.vencimento||form.vencimento,
      fornecedorId:forn?.id||"",fornecedorNome:forn?.nome||nota.fornecedorNome,documentoFornecedor:nota.documentoFornecedor,
      valorBruto:String(nota.valorBruto),valorLiquido:String(Math.max(0,nota.valorBruto-totalRet(form))),
      obraId:form.obraId||pedidoSugerido?.obraId||"",pedidoId:pedidoSugerido?.id||form.pedidoId||"",
      itensNota:ligarItensAoPedido(nota.itens,pedidoSugerido?.id||form.pedidoId)};
    setXmlPreview({filename:file.name,imported:nota,proposed,before:{...form},base:JSON.stringify(form),suggestions:sugestoes.slice(0,5),acknowledged:false});
  };
  const xmlConflicts=xmlPreview?invoiceImportConflicts(data,xmlPreview.imported,form?.id):null;
  const xmlPreviewValue=(key,value)=>{
    if(value==null||value==="")return "Não informado";
    if(["valorBruto","valorLiquido"].includes(key))return fmt(Number(value));
    if(["emissao","vencimento"].includes(key)&&/^\d{4}-\d{2}-\d{2}$/.test(String(value)))return String(value).split("-").reverse().join("/");
    if(key==="pedidoId")return (data.pedidos||[]).find(item=>item.id===value)?.numero||String(value);
    return String(value);
  };
  const aplicarPreviaXml=()=>{
    if(!xmlPreview||xmlConflicts?.duplicate)return;
    if(JSON.stringify(form)!==xmlPreview.base){setXmlPreview(current=>({...current,error:"A ficha mudou desde a leitura. Cancele e leia o XML novamente."}));return;}
    setSugestoesNota(xmlPreview.suggestions);setForm(xmlPreview.proposed);setXmlPreview(null);
    showToast("XML aplicado à ficha. Revise os dados e salve para confirmar o lançamento.");
  };
  const salvar=async()=>{
    if(!form.obraId||!form.numero||Number(form.valorBruto)<=0){showToast("Informe obra, número e valor da nota.","error");return;}
    if(!dispatchCommand||invoiceCommandPending)return;
    const ret=totalRet(form);
    const invoiceId=invoiceRecovery.entityId(form.id||uid());
    const invoice={
      ...form,id:invoiceId,valorBruto:Number(form.valorBruto),
      valorLiquido:Number(form.valorLiquido||Number(form.valorBruto)-ret),
      rateios:form.rateios?.length?form.rateios:[{
        id:`rateio-${invoiceId}`,obraId:form.obraId,etapaId:"",percentual:100,
        valor:Number(form.valorBruto),
      }],
    };
    setInvoiceCommandPending(true);
    try{
      const command=invoiceRecovery.prepare({
          type:OPERATIONAL_COMMAND.INVOICE_SAVED,
          idempotencyKey:`invoice-save-${invoiceId}-${uid()}`,
          expectedVersion:Number(invoiceRecovery.base.current?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{invoice},
      });
      if(!command)return;
      const result=await dispatchCommand(command);
      if(!result?.ok){invoiceRecovery.fail(result);showToast(result?.reason||'O servidor não confirmou a nota.','error');return;}
      setForm(null);
      const divergencias=Number(result.summary?.divergenceCount||0);
      showToast(divergencias
        ?"Nota salva com divergências na conferência de três vias."
        :"Pedido, recebimento físico e nota conferidos.");
    }catch(error){
      invoiceRecovery.fail(error);
      showToast(error.message||"Não foi possível salvar a nota fiscal.","error");
    }finally{
      setInvoiceCommandPending(false);
    }
  };
  const aprovar=async n=>{
    if(isD4Restricted(currentUser,D4_ACTION.APPROVE_INVOICE))return;
    const riskAccepted=!!n.divergencias?.length;
    if(riskAccepted)showToast("A nota tem divergências. A decisão será registrada com os avisos para conferência.","warn");
    if(!dispatchCommand||invoiceCommandPending)return;
    setInvoiceCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.notasFiscais||[]).find(item=>item.id===n.id);
        return {
          type:OPERATIONAL_COMMAND.INVOICE_APPROVED,
          idempotencyKey:`invoice-approve-${n.id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{invoiceId:n.id,riskAccepted},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a aprovação.");
      showToast("Conferência fiscal registrada. Os pagamentos existentes foram preservados.");
    }catch(error){
      showToast(error.message||"Não foi possível aprovar a nota fiscal.","error");
    }finally{
      setInvoiceCommandPending(false);
    }
  };
  const rejeitar=async n=>{
    const motivo=window.prompt(`Motivo da rejeição da nota ${n.numero}:`);
    if(!String(motivo||"").trim())return;
    if(!dispatchCommand||invoiceCommandPending)return;
    setInvoiceCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.notasFiscais||[]).find(item=>item.id===n.id);
        return {
          type:OPERATIONAL_COMMAND.INVOICE_REJECTED,
          idempotencyKey:`invoice-reject-${n.id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{invoiceId:n.id,reason:String(motivo).trim()},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a rejeição.");
      showToast("Nota rejeitada. O custo e a conta a pagar dela saíram do DRE; o registro foi preservado.");
    }catch(error){
      showToast(error.message||"Não foi possível rejeitar a nota fiscal.","error");
    }finally{
      setInvoiceCommandPending(false);
    }
  };
  const notasEscopo=notas.filter(n=>obraIdFiltro==="all"||n.obraId===obraIdFiltro||n.rateios?.some(r=>r.obraId===obraIdFiltro));
  const lista=notasEscopo.filter(n=>filtro==="todas"||n.status===filtro||filtro==='recebida'&&n.conferenciaFiscalPendente);const valorPendente=contasPagarFiscal.balanceCents/100;
  return <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
    {(isD4Restricted(currentUser,D4_ACTION.READ_INVOICE)||isD4Restricted(currentUser,D4_ACTION.APPROVE_INVOICE))&&
      <ScopeNote title="Acesso a notas fiscais">{isD4Restricted(currentUser,D4_ACTION.READ_INVOICE)?"Seu perfil não pode consultar as notas fiscais.":"Seu perfil não pode concluir a conferência fiscal."} Peça ao administrador que confira seu acesso.</ScopeNote>}
    <PageHero headingLevel={2}
      eyebrow="Recepção e auditoria fiscal"
      title="Central de notas fiscais"
      description="Documento → pedido/recebimento → rateio/retenções → aprovação → conciliação → contador"
      stats={[
        {label:"Recebidas",value:notasEscopo.length,color:C.blue},
        {label:"Com divergência",value:notasEscopo.filter(n=>n.divergencias?.length).length,color:C.red},
        {label:"Aprovadas",value:notasEscopo.filter(n=>n.status==="aprovada").length,color:C.green},
        {label:"A pagar",value:fmt(valorPendente),color:C.orange},
      ]}
      actions={<Button ref={receberNotaRef} onClick={()=>{setSugestoesNota([]);setForm(vazia());}}><Ic n="plus"/> Receber nota</Button>}
    />
    <Sel label="Obra" value={obraIdFiltro} onChange={onObraChange} options={[{v:"all",l:"Todas as obras"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/><div style={{display:"flex",gap:"var(--arcd-space-1)",overflowX:"auto"}}>{[["todas","Todas"],["recebida","Em conferência"],["aprovada","Aprovadas"],["paga","Pagas"],["rejeitada","Rejeitadas"]].map(([v,l])=><button key={v} onClick={()=>setFiltro(v)} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${filtro===v?C.purple:C.border}`,borderRadius:"var(--arcd-radius-control)",background:filtro===v?`${C.purple}12`:"var(--arcd-surface-card)",color:filtro===v?C.purple:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>{l}</button>)}</div>{lista.map(n=><div key={n.id} style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderLeft:`var(--arcd-border-width) solid ${n.divergencias?.length?C.red:n.status==="aprovada"?C.green:C.blue}`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-surface-card)"}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}><div><b style={{fontSize:"var(--arcd-type-body)"}}>{n.tipo.toUpperCase()} {n.numero} · {n.fornecedorNome||"Fornecedor"}</b><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{(data.obras||[]).find(o=>o.id===n.obraId)?.name} · emissão {fmtDate(n.emissao)} · {contar(n.documentos.length,"arquivo","arquivos")} no Drive</p></div><b style={{color:C.yellowD}}>{fmt(n.valorLiquido)}</b></div>{n.conferenciaFiscalPendente&&<p role="status">Conferência fiscal pendente. O pagamento registrado não substitui a revisão do documento.</p>}{n.divergencias?.map((d,i)=><p key={i} style={{fontSize:"var(--arcd-type-caption)",color:C.red,marginTop:"var(--arcd-space-1)"}}>⚠ {d}</p>)}{n.status==="rejeitada"&&<p style={{fontSize:"var(--arcd-type-caption)",color:C.red,marginTop:"var(--arcd-space-1)"}}>Rejeitada por {n.rejeitadoPor||"-"}: {n.motivoRejeicao||"sem motivo registrado"}</p>}<div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)",flexWrap:"wrap"}}><Btn size="sm" v="ghost" onClick={()=>setForm({...n,valorBruto:String(n.valorBruto),valorLiquido:String(n.valorLiquido)})}>Verificar</Btn><Btn size="sm" v="ghost" onClick={()=>onMemorial?.({title:`Nota ${n.numero}`,items:[financialEntry(data,{sourceType:"nota_fiscal",sourceId:n.id,obraId:n.obraId,amountCents:Math.round(valorPagamentoNota(n)*100)})],context:"Documento fiscal e dados vinculados"})}>Ver memorial</Btn>{(n.status==="recebida"||n.conferenciaFiscalPendente)&&!isD4Restricted(currentUser,D4_ACTION.APPROVE_INVOICE)&&<Btn size="sm" v="success" onClick={()=>aprovar(n)}>Concluir conferência fiscal</Btn>}{["recebida","aprovada"].includes(n.status)&&<Btn size="sm" v="danger" onClick={()=>rejeitar(n)}>Rejeitar</Btn>}{n.documentos.map(a=><a key={a.id} href={a.url} target="_blank" rel="noreferrer" style={{fontSize:"var(--arcd-type-caption)",color:C.blue,padding:"var(--arcd-space-1)"}}>{a.legenda||a.nome} ↗</a>)}</div></div>)}{!lista.length&&<p style={{padding:"var(--arcd-space-5)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma nota neste estágio.</p>}{form&&<Modal title={form.id?`Conferir nota ${form.numero}`:"Receber documento fiscal"} onClose={invoiceExit.requestClose} wide panelClass="invoice-conference-modal"><InvoiceConference documents={form.documentos||[]} driveId={(data.obras||[]).find(obra=>obra.id===(notas.find(nota=>nota.id===form.id)?.obraId||form.obraId))?.oneDriveDriveId} resolveFile={obterLinkArquivoOneDrive}><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}><div style={{display:"grid",gridTemplateColumns:formGrid(3),gap:"var(--arcd-space-2)"}}><Sel label="Tipo" value={form.tipo} onChange={F("tipo")} options={[{v:"nfe",l:"NF-e de produto"},{v:"nfse",l:"NFS-e de serviço"},{v:"cte",l:"CT-e / frete"},{v:"outro",l:"Outro documento"}]}/><Sel label="Obra *" value={form.obraId} onChange={v=>setForm(f=>({...f,obraId:v,pedidoId:""}))} options={[{v:"",l:"Selecione"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/><Sel label="Pedido relacionado" value={form.pedidoId} onChange={v=>setForm(f=>({...f,pedidoId:v,...(f.itensNota?.length?{itensNota:ligarItensAoPedido(f.itensNota,v)}:{})}))} options={[{v:"",l:"Sem pedido"},...(data.pedidos||[]).filter(p=>p.obraId===form.obraId).map(p=>({v:p.id,l:`${p.numero} · ${fmt(totalPedido(p))}`}))]}/><Inp label="Número *" value={form.numero} onChange={F("numero")}/><Inp label="Série" value={form.serie} onChange={F("serie")}/><Inp label="Chave de acesso" value={form.chave} onChange={F("chave")}/><Inp label="Emissão" type="date" value={form.emissao} onChange={F("emissao")}/><Inp label="Vencimento" type="date" value={form.vencimento} onChange={F("vencimento")}/><Inp label="Fornecedor" value={form.fornecedorNome} onChange={F("fornecedorNome")}/><Sel label="Categoria" value={form.categoria||""} onChange={F("categoria")} options={[{v:"",l:"Não informada"},...categoriasDesp(data),...(form.categoria&&!categoriasDesp(data).some(c=>c.v===form.categoria)?[{v:form.categoria,l:form.categoria}]:[])]}/><Inp label="Valor bruto *" type="number" value={form.valorBruto} onChange={v=>setForm(f=>({...f,valorBruto:v,valorLiquido:String(Math.max(0,Number(v||0)-totalRet(f)))}))}/><Inp label="Retenções" value={fmt(totalRet(form))} onChange={()=>{}} disabled/><Inp label="Valor líquido" type="number" value={form.valorLiquido} onChange={F("valorLiquido")}/></div><div style={{display:"grid",gridTemplateColumns:formGrid(4),gap:"var(--arcd-space-1)"}}>{Object.keys(form.retencoes).map(k=><Inp key={k} label={k.toUpperCase()} type="number" value={form.retencoes[k]} onChange={v=>setRetencao(k,v)}/>)}</div><label style={{padding:"var(--arcd-space-3)",border:`2px solid ${C.green}66`,borderRadius:"var(--arcd-box-radius)",textAlign:"center",cursor:"pointer",color:C.green,fontSize:"var(--arcd-type-label)",fontWeight:600,background:`${C.green}08`}}>Importar XML da NF-e (preenche a nota e confere com o pedido)<input type="file" accept=".xml,text/xml,application/xml" onChange={importarXmlNfe} style={{display:"none"}}/></label>{sugestoesNota.length>1&&<div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap",alignItems:"center"}}><span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Outros pedidos do fornecedor:</span>{sugestoesNota.map(s=><Btn key={s.pedido.id} size="sm" v={form.pedidoId===s.pedido.id?"success":"ghost"} onClick={()=>setForm(f=>({...f,obraId:s.pedido.obraId,pedidoId:s.pedido.id,...(f.itensNota?.length?{itensNota:ligarItensAoPedido(f.itensNota,s.pedido.id)}:{})}))}>{s.pedido.numero} · {fmt(s.total)} · {s.casados} item(ns)</Btn>)}</div>}{form.itensNota?.length>0&&(()=>{const ped=(data.pedidos||[]).find(p=>p.id===form.pedidoId);const nomeItem=i=>(data.materiais||[]).find(m=>m.id===i.materialId)?.descricao||i.descricaoRef||"Item";const usados=new Set(form.itensNota.map(i=>i.pedidoItemId).filter(Boolean));return <div style={{border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-card)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Itens da nota × pedido {ped?.numero||""}</p>{form.itensNota.map((it,ix)=>{const itemPed=ped?.itens?.find(x=>x.id===it.pedidoItemId);const divs=it.pedidoItemId?divergenciasDoItem(it,itemPed):[ped?"Sem item correspondente: vincule manualmente.":"Escolha o pedido para conferir."];return <div key={ix} style={{marginTop:"var(--arcd-space-1)",paddingTop:"var(--arcd-space-1)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:"var(--arcd-space-1)",alignItems:"center"}}><span className="brk" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}><b>{it.descricao}</b><small style={{display:"block",color:"var(--arcd-text-secondary)"}}>{Number(it.qtd).toLocaleString("pt-BR")} {it.unidade} × {fmt(it.precoUnit)} = {fmt(it.valorTotal)}</small></span><Sel label="Item do pedido" value={it.pedidoItemId||""} onChange={v=>setForm(f=>({...f,itensNota:f.itensNota.map((x,k)=>k===ix?{...x,pedidoItemId:v}:x)}))} options={[{v:"",l:"Sem vínculo"},...(ped?.itens||[]).filter(x=>x.id===it.pedidoItemId||!usados.has(x.id)).map(x=>({v:x.id,l:`${nomeItem(x)} · ${Number(x.qtd).toLocaleString("pt-BR")} × ${fmt(x.precoUnit)}`}))]}/>{divs.map((d,k)=><p key={k} style={{gridColumn:"1/-1",fontSize:"var(--arcd-type-caption)",color:C.red,fontWeight:600}}>⚠ {d}</p>)}</div>;})}{ped&&<p style={{fontSize:"var(--arcd-type-caption)",color:Math.abs(Number(form.valorBruto||0)-totalPedido(ped))>0.01?C.orange:C.green,fontWeight:600,marginTop:"var(--arcd-space-1)"}}>Nota {fmt(Number(form.valorBruto||0))} · pedido {fmt(totalPedido(ped))} · recebido {fmt(recebidoPedido(ped))}. A conferência completa roda ao salvar.</p>}</div>;})()}<label style={{padding:"var(--arcd-space-3)",border:`2px dashed ${C.blue}55`,borderRadius:"var(--arcd-box-radius)",textAlign:"center",cursor:"pointer",color:C.blue,fontSize:"var(--arcd-type-label)",fontWeight:600}}>{subindo?"Enviando e lendo documento...":form.documentos?.length?"+ Anexar outro XML, PDF ou imagem":"Anexar XML, PDF ou imagem da nota"}<input type="file" accept=".xml,.pdf,image/*" onChange={importar} disabled={subindo} style={{display:"none"}}/></label>{form.documentos?.map(a=><a key={a.id} href={a.url} target="_blank" rel="noreferrer" style={{fontSize:"var(--arcd-type-label)",color:C.blue,textDecoration:"underline"}}>{a.legenda||a.nome} · visualizar no OneDrive ↗</a>)}{pedido&&<div style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-box-radius)",fontSize:"var(--arcd-type-label)"}}>Pedido {pedido.numero}: <b>{fmt(totalPedido(pedido))}</b> · recebido: <b>{fmt(recebidoPedido(pedido))}</b></div>}<RecordRecoveryPanel data={data} recovery={invoiceRecovery} draft={form} fields={invoiceRecoveryFields} user={currentUser} onRebase={setForm} onConfirmed={async result=>{await update({__adotarServidorPatch:true,updatedAt:result.updatedAt,sections:{notasFiscais:result.data.notasFiscais,operationalCommandReceipts:result.data.operationalCommandReceipts}});setForm(null);}}/><div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="ghost" disabled={invoiceCommandPending} onClick={invoiceExit.requestClose} full>Cancelar</Btn><Btn onClick={salvar} disabled={invoiceCommandPending} loading={invoiceCommandPending&&"Salvando…"} full>Salvar e conferir</Btn></div></div></InvoiceConference></Modal>}{form&&<UnsavedChangesPrompt guard={invoiceExit}/>}{xmlPreview&&<Modal title="Prévia da importação XML" wide onClose={()=>setXmlPreview(null)}><FinancialPreview
      description={`${xmlPreview.filename}. Aplicar preenche a ficha aberta; não salva nem cria uma nota fiscal.`}
      columns={["Campo","Na ficha","Do XML / proposta"]}
      rows={[["Número","numero"],["Série","serie"],["Chave","chave"],["Fornecedor","fornecedorNome"],["CNPJ / CPF","documentoFornecedor"],["Emissão","emissao"],["Vencimento","vencimento"],["Valor bruto","valorBruto"],["Valor líquido após retenções","valorLiquido"],["Pedido","pedidoId"]].map(([label,key])=>({id:key,cells:[label,xmlPreviewValue(key,xmlPreview.before[key]),xmlPreviewValue(key,xmlPreview.proposed[key])]}))}
      error={xmlPreview.error||(xmlConflicts.duplicate?`Já existe uma nota ativa com esta chave: ${xmlConflicts.duplicate.numero}. Use o cadastro existente.`:"")}
      disabled={Boolean(xmlConflicts.duplicate)||(xmlConflicts.similar.length>0&&!xmlPreview.acknowledged)}
      onCancel={()=>setXmlPreview(null)} onConfirm={aplicarPreviaXml} confirmLabel="Aplicar XML à ficha">
      <p>{xmlPreview.proposed.itensNota?.length||0} item(ns) · {xmlPreview.proposed.fornecedorId?"Fornecedor localizado no cadastro":"Fornecedor não localizado; confira o cadastro"}. Nenhum fornecedor será criado automaticamente.</p>
      {xmlConflicts.duplicate&&<Btn onClick={()=>{const existing=xmlConflicts.duplicate;setForm({...existing,valorBruto:String(existing.valorBruto),valorLiquido:String(existing.valorLiquido)});setSugestoesNota([]);setXmlPreview(null);}}>Abrir nota já cadastrada</Btn>}
      {xmlConflicts.similar.length>0&&<label><input type="checkbox" checked={xmlPreview.acknowledged} onChange={event=>setXmlPreview(current=>({...current,acknowledged:event.target.checked}))}/> Revisei {xmlConflicts.similar.length} possível(is) duplicidade(s) por fornecedor, série e número: {xmlConflicts.similar.map(invoice=>invoice.numero).join(", ")}</label>}
    </FinancialPreview></Modal>}<ModalLegendaDocumento anexo={anexoFiscal} setAnexo={setAnexoFiscal} onClose={()=>!subindo&&setAnexoFiscal(null)} onSalvar={salvarAnexoFiscal} salvando={subindo} titulo="Legenda do documento fiscal" C={C}/></div>;
}

function CentralPagamentosFinanceiro({data,showToast,currentUser,onNovaNota,onAbrirFiscal,onReviewInvoice,dispatchCommand,obraId="all",onObraChange,onMemorial,view,onViewChange,onBank,C=C_ARCD_SETOR}){
  const {navigate}=useWorkflow();
  const selectedInvoice=view?.invoiceId&&(data.notasFiscais||[]).find(note=>String(note.id)===String(view.invoiceId));
  const purchase=selectedInvoice&&financeNextAction(data,{sourceType:'pedido',sourceId:selectedInvoice.pedidoId,obraId:selectedInvoice.obraId},currentUser);
  const setObraId=onObraChange;
  const filtro=view.filter,busca=view.query;
  const setFiltro=filter=>onViewChange(previous=>({...previous,filter}));
  const setBusca=query=>onViewChange(previous=>({...previous,query}));
  const [pagamento,setPagamento]=useState(null);
  const podeOperar=["admin","financeiro"].includes(currentUser?.role);
  const obras=data.obras||[],pedidos=data.pedidos||[],notas=data.notasFiscais||[];
  const ledgerPagamentos=useMemo(()=>buildFinancialLedger(data),[data]);
  const contasPagar=useMemo(()=>selectLedgerAccountsPayable(ledgerPagamentos,{
    ...(obraId==="all"?{}:{obraId}),asOfDate:today(),
  }),[ledgerPagamentos,obraId]);
  const saidasPendentesConciliacao=useMemo(()=>selectFinancialMovements(
    ledgerPagamentos,obraId==="all"?{}:{obraId},
  ).filter(movement=>movement.natureza==="cash_out"
    && ["pedido","pagamento_nota","pagamento_terceiro","pagamento_terceiro_legado"].includes(movement.origem)
    && requiresBankReconciliation(movement.metadata)&&!movement.transactionId&&!movement.metadata?.conciliado),[ledgerPagamentos,obraId]);
  const obraNome=id=>obras.find(o=>o.id===id)?.name||"Administrativo";
  const fornecedorPedido=useCallback(p=>(data.fornecedores||[]).find(f=>f.id===p.fornecedorId)?.nome||"Fornecedor não informado",[data.fornecedores]);
  const notasAtivas=useMemo(()=>notas.filter(n=>!notaSemEfeito(n)),[notas]);
  const pedidosComNota=useMemo(()=>new Set(notasAtivas.map(n=>n.pedidoId).filter(Boolean)),[notasAtivas]);
  const obrigacoes=useMemo(()=>{
    const linhasNotas=notasAtivas.map(n=>{const total=valorPagamentoNota(n),saldo=saldoPagamentoNota(n),pagamentos=(n.pagamentos||[]).filter(activeFinancialRecord),status=statusPagamentoNota(n);const vencida=saldo>0&&n.vencimento&&n.vencimento<today()&&status!=="conferencia";return{id:`nota-${n.id}`,tipo:"nota",registro:n,obraId:n.obraId,numero:`${String(n.tipo||"NF").toUpperCase()} ${n.numero||"sem número"}`,fornecedor:n.fornecedorNome||"Fornecedor não informado",emissao:n.emissao,vencimento:n.vencimento,total,saldo,pagamentos,documentos:n.documentos||[],estado:vencida?"vencida":status};});
    const linhasPedidos=pedidos.filter(p=>!["cancelado","rascunho"].includes(p.status)&&!pedidosComNota.has(p.id)).map(p=>{const total=totalPedido(p),saldo=saldoPagamentoPedido(p),pagamentos=(p.pagamentos||[]).filter(activeFinancialRecord);return{id:`pedido-${p.id}`,tipo:"pedido",registro:p,obraId:p.obraId,numero:p.numero||"Pedido",fornecedor:fornecedorPedido(p),emissao:p.data,vencimento:p.previsao,total,saldo,pagamentos,documentos:p.documentos||[],estado:saldo<=.01?"paga":totalPagoPedido(p)>0?"parcial":"sem_nota"};});
    const prioridade={vencida:0,autorizada:1,parcial:2,conferencia:3,sem_nota:4,paga:5};
    return[...linhasNotas,...linhasPedidos].sort((a,b)=>(prioridade[a.estado]??9)-(prioridade[b.estado]??9)||String(a.vencimento||"9999").localeCompare(String(b.vencimento||"9999")));
  },[notasAtivas,pedidos,pedidosComNota,fornecedorPedido]);
  const termo=normalizarIdentificacaoObra(busca);
  const obrigacoesEscopo=obraId==="all"?obrigacoes:obrigacoes.filter(item=>item.obraId===obraId);
  const podePagarNota=item=>item.tipo==="nota"&&item.saldo>0&&!invoiceFiscalPending(item.registro);
  const visiveis=obrigacoesEscopo.filter(item=>{
    if(view.invoiceId&&(item.tipo!=='nota'||String(item.registro.id)!==String(view.invoiceId)))return false;
    const semConciliacao=item.pagamentos.some(awaitingBankReconciliation);
    if(filtro==="fila"&&item.estado==="paga"&&!semConciliacao&&!(item.tipo==="nota"&&invoiceFiscalPending(item.registro)))return false;
    if(filtro==="vencidas"&&item.estado!=="vencida")return false;
    if(filtro==="autorizadas"&&!podePagarNota(item))return false;
    if(filtro==="conferencia"&&!(item.estado==="conferencia"||item.tipo==="nota"&&invoiceFiscalPending(item.registro)))return false;
    if(filtro==="sem_nota"&&item.estado!=="sem_nota")return false;
    if(filtro==="conciliar"&&!semConciliacao)return false;
    if(filtro==="pagas"&&item.estado!=="paga")return false;
    return !termo||normalizarIdentificacaoObra([item.numero,item.fornecedor,obraNome(item.obraId)].join(" ")).includes(termo);
  });
  const abertas=obrigacoesEscopo.filter(i=>i.estado!=="paga"&&i.estado!=="sem_saldo");
  const autorizadas=obrigacoesEscopo.filter(podePagarNota);
  const totalAberto=contasPagar.balanceCents/100;
  const totalAutorizado=autorizadas.reduce((sum,item)=>sum+toCents(item.saldo),0)/100;
  const totalVencido=contasPagar.items.filter(item=>item.status==="vencido")
    .reduce((sum,item)=>sum+item.balanceCents/100,0);
  const semNota=abertas.filter(i=>i.estado==="sem_nota").length,emConferencia=obrigacoesEscopo.filter(i=>i.estado==="conferencia"||i.tipo==="nota"&&invoiceFiscalPending(i.registro)).length;
  const semConciliar=saidasPendentesConciliacao.reduce((sum,movement)=>sum+movement.valor,0);
  const totalPedidosEscopo=pedidos.filter(p=>(obraId==="all"||p.obraId===obraId)&&!["cancelado","rascunho"].includes(p.status)).length;
  const totalPagas=obrigacoesEscopo.filter(i=>i.estado==="paga").length;
  const totalAConciliar=obrigacoesEscopo.filter(i=>i.pagamentos.some(awaitingBankReconciliation)).length;
  const resumoFinanceiro=[
    {label:"Contas a pagar",valor:totalAberto,cor:C.red,apoio:`${contar(contasPagar.items.filter(item=>item.balanceCents>1).length,"título","títulos")} no razão`},
    {label:"Autorizado a pagar",valor:totalAutorizado,cor:C.green,apoio:`${contar(autorizadas.length,"liberada","liberadas")}`},
    {label:"Vencido",valor:totalVencido,cor:C.red,apoio:`${contar(contasPagar.items.filter(item=>item.status==="vencido").length,"vencida","vencidas")}`},
    {label:"A conciliar",valor:semConciliar,cor:C.orange,apoio:`${contar(totalAConciliar,"obrigação","obrigações")}`},
  ];
  const openPaymentMetric=label=>{
    const context=`Posição em ${today()} · ${obraId==="all"?"Todas as obras":obraNome(obraId)}`;
    if(label==="Autorizado a pagar"){
      const items=autorizadas.map(item=>financialEntry(data,{
        id:item.id,sourceType:"nota_fiscal",sourceId:item.registro.id,obraId:item.obraId,
        description:item.numero,amountCents:toCents(item.saldo),amountLabel:"Saldo a pagar",
        dueDate:isFinancialDate(item.vencimento)?item.vencimento:"",
        metadata:{liquidado:totalPagoNota(item.registro)},
      }));
      onMemorial?.({title:label,items,context:`Saldo dos fornecedores · ${context}`});
      return;
    }
    let items;
    if(label==="A conciliar")items=saidasPendentesConciliacao.map(e=>financialEntry(data,e));
    else {let positions=contasPagar.items;
      if(label==="Vencido")positions=positions.filter(p=>p.status==="vencido");
      items=positionEntries(data,{items:positions});
    }
    onMemorial?.({title:label,items,context});
  };
  const etapasFluxo=[
    {numero:1,label:"Pedidos",valor:totalPedidosEscopo,cor:C.text,filtro:"todas"},
    {numero:2,label:"Sem documento",valor:semNota,cor:C.purple,filtro:"sem_nota"},
    {numero:3,label:"Em conferência",valor:emConferencia,cor:C.blue,filtro:"conferencia"},
    {numero:4,label:"Autorizadas",valor:autorizadas.length,cor:C.green,filtro:"autorizadas"},
    {numero:5,label:"Pagas",valor:totalPagas,cor:C.green,filtro:"pagas"},
    {numero:6,label:"A conciliar",valor:totalAConciliar,cor:C.orange,filtro:"conciliar"},
  ];
  const abrirPagamento=item=>setPagamento({type:item.tipo,id:item.registro.id});
  if(!podeOperar)return <div style={{padding:"var(--arcd-space-8)",textAlign:"center",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",color:C.red}}>Central operacional exclusiva do Financeiro e da Administração.</div>;
  return <div className="anim payment-workspace mrc-command-workspace">
    {[D4_ACTION.READ_INVOICE,D4_ACTION.REGISTER_PAYMENT,D4_ACTION.REVERSE_PAYMENT].some(action=>isD4Restricted(currentUser,action))&&
      <ScopeNote title="Acesso a pagamentos de notas">Algumas ações de consulta, baixa ou estorno de notas estão restritas para seu perfil. Peça ao administrador que confira seu acesso.</ScopeNote>}
    {view.invoiceId&&<div className="financial-origin-return"><p role="status">Mostrando somente a obrigação do documento selecionado. Os valores do resumo continuam no escopo da obra.</p>
      {purchase&&navigate&&<Button variant="outline" onClick={()=>navigate('cmp',{obraId:selectedInvoice.obraId},{action:'open-order',record:{orderId:purchase.id}})}>Abrir compra de origem</Button>}
      <Button variant="outline" onClick={()=>onViewChange(previous=>({...previous,invoiceId:''}))}>Mostrar todos os documentos</Button></div>}
    <WorkspaceCommandBar label="Comandos de pagamentos" scope={<Sel label="Obra" value={obraId} onChange={setObraId} options={[{v:"all",l:"Todas as obras"},...obras.map(o=>({v:o.id,l:o.name}))]}/>} actions={<><Btn size="sm" v="ghost" onClick={onAbrirFiscal}><Ic n="file"/> Ver notas fiscais</Btn><Btn size="sm" onClick={onNovaNota}><Ic n="plus"/> Receber documento fiscal</Btn></>}>
      <Sel label="Situação" value={filtro} onChange={setFiltro} options={[{v:"fila",l:"Fila operacional"},{v:"vencidas",l:"Vencidas"},{v:"autorizadas",l:"Autorizadas a pagar"},{v:"conferencia",l:"Em conferência"},{v:"sem_nota",l:"Pedidos sem documento fiscal"},{v:"conciliar",l:"Pagos a conciliar"},{v:"pagas",l:"Pagas"},{v:"todas",l:"Todas"}]}/><Inp label="Pesquisar pagamentos" value={busca} onChange={setBusca} placeholder="Documento, pedido, fornecedor ou obra"/>
    </WorkspaceCommandBar>
    <PaymentOverview metrics={resumoFinanceiro} stages={etapasFluxo} filter={filtro} onStage={setFiltro} onMetric={openPaymentMetric} formatMoney={fmt}/>
    <div className="workspace-list-status"><h2>Fila de obrigações</h2><p role="status">{contar(visiveis.length,"resultado","resultados")}</p></div>

    <div className="grid gap-2">{visiveis.map(item=><PaymentObligationCard key={item.id} item={item} work={obraNome(item.obraId)}
      canPay={canRecordPayable(currentUser,item.tipo,item.obraId,"fin")&&(item.tipo!=='nota'||!isD4Restricted(currentUser,D4_ACTION.REGISTER_PAYMENT))} onPay={()=>abrirPagamento(item)}
      canReverse={canRecordPayable(currentUser,item.tipo,item.obraId,"fin")&&!isD4Restricted(currentUser,D4_ACTION.REVERSE_PAYMENT)}
      onReverse={item.tipo==='nota'?payment=>setPagamento({type:'nota',id:item.registro.id,paymentId:payment.id}):undefined}
      onReview={item.tipo==="nota"?()=>onReviewInvoice?onReviewInvoice(item.registro):onAbrirFiscal():undefined}
      onReceive={onNovaNota}
      onBank={item.tipo==="nota"&&hasInvoiceBankPayment(item.registro)&&onBank?()=>onBank(item.registro.id):undefined}
      onMemorial={onMemorial?()=>onMemorial({title:item.numero,items:[{...financialEntry(data,{sourceType:item.tipo==="nota"?"nota_fiscal":"pedido",sourceId:item.registro.id,obraId:item.obraId,amountCents:Math.round(item.total*100)}),metadata:{saldo:item.saldo,vencimento:item.vencimento}}],context:"Documento e histórico de pagamentos"}):undefined}
    />)}{!visiveis.length&&<p role="status">Nenhuma obrigação neste filtro</p>}</div>
    {pagamento?.paymentId?<PaymentReversalDialog data={data} user={currentUser} noteId={pagamento.id} paymentId={pagamento.paymentId} dispatch={dispatchCommand} onClose={()=>setPagamento(null)} onSaved={()=>{setPagamento(null);showToast('Pagamento estornado. Confira o histórico da nota.');}}/>
      :pagamento&&<PaymentDialog data={data} user={currentUser} type={pagamento.type} id={pagamento.id} pageId="fin" dispatch={dispatchCommand} onClose={()=>setPagamento(null)} onSaved={()=>showToast('Pagamento registrado e confirmado pelo servidor.')}/>}
  </div>;
}

function FinanceiroAdministrativo({data,update,showToast,currentUser,C=C_ARCD_SETOR}){
  const {cols,formGrid}=useBreakpoint();const agora=new Date();
  const [ano,setAno]=useState(agora.getFullYear());const [mes,setMes]=useState(agora.getMonth());const [obraId,setObraId]=useState("all");
  const [aba,setAba]=useState("resumo");const [docPeriodo,setDocPeriodo]=useState("periodo");const [buscaDoc,setBuscaDoc]=useState("");const [buscaMov,setBuscaMov]=useState("");
  const [anexoMov,setAnexoMov]=useState(null);const [subindoAnexoMov,setSubindoAnexoMov]=useState(false);
  const ym=`${ano}-${String(mes+1).padStart(2,"0")}`;const obrasSelecionadas=(data.obras||[]).filter(o=>obraId==="all"||o.id===obraId);
  const dre=useMemo(()=>obraId==="all"?calcDREConsolidado(data,ano,mes):calcDREObra(data,obraId,ano,mes),[data,obraId,ano,mes]);
  const despesasAdministrativas=obraId==="all"
    ? selectCorporateOperatingCosts(dre.ledger,{competence:ym}).costs : 0;
  const faturamento=Number(dre.faturamento||0),recebido=Number(dre.entradasCaixa||0),aReceber=Number(dre.contasReceber??dre.aReceber??0),custos=Number(dre.totalCustos||0),resultado=Number(dre.lucroBruto??(faturamento-custos));
  const notas=(data.notasFiscais||[]).filter(n=>(obraId==="all"||n.obraId===obraId)&&(docPeriodo==="todos"||String(n.emissao||n.criadoEm||"").startsWith(ym)));
  const notasAbertas=notas.filter(n=>n.status!=="paga"&&!notaSemEfeito(n));const valorNotasAbertas=Number(dre.contasPagar||0);
  const receitasAbertas=(data.medicoes||[]).filter(m=>(obraId==="all"||m.obraId===obraId)&&m.competencia===ym&&statusRecebimentoMedicao(m)!=="recebida").sort((a,b)=>String(a.dataVencimento).localeCompare(String(b.dataVencimento)));
  const linhasObra=useMemo(()=>obrasSelecionadas.map(obra=>{const d=calcDREObra(data,obra.id,ano,mes);return{obra,...d};}),[data,obrasSelecionadas,ano,mes]);
  const receitasMov=useMemo(()=>{
    return selectFinancialMovements(dre.ledger,{...(obraId==="all"?{}:{obraId}),startDate:`${ym}-01`,endDate:dre.perF,competence:ym})
      .filter(item=>["revenue","cash_in"].includes(item.natureza))
      .map(item=>({...item,tipo:item.natureza==="revenue"?"Receita por competência":"Entrada de caixa",status:item.unallocated?"não alocada":"rastreada",url:""}))
      .sort((a,b)=>String(b.data||"").localeCompare(String(a.data||"")));
  },[dre,obraId,ym]);
  const despesasMov=useMemo(()=>{
    return selectFinancialMovements(dre.ledger,{...(obraId==="all"?{}:{obraId}),startDate:`${ym}-01`,endDate:dre.perF,competence:ym})
      .filter(item=>["cost","cost_reversal","cash_out"].includes(item.natureza))
      .map(item=>({...item,tipo:item.natureza==="cash_out"?"Saída de caixa":item.natureza==="cost_reversal"?"Redução de custo por competência":"Custo por competência",status:item.unallocated?"não alocada":"rastreada",url:""}))
      .sort((a,b)=>String(b.data||"").localeCompare(String(a.data||"")));
  },[dre,obraId,ym]);
  const movimentosVisiveis=useMemo(()=>{const termo=normalizarIdentificacaoObra(buscaMov);const base=aba==="receitas"?receitasMov:despesasMov;return base.filter(item=>!termo||normalizarIdentificacaoObra([item.tipo,item.descricao,item.status,(data.obras||[]).find(o=>o.id===item.obraId)?.name].join(" ")).includes(termo));},[aba,receitasMov,despesasMov,buscaMov,data.obras]);
  const documentosDoMovimento=useCallback(item=>{
    const registro=(data.documentosMovimentacoes||[]).find(reg=>reg.movimentoId===item.id);
    const anexos=[...(registro?.documentos||[])];
    if(item.url&&!anexos.some(a=>a.url===item.url))anexos.unshift({id:`legado-${item.id}`,nome:"Documento existente",legenda:"Visualizar documento",url:item.url,path:"",tipo:""});
    return anexos;
  },[data.documentosMovimentacoes]);
  const selecionarDocumentoMovimento=(item,e)=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;if(file.size>5.5*1024*1024){showToast("O documento deve ter no máximo 5,5 MB.","error");return;}setAnexoMov({item,file,legenda:String(file.name||"").replace(/\.[^.]+$/,"")});};
  const salvarDocumentoMovimento=async()=>{if(!anexoMov?.file||!String(anexoMov.legenda||"").trim())return;setSubindoAnexoMov(true);try{
    const item=anexoMov.item;const obra=(data.obras||[]).find(o=>o.id===item.obraId);const dataUrl=await arquivoComoDataUrl(anexoMov.file);
    const resp=await enviarArquivoOneDrive({dataUrl,obraName:obra?.name||"Administrativo",driveId:obra?.oneDriveDriveId,folderId:obra?.oneDriveFolderId,folders:obra?.oneDriveFolders,category:"financeiro",subfolder:`Movimentações/${ym}`,date:item.data||today(),fileName:anexoMov.file.name});
    if(!resp.ok&&!resp.url)throw new Error(resp.error||"Falha ao salvar o documento no OneDrive.");
    const documento={id:resp.item?.id||uid(),nome:resp.item?.name||anexoMov.file.name,legenda:String(anexoMov.legenda).trim(),url:resp.item?.webUrl||resp.url,path:resp.path||"",tipo:anexoMov.file.type||"",tamanho:anexoMov.file.size||0,enviadoEm:new Date().toISOString(),enviadoPorId:currentUser?.id||"",enviadoPor:currentUser?.nome||""};
    const existentes=data.documentosMovimentacoes||[];const registro=existentes.find(reg=>reg.movimentoId===item.id);const documentosMovimentacoes=registro?existentes.map(reg=>reg.movimentoId===item.id?{...reg,obraId:item.obraId||reg.obraId,tipo:item.tipo||reg.tipo,documentos:[...(reg.documentos||[]),documento]}:reg):[...existentes,{id:uid(),movimentoId:item.id,obraId:item.obraId||"",tipo:item.tipo||"",documentos:[documento]}];
    const obras=(data.obras||[]).map(o=>o.id===item.obraId?{...o,oneDriveDriveId:resp.workspace?.driveId||o.oneDriveDriveId,oneDriveFolderId:resp.workspace?.folderId||o.oneDriveFolderId,oneDriveFolders:resp.workspace?.folders||o.oneDriveFolders,oneDriveUrl:resp.workspace?.webUrl||o.oneDriveUrl}:o);
    update({...data,obras,documentosMovimentacoes});setAnexoMov(null);showToast("Documento anexado à movimentação.");
  }catch(err){showToast(err.message||"Não foi possível anexar o documento.","error");}finally{setSubindoAnexoMov(false);}};
  const documentos=useMemo(()=>{
    const noPeriodo=dataItem=>docPeriodo==="todos"||String(dataItem||"").startsWith(ym);
    const fiscais=notas.flatMap(n=>(n.documentos||[]).length?(n.documentos||[]).map(doc=>({id:`nf-${n.id}-${doc.id}`,tipo:"Nota fiscal",referencia:`${n.tipo?.toUpperCase()||"NF"} ${n.numero}`,nome:doc.legenda||doc.nome||`Nota ${n.numero}`,url:doc.url,obraId:n.obraId,data:n.emissao,fornecedor:n.fornecedorNome,status:n.status,valor:n.valorLiquido||n.valorBruto})): [{id:`nf-${n.id}`,tipo:"Nota fiscal",referencia:`${n.tipo?.toUpperCase()||"NF"} ${n.numero}`,nome:"Sem anexo",url:"",obraId:n.obraId,data:n.emissao,fornecedor:n.fornecedorNome,status:n.status,valor:n.valorLiquido||n.valorBruto}]);
    const compras=(data.pedidos||[]).filter(p=>(obraId==="all"||p.obraId===obraId)&&noPeriodo(p.data)&&p.documentos?.length).flatMap(p=>p.documentos.map(doc=>({id:`pc-${p.id}-${doc.id}`,tipo:"Compra",referencia:p.numero,nome:doc.legenda||doc.nome||"Documento da compra",url:doc.url,obraId:p.obraId,data:p.data,fornecedor:(data.fornecedores||[]).find(f=>f.id===p.fornecedorId)?.nome||"",status:p.status,valor:totalPedido(p)})));
    const cotacoes=(data.cotacoes||[]).filter(c=>(obraId==="all"||c.obraId===obraId)&&noPeriodo(c.data)).flatMap(c=>(c.propostas||[]).flatMap(p=>(p.documentos||[]).map(doc=>({id:`cot-${c.id}-${p.id}-${doc.id}`,tipo:"Cotação",referencia:(data.materiais||[]).find(m=>m.id===c.materialId)?.descricao||"Cotação de material",nome:doc.legenda||doc.nome||"Proposta do fornecedor",url:doc.url,obraId:c.obraId,data:c.data,fornecedor:(data.fornecedores||[]).find(f=>f.id===p.fornecedorId)?.nome||"",status:c.status,valor:Number(mapaDaCotacao(c).totaisPorProposta[p.id]||0)}))));
    const movimentos=[...receitasMov,...despesasMov].flatMap(item=>documentosDoMovimento(item).filter(doc=>!String(doc.id||"").startsWith("legado-")).map(doc=>({id:`mov-${item.id}-${doc.id}`,tipo:item.tipo||"Movimentação",referencia:item.descricao||"Movimentação financeira",nome:doc.legenda||doc.nome,url:doc.url,obraId:item.obraId,data:item.data,fornecedor:"",status:item.status,valor:item.valor})));
    // O Financeiro audita os documentos pelo ArcD, sem receber acesso direto
    // à estrutura administrativa de pastas do OneDrive.
    const pastas=currentUser?.role==="admin"?obrasSelecionadas.filter(o=>o.oneDriveUrl).map(o=>({id:`obra-${o.id}`,tipo:"Pasta da obra",referencia:o.name,nome:"Diretório administrativo no OneDrive",url:o.oneDriveUrl,obraId:o.id,data:"",fornecedor:"",status:"disponivel",valor:0})):[];
    const termo=normalizarIdentificacaoObra(buscaDoc);const vistos=new Set();return[...fiscais,...compras,...cotacoes,...movimentos,...pastas].filter(item=>{const chave=item.url||item.id;if(vistos.has(chave))return false;vistos.add(chave);return !termo||normalizarIdentificacaoObra([item.tipo,item.referencia,item.nome,item.fornecedor,(data.obras||[]).find(o=>o.id===item.obraId)?.name].join(" ")).includes(termo);}).sort((a,b)=>String(b.data||"").localeCompare(String(a.data||"")));
  },[data,notas,obraId,docPeriodo,ym,buscaDoc,obrasSelecionadas,receitasMov,despesasMov,documentosDoMovimento,currentUser?.role]);
  const obraNome=id=>(data.obras||[]).find(o=>o.id===id)?.name||"Administrativo";
  const statusCor=status=>["paga","aprovada","recebido","recebida","conciliada"].includes(status)?C.green:["cancelada","ignorada"].includes(status)?C.muted:status==="vencida"?C.red:status==="a conciliar"?C.purple:C.orange;
  const maiorGrafico=Math.max(faturamento,custos,recebido,Math.abs(resultado),1);
  return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero headingLevel={2}
      eyebrow="Controle corporativo"
      title="Administrativo financeiro"
      description="Visão consolidada ou por obra, com movimentações, resultado e documentos auditáveis."
      actions={<TabRow tabs={[["resumo","Resumo"],["receitas","Receitas"],["despesas","Despesas"],["resultados","Resultados"],["documentos","Documentos"]]} active={aba} onChange={setAba}/>}
    />
    <div style={{display:"grid",gridTemplateColumns:formGrid(3),gap:"var(--arcd-space-2)"}}><Sel label="Obra" value={obraId} onChange={setObraId} options={[{v:"all",l:"Todas as obras"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/><Sel label="Mês" value={String(mes)} onChange={v=>setMes(Number(v))} options={Array.from({length:12},(_,i)=>({v:String(i),l:fullMonth(i)}))}/><Sel label="Ano" value={String(ano)} onChange={v=>setAno(Number(v))} options={Array.from({length:5},(_,i)=>agora.getFullYear()-2+i).map(v=>({v:String(v),l:String(v)}))}/></div>
    {aba==="resumo"&&<>
      <div style={{display:"grid",gridTemplateColumns:cols(2,3,3),gap:"var(--arcd-space-2)"}}>{[["Faturamento",faturamento,C.green,"emitido"],["Recebido",recebido,C.blue,"entrada de caixa"],["A receber",aReceber,C.orange,`${contar(receitasAbertas.length,"título","títulos")}`],["Custos e despesas",custos,C.red,despesasAdministrativas?`${fmt(despesasAdministrativas)} administrativo`:"regime gerencial"],["Notas em aberto",valorNotasAbertas,C.purple,`${contar(notasAbertas.length,"documento","documentos")}`],["Resultado",resultado,(resultado>0?C.green:resultado<0?C.red:C.muted),faturamento?`${((resultado/faturamento)*100).toFixed(1)}% de margem`:"sem faturamento"]].map(([l,v,c,s])=><div key={l} style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:`3px solid ${c}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{l}</p><p style={{fontSize:"var(--arcd-type-section-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:c,marginTop:"var(--arcd-space-half)"}}>{fmt(v)}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{s}</p></div>)}</div>
      <div style={{display:"grid",gridTemplateColumns:cols("1fr","1fr","1fr 1fr"),gap:"var(--arcd-space-2)"}}>
        <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}><div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Próximas receitas</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Medições ainda não recebidas</p></div><div style={{maxHeight:230,overflowY:"auto"}}>{receitasAbertas.slice(0,12).map(item=>{const vencida=item.dataVencimento&&item.dataVencimento<today();return <div key={item.id} style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{item.descricao||`Medição ${item.numeroParcela||""}`}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{obraNome(item.obraId)} · {item.dataVencimento?fmtDate(item.dataVencimento):"sem vencimento"}</p></div><b style={{fontSize:"var(--arcd-type-label)",color:vencida?"var(--arcd-danger-text)":"var(--arcd-success-text)",whiteSpace:"nowrap"}}>{fmt(item.valorPrevisto)}</b></div>})}{!receitasAbertas.length&&<p style={{padding:"var(--arcd-space-4)",textAlign:"center",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Nenhuma receita em aberto no período.</p>}</div></div>
        <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}><div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Próximas obrigações</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Notas aguardando pagamento ou conferência</p></div><div style={{maxHeight:230,overflowY:"auto"}}>{notasAbertas.sort((a,b)=>String(a.vencimento).localeCompare(String(b.vencimento))).slice(0,12).map(item=>{const vencida=item.vencimento&&item.vencimento<today();return <div key={item.id} style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{item.fornecedorNome||`Nota ${item.numero}`}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{obraNome(item.obraId)} · {item.vencimento?fmtDate(item.vencimento):"sem vencimento"}</p></div><b style={{fontSize:"var(--arcd-type-label)",color:vencida?"var(--arcd-danger-text)":"var(--arcd-warning-text)",whiteSpace:"nowrap"}}>{fmt(item.valorLiquido||item.valorBruto)}</b></div>})}{!notasAbertas.length&&<p style={{padding:"var(--arcd-space-4)",textAlign:"center",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Nenhuma obrigação fiscal em aberto.</p>}</div></div>
      </div>
      {obraId==="all"&&<div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflowX:"auto"}}><table className="arcd-data-table__table" style={{width:"100%",minWidth:720,borderCollapse:"collapse"}}><thead><tr style={{background:"var(--arcd-surface-muted)"}}>{["Obra","Faturado","Recebido","Custos","Resultado","A receber","Margem"].map(h=><th key={h} style={{padding:"var(--arcd-space-2)",textAlign:h==="Obra"?"left":"right",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{h}</th>)}</tr></thead><tbody>{linhasObra.map(l=>{const res=l.faturamento-l.totalCustos;return <tr key={l.obra.id} onClick={()=>setObraId(l.obra.id)} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",cursor:"pointer"}}><td style={{padding:"var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.obra.name}</td>{[l.faturamento,l.recebido,l.totalCustos,res,l.aReceber].map((v,i)=><td key={i} style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:i===3?600:600,color:i===3?(v>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)"):"var(--arcd-text-primary)"}}>{fmt(v)}</td>)}<td style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:res>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)"}}>{l.faturamento?`${pct1(res/l.faturamento*100)}`:"-"}</td></tr>})}</tbody></table></div>}
    </>}
    {["receitas","despesas"].includes(aba)&&<>
      <div style={{display:"grid",gridTemplateColumns:cols(1,3,3),gap:"var(--arcd-space-2)"}}>{(aba==="receitas"?[["Faturado",faturamento,C.green],["Recebido",recebido,C.blue],["A receber",aReceber,C.orange]]:[["Custos e despesas",custos,C.red],["Notas em aberto",valorNotasAbertas,C.purple],["Documentos fiscais",notas.length,C.blue]]).map(([l,v,c])=><div key={l} style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:`3px solid ${c}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{l}</p><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:c,marginTop:"var(--arcd-space-half)"}}>{typeof v==="number"&&l!=="Documentos fiscais"?fmt(v):v}</p></div>)}</div>
      <Inp label={`Pesquisar em ${aba}`} value={buscaMov} onChange={setBuscaMov} placeholder="Descrição, obra, origem ou situação..."/>
      <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflowX:"auto"}}><table className="arcd-data-table__table" style={{width:"100%",minWidth:920,borderCollapse:"collapse"}}><thead><tr style={{background:"var(--arcd-surface-muted)"}}>{["Data","Origem","Descrição","Obra","Situação","Valor","Documentos"].map(h=><th key={h} style={{padding:"var(--arcd-space-2)",textAlign:h==="Valor"?"right":"left",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{h}</th>)}</tr></thead><tbody>{movimentosVisiveis.map(item=>{const cor=statusCor(item.status);const anexos=documentosDoMovimento(item);return <tr key={item.id} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><td style={{padding:"var(--arcd-space-2)",whiteSpace:"nowrap"}}>{item.data?fmtDate(item.data):"-"}</td><td style={{padding:"var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)",color:aba==="receitas"?"var(--arcd-success-text)":"var(--arcd-danger-text)"}}>{item.tipo}</td><td style={{padding:"var(--arcd-space-2)",maxWidth:290,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}} title={item.descricao}>{item.descricao}</td><td style={{padding:"var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{obraNome(item.obraId)}</td><td style={{padding:"var(--arcd-space-2)"}}><span style={{display:"inline-flex",padding:"var(--arcd-space-half) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)",background:`${cor}12`,color:cor,fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",textTransform:"uppercase"}}>{item.status}</span></td><td style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:aba==="receitas"?"var(--arcd-success-text)":"var(--arcd-danger-text)",whiteSpace:"nowrap"}}>{fmt(item.valor)}</td><td style={{padding:"var(--arcd-space-2)"}}><LinksDocumentosAuditaveis documentos={anexos} subindo={subindoAnexoMov&&anexoMov?.item?.id===item.id} onSelecionar={e=>selecionarDocumentoMovimento(item,e)} C={C}/></td></tr>})}</tbody></table>{!movimentosVisiveis.length&&<p style={{padding:"var(--arcd-space-6)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma movimentação encontrada neste período.</p>}</div>
      <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>As origens permanecem identificadas para evitar confundir faturamento, caixa, documento fiscal e transação bancária.</p>
    </>}
    {aba==="resultados"&&<>
      <div style={{display:"grid",gridTemplateColumns:cols("1fr","1fr","1.1fr .9fr"),gap:"var(--arcd-space-2)"}}><div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Composição do período</p>{[["Faturamento",faturamento,C.green],["Recebido",recebido,C.blue],["Custos",custos,C.red],["Resultado",Math.abs(resultado),(resultado>0?C.green:resultado<0?C.red:C.muted)]].map(([l,v,c])=><div key={l} style={{marginTop:"var(--arcd-space-3)"}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",fontSize:"var(--arcd-type-caption)"}}><span style={{fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{l}</span><b style={{color:c}}>{l==="Resultado"&&resultado<0?"- ":""}{fmt(v)}</b></div><div style={{height:7,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-surface-muted)",overflow:"hidden",marginTop:"var(--arcd-space-1)"}}><i style={{display:"block",height:"100%",width:`${Math.max(2,v/maiorGrafico*100)}%`,background:c,borderRadius:"var(--arcd-radius-pill)"}}/></div></div>)}</div><div style={{background:`linear-gradient(145deg,${(resultado>0?C.green:resultado<0?C.red:C.muted)}12,var(--arcd-surface-card))`,border:`var(--arcd-border-width) solid ${resultado>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)"}55`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",display:"flex",flexDirection:"column",justifyContent:"center"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>Resultado gerencial</p><p style={{fontSize:"clamp(25px,5vw,40px)",fontWeight:"var(--arcd-font-weight-semibold)",color:resultado>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)",marginTop:"var(--arcd-space-1)"}}>{fmt(resultado)}</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>{faturamento?`${pct1(resultado/faturamento*100)} de margem no período`:"Sem faturamento no período"}</p></div></div>
      <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflowX:"auto"}}><table className="arcd-data-table__table" style={{width:"100%",minWidth:720,borderCollapse:"collapse"}}><thead><tr style={{background:"var(--arcd-surface-muted)"}}>{["Obra","Faturado","Recebido","Custos","Resultado","A receber","Margem"].map(h=><th key={h} style={{padding:"var(--arcd-space-2)",textAlign:h==="Obra"?"left":"right",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{h}</th>)}</tr></thead><tbody>{linhasObra.map(l=>{const res=l.faturamento-l.totalCustos;return <tr key={l.obra.id} onClick={()=>setObraId(l.obra.id)} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",cursor:"pointer"}}><td style={{padding:"var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.obra.name}</td>{[l.faturamento,l.recebido,l.totalCustos,res,l.aReceber].map((v,i)=><td key={i} style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:i===3?600:600,color:i===3?(v>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)"):"var(--arcd-text-primary)"}}>{fmt(v)}</td>)}<td style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:res>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)"}}>{l.faturamento?`${pct1(res/l.faturamento*100)}`:"-"}</td></tr>})}</tbody></table></div>
    </>}
    {aba==="documentos"&&<><div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:"var(--arcd-space-2)",alignItems:"end"}}><Inp label="Pesquisar nota, fornecedor, obra ou arquivo" value={buscaDoc} onChange={setBuscaDoc} placeholder="Ex.: B2-04, energia, fornecedor..."/><StandardButton variant="secondary" onClick={()=>setDocPeriodo(v=>v==="periodo"?"todos":"periodo")} aria-pressed={docPeriodo==="periodo"}>{docPeriodo==="periodo"?`${fullMonth(mes)} ${ano}`:"Todo o histórico"}</StandardButton></div><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>{documentos.map(item=>{const cor=statusCor(item.status);return <div key={item.id} style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:`var(--arcd-border-width) solid ${item.url?"var(--arcd-action-primary)":"var(--arcd-warning-text)"}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><div style={{minWidth:0,flex:1}}><div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"center",flexWrap:"wrap"}}><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase"}}>{item.tipo}</span><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor,background:`${cor}12`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-half) var(--arcd-space-1)"}}>{item.status||"cadastrado"}</span></div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{item.referencia} · {item.nome}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{obraNome(item.obraId)}{item.fornecedor?` · ${item.fornecedor}`:""}{item.data?` · ${fmtDate(item.data)}`:""}{item.valor?` · ${fmt(item.valor)}`:""}</p></div>{item.url?<a href={item.url} target="_blank" rel="noreferrer" style={{display:"inline-flex",alignItems:"center",gap:"var(--arcd-space-1)",border:"var(--arcd-border-width) solid var(--arcd-action-primary)",background:"color-mix(in srgb, var(--arcd-action-primary) 5%, transparent)",color:"var(--arcd-action-primary)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1) var(--arcd-space-2)",fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",textDecoration:"none"}}><Ic n="file" s={12}/> Visualizar</a>:<span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>SEM ANEXO</span>}</div>})}{!documentos.length&&<div style={{padding:"var(--arcd-space-6)",textAlign:"center",border:"var(--arcd-border-width) dashed var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>Nenhuma nota ou documento encontrado com os filtros escolhidos.</div>}</div></>}
    <ModalLegendaDocumento anexo={anexoMov} setAnexo={setAnexoMov} onClose={()=>!subindoAnexoMov&&setAnexoMov(null)} onSalvar={salvarDocumentoMovimento} salvando={subindoAnexoMov} titulo="Anexar documento à movimentação" C={C}/>
  </div>;
}

function RankingFinanceiro({data,year,month,obraId="",onSelecionarObra,C=C_ARCD_SETOR}){
  const [filtro,setFiltro]=useState("todos");
  const rankingCompleto=useMemo(()=>calcularRankingFinanceiro(data,year,month),[data,year,month]);
  const ranking=obraId?rankingCompleto.filter(r=>r.id===obraId):rankingCompleto;
  const linhas=ranking.filter(r=>filtro==="todos"||(filtro==="saudaveis"&&r.nota>=70)||(filtro==="atencao"&&r.nota>=55&&r.nota<70)||(filtro==="criticas"&&r.nota<55));
  const media=ranking.length?Math.round(ranking.reduce((s,r)=>s+r.nota,0)/ranking.length):0;
  const corNota=nota=>nota>=80?C.green:nota>=70?C.blue:nota>=55?C.orange:C.red;
  const conceitoNota=r=>r?.faixa?.conceito||r?.conceito||(r?.nota>=90?"A+":r?.nota>=80?"A":r?.nota>=70?"B":r?.nota>=55?"C":"D");
  return <section style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:C.shHair}}>
    <div style={{padding:"var(--arcd-space-3) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"flex-start",flexWrap:"wrap",background:`linear-gradient(135deg,${C.surface},${C.card})`,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><div><h3 style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>Análise financeira das obras</h3><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Eficiência, caixa e conformidade no período selecionado.</p></div><div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap"}}>{[["todos","Todas"],["saudaveis","Saudáveis"],["atencao","Atenção"],["criticas","Críticas"]].map(([v,l])=><button key={v} onClick={()=>setFiltro(v)} style={{border:`var(--arcd-border-width) solid ${filtro===v?C.yellow:C.border}`,background:filtro===v?`${C.yellow}16`:"var(--arcd-surface-card)",color:filtro===v?C.yellowD:"var(--arcd-text-secondary)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1) var(--arcd-space-2)",fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>{l}</button>)}</div></div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:1,background:"var(--arcd-border-subtle)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{[["Obras avaliadas",ranking.length,C.text],["Nota média",`${media}/100`,corNota(media)],["Resultado negativo",ranking.filter(r=>r.resultado<0).length,C.red],["Com alertas",ranking.filter(r=>r.alertas.length).length,C.orange]].map(([l,v,c])=><div key={l} style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-page)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:.4}}>{l}</p><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:c,marginTop:"var(--arcd-space-half)"}}>{v}</p></div>)}</div>
    <div className="scroll-x" tabIndex={0} role="region" aria-label="Conferência financeira das obras"><table className="arcd-data-table__table" style={{width:"100%",minWidth:1020,borderCollapse:"collapse"}}><thead><tr>{["#","Obra","Nota","Resultado","Margem","Recebido / faturado","Saldo de caixa","NF vencida","Sem NF","A conciliar"].map(h=><th key={h} style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",textAlign:["#","Obra"].includes(h)?"left":"right",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{h}</th>)}</tr></thead><tbody>{linhas.map(r=><tr key={r.id} onClick={()=>onSelecionarObra?.(r.id)} style={{cursor:onSelecionarObra?"pointer":"default",background:"var(--arcd-surface-card)"}}><td style={{padding:"var(--arcd-space-2)",fontWeight:600,color:r.posicao<=3?C.yellowD:"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{r.posicao}</td><td style={{padding:"var(--arcd-space-2)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><button type="button" aria-label={`Ver análise de ${r.nome}`} onClick={event=>{event.stopPropagation();onSelecionarObra?.(r.id);}} style={{fontSize:"var(--arcd-type-control)",fontWeight:600,color:"var(--arcd-text-primary)",border:0,background:"transparent",textAlign:"left",padding:"var(--arcd-space-1) 0",cursor:"pointer"}}>{r.nome}</button><p style={{fontSize:"var(--arcd-type-caption)",color:r.alertas.length?C.orange:C.green,marginTop:"var(--arcd-space-half)",maxWidth:360,whiteSpace:"normal"}}>{r.alertas.length?r.alertas.join(" · "):"sem alertas relevantes"}</p></td><td style={{padding:"var(--arcd-space-2)",textAlign:"right",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><span style={{display:"inline-flex",alignItems:"center",gap:"var(--arcd-space-1)"}}><Badge color={corNota(r.nota)}>{conceitoNota(r)}</Badge><b style={{fontSize:"var(--arcd-type-body)",color:corNota(r.nota)}}>{r.nota}</b></span></td><td style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:600,color:(r.resultado>0?C.green:r.resultado<0?C.red:C.muted),borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{fmt(r.resultado)}</td><td style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:600,color:(r.margemPct>0?C.green:r.margemPct<0?C.red:C.muted),borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{pct1(r.margemPct)}</td><td style={{padding:"var(--arcd-space-2)",textAlign:"right",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{pct1(r.recebimentoPct)}</td><td style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:600,color:(r.saldoCaixa>0?C.green:r.saldoCaixa<0?C.red:C.muted),borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{fmt(r.saldoCaixa)}</td>{[r.notasVencidas,r.pedidosSemNota,r.naoConciliados].map((v,i)=><td key={i} style={{padding:"var(--arcd-space-2)",textAlign:"right",fontWeight:v?600:500,color:v?(i===0?C.red:C.orange):"var(--arcd-text-secondary)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>{v}</td>)}</tr>)}</tbody></table></div>
    {!linhas.length&&<div style={{padding:"var(--arcd-space-5)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma obra com movimentação financeira neste filtro.</div>}
    <details style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}><summary style={{cursor:"pointer",fontWeight:600,color:C.blue}}>Como a nota é calculada</summary><div style={{marginTop:"var(--arcd-space-2)",lineHeight:1.55}}><strong>Margem real — 35%:</strong> resultado depois dos custos da obra. <strong>Recebimento — 25%:</strong> quanto do faturamento virou caixa. <strong>Saúde do caixa — 20%:</strong> recebido menos custos no período. <strong>Conformidade — 20%:</strong> parte de 100 e perde pontos por notas vencidas, pedidos sem NF e pagamentos não conciliados. Obras sem qualquer movimentação no período não entram no ranking. Clique em uma linha para filtrar os demais KPIs pela obra.</div></details>
  </section>;
}

function HomologacaoFinanceira({data,showToast,C=C_ARCD_SETOR}){
  const {isMobile}=useBreakpoint();
  const [relatorio,setRelatorio]=useState(null);
  const [erro,setErro]=useState("");
  const [carregando,setCarregando]=useState(true);
  const [migrando,setMigrando]=useState(false);
  const [sincronizando,setSincronizando]=useState(false);
  const carregar=useCallback(async()=>{
    setCarregando(true);
    const resposta=await consultarSombraFinanceira();
    if(!resposta.ok){setErro(resposta.error||"Não foi possível consultar a homologação.");setRelatorio(null);}
    else{setErro("");setRelatorio(resposta);}
    setCarregando(false);
  },[showToast]);
  useEffect(()=>{carregar();},[carregar]);
  const preparar=async()=>{
    if(!window.confirm("Aplicar a migration FIN-002 versionada no Supabase? Ela é atômica, idempotente e ainda não ativa o motor financeiro."))return;
    setMigrando(true);
    const resposta=await prepararSombraFinanceira();
    setMigrando(false);
    if(!resposta.ok){setErro(resposta.error||"A migration não foi aplicada.");showToast(resposta.error||"A migration não foi aplicada.","error");return;}
    showToast("Migration FIN-002 aplicada e validada.");
    await carregar();
  };
  const sincronizar=async()=>{
    if(!window.confirm("Executar a carga idempotente do legado no razão canônico? Esta ação grava a sincronização dos registros de origem e não altera a ativação do motor. Confira as divergências antes de continuar."))return;
    setSincronizando(true);
    const resposta=await sincronizarSombraFinanceira();
    setSincronizando(false);
    if(!resposta.ok){showToast(resposta.error||"A carga em sombra falhou.","error");return;}
    setRelatorio(resposta);
    const totalDivergencias=(resposta.divergencias?.length||0)+(resposta.divergenciasDRE?.length||0);
    showToast(resposta.prontoParaAtivar?"Carga concluída. Atualize o relatório para conferir as verificações da homologação.":`Carga concluída com ${contar(totalDivergencias,"divergência","divergências")} para revisão.`,resposta.prontoParaAtivar?undefined:"warn");
  };
  const gerarProjecoes=async ids=>{
    const resultado=await gerarProjecoesDreAusentes(ids);
    if(!resultado.ok)return resultado;
    showToast(`Geração concluída · ${contar(resultado.generated,"projeção criada","projeções criadas")}.`);
    await carregar();
    return resultado;
  };
  return <div className="record-recovery">
    <PageHero headingLevel={2} title="Homologação financeira" description={isMobile?undefined:"Compare os dados de origem, o razão financeiro e as projeções do DRE. Consultar não altera registros."} actions={<div className="closing-pending__actions"><Btn v="ghost" onClick={carregar} disabled={carregando}>Atualizar relatório</Btn></div>}/>
    {carregando&&<LoadingState label="o razão canônico"/>}
    {!carregando&&!relatorio&&<div role="alert"><h3>Não foi possível consultar a homologação</h3><p>{erro||"Relatório indisponível. Confira a conexão e tente Atualizar relatório."}</p><p>Uma consulta indisponível não significa que o banco precisa de preparação.</p><TaskDisclosure summary="Preparação técnica do banco"><p>Use somente após o responsável técnico confirmar a necessidade. Esta ação aplica a preparação existente e não altera a ativação do motor.</p><Btn onClick={preparar} disabled={migrando}>{migrando?"Preparando banco...":"Preparar banco com segurança"}</Btn></TaskDisclosure></div>}
    {relatorio&&<FinancialHomologationReport report={relatorio} works={data.obras||[]} onGenerateMissing={gerarProjecoes}/>}
    <TaskDisclosure summary="Sincronização técnica dos registros"><p>Esta operação grava a sincronização existente. Confira o diagnóstico com o responsável financeiro antes de executar; ela não ativa nem desativa o motor.</p><Btn v="ghost" onClick={sincronizar} disabled={sincronizando||carregando}>{sincronizando?"Sincronizando registros...":"Executar carga idempotente"}</Btn></TaskDisclosure>
  </div>;
}

function FechamentoFinanceiroMensal({data,update,showToast,currentUser,onMemorial,onDocuments,onCorrect,onBank,C=C_ARCD_SETOR}){
  const agora=new Date();
  const [competencia,setCompetencia]=useWorkspaceState('fin','closingCompetence',`${agora.getFullYear()}-${String(agora.getMonth()+1).padStart(2,"0")}`);
  const [processando,setProcessando]=useState(false);
  const [closingError,setClosingError]=useState('');
  const [closingStatus,setClosingStatus]=useState(0),[closingNotice,setClosingNotice]=useState('');
  const [exceptionReason,setExceptionReason]=useState('');
  const closingLock=useRef(false);
  const [closingKeys,setClosingKeys]=useWorkspaceState('fin','closingAttemptKeys',{});
  const previa=useMemo(()=>createMonthlyClosingSnapshot(data,{competencia,actor:currentUser,closedAt:"preview"}),[data,competencia,currentUser]);
  const period=useMemo(()=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(competencia))return {start:'',end:''};
    const [year,month]=competencia.split('-').map(Number);
    return {start:`${competencia}-01`,end:new Date(Date.UTC(year,month,0)).toISOString().slice(0,10)};
  },[competencia]);
  const controls=useMemo(()=>monthlyClosingControls(data,period),[data,period]);
  const exception={reason:exceptionReason.trim(),documents:controls.exceptions.map(row=>row.fingerprint)};
  const requiresException=controls.exceptions.length>0;
  const ready=previa.ok&&!currentUser?.obraId&&!controls.blockers.length&&
    (!requiresException||exception.reason.length>=15);
  const lastRevision=(data.fechamentosFinanceiros||[]).filter(item=>item.competencia===competencia&&item.status==="reaberto").at(-1);
  const attemptScope=lastRevision?`${competencia}|${lastRevision.id}`:competencia;
  const fechar=async()=>{
    if(closingLock.current)return;
    if(currentUser?.role!=="admin"||currentUser.obraId){showToast("O fechamento exige administrador sem restrição de obra.","error");return;}
    if(!ready)return;
    const snapshot=createMonthlyClosingSnapshot(data,{competencia,actor:currentUser});
    if(!snapshot.ok){showToast(snapshot.error||"A competência não pode ser fechada.","error");return;}
    if(!window.confirm(`Fechar ${competencia}? Novas liquidações neste período serão bloqueadas no servidor.`))return;
    closingLock.current=true;setProcessando(true);setClosingError('');setClosingStatus(0);setClosingNotice('');
    const closingKey=closingKeys[attemptScope]||`close-${competencia}-${uid()}`;
    setClosingKeys(previous=>({...previous,[attemptScope]:closingKey}));
    try{
    const resposta=await executarComandoFinanceiro({
      type:"CLOSE_ACCOUNTING_PERIOD",
      idempotencyKey:closingKey,
      payload:{startsOn:snapshot.closing.dataInicio,endsOn:snapshot.closing.dataFim,competencia,
        ...(requiresException?{documentException:exception}:{})},
    });
    if(!resposta.ok){setClosingStatus(Number(resposta.status||0));throw new Error(resposta.error||"O servidor não confirmou o fechamento.");}
    if(resposta.closing?.competencia!==competencia||resposta.closing?.status!=='fechado')throw new Error('O servidor não retornou o fechamento auditável. Confira a situação antes de tentar novamente.');
    await update(atual=>({__adotarServidorPatch:true,updatedAt:resposta.updatedAt,sections:{...resposta.sections,
      fechamentosFinanceiros:resposta.sections?.fechamentosFinanceiros||[...(atual.fechamentosFinanceiros||[]).filter(item=>item.id!==resposta.closing.id),resposta.closing],
    }}));
    showToast(`Competência ${competencia} fechada e congelada.`);
    }catch(error){setClosingError(error.message||'Não foi possível confirmar o fechamento. Confira a situação antes de tentar novamente.');}
    finally{closingLock.current=false;setProcessando(false);}
  };
  const fechamentos=(data.fechamentosFinanceiros||[]).filter(item=>item.status==="fechado").sort((a,b)=>String(b.competencia).localeCompare(String(a.competencia)));
  const snap=previa.ok?previa.closing.snapshot:null;
  return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
    <PageHero headingLevel={2} eyebrow="Fechamento contábil" title="Fechamento mensal imutável" description="Selecione a competência e confira os valores e as pendências antes de fechar o período."/>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,240px),1fr))",gap:"var(--arcd-space-2)",alignItems:"end"}}>
      <Inp label="Competência" type="month" disabled={processando} value={competencia} onChange={value=>{setCompetencia(value);setClosingError('');setExceptionReason('');}}/>
      <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid ${previa.ok?C.border:C.red}`,borderRadius:"var(--arcd-box-radius)",background:previa.ok?"var(--arcd-surface-card)":`${C.red}08`}}>
        <b style={{fontSize:"var(--arcd-type-label)",color:previa.ok?"var(--arcd-text-primary)":C.red}}>{previa.ok?"Conferência do motor concluída. Revise os controles abaixo.":previa.error}</b>
      </div>
    </div>
    <ClosingPending data={data} competence={competencia} conference={previa.conference} controls={controls} onOpen={onMemorial} onCorrect={onCorrect} onBank={onBank} onDocuments={()=>onDocuments(competencia)}/>
    {previa.ok&&requiresException&&!controls.blockers.length&&<SharedTextarea label="Justificativa da exceção documental"
      description="Informe por que a competência precisa ser fechada e como os documentos serão obtidos. Use ao menos 15 caracteres. Seu nome e a justificativa ficarão no histórico."
      value={exceptionReason} maxLength={1000} disabled={processando} onChange={event=>setExceptionReason(event.target.value)}/>}
    {closingError&&<Alert variant="destructive" role="alert"><AlertDescription>{closingError} A competência selecionada foi mantida. Confira o estado do período antes de repetir a confirmação.</AlertDescription></Alert>}
    {closingStatus===401&&<SessionRenewalFields user={currentUser} onRenew={async password=>{try{const result=await renewEditingSession({email:currentUser.email,password,userId:currentUser.id});if(!result.ok){setClosingError(result.error);return;}setClosingStatus(0);setClosingError('');setClosingNotice('Acesso renovado. Confira a competência e confirme novamente quando estiver pronto.');}catch(error){setClosingError(error.message||'Não foi possível renovar o acesso.');}}}/>}
    {closingNotice&&<p role="status">{closingNotice}</p>}
    {snap&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:"var(--arcd-space-1)"}}>{[
      ["Receita",snap.revenueCents],["Custos",snap.costCents],["Resultado",snap.resultCents],
      ["Entradas",snap.cashInCents],["Saídas",snap.cashOutCents],["A receber",snap.receivableCents],
      ["A pagar",snap.payableCents],["Comprometido",snap.commitmentCents],
    ].map(([label,cents])=><div key={label} style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)"}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600,textTransform:"uppercase"}}>{label}</p><b style={{fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)"}}>{fmt(Number(cents||0)/100)}</b></div>)}</div>}
    <div className="financial-closing__action"><p>{ready?`Competência ${competencia} pronta para confirmação.`:controls.blockers.length?"Resolva os bloqueios para fechar a competência.":requiresException?"Confira a exceção documental para prosseguir.":previa.error||"Confira a competência antes de fechar."}</p><Btn v="success" onClick={fechar} disabled={processando||!ready}>{processando?"Fechando...":"Fechar competência"}</Btn></div>
    <div style={{border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
      <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-card)"}}><b style={{fontSize:"var(--arcd-type-label)"}}>Competências fechadas</b></div>
      {!fechamentos.length?<p style={{padding:"var(--arcd-space-4)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum fechamento mensal registrado.</p>:fechamentos.map(item=><div key={item.id} style={{display:"grid",gridTemplateColumns:"120px minmax(0,1fr) auto",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,alignItems:"center"}}><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{item.competencia}</b><div style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Fechado por {item.fechadoPor||"Administrador"} · {contar(item.snapshot?.eventCount||0,"evento","eventos")} congelados{item.documentException&&<TaskDisclosure summary="Exceção documental"><p>{item.documentException.reason}</p><p>Aprovada por {item.documentException.approvedBy||"Administrador"} · {contar(item.documentException.documentIds?.length||0,"registro","registros")}</p></TaskDisclosure>}</div><Badge color={C.green}>FECHADO</Badge></div>)}
    </div>
  </div>;
}

function Financeiro({ data, update, showToast, currentUser, onOpenWork, dispatchCommand=async()=>({ok:false,reason:"Comandos financeiros indisponíveis."}), C=C_ARCD_SETOR }) {
  const {intent,rememberScope}=useWorkflow();
  const useSessionState=(key,initial)=>useWorkspaceState("fin",key,initial);
  useWorkspaceScroll("fin");
  const [areaFinanceira,setAreaFinanceira]=useSessionState("areaFinanceira","hoje");
  useHelpTopic('fin',FINANCE_HELP[areaFinanceira]||'fin');
  const [todayQueue,setTodayQueue]=useSessionState("todayQueue","all");
  const [duePeriod,setDuePeriod]=useSessionState("duePeriod","all");
  const [todayPreferences,setTodayPreferences]=useQueuePreferences(currentUser?.id,"fin",{direction:"A pagar",layout:"table"});
  const [taskReturn,setTaskReturn]=useState(null);
  const [todayPurchase,setTodayPurchase]=useState(null);
  const [todayPayment,setTodayPayment]=useState(null);
  const [documentView,setDocumentView]=useSessionState("documentView",{query:"",filter:"all",selected:null});
  const [paymentView,setPaymentView]=useSessionState('paymentView',{filter:'fila',query:'',invoiceId:''});
  const [financialReturn,setFinancialReturn]=useSessionState('financialReturn',null);
  const [closingOrigin,setClosingOrigin]=useState(null);
  const [,setClosingReviewMonth]=useWorkspaceState('fin','closingCompetence',today().slice(0,7));
  const [costReviewView,setCostReviewView]=useSessionState("costReviewView",{});
  const [cashScenario,setCashScenario]=useSessionState("cashScenario",{days:30,opening:"",delay:0,overdue:false});
  const [cashView,setCashView]=useSessionState("cashView",{account:"",accountPositions:{}});
  const [forecastView,setForecastView]=useSessionState("forecastView",{area:"cash",asOf:today(),cash:{},labor:{}});
  const [forecastReturn,setForecastReturn]=useState(false);
  const [reportView,setReportView]=useSessionState("reportView",()=>{const date=today(),month=date.slice(0,7);return {kind:"result",group:"work",start:month+"-01",end:new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10),asOf:date,direction:"all",category:"all",account:"all",status:"all",query:"",includeUndated:false};});
  const [documentReturn,setDocumentReturn]=useState(null);
  const [fiscalReturn,setFiscalReturn]=useState(false);
  const positionToRestore=useRef(null);
  useEffect(()=>{
    if(!positionToRestore.current)return;
    const positions=positionToRestore.current;positionToRestore.current=null;
    restoreFinancePosition(positions);
  });
  const [abrirCadastroFiscal,setAbrirCadastroFiscal]=useState(false);
  const [notaParaConferir,setNotaParaConferir]=useState("");
  const [documentMonth,setDocumentMonth]=useSessionState("documentMonth",()=>today().slice(0,7));
  const confirmarNotaAberta=useCallback(()=>setNotaParaConferir(""),[]);
  const conferirNota=id=>{setFiscalReturn(areaFinanceira==="documentos"?{obraId:filterObra,positions:captureFinancePosition(document.querySelector('.document-center'))}:null);setNotaParaConferir(id);setAbrirCadastroFiscal(false);setAreaFinanceira("fiscal");};
  const rememberFinancialOrigin=()=>setFinancialReturn({area:areaFinanceira,obraId:filterObra,month:documentMonth,view:documentView,payments:paymentView,previous:financialReturn});
  const openInvoicePayments=id=>{
    if(!financeNextAction(data,{sourceType:'nota_fiscal',sourceId:id,obraId:(data.notasFiscais||[]).find(n=>n.id===id)?.obraId},currentUser))return;
    rememberFinancialOrigin();setPaymentView({filter:'todas',query:'',invoiceId:id});setAreaFinanceira('pagamentos');
  };
  const {navigate:navigateFinancial}=useWorkflow();
  const openInvoiceBank=id=>{
    const context=invoiceBankContext(data,id,currentUser);
    if(context)navigateFinancial?.('conc',{obraId:context.obraId},{action:'review-financial-origin',record:context});
  };
  const backFinancialOrigin=()=>{
    if(!financialReturn)return;
    setFilterObra(financialReturn.obraId);setDocumentMonth(financialReturn.month);setDocumentView(financialReturn.view);setPaymentView(financialReturn.payments);setAreaFinanceira(financialReturn.area);setFiscalReturn(false);setFinancialReturn(financialReturn.previous||null);
  };
  const openClosingOrigin=row=>{
    if(row.type!=='nota_fiscal'){
      const scope=closingCorrectionScope({user:currentUser,data,command:{payload:{sourceType:row.type,sourceId:row.record.id}}});
      if(!scope.ok){showToast(scope.error,'error');return;}
      setClosingOrigin(row);return;
    }
    rememberFinancialOrigin();setFilterObra('all');
    if(row.type==='nota_fiscal'){conferirNota(row.record.id);return;}
    setDocumentMonth(row.period||'');setDocumentView({query:'',filter:'all',selected:row.id});setAreaFinanceira('documentos');
  };
  const conferenceEvidence={
    available:row=>['despesa_empresa','outra_despesa'].includes(row.type)&&row.issues.includes('missing')
      &&!row.exception&&!isDateInClosedPeriod(data,row.entry.date)
      &&!isCompetenceInClosedPeriod(data,row.period)
      &&closingCorrectionScope({user:currentUser,data,command:{payload:{sourceType:row.type,sourceId:row.record.id}}}).ok,
    open:openClosingOrigin,
  };
  const openConferenceClosing=competence=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(competence))return;
    rememberFinancialOrigin();setClosingReviewMonth(competence);setAreaFinanceira('fechamento');
  };
  const abrirNovaNota=useCallback(()=>{setAbrirCadastroFiscal(true);setAreaFinanceira("fiscal");},[]);
  const abrirFiscal=useCallback(()=>{setAbrirCadastroFiscal(false);setAreaFinanceira("fiscal");},[]);
  const confirmarAberturaFiscal=useCallback(()=>setAbrirCadastroFiscal(false),[]);
  useEffect(()=>{
    if(intent?.tabId!=="fin"||!["review-purchase-invoice","review-purchase-payments"].includes(intent.action)||!['admin','financeiro'].includes(currentUser?.role)||!podeAcessarAba(currentUser,'fin'))return;
    const invoice=(data.notasFiscais||[]).find(n=>String(n.id)===String(intent.record?.invoiceId)&&String(n.obraId)===String(intent.scope?.obraId)&&(!currentUser.obraId||String(n.obraId)===String(currentUser.obraId))&&!n.deletedAt&&n.ativo!==false&&!['cancelada','cancelado','estornada','estornado'].includes(n.status));
    if(!invoice||!financeNextAction(data,{sourceType:'nota_fiscal',sourceId:invoice.id,obraId:invoice.obraId},currentUser))return;
    if(intent.action==="review-purchase-payments"){openInvoicePayments(invoice.id);return;}
    setNotaParaConferir(invoice.id);setAbrirCadastroFiscal(false);setAreaFinanceira('fiscal');
  },[intent?.sequence]);
  const now = new Date();
  const [year,  setYear]  = useSessionState("year",now.getFullYear());
  const [month, setMonth] = useSessionState("month",now.getMonth());
  const [filterObra, setFilterObra] = useSessionState("filterObra","all");
  useSyncedWorkObra(filterObra,setFilterObra,{allowedIds:(data.obras||[]).map(o=>o.id),allValue:"all"});
  useEffect(()=>{rememberScope?.("fin",{obraId:filterObra==="all"?"":filterObra,year,month,period:"mes"});},[filterObra,year,month,rememberScope]);
  useEffect(()=>{
    if(intent?.tabId!=="fin"||intent.action==="resume"||intent.linked===false)return;
    setFilterObra(currentUser?.obraId||intent.scope?.obraId||"all");
    if(intent.scope?.year!=null)setYear(intent.scope.year);
    if(intent.scope?.month!=null)setMonth(intent.scope.month);
  },[intent?.sequence]);
  const [expanded, setExpanded] = useSessionState("expanded",null);
  const [payModal, setPayModal] = useState(false);
  const [paymentCommandPending,setPaymentCommandPending]=useState(false);
  const [payForm, setPayForm] = useState({ obraId:"", date:today(), amount:"", description:"" });
  const PF = k => v => setPayForm(f=>({...f,[k]:v}));

  const years = Array.from({length:4},(_,i)=>now.getFullYear()-1+i).map(y=>({v:String(y),l:String(y)}));
  // Esta tela não soma fatos operacionais. Todos os seus valores monetários
  // chegam do mesmo adaptador que alimenta o DRE, caixa e posições financeiras.
  const financialView = useMemo(
    () => calcVisaoFinanceira(data, year, month, filterObra),
    [data, year, month, filterObra],
  );
  const obraRows = financialView.rows;
  const T = financialView.summary;
  const totalMarginPct = T.marginPct;
  const allPayments = financialView.receipts;
  const [memorial,setMemorial]=useState(null);
  const currentDate=today();
  const canPlanFinance=currentUser?.active!==false&&["admin","financeiro"].includes(currentUser?.role)&&podeAcessarAba(currentUser,"fin");
  const dueRange=useMemo(()=>duePeriodRange(currentDate,duePeriod),[currentDate,duePeriod]);
  const queues=useMemo(()=>areaFinanceira==="hoje"?todayQueues(data,financialView.selected.ledger,filterObra,currentDate,{includeProvisional:canPlanFinance,dueRange}):[],[data,financialView,filterObra,currentDate,canPlanFinance,areaFinanceira,dueRange]);
  const saveExpenseDue=async(item,dueDate)=>{
    const result=await dispatchCommand(()=>({
      type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_DUE_DATE_SET,idempotencyKey:`expense-due-${uid()}`,
      expectedVersion:Number(item.record.version||0),actorId:currentUser.id,actorName:currentUser.nome,
      payload:{expenseId:item.sourceId,dueDate},
    }));
    if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o vencimento.");
    showToast("Vencimento atualizado na previsão.");
  };
  const openMetric=key=>setMemorial({title:({result:"Resultado",revenue:"Receita reconhecida",costs:"Custos incorridos",cashIn:"Entradas de caixa",cashOut:"Saídas de caixa",receivable:"Contas a receber",payable:"Contas a pagar"})[key],items:overviewEntries(data,financialView.selected,filterObra,key),totalCents:Math.round(T[key]*100),context:`${fullMonth(month)} ${year} · ${filterObra==="all"?"Todas as obras":data.obras.find(o=>o.id===filterObra)?.name} · ${["receivable","payable"].includes(key)?"Posição acumulada até o fim do mês":["cashIn","cashOut"].includes(key)?"Data do movimento":"Competência"}`});
  const openSecondaryMetric=index=>{
    const titles=["Custos comprometidos","Recebimentos não alocados","Pagamentos não alocados","Estornos e cancelamentos"];
    const keys=["committed","unallocatedReceipts","unallocatedPayments","reversals"];
    const movements=selectFinancialMovements(financialView.selected.ledger,{...(filterObra==="all"?{}:{obraId:filterObra}),startDate:financialView.selected.per0,endDate:financialView.selected.perF});
    const items=index===0?overviewEntries(data,financialView.selected,filterObra,"committed"):movements.filter(e=>index===3?["revenue_reversal","cost_reversal"].includes(e.natureza)&&e.origem!=="transferencia_estoque":e.unallocated&&e.natureza===(index===1?"cash_in":"cash_out")).map(e=>financialEntry(data,e));
    setMemorial({title:titles[index],items,totalCents:Math.round(T[keys[index]]*100),context:`${fullMonth(month)} ${year} · ${index===0?"Compromissos acumulados até o fim do mês":index===3?"Estornos financeiros no período; cancelamentos sem efeito não compõem o valor":"Data do movimento"}`});
  };
  const stageLedger=useMemo(()=>areaFinanceira==="etapas"?calcLedgerAcumulado(data,(data.obras||[]).filter(w=>filterObra==="all"||w.id===filterObra).map(w=>w.id),Number(currentDate.slice(0,4)),Number(currentDate.slice(5,7))-1):null,[data,filterObra,currentDate,areaFinanceira]);
  const memorialDocuments=useMemo(()=>memorial?documentRegister(data):[],[data,memorial]);
  const findMemorialDocument=item=>memorialDocuments.find(row=>row.record.id===item.sourceId&&row.type===({pagamento_nota:"nota_fiscal"}[item.sourceType]||item.sourceType))||memorialDocuments.find(row=>row.type==="nota_fiscal"&&item.invoices?.some(invoice=>invoice.id===row.record.id));
  const openMemorialDocuments=(item,detail,positions)=>{
    const row=findMemorialDocument(item);if(!row)return;
    setDocumentReturn({area:areaFinanceira,detail,month:documentMonth,view:documentView,obraId:filterObra,positions,previous:documentReturn});
    setDocumentMonth(row.period||"");setDocumentView({query:"",filter:"all",selected:row.id});
    setMemorial(null);setAreaFinanceira("documentos");
  };
  const backToMemorial=()=>{
    positionToRestore.current=documentReturn.positions;
    setDocumentMonth(documentReturn.month);setDocumentView(documentReturn.view);setFilterObra(documentReturn.obraId);
    setAreaFinanceira(documentReturn.area);setMemorial(documentReturn.detail);setDocumentReturn(documentReturn.previous||null);
  };
  const memorialPanel=memorial?<FinancialMemorial detail={memorial} onClose={()=>setMemorial(null)} onOpenWork={onOpenWork} canOpenDocuments={findMemorialDocument} onDocuments={["admin","financeiro"].includes(currentUser?.role)?openMemorialDocuments:undefined}/>:null;
  const openTodayAction=item=>{
    const action=financeNextAction(data,item,currentUser);if(!action)return;
    if(action.kind==='rental-reconciliation'){navigateFinancial?.('conc',{}, {action:'reconcile-rental-invoice',record:{invoiceId:action.id}});return;}
    if(action.kind==='purchase'){setTodayPurchase({pedidoId:action.id});return;}
    const row=action.kind==='document'?documentRegister(data).find(r=>r.type===action.type&&String(r.record.id)===String(action.id)):null;
    if(action.kind==='document'&&!row)return;
    setTaskReturn({area:areaFinanceira,obraId:filterObra,positions:captureFinancePosition(document.querySelector('main')),month:documentMonth,view:documentView,label:todayPurchase?'Voltar à conferência da compra':areaFinanceira==='pagamentos'?'Voltar à fila de pagamentos':'Voltar à fila financeira'});
    if(action.kind==='invoice'){conferirNota(action.id);return;}
    setDocumentMonth(row.period||'');setDocumentView({query:'',filter:'all',selected:row.id});setAreaFinanceira('documentos');
  };
  const workFilter=<Sel label="Obra" description="Segue a Obra em foco" value={filterObra} onChange={setFilterObra} options={[{v:"all",l:"Todas as obras"},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>;


  // Gráfico: receita vs custo MO por obra
  const chartData = obraRows.map(r=>({
    name: r.name.length>12 ? r.name.slice(0,12)+"..." : r.name,
    Receita: Math.round(r.revenue),
    CustoMO: Math.round(r.laborCost),
    Margem:  Math.round(r.margin),
  }));

  // Grafico: recebimentos e custos por QUINZENA (ultimos 4 meses = 8 quinzenas).
  // Como o pagamento e quinzenal, o grafico segue a mesma cadencia - cada ponto
  // e a 1a ou 2a quinzena de um mes. Recebido e Terceiros entram pela data real
  // do lancamento; o custo de MO e rateado por dias trabalhados na quinzena.
  const quinzenalChart = financialView.fortnightly;

  const savePayment = async() => {
    if(paymentCommandPending)return;
    setPaymentCommandPending(true);
    const id=uid();
    try {
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.MANUAL_RECEIPT_CREATED,
        idempotencyKey:`manual-receipt-create-${id}-${uid()}`,
        expectedVersion:0,
        actorId:currentUser?.id||"",
        actorName:currentUser?.nome||"",
        payload:{receipt:{...payForm,id}},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o recebimento.");
      setPayModal(false);
      setPayForm({obraId:"",date:today(),amount:"",description:""});
      showToast("Recebimento registrado.");
    } catch (error) {
      showToast(error.message||"Não foi possível registrar o recebimento.","error");
    } finally {
      setPaymentCommandPending(false);
    }
  };

  const removePayment = async id => {
    if(paymentCommandPending)return;
    const motivo=window.prompt("Motivo do estorno do recebimento:");
    if(!String(motivo||"").trim())return;
    setPaymentCommandPending(true);
    try {
      const result=await dispatchCommand(atual=>{
        const receipt=(atual.payments||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.MANUAL_RECEIPT_REVERSED,
          idempotencyKey:`manual-receipt-reverse-${id}-${uid()}`,
          expectedVersion:Number(receipt?.version||0),
          actorId:currentUser?.id||"",
          actorName:currentUser?.nome||"",
          payload:{receiptId:id,reason:motivo},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o estorno.");
      showToast("Recebimento estornado e preservado para auditoria.");
    } catch (error) {
      showToast(error.message||"Não foi possível estornar o recebimento.","error");
    } finally {
      setPaymentCommandPending(false);
    }
  };

  const exportXLS = async () => {
    await carregarXLSX();
    const wb=XLSX.utils.book_new();
    // Aba KPIs
    const h1=["Obra","Tipo Contrato","Valor Contrato","Custo MO","Custo incorrido","Receita reconhecida","Resultado","Margem %","Entrada de caixa","Comprometimento %"];
    const b1=obraRows.map(r=>[r.name,CONTRACT_LABELS[r.contractType]||r.contractType,r.contractValue,r.laborCost+r.benefitCost,r.costs,r.revenue,r.margin,r.marginPct.toFixed(1)+"%",r.received,r.commitment!=null?r.commitment.toFixed(1)+"%":"-"]);
    const ws1=XLSX.utils.aoa_to_sheet([[`KPIs Financeiros - ${fullMonth(month)} ${year}`],[],h1,...b1,["TOTAL","","",T.labor,T.costs,T.revenue,T.result,(totalMarginPct).toFixed(1)+"%",T.cashIn,""]]);
    ws1["!cols"]=[22,16,14,12,14,16,12,10,14,14].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,ws1,"KPIs por Obra");
    // Aba recebimentos
    const h2=["Data","Obra","Valor","Descrição"];
    const b2=allPayments.map(p=>[p.date,data.obras.find(o=>o.id===p.obraId)?.name||"-",p.amount,p.description]);
    const ws2=XLSX.utils.aoa_to_sheet([["Recebimentos registrados"],[],h2,...b2]);
    ws2["!cols"]=[12,22,12,30].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,ws2,"Recebimentos");
    await XLSX.writeFile(wb,`arcd-financeiro-${year}-${String(month+1).padStart(2,"0")}.xlsx`);
    showToast("Excel exportado.");
  };

  // Map obraId->nome, montado uma vez, em vez de .find() por linha de
  // recebimento renderizada.
  const obraPorIdFin = useMemo(() => new Map(data.obras.map(o => [o.id, o])), [data.obras]);
  const obraName = id => obraPorIdFin.get(id)?.name||"-";

  const StatusBar = ({pct, color=C.green}) => (
    <div style={{height:6,background:"var(--arcd-surface-muted)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden",marginTop:"var(--arcd-space-1)"}}>
      <div style={{height:"100%",width:`${Math.min(pct,100)}%`,background:pct>100?"var(--arcd-danger-text)":color,borderRadius:"var(--arcd-radius-pill)",transition:"width .3s"}}/>
    </div>
  );

  const podeAcessarAdministrativoFinanceiro=["admin","financeiro"].includes(currentUser?.role);
  const abasFinanceiras=[["hoje","Hoje"],["caixa","Caixa por conta"],["visao","Visão financeira"],...(podeAcessarAdministrativoFinanceiro?[["etapas","Custos por etapa"],["previsoes","Previsões gerenciais"],["documentos","Documentos"],["relatorios","Relatórios financeiros"],["pagamentos","Pagamentos"],["administrativo","Administrativo"],["fiscal","Notas fiscais"]]:[]),...(currentUser?.role==="admin"?[["fechamento","Fechamento"],["homologacao","Homologação"]]:[]),["ia","Modo IA"]];
  const navegacaoFinanceira=<><WorkspaceHeading title="Financeiro" navigation={<WorkspaceNavigation className="financial-navigation" label="Áreas do financeiro" active={areaFinanceira} onChange={value=>{if(value==="previsoes")setForecastView(previous=>({...previous,compactCash:false}));setAreaFinanceira(value);}}
    items={abasFinanceiras.filter(([id])=>["hoje","pagamentos","caixa","documentos"].includes(id)).map(([id,label])=>({id,label}))}
    toolsLabel="Mais áreas"
    tools={abasFinanceiras.filter(([id])=>!["hoje","pagamentos","caixa","documentos"].includes(id)).map(([id,label])=>({id,label}))}/>}/>
    {areaFinanceira==="etapas"&&<WorkspaceCommandBar label="Comandos do Financeiro" scope={workFilter}/>}
    {financialReturn&&!taskReturn&&!fiscalReturn&&!documentReturn&&<nav className="financial-origin-return" aria-label="Retorno à conferência financeira"><p>Retome a origem com o recorte anterior.</p><Button variant="outline" onClick={backFinancialOrigin}>{financialReturn.area==="fechamento"?"Voltar à conferência do fechamento":financialReturn.area==="documentos"?"Voltar à central de documentos":"Voltar à rotina financeira de origem"}</Button></nav>}{taskReturn&&<Btn v="ghost" onClick={()=>{positionToRestore.current=taskReturn.positions;setFilterObra(taskReturn.obraId);setDocumentMonth(taskReturn.month);setDocumentView(taskReturn.view);setAreaFinanceira(taskReturn.area);setTaskReturn(null);}}>{taskReturn.label}</Btn>}</>;
  const financialPlanningNav=canPlanFinance&&<WorkspaceNavigation label="Planejamento de pagamentos e recebimentos"
    active={areaFinanceira==="previsoes"?(forecastView.area==="cash"?"cash":""):todayPreferences.direction}
    items={[{id:"A pagar",label:"A pagar"},{id:"A receber",label:"A receber"},{id:"cash",label:"Caixa de 13 semanas"}]}
    onChange={value=>{
      if(value==="cash"){setForecastView(previous=>({...previous,area:"cash",asOf:currentDate,compactCash:true}));setAreaFinanceira("previsoes");return;}
      if(value!==todayPreferences.direction)setTodayQueue("all");
      setTodayPreferences({...todayPreferences,direction:value});setAreaFinanceira("hoje");
    }}/>;
  if(areaFinanceira==="previsoes"&&podeAcessarAdministrativoFinanceiro)return <div className="financial-overview">{navegacaoFinanceira}{forecastView.area==="cash"&&financialPlanningNav}<Suspense fallback={<p role="status">Preparando previsões gerenciais…</p>}><ForecastWorkspace dispatchCommand={dispatchCommand} data={data} currentUser={currentUser} calcPeriod={calcVisaoFinanceira} today={currentDate} view={forecastView} onViewChange={setForecastView} obraId={filterObra} onObraChange={setFilterObra} onOpen={setMemorial} onCosts={obraId=>{setFilterObra(obraId);setForecastReturn(true);setAreaFinanceira("etapas");}} /></Suspense>{memorialPanel}</div>;
  if(areaFinanceira==="caixa")return <div className="financial-overview">{navegacaoFinanceira}<CashWorkspace scopeControl={workFilter} currentUser={currentUser} data={data} ledger={financialView.selected.ledger} today={currentDate} obraId={filterObra} onOpen={setMemorial} view={cashView} onViewChange={setCashView} scenario={cashScenario} onScenarioChange={setCashScenario}/>{memorialPanel}</div>;
  if(areaFinanceira==="hoje")return <div className="financial-overview">{navegacaoFinanceira}{financialPlanningNav}<FinanceToday unified={canPlanFinance} onSaveDue={canPlanFinance?saveExpenseDue:undefined}
    duePeriod={duePeriod} dueRange={dueRange} onDuePeriodChange={value=>{setDuePeriod(value);setTodayQueue("all");}}
    update={update} onReceivableSaved={()=>{setDuePeriod("all");setFilterObra("all");showToast("Cadastro confirmado em A receber.");}}
    onReconcile={podeAcessarAba(currentUser,"conc")?item=>navigateFinancial?.("conc",{obraId:item.obraId},{action:"review-financial-origin",record:item.sourceType==='company_receivable'?{label:item.description+' · '+item.counterparty,companyReceivableId:item.sourceId}:{label:item.description,transactionIds:(data.rentalInvoiceReceipts||[]).filter(receipt=>receipt.invoiceId===item.sourceId&&receipt.status==="confirmed").map(receipt=>receipt.transactionId)}}):undefined} user={currentUser} config={data.config} scopeControl={workFilter} scope={filterObra} preferences={todayPreferences} onPreferencesChange={setTodayPreferences} active={todayQueue} onActiveChange={setTodayQueue} queues={queues} today={currentDate} work={filterObra==="all"?"Todas as obras":obraName(filterObra)} onOpen={setMemorial} onAllocate={item=>setTodayPayment(item.sourceId)} resolveAction={item=>financeNextAction(data,item,currentUser)} onAction={openTodayAction}/><Btn v="ghost" onClick={()=>setAreaFinanceira("caixa")}>Abrir caixa por conta e previsão</Btn>{memorialPanel}{todayPayment&&<PaymentDialog data={data} user={currentUser} type="nota" id={todayPayment} pageId="fin" dispatch={dispatchCommand} onClose={()=>setTodayPayment(null)} onSaved={()=>showToast('Operação financeira confirmada.')}/>}{todayPurchase&&<PurchaseDossier data={data} selection={todayPurchase} currentUser={currentUser} onReviewInvoice={invoice=>openTodayAction({sourceType:'nota_fiscal',sourceId:invoice.id,obraId:invoice.obraId})} onClose={()=>setTodayPurchase(null)}/>}</div>;
  if(areaFinanceira==="etapas"&&podeAcessarAdministrativoFinanceiro)return <div className="financial-overview">{navegacaoFinanceira}{forecastReturn&&<Button variant="secondary" onClick={()=>{setForecastReturn(false);setAreaFinanceira("previsoes");}}>Voltar às previsões gerenciais</Button>}<WorkStageCosts data={data} ledger={stageLedger.ledger} missingStart={stageLedger.missingStart} obraId={filterObra} asOf={currentDate} onOpen={setMemorial} view={costReviewView} onViewChange={setCostReviewView} dispatchCommand={dispatchCommand} currentUser={currentUser}/>{memorialPanel}</div>;
  if(areaFinanceira==="relatorios"&&podeAcessarAdministrativoFinanceiro)return <div className="financial-overview">{navegacaoFinanceira}<FinancialReportCenter data={data} calcPeriod={calcVisaoFinanceira} view={reportView} onViewChange={setReportView} obraId={filterObra} onObraChange={setFilterObra} onOpen={setMemorial} loadSpreadsheet={async()=>{await carregarXLSX();return XLSX;}}/>{memorialPanel}</div>;
  if(areaFinanceira==="documentos"&&podeAcessarAdministrativoFinanceiro)return <div className="financial-overview">{navegacaoFinanceira}{documentReturn&&<Btn v="ghost" onClick={backToMemorial}>Voltar ao memorial de origem</Btn>}<DocumentCenter onExpenseEvidence={conferenceEvidence} onException={currentUser?.role==='admin'&&!currentUser?.obraId?openConferenceClosing:undefined} onBankExpense={podeAcessarAba(currentUser,'conc')?context=>navigateFinancial?.('conc',{obraId:context.obraId},{action:'review-financial-origin',record:context}):undefined} scopeControl={workFilter} onPayments={openInvoicePayments} onBank={podeAcessarAba(currentUser,"conc")?openInvoiceBank:undefined} currentUser={currentUser} onObra={setFilterObra} view={documentView} onViewChange={setDocumentView} data={data} obraId={filterObra} competence={documentMonth} onCompetence={setDocumentMonth} onOpen={setMemorial} onReview={conferirNota} onReceive={abrirNovaNota}/>{memorialPanel}{closingOrigin&&<ClosingOriginEditor key={`${closingOrigin.type}:${closingOrigin.record.id}`} row={closingOrigin} data={data} user={currentUser} dispatch={dispatchCommand} onAdopt={update} onClose={()=>setClosingOrigin(null)}/>}</div>;
  if(areaFinanceira==="pagamentos"&&podeAcessarAdministrativoFinanceiro)return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}{memorialPanel}<CentralPagamentosFinanceiro view={paymentView} onViewChange={setPaymentView} onBank={podeAcessarAba(currentUser,"conc")?openInvoiceBank:undefined} obraId={filterObra} onObraChange={setFilterObra} onMemorial={setMemorial} data={data} showToast={showToast} currentUser={currentUser} onNovaNota={abrirNovaNota} onAbrirFiscal={abrirFiscal} onReviewInvoice={invoice=>openTodayAction({sourceType:"nota_fiscal",sourceId:invoice.id,obraId:invoice.obraId})} dispatchCommand={dispatchCommand} C={C}/></div>;
  if(areaFinanceira==="administrativo"&&podeAcessarAdministrativoFinanceiro)return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}<FinanceiroAdministrativo data={data} update={update} showToast={showToast} currentUser={currentUser} C={C}/></div>;
  if(areaFinanceira==="fiscal"&&podeAcessarAdministrativoFinanceiro)return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}{fiscalReturn&&<Btn v="ghost" onClick={()=>{positionToRestore.current=fiscalReturn.positions;setFilterObra(fiscalReturn.obraId);setFiscalReturn(null);setAreaFinanceira("documentos");}}>Voltar à central de documentos</Btn>}{memorialPanel}<CentralFiscal abrirNotaId={notaParaConferir} onNotaAberta={confirmarNotaAberta} obraIdFiltro={filterObra} onObraChange={setFilterObra} onMemorial={setMemorial} data={data} update={update} showToast={showToast} currentUser={currentUser} abrirCadastro={abrirCadastroFiscal} onCadastroAberto={confirmarAberturaFiscal} dispatchCommand={dispatchCommand}/></div>;
  if(areaFinanceira==="fechamento"&&currentUser?.role==="admin")return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}{memorialPanel}{closingOrigin&&<ClosingOriginEditor key={`${closingOrigin.type}:${closingOrigin.record.id}`} row={closingOrigin} data={data} user={currentUser} dispatch={dispatchCommand} onAdopt={update} onClose={()=>setClosingOrigin(null)}/>}<FechamentoFinanceiroMensal onCorrect={openClosingOrigin} onBank={podeAcessarAba(currentUser,"conc")?transaction=>navigateFinancial?.("conc",{},{action:"review-financial-origin",record:{transactionIds:transaction?[transaction.id]:[],accountId:transaction?.contaBancariaId||"",label:"Pendência do fechamento"}}):undefined} onMemorial={setMemorial} onDocuments={competence=>{rememberFinancialOrigin();setDocumentMonth(competence);setFilterObra("all");setAreaFinanceira("documentos");}} data={data} update={update} showToast={showToast} currentUser={currentUser} C={C}/></div>;
  if(areaFinanceira==="homologacao"&&currentUser?.role==="admin")return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}<HomologacaoFinanceira data={data} showToast={showToast} C={C}/></div>;
  if(areaFinanceira==="ia")return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}<ModoIADocumento modulo="financeiro" data={data} update={update} showToast={showToast} currentUser={currentUser} onClose={()=>setAreaFinanceira("fiscal")} dispatchCommand={dispatchCommand}/></div>;

  return (
    <div className="anim financial-overview" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
      {navegacaoFinanceira}
      <header className="financial-heading"><h2>Financeiro por obra</h2><p>Resultado por competência; entradas e saídas pela data do movimento.</p></header>

      {/* Filtros */}
      <div className="financial-overview-filters" style={{display:"grid",gridTemplateColumns:"120px 160px minmax(220px,1fr)",gap:"var(--arcd-space-1)"}}>
        <Sel label="Ano" value={String(year)} onChange={v=>setYear(Number(v))} options={years}/>
        <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={Array.from({length:12},(_,i)=>({v:String(i),l:fullMonth(i)}))}/>
        <Sel label="Obra" value={filterObra} onChange={setFilterObra} options={[{v:"all",l:"Todas as obras"},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>
      </div>

      <FinancialOverviewMetrics totals={T} margin={totalMarginPct} onSelect={openMetric}/>{memorialPanel}
      <div className="mrc-kpi-strip mrc-kpi-strip--summary">
        {[
          ["Custos comprometidos",fmt(T.committed)],
          ["Recebimentos não alocados",fmt(T.unallocatedReceipts),T.unallocatedReceipts],
          ["Pagamentos não alocados",fmt(T.unallocatedPayments),T.unallocatedPayments],
          ["Estornos e cancelamentos",fmt(T.reversals)],
        ].map(([label,value,warning],index)=><div className="mrc-kpi-strip__item" data-tone={warning?"warning":undefined} key={label}>
          <StandardButton variant="secondary" type="button" className="financial-kpi-link" onClick={()=>openSecondaryMetric(index)}>{label}</StandardButton><b className="mrc-kpi__value">{value}</b>
          {index===3&&<small className="mrc-kpi__detail">{contar(T.reversalCount,"estorno","estornos")} · {contar(T.cancelledCount,"cancelamento","cancelamentos")}</small>}
        </div>)}
      </div>

      <Btn v="ghost" onClick={()=>setAreaFinanceira("caixa")}>Abrir caixa por conta e previsão</Btn>
      <details className="financial-analysis"><summary>Análises e gráficos por obra</summary>
      <RankingFinanceiro data={data} year={year} month={month} obraId={filterObra==="all"?"":filterObra} onSelecionarObra={setFilterObra} C={C}/>

      {/* Gráficos: receita vs custo e cadência quinzenal */}
      <Suspense fallback={<LoadingState label="gráficos"/>}>
        <LazyFinanceiroCharts chartData={chartData} quinzenalChart={quinzenalChart} C={C}/>
      </Suspense>
      </details>

      {/* Fluxo de caixa */}
      <details className="financial-analysis"><summary>Histórico mensal e estimativas gerais</summary><FluxoCaixa data={data} year={year} month={month} obraId={filterObra}/></details>

      {/* Cards por obra */}
      <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Análise por obra - {fullMonth(month)} {year}</p>
      {obraRows.map(r => {
        const exp = expanded===r.id;
        const commitColor = r.commitment!=null&&r.commitment>100 ? C.red : r.commitment!=null&&r.commitment>80 ? C.orange : C.green;
        return (
          <div key={r.id} style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
            <RecordAction layout="row" aria-expanded={exp} onClick={()=>setExpanded(exp?null:r.id)}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
                <div style={{flex:1}}>
                  <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-section-title)",letterSpacing:"var(--arcd-letter-spacing-body)"}}>{r.name}</p>
                  <div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap",marginTop:"var(--arcd-space-1)"}}>
                    <Badge color={C.yellow}>{CONTRACT_LABELS[r.contractType]||r.contractType}</Badge>
                    {r.contractValue>0 && <Badge color={C.subtle}>Contrato: {fmt(r.contractValue)}</Badge>}
                    <Badge color={C.muted}>{r.activeEmps} MO  {r.activeTercCount} terceiros</Badge>
                  </div>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-section-title)",color:r.margin>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)",letterSpacing:"var(--arcd-letter-spacing-body)",lineHeight:"var(--arcd-line-height-normal)"}}>{fmt(r.margin)}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>margem real {r.marginPct.toFixed(0)}%</p>
                </div>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>
                {[
                  ["Receita",fmt(r.revenue),C.green],
                  ["Custo MO",fmt(r.laborCost),C.orange],
                  ["Recebido",fmt(r.received),C.blue],
                ].map(([l,v,c])=>(
                  <div key={l} style={{background:"var(--arcd-surface-muted)",padding:"var(--arcd-space-1) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)"}}>
                    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l}</p>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:c}}>{v}</p>
                  </div>
                ))}
              </div>
              {r.commitment!=null && (
                <div style={{marginTop:"var(--arcd-space-2)"}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:"var(--arcd-space-half)"}}>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Comprometimento do contrato</p>
                    <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:commitColor}}>{pct1(r.commitment)}</p>
                  </div>
                  <StatusBar pct={r.commitment} color={commitColor}/>
                </div>
              )}

              {/* Prazo da obra + evolucao financeira (% recebido do contrato) */}
              {(() => {
                const prz = prazoObra(r);
                const evoFin = r.contractValue > 0 ? (r.receivedTotal / r.contractValue) * 100 : null;
                if (!prz && evoFin == null) return null;
                return (
                  <div style={{marginTop:"var(--arcd-space-2)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                    {prz && (
                      <div>
                        <div style={{display:"flex",justifyContent:"space-between",marginBottom:"var(--arcd-space-half)"}}>
                          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Prazo da obra</p>
                          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:prz.cor}}>{prz.rotulo}</p>
                        </div>
                        <StatusBar pct={prz.pct} color={prz.cor}/>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                          {fmtDate(r.contractStart)}{r.contractEnd ? ` a ${fmtDate(r.contractEnd)}` : ""}
                        </p>
                      </div>
                    )}
                    {evoFin != null && (
                      <div>
                        <div style={{display:"flex",justifyContent:"space-between",marginBottom:"var(--arcd-space-half)"}}>
                          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Evolução financeira (recebido / contrato)</p>
                          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-success-text)"}}>{pct1(evoFin)}</p>
                        </div>
                        <StatusBar pct={Math.min(evoFin,100)} color={C.green}/>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                          {fmt(r.receivedTotal)} de {fmt(r.contractValue)}
                          {prz && Math.abs(evoFin - prz.pct) >= 12 && (
                            <span style={{color: evoFin < prz.pct ? "var(--arcd-danger-text)" : "var(--arcd-warning-text)", fontWeight:"var(--arcd-font-weight-semibold)"}}>
                              {" - "}{evoFin < prz.pct ? "recebimento atras do prazo" : "recebimento adiantado"}
                            </span>
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}
            </RecordAction>

            {exp && (
              <div style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",padding:"var(--arcd-space-3) var(--arcd-space-4)",background:"var(--arcd-surface-muted)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"var(--arcd-space-2)"}}>
                  {[
                    ["Contrato",fmt(r.contractValue),C.subtle],
                    ["Admin %",r.adminPercentage>0?`${r.adminPercentage}%`:"-",C.subtle],
                    ["Área",r.areaM2>0?`${r.areaM2.toLocaleString("pt-BR")} m`:"-",C.subtle],
                    ["Custo MO própria",fmt(r.laborCost),C.orange],
                    ["Custo terceiros",fmt(r.tercCost),C.purple],
                    ["Total trabalho",fmt(r.totalLaborAll),C.red],
                    ["Benefícios",fmt(r.benefitCost),C.muted],
                    ["Custos incorridos",fmt(r.costs),C.red],
                    ["Compras reconhecidas (NF)",fmt(r.comprasCost),C.yellowD],
                    ["Equipamentos",fmt(r.equipCost),C.yellowD],
                    ["Total recebido",fmt(r.receivedTotal),C.blue],
                    ["Contas a receber",fmt(r.receivable),C.purple],
                    ["Contas a pagar",fmt(r.payable),C.yellowD],
                    ["Receita reconhecida",fmt(r.revenue),C.green],
                    ["Resultado competência",fmt(r.margin),(r.margin>0?C.green:r.margin<0?C.red:C.muted)],
                    ["Custos comprometidos",fmt(r.committed),C.orange],
                  ].map(([l,v,c])=>(
                    <div key={l} style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",padding:"var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)"}}>
                      <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:"var(--arcd-font-weight-semibold)",marginBottom:"var(--arcd-space-half)"}}>{l}</p>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:c}}>{v}</p>
                    </div>
                  ))}
                </div>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontStyle:"italic"}}>Receita e custos seguem competência; recebimentos e pagamentos seguem a data efetiva de caixa.</p>
              </div>
            )}
          </div>
        );
      })}
      {obraRows.length===0&&<div style={{textAlign:"center",padding:"var(--arcd-space-8) var(--arcd-space-0)",color:"var(--arcd-text-secondary)"}}>Nenhuma obra com dados no período.</div>}

      {/* Recebimentos */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:"var(--arcd-space-1)"}}>
        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Recebimentos registrados</p>
        <Btn onClick={()=>setPayModal(true)} size="sm"><Ic n="plus"/> Novo</Btn>
      </div>

      {allPayments.length===0&&<div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",padding:"var(--arcd-space-5)",textAlign:"center",color:"var(--arcd-text-secondary)",borderRadius:"var(--arcd-box-radius)"}}>Nenhum recebimento registrado ainda.</div>}
      {allPayments.map(p=>(
        <div key={p.id} style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:"var(--arcd-border-width) solid var(--arcd-success-text)",padding:"var(--arcd-space-3)",borderRadius:"var(--arcd-box-radius)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)"}}>
          <div>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-card-title)"}}>{p.description}</p>
            <p style={{color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-body)"}}>{obraName(p.obraId)}  {fmtDateFull(p.date)}</p>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-section-title)",color:"var(--arcd-success-text)",letterSpacing:"var(--arcd-letter-spacing-body)"}}>{fmt(p.amount)}</p>
            <Btn v="ghost" size="sm" onClick={()=>setMemorial({title:p.description,items:[financialEntry(data,p)],context:"Recebimento · data do movimento"})}>Ver memorial</Btn>{p.removable
              ? <Btn v="danger" size="sm" disabled={paymentCommandPending} onClick={()=>removePayment(p.sourceId)}><Ic n="trash"/></Btn>
              : <Badge color={C.muted}>Vinculado</Badge>}
          </div>
        </div>
      ))}

      <Btn onClick={exportXLS} v="success" full><Ic n="download"/> Exportar Excel (KPIs + Recebimentos)</Btn>

      {payModal&&(
        <Modal title="Registrar recebimento" onClose={()=>setPayModal(false)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <Sel label="Obra *" value={payForm.obraId} onChange={PF("obraId")} options={[{v:"",l:"Selecione a obra"},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>
            <Inp label="Data *" type="date" value={payForm.date} onChange={PF("date")}/>
            <Inp label="Valor recebido (R$) *" type="number" value={payForm.amount} onChange={PF("amount")} placeholder="0,00"/>
            <Inp label="Descrição" value={payForm.description} onChange={PF("description")} placeholder="Ex.: Medição #1, parcela 50%..."/>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="ghost" disabled={paymentCommandPending} onClick={()=>setPayModal(false)} full>Cancelar</Btn>
              <Btn v="success" disabled={paymentCommandPending} onClick={savePayment} full><Ic n="check"/> {paymentCommandPending?"Salvando...":"Salvar"}</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Obras(props) {
  return <ObrasCarteira {...props}/>;
}

//
// Modal de movimentação individual
//

function WorkerMovementModal({ data, showToast, employee, initialMode = "transfer", onClose, dispatchAttendanceCommand, dispatchCommand }) {
  const { formGrid } = useBreakpoint();
  const [mode, setMode] = useState(initialMode);
  const [newObra, setNewObra] = useState("");
  const [endDate, setEndDate] = useState(today());
  const [reason, setReason] = useState("Demitido");

  const activeObras = data.obras.filter(o => o.status !== "done");
  const obraName = id => data.obras.find(o => o.id === id)?.name || "-";

  const saveTransfer = async () => {
    if (!newObra) {
      showToast("Selecione a nova obra.", "error");
      return;
    }
    if (!employee.obra) {
      showToast("Este trabalhador não tem obra atual definida. Edite o cadastro dele na aba Equipe.", "error");
      return;
    }
    if (newObra === employee.obra) {
      showToast("Selecione uma obra diferente da atual.", "error");
      return;
    }
    const obraDestino = data.obras.find(o => o.id === newObra);
    if (!obraDestino) {
      showToast("Obra de destino não encontrada. Atualize a página.", "error");
      return;
    }

    const to = obraName(newObra);
    const saved=await dispatchCommand(atual=>{
      const vigente=(atual.employees||[]).find(item=>item.id===employee.id);
      return {
        type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
        idempotencyKey:`funcionario-transferir-${employee.id}-${uid()}`,
        expectedVersion:Number(employee.version||0),
        payload:{employee:{
          ...vigente,
          obra:newObra,
          lastObra:vigente?.obra||vigente?.lastObra||"",
          obraHistory:[...(vigente?.obraHistory||[]),{
            date:today(),fromObraId:vigente?.obra||"",toObraId:newObra,
          }],
          active:true,
          endDate:"",
          terminationReason:"",
        }},
      };
    });
    if(!saved?.ok){showToast(saved?.reason||"A transferência não foi confirmada pelo servidor.","error");return;}
    const checked=await dispatchAttendanceCommand({
      action:"attendance-daily-check",operationId:pointOperationId(),date:today(),
    });
    if(!checked?.ok){showToast(checked?.reason||"A transferência foi salva, mas a conferência diária não foi confirmada.","error");return;}
    showToast(`${employee.name} transferido para ${to}.`);
    onClose();
  };

  const saveDismissal = async () => {
    if (!endDate) {
      showToast("Informe a data de término.", "error");
      return;
    }

    if(endDate<employee.startDate){showToast("O último dia não pode anteceder a admissão.","error");return;}
    const scheduled=endDate>today();
    const saved=await dispatchCommand(atual=>{
      const vigente=(atual.employees||[]).find(item=>item.id===employee.id);
      return {
        type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
        idempotencyKey:`funcionario-demitir-${employee.id}-${uid()}`,
        expectedVersion:Number(employee.version||0),
        payload:{employee:{
          ...vigente,
          active:scheduled,
          status:scheduled?"desligamento_agendado":"desligado",
          endDate,
          terminationReason:reason||"Demitido",
          lastObra:vigente?.obra||vigente?.lastObra||"",
        }},
      };
    },{isolateEquipmentFailure:true});
    if(!saved?.ok){showToast(saved?.reason||"A demissão não foi confirmada pelo servidor.","error");return;}
    const checked=await dispatchAttendanceCommand({
      action:"attendance-daily-check",operationId:pointOperationId(),date:today(),
    });
    if(!checked?.ok){showToast(checked?.reason||"A demissão foi salva, mas a conferência diária não foi confirmada.","error");return;}
    showToast(scheduled?`Desligamento agendado. Último dia trabalhado: ${fmtDateFull(endDate)}.`:`${employee.name} desligado. Último dia trabalhado: ${fmtDateFull(endDate)}.`);
    onClose();
  };

  return (
    <Modal title={mode === "transfer" ? "Transferir trabalhador" : "Registrar desligamento"} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderLeft: `var(--arcd-border-width) solid ${mode === "transfer" ? "var(--arcd-action-primary)" : "var(--arcd-danger-text)"}`, padding: "var(--arcd-space-3)" }}>
          <p style={{ fontFamily:"var(--arcd-font-sans)", fontWeight:"var(--arcd-font-weight-semibold)", fontSize: "var(--arcd-type-section-title)" }}>{employee.name}</p>
          <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Obra atual: {obraName(employee.obra)}{employee.role ? `  ${employee.role}` : ""}</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-2)" }}>
          <Btn v={mode === "transfer" ? "warning" : "ghost"} onClick={() => setMode("transfer")} full>Transferir</Btn>
          <Btn v={mode === "dismiss" ? "danger" : "ghost"} onClick={() => setMode("dismiss")} full>Desligar</Btn>
        </div>
        {mode === "transfer" ? (
          <Sel label="Nova obra *" value={newObra} onChange={setNewObra} options={[{ v: "", l: "Selecione" }, ...activeObras.filter(o => o.id !== employee.obra).map(o => ({ v: o.id, l: o.name }))]} />
        ) : (
          <>
            <Inp label="Último dia trabalhado *" type="date" value={endDate} onChange={setEndDate} />
            <Inp label="Motivo" value={reason} onChange={setReason} />
          </>
        )}
        <div style={{ display: "flex", gap: "var(--arcd-space-2)" }}>
          <Btn v="ghost" onClick={onClose} full>Cancelar</Btn>
          <Btn v={mode === "transfer" ? "warning" : "danger"} onClick={mode === "transfer" ? saveTransfer : saveDismissal} full>
            <Ic n="check" /> {mode === "transfer" ? "Confirmar transferência" : "Confirmar desligamento"}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}

function UnlockRequestModal({ data, dispatchAttendanceCommand, showToast, obraId, date, employee, onClose }) {
  const [reason, setReason] = useState("");
  const obra = data.obras.find(o => o.id === obraId);
  const obraName = obra?.name || "-";
  const approverEmail = data.config.approverEmail || "hygorlp@gmail.com";

  const sendRequest = async () => {
    if (!reason.trim()) {
      showToast("Informe o motivo da solicitação.", "error");
      return;
    }

    const requestId = pointOperationId();
    const approvalLink = `${window.location.origin}${window.location.pathname}?approve_unlock=${encodeURIComponent(requestId)}`;
    const result=await dispatchAttendanceCommand({
      action:"attendance-unlock-request",operationId:requestId,requestId,obraId,date,
      employeeId:employee?.id||"",reason,
    });
    if(!result?.ok){showToast(result?.reason||"A solicitação não foi registrada.","error");return;}

    window.location.href = buildPermissionEmail({
      to: approverEmail,
      obraName,
      date,
      employeeName: employee?.name || "",
      reason,
      approvalLink,
    });

    showToast("Solicitação registrada no servidor e e-mail preparado.");
    onClose();
  };

  return (
    <Modal title="Solicitar permissão" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderLeft: "var(--arcd-border-width) solid var(--arcd-action-primary)", padding: "var(--arcd-space-3)" }}>
          <p style={{ fontFamily:"var(--arcd-font-sans)", fontWeight:"var(--arcd-font-weight-semibold)", fontSize: "var(--arcd-type-section-title)" }}>{obraName}</p>
          <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Data bloqueada: {fmtDateFull(date)}</p>
          {employee?.name && <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Trabalhador: {employee.name}</p>}
          <p style={{ color: "var(--arcd-text-muted)", fontSize: "var(--arcd-type-body)", marginTop: "var(--arcd-space-1)" }}>A solicitação será enviada para {approverEmail}.</p>
        </div>
        <Inp label="Motivo da alteração *" value={reason} onChange={setReason} multiline placeholder="Ex.: ponto lançado errado, funcionário em obra diferente, ajuste solicitado pelo responsável..." />
        <div style={{ display: "flex", gap: "var(--arcd-space-2)" }}>
          <Btn v="ghost" onClick={onClose} full>Cancelar</Btn>
          <Btn v="warning" onClick={sendRequest} full><Ic n="mail" /> Enviar solicitação</Btn>
        </div>
      </div>
    </Modal>
  );
}

//
// Ponto
//

function PontoGeral({ data, update, showToast, currentUser, onTab, dispatchAttendanceCommand, dispatchCommand }) {
  const [laborGroup,setLaborGroup]=useWorkspaceState('ponto_geral','laborGroup','all');
  useHelpTopic('ponto_geral',laborGroup==='all'?'ponto_geral':`ponto_geral_${laborGroup}`);
  const agora = new Date();
  const refInicial = agora.getDate() <= 5 ? new Date(agora.getFullYear(), agora.getMonth()-1, 1) : agora;
  const [year,setYear]=useWorkspaceState('ponto_geral','year',refInicial.getFullYear());
  const [month,setMonth]=useWorkspaceState('ponto_geral','month',refInicial.getMonth());
  const [q,setQ]=useWorkspaceState('ponto_geral','q',agora.getDate()>=6&&agora.getDate()<=20?"1":"2");
  const [filterObra,setFilterObra]=useWorkspaceState('ponto_geral','filterObra',"all");
  useSyncedWorkObra(filterObra,setFilterObra,{allowedIds:(data.obras||[]).map(o=>o.id),allValue:"all"});
  const [busca,setBusca]=useWorkspaceState('ponto_geral','busca',"");
  const [obraCell,setObraCell]=useState(null);   // "empId::date" da célula com troca de obra aberta
  const [certificate,setCertificate]=useState(null);
  const [correcaoAtestado,setCorrecaoAtestado]=useState(null);
  const pendingCellsRef=useRef(new Map());
  const [,setPendingCellsRevision]=useState(0);
  const {intent:rhIntent,navigate:navigateEmployee}=useWorkflow();
  useEffect(()=>{
    if(rhIntent?.tabId!=='ponto_geral')return;
    if(rhIntent.action==='payroll-point-review'){
      const {year: payrollYear, month: payrollMonth, obraId} = rhIntent.scope;
      setYear(payrollYear);
      setMonth(payrollMonth);
      setQ(rhIntent.record.cycle);
      setLaborGroup(rhIntent.record.laborGroup);
      setFilterObra(obraId||'all');
      setBusca("");
      return;
    }
    if(rhIntent.action!=='rh-readiness')return;
    const employee=data.employees.find(e=>String(e.id)===rhIntent.record?.employeeId);if(!employee)return;
    setLaborGroup(laborArea(employee));
    setYear(rhIntent.scope.year);setMonth(rhIntent.scope.month);setQ(rhIntent.record.cycle);setBusca(employee.name);setFilterObra(rhIntent.scope.obraId||'all');
  },[rhIntent?.sequence]);
  const {q1,q2}=getQ(year,month);
  const diasCiclo=q==="1"?q1:q2;

  // ── Quinzena arquivada ──────────────────────────────────────────
  // Depois que o RH confere e paga, a quinzena e movida para uma linha
  // propria no banco (o JSON principal encolhe e o save fica leve). A
  // quinzena arquivada fica bloqueada aqui; consulta e feita sob demanda.
  const quinzenaId=`${year}-${String(month+1).padStart(2,"0")}-Q${q}`;
  const quinzenaLabel=`${q==="1"?"1ª":"2ª"} quinzena de ${MONTHS[month]}/${year}`;
  const arqMeta=(data.quinzenasArquivadas||{})[quinzenaId];
  const podeArquivar=canAccessCompanyAttendanceArchive(currentUser);
  const quinzenaEncerrada=diasCiclo[diasCiclo.length-1]<today();
  const [arqBusy,setArqBusy]=useState(false);
  const [arqView,setArqView]=useState(null);   // conteudo do arquivo aberto no modal

  const bloqueadoPorArquivo=()=>{
    if(!arqMeta)return false;
    showToast("Esta quinzena está finalizada e arquivada. Só o administrador pode restaurá-la para edição.","error");
    return true;
  };

  const finalizarQuinzena=async()=>{
    if(laborGroup!=='all'||filterObra!=='all'){showToast('Selecione Todos e Todas as obras para arquivar a quinzena da empresa.','error');return;}
    let total=0;const empsEnvolvidos=new Set();
    Object.entries(data.attendance||{}).forEach(([empId,mapa])=>{
      diasCiclo.forEach(d=>{if(mapa?.[d]){total++;empsEnvolvidos.add(empId);}});
    });
    if(!total){showToast("Não há lançamentos nesta quinzena para arquivar.","error");return;}
    const aviso=[
      `FINALIZAR E ARQUIVAR a ${quinzenaLabel}?`,
      "",
      `- ${contar(total,"lançamento","lançamentos")} de ${contar(empsEnvolvidos.size,"funcionário","funcionários")}`,
      "- O ponto sai do sistema principal e vira um arquivo próprio",
      "- A quinzena fica BLOQUEADA para edição (só o admin restaura)",
      "",
      "Faça isso somente APÓS conferir e pagar a folha desta quinzena."
    ].join("\n");
    if(!window.confirm(aviso))return;
    const sincronizado=await update({__aguardarFila:true});
    if(!sincronizado?.ok){showToast("Conclua o conflito de salvamento antes de arquivar a quinzena.","error");return;}
    setArqBusy(true);
    const r=await arquivarQuinzena({quinzenaId,label:quinzenaLabel,dates:diasCiclo});
    setArqBusy(false);
    if(!r.ok){showToast(r.erro||"Falha ao arquivar.","error");return;}
    update({__adotarServidor:true,data:r.data,updatedAt:r.updatedAt});
    showToast(`Quinzena finalizada e arquivada (${contar(r.meta?.totalLancamentos||total,"lançamento","lançamentos")}).`);
  };

  const verArquivo=async()=>{
    setArqBusy(true);
    const r=await carregarQuinzenaArquivada(quinzenaId);
    setArqBusy(false);
    if(!r.ok){showToast(r.erro||"Falha ao abrir o arquivo.","error");return;}
    setArqView(r.arquivo);
  };

  const restaurarArquivo=async()=>{
    if(!window.confirm(`Restaurar a ${quinzenaLabel}?\n\nOs lançamentos voltam ao ponto principal e a quinzena reabre para edição. Dias relançados depois do arquivamento são mantidos como estão.`))return;
    const sincronizado=await update({__aguardarFila:true});
    if(!sincronizado?.ok){showToast("Conclua o conflito de salvamento antes de restaurar a quinzena.","error");return;}
    setArqBusy(true);
    const r=await restaurarQuinzena(quinzenaId);
    setArqBusy(false);
    if(!r.ok){showToast(r.erro||"Falha ao restaurar.","error");return;}
    setArqView(null);
    update({__adotarServidor:true,data:r.data,updatedAt:r.updatedAt});
    showToast(`Quinzena restaurada: ${contar(r.devolvidos,"lançamento devolvido","lançamentos devolvidos")}${r.mantidos?`, ${contar(r.mantidos,"mantido","mantidos")}`:""}.`);
  };
  // A gestao mostra somente segunda a sexta. Feriados em dias uteis
  // permanecem sempre visiveis e destacados, mesmo sem lancamento.
  const days=diasCiclo.filter(prIsWeekdayIso);
  const feriados=prUniqueDates([...new Set(diasCiclo.map(d=>Number(d.slice(0,4))))].flatMap(ano=>getPayrollHolidays(data,ano)));
  const nomesFeriados=new Map(getPlanningHolidays(data,[...new Set(diasCiclo.map(d=>Number(d.slice(0,4))))]).map(h=>[h.data,h.nome]));
  const feriadosDoCiclo=diasCiclo.filter(date=>feriados.includes(date));
  const obraName=id=>(data.obras||[]).find(o=>o.id===id)?.name||"-";
  const obraDoRegistro=(employee,date,record,selectedObraId="")=>resolveEmployeeAttendanceObraId({
    data,employee,date,record,selectedObraId,
  });
  const employees=(data.employees||[]).filter(e=>employeeRelevantInPeriod(data,e,diasCiclo))
    .filter(e=>matchesLaborArea(e,laborGroup))
    .filter(e=>filterObra==="all"||e.obra===filterObra||e.lastObra===filterObra||days.some(d=>obraDoRegistro(e,d,getAtt(data,e.id,d))===filterObra))
    .filter(e=>[e.name,e.role,obraName(e.obra)].join(" ").toLowerCase().includes(busca.toLowerCase()))
    .sort((a,b)=>a.name.localeCompare(b.name));
  const diaLabel=iso=>{const d=prParseIso(iso);return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}`;};
  const semana=iso=>["DOM","SEG","TER","QUA","QUI","SEX","SÁB"][prParseIso(iso).getDay()];
  const tomStatus=st=>st==="P"?"success":st==="M"?"warning":st==="F"?"danger":isLeaveStatus(st)?"info":undefined;
  // O atestado já confirmado tem correção explícita, sem gravar um status intermediário.
  const proxStatus=st=>st==="FG"?null:({P:"M",M:"F",F:"FE",FE:"AT"})[st]??"P";
  const cellKeyFor=(employeeId,date)=>`${employeeId}::${date}`;
  const attendanceFor=(employeeId,date)=>{
    const pending=pendingCellsRef.current.get(cellKeyFor(employeeId,date));
    return pending?pending.record:getAtt(data,employeeId,date);
  };
  const markPending=(operationId,patches)=>{
    patches.forEach(patch=>pendingCellsRef.current.set(cellKeyFor(patch.employeeId,patch.date),{
      operationId,
      record:patch.record,
    }));
    setPendingCellsRevision(value=>value+1);
  };
  const clearPending=(operationId,patches)=>{
    let changed=false;
    patches.forEach(patch=>{
      const key=cellKeyFor(patch.employeeId,patch.date);
      if(pendingCellsRef.current.get(key)?.operationId!==operationId)return;
      pendingCellsRef.current.delete(key);
      changed=true;
    });
    if(changed)setPendingCellsRevision(value=>value+1);
  };

  const salvarCelula=async(emp,date,patch)=>{
    if(bloqueadoPorArquivo())return;
    const anterior=attendanceFor(emp.id,date)||{status:null,ot:0,note:"",obraId:""};
    const novo={...anterior,...patch};
    const obraId=obraDoRegistro(emp,date,novo,patch.obraId);
    if(obraId&&!canEditAttendance(data,obraId,date,currentUser?.id)){
      showToast(`O ponto de ${obraName(obraId)} em ${fmtDateFull(date)} está bloqueado. Libere-o no Ponto diário.`,"error");return;
    }
    const operationId=pointOperationId();
    const patches=[{employeeId:emp.id,date,record:{...novo,obraId}}];
    markPending(operationId,patches);
    const result=await dispatchAttendanceCommand({
      action:"attendance-upsert",operationId,employeeId:emp.id,date,
      selectedObraId:patch.obraId||obraId,
      record:{...novo,obraId},
    });
    clearPending(operationId,patches);
    if(!result?.ok)showToast(result?.reason||"O ponto não foi salvo.","error");
    return Boolean(result?.ok);
  };

  const openCertificate=(employee,date,alreadyMarked=false)=>{
    if(bloqueadoPorArquivo())return;
    const obraId=obraDoRegistro(employee,date,attendanceFor(employee.id,date));
    if(obraId&&!canEditAttendance(data,obraId,date,currentUser?.id)){
      showToast("O ponto está bloqueado. Obtenha liberação no Ponto por obra antes de anexar.","error");
      return;
    }
    setCertificate({employee,date,obraId,alreadyMarked});
  };

  // Sem preenchimento automático de presença: cada dia é marcado manualmente,
  // clicando na própria célula - evita presença lançada sem verificação real.
  const periodo=`${fmtDateFull(diasCiclo[0])} a ${fmtDateFull(diasCiclo[diasCiclo.length-1])}`;
  const rotuloCurto=st=>st==="M"?"½":isValidAttendanceStatus(st)?st:"·";
  const salvandoCorrecao=correcaoAtestado&&pendingCellsRef.current.has(cellKeyFor(correcaoAtestado.employee.id,correcaoAtestado.date));
  return <div className="anim ponto-geral" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero
      title="Ponto da quinzena"
      description={`${periodo} · ${filterObra==="all"?"Todas as obras":obraName(filterObra)} · ${contar(employees.length,"funcionário","funcionários")}`}
    />
    <LaborAreaTabs value={laborGroup} onChange={setLaborGroup}/>

    <div className="ponto-geral-controls">
      <FilterBar layout="grid" label="Filtros da gestão do ponto" className="ponto-geral-filters">
        <Sel label="Ciclo" value={q} onChange={setQ} options={[{v:"1",l:"1ª quinzena · 06 a 20"},{v:"2",l:"2ª quinzena · 21 a 05"}]}/>
        <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={MONTHS.map((m,i)=>({v:String(i),l:m}))}/>
        <Inp label="Ano" type="number" value={year} onChange={v=>setYear(Number(v)||agora.getFullYear())}/>
        <Sel label="Obra" value={filterObra} onChange={setFilterObra} options={[{v:"all",l:"Todas as obras"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
        <Inp label="Buscar funcionário" value={busca} onChange={setBusca} placeholder="Nome, cargo ou obra..."/>
      </FilterBar>
      {!arqMeta&&["admin","rh"].includes(currentUser?.role)&&<Suspense fallback={<LoadingState label="importação de ponto"/>}><ImportarDoREP data={data} employees={employees} days={days}
        getRecord={attendanceFor} canEdit={(obraId,date)=>canEditAttendance(data,obraId,date,currentUser?.id)} obraName={obraName}
        dispatchAttendanceCommand={dispatchAttendanceCommand} newOperationId={pointOperationId} showToast={showToast}/></Suspense>}
    </div>
    <AttendancePayMode data={data} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast} onTab={onTab}/>

    {arqMeta ? (
      <div className="ponto-geral-archive" style={{background:"color-mix(in srgb, var(--arcd-action-primary) 6%, transparent)",border:"var(--arcd-border-width) solid var(--arcd-action-primary)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
        <div>
          <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-body)",color:"var(--arcd-action-primary)",display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}><Ic n="lock"/> QUINZENA FINALIZADA E ARQUIVADA</p>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
            {contar(arqMeta.totalLancamentos,"lançamento","lançamentos")} de {contar(arqMeta.funcionarios,"funcionário","funcionários")} · arquivada por {arqMeta.archivedBy?.nome||"-"} em {fmtDateFull(String(arqMeta.archivedAt||"").slice(0,10))}. Edição bloqueada.
          </p>
        </div>
        {podeArquivar&&<div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap"}}>
          <Btn v="ghost" size="sm" onClick={verArquivo} disabled={arqBusy}><Ic n="calendar"/> Ver arquivo</Btn>
          {currentUser?.role==="admin"&&<Btn v="warning" size="sm" onClick={restaurarArquivo} disabled={arqBusy}><Ic n="unlock"/> Restaurar</Btn>}
        </div>}
      </div>
    ) : podeArquivar ? (
      <div className="ponto-geral-archive" style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
          {quinzenaEncerrada
            ? "Após conferir e pagar a folha, selecione Todos e Todas as obras para arquivar e bloquear a edição da quinzena."
            : "A quinzena ainda está em andamento. Finalize somente após o último dia do ciclo e o pagamento da folha."}
        </p>
        <Btn v="warning" size="sm" onClick={finalizarQuinzena} aria-label="Finalizar e arquivar quinzena" disabled={arqBusy||!quinzenaEncerrada||laborGroup!=='all'||filterObra!=='all'}
          title={laborGroup!=='all'||filterObra!=='all'?'Selecione Todos e Todas as obras':quinzenaEncerrada?"":"Disponível após o fim da quinzena"}>
          <Ic n="lock"/> {arqBusy?"Arquivando...":"Finalizar e arquivar quinzena"}
        </Btn>
      </div>
    ) : null}

    <div className="ponto-feriados-ciclo" aria-label="Feriados do ciclo">
      <strong>Feriados do ciclo</strong>
      {feriadosDoCiclo.length ? feriadosDoCiclo.map(date=><span key={date}>{diaLabel(date)} · {nomesFeriados.get(date)||"Feriado"}{!prIsWeekdayIso(date)?` (${semana(date)})`:""}</span>) : <span>Nenhum feriado neste ciclo.</span>}
    </div>

    {employees.length ? <><div className="ponto-geral-legend">
      <span className="ponto-legend-title">Selecione a célula para alterar o status</span>
      {["P","M","F"].map(st=><span className="ponto-legend-chip" key={st}><span aria-hidden="true" data-record-status-tone={tomStatus(st)}/>{ATTENDANCE_STATUS_LABEL[st]}</span>)}
      <span className="ponto-legend-chip"><span aria-hidden="true"/>Sem registro</span>
      <span className="ponto-legend-chip"><span aria-hidden="true" style={{background:"var(--arcd-surface-inverse)"}}/>Feriado</span>
      <span className="ponto-legend-help">Para mudar a obra do dia, selecione Trocar obra ou o nome da obra abaixo da situação.</span>
    </div>

    <div className="ponto-geral-table-wrap" role="region" aria-label="Registros de ponto da quinzena" tabIndex={0} style={{overflow:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-surface-card)",maxHeight:"70vh"}}>
      <table className="arcd-data-table__table ponto-geral-table" data-table-layout="matrix" style={{borderCollapse:"separate",borderSpacing:0,minWidth:Math.max(900,284+days.length*64),width:"100%",fontSize:"var(--arcd-type-label)"}}>
        <thead className="arcd-sticky-table-header-cells"><tr>
          <th className="ponto-col-funcionario" style={{left:0,zIndex:7,minWidth:220,background:"var(--arcd-surface-muted)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"left",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",letterSpacing:"var(--arcd-letter-spacing-body)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>Funcionário</th>
          <th className="ponto-col-total" style={{minWidth:64,background:"var(--arcd-surface-muted)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>DIAS</th>
          {days.map(date=>{const feriado=feriados.includes(date);return <th className={`ponto-col-dia${feriado?" ponto-feriado":""}`} key={date} title={feriado?(nomesFeriados.get(date)||"Feriado"):""} style={{minWidth:64,background:feriado?"color-mix(in srgb, var(--arcd-danger-text) 8%, transparent)":"var(--arcd-surface-muted)",color:feriado?"var(--arcd-danger-text)":"var(--arcd-text-primary)",padding:"var(--arcd-space-1)",borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><div style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{diaLabel(date)}</div><div style={{fontSize:"var(--arcd-type-caption)",fontWeight:feriado?600:600,opacity:1}}>{semana(date)}</div>{feriado&&<span className="ponto-feriado-label">Feriado</span>}</th>;})}
        </tr></thead>
        <tbody>{employees.map(emp=>{const equivalentes=days.reduce((s,d)=>{const st=attendanceFor(emp.id,d)?.status;return s+(st==="P"?1:st==="M"?.5:0);},0);return <tr key={emp.id} style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
          <td className="ponto-col-funcionario" style={{position:"sticky",left:0,zIndex:2,background:"var(--arcd-surface-card)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",minWidth:290}}>
            <RecordAction className="ponto-employee-name" type="button" onClick={()=>{if(!['admin','rh'].includes(currentUser?.role)){gerarFichaFuncionarioPDF(data,emp,showToast);return;}sessionContext.setItem("arcd_editar_funcionario",emp.id);if(navigateEmployee)navigateEmployee('equipe',{year,month,obraId:filterObra==='all'?'':filterObra});else onTab?.("equipe");}} title="Abrir ficha do funcionário">{emp.name}</RecordAction>
            <div className="ponto-employee-role">{emp.active===false&&'Desligado · '}{emp.role||'Funcionário'} · {obraName(emp.obra)}</div>
          </td>
          <td className="ponto-col-total" style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-action-primary)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",fontFamily:"var(--arcd-font-sans)"}}>{equivalentes.toFixed(1).replace(".0","")}</td>
          {days.map(date=>{
            const cellKey=cellKeyFor(emp.id,date),pending=pendingCellsRef.current.has(cellKey);
            const att=attendanceFor(emp.id,date),st=att?.status,obraId=obraDoRegistro(emp,date,att),fora=!employeeRelevantOnDate(data,emp,date),feriado=feriados.includes(date);
            const foraDeLotacao=st&&obraId&&obraId!==emp.obra;   // trabalhou em obra diferente da lotação
            const aberto=obraCell===cellKey;
            return <td className={`ponto-dia-cell${feriado?" ponto-feriado":""}`} key={date} style={{padding:"var(--arcd-space-1)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)",background:feriado?"color-mix(in srgb, var(--arcd-danger-text) 2%, transparent)":fora?"var(--arcd-surface-muted)":"var(--arcd-surface-card)",verticalAlign:"top"}}>
              {fora?<div style={{textAlign:"center",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>—</div>:<>
                <RecordAction layout="cell" onClick={()=>{
                  if(st==="AT"){
                    if(!pending&&!bloqueadoPorArquivo())setCorrecaoAtestado({employee:emp,date,status:""});
                    return;
                  }
                  const nextStatus=proxStatus(st);
                  return nextStatus==="AT"?openCertificate(emp,date):salvarCelula(emp,date,{status:nextStatus});
                }}
                  aria-busy={pending}
                  data-record-status-tone={tomStatus(st)}
                  aria-haspopup={st==="AT"?"dialog":undefined}
                  title={pending?"Salvando...":ATTENDANCE_STATUS_LABEL[st]||"Sem registro"}>
                  {st?rotuloCurto(st):feriado?"Feriado":rotuloCurto(st)}
                </RecordAction>
                {st==="AT"&&<RecordAction title="Anexar atestado" onClick={()=>openCertificate(emp,date,true)}>Anexar atestado</RecordAction>}
                {/* Obra: escondida por padrão. Mostra um chip discreto só quando a
                    obra do dia difere da lotação; toque abre a troca. */}
                {aberto ? (
                  <SelectControl autoFocus aria-label="Obra do dia" value={obraId} onChange={e=>{salvarCelula(emp,date,{obraId:e.target.value});setObraCell(null);}} onBlur={()=>setObraCell(null)}
                    className="mt-[var(--arcd-space-half)]">
                    <option value="">Sem obra</option>
                    {(data.obras||[]).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
                  </SelectControl>
                ) : foraDeLotacao ? (
                  <RecordAction layout="cell" data-cell-action="link" data-cell-tone="warning"
                    onClick={()=>setObraCell(cellKey)} title={`Obra do dia: ${obraName(obraId)}`}>
                    {obraName(obraId)}
                  </RecordAction>
                ) : st ? (
                  <RecordAction layout="cell" data-cell-action="link" onClick={()=>setObraCell(cellKey)} title="Trocar a obra deste dia">
                    Trocar obra
                  </RecordAction>
                ) : null}
              </>}
            </td>;})}
        </tr>;})}</tbody>
      </table>
    </div></> : <EmptyState title="Nenhum funcionário neste recorte" description="Confira o grupo, o período, a obra e a busca para localizar os registros de ponto."/>}

    {correcaoAtestado&&<DesignSystemDialog open title="Corrigir situação do ponto" onOpenChange={()=>{if(!salvandoCorrecao)setCorrecaoAtestado(null);}}>
      <form className="flex flex-col gap-[var(--arcd-space-3)]" onSubmit={async event=>{
        event.preventDefault();
        const {employee,date,status}=correcaoAtestado;
        if(!status||pendingCellsRef.current.has(cellKeyFor(employee.id,date)))return;
        if(await salvarCelula(employee,date,{status:status==="sem-marcacao"?null:status}))setCorrecaoAtestado(null);
      }}>
        <p><strong>{correcaoAtestado.employee.name}</strong> · {fmtDateFull(correcaoAtestado.date)}</p>
        <DesignSystemSelect label="Nova situação" placeholder="Selecione a situação correta" required
          value={correcaoAtestado.status} disabled={salvandoCorrecao}
          onChange={event=>setCorrecaoAtestado({...correcaoAtestado,status:event.target.value})}
          options={[...ATTENDANCE_STATUSES.filter(status=>status!=="AT").map(status=>({value:status,label:ATTENDANCE_STATUS_LABEL[status]})),{value:"sem-marcacao",label:"Sem marcação"}]}/>
        <div className="arcd-page-header__actions">
          <StandardButton variant="secondary" type="button" disabled={salvandoCorrecao} onClick={()=>setCorrecaoAtestado(null)}>Cancelar</StandardButton>
          <StandardButton type="submit" disabled={!correcaoAtestado.status||salvandoCorrecao}>{salvandoCorrecao?"Salvando…":"Salvar correção"}</StandardButton>
        </div>
      </form>
    </DesignSystemDialog>}
    {certificate&&<AttendanceCertificateDialog {...certificate} onClose={()=>setCertificate(null)}
      onSkip={()=>{setCertificate(null);void salvarCelula(certificate.employee,certificate.date,{status:"FG"});}}
      onSave={()=>salvarCelula(certificate.employee,certificate.date,{status:"AT"})}/>}
    {arqView&&(()=>{
      // Resumo do arquivo: conta P/M/F por funcionario e valora com a diaria
      // CONGELADA no snapshot (a da epoca do pagamento, nao a atual).
      const linhas=(arqView.employeesSnapshot||[]).map(e=>{
        const mapa=arqView.attendance?.[e.id]||{};
        let p=0,m=0,f=0,he=0,custo=0;
        Object.values(mapa).forEach(r=>{
          if(r?.status==="P")p++;else if(r?.status==="M")m++;else if(r?.status==="F")f++;
          const calculo=calculateAttendanceDayCost({employee:e,record:r});
          he+=calculo.overtimeHours;
          custo+=calculo.laborCost;
        });
        const dias=p+m*0.5;
        return {...e,p,m,f,he,dias,custo};
      }).sort((a,b)=>a.name.localeCompare(b.name));
      const totDias=linhas.reduce((s,l)=>s+l.dias,0);
      const totCusto=linhas.reduce((s,l)=>s+l.custo,0);
      return <Modal title={`Arquivo · ${arqView.meta?.label||quinzenaLabel}`} onClose={()=>setArqView(null)} wide>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-2)"}}>
          Período {fmtDateFull(arqView.meta?.inicio)} a {fmtDateFull(arqView.meta?.fim)} · arquivado por {arqView.meta?.archivedBy?.nome||"-"}. Valores calculados com a diária da época (congelada no arquivo).
        </p>
        <div style={{overflow:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)"}}>
          <table className="arcd-data-table__table" style={{borderCollapse:"collapse",width:"100%"}}>
            <thead><tr style={{background:"var(--arcd-surface-muted)"}}>
              {["Funcionário","P","½","F","HE","Dias","Diária","Custo"].map(h=><th key={h} style={{padding:"var(--arcd-space-2)",textAlign:h==="Funcionário"?"left":"center",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{h}</th>)}
            </tr></thead>
            <tbody>
              {linhas.map(l=><tr key={l.id} style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                <td style={{padding:"var(--arcd-space-2)"}}><b>{l.name}</b><div style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{l.role||"Funcionário"}</div></td>
                <td style={{textAlign:"center",color:"var(--arcd-success-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.p}</td>
                <td style={{textAlign:"center",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.m}</td>
                <td style={{textAlign:"center",color:"var(--arcd-danger-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.f}</td>
                <td style={{textAlign:"center",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.he}h</td>
                <td style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.dias.toFixed(1).replace(".0","")}</td>
                <td style={{textAlign:"center",color:"var(--arcd-text-secondary)"}}>{fmt(l.dailyRate)}</td>
                <td style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{fmt(l.custo)}</td>
              </tr>)}
            </tbody>
            <tfoot><tr style={{background:"var(--arcd-surface-muted)",borderTop:"2px solid var(--arcd-border-default)"}}>
              <td style={{padding:"var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)"}}>TOTAL · {contar(linhas.length,"funcionário","funcionários")}</td>
              <td colSpan={4}></td>
              <td style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)"}}>{totDias.toFixed(1).replace(".0","")}</td>
              <td></td>
              <td style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{fmt(totCusto)}</td>
            </tr></tfoot>
          </table>
        </div>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-2)"}}>Custo em diárias e horas extras, sem VT/VR e adiantamentos — valores congelados no arquivo.</p>
      </Modal>;
    })()}
  </div>;
}

function Ponto({ data, update, showToast, obraIdFixo="", currentUser=null, dispatchAttendanceCommand, dispatchCommand, onTab }) {
  const {isMobile}=useBreakpoint();
  const [laborGroup,setLaborGroup]=useWorkspaceState('ponto','laborGroup','all',obraIdFixo);
  useHelpTopic('ponto',laborGroup==='all'?'ponto':`ponto_${laborGroup}`);
  const obraInicial=obraIdFixo||currentUser?.obraId||
    (currentUser?.role==="engenheiro"&&data.obras.length===1?data.obras[0].id:"all");
  const [selDate, setSelDate] = useWorkspaceState('ponto','date',today(),obraIdFixo);
  const [filterObra, setFilterObra] = useWorkspaceState('ponto','work',obraInicial,obraIdFixo);
  const {intent:rhIntent,navigate:navigateEmployee}=useWorkflow();
  useEffect(()=>{
    if(rhIntent?.tabId!=='ponto'||rhIntent.action!=='rh-readiness')return;
    const employee=data.employees.find(e=>String(e.id)===rhIntent.record?.employeeId);if(!employee)return;
    setLaborGroup(laborArea(employee));
    setSelDate(rhIntent.record.date);if(!obraIdFixo)setFilterObra(currentUser?.obraId||rhIntent.scope.obraId||'all');
  },[rhIntent?.sequence]);
  const [noteModal, setNoteModal] = useState(null);
  const [certificate,setCertificate]=useState(null);
  const [noteText, setNoteText] = useState("");
  const [roleModal, setRoleModal] = useState(null);
  const [roleText, setRoleText] = useState("");
  const [otModal, setOtModal] = useState(null);
  const [otHours, setOtHours] = useState("0");
  const [timeModal, setTimeModal] = useState(null);
  const [timeForm, setTimeForm] = useState({
    entrada:"", intervaloSaida:"", intervaloRetorno:"", saida:"",
  });
  const [movementModal, setMovementModal] = useState(null);
  const [unlockModal, setUnlockModal] = useState(null);
  const [lastAllDoneNotification, setLastAllDoneNotification] = useState("");
  const [expandedCard, setExpandedCard] = useState(null);   // card com "mais opções" aberto
  const [attendanceSearch,setAttendanceSearch]=useWorkspaceState('ponto','search','',obraIdFixo);

  const activeEmployees = data.employees.filter(e =>
    e.active !== false && isEmployeeEmployedOnDate(e, today())
  );
  const dailyCheckPending = selDate === today() && activeEmployees.length > 0 && data.dailyCheckDate !== today();
  const obraName = id => data.obras.find(o => o.id === id)?.name || "-";
  const selectedObra = filterObra !== "all" ? data.obras.find(o => o.id === filterObra) : null;
  const selectedObraLocked = selectedObra ? isAttendanceLocked(data, selectedObra.id, selDate) : false;
  const selectedObraCanEdit = selectedObra ? canEditAttendance(data, selectedObra.id, selDate, currentUser?.id) : true;
  const obraAttendanceSummary = getObraAttendanceSummary(data, selDate);
  const feriadoSelecionado = prIsWeekdayIso(selDate) && getPayrollHolidays(data, Number(String(selDate).slice(0,4))).includes(selDate);
  const attendanceCompletion = getAttendanceCompletionMessage(obraAttendanceSummary);
  const podeMovimentarEquipe=canManageAttendanceWorkforce(currentUser?.role);
  const obraDoPonto = employee => resolveEmployeeAttendanceObraId({
    data,employee,date:selDate,selectedObraId:filterObra,
  });
  const persistAttendanceRecord=async({employee,date=selDate,record,selectedObraId,confirmDailyCheck=false,successMessage=""})=>{
    const result=await dispatchAttendanceCommand({
      action:"attendance-upsert",operationId:pointOperationId(),
      employeeId:employee.id,date,selectedObraId,record,confirmDailyCheck,
    });
    if(!result?.ok){
      showToast(result?.reason||"A alteração de ponto não foi confirmada pelo servidor.","error");
      return false;
    }
    if(successMessage)showToast(successMessage);
    return true;
  };

  useEffect(() => {
    const notificationKey = `${selDate}__all_done`;

    if (attendanceCompletion.allDone && lastAllDoneNotification !== notificationKey) {
      showToast("Todos os pontos de todas as obras foram cadastrados!", "success");
      setLastAllDoneNotification(notificationKey);
    }
  }, [selDate, attendanceCompletion.allDone, lastAllDoneNotification, showToast]);

  const list = data.employees
    .filter(e=>matchesLaborArea(e,laborGroup))
    .filter(e => employeeRelevantOnDate(data, e, selDate))
    .filter(e => {
      if (filterObra === "all") return true;
      const registro = getAtt(data, e.id, selDate);
      const obraDoDia = resolveEmployeeAttendanceObraId({
        data,employee:e,date:selDate,record:registro,
      });
      return obraDoDia === filterObra;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const attendancePageSize=isMobile?6:12;
  const attendancePage=useRecordPage('ponto',list.filter(e=>[e.name,e.role].join(' ').toLocaleLowerCase('pt-BR').includes(attendanceSearch.trim().toLocaleLowerCase('pt-BR'))),JSON.stringify([filterObra,selDate,laborGroup,attendanceSearch,attendancePageSize]),obraIdFixo,attendancePageSize);
  const requireDailyCheck = () => {
    if (!dailyCheckPending) return false;
    showToast("Antes de lançar o ponto, confirme se a equipe permanece sem alterações ou movimente o trabalhador individualmente.", "warn");
    return true;
  };

  const requireUnlocked = employee => {
    const obraId = obraDoPonto(employee);
    if (!obraId || obraId === "all") return false;
    if (canEditAttendance(data, obraId, selDate, currentUser?.id)) return false;

    setUnlockModal({ obraId, date: selDate, employee: employee || null });
    showToast("Este ponto já foi finalizado. Solicite permissão para alterar.", "warn");
    return true;
  };

  const confirmTeamWithoutChanges = async () => {
    const result=await dispatchAttendanceCommand({
      action:"attendance-daily-check",operationId:pointOperationId(),date:today(),
    });
    if(!result?.ok){showToast(result?.reason||"A equipe não foi confirmada no servidor.","error");return;}
    showToast("Equipe confirmada sem alterações.");
  };

  const finalizeObraAttendance = async () => {
    if(laborGroup!=='all'){showToast('Selecione Todos para finalizar o ponto completo desta obra.','error');return;}
    if (filterObra === "all") {
      showToast("Selecione uma obra específica para finalizar o ponto.", "error");
      return;
    }

    const obra = data.obras.find(o => o.id === filterObra);
    if (!obra) return;

    const obraSummary = getObraAttendanceSummary(data, selDate).find(o => o.obraId === filterObra);
    const missingNames = obraSummary?.missingEmployees?.map(e => e.name).join(", ") || "";
    const msg = obraSummary && obraSummary.missingCount > 0
      ? `Existem ${obraSummary.missingCount} trabalhador(es) sem registro nesta obra:\n\n${missingNames}\n\nDeseja finalizar mesmo assim?`
      : `Finalizar o ponto da obra "${obra.name}" em ${fmtDateFull(selDate)}?`;

    if (!window.confirm(`${msg}\n\nDepois disso, alterações precisarão de permissão.`)) return;

    const result=await dispatchAttendanceCommand({
      action:"attendance-lock",operationId:pointOperationId(),obraId:filterObra,date:selDate,
    });
    if(!result?.ok){showToast(result?.reason||"O ponto não foi finalizado no servidor.","error");return;}
    showToast("Ponto da obra finalizado e bloqueado.");
  };

  const setAtt = async (empId, status, certificateWorkId) => {
    const emp = data.employees.find(e => e.id === empId);
    if (!emp||requireUnlocked(emp)) return false;
    if(status==="AT"&&certificateWorkId===undefined){
      const original=getAtt(data,empId,selDate);
      const obraId=resolveEmployeeAttendanceObraId({data,employee:emp,date:selDate,record:original});
      setCertificate({employee:emp,date:selDate,obraId,alreadyMarked:original?.status==="AT"});
      return false;
    }

    // Grava EM QUAL OBRA o dia foi trabalhado.
    //
    // Antes, o custo da mão de obra era atribuído pela obra CADASTRADA no
    // funcionário. Se o pedreiro está lotado na Terras Alpha mas passou a
    // semana na Reserva, o custo inteiro dele ia para Terras Alpha - e você
    // cobrava do cliente errado. Numa empresa de administração, onde a mão de
    // obra é o maior custo e é repassada ao cliente, isso é dinheiro real
    // saindo do lugar errado.
    //
    // Agora o dia carrega a obra. Se o ponto está filtrado por uma obra, é
    // essa; senão, a obra de lotação do funcionário.
    // Se o ponto está filtrado por uma obra específica, o dia é dela.
    // Em "todas as obras", cai na lotação do funcionário - que continua sendo
    // o caso comum: cada um no seu canteiro.
    const obraDoDia = certificateWorkId ?? ((filterObra && filterObra !== "all") ? filterObra : (emp?.obra || ""));

    const next=applyAttendanceStatus({
      data,
      employeeId:empId,
      date:selDate,
      status,
      obraId:obraDoDia,
      currentDate:today(),
    });
    return persistAttendanceRecord({
      employee:emp,date:selDate,record:next.attendance?.[empId]?.[selDate],
      selectedObraId:obraDoDia,confirmDailyCheck:selDate===today(),
    });
  };

  const saveNote = async () => {
    const emp = data.employees.find(e => e.id === noteModal);
    if (requireDailyCheck()) return;
    if (requireUnlocked(emp)) return;

    const prev = getAtt(data, noteModal, selDate) || { status: null, ot: 0, note: "" };
    const ok=await persistAttendanceRecord({
      employee:emp,record:{...prev,note:noteText},
      selectedObraId:obraDoPonto(emp),confirmDailyCheck:selDate===today(),
      successMessage:"Observação salva.",
    });
    if(ok)setNoteModal(null);
  };

  // Função exercida NESTE dia. Fica vazia por padrão (usa a função do
  // cadastro do funcionário) - só grava algo quando alguém realmente
  // ajusta, ex.: pedreiro que passou o dia como azulejista.
  const saveRole = async () => {
    const emp = data.employees.find(e => e.id === roleModal);
    if (requireDailyCheck()) return;
    if (requireUnlocked(emp)) return;

    const prev = getAtt(data, roleModal, selDate) || { status: null, ot: 0, note: "" };
    const ok=await persistAttendanceRecord({
      employee:emp,record:{...prev,role:roleText.trim()},
      selectedObraId:obraDoPonto(emp),confirmDailyCheck:selDate===today(),
      successMessage:"Função do dia salva.",
    });
    if(ok)setRoleModal(null);
  };

  const saveOT = async () => {
    const emp = data.employees.find(e => e.id === otModal);
    if (requireDailyCheck()) return;
    if (requireUnlocked(emp)) return;

    const prev = getAtt(data, otModal, selDate) || { status: null, ot: 0, note: "" };
    if (!["P","M"].includes(prev.status)) {
      showToast("Marque presença ou meio dia antes de registrar hora extra.", "error");
      return;
    }
    const horas=Number(otHours);
    if (!Number.isFinite(horas) || horas < 0 || horas > 24) {
      showToast("Informe uma quantidade de horas extras entre 0 e 24.", "error");
      return;
    }
    const ok=await persistAttendanceRecord({
      employee:emp,record:{...prev,ot:horas},
      selectedObraId:obraDoPonto(emp),confirmDailyCheck:selDate===today(),
      successMessage:"Hora extra registrada.",
    });
    if(ok)setOtModal(null);
  };

  const openTimekeeping = employee => {
    if (requireDailyCheck()) return;
    if (requireUnlocked(employee)) return;
    const record=getAtt(data,employee.id,selDate) || {};
    setTimeForm({
      entrada:record.entrada || "",
      intervaloSaida:record.intervaloSaida || "",
      intervaloRetorno:record.intervaloRetorno || "",
      saida:record.saida || "",
    });
    setTimeModal(employee.id);
  };

  const timekeepingPreview = timeModal
    ? calculateTimekeeping({
        ...timeForm,
        jornadaInicio:data.employees.find(e=>e.id===timeModal)?.workStart
          || data.config?.payrollWorkStart
          || "07:00",
      })
    : null;

  const saveTimekeeping = async () => {
    const employee=data.employees.find(e=>e.id===timeModal);
    if (!employee || requireDailyCheck() || requireUnlocked(employee)) return;
    const prev=getAtt(data,timeModal,selDate) || {status:null,ot:0,note:""};
    if (!["P","M"].includes(prev.status)) {
      showToast("Marque presença ou meio dia antes de registrar a jornada.","error");
      return;
    }
    if (!timekeepingPreview?.valid) {
      showToast(timekeepingPreview?.error || "Confira os horários informados.","error");
      return;
    }
    const ok=await persistAttendanceRecord({
      employee,selectedObraId:obraDoPonto(employee),confirmDailyCheck:selDate===today(),
      record:{
        ...prev,...timeForm,
        workedMinutes:Number(timekeepingPreview.workedMinutes||0),
        atrasoMin:Number(timekeepingPreview.delayMinutes||0),
      },
      successMessage:"Jornada registrada.",
    });
    if(ok)setTimeModal(null);
  };

  const markAll = async status => {
    if (filterObra === "all") {
      showToast("Selecione uma obra específica para marcar todos.", "error");
      return;
    }
    if (selectedObra && !selectedObraCanEdit) {
      setUnlockModal({ obraId: selectedObra.id, date: selDate, employee: null });
      showToast("Este ponto já foi finalizado. Solicite permissão para alterar.", "warn");
      return;
    }
    if (status === "F" && !window.confirm(`Marcar falta para ${list.length} trabalhador(es) de "${selectedObra?.name || "esta obra"}"?`)) {
      return;
    }

    const next=applyAttendanceStatusBatch({
      data,
      employees:list,
      date:selDate,
      status,
      obraId:filterObra,
      currentDate:today(),
    });
    const patches=list.map(employee=>({
      employeeId:employee.id,date:selDate,selectedObraId:filterObra,
      record:next.attendance?.[employee.id]?.[selDate],
    }));
    const result=await dispatchAttendanceCommand({
      action:"attendance-batch-upsert",operationId:pointOperationId(),patches,
      confirmDailyCheck:selDate===today(),
    });
    if(!result?.ok){showToast(result?.reason||"O lote de ponto não foi salvo.","error");return;}
    showToast("Ponto marcado para todos.");
  };

  const counts = { P: 0, M: 0, F: 0 };
  list.forEach(e => {
    const st = attStatus(data, e.id, selDate);
    if (st) counts[st] = (counts[st] || 0) + 1;
  });
  const registeredCount = Object.entries(counts).reduce((total,[st,n])=>total+(isValidAttendanceStatus(st)?n:0),0);
  const semReg = list.length - registeredCount;

  return (
    <div className="anim obra-attendance">
      <LaborAreaTabs value={laborGroup} onChange={setLaborGroup}/>
      <AttendancePayMode data={data} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast} onTab={onTab}/>
      <PageHero
        eyebrow="Registro de ponto"
        title={selectedObra?.name || "Todas as obras"}
        description={`${fmtDateFull(selDate)} · ${registeredCount}/${list.length} lançados`}
      />

      {/* Data e obra lado a lado: a primeira decisão de quem vai lançar. */}
      <div className="obra-attendance__toolbar">
        <Inp label="Data" type="date" value={selDate} onChange={setSelDate} max={today()} />
        {obraIdFixo?<Inp label="Obra" value={data.obras.find(o=>o.id===obraIdFixo)?.name||"Obra atual"} onChange={()=>{}} disabled/>:<Sel label="Obra" value={filterObra} onChange={setFilterObra} options={[{ v: "all", l: "Todas as obras" }, ...data.obras.map(o => ({ v: o.id, l: o.name }))]} />}
      </div>

      {/* Feriado: o ponto do dia não muda o pagamento - a folha paga o
          feriado pela obra do último dia trabalhado antes dele. */}
      {feriadoSelecionado && (
        <div className="obra-attendance__notice" data-tone="info" role="status">
          <Ic n="info" s={14}/>
          <p>{fmtDateFull(selDate)} é feriado. O feriado é pago na folha pela obra em que cada funcionário trabalhou no último dia antes dele; lançar ponto hoje não muda esse pagamento.</p>
        </div>
      )}

      {/* Status das pendências: uma linha quando tudo pronto; quando falta,
          lista enxuta de obras clicáveis. Sem caixas empilhadas. */}
      {attendanceCompletion.allDone ? (
        <div className="obra-attendance__notice" data-tone="success" role="status">
          <Ic n="check" s={14} color={C.green} />
          <p>Todos os pontos de {fmtDateFull(selDate)} estão lançados.</p>
        </div>
      ) : attendanceCompletion.pendingObras.length > 0 && (
        <TaskDisclosure enabled={isMobile} summary={`Obras com ponto pendente (${attendanceCompletion.pendingObras.length})`}>
        <section className="obra-attendance__pending" aria-labelledby="attendance-pending-title">
          <p id="attendance-pending-title" className="obra-attendance__pending-title">
            {contar(attendanceCompletion.pendingObras.length,"obra","obras")} com ponto pendente
          </p>
          {attendanceCompletion.pendingObras.map(o => (
            <StandardButton variant="secondary" key={o.obraId} onClick={() => setFilterObra(o.obraId)}
              className="obra-attendance__pending-item"
              data-active={filterObra === o.obraId}
              aria-pressed={filterObra === o.obraId}>
              <span className="obra-attendance__pending-marker" aria-hidden="true"/>
              <span className="obra-attendance__pending-name">{o.obraName}</span>
              <span className="obra-attendance__pending-count">{o.missingCount} sem ponto</span>
            </StandardButton>
          ))}
        </section>
        </TaskDisclosure>
      )}

      {dailyCheckPending && (
        <div className="obra-attendance__daily-check">
          <div>
            <p className="obra-attendance__daily-check-title">Conferência rápida da equipe</p>
            <p>O primeiro ponto confirma a equipe automaticamente. Use esta ação somente quando não houver lançamentos hoje.</p>
          </div>
          <Btn v="ghost" size="sm" onClick={confirmTeamWithoutChanges} full>Confirmar equipe sem alterações</Btn>
        </div>
      )}

      {filterObra === "all" && (
        <p className="obra-attendance__helper">
          Em todas as obras, cada ponto vai para a obra de lotação do trabalhador. Se alguém foi emprestado a outro canteiro, filtre por aquela obra antes de marcar — o custo segue para lá. Selecione uma obra para marcar todos de uma vez e finalizar o ponto.
        </p>
      )}

      {selectedObra && (
        <div className="obra-attendance__lock-state" data-locked={selectedObraLocked}>
          <div className="obra-attendance__lock-copy">
            <Ic n={selectedObraLocked ? "lock" : "check"} s={13} color={selectedObraLocked ? C.red : C.green} />
            <span>
              {selectedObraLocked ? "Ponto finalizado e bloqueado" : "Ponto aberto para edição"}
            </span>
          </div>
          {selectedObraLocked ? (
            <Btn v="warning" size="sm" onClick={() => setUnlockModal({ obraId: selectedObra.id, date: selDate, employee: null })}><Ic n="mail" /> Solicitar permissão</Btn>
          ) : (
            <Btn size="sm" onClick={finalizeObraAttendance} disabled={laborGroup!=='all'}><Ic n="lock" /> Finalizar ponto</Btn>
          )}
        </div>
      )}

      {/* Resumo do dia: contadores compactos numa faixa única. */}
      <section className="obra-attendance__summary" aria-label="Resumo do ponto">
        {[
          ["Presentes", counts.P, "success"],
          ["Sem registro", semReg, "neutral"],
          ["Meio dia", counts.M, "warning"],
          ["Faltas", counts.F, "danger"],
        ].map(([label, n, tone]) => (
          <div key={label} className="obra-attendance__summary-item" data-tone={tone}>
            <p className="obra-attendance__summary-value">{n}</p>
            <p className="obra-attendance__summary-label">{label}</p>
          </div>
        ))}
      </section>

      <TaskDisclosure enabled={isMobile} summary="Ações em lote">
      <ScopeNote title={isMobile?"Alcance do lote":"Ações em lote"}>A busca e a paginação organizam a leitura. Os lotes continuam abrangendo os {list.length} funcionários da obra e do grupo selecionados.</ScopeNote>
      <div className="obra-attendance__bulk">
        <Btn v="success" size="sm" onClick={() => markAll("P")} disabled={filterObra==="all"||!selectedObraCanEdit||list.length===0} full title={filterObra==="all"?"Selecione uma obra para usar ações em lote":undefined}><Ic n="check" /> Todos presentes</Btn>
        <Btn v="danger" size="sm" onClick={() => markAll("F")} disabled={filterObra==="all"||!selectedObraCanEdit||list.length===0} full title={filterObra==="all"?"Selecione uma obra para usar ações em lote":undefined}><Ic n="x" /> Todos com falta</Btn>
      </div>
      </TaskDisclosure>

      {list.length === 0 && <div className="obra-attendance__empty">Nenhum trabalhador ativo nesta seleção.</div>}

      <div className="obra-attendance__employees">
      <Inp label="Pesquisar no ponto" value={attendanceSearch} onChange={setAttendanceSearch} placeholder="Nome ou função"/>
      <RecordListPagination pagination={attendancePage} label="funcionários no ponto"/>
      {attendancePage.rows.map(e => {
        const att = getAtt(data, e.id, selDate);
        const status = att?.status;
        const ot = Number(att?.ot || 0);
        const note = att?.note || "";
        const roleDoDia = att?.role || "";
        const timekeeping=calculateTimekeeping({
          entrada:att?.entrada,
          intervaloSaida:att?.intervaloSaida,
          intervaloRetorno:att?.intervaloRetorno,
          saida:att?.saida,
          pontoReview:att?.pontoReview,
          jornadaInicio:e.workStart || data.config?.payrollWorkStart || "07:00",
        });
        const obraIdPonto=obraDoPonto(e);
        const cardLocked = isAttendanceLocked(data, obraIdPonto, selDate) && !canEditAttendance(data, obraIdPonto, selDate, currentUser?.id);
        const aberto = expandedCard === e.id;
        const statusChoices=[["P","check","Presente"],["M","money","Meio dia"],["F","x","Falta"],["FE","calendar","Férias"],["AT","file","Atestado"],["FG","clock","Folga"]];
        const statusButton=([st,icon,label])=><RecordAction key={st} type="button" onClick={()=>setAtt(e.id,st)} className="obra-attendance-card__status" data-tone={st} data-selected={status===st} aria-pressed={status===st}><Ic n={icon} s={14}/> {label}</RecordAction>;

        return (
          <article key={e.id} className="obra-attendance-card" data-status={status||"empty"} data-locked={cardLocked}>
            <header className="obra-attendance-card__header">
              <div className="obra-attendance-card__identity">
                <RecordAction className="obra-attendance-card__name" title="Abrir ficha do funcionário" onClick={()=>{if(!['admin','rh'].includes(currentUser?.role)){gerarFichaFuncionarioPDF(data,e,showToast);return;}sessionContext.setItem('arcd_editar_funcionario',e.id);if(navigateEmployee)navigateEmployee('equipe',{obraId:filterObra==='all'?'':filterObra});else onTab?.('equipe');}}>{e.name}</RecordAction>
                <p className="obra-attendance-card__meta">{obraName(e.obra)}{(roleDoDia || e.role) ? ` · ${roleDoDia || e.role}` : ""}{roleDoDia && roleDoDia !== e.role ? " (hoje)" : ""}</p>
              </div>
              <div className="obra-attendance-card__badges">
                {cardLocked && <Badge color={C.red}><Ic n="lock" s={10} /> Bloqueado</Badge>}
                {["FE","AT","FG"].includes(status)&&<Badge color={C.blue}>{ATTENDANCE_STATUS_LABEL[status]}</Badge>}
                {timekeeping.valid&&!timekeeping.empty&&<Badge color={C.blue}>{formatMinutes(timekeeping.workedMinutes)}</Badge>}
                {timekeeping.valid&&timekeeping.delayMinutes>0&&<Badge color={C.orange}>{timekeeping.delayMinutes} min atraso</Badge>}
                {ot > 0 && <Badge color={C.purple}>{ot}h extra</Badge>}
              </div>
            </header>

            {note && <p className="obra-attendance-card__note">“{note}”</p>}

            {cardLocked ? (
              <Btn v="warning" size="sm" full onClick={() => setUnlockModal({ obraId: obraIdPonto, date: selDate, employee: e })}><Ic n="mail" /> Solicitar permissão</Btn>
            ) : (
              <>
                {/* Ação principal: presença. Três botões grandes e claros. */}
                <div className="obra-attendance-card__statuses" role="group" aria-label={`Ponto de ${e.name}`}>
                  {statusChoices.slice(0,3).map(statusButton)}
                </div>

                {/* Ações secundárias recolhidas: raras no dia a dia, não competem
                    com a marcação de presença. */}
                <RecordAction onClick={() => setExpandedCard(aberto ? null : e.id)}
                  type="button"
                  className="obra-attendance-card__more"
                  aria-expanded={aberto}>
                  {aberto ? "Menos opções" : "Mais opções"} <span aria-hidden="true">{aberto ? "▲" : "▼"}</span>
                </RecordAction>
                {aberto && (
                  <div className="obra-attendance-card__details">
                    <div className="obra-attendance-card__statuses" role="group" aria-label={`Outras situações de ${e.name}`}>{statusChoices.slice(3).map(statusButton)}</div>
                    <div className="obra-attendance-card__secondary">
                      <Btn v="ghost" size="sm" full onClick={() => openTimekeeping(e)}><Ic n="calendar" /> Jornada</Btn>
                      <Btn v="ghost" size="sm" full onClick={() => { if (requireDailyCheck()) return; if (requireUnlocked(e)) return; setOtModal(e.id); setOtHours(String(ot)); }}><Ic n="clock" /> Hora extra</Btn>
                      <Btn v="ghost" size="sm" full onClick={() => { if (requireDailyCheck()) return; if (requireUnlocked(e)) return; setNoteModal(e.id); setNoteText(note); }}><Ic n="edit" /> Observação</Btn>
                      <Btn v="ghost" size="sm" full onClick={() => { if (requireDailyCheck()) return; if (requireUnlocked(e)) return; setRoleModal(e.id); setRoleText(roleDoDia || e.role || ""); }}><Ic n="edit" /> Função do dia</Btn>
                    </div>
                  </div>
                )}
                {podeMovimentarEquipe && <div className="obra-attendance-card__workforce">
                  <Btn v="ghost" size="sm" full onClick={() => setMovementModal({ emp: e, mode: "transfer" })}>Transferir</Btn>
                  <Btn v="danger" size="sm" full onClick={() => setMovementModal({ emp: e, mode: "dismiss" })}>Desligar</Btn>
                </div>}
              </>
            )}
          </article>
        );
      })}
      </div>

      {movementModal && <WorkerMovementModal data={data} showToast={showToast} employee={movementModal.emp} initialMode={movementModal.mode} onClose={() => setMovementModal(null)} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchCommand} />}
      {unlockModal && <UnlockRequestModal data={data} dispatchAttendanceCommand={dispatchAttendanceCommand} showToast={showToast} obraId={unlockModal.obraId} date={unlockModal.date} employee={unlockModal.employee} onClose={() => setUnlockModal(null)} />}

      {certificate&&<AttendanceCertificateDialog {...certificate} onClose={()=>setCertificate(null)}
        onSave={()=>setAtt(certificate.employee.id,"AT",certificate.obraId)}/>}
      {noteModal && (
        <Modal title="Observação" onClose={() => setNoteModal(null)}>
          <Inp label="Observação" value={noteText} onChange={setNoteText} multiline />
          <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-3)" }}>
            <Btn v="ghost" onClick={() => setNoteModal(null)} full>Cancelar</Btn>
            <Btn onClick={saveNote} full><Ic n="check" /> Salvar</Btn>
          </div>
        </Modal>
      )}

      {roleModal && (
        <Modal title="Função do dia" onClose={() => setRoleModal(null)}>
          <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: -4, marginBottom: "var(--arcd-space-2)" }}>
            Use quando o trabalhador exerceu, NESTE dia, uma função diferente da cadastrada
            (ex.: pedreiro que ajudou como azulejista). Não muda o cadastro do funcionário,
            só este dia.
          </p>
          <Inp label="Função nesta data" value={roleText} onChange={setRoleText} placeholder="Ex.: Azulejista" />
          <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-3)" }}>
            <Btn v="ghost" onClick={() => setRoleModal(null)} full>Cancelar</Btn>
            <Btn onClick={saveRole} full><Ic n="check" /> Salvar</Btn>
          </div>
        </Modal>
      )}

      {otModal && (
        <Modal title="Horas extras" onClose={() => setOtModal(null)}>
          <Inp label="Quantidade de horas" type="number" value={otHours} onChange={setOtHours} />
          <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-3)" }}>
            <Btn v="ghost" onClick={() => setOtModal(null)} full>Cancelar</Btn>
            <Btn v="info" onClick={saveOT} full><Ic n="check" /> Registrar</Btn>
          </div>
        </Modal>
      )}

      {timeModal && (
        <Modal title="Jornada do dia" onClose={() => setTimeModal(null)}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
            <Inp label="Entrada" type="time" value={timeForm.entrada} onChange={v=>setTimeForm(f=>({...f,entrada:v}))}/>
            <Inp label="Saída para intervalo" type="time" value={timeForm.intervaloSaida} onChange={v=>setTimeForm(f=>({...f,intervaloSaida:v}))}/>
            <Inp label="Retorno do intervalo" type="time" value={timeForm.intervaloRetorno} onChange={v=>setTimeForm(f=>({...f,intervaloRetorno:v}))}/>
            <Inp label="Saída" type="time" value={timeForm.saida} onChange={v=>setTimeForm(f=>({...f,saida:v}))}/>
          </div>
          <div style={{marginTop:"var(--arcd-space-3)",padding:"var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${timekeepingPreview?.valid?"var(--arcd-border-default)":"var(--arcd-danger-text)"}`,borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-muted)"}}>
            {timekeepingPreview?.valid
              ? <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>
                  Total: {formatMinutes(timekeepingPreview.workedMinutes)}
                  {timekeepingPreview.delayMinutes>0?` · atraso de ${timekeepingPreview.delayMinutes} min`:" · sem atraso"}
                </p>
              : <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-danger-text)"}}>{timekeepingPreview?.error}</p>}
          </div>
          <div style={{display:"flex",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)"}}>
            <Btn v="ghost" onClick={()=>setTimeModal(null)} full>Cancelar</Btn>
            <Btn onClick={saveTimekeeping} full><Ic n="check"/> Salvar jornada</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

//
// Folha
//


//
// FLUXO DE CAIXA
//

function FluxoCaixa({ data, year, month, obraId="all" }) {
  // Extrai primitivos: `new Date()` gera um objeto novo a cada render, então
  // usá-lo direto na lista de dependências faria o memo recalcular sempre.
  const _hoje = new Date();
  const nowY = year ?? _hoje.getFullYear();
  const nowM = month ?? _hoje.getMonth();
  const actualYear=_hoje.getFullYear(),actualMonth=_hoje.getMonth();
  const [months, setMonths] = useState(6);

  // Calcula histórico real + projeção futura
  const cashflow = useMemo(() => {
    const result = [];
    const ledger = buildFinancialLedger(data);
    for (let i = -(months-1); i <= 3; i++) {
      const d = new Date(nowY, nowM+i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const ym = `${y}-${String(m+1).padStart(2,"0")}`;
      const mdays = getDays(y, m);
      const isFuture = d > new Date(actualYear, actualMonth, 1);

      if (!isFuture) {
        const inicio = mdays[0] || `${ym}-01`;
        const fim = mdays[mdays.length-1] || `${ym}-31`;
        const caixa = selectLedgerCashFlow(ledger, { startDate:inicio, endDate:fim, ...(obraId==="all"?{}:{obraId}), includeCorporate:obraId==="all" });
        result.push({
          mes:monthName(m)+"/"+String(y).slice(2),
          received:caixa.cashIn, totalOut:caixa.cashOut, balance:caixa.balance,
          isProjection:false, isCurrent:i===0,
        });
      } else {
        // Projeção
        const workDays = mdays.filter(d=>{const wd=new Date(d+"T12:00:00").getDay();return wd>=1&&wd<=6;}).length;
        const activeEmps = data.employees.filter(e=>e.active!==false&&(obraId==="all"||e.obra===obraId));
        const laborEst = activeEmps.reduce((s,e)=>s+Number(e.dailyRate||0)*workDays*0.82,0);
        const tercEst = (data.terceirizados||[]).filter(t=>t.active!==false&&(obraId==="all"||t.obraId===obraId)).reduce((s,t)=>s+Number(t.weeklyRate||0)*4.3,0);
        // Projeção de meses futuros: só estima com base na MO (sem materiais e
        // terceirizados futuros, que não têm como ser projetados aqui). Para
        // obras admin_only/fixed_labor_admin isso subestima a receita prevista
        // - é uma aproximação grosseira só para o gráfico de fluxo de caixa;
        // o valor real e auditável fica no fechamento por competência em
        // Medições (MedicoesView).
        const revenueEst = data.obras.filter(o=>o.status!=="done"&&(obraId==="all"||o.id===obraId)).reduce((s,o)=>{const{laborCost}=calcObraLaborCost(data,o.id,mdays);return s+calcObraRevenue(o,laborCost).revenue;},0);
        result.push({ mes: monthName(m)+"/"+String(y).slice(2), received: revenueEst, laborCost: laborEst, tercCost: tercEst, totalOut: laborEst+tercEst, balance: revenueEst-(laborEst+tercEst), isProjection: true, isCurrent: false });
      }
    }
    return result;
  }, [data, months, nowY, nowM, obraId,actualYear,actualMonth]);

  const maxVal = Math.max(...cashflow.map(c=>Math.max(c.received,c.totalOut,1)));
  const totalReceived = cashflow.filter(c=>!c.isProjection).reduce((s,c)=>s+c.received,0);
  const totalOut = cashflow.filter(c=>!c.isProjection).reduce((s,c)=>s+c.totalOut,0);
  const projReceived = cashflow.filter(c=>c.isProjection).reduce((s,c)=>s+c.received,0);
  const projOut = cashflow.filter(c=>c.isProjection).reduce((s,c)=>s+c.totalOut,0);

  return (
    <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.blue,textTransform:"uppercase",letterSpacing:1}}>Histórico + Projeção</p>
          <h3 style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-page-title)",letterSpacing:1.5,color:"var(--arcd-text-primary)"}}>Fluxo de Caixa</h3><p>Referência: {fullMonth(nowM)} {nowY} · {obraId==="all"?"Todas as obras":data.obras.find(o=>o.id===obraId)?.name}. Janela de {months} meses até a referência e 3 meses seguintes. Valores posteriores ao mês atual são estimativas.</p>
        </div>
        <Sel aria-label="Período da consulta" value={String(months)} onChange={v=>setMonths(Number(v))} options={[{v:"3",l:"3 meses"},{v:"6",l:"6 meses"},{v:"12",l:"12 meses"}]}/>
      </div>

      {/* KPIs */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:"var(--arcd-space-2)"}}>
        {[
          ["Recebido (real)", fmt(totalReceived),    C.green],
          ["Saída (real)",    fmt(totalOut),          C.red],
          ["Receita proj.",   fmt(projReceived),      C.blue],
          ["Saída proj.",     fmt(projOut),           C.orange],
        ].map(([l,v,c])=>(
          <div key={l} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderTop:`3px solid ${c}`,padding:"var(--arcd-space-2) var(--arcd-space-3)",borderRadius:"var(--arcd-box-radius)"}}>
            <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{l}</p>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,color:c,fontSize:"var(--arcd-type-section-title)",lineHeight:1.1,marginTop:"var(--arcd-space-half)"}}>{v}</p>
          </div>
        ))}
      </div>

      {/* Gráfico visual (barras CSS customizadas) */}
      <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,padding:"var(--arcd-space-3)",borderRadius:"var(--arcd-box-radius)"}}>
        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:.8,marginBottom:"var(--arcd-space-3)"}}>Receita x Saída por mês</p>
        <div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"flex-end",height:140}}>
          {cashflow.map((c,i)=>{
            const hRec = Math.round((c.received/maxVal)*120);
            const hOut = Math.round((c.totalOut/maxVal)*120);
            const isPos = c.balance >= 0;
            return (
              <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:"var(--arcd-space-half)"}}>
                <div style={{display:"flex",gap:"var(--arcd-space-half)",alignItems:"flex-end",height:120}}>
                  <div style={{width:12,height:hRec||2,background:c.isProjection?C.blue+"88":C.green,borderRadius:"var(--arcd-radius-control) var(--arcd-radius-control) 0 0",transition:"height .3s"}}/>
                  <div style={{width:12,height:hOut||2,background:c.isProjection?C.orange+"88":C.red,borderRadius:"var(--arcd-radius-control) var(--arcd-radius-control) 0 0",transition:"height .3s"}}/>
                </div>
                <p style={{fontSize:"var(--arcd-type-caption)",color:c.isCurrent?C.yellow:c.isProjection?C.blue:"var(--arcd-text-secondary)",fontWeight:c.isCurrent?600:600,textAlign:"center",whiteSpace:"nowrap"}}>{c.mes}</p>
                <div style={{width:12,height:3,background:isPos?C.green:C.red,borderRadius:"var(--arcd-radius-pill)"}}/>
              </div>
            );
          })}
        </div>
        <div style={{display:"flex",gap:"var(--arcd-space-3)",marginTop:"var(--arcd-space-2)",flexWrap:"wrap"}}>
          {[[" Recebido/Proj",C.green],[" Saída/Proj",C.red],[" Projeção",C.blue+"88"]].map(([l,c])=>(
            <p key={l} style={{fontSize:"var(--arcd-type-label)",color:c,fontWeight:600}}>{l}</p>
          ))}
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}> Saldo (verde=positivo)</p>
        </div>
      </div>

      {/* Tabela mês a mês */}
      <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"grid",gridTemplateColumns:"1.2fr 1fr 1fr 1fr",gap:"var(--arcd-space-1)"}}>
          {["Mês","Entradas","Saídas","Saldo"].map(h=>(
            <p key={h} style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{h}</p>
          ))}
        </div>
        {cashflow.map((c,i)=>(
          <div key={i} style={{
            padding:"var(--arcd-space-2) var(--arcd-space-3)",
            borderBottom:i<cashflow.length-1?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none",
            display:"grid",gridTemplateColumns:"1.2fr 1fr 1fr 1fr",gap:"var(--arcd-space-1)",
            background:c.isCurrent?`${C.yellow}0a`:c.isProjection?`${C.blue}07`:"transparent",
          }}>
            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:c.isCurrent?600:600,color:c.isCurrent?C.yellow:c.isProjection?C.blue:"var(--arcd-text-primary)"}}>
              {c.mes}{c.isProjection?" *":""}{c.isCurrent?" ":""}
            </p>
            <p style={{fontSize:"var(--arcd-type-body)",color:C.green,fontWeight:600}}>{fmt(c.received)}</p>
            <p style={{fontSize:"var(--arcd-type-body)",color:C.red}}>{fmt(c.totalOut)}</p>
            <p style={{fontSize:"var(--arcd-type-body)",color:(c.balance>0?C.green:c.balance<0?C.red:C.muted),fontWeight:600}}>{fmt(c.balance)}</p>
          </div>
        ))}
        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-card)",borderTop:`2px solid var(--arcd-border-subtle)`}}>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>* Projeção: MO estimada com 82% de presença · Terceiros com 4,3 semanas/mês</p>
        </div>
      </div>
    </div>
  );
}

function Relatorios(props) {
  return <RelatoriosView {...props}/>;
}

//
// Agente de IA - apoio operacional
// Funciona com análise local do app e, se existir backend /api/ai-agent,
// usa o endpoint de IA sem expor chave no navegador.
//

const agentNormalize = value => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase();

const agentDateLabel = iso => fmtDateFull(iso) || "-";

const getAgentMonthCostByObra = (data, year = new Date().getFullYear(), month = new Date().getMonth()) => {
  const days = getDays(year, month);
  const holidays = getPayrollHolidays(data, year);
  const holidaysInMonth = days.filter(d => holidays.includes(d) && prIsWeekdayIso(d));

  return (data.obras || []).map(obra => {
    let presentes = 0;
    let meiodia = 0;
    let faltas = 0;
    let semRegistro = 0;

    (data.employees || []).forEach(emp => {
      days.forEach(day => {
        if (!isEmployeeEmployedOnDate(emp, day)) return;
        if (holidaysInMonth.includes(day)) return;
        const record = getAtt(data, emp.id, day);
        const obraDoDia = resolveEmployeeAttendanceObraId({
          data,
          employee:emp,
          date:day,
          record,
        });
        if (obraDoDia !== obra.id) return;
        const status = record?.status;

        if (status === "P") {
          presentes++;
        } else if (status === "M") {
          meiodia++;
        } else if (status === "F") {
          faltas++;
        } else if (isLeaveStatus(status)) {
          // Afastamento: não conta como falta nem como dia sem registro.
        } else if (emp.active !== false && emp.obra === obra.id) {
          semRegistro++;
        }
      });

    });

    // O CFO/IA recebe exatamente a mesma MO do DRE e dos relatórios.
    const { laborCost, benefitCost, totalCost } = calcObraLaborCost(data, obra.id, days);
    const areaM2 = Number(obra.areaM2 || 0);

    return {
      obraId: obra.id,
      obraName: obra.name,
      areaM2,
      laborCost,
      benefitCost,
      totalCost,
      laborCostPerM2: areaM2 > 0 ? laborCost / areaM2 : 0,
      totalCostPerM2: areaM2 > 0 ? totalCost / areaM2 : 0,
      presentes,
      meiodia,
      faltas,
      semRegistro,
    };
  }).sort((a, b) => b.totalCost - a.totalCost);
};

const buildAgentContext = data => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayIso = today();
  const activeEmployees = (data.employees || []).filter(e => e.active !== false);
  const activeObras = (data.obras || []).filter(o => o.status !== "done");
  const attendanceSummary = getObraAttendanceSummary(data, todayIso);
  const completion = getAttendanceCompletionMessage(attendanceSummary);
  const costs = getAgentMonthCostByObra(data, currentYear, currentMonth);
  const pendingUnlocks = (data.unlockRequests || []).filter(r => r.status === "pending");
  const noArea = activeObras.filter(o => !Number(o.areaM2 || 0));
  const noTeam = activeObras.filter(o => !activeEmployees.some(e => e.obra === o.id));
  const incompleteEmployees = activeEmployees.filter(e =>
    !e.name || !e.role || !e.obra || !e.startDate || !Number(e.dailyRate || 0)
  );
  const missingPointEmployees = completion.pendingObras.flatMap(o =>
    o.missingEmployees.map(e => ({ name: e.name, obra: o.obraName }))
  );
  const paymentInfo = getPayrollPaymentCalendar(
    currentYear,
    currentMonth,
    now.getDate() <= 15 ? "1" : "2",
    data
  );

  return {
    today: todayIso,
    companyName: data.config?.companyName || "ArcD Obras",
    totalObras: (data.obras || []).length,
    activeObras: activeObras.length,
    totalEmployees: (data.employees || []).length,
    activeEmployees: activeEmployees.length,
    pendingPointObras: completion.pendingObras.map(o => ({
      obraName: o.obraName,
      missingCount: o.missingCount,
      missingEmployees: o.missingEmployees.map(e => e.name),
    })),
    completedPointObras: completion.completedObras.map(o => o.obraName),
    allPointsDoneToday: completion.allDone,
    missingPointEmployees,
    pendingUnlocks: pendingUnlocks.map(r => ({ obraName: r.obraName, date: r.date, employeeName: r.employeeName || "Todos / obra", reason: r.reason })),
    noAreaObras: noArea.map(o => o.name),
    noTeamObras: noTeam.map(o => o.name),
    incompleteEmployees: incompleteEmployees.slice(0, 30).map(e => ({
      name: e.name,
      role: e.role || "sem função",
      obra: activeObras.find(o => o.id === e.obra)?.name || "sem obra",
      missing: [
        !e.role ? "função" : "",
        !e.obra ? "obra" : "",
        !e.startDate ? "data de admissão" : "",
        !Number(e.dailyRate || 0) ? "diária" : "",
      ].filter(Boolean),
    })),
    monthlyCosts: costs.slice(0, 10).map(c => ({
      obraName: c.obraName,
      laborCost: c.laborCost,
      totalCost: c.totalCost,
      areaM2: c.areaM2,
      laborCostPerM2: c.laborCostPerM2,
      totalCostPerM2: c.totalCostPerM2,
    })),
    paymentDate: paymentInfo.paymentDate,
    paymentBaseDate: paymentInfo.baseDate,
    paymentAdjusted: paymentInfo.adjusted,
    // Terceirizados
    activeTerc: (data.terceirizados||[]).filter(t=>t.active!==false).length,
    tercPendingThisWeek: (() => {
      const fri = getFridayOfWeek(0);
      const {start: ws} = getWeekRange(fri);
      return (data.terceirizados||[]).filter(t=>t.active!==false&&!(data.pagsTerceiros||[]).some(p=>p.tercId===t.id&&p.date>=ws&&p.date<=fri)).length;
    })(),
    tercWeeklyTotal: (data.terceirizados||[]).filter(t=>t.active!==false).reduce((s,t)=>s+Number(t.weeklyRate||0),0),
  };
};

const agentFormatPendingPoints = ctx => {
  if (ctx.allPointsDoneToday) {
    return `Todos os pontos de hoje (${agentDateLabel(ctx.today)}) estão cadastrados nas obras com equipe ativa.`;
  }

  if (!ctx.pendingPointObras.length) {
    return `Não encontrei obras com equipe ativa pendente de ponto em ${agentDateLabel(ctx.today)}.`;
  }

  return [
    `Existem ${contar(ctx.pendingPointObras.length,"obra","obras")} com ponto pendente hoje (${agentDateLabel(ctx.today)}):`,
    ...ctx.pendingPointObras.map(o => `- ${o.obraName}: ${o.missingCount} trabalhador(es) sem ponto - ${o.missingEmployees.join(", ")}`),
  ].join("\n");
};

const agentFormatCosts = ctx => {
  if (!ctx.monthlyCosts.length) return "Ainda não há custo de mão de obra lançado no mês atual.";

  return [
    "Resumo de gasto de mão de obra por obra no mês atual:",
    ...ctx.monthlyCosts.map(c => {
      const m2 = c.areaM2 > 0 ? `  ${fmt(c.laborCostPerM2)}/m mão de obra` : "  área m não cadastrada";
      return `- ${c.obraName}: ${fmt(c.laborCost)} mão de obra | ${fmt(c.totalCost)} com benefícios${m2}`;
    }),
  ].join("\n");
};

const agentFormatIncompletes = ctx => {
  const parts = [];

  if (ctx.incompleteEmployees.length) {
    parts.push("Funcionários ativos com cadastro incompleto:");
    parts.push(...ctx.incompleteEmployees.map(e => `- ${e.name}: falta ${e.missing.join(", ")}.`));
  }

  if (ctx.noAreaObras.length) {
    parts.push("\nObras sem metragem cadastrada:");
    parts.push(...ctx.noAreaObras.map(name => `- ${name}`));
  }

  if (ctx.noTeamObras.length) {
    parts.push("\nObras ativas sem equipe vinculada:");
    parts.push(...ctx.noTeamObras.map(name => `- ${name}`));
  }

  return parts.length ? parts.join("\n") : "Não encontrei pendências cadastrais relevantes nos dados atuais.";
};

const agentFormatPayroll = ctx => {
  const obs = ctx.paymentAdjusted
    ? `A data base ${agentDateLabel(ctx.paymentBaseDate)} foi ajustada para ${agentDateLabel(ctx.paymentDate)}.`
    : `A data de pagamento permanece em ${agentDateLabel(ctx.paymentDate)}.`;

  return [
    `Próximo pagamento calculado: ${agentDateLabel(ctx.paymentDate)}.`,
    obs,
    `Pontos de hoje: ${ctx.allPointsDoneToday ? "todos cadastrados" : `${contar(ctx.pendingPointObras.length,"obra pendente","obras pendentes")}`}.`,
    ctx.pendingUnlocks.length ? `Há ${ctx.pendingUnlocks.length} solicitação(ões) de permissão pendente(s).` : "Não há solicitação de permissão pendente.",
  ].join("\n");
};

const agentFormatPriorities = ctx => {
  const priorities = [];

  if (ctx.pendingPointObras.length) priorities.push(`Finalizar ponto de ${contar(ctx.pendingPointObras.length,"obra pendente","obras pendentes")}.`);
  if (ctx.pendingUnlocks.length) priorities.push(`Analisar ${ctx.pendingUnlocks.length} solicitação(ões) de alteração de ponto.`);
  if (ctx.noAreaObras.length) priorities.push(`Cadastrar metragem de ${contar(ctx.noAreaObras.length,"obra","obras")} para custo por m.`);
  if (ctx.incompleteEmployees.length) priorities.push(`Corrigir cadastro de ${contar(ctx.incompleteEmployees.length,"funcionário ativo","funcionários ativos")}.`);
  if (!priorities.length) priorities.push("Não há alertas críticos. Mantenha a rotina de finalizar o ponto por obra ao fim do dia.");

  return [
    "Prioridades sugeridas pelo agente:",
    ...priorities.map((p, i) => `${i + 1}. ${p}`),
  ].join("\n");
};

const generateLocalAgentAnswer = (data, question) => {
  const ctx = buildAgentContext(data);
  const q = agentNormalize(question);

  if (!q.trim()) return agentFormatPriorities(ctx);
  if (q.includes("ponto") || q.includes("falt") || q.includes("pendente") || q.includes("cadastrar")) return agentFormatPendingPoints(ctx);
  if (q.includes("custo") || q.includes("gasto") || q.includes("m2") || q.includes("metro") || q.includes("obra")) return agentFormatCosts(ctx);
  if (q.includes("cadastro") || q.includes("incompleto") || q.includes("diaria") || q.includes("metragem")) return agentFormatIncompletes(ctx);
  if (q.includes("folha") || q.includes("pagamento") || q.includes("feriado") || q.includes("salario")) return agentFormatPayroll(ctx);
  if (q.includes("prioridade") || q.includes("risco") || q.includes("alerta") || q.includes("resumo")) return agentFormatPriorities(ctx);

  return [
    "Análise geral do agente:",
    agentFormatPriorities(ctx),
    "",
    agentFormatPendingPoints(ctx),
    "",
    agentFormatPayroll(ctx),
  ].join("\n");
};

async function askRemoteAgentIfAvailable(data, question) {
  try {
    const payload = await chamarIA({ modulo:"geral", question, context:buildAgentContext(data) });
    if (!payload.ok) return null;
    return payload?.answer || null;
  } catch {
    return null;
  }
}

function AgenteIA({ data, showToast, onTab }) {
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const initialAnswer = useMemo(() => generateLocalAgentAnswer(data, "prioridades"), [data]);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Sou o Agente IA da ArcD Obras. Posso ajudar com ponto pendente, folha, custo por obra, custo por m, cadastros incompletos e alertas operacionais.",
    },
    { role: "assistant", text: initialAnswer },
  ]);

  const ctx = useMemo(() => buildAgentContext(data), [data]);

  const quickPrompts = [
    "O que falta no ponto de hoje?",
    "Quais obras estão gastando mais?",
    "Quais cadastros estão incompletos?",
    "Resumo da folha e pagamento",
    "Quais são as prioridades de hoje?",
  ];

  const sendQuestion = async (question = input) => {
    const q = String(question || "").trim();
    if (!q) return;

    setInput("");
    setMessages(prev => [...prev, { role: "user", text: q }]);
    setThinking(true);

    const remote = await askRemoteAgentIfAvailable(data, q);
    const answer = remote || generateLocalAgentAnswer(data, q);

    setMessages(prev => [...prev, { role: "assistant", text: answer }]);
    setThinking(false);
  };

  const copyLastAnswer = () => {
    const last = [...messages].reverse().find(m => m.role === "assistant")?.text || "";
    if (!last) return;
    navigator.clipboard.writeText(last).then(() => showToast("Resposta copiada.")).catch(() => showToast("Erro ao copiar.", "error"));
  };

  const goToPendingPoint = () => {
    onTab?.("ponto");
    if (ctx.pendingPointObras.length) showToast("Abra a obra pendente no filtro do ponto.", "warn");
  };

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHero
        eyebrow="Assistente operacional"
        title="Agente IA ArcD"
        description="Analisa ponto, folha, obras, pendências, custo por obra e custo de mão de obra por m²."
      />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "var(--arcd-space-2)" }}>
        {[
          [ctx.allPointsDoneToday ? "Ponto completo" : "Ponto pendente", ctx.allPointsDoneToday ? "Todas as obras" : `${contar(ctx.pendingPointObras.length,"obra","obras")}`, ctx.allPointsDoneToday ? C.green : C.red],
          ["Funcionários ativos", ctx.activeEmployees, C.yellow],
          ["Solicitações", ctx.pendingUnlocks.length, ctx.pendingUnlocks.length ? C.red : C.green],
          ["Obras sem m", ctx.noAreaObras.length, ctx.noAreaObras.length ? C.orange : C.green],
        ].map(([label, value, color]) => (
          <div key={label} style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, borderTop: `3px solid ${color}`, padding: "var(--arcd-space-3)", borderRadius: "var(--arcd-box-radius)" }}>
            <p style={{ color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", textTransform: "uppercase", fontWeight:600 }}>{label}</p>
            <p style={{ color, fontFamily:"var(--arcd-font-sans)", fontSize: "var(--arcd-type-kpi)", fontWeight:600 }}>{value}</p>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--arcd-space-2)" }}>
        <Btn v="warning" onClick={goToPendingPoint} full><Ic n="clock" /> Ir para Ponto</Btn>
        <Btn v="ghost" onClick={() => onTab?.("relat")} full><Ic n="chart" /> Ver Relatórios</Btn>
      </div>

      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)", borderRadius: "var(--arcd-box-radius)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, fontSize: "var(--arcd-type-section-title)", textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>
          Perguntas rápidas
        </h3>
        <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
          {quickPrompts.map(p => (
            <button
              key={p}
              onClick={() => sendQuestion(p)}
              style={{
                background: "var(--arcd-surface-card)",
                color: "var(--arcd-text-primary)",
                border: `var(--arcd-border-width) solid var(--arcd-border-default)`,
                borderLeft: `var(--arcd-border-width) solid ${C.yellow}`,
                padding: "var(--arcd-space-2) var(--arcd-space-2)",
                borderRadius: "var(--arcd-radius-pill)",
                cursor: "pointer",
                fontSize: "var(--arcd-type-control)",
                fontWeight:600,
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)", borderRadius: "var(--arcd-box-radius)", minHeight: 300 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--arcd-space-2)" }}>
          <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, fontSize: "var(--arcd-type-section-title)", textTransform: "uppercase" }}>
            Conversa com o agente
          </h3>
          <Btn v="ghost" size="sm" onClick={copyLastAnswer}><Ic n="copy" /> Copiar</Btn>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)", maxHeight: 390, overflowY: "auto", paddingRight: "var(--arcd-space-half)" }}>
          {messages.map((m, idx) => (
            <div
              key={`${m.role}-${idx}`}
              style={{
                alignSelf: m.role === "user" ? "flex-end" : "stretch",
                maxWidth: m.role === "user" ? "86%" : "100%",
                background: m.role === "user" ? C.yellow : "var(--arcd-surface-card)",
                color: m.role === "user" ? "var(--arcd-surface-page)" : "var(--arcd-text-primary)",
                border: `var(--arcd-border-width) solid ${m.role === "user" ? C.yellow : C.border}`,
                borderLeft: m.role === "assistant" ? `4px solid ${C.yellow}` : undefined,
                borderRadius: "var(--arcd-box-radius)",
                padding: "var(--arcd-space-2) var(--arcd-space-3)",
                whiteSpace: "pre-wrap",
                fontSize: "var(--arcd-type-body)",
                lineHeight: 1.35,
              }}
            >
              {m.text}
            </div>
          ))}
          {thinking && (
            <div style={{ color: C.yellow, fontSize: "var(--arcd-type-body)", fontWeight:600, padding: "var(--arcd-space-1) var(--arcd-space-half)" }}>
              Agente analisando dados...
            </div>
          )}
        </div>
      </div>

      <div className="fluid-grid" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "var(--arcd-space-2)" }}>
        <Inp
          value={input}
          onChange={setInput}
          placeholder="Pergunte: quais obras faltam ponto? qual maior custo por m?"
        />
        <Btn onClick={() => sendQuestion()} disabled={thinking || !input.trim()}>
          <Ic n="brain" /> Enviar
        </Btn>
      </div>

      <p style={{ color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", lineHeight: 1.35 }}>
        O agente usa os dados já cadastrados no sistema. Se existir uma rota segura <strong>/api/ai-agent</strong>, ele usa IA generativa; caso contrário, responde com análise local automática, sem expor chaves no navegador.
      </p>
    </div>
  );
}

//
// Configurações / aprovações
//

function IntegracaoGemini({ showToast, standalone=false }) {
  const { formGrid } = useBreakpoint();
  const [geminiKey,setGeminiKey]=useState("");
  const [aiStatus,setAIStatus]=useState({carregando:true,configured:false,provider:"gemini",model:""});
  const [salvandoIA,setSalvandoIA]=useState(false);
  const [resultadoConfiguracao,setResultadoConfiguracao]=useState({tipo:"",mensagem:""});
  const carregarStatusIA=useCallback(async()=>{
    const status=await verificarStatusIA();
    setAIStatus({carregando:false,configured:!!status.configured,provider:status.provider||"gemini",model:status.model||"",source:status.source||"none",updatedAt:status.updatedAt||"",updatedBy:status.updatedBy||"",validationStatus:status.validationStatus||"unknown",validationMessage:status.validationMessage||"",error:status.ok?"":status.error||"Falha ao verificar."});
  },[]);
  useEffect(()=>{carregarStatusIA();},[carregarStatusIA]);
  const salvarIntegracaoIA=async()=>{
    if(!geminiKey.trim()){showToast("Cole uma chave da API Gemini.","error");return;}
    setSalvandoIA(true);setResultadoConfiguracao({tipo:"",mensagem:""});
    try{
      const result=await configurarGemini(geminiKey.trim());
      if(!result.ok){const mensagem=result.error||"Não foi possível validar a chave.";setResultadoConfiguracao({tipo:"erro",mensagem});showToast(mensagem,"error");return;}
      const mensagem=result.warning||"Gemini conectado a todas as IAs do ArcD.";
      setGeminiKey("");setResultadoConfiguracao({tipo:result.warning?"aviso":"sucesso",mensagem});await carregarStatusIA();showToast(mensagem,result.warning?"error":undefined);
    }catch{
      const mensagem="Não foi possível alcançar o servidor de configuração. Tente novamente.";
      setResultadoConfiguracao({tipo:"erro",mensagem});showToast(mensagem,"error");
    }finally{setSalvandoIA(false);}
  };
  const desconectarIntegracaoIA=async()=>{
    if(!window.confirm("Desconectar o Gemini configurado no ArcD?"))return;
    setSalvandoIA(true);const result=await removerConfiguracaoIA();setSalvandoIA(false);
    if(!result.ok){showToast(result.error||"Não foi possível desconectar.","error");return;}
    await carregarStatusIA();showToast(result.configured?"Configuração do administrador removida; a chave do ambiente continua ativa.":"Gemini desconectado.");
  };
  return <div className={standalone?"anim":""} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid ${aiStatus.configured&&aiStatus.validationStatus!=="rate_limit"?C.green:aiStatus.configured?C.orange:C.border}`,borderLeft:`var(--arcd-border-width) solid ${aiStatus.configured&&aiStatus.validationStatus!=="rate_limit"?C.green:C.yellow}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><div><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:C.yellow,letterSpacing:1,textTransform:"uppercase"}}>Inteligência artificial corporativa</p><h3 style={{fontSize:"var(--arcd-type-card-title)",marginTop:"var(--arcd-space-half)"}}>Google Gemini · integração única</h3><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",maxWidth:720}}>Esta autenticação atende Compras, Financeiro, Diário de Obra, Orçamento, Planejamento, auditoria administrativa e o agente geral. A chave fica criptografada no servidor e não aparece novamente.</p></div><Badge color={aiStatus.carregando?C.orange:aiStatus.configured&&aiStatus.validationStatus!=="rate_limit"?C.green:aiStatus.configured?C.orange:C.red}>{aiStatus.carregando?"VERIFICANDO":!aiStatus.configured?"NÃO CONFIGURADA":aiStatus.validationStatus==="rate_limit"?"CHAVE SALVA · COTA ATINGIDA":"GEMINI CONECTADO"}</Badge></div>
    {aiStatus.configured&&<div style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",background:`${C.green}0A`,border:`var(--arcd-border-width) solid ${C.green}33`,fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)"}}>Modelo: <strong>{aiStatus.model||"Gemini"}</strong> · origem: {aiStatus.source==="admin"?"configurada pelo administrador":"ambiente seguro da Vercel"}{aiStatus.updatedBy?` · por ${aiStatus.updatedBy}`:""}</div>}
    {aiStatus.error&&<p style={{fontSize:"var(--arcd-type-label)",color:C.red,marginTop:"var(--arcd-space-2)"}}>{aiStatus.error}</p>}
    {resultadoConfiguracao.mensagem&&<div role="status" style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",background:resultadoConfiguracao.tipo==="sucesso"?`${C.green}0D`:`${resultadoConfiguracao.tipo==="aviso"?C.orange:C.red}0D`,border:`var(--arcd-border-width) solid ${resultadoConfiguracao.tipo==="sucesso"?C.green:resultadoConfiguracao.tipo==="aviso"?C.orange:C.red}55`,fontSize:"var(--arcd-type-label)",fontWeight:600,color:resultadoConfiguracao.tipo==="sucesso"?C.green:resultadoConfiguracao.tipo==="aviso"?C.orange:C.red}}>{resultadoConfiguracao.mensagem}</div>}
    {aiStatus.validationMessage&&<div style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",background:`${C.orange}0D`,border:`var(--arcd-border-width) solid ${C.orange}44`,fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{aiStatus.validationMessage} <a href="https://aistudio.google.com/app/usage" target="_blank" rel="noreferrer" style={{color:C.blue,fontWeight:600}}>Ver uso e limites ↗</a></div>}
    <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)",alignItems:"end"}}><Inp label={aiStatus.configured?"Substituir chave de API":"Chave da API Gemini"} type="password" value={geminiKey} onChange={setGeminiKey} placeholder="Cole a chave somente aqui"/><div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><Btn onClick={salvarIntegracaoIA} disabled={salvandoIA||!geminiKey.trim()}><Ic n="check"/> {salvandoIA?"Validando...":aiStatus.configured?"Validar e substituir":"Validar e conectar"}</Btn>{aiStatus.source==="admin"&&<Btn v="danger" onClick={desconectarIntegracaoIA} disabled={salvandoIA}>Desconectar</Btn>}</div></div>
    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>Crie e copie a chave em <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{color:C.blue,fontWeight:600}}>Google AI Studio · Chaves de API ↗</a>. O nível gratuito tem limites de uso e o Google informa que entradas e respostas podem ser usadas para melhorar seus produtos; avalie isso antes de enviar documentos sigilosos ou dados pessoais.</p>
  </div>;
}

function ConfiguracaoIA({ showToast }) {
  return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero
      eyebrow="Administração da IA"
      title="Configurar Gemini"
      description="Uma única chave para todos os módulos inteligentes do ArcD."
    />
    <IntegracaoGemini showToast={showToast} standalone/>
  </div>;
}

function Config({ data, update, showToast, currentUser, onLogout, dispatchAttendanceCommand, dispatchCommand }) {
  const { formGrid, isMobile } = useBreakpoint();
  const [form, setForm] = useState(data.config);
  const [holidayYear, setHolidayYear] = useState(new Date().getFullYear());
  const setField = key => value => setForm(f => ({ ...f, [key]: value }));
  const holidays = getPayrollHolidays(data, holidayYear);

  const saveConfig = async () => {
    const result=await dispatchCommand(atual=>({
      type:OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED,
      idempotencyKey:`configuracao-empresa-${uid()}`,
      expectedVersion:Number(form.version||0),
      payload:{config:{...atual.config,...form}},
    }));
    if(!result?.ok){
      showToast(result?.reason||"As configurações não foram confirmadas pelo servidor.","error");
      return;
    }
    if(result.data?.config)setForm(result.data.config);
    showToast("Configurações salvas.");
  };

  const approveRequest = async id => {
    const result=await dispatchAttendanceCommand({
      action:"attendance-unlock-approve",
      operationId:pointOperationId(),
      requestId:id,
    });
    if(!result?.ok){
      showToast(result?.reason||"A permissão não foi aprovada pelo servidor.","error");
      return;
    }
    showToast("Permissão aprovada por 30 minutos.");
  };

  const rejectRequest = async id => {
    const result=await dispatchAttendanceCommand({
      action:"attendance-unlock-reject",
      operationId:pointOperationId(),
      requestId:id,
    });
    if(!result?.ok){
      showToast(result?.reason||"A solicitação não foi recusada pelo servidor.","error");
      return;
    }
    showToast("Solicitação recusada.");
  };

  const pending = (data.unlockRequests||[]).filter(r => r.status === "pending").slice().reverse();
  const recent = data.unlockRequests.slice().reverse().slice(0, 12);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `arcd-obras-backup-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Backup exportado.");
  };

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHero
        eyebrow="Sistema"
        title="Configurações"
        description="Aparência, dados da empresa, aprovações e calendário."
      />

      <TaskDisclosure enabled={isMobile} summary="Aparência">
        <ThemeSettings />
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Empresa">
      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>Empresa</h3>
        <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-2)" }}>
          <Inp label="Empresa" value={form.companyName} onChange={setField("companyName")} />
          <Inp label="Produto" value={form.productName} onChange={setField("productName")} />
          <CampoCNPJ value={form.cnpj} onChange={setField("cnpj")} onEncontrado={d=>setForm(f=>({...f, companyName: f.companyName||d.razaoSocial||d.nome }))}/>
          <Inp label="Responsável RH" value={form.hrName} onChange={setField("hrName")} />
          <Inp label="E-mail RH" value={form.hrEmail} onChange={setField("hrEmail")} />
          <Inp label="WhatsApp RH (c/ DDI)" value={form.hrPhone} onChange={setField("hrPhone")} placeholder="5581999990000" />
          <Inp label="WhatsApp de Compras (c/ DDI)" value={form.whatsappCompras} onChange={setField("whatsappCompras")} placeholder="5581999990000" />
          <Inp label="E-mail aprovador" value={form.approverEmail} onChange={setField("approverEmail")} />
        </div>
        <div style={{ marginTop: "var(--arcd-space-3)" }}><Btn onClick={saveConfig}><Ic n="check" /> Salvar configurações</Btn></div>
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Integração Gemini">
        <IntegracaoGemini showToast={showToast}/>
      </TaskDisclosure>

      {/* DRE - Alíquotas e tributação */}
      <TaskDisclosure enabled={isMobile} summary="DRE e tributação">
      <div style={{ background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)", padding:"var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", fontWeight:600, color:C.yellow, textTransform:"uppercase", letterSpacing:.5, marginBottom:"var(--arcd-space-1)", fontSize:"var(--arcd-type-body)" }}>DRE - Tributação</h3>
        <p style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)", marginBottom:"var(--arcd-space-3)" }}>Configure as alíquotas para o cálculo automático do DRE da empresa.</p>
        <div style={{ display:"grid", gridTemplateColumns:formGrid(2), gap:"var(--arcd-space-2)" }}>
          <Inp label="ISS (%)" type="number" value={String(form.aliquotaISS||"")} onChange={v=>setField("aliquotaISS")(v)} placeholder="Ex.: 5"/>
          <Inp label="PIS (%)" type="number" value={String(form.aliquotaPIS||"")} onChange={v=>setField("aliquotaPIS")(v)} placeholder="Ex.: 0.65"/>
          <Inp label="COFINS (%)" type="number" value={String(form.aliquotaCOFINS||"")} onChange={v=>setField("aliquotaCOFINS")(v)} placeholder="Ex.: 3"/>
          <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",alignItems:"center"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Simples Nacional: use ISS apenas (alíquota efetiva total)</p>
          </div>
          <Inp label="IR - Alíquota estimada (%)" type="number" value={String(form.aliquotaIR||"")} onChange={v=>setField("aliquotaIR")(v)} placeholder="Ex.: 15"/>
          <Inp label="CSLL - Alíquota estimada (%)" type="number" value={String(form.aliquotaCSLL||"")} onChange={v=>setField("aliquotaCSLL")(v)} placeholder="Ex.: 9"/>
        </div>
        {(Number(form.aliquotaISS||0)+Number(form.aliquotaPIS||0)+Number(form.aliquotaCOFINS||0))>0&&(
          <div style={{marginTop:"var(--arcd-space-2)",background:`${C.yellow}10`,border:`var(--arcd-border-width) solid ${C.yellow}33`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
              Carga sobre faturamento: <strong style={{color:C.yellow}}>{(Number(form.aliquotaISS||0)+Number(form.aliquotaPIS||0)+Number(form.aliquotaCOFINS||0)).toFixed(2)}%</strong>
              {(Number(form.aliquotaIR||0)+Number(form.aliquotaCSLL||0))>0&&<>  Provisão IR+CSLL: <strong style={{color:C.yellow}}>{(Number(form.aliquotaIR||0)+Number(form.aliquotaCSLL||0)).toFixed(1)}%</strong></>}
            </p>
          </div>
        )}
        <div style={{marginTop:"var(--arcd-space-2)"}}><Btn onClick={saveConfig}><Ic n="check"/> Salvar alíquotas</Btn></div>
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary={`Solicitações pendentes · ${pending.length}`}>
      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>Solicitações pendentes</h3>
        {pending.length === 0 && <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Nenhuma solicitação pendente.</p>}
        {pending.map(r => (
          <div key={r.id} style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, borderLeft: `var(--arcd-border-width) solid ${C.yellow}`, padding: "var(--arcd-space-3)", marginBottom: "var(--arcd-space-2)" }}>
            <p style={{ fontWeight:600 }}>{r.obraName}  {fmtDateFull(r.date)}</p>
            <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>{r.employeeName || "Todos / obra"}</p>
            <p style={{ color: "var(--arcd-text-muted)", fontSize: "var(--arcd-type-body)", marginTop: "var(--arcd-space-1)" }}>{r.reason}</p>
            <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-2)" }}>
              <Btn v="success" size="sm" onClick={() => approveRequest(r.id)}><Ic n="unlock" /> Aprovar 30 min</Btn>
              <Btn v="danger" size="sm" onClick={() => rejectRequest(r.id)}><Ic n="x" /> Recusar</Btn>
            </div>
          </div>
        ))}
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Histórico de permissões">
      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>Histórico de permissões</h3>
        {recent.length === 0 && <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Sem solicitações registradas.</p>}
        {recent.map(r => (
          <div key={r.id} style={{ borderBottom: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-2) 0" }}>
            <p style={{ color: r.status === "approved" ? C.green : r.status === "rejected" ? C.red : C.yellow, fontWeight:600, fontSize: "var(--arcd-type-body)" }}>{String(r.status || "pending").toUpperCase()}  {r.obraName}  {fmtDateFull(r.date)}</p>
            <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>{r.employeeName || "Todos / obra"}  {r.reason}</p>
          </div>
        ))}
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Feriados considerados">
      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>Feriados considerados</h3>
          <Sel aria-label="Ano dos feriados" value={String(holidayYear)} onChange={v => setHolidayYear(Number(v))} options={Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 1 + i).map(y => ({ v: String(y), l: String(y) }))} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "var(--arcd-space-1)", marginTop: "var(--arcd-space-2)" }}>
          {holidays.map(h => <Badge key={h} color={C.blue}>{fmtDateFull(h)}</Badge>)}
        </div>
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Backup">
      <div style={{ background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, padding:"var(--arcd-space-3)", borderRadius:"var(--arcd-box-radius)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color:C.yellow, textTransform:"uppercase", marginBottom:"var(--arcd-space-2)", fontSize:"var(--arcd-type-body)", fontWeight:600 }}>Backup</h3>
        <Btn v="ghost" onClick={exportBackup}><Ic n="download"/> Exportar backup JSON</Btn>
      </div>
      </TaskDisclosure>

      {/* Gestão de usuários */}
      <TaskDisclosure enabled={isMobile} summary="Usuários e permissões">
      <div style={{ background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, padding:"var(--arcd-space-3)", borderRadius:"var(--arcd-box-radius)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color:C.yellow, textTransform:"uppercase", marginBottom:"var(--arcd-space-3)", fontSize:"var(--arcd-type-body)", fontWeight:600 }}>Usuários e Permissões</h3>
        <GestaoUsuarios data={data} update={update} showToast={showToast} currentUser={currentUser}/>
      </div>
      </TaskDisclosure>

      {/* Logout */}
      <div style={{ background:"var(--arcd-surface-card)", border:`1.5px solid var(--arcd-border-default)`, padding:"var(--arcd-space-3)", borderRadius:"var(--arcd-box-radius)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"var(--arcd-space-2)" }}>
          <div>
            <p style={{ fontWeight:600, fontSize:"var(--arcd-type-body)", color:"var(--arcd-text-primary)" }}>{currentUser?.nome||"-"}</p>
            <p style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)", marginTop:"var(--arcd-space-half)" }}>{ROLES.find(r=>r.v===currentUser?.role)?.l||"-"}</p>
          </div>
          <Btn v="danger" size="sm" onClick={onLogout}>Sair</Btn>
        </div>
      </div>
    </div>
  );
}


const CentralAdministrador = lazy(() => import("./domains/administracao/components/CentralAdministradorView"));
const AprovacoesPendentesView = lazy(() => import("./domains/aprovacoes/components/AprovacoesPendentesView"));
const EquipeView = lazy(() => import("./domains/rh/components/EquipeView"));
const RescisaoView = lazy(() => import("./domains/rh/components/RescisaoView"));
// EquipeView/RescisaoView extraídas de LegacyApp.jsx em 2026-08-20, mesma
// técnica de extração das telas anteriores.
const IndicadoresView = lazy(() => import("./domains/rh/components/IndicadoresView"));   // 1.1.1.1.1 - além disso a indentação fica ilegível no celular

//  Árvore de etapas
// A numeração (1, 1.1, 1.1.2) NÃO é armazenada: é derivada da posição na
// árvore. Assim, inserir ou remover uma etapa renumera tudo automaticamente,
// sem código de manutenção e sem risco de numeração furada.
//
// Dentro de uma etapa, as sub-etapas são numeradas primeiro e os itens
// diretos continuam a contagem depois delas.
// Motor de cronograma legado: extraído para src/domains/planejamento/
// legacy-engine.js em 2026-08-26 (Onda 2 do raio-X) - mesmo corpo, mesma
// lógica, só para virar importável fora deste arquivo sem mocks de UI.
// Reexportado abaixo para que nada que já importava estes nomes daqui
// (PlanejamentoView.jsx, testes de caracterização) precise mudar.
import {
  orcamentoDaObra, diasCorridos, somaDias,
  montarTarefas, janelaPlano, aplicarRollup,
  desvioAutomatico, desvioTarefaAuto, fundirEvolucao,
} from "./domains/planejamento/legacy-engine.js";
export * from "./domains/planejamento/legacy-engine.js";


import { resumoMedicao } from "./domains/medicoes/evolution-summary.js";
// A tela de Orçamento foi extraída para
// src/domains/orcamentos/components/OrcamentoView.jsx em 2026-08-16 -
// importada como `Orcamento` abaixo, mesmo nome de sempre. O comentário
// sobre a célula editável da planilha (CelulaTexto/BudgetTextCell) foi
// junto - esse componente já vivia em src/domains/orcamentos/BudgetTextCell.jsx.

//
// CAIXA DE OBRA - aportes do cliente + controle de gastos
//

//
// CONCILIAÇÃO BANCÁRIA
//

// Categorias de custo direto de obra (usadas no rateio p/ obra)
export const CATS_OBRA_CONC = reconciliationCategories({}, {direction:"saida",destination:"obra"})
  .map(category => ({v:category.id,l:category.label}));

// A tela de Conciliação foi extraída para
// src/domains/conciliacao/components/ConciliacaoView.jsx em 2026-08-16 -
// importada como `Conciliacao` abaixo, mesmo nome de sempre. Os helpers
// acima (CATS_OBRA_CONC, parseOFX, sugerirRateio, etc.) continuam aqui,
// exportados, porque só ela os usa.


//
// COMPRAS
//
// Um pedido é COMPROMISSO, não despesa - ninguém pagou nada ainda.
// Compras NÃO escreve no DRE. A despesa nasce no extrato, e quem a lança é
// a Conciliação. Se os dois lançassem, o mesmo cimento contaria duas vezes.
//
// O que Compras faz de concreto:
//   - Cotação      → compara fornecedores e prova que você comprou bem
//   - Pedido       → registra o compromisso
//   - Recebimento  → gera a ENTRADA no estoque da obra (o elo físico)
//   - Histórico    → quanto você pagou nesse item, e com quem
//

// Retorna somente as etapas-raiz do orçamento. Compras não deve exigir que o
// operador escolha uma composição detalhada: o vínculo financeiro é sempre
// feito no primeiro nível e continua auditável mesmo quando a planilha muda.
// Movida para src/domains/compras/budget-tracking.js (C3.2); reexportada aqui
// porque telas antigas importam daqui.
export { niveisUmOrcamento };

// Orçado x Comprado, por linha do orçamento.
//
// O "orçado" é o CUSTO da linha (quantidade x preço unitário SINAPI), sem BDI -
// BDI é a sua margem, não entra no que você paga ao fornecedor. Comparar a
// compra contra o preço COM BDI faria todo item parecer barato.
// Orçado × comprometido × recebido por etapa: src/domains/compras/budget-tracking.js (C3.2).
export { calcOrcadoComprado };

// Painel da obra: comprado → recebido → aplicado → pago.
// "Previsto" (do orçamento) fica de fora de propósito: o orçamento é feito de
// SERVIÇOS SINAPI, não de materiais. Cruzar os dois exige a composição de cada
// serviço - que é justamente o que você cadastra no Estoque. Quando houver
// composição para todos os serviços, dá para fechar o previsto também.
// EQUIPAMENTOS - cálculos de receita, custo e lucro.
// Modelo econômico:
//   Receita  = diárias cobradas do cliente no período − descontos concedidos.
//   Custo    = diárias pagas ao dono terceiro (0 se próprio) + manutenção que a
//              empresa banca no período.
//   Lucro    = Receita − Custo.
// Um equipamento próprio tem custoDiaria 0, então todo o valor cobrado (menos
// manutenção) é lucro. Um de terceiro rende só a diferença (spread) + o que a
// empresa não gasta de manutenção.

// Consolida todos os equipamentos num período, separando próprios de terceiros.
// ==============================================================
//  GESTAO DE LOCACAO - grade dia a dia (espelha a grade do ponto)
//  Enquanto o operario tem presenca por dia, o equipamento tem
//  ALOCACAO por dia: em qual obra ele estava. A informacao vem dos
//  contratos de locacao (locacoesEquip) - a grade nao duplica dado,
//  ela LE os contratos e mostra dia a dia. Dia sem contrato = ocioso,
//  que e o que interessa ver: equipamento parado e receita perdida.
// ==============================================================


// ===========================================================================
// CURVA DE NECESSIDADE DE MATERIAIS + COMPARAÇÃO DE PREÇOS + PESQUISA ABC
// ---------------------------------------------------------------------------
// Cruza planejamento (quando cada serviço começa) com orçamento (o que cada
// serviço consome) para dizer QUANDO comprar CADA material. Depois compara o
// preço da base (SINAPI/ORSE) com as cotações reais de fornecedor, classifica
// os materiais em curva ABC por valor, e sinaliza quando é hora de refazer a
// pesquisa de preço (A: 1 mês, B: 2 meses, C: 3 meses).
// ===========================================================================

// Antecedência de compra por classe: material A vale a pena comprar com mais
// folga (impacta mais o caixa e a obra); C pode ser mais em cima da hora.
const ANTECEDENCIA_DIAS = { A: 21, B: 14, C: 7 };
// Periodicidade da pesquisa de preço por classe, em dias.
const PERIODO_PESQUISA_DIAS = { A: 30, B: 60, C: 90 };

const diasEntreSinal = (a, b) => {
  if (!a || !b) return null;
  return Math.floor((new Date(b+"T00:00:00") - new Date(a+"T00:00:00")) / 86400000);
};

const calcCurvaMateriais = (data, hojeIso) => {
  const hoje = hojeIso || today();
  // 1. Junta a demanda de material de todas as obras com plano + orçamento.
  //    Agrega por código (o mesmo material em obras/etapas diferentes soma).
  const mat = new Map(); // codigo -> agregado
  const pendencias = [];
  (data.obras||[]).forEach(obra => {
    const plano = (data.planos||[]).find(p => p.obraId === obra.id);
    const orc   = orcamentoDaObra(data, obra.id);
    const itens = (orc?.itens||[]).filter(it=>it.tipo!=="titulo"&&it.codigo&&Number(it.quantidade||0)>0);
    if(!orc||!itens.length||!plano){
      const podePlanejar=Boolean(plano||getPlanningBudget(data,obra.id).budget);
      pendencias.push({obra,orcamento:!orc?"Sem orçamento de controle disponível":!itens.length?"Orçamento sem itens com código e quantidade":"",
        planejamento:!plano?"Sem planejamento da obra":"",podePlanejar});
    }
    if (!plano || !orc) return;
    // data de início por etapa (a tarefa que cobre aquela etapa)
    const inicioEtapa = {};
    (plano.tarefas||[]).forEach(t => { if (t.etapaId && t.inicio) {
      if (!inicioEtapa[t.etapaId] || t.inicio < inicioEtapa[t.etapaId]) inicioEtapa[t.etapaId] = t.inicio;
    }});
    const semData=itens.filter(it=>!inicioEtapa[it.etapaId]).length;
    if(semData)pendencias.push({obra,podePlanejar:true,planejamento:`${contar(semData,"item sem etapa com data no planejamento","itens sem etapa com data no planejamento")}`});
    itens.forEach(it => {
      const qtd = Number(it.quantidade||0);
      const valor = qtd * Number(it.precoUnit||0);
      const inicio = inicioEtapa[it.etapaId] || "";       // quando a etapa começa
      const cod = it.codigo;
      const reg = mat.get(cod) || {
        codigo: cod, descricao: it.descricao, unidade: it.unidade, fonte: it.fonte,
        quantidade: 0, valor: 0, precoBase: Number(it.precoUnit||0),
        inicioMaisCedo: "", obras: new Set(),
      };
      reg.quantidade += qtd;
      reg.valor += valor;
      reg.obras.add(obra.name || obra.id);
      if (inicio && (!reg.inicioMaisCedo || inicio < reg.inicioMaisCedo)) reg.inicioMaisCedo = inicio;
      mat.set(cod, reg);
    });
  });

  let linhas = Array.from(mat.values()).map(r => ({ ...r, obras: Array.from(r.obras) }));
  if (!linhas.length) return { linhas: [], totalValor: 0, alertasPesquisa: [], pendencias };

  // 2. Curva ABC por valor (Pareto): A até 80% acumulado, B até 95%, C o resto.
  linhas.sort((a,b) => b.valor - a.valor);
  const totalValor = linhas.reduce((s,l)=>s+l.valor, 0);
  let acum = 0;
  // Mesma regra do motor de Suprimentos (classifyAbc): a classe vem do
  // acumulado ANTES do item, então o item que cruza o limite continua na classe de cima.
  linhas.forEach(l => {
    const antes = totalValor ? acum/totalValor*100 : 0;
    acum += l.valor;
    l.classe = antes < 80 ? "A" : antes < 95 ? "B" : "C";
  });

  // 3. Data-alvo de compra = início da etapa − antecedência da classe.
  //    Status: atrasado (já passou), urgente (<=7 dias), próximo (<=30), ok.
  linhas.forEach(l => {
    l.dataCompra = l.inicioMaisCedo ? somaDias(l.inicioMaisCedo, -ANTECEDENCIA_DIAS[l.classe]) : "";
    const d = l.dataCompra ? diasEntreSinal(hoje, l.dataCompra) : null;
    l.diasAteComprar = d;
    l.statusCompra = d === null ? "sem_data" : d < 0 ? "atrasado" : d <= 7 ? "urgente" : d <= 30 ? "proximo" : "ok";
  });

  // 4. Comparação de preços: base vs. melhor cotação de fornecedor.
  const cots = data.cotacoesMaterial || [];
  linhas.forEach(l => {
    const doItem = cots.filter(c => c.codigo === l.codigo && c.preco > 0);
    l.cotacoes = doItem.slice().sort((a,b)=>(b.data||"").localeCompare(a.data||""));
    if (doItem.length) {
      // Melhor preço (menor) e a cotação mais recente.
      const melhor = doItem.reduce((m,c)=> c.preco < m.preco ? c : m, doItem[0]);
      const recente = l.cotacoes[0];
      l.melhorCotacao = melhor;
      l.ultimaCotacao = recente;
      l.economiaVsBase = l.precoBase > 0 ? (l.precoBase - melhor.preco) : 0;   // + = fornecedor mais barato que a base
      l.economiaPct = l.precoBase > 0 ? (l.precoBase - melhor.preco)/l.precoBase*100 : 0;
      l.ultimaPesquisa = recente.data || "";
    } else {
      l.melhorCotacao = null; l.ultimaCotacao = null;
      l.economiaVsBase = 0; l.economiaPct = 0; l.ultimaPesquisa = "";
    }
    // 5. Alerta de pesquisa por classe (A:30d, B:60d, C:90d).
    const periodo = PERIODO_PESQUISA_DIAS[l.classe];
    if (!l.ultimaPesquisa) {
      l.pesquisaVencida = true; l.diasDesdePesquisa = null;
    } else {
      const dd = diasEntreSinal(l.ultimaPesquisa, hoje);
      l.diasDesdePesquisa = dd;
      l.pesquisaVencida = dd !== null && dd >= periodo;
    }
    l.periodoPesquisa = periodo;
  });

  const alertasPesquisa = linhas.filter(l => l.pesquisaVencida);
  return { linhas, totalValor, alertasPesquisa, pendencias };
};

// obraIds aceita um único id (string) ou uma lista de ids (visão "todas as
// obras"): normalizamos para array e filtramos por inclusão nos dois casos.
export const calcCompras = (data, obraIds) => {
  const ids = Array.isArray(obraIds) ? obraIds : [obraIds];
  const peds = (data.pedidos||[]).filter(p => ids.includes(p.obraId) && p.status !== "cancelado");
  // Rascunho ainda não é compra: fora do comprado, do recebido e do pago.
  const vivos = peds.filter(pedidoVivo);
  const comprado = vivos.reduce((s,p) => s + totalPedido(p), 0);
  const recebido = vivos.reduce((s,p) => s + recebidoPedido(p), 0);
  const pagamentos=peds.flatMap(p=>(p.pagamentos||[]));
  const clienteDireto = pagamentos.filter(pg=>pg.origem==="cliente_direto").reduce((s,pg)=>s+Number(pg.valor||0),0);
  const caixaObra = pagamentos.filter(pg=>pg.origem==="caixa_obra").reduce((s,pg)=>s+Number(pg.valor||0),0);
  const empresa = pagamentos.filter(pg=>pg.origem==="empresa").reduce((s,pg)=>s+Number(pg.valor||0),0);

  const aplicado = (data.movEstoque||[])
    .filter(m => ids.includes(m.obraId) && m.tipo === "consumo")
    .reduce((s,m) => s + Number(m.qtd||0) * Number(m.valorUnit||0), 0);

  const pago=vivos.reduce((s,p)=>s+Math.min(totalPedido(p),totalPagoPedido(p)),0);
  const naoConciliado=pagamentos.filter(pg=>!pg.conciliado).reduce((s,pg)=>s+Number(pg.valor||0),0);

  return {
    comprado, recebido, aplicado, pago, clienteDireto, caixaObra, empresa, naoConciliado,
    aPagar:Math.max(0,comprado-pago),
    aReceber: comprado - recebido,
    emEstoque: recebido - aplicado,
  };
};

// Nomeado CotacoesMaterial (não mais "Suprimentos") para não colidir com o
// grupo de menu "Suprimentos" (que já agrupa Compras+Estoque) nem com o
// motor de marcos/curva ABC em src/domains/suprimentos - três coisas
// diferentes que disputavam o mesmo nome (raio-X de 25/08/2026).
function CotacoesMaterial({ data, update, showToast, onTab, currentUser }) {
  const { formGrid } = useBreakpoint();
  const {navigate}=useWorkflow();
  const [aba, setAba] = useState("curva");   // curva | precos | alertas
  const [busca, setBusca] = useState("");
  const [filtroClasse, setFiltroClasse] = useState("todas");
  const [cotModal, setCotModal] = useState(null);   // {codigo, descricao, unidade}

  const curva = useMemo(() => calcCurvaMateriais(data, today()),
    [data.obras, data.planos, data.orcamentos, data.cotacoesMaterial]);

  const fornecedores = data.fornecedores || [];
  const fornName = id => fornecedores.find(f=>f.id===id)?.nome || "";

  const STAT = {
    atrasado:{l:"Atrasado", c:C.red},
    urgente: {l:"Urgente",  c:C.orange},
    proximo: {l:"Próximo",  c:C.yellowD},
    ok:      {l:"No prazo", c:C.green},
    sem_data:{l:"Sem data", c:C.muted},
  };
  const CLASSE_COR = { A:C.red, B:C.orange, C:C.blue };

  const linhasFiltradas = curva.linhas
    .filter(l => filtroClasse==="todas" || l.classe===filtroClasse)
    .filter(l => [l.codigo,l.descricao].join(" ").toLowerCase().includes(busca.toLowerCase()));

  // Ordena a curva por urgência de compra (atrasado > urgente > ...), depois classe.
  const ordemStatus = { atrasado:0, urgente:1, proximo:2, ok:3, sem_data:4 };
  const linhasCurva = [...linhasFiltradas].sort((a,b) =>
    (ordemStatus[a.statusCompra]-ordemStatus[b.statusCompra]) ||
    (a.classe.localeCompare(b.classe)));

  // Salvar uma cotação de fornecedor.
  const salvarCotacao = (f) => {
    if(!f.fornecedorId && !f.fornecedorNome){ showToast("Escolha o fornecedor.","error"); return; }
    if(!(Number(f.preco)>0)){ showToast("Informe o preço.","error"); return; }
    const nova = {
      id: uid(), codigo: f.codigo, descricao: f.descricao, unidade: f.unidade||"UN",
      fornecedorId: f.fornecedorId||"", fornecedorNome: f.fornecedorId ? fornName(f.fornecedorId) : (f.fornecedorNome||""),
      preco: Number(f.preco), data: f.data||today(), obs: f.obs||"",
    };
    update({ ...data, cotacoesMaterial: [...(data.cotacoesMaterial||[]), nova] });
    setCotModal(null);
    showToast("Cotação registrada.");
  };

  const totalAtrasado = curva.linhas.filter(l=>l.statusCompra==="atrasado").length;
  const totalUrgente  = curva.linhas.filter(l=>l.statusCompra==="urgente").length;
  const economiaPotencial = curva.linhas.reduce((s,l)=> s + (l.economiaVsBase>0 ? l.economiaVsBase*l.quantidade : 0), 0);

  // Cotacao em massa dos itens atrasados/urgentes da carteira.
  const [cotWppS, setCotWppS] = useState(false);
  const itensUrgentes = curva.linhas
    .filter(l => l.statusCompra === "atrasado" || l.statusCompra === "urgente")
    .slice(0, 20)
    .map(l => ({ descricao: l.descricao, qtd: Number(l.quantidade.toFixed(2)), unidade: l.unidade || "" }));

  return (
    <div className="anim" style={{ display:"flex", flexDirection:"column", gap:"var(--arcd-space-3)" }}>
      <PageHero
        eyebrow="Compras"
        title="Curva de compra e preços"
        description={`${curva.linhas.length} materiais na carteira de obras · ${curva.alertasPesquisa.length} a pesquisar`}
        actions={itensUrgentes.length>0&&<Btn size="sm" v="warning" onClick={()=>setCotWppS(true)}><Ic n="cart"/> Cotar urgentes ({itensUrgentes.length})</Btn>}
      />
      {cotWppS&&<ModalCotacaoWhatsApp titulo={`Cotação · ${itensUrgentes.length} item(ns) urgentes da carteira`}
        itens={itensUrgentes} fornecedores={fornecedores} pedidos={data.pedidos} materiais={data.materiais} data={data}
        onClose={()=>setCotWppS(false)}/>}

      {curva.linhas.length===0&&<EmptyState title="Nenhum material na curva" description="Confira a origem do orçamento e as datas do planejamento de cada obra."/>}
      {curva.pendencias.length>0&&<TaskDisclosure summary="Vínculos do orçamento e planejamento por obra" defaultOpen={curva.linhas.length===0}>
        <ul className="grid gap-3">{curva.pendencias.map(({obra,orcamento,planejamento,podePlanejar})=><li key={obra.id}>
          <strong>{obra.name||obra.id}</strong>
          <p>{[orcamento,planejamento].filter(Boolean).join(" · ")}</p>
          {!podePlanejar&&<p>Prepare o orçamento da obra para começar o planejamento.</p>}
          <div className="flex flex-wrap gap-2">
            {orcamento&&navigate&&podeAcessarAba(currentUser,"orc")&&<StandardButton variant="outline" onClick={()=>navigate("orc",{obraId:obra.id},{action:"review-supply-origin"})}>Abrir Orçamento</StandardButton>}
            {planejamento&&podePlanejar&&navigate&&podeAcessarAba(currentUser,"plan")&&<StandardButton variant="outline" onClick={()=>navigate("plan",{obraId:obra.id})}>Abrir Planejamento</StandardButton>}
          </div>
        </li>)}</ul>
      </TaskDisclosure>}

      {curva.linhas.length>0&&<>
      {/* KPIs rápidos */}
      <div style={{ display:"grid", gridTemplateColumns:formGrid(2), gap:"var(--arcd-space-2)" }}>
        <MiniKpi label="Comprar já (atrasado)" value={totalAtrasado} cor={totalAtrasado?C.red:C.muted}/>
        <MiniKpi label="Comprar em breve" value={totalUrgente} cor={totalUrgente?C.orange:C.muted}/>
        <MiniKpi label="A pesquisar preço" value={curva.alertasPesquisa.length} cor={curva.alertasPesquisa.length?C.orange:C.green}/>
        <MiniKpi label="Economia potencial" value={fmtCompact(economiaPotencial)} cor={C.green}/>
      </div>

      {/* Abas */}
      <TabRow tabs={[["curva","Curva de necessidade"],["precos","Comparação de preços"],["alertas","Pesquisa de preço"]]} active={aba} onChange={setAba}/>

      {/* filtros comuns */}
      <div style={{ display:"flex", gap:"var(--arcd-space-2)", flexWrap:"wrap", alignItems:"center" }}>
        <div style={{ flex:1, minWidth:160 }}><Inp label="" value={busca} onChange={setBusca} placeholder="Buscar material ou código..."/></div>
        <div style={{ display:"flex", gap:"var(--arcd-space-1)" }}>
          {["todas","A","B","C"].map(cl=>(
            <button key={cl} onClick={()=>setFiltroClasse(cl)} style={{
              border:`var(--arcd-border-width) solid ${filtroClasse===cl?(CLASSE_COR[cl]||C.text):C.border}`,
              background: filtroClasse===cl?`${CLASSE_COR[cl]||C.text}12`:"transparent",
              color: filtroClasse===cl?(CLASSE_COR[cl]||C.text):"var(--arcd-text-secondary)",
              borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-1) var(--arcd-space-3)", fontSize:"var(--arcd-type-control)", fontWeight:600, cursor:"pointer" }}>
              {cl==="todas"?"Todas":`Classe ${cl}`}
            </button>
          ))}
        </div>
      </div>

      </>}

      {/* ---------- CURVA DE NECESSIDADE ---------- */}
      {aba==="curva" && curva.linhas.length>0 && (
        <div style={{ overflow:"auto", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)", background:"var(--arcd-surface-card)" }}>
          <table className="arcd-data-table__table" style={{ width:"100%", borderCollapse:"collapse", minWidth:680 }}>
            <thead><tr style={{ borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)` }}>
              {["Material","Classe","Qtd","Comprar até","Situação","Obra(s)"].map((h,i)=>(
                <th key={h} style={{ textAlign:i===2?"right":"left", padding:"var(--arcd-space-2) var(--arcd-space-2)", color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", fontWeight:600, textTransform:"uppercase", whiteSpace:"nowrap" }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {linhasCurva.map(l=>{
                const st = STAT[l.statusCompra];
                return (
                  <tr key={l.codigo} style={{ borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)` }}>
                    <td style={{ padding:"var(--arcd-space-2) var(--arcd-space-2)" }}>
                      <div style={{ fontWeight:600, color:"var(--arcd-text-primary)" }}>{l.descricao}</div>
                      <div style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>{l.fonte} {l.codigo}</div>
                    </td>
                    <td style={{ padding:"var(--arcd-space-2) var(--arcd-space-2)" }}>
                      <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, color:CLASSE_COR[l.classe], background:`${CLASSE_COR[l.classe]}14`, padding:"var(--arcd-space-half) var(--arcd-space-2)", borderRadius:"var(--arcd-radius-pill)" }}>{l.classe}</span>
                    </td>
                    <td style={{ padding:"var(--arcd-space-2) var(--arcd-space-2)", textAlign:"right", color:"var(--arcd-text-primary)", whiteSpace:"nowrap" }}>{l.quantidade.toLocaleString("pt-BR")} {l.unidade}</td>
                    <td style={{ padding:"var(--arcd-space-2) var(--arcd-space-2)", whiteSpace:"nowrap" }}>
                      {l.dataCompra ? <span style={{ color:st.c, fontWeight:600 }}>{fmtDate(l.dataCompra)}</span> : <span style={{ color:"var(--arcd-text-secondary)" }}>—</span>}
                      {l.diasAteComprar!==null && <div style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>{l.diasAteComprar<0?`${-l.diasAteComprar}d atrás`:`em ${l.diasAteComprar}d`}</div>}
                    </td>
                    <td style={{ padding:"var(--arcd-space-2) var(--arcd-space-2)" }}>
                      <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, color:st.c }}>{st.l}</span>
                    </td>
                    <td style={{ padding:"var(--arcd-space-2) var(--arcd-space-2)", fontSize:"var(--arcd-type-table)", color:"var(--arcd-text-secondary)", maxWidth:130, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{l.obras.join(", ")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ---------- COMPARAÇÃO DE PREÇOS ---------- */}
      {aba==="precos" && curva.linhas.length>0 && (
        <div style={{ display:"flex", flexDirection:"column", gap:"var(--arcd-space-2)" }}>
          {linhasFiltradas.map(l=>{
            const temCot = !!l.melhorCotacao;
            const maisBarato = l.economiaVsBase > 0;
            return (
              <div key={l.codigo} style={{ background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)", padding:"var(--arcd-space-3) var(--arcd-space-3)" }}>
                <div style={{ display:"flex", justifyContent:"space-between", gap:"var(--arcd-space-2)", marginBottom:"var(--arcd-space-2)", flexWrap:"wrap" }}>
                  <div style={{ minWidth:0 }}>
                    <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, color:CLASSE_COR[l.classe], background:`${CLASSE_COR[l.classe]}14`, padding:"1px var(--arcd-space-1)", borderRadius:"var(--arcd-radius-pill)", marginRight:"var(--arcd-space-1)" }}>{l.classe}</span>
                    <b style={{ fontSize:"var(--arcd-type-body)", color:"var(--arcd-text-primary)" }}>{l.descricao}</b>
                    <div style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)", marginTop:1 }}>{l.fonte} {l.codigo} · {l.unidade}</div>
                  </div>
                  <Btn size="sm" v="ghost" onClick={()=>setCotModal({ codigo:l.codigo, descricao:l.descricao, unidade:l.unidade, fornecedorId:"", fornecedorNome:"", preco:"", data:today(), obs:"" })}>
                    <Ic n="plus"/> Cotação
                  </Btn>
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:"var(--arcd-space-2)" }}>
                  <div>
                    <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)", textTransform:"uppercase", letterSpacing:.4 }}>Base ({l.fonte})</p>
                    <p style={{ fontSize:"var(--arcd-type-body)", fontWeight:600, color:"var(--arcd-text-primary)" }}>{fmt(l.precoBase)}</p>
                  </div>
                  <div>
                    <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)", textTransform:"uppercase", letterSpacing:.4 }}>Melhor fornecedor</p>
                    {temCot
                      ? <><p style={{ fontSize:"var(--arcd-type-body)", fontWeight:600, color:maisBarato?C.green:C.red }}>{fmt(l.melhorCotacao.preco)}</p>
                          <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>{l.melhorCotacao.fornecedorNome} · {fmtDate(l.melhorCotacao.data)}</p></>
                      : <p style={{ fontSize:"var(--arcd-type-body)", color:"var(--arcd-text-secondary)", marginTop:"var(--arcd-space-half)" }}>Sem cotação</p>}
                  </div>
                  <div>
                    <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)", textTransform:"uppercase", letterSpacing:.4 }}>Diferença</p>
                    {temCot
                      ? <p style={{ fontSize:"var(--arcd-type-body)", fontWeight:600, color:maisBarato?C.green:C.red }}>
                          {maisBarato?"−":"+"}{fmt(Math.abs(l.economiaVsBase))}
                          <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600 }}> ({Math.abs(l.economiaPct).toFixed(0)}%)</span>
                        </p>
                      : <p style={{ fontSize:"var(--arcd-type-body)", color:"var(--arcd-text-secondary)", marginTop:"var(--arcd-space-half)" }}>—</p>}
                  </div>
                </div>
                {/* Sugestão de fornecedor */}
                {temCot && (
                  <div style={{ marginTop:"var(--arcd-space-2)", paddingTop:"var(--arcd-space-2)", borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`, display:"flex", alignItems:"center", gap:"var(--arcd-space-2)" }}>
                    <Ic n="check" s={13} color={C.green}/>
                    <span style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-primary)" }}>
                      Sugestão: <b>{l.melhorCotacao.fornecedorNome}</b> a {fmt(l.melhorCotacao.preco)}/{l.unidade}
                      {maisBarato && <span style={{ color:C.green }}> — economia de {fmt(l.economiaVsBase*l.quantidade)} no total</span>}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ---------- PESQUISA DE PREÇO (ALERTAS ABC) ---------- */}
      {aba==="alertas" && curva.linhas.length>0 && (
        <div style={{ display:"flex", flexDirection:"column", gap:"var(--arcd-space-2)" }}>
          <div style={{ background:`${C.blue}0C`, border:`var(--arcd-border-width) solid ${C.blue}33`, borderRadius:"var(--arcd-box-radius)", padding:"var(--arcd-space-2) var(--arcd-space-3)", fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-muted)", lineHeight:1.5 }}>
            Regra de pesquisa por curva ABC: <b style={{color:CLASSE_COR.A}}>classe A</b> a cada 1 mês, <b style={{color:CLASSE_COR.B}}>classe B</b> a cada 2 meses, <b style={{color:CLASSE_COR.C}}>classe C</b> a cada 3 meses. Itens abaixo estão com pesquisa vencida.
          </div>
          {curva.alertasPesquisa.filter(l=>filtroClasse==="todas"||l.classe===filtroClasse).length===0
            ? <div style={{ padding:"var(--arcd-space-5)", textAlign:"center", color:C.green, fontSize:"var(--arcd-type-body)" }}><Ic n="check" s={14} color={C.green}/> Nenhuma pesquisa vencida. Preços em dia.</div>
            : curva.alertasPesquisa.filter(l=>filtroClasse==="todas"||l.classe===filtroClasse).map(l=>(
              <div key={l.codigo} style={{ background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderLeft:`var(--arcd-border-width) solid ${CLASSE_COR[l.classe]}`, borderRadius:"var(--arcd-box-radius)", padding:"var(--arcd-space-2) var(--arcd-space-3)", display:"flex", justifyContent:"space-between", gap:"var(--arcd-space-2)", alignItems:"center", flexWrap:"wrap" }}>
                <div style={{ minWidth:0 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:"var(--arcd-space-1)" }}>
                    <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, color:CLASSE_COR[l.classe], background:`${CLASSE_COR[l.classe]}14`, padding:"1px var(--arcd-space-1)", borderRadius:"var(--arcd-radius-pill)" }}>{l.classe}</span>
                    <b style={{ fontSize:"var(--arcd-type-body)", color:"var(--arcd-text-primary)" }}>{l.descricao}</b>
                  </div>
                  <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)", marginTop:"var(--arcd-space-half)" }}>
                    {l.ultimaPesquisa
                      ? `Última pesquisa há ${l.diasDesdePesquisa} dias (limite ${l.periodoPesquisa}d)`
                      : "Nunca pesquisado"}
                    {" · "}{l.fonte} {l.codigo}
                  </p>
                </div>
                <Btn size="sm" onClick={()=>setCotModal({ codigo:l.codigo, descricao:l.descricao, unidade:l.unidade, fornecedorId:"", fornecedorNome:"", preco:"", data:today(), obs:"" })}>
                  Pesquisar preço
                </Btn>
              </div>
            ))}
        </div>
      )}

      {/* Modal de cotação */}
      {cotModal && (
        <Modal title="Registrar cotação de preço" onClose={()=>setCotModal(null)}>
          <div style={{ display:"flex", flexDirection:"column", gap:"var(--arcd-space-2)" }}>
            <div style={{ background:"var(--arcd-surface-card)", borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-2) var(--arcd-space-2)" }}>
              <p style={{ fontSize:"var(--arcd-type-body)", fontWeight:600, color:"var(--arcd-text-primary)" }}>{cotModal.descricao}</p>
              <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>{cotModal.codigo} · {cotModal.unidade}</p>
            </div>
            <Sel label="Fornecedor" value={cotModal.fornecedorId} onChange={v=>setCotModal(f=>({...f,fornecedorId:v}))}
              options={[{v:"",l:"— escolher / digitar abaixo —"}, ...fornecedores.map(f=>({v:f.id,l:f.nome}))]}/>
            {!cotModal.fornecedorId && (
              <Inp label="Ou nome do fornecedor" value={cotModal.fornecedorNome} onChange={v=>setCotModal(f=>({...f,fornecedorNome:v}))} placeholder="Depósito X"/>
            )}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"var(--arcd-space-2)" }}>
              <Inp label="Preço unitário (R$) *" type="number" value={cotModal.preco} onChange={v=>setCotModal(f=>({...f,preco:v}))}/>
              <Inp label="Data" type="date" value={cotModal.data} onChange={v=>setCotModal(f=>({...f,data:v}))}/>
            </div>
            <Inp label="Observação" value={cotModal.obs} onChange={v=>setCotModal(f=>({...f,obs:v}))} placeholder="Prazo de entrega, condição..."/>
            <Btn full onClick={()=>salvarCotacao(cotModal)}><Ic n="check"/> Salvar cotação</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

const limitarNotaFornecedor=n=>Math.max(0,Math.min(100,Math.round(Number(n)||0)));
const textoFreteFornecedor=valor=>String(valor||"").toLowerCase();
const supplierPeriods=[{v:"6",l:"Últimos 6 meses"},{v:"12",l:"Últimos 12 meses"},{v:"24",l:"Últimos 24 meses"},{v:"todos",l:"Todo o histórico"}];
const supplierOrdersLabel=count=>contar(count,"pedido","pedidos");

function RankingFornecedores({data,showToast,currentUser,dispatchCommand}){
  const {isDesktop,isMobile}=useBreakpoint();
  const {navigate}=useWorkflow();
  const [busca,setBusca]=useWorkspaceState("fornecedores","search","");
  const [obraFiltro,setObraId]=useWorkspaceState("fornecedores","work","");
  const [periodo,setPeriodo]=useWorkspaceState("fornecedores","period","12");
  const [selecionadoId,setSelecionadoId]=useState("");
  const [fornModal,setFornModal]=useState(null);
  const fornecedores=data.fornecedores||[];
  const cotacoes=data.cotacoes||[];
  const pedidos=data.pedidos||[];
  const notas=data.notasFiscais||[];
  const obraId=currentUser?.obraId||obraFiltro;
  const obras=(data.obras||[]).filter(work=>!currentUser?.obraId||work.id===currentUser.obraId);
  const nomeObra=id=>obras.find(work=>work.id===id)?.name;
  const periodoLabel=supplierPeriods.find(option=>option.v===periodo)?.l||supplierPeriods[1].l;
  const inicio=useMemo(()=>{
    if(periodo==="todos")return "";
    const d=new Date();d.setMonth(d.getMonth()-Number(periodo||12));
    return d.toISOString().slice(0,10);
  },[periodo]);
  const amostrasCotacao=useMemo(()=>supplierQuoteSamples(cotacoes.filter(c=>!c.deletedAt&&
    (!obraId||c.obraId===obraId)&&(!inicio||String(c.data||c.criadoEm||"")>=inicio))),[cotacoes,obraId,inicio]);

  const ranking=useMemo(()=>fornecedores.filter(f=>f.ativo!==false).map(f=>{
    const amostras=amostrasCotacao.filter(p=>p.fornecedorId===f.id);
    const propostas=[...new Map(amostras.map(p=>[JSON.stringify([p.cotacao.id,p.id]),p])).values()];
    const pedidosF=pedidos.filter(p=>!p.deletedAt&&p.fornecedorId===f.id&&(!obraId||p.obraId===obraId)&&(!inicio||String(p.data||p.criadoEm||"")>=inicio));
    const fontesPedidos=supplierOrderEvidence(pedidosF,amostras);
    const docsFrete=notas.filter(n=>n.fornecedorId===f.id&&["frete","cte"].includes(String(n.tipo||"").toLowerCase())&&(!obraId||n.obraId===obraId)&&(!inicio||String(n.emissao||"")>=inicio));
    const notasPreco=amostras.map(p=>limitarNotaFornecedor((p.menorPreco/p.preco)*100));
    const preco=notasPreco.length?Math.round(notasPreco.reduce((a,b)=>a+b,0)/notasPreco.length):null;
    const vitorias=new Set(amostras.filter(p=>p.vitoria).map(p=>JSON.stringify([p.cotacao.id,p.id]))).size;

    const fretes=[];
    propostas.forEach(p=>{
      const valor=Number(p.valorFrete??p.freteValor??(typeof p.frete==="number"?p.frete:NaN));
      if(Number.isFinite(valor))fretes.push(valor<=0?100:limitarNotaFornecedor(85-Math.min(60,valor/10)));
      else {
        const t=textoFreteFornecedor(`${p.frete||""} ${p.obs||""}`);
        if(/frete (gr[aá]tis|incluso)|\bcif\b|sem custo de frete/.test(t))fretes.push(100);
        else if(/\bfob\b|frete (por conta|cobrado|separado)/.test(t))fretes.push(45);
      }
    });
    pedidosF.forEach(p=>{
      const valor=Number(p.valorFrete??p.freteValor??(typeof p.frete==="number"?p.frete:NaN));
      if(Number.isFinite(valor))fretes.push(valor<=0?100:limitarNotaFornecedor(85-Math.min(60,valor/10)));
      else {
        const t=textoFreteFornecedor(`${p.frete||""} ${p.obs||p.observacao||""}`);
        if(/frete (gr[aá]tis|incluso)|\bcif\b|sem custo de frete/.test(t))fretes.push(100);
        else if(/\bfob\b|frete (por conta|cobrado|separado)/.test(t))fretes.push(45);
      }
    });
    docsFrete.forEach(n=>{
      const pedido=pedidosF.find(p=>p.id===n.pedidoId);
      const base=pedido?Number(totalPedido(pedido)||0):0;
      const custo=Number(n.valorLiquido||n.valorBruto||0);
      fretes.push(base>0?limitarNotaFornecedor(100-(custo/base)*250):65);
    });
    const frete=fretes.length?Math.round(fretes.reduce((a,b)=>a+b,0)/fretes.length):null;

    const prazosPrometidos=propostas.filter(p=>p.prazo>0&&p.menorPrazo>0).map(p=>limitarNotaFornecedor((p.menorPrazo/p.prazo)*100));
    // C2.2: pontualidade por remessa do item, já recebida (a data do item vale).
    const entregas=fontesPedidos.flatMap(p=>p.deliveries)
      .map(e=>limitarNotaFornecedor(e.atraso<=0?100:100-e.atraso*8));
    const notasPrazo=[...entregas,...prazosPrometidos];
    const prazo=notasPrazo.length?Math.round(notasPrazo.reduce((a,b)=>a+b,0)/notasPrazo.length):null;
    const noPrazo=entregas.filter(n=>n===100).length;

    const qualidades=[];
    pedidosF.forEach(p=>{
      const comprado=(p.itens||[]).reduce((s,i)=>s+Number(i.qtd||0),0);
      const recebido=(p.itens||[]).reduce((s,i)=>s+Number(i.qtdRecebida||(i.recebimentos||[]).reduce((a,r)=>a+Number(r.qtd||0),0)),0);
      if(comprado>0&&(recebido>0||["recebido","finalizado","concluido"].includes(String(p.status||"").toLowerCase()))){
        // Conta notas com divergência (não cada linha): a C3.1 grava uma divergência por item do XML.
        const divergencias=notas.filter(n=>n.pedidoId===p.id&&(n.divergencias||[]).length).length;
        qualidades.push(limitarNotaFornecedor(Math.min(100,(recebido/comprado)*100)-divergencias*12));
      }
    });
    const qualidade=qualidades.length?Math.round(qualidades.reduce((a,b)=>a+b,0)/qualidades.length):null;
    const metricas=[["preco",preco,35],["frete",frete,15],["prazo",prazo,25],["qualidade",qualidade,25]];
    const disponiveis=metricas.filter(([,valor])=>valor!==null);
    const peso=disponiveis.reduce((s,[,,p])=>s+p,0);
    const geral=peso?Math.round(disponiveis.reduce((s,[,valor,p])=>s+valor*p,0)/peso):null;
    const evidencias=propostas.length+pedidosF.length+docsFrete.length;
    const confianca=limitarNotaFornecedor((disponiveis.length/4)*55+Math.min(45,evidencias*6));
    const valorComprado=pedidosF.reduce((s,p)=>s+Number(totalPedido(p)||0),0);
    return {fornecedor:f,geral,preco,frete,prazo,qualidade,confianca,evidencias,propostas,pedidos:pedidosF,fontesPedidos,
      vitorias,noPrazo,entregas:entregas.length,valorComprado,docsFrete:docsFrete.length};
  }).sort((a,b)=>(b.geral??-1)-(a.geral??-1)||b.confianca-a.confianca),[fornecedores,amostrasCotacao,pedidos,notas,obraId,inicio]);

  const termo=busca.trim().toLowerCase();
  const lista=ranking.filter(r=>!termo||`${r.fornecedor.nome} ${r.fornecedor.cnpj||""} ${(r.fornecedor.categorias||[]).join(" ")}`.toLowerCase().includes(termo));
  const suppliersPage=useRecordPage('fornecedores',lista,JSON.stringify([busca,obraId,periodo]));
  const selecionado=ranking.find(r=>r.fornecedor.id===selecionadoId);
  const avaliados=ranking.filter(r=>r.geral!==null);
  const entregasTotal=ranking.reduce((s,r)=>s+r.entregas,0);
  const noPrazoTotal=ranking.reduce((s,r)=>s+r.noPrazo,0);
  const novoFornecedor=()=>({id:"",nome:"",razaoSocial:"",nomeFantasia:"",cnpj:"",contato:"",telefone:"",email:"",categorias:[],cep:"",endereco:"",numero:"",complemento:"",bairro:"",cidade:"",uf:"",obs:"",ativo:true});
  const salvarForn=async f=>{
    if(!String(f.nome||"").trim()){showToast("Informe o nome do fornecedor.","error");return;}
    const salvo={...f,id:f.id||uid(),nome:f.nome.trim(),categorias:Array.isArray(f.categorias)?f.categorias:[],ativo:f.ativo!==false};
    delete salvo.ramosSugeridos;
    if(!dispatchCommand){showToast("O cadastro seguro do fornecedor exige conexão com o servidor.","error");return;}
    const result=await dispatchCommand(atual=>{const vigente=(atual.fornecedores||[]).find(x=>x.id===salvo.id);return {type:OPERATIONAL_COMMAND.SUPPLIER_SAVED,idempotencyKey:`fornecedor-${salvo.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{supplier:salvo}};});
    if(!result?.ok){showToast(result?.reason||"O fornecedor não foi confirmado pelo servidor.","error");return;}
    setFornModal(null);showToast(f.id?"Fornecedor atualizado.":"Fornecedor cadastrado.");
  };
  const nota=valor=><DesignSystemBadge>{valor===null?"—":valor}</DesignSystemBadge>;
  const filtrosRanking=<>
    <Sel label="Obra" value={obraId} onChange={setObraId} disabled={!!currentUser?.obraId} options={[{v:"",l:"Todas as obras"},...obras.map(o=>({v:o.id,l:o.name}))]}/>
    <Sel label="Período" value={periodo} onChange={setPeriodo} options={supplierPeriods}/>
  </>;

  return <div className="supplier-page">
    <PageHero
      title="Fornecedores"
      description="Compare preço, frete, prazo e qualidade e confira os pedidos usados no ranking."
      actions={<Btn onClick={()=>setFornModal(novoFornecedor())}><Ic n="plus"/> Novo fornecedor</Btn>}
    />
    <FilterBar layout="grid" className={isMobile?"":"supplier-toolbar"} label="Filtros do ranking">
      <Inp label="Buscar fornecedor" value={busca} onChange={setBusca} placeholder="Nome, CNPJ ou ramo..."/>
      {isMobile?<TaskDisclosure summary="Obra e período"><FilterBar label="Recorte do ranking" layout="grid">{filtrosRanking}</FilterBar></TaskDisclosure>:filtrosRanking}
    </FilterBar>
    <TaskDisclosure summary="Indicadores de fornecedores" defaultOpen={isDesktop}><section className="supplier-kpis mrc-kpi-strip mrc-kpi-strip--summary">
      <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Fornecedores avaliados</span><strong className="mrc-kpi__value">{avaliados.length}<small> de {fornecedores.filter(f=>f.ativo!==false).length}</small></strong></div>
      <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Propostas analisadas</span><strong className="mrc-kpi__value">{ranking.reduce((s,r)=>s+r.propostas.length,0)}</strong></div>
      <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Pedidos considerados</span><strong className="mrc-kpi__value">{ranking.reduce((s,r)=>s+r.pedidos.length,0)}</strong></div>
      <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Entregas no prazo</span><strong className="mrc-kpi__value">{entregasTotal?`${Math.round(noPrazoTotal/entregasTotal*100)}%`:"—"}<small>{entregasTotal?` ${noPrazoTotal}/${entregasTotal}`:" sem histórico"}</small></strong></div>
    </section>
    </TaskDisclosure>
    <RecordListPagination pagination={suppliersPage} label="fornecedores"/>
    <section className="supplier-ranking-card">
      <div className="supplier-card-title"><h2>Ranking geral</h2><span>{nomeObra(obraId)||(obraId?"Obra selecionada":"Todas as obras")} · {periodoLabel}</span></div>
      {isMobile?<MobileRecordList
        rows={suppliersPage.rows.map((row,index)=>({...row,id:row.fornecedor.id,posicao:suppliersPage.start+index}))}
        columns={[{key:"geral",header:"Nota geral",render:row=>nota(row.geral)}]}
        config={{
          title:row=><RecordAction aria-label={`Ver detalhes de ${row.fornecedor.nome}`} onClick={()=>setSelecionadoId(row.id)}>{row.fornecedor.nome}</RecordAction>,
          subtitle:row=>`${row.geral===null?"Sem nota":`${row.posicao}º`} · ${supplierOrdersLabel(row.pedidos.length)}`,
          primaryFields:["geral"],
        }}
      />:<div className="supplier-table-wrap"><table className="arcd-data-table__table supplier-table">
        <thead><tr><th>#</th><th>Fornecedor</th><th>Nota geral</th><th>Preço</th><th>Frete</th><th>Prazo</th><th>Qualidade</th><th>Base</th><th></th></tr></thead>
        <tbody>{suppliersPage.rows.map((r,i)=><tr key={r.fornecedor.id} onClick={()=>setSelecionadoId(r.fornecedor.id)} className={selecionadoId===r.fornecedor.id?"is-selected":""}>
          <td data-label="Posição"><b className={r.geral!==null&&suppliersPage.start+i<=3?"supplier-rank top": "supplier-rank"}>{r.geral===null?"—":`${suppliersPage.start+i}º`}</b></td>
          <td data-label="Fornecedor"><div className="supplier-name"><b>{r.fornecedor.nome}</b><span>{(r.fornecedor.categorias||[]).slice(0,2).map(rotuloRamo).join(" · ")||r.fornecedor.cidade||"Ramo não informado"}</span></div></td>
          <td data-label="Nota geral">{nota(r.geral)}</td>
          <td data-label="Preço">{nota(r.preco)}</td><td data-label="Frete">{nota(r.frete)}</td>
          <td data-label="Prazo">{nota(r.prazo)}</td><td data-label="Qualidade">{nota(r.qualidade)}</td>
          <td data-label="Base"><div className="supplier-confidence"><b>{supplierOrdersLabel(r.pedidos.length)}</b><span>{contar(r.evidencias,"evidência","evidências")}</span></div></td>
          <td><button className="supplier-row-action" onClick={e=>{e.stopPropagation();setSelecionadoId(r.fornecedor.id)}} aria-label={`Ver detalhes de ${r.fornecedor.nome}`}><Ic n="chevronRight"/></button></td>
        </tr>)}</tbody>
      </table></div>}
      {!lista.length&&<div className="supplier-empty"><Ic n="search" s={22}/><b>Nenhum fornecedor encontrado</b><span>Ajuste os filtros ou cadastre o primeiro fornecedor.</span></div>}
    </section>
    <TaskDisclosure enabled={isMobile} summary="Como a nota é calculada">
      <section className="supplier-method"><Ic n="ia"/><div>{!isMobile&&<b>Como a nota é calculada</b>}<p>Preço 35% · Frete 15% · Prazo 25% · Qualidade 25%</p><p>Preço compara propostas do mesmo item. Prazo combina o prazo informado na proposta e as remessas recebidas. Qualidade considera quantidade atendida e divergências. Frete usa valores, condições de transporte e CT-e. A nota usa os critérios com dados disponíveis.</p></div></section>
    </TaskDisclosure>
    {selecionado&&<DesignSystemDialog open drawer protectEdits={false} onOpenChange={()=>setSelecionadoId("")} title={selecionado.fornecedor.nome}>
      <p>{selecionado.fornecedor.cnpj||"CNPJ não informado"} · {nomeObra(obraId)||(obraId?"Obra selecionada":"Todas as obras")} · {periodoLabel}</p>
      <div className="supplier-detail-score"><div>{nota(selecionado.geral)}<span>nota geral</span></div><p><b>{supplierOrdersLabel(selecionado.pedidos.length)} no período</b><br/>{contar(selecionado.propostas.length,"proposta","propostas")} · {contar(selecionado.vitorias,"proposta escolhida","propostas escolhidas")} · {contar(selecionado.docsFrete,"documento de frete","documentos de frete")}</p></div>
      <div className="supplier-detail-grid">{[["Preço",selecionado.preco],["Frete",selecionado.frete],["Prazo",selecionado.prazo],["Qualidade",selecionado.qualidade]].map(([l,v])=><div key={l}><span>{l}</span><b>{v===null?"Sem dados":v}</b></div>)}</div>
      <div className="supplier-facts"><div><span>Valor dos pedidos da amostra</span><b>{fmt(selecionado.valorComprado)}</b></div><div><span>Remessas recebidas no prazo</span><b>{selecionado.entregas?`${selecionado.noPrazo} de ${selecionado.entregas}`:"Sem dados"}</b></div></div>
      <section className="supplier-order-evidence" aria-labelledby="supplier-order-evidence-title">
        <h3 id="supplier-order-evidence-title">Pedidos da amostra</h3>
        {!selecionado.fontesPedidos.length&&<p>Nenhum pedido no período selecionado.</p>}
      {selecionado.fontesPedidos.map(({order,total,quote,promisedDays,deliveries},index)=><TaskDisclosure key={order.id} defaultOpen={index===0} summary={`${order.numero||"Pedido sem número"} · ${fmt(total)}`}>
        <p>{[nomeObra(order.obraId),order.data&&fmtDate(order.data),STATUS_PEDIDO[statusPedido(order)]?.l].filter(Boolean).join(" · ")}</p>
        <p>{quote?`Cotação ${quote.numero||"sem número"} · ${promisedDays.map(d=>contar(d,"dia cotado","dias cotados")).join(" / ")||"Prazo da proposta não informado"}`:"Sem cotação vinculada na amostra."}</p>
        {deliveries.length?<ul>{deliveries.map((delivery,i)=><li key={`${delivery.itemId}-${i}`}>Prevista para {fmtDate(delivery.data)} · Recebida em {fmtDate(delivery.recebidaEm)} · {delivery.noPrazo?"No prazo":contar(delivery.atraso,"dia de atraso","dias de atraso")}</li>)}</ul>:<p>Sem remessas recebidas com data prevista.</p>}
        {!!navigate&&!!nomeObra(order.obraId)&&podeAcessarAba(currentUser,"cmp")&&<DesignSystemButton variant="secondary" onClick={()=>{
          setSelecionadoId("");
          navigate("cmp",{obraId:order.obraId},{action:"open-order",record:{pedidoId:order.id}});
        }}>Abrir pedido {order.numero||"sem número"}</DesignSystemButton>}
      </TaskDisclosure>)}
      </section>
      <div className="supplier-detail-actions"><DesignSystemButton variant="ghost" onClick={()=>{setSelecionadoId("");setFornModal({...selecionado.fornecedor,categorias:selecionado.fornecedor.categorias||[]});}}><Ic n="edit"/> Editar cadastro</DesignSystemButton></div>
    </DesignSystemDialog>}
    {fornModal&&<FornecedorEditorPilot form={fornModal} setForm={setFornModal} onSave={salvarForn}/>}
  </div>;
}

// A tela de Compras (com seus 4 modais - solicitação, pedido, cotação,
// recebimento) foi extraída para
// src/domains/compras/components/ComprasView.jsx em 2026-08-16 -
// importada como `Compras` abaixo, mesmo nome de sempre.

//
// CADASTROS - o lugar único das tabelas de referência
//
// Hospeda aqui os cadastros SIMPLES (unidades, materiais, fornecedores,
// terceirizados, composições, fases).
//
// Obras, Equipe e Usuários NÃO são duplicados: seus formulários são grandes
// e cheios de regra (contrato, CLT, papéis de acesso). Duplicar a interface
// significaria dois lugares para corrigir cada bug. Aqui viram atalhos.
//
//
// PAINEL DA OBRA - tudo sobre uma obra, num lugar só
//
// Junta o que hoje está espalhado por 8 abas: contrato, financeiro, equipe,
// orçamento, compras, estoque, medições e o que aconteceu ultimamente.
//
function ObraDetalhe({ data, obraId, onVoltar, onTab, onEditarObra, update, showToast, currentUser, dispatchCommand=null, dispatchAttendanceCommand=null }) {
  const { cols } = useBreakpoint();
  const ehAdmin=currentUser?.role==="admin";
  const obra = (data.obras||[]).find(o => o.id === obraId);
  // Dentro da obra, o topo mostra o nome dela, sem escolha, em todas as abas.
  useWorkContextScreen({mode:"locked",obraId,allowAll:false});
  const dadosObra=useMemo(()=>dadosDaObraIsolados(data,obraId),[data,obraId]);
  const atualizarDadosObra=useCallback(proximos=>{
    if(typeof proximos==="function"){
      return update(atual=>{
        const resolvido=proximos(dadosDaObraIsolados(atual,obraId));
        return resolvido&&typeof resolvido==="object"?recomporDadosDaObra(atual,resolvido,obraId):atual;
      });
    }
    if(!proximos||typeof proximos!=="object")return undefined;
    return update(recomporDadosDaObra(data,proximos,obraId));
  },[data,obraId,update]);
  const [abaConteudo,setAbaConteudo]=useWorkspaceState("obras","area","geral",obraId);
  const [terceiroAlvo,setTerceiroAlvo]=useState(null); // contrato a abrir em Terceiros (vindo da aba Medição)
  const [grupoMenuObra,setGrupoMenuObra]=useWorkspaceState("obras","group","geral",obraId);

  const hoje = today();

  const resumo = useMemo(() => {
    if (!obra) return null;

    //  Equipe: quem trabalhou AQUI (pelo ponto, não pela lotação)
    const equipe = (data.employees||[]).filter(e => e.active !== false && e.obra === obraId);
    const presentesHoje = (data.employees||[]).filter(e => {
      const reg = data.attendance?.[e.id]?.[hoje];
      if (!reg?.status || (reg.status !== "P" && reg.status !== "M")) return false;
      return resolveEmployeeAttendanceObraId({data,employee:e,date:hoje,record:reg})===obraId;
    }).length;

    //  Financeiro: posição acumulada derivada do mesmo razão do DRE.
    const ledgerFinanceiro = buildFinancialLedger(data);
    const financeiroDRE = selectLedgerDRE(ledgerFinanceiro, { obraId, endDate:hoje });
    const financeiroCaixa = selectLedgerCashFlow(ledgerFinanceiro, { obraId, endDate:hoje });
    const financeiroReceber = selectLedgerAccountsReceivable(ledgerFinanceiro, { obraId, asOfDate:hoje });
    const medicoes = (data.medicoes||[]).filter(m => m.obraId === obraId);
    const aReceber = financeiroReceber.balanceCents / 100;
    const recebido = financeiroCaixa.cashIn;
    const despesas = financeiroDRE.costs;

    //  Orçamento
    const orc = orcamentoDaObra(data, obraId);
    const orcTotal = orc
      ? (orc.itens||[]).filter(i => i.tipo !== "titulo")
          .reduce((s,i) => s + Number(i.quantidade||0) * Number(i.precoUnit||0), 0)
      : 0;

    //  Compras
    const cmp = calcCompras(data, obraId);

    //  Estoque
    const saldos = calcSaldos((data.movEstoque||[]).filter(m => m.obraId === obraId));
    const itensEstoque = Object.values(saldos).filter(v => v > 0).length;
    const valorEstoque = Object.entries(saldos).reduce((s,[k,v]) => {
      if (v <= 0) return s;
      const matId = k.split("|")[1];
      const mat = (data.materiais||[]).find(m => m.id === matId);
      return s + v * Number(mat?.precoMedio || 0);
    }, 0);
    const abaixoMin = (data.materiais||[]).filter(m => {
      const s = saldos[`${obraId}|${m.id}`] || 0;
      return s > 0 && s < Number(m.estoqueMin||0);
    }).length;

    //  Pedidos em aberto
    const pedAbertos = (data.pedidos||[])
      .filter(p => p.obraId === obraId && ["enviado","parcial"].includes(statusPedido(p)));

    //  Fase no quadro
    const fase = (data.fases||[]).find(f => f.id === obra.faseId);

    return {
      equipe: equipe.length, presentesHoje,
      medicoes, aReceber, recebido, despesas,
      orc, orcTotal, cmp, itensEstoque, valorEstoque, abaixoMin, pedAbertos, fase,
      terceiros: (data.terceirizados||[]).filter(t => t.obraId === obraId).length,
    };
  }, [data, obraId, obra, hoje]);

  //  Últimas movimentações desta obra
  // Secoes abertas do acordeao. Financeiro e Equipe comecam abertos - sao o
  // que se olha primeiro ao abrir uma obra.
  const [secaoVisaoGeral, setSecaoVisaoGeral] = useWorkspaceState("obras", "overview-section", "resumo", obraId);
  const orcamentoNaVisaoGeral = abaConteudo === "geral" && secaoVisaoGeral === "orcamento";
  const exibindoOrcamento = abaConteudo === "orc" || orcamentoNaVisaoGeral;
  useHelpTopic('obras', exibindoOrcamento ? "orc" : WORK_HELP[abaConteudo] || abaConteudo);
  const faixaVisaoGeral = useRef(null);
  useLayoutEffect(() => {
    const faixa = faixaVisaoGeral.current;
    const ativa = faixa?.querySelector('[aria-selected="true"]');
    if (!ativa) return;
    const limite = faixa.getBoundingClientRect();
    const aba = ativa.getBoundingClientRect();
    if (aba.left < limite.left) faixa.scrollLeft += aba.left - limite.left;
    else if (aba.right > limite.right) faixa.scrollLeft += Math.ceil(aba.right - limite.right);
  }, [abaConteudo, obraId, secaoVisaoGeral]);

  // Pop-up de chegada de material: qual pedido esta sendo confirmado.
  const [chegadaModal, setChegadaModal] = useState(null);
  const [chegadaEnviando, setChegadaEnviando] = useState(false);
  const chegadas = useRef(new Map());
  const tentativaChegada = pedido => {
    const key = JSON.stringify([currentUser?.id, pedido.obraId, pedido.id]);
    if (!chegadas.current.has(key)) chegadas.current.set(key, {
      owner: currentUser?.id,
      context: { pageId: "obras", obraId: pedido.obraId, obra: obra?.name, label: `Recebimento · ${pedido.numero || pedido.id}` },
    });
    return chegadas.current.get(key);
  };
  // Capa da obra: input escondido + estado de envio.
  const inputCapaRef = useRef(null);
  const inputDocumentoRef = useRef(null);
  const [enviandoCapa, setEnviandoCapa] = useState(false);
  const [capaParaRemover, setCapaParaRemover] = useState(null);
  const [removendoCapa, setRemovendoCapa] = useState(false);
  const [enviandoDocumento, setEnviandoDocumento] = useState(false);
  const [novaPasta, setNovaPasta] = useState("");
  const [pastaAtual,setPastaAtual]=useState(null);
  const [caminhoPastas,setCaminhoPastas]=useState([]);
  const [itensPasta,setItensPasta]=useState([]);
  const [carregandoPasta,setCarregandoPasta]=useState(false);
  const [criandoPasta,setCriandoPasta]=useState(false);
  const inicializacaoPastaRef=useRef("");
  const [visualizandoComoCliente,setVisualizandoComoCliente]=useState(false);
  const [acessosPortal,setAcessosPortal]=useState([]);
  const [portalBusy,setPortalBusy]=useState(false);
  const [portalReview,setPortalReview]=useState(null);
  const [portalForm,setPortalForm]=useState({email:"",phone:"",profile:"owner",password:""});
  const portal = obra?.portalCliente || {};
  const atualizarPortal = (campos) => {
    const token = portal.token || (globalThis.crypto?.randomUUID?.() || uid()+uid());
    update({...data,obras:(data.obras||[]).map(o=>o.id===obraId?{...o,portalCliente:{...portal,token,...campos,atualizadoEm:new Date().toISOString()}}:o)});
  };
  const linkPortal = portal.token ? `${window.location.origin}${window.location.pathname}?portal=${encodeURIComponent(obraId)}${companyIsolationActive()?`&empresa=${activeCompany()}`:''}&token=${encodeURIComponent(portal.token)}` : "";
  // O link com token continua atendendo o portal legado. O novo portal usa
  // sessão individual e nunca recebe token da obra na URL.
  const linkNovoPortal = portalLoginUrl(window.location);
  const copiarLinkPortal = async () => {
    
    try{await navigator.clipboard.writeText(linkNovoPortal);showToast?.("Link direto do cliente copiado.");}
    catch{window.prompt("Copie o link do portal:",linkNovoPortal);}
  };
  const carregarAcessosPortal=async()=>{
    const resposta=await gerenciarAcessoPortalCliente({operation:"list",obraId});
    if(resposta.status===200)setAcessosPortal(resposta.accesses||[]);
    else showToast?.(resposta.error||"Não foi possível carregar os acessos do portal.","error");
  };
  const gerarSenhaPortal=()=>{
    const random=(globalThis.crypto?.getRandomValues?globalThis.crypto.getRandomValues(new Uint32Array(1))[0].toString(36):Date.now().toString(36)).padStart(8,"0");
    const senha=`Arcd${random}2026`;
    setPortalForm(form=>({...form,password:senha}));
  };
  const cadastrarAcessoPortal=async()=>{
    setPortalBusy(true);
    try{
      const resposta=await gerenciarAcessoPortalCliente({operation:"provision",obraId,...portalForm});
      if(resposta.status!==200)throw new Error(resposta.error||"Não foi possível criar o acesso.");
      await carregarAcessosPortal();
      showToast?.("Acesso individual salvo. Confira os dados antes de publicar.");
    }catch(error){showToast?.(error.message,"error");}
    finally{setPortalBusy(false);}
  };
  const revogarAcessoPortal=async membershipId=>{
    setPortalBusy(true);
    try{
      const resposta=await gerenciarAcessoPortalCliente({operation:"revoke",obraId,membershipId});
      if(resposta.status!==200)throw new Error(resposta.error||"Não foi possível revogar o acesso.");
      await carregarAcessosPortal();
      showToast?.("Acesso revogado e sessões encerradas.");
    }catch(error){showToast?.(error.message,"error");}
    finally{setPortalBusy(false);}
  };
  const publicarPortalSeguro=async()=>{
    setPortalBusy(true);
    try{
      const resposta=await gerenciarAcessoPortalCliente({operation:"publish",obraId});
      if(resposta.status!==200)throw new Error(resposta.error||"Não foi possível publicar os dados.");
      setPortalReview(null);
      showToast?.("Dados do portal publicados.");
    }catch(error){showToast?.(error.message,"error");}
    finally{setPortalBusy(false);}
  };

  const conferirPublicacaoPortal=async()=>{
    setPortalBusy(true);
    try{
      const resposta=await gerenciarAcessoPortalCliente({operation:"preview",obraId});
      if(resposta.status!==200)throw new Error(resposta.error||"Não foi possível conferir a publicação.");
      setPortalReview(resposta.domains);
    }catch(error){showToast?.(error.message,"error");}
    finally{setPortalBusy(false);}
  };
  const alternarPortal=async()=>{
    if(!portal.ativo){atualizarPortal({ativo:true});return;}
    setPortalBusy(true);
    try{
      const resposta=await gerenciarAcessoPortalCliente({operation:"suspend",obraId});
      if(resposta.status!==200)throw new Error(resposta.error||"Não foi possível suspender o portal.");
      atualizarPortal({ativo:false});
      showToast?.("Publicação suspensa. O conteúdo deixou de ser consultável pelo acesso individual.");
    }catch(error){showToast?.(error.message,"error");}
    finally{setPortalBusy(false);}
  };

  useEffect(()=>{
    if(abaConteudo==="portal"&&ehAdmin)void carregarAcessosPortal();
  },[abaConteudo,obraId,ehAdmin]);

  const registrarWorkspaceObra=workspace=>{
    if(!workspace?.driveId||!workspace?.folderId)return;
    update({...data,obras:(data.obras||[]).map(o=>o.id===obraId?{...o,oneDriveUrl:workspace.webUrl||o.oneDriveUrl,oneDriveDriveId:workspace.driveId,oneDriveFolderId:workspace.folderId,oneDriveFolders:workspace.folders||o.oneDriveFolders||{}}:o)});
  };
  const garantirWorkspaceObra=async()=>{
    if(obra.oneDriveDriveId&&obra.oneDriveFolderId)return {ok:true,driveId:obra.oneDriveDriveId,folderId:obra.oneDriveFolderId,folders:obra.oneDriveFolders||{},webUrl:obra.oneDriveUrl||""};
    const workspace=await criarEstruturaOneDrive(obra.name);
    if(!workspace.ok)throw new Error(workspace.error||"Não foi possível preparar as pastas da obra.");
    registrarWorkspaceObra(workspace);
    return workspace;
  };
  const carregarDiretorio=async({driveId,parentId,nome,caminho})=>{
    setCarregandoPasta(true);
    try{
      const resposta=await listarPastaOneDrive({driveId,parentId});
      if(!resposta.ok)throw new Error(resposta.error||"Não foi possível listar esta pasta.");
      setItensPasta(resposta.items||[]);
      setPastaAtual({id:parentId,nome:nome||"Arquivos da obra",driveId});
      if(caminho)setCaminhoPastas(caminho);
    }catch(error){setItensPasta([]);showToast?.(error.message||"Não foi possível listar esta pasta.","error");}
    finally{setCarregandoPasta(false);}
  };
  const carregarRaizArquivos=async()=>{
    try{
      const workspace=await garantirWorkspaceObra();
      const raiz={id:workspace.folderId,nome:"Arquivos da obra",driveId:workspace.driveId};
      await carregarDiretorio({driveId:workspace.driveId,parentId:workspace.folderId,nome:raiz.nome,caminho:[raiz]});
    }catch(error){setCarregandoPasta(false);showToast?.(error.message||"Não foi possível preparar os arquivos da obra.","error");}
  };
  const abrirPastaInterna=async item=>{
    const driveId=pastaAtual?.driveId||obra.oneDriveDriveId;
    const proximo={id:item.id,nome:item.name||item.nome||"Pasta",driveId};
    await carregarDiretorio({driveId,parentId:item.id,nome:proximo.nome,caminho:[...caminhoPastas,proximo]});
  };
  const navegarCaminhoPasta=async indice=>{
    const destino=caminhoPastas[indice];if(!destino)return;
    await carregarDiretorio({driveId:destino.driveId,parentId:destino.id,nome:destino.nome,caminho:caminhoPastas.slice(0,indice+1)});
  };

  useEffect(()=>{
    if(abaConteudo!=="arquivos"||!obra)return;
    const chave=`${obraId}:${obra.oneDriveDriveId||"novo"}:${obra.oneDriveFolderId||"novo"}`;
    if(inicializacaoPastaRef.current===chave)return;
    inicializacaoPastaRef.current=chave;
    void carregarRaizArquivos();
  },[abaConteudo,obraId,obra?.oneDriveDriveId,obra?.oneDriveFolderId]);

  // Sobe a imagem de capa. Comprime antes (a foto do celular e enorme) e
  // guarda so a URL - o binario fica no Storage, nao no JSON do app.
  const enviarCapa = async (file) => {
    if (!update || removendoCapa) return;
    setEnviandoCapa(true);
    try {
      const dataUrl = await comprimirImagem(file);
      const r = await enviarArquivoOneDrive({dataUrl,obraName:obra.name,driveId:obra.oneDriveDriveId,folderId:obra.oneDriveFolderId,folders:obra.oneDriveFolders,category:"capa",fileName:`capa-${Date.now()}.jpg`});
      if (r?.url) {
        update({ ...data, obras: (data.obras||[]).map(o =>
          o.id === obraId ? { ...o, capaUrl:r.url,oneDriveDriveId:r.workspace?.driveId||o.oneDriveDriveId,oneDriveFolderId:r.workspace?.folderId||o.oneDriveFolderId,oneDriveFolders:r.workspace?.folders||o.oneDriveFolders } : o) });
        showToast?.("Imagem da obra atualizada.");
      } else {
        showToast?.(r?.error || "Não foi possível enviar a imagem.", "error");
      }
    } catch (e) {
      showToast?.("Falha ao processar a imagem.", "error");
    } finally {
      setEnviandoCapa(false);
    }
  };

  const removerCapa = async () => {
    if (!ehAdmin || !dispatchCommand || capaParaRemover?.obraId !== obraId || enviandoCapa || removendoCapa) return;
    const { url } = capaParaRemover;
    setRemovendoCapa(true);
    try {
      const result = await dispatchCommand({
        type: OPERATIONAL_COMMAND.PROJECT_COVER_REMOVED,
        idempotencyKey: crypto.randomUUID(),
        payload: { projectId: obraId, expectedCover: url },
      });
      if (!result?.ok) {
        showToast?.(result?.reason || "Não foi possível confirmar a remoção da capa.", "error");
        return;
      }
      showToast?.("Capa removida da obra.");
    } catch (error) {
      showToast?.(error.message || "Não foi possível remover a capa.", "error");
    } finally {
      setRemovendoCapa(false);
      setCapaParaRemover(null);
    }
  };

  const enviarDocumento = async file => {
    if(!file)return; setEnviandoDocumento(true);
    try{
      const workspace=await garantirWorkspaceObra();
      const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
      const targetFolderId=pastaAtual?.id||workspace.folderId;
      const r=await enviarArquivoOneDrive({dataUrl,obraName:obra.name,driveId:workspace.driveId,folderId:workspace.folderId,folders:workspace.folders,category:"documentos",targetFolderId,fileName:file.name});
      if(!r.ok)throw new Error(r.error||"Falha no envio.");
      const doc={id:r.item.id,nome:r.item.name,url:r.url,path:r.path||r.item.id,pastaId:targetFolderId,pastaNome:pastaAtual?.nome||"Arquivos da obra",enviadoEm:new Date().toISOString(),enviadoPorId:currentUser?.id||"",enviadoPor:currentUser?.nome||""};
      update({...data,obras:(data.obras||[]).map(o=>o.id===obraId?{...o,oneDriveUrl:r.workspace?.webUrl||o.oneDriveUrl,oneDriveDriveId:r.workspace?.driveId||o.oneDriveDriveId,oneDriveFolderId:r.workspace?.folderId||o.oneDriveFolderId,oneDriveFolders:r.workspace?.folders||o.oneDriveFolders,documentosOneDrive:[...(o.documentosOneDrive||[]),doc]}:o)});
      await carregarDiretorio({driveId:workspace.driveId,parentId:targetFolderId,nome:pastaAtual?.nome||"Arquivos da obra",caminho:caminhoPastas.length?caminhoPastas:[{id:workspace.folderId,nome:"Arquivos da obra",driveId:workspace.driveId}]});
      showToast?.("Documento enviado ao OneDrive.");
    }catch(e){showToast?.(e.message||"Falha ao enviar documento.","error");}finally{setEnviandoDocumento(false);}
  };

  const urlArquivoInterna=url=>String(url||"").startsWith("/api/microsoft/onedrive?action=file");
  const abrirDocumentoSeguro=async(e,doc)=>{
    if(urlArquivoInterna(doc.url))return;
    e.preventDefault();
    const janela=window.open("about:blank","_blank");if(janela)janela.opener=null;
    try{
      const itemId=doc.id||doc.path;
      if(!obra.oneDriveDriveId||!itemId)throw new Error("Este documento antigo não possui identificação suficiente para a visualização protegida.");
      const resposta=await obterLinkArquivoOneDrive({driveId:obra.oneDriveDriveId,itemId});
      if(!resposta.ok||!resposta.url)throw new Error(resposta.error||"Não foi possível preparar o arquivo.");
      if(janela)janela.location.href=resposta.url;else window.location.assign(resposta.url);
    }catch(err){janela?.close();showToast?.(err.message||"Não foi possível abrir o documento.","error");}
  };
  const linkDocumentoObra=(doc,compacto=false)=><a key={doc.id||doc.url} href={urlArquivoInterna(doc.url)?doc.url:"#visualizar-arquivo"} target="_blank" rel="noopener noreferrer" onClick={e=>abrirDocumentoSeguro(e,doc)} title={`Visualizar ${doc.nome||"documento"}`} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:compacto?"var(--arcd-space-1) 0":"var(--arcd-space-2) var(--arcd-space-2)",border:compacto?0:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:compacto?"var(--arcd-border-width) solid var(--arcd-border-default)":undefined,borderRadius:compacto?0:"var(--arcd-box-radius)",color:"var(--arcd-action-primary)",textDecoration:"none",fontSize:compacto?"var(--arcd-type-caption)":"var(--arcd-type-caption)"}}><Ic n="file"/><span style={{flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{doc.nome||"Documento"}</span><span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Visualizar ↗</span></a>;

  const criarSubpasta = async () => {
    const nomePasta=novaPasta.trim();
    if(!nomePasta)return;
    if(/["*:<>?/\\|]/.test(nomePasta)){
      showToast?.('O nome da pasta não pode conter: " * : < > ? / \\ |',"error");
      return;
    }
    setCriandoPasta(true);
    try{
      const workspace=await garantirWorkspaceObra();
      const parentId=pastaAtual?.id||workspace.folderId;
      const r=await criarPastaOneDrive({driveId:workspace.driveId,parentId,name:nomePasta});
      if(!r.ok)throw new Error(r.error||"Falha ao criar pasta.");
      setNovaPasta("");
      await carregarDiretorio({driveId:workspace.driveId,parentId,nome:pastaAtual?.nome||"Arquivos da obra",caminho:caminhoPastas.length?caminhoPastas:[{id:workspace.folderId,nome:"Arquivos da obra",driveId:workspace.driveId}]});
      showToast?.("Pasta criada. Ela já está disponível para a equipe.");
    }catch(error){showToast?.(error.message||"Falha ao criar pasta.","error");}
    finally{setCriandoPasta(false);}
  };

  // A equipe de campo confirma a chegada no mesmo modal de recebimento de
  // Compras (R6): já vem com tudo o que falta e aceita recebimento parcial.
  const confirmarChegada = async (pedido, recebidos) => {
    if (!dispatchCommand || !currentUser?.id) return { ok: false, reason: "Entre novamente para confirmar o recebimento." };
    const attempt = tentativaChegada(pedido);
    if (attempt.busy) return { ok: false, reason: "Aguarde a confirmação do recebimento." };
    // Recebimento não depende de pagamento prévio - compra a prazo é o caso
    // normal. O saldo em aberto (se houver) aparece no próprio modal.
    const montado = attempt.command ? null : montarRecebimento(pedido, recebidos, { quando: today(), novoId: uid,
      descricao: `Chegada confirmada - pedido ${pedido.numero}` });
    if (montado && !montado.ok) {
      const item = (pedido.itens||[]).find(i => i.id === montado.itemId);
      const mat = item && (data.materiais||[]).find(m => m.id === item.materialId);
      return { ok: false, reason: mat ? `${mat.descricao}. ${montado.erro}` : montado.erro };
    }
    setChegadaEnviando(true);
    let result;
    try{
      result=await dispatchConfirmedAttempt(attempt,dispatchCommand,()=>({
          type:OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED,
          idempotencyKey:`pedido-chegada-${pedido.id}-${uid()}`,
          expectedVersion:Number(pedido.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{
            pedidoId:pedido.id,
            receivedQuantities:montado.receivedQuantities,
            stockEntries:montado.stockEntries,
          },
      }));
    }finally{
      setChegadaEnviando(false);
    }
    if(!result?.ok) return result || { ok: false, reason: "O servidor não confirmou a chegada do material." };
    setChegadaModal(null);
    const confirmado = result.data?.pedidos?.find(item => item.id === pedido.id);
    showToast?.(confirmado && statusPedido(confirmado) === "recebido"
      ? `Material do pedido ${pedido.numero} apropriado ao estoque.`
      : `Recebimento do pedido ${pedido.numero} registrado no estoque.`);
    return result;
  };

  const atividade = useMemo(() => {
    const ev = [];
    (data.medicoes||[]).filter(m => m.obraId===obraId && m.recebido).forEach(m =>
      ev.push({ data:m.dataPagamento||m.dataVencimento, tipo:"",
                txt:`Recebido: ${m.descricao || "medição"}`, valor:Number(m.valorRecebido||0) }));
    (data.pedidos||[]).filter(p => p.obraId===obraId).forEach(p =>
      ev.push({ data:p.data, tipo:"", txt:`Pedido ${p.numero}`, valor:totalPedido(p) }));
    (data.movEstoque||[]).filter(m => m.obraId===obraId).slice(-20).forEach(m => {
      const mat = (data.materiais||[]).find(x => x.id === m.materialId);
      ev.push({ data:m.data, tipo: m.tipo==="entrada" ? "" : "",
                txt:`${m.tipo==="entrada"?"Entrada":"Consumo"}: ${m.qtd} ${mat?.unidade||""} de ${mat?.descricao||"-"}`,
                valor:0 });
    });
    (data.outrasDesp||[]).filter(d => d.obraId===obraId).forEach(d =>
      ev.push({ data:(d.competencia||"")+"-01", tipo:"", txt:d.descricao||d.categoria, valor:Number(d.valor||0) }));

    return ev.filter(e => e.data)
      .sort((a,b) => (b.data||"").localeCompare(a.data||""))
      .slice(0, 12);
  }, [data, obraId]);

  const atualizacoesObra=useMemo(()=>{
    const nomeObra=String(obra?.name||"").toLocaleLowerCase("pt-BR");
    const audit=(data.changeLog||[]).filter(e=>e.obraId===obraId||(!e.obraId&&nomeObra&&String(e.message||"").toLocaleLowerCase("pt-BR").includes(nomeObra))).map(e=>({
      id:e.id||uid(),at:e.at||`${e.date||today()}T00:00:00`,texto:e.message||"Atualização registrada",responsavel:e.operador||"Sistema",tipo:e.type||"editou",
    }));
    const operacionais=atividade.map((e,index)=>({id:`op-${index}-${e.data}`,at:`${e.data}T00:00:00`,texto:e.txt,responsavel:"Sistema",tipo:"operacao",valor:e.valor}));
    return [...audit,...operacionais].sort((a,b)=>(b.at||"").localeCompare(a.at||"")).slice(0,40);
  },[data.changeLog,atividade,obraId,obra?.name]);

  const previsaoObra=useMemo(()=>{
    const plano=(data.planos||[]).find(p=>p.obraId===obraId);
    const base=plano?aplicarRollup(montarTarefas(plano,resumo?.orc),resumo?.orc):[];
    const tarefas=plano?aplicarRollup(fundirEvolucao(base,data.rdos,obraId),resumo?.orc):[];
    const executivas=tarefas.filter(t=>!t.titulo);
    const medicao=resumoMedicao(tarefas);
    const prazo=desvioAutomatico(executivas,hoje);
    const janela=janelaPlano(executivas,plano?.marcos||[]);
    const custos=calcControleCustosOrcamento(data,resumo?.orc);
    const comprometido=Number(custos.total.comprometido||0)+Number(custos.semApropriacao.comprometido||0);
    const recebido=Number(custos.total.recebido||0)+Number(custos.semApropriacao.recebido||0);
    const aplicado=Number(custos.total.aplicado||0)+Number(custos.semApropriacao.aplicado||0);
    const acumulado=calcLedgerAcumulado(data,[obraId],Number(hoje.slice(0,4)),Number(hoje.slice(5,7))-1);
    const previsaoCustos=workStageCosts(data,acumulado.ledger,obraId,hoje);
    const orcado=previsaoCustos.budget?previsaoCustos.totals.budget/100:0;
    const projecao=previsaoCustos.totals.forecast/100;
    const fimProjetado=janela.fim&&prazo.resumo.desvioObra>0?somaDias(janela.fim,prazo.resumo.desvioObra):janela.fim;
    // The plan can still point to a draft or to an older budget version.
    // Resolve that exact link for the stage display; financial indicators keep the control baseline.
    const orcamentoDoPlano = plano?.budgetId
      ? (data.orcamentos || []).find(orc => orc.id === plano.budgetId && orc.obraId === obraId
        && (!plano.budgetVersionId || (orc.versionId || orc.id) === plano.budgetVersionId))
      : resumo?.orc;
    const tarefasPorVersao = orcamentoDoPlano === resumo?.orc ? executivas
      : aplicarRollup(fundirEvolucao(montarTarefas(plano, orcamentoDoPlano), data.rdos, obraId), orcamentoDoPlano)
        .filter(tarefa => !tarefa.titulo);
    const etapasPorId = new Map((orcamentoDoPlano?.etapas || []).map(etapa => [etapa.id, etapa]));
    const tarefasPorEtapa = new Map();
    const desviosEtapas = tarefasPorVersao === executivas ? prazo : desvioAutomatico(tarefasPorVersao, hoje);
    const desviosPorId = new Map(desviosEtapas.linhas.map(linha => [linha.id, linha]));
    for (const tarefa of tarefasPorVersao) {
      const etapa = etapasPorId.get(tarefa.etapaId);
      if (!etapa) continue;
      if (!tarefasPorEtapa.has(etapa.id)) tarefasPorEtapa.set(etapa.id, []);
      tarefasPorEtapa.get(etapa.id).push(tarefa);
    }
    const etapas = Array.from(tarefasPorEtapa, ([id, vinculadas]) => {
      const medicaoEtapa = resumoMedicao(vinculadas);
      const progresso = vinculadas.length === 1 ? vinculadas[0].progresso
        : (medicaoEtapa.temBaseValor ? medicaoEtapa.avancoFisico : null);
      const atrasada = vinculadas.some(tarefa => desviosPorId.get(tarefa.id)?.situacao === "atrasada");
      return { id, nome: etapasPorId.get(id).nome, progresso, atrasada };
    });
    const tarefasCriticas=prazo.linhas.filter(l=>!l.titulo&&l.situacao==="atrasada").sort((a,b)=>Number(b.desvio||0)-Number(a.desvio||0)).slice(0,5);
    const medidoFinanceiro=(resumo?.medicoes||[]).reduce((s,m)=>s+Number(m.valorPrevisto||0),0);
    const percentualMedido=Number(obra?.contractValue||0)>0?medidoFinanceiro/Number(obra.contractValue)*100:0;
    return{temPlano:!!plano&&executivas.length>0,tarefas:executivas,etapas,progresso:Math.round(medicao.avancoFisico||0),temBaseAvanco:medicao.temBaseValor,prazo:prazo.resumo,
      inicio:janela.ini,fimPlanejado:janela.fim,fimProjetado,tarefasCriticas,custos:{orcado,comprometido,recebido,aplicado,projecao,saldo:orcado-projecao,temOrcamento:!!previsaoCustos.budget,reconferir:previsaoCustos.rows.some(r=>r.revision&&!r.reviewValid),semInicio:acumulado.missingStart?.includes(obraId),restante:previsaoCustos.totals.remaining/100,reserva:previsaoCustos.totals.contingency/100,mudancas:previsaoCustos.totals.changeImpact/100},percentualMedido};
  },[data,resumo?.orc,resumo?.orcTotal,resumo?.medicoes,obraId,obra?.contractValue,hoje]);

  const indicadoresGerais=useMemo(()=>{
    const pendencias=(data.conferencias||[]).filter(c=>c.obraId===obraId).flatMap(c=>c.pendencias||[]).filter(p=>p.status!=="resolvida");
    return{pendencias:pendencias.length,criticas:pendencias.filter(p=>p.impacto==="critico").length,atrasadas:previsaoObra.prazo.atrasadas||0};
  },[data.conferencias,obraId,previsaoObra]);

  if (!obra || !resumo) {
    return (
      <div style={{padding:"var(--arcd-space-5)",textAlign:"center"}}>
        <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>Obra não encontrada.</p>
        <Btn v="ghost" onClick={onVoltar} full style={{marginTop:"var(--arcd-space-3)"}}>← Voltar</Btn>
      </div>
    );
  }

  // O statusMap do componente Obras é local a ele - aqui declaramos o nosso.
  const STATUS = {
    active: { l: "Ativa",     c: C.green  },
    paused: { l: "Pausada",   c: C.yellow },
    done:   { l: "Concluída", c: C.muted  },
  };
  const st = STATUS[obra.status] || STATUS.active;
  const margem = resumo.recebido - resumo.despesas;

  const abrirOneDrive = (url) => {
    if(!ehAdmin){showToast?.("Apenas administradores podem abrir os diretórios do OneDrive.","error");return;}
    try {
      const destino = new URL(String(url || "").trim());
      if (destino.protocol !== "https:") throw new Error("protocolo");
      window.open(destino.toString(), "_blank", "noopener,noreferrer");
    } catch (_) {
      showToast?.("Link do OneDrive inválido. Edite a obra e confira o endereço.", "error");
    }
  };

  const Par = ({ l, v, c }) => (
    <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-1)"}}>
      <span style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>{l}</span>
      <span style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:c||"var(--arcd-text-primary)",whiteSpace:"nowrap"}}>{v}</span>
    </div>
  );

  // Esta e uma funcao de renderizacao, nao um componente React aninhado.
  // Renderiza-la como <ExploradorArquivos/> criava um novo tipo de componente
  // a cada tecla, remontava o input e fazia o campo perder o foco.
  const renderExploradorArquivos=()=>{
    const pastas=itensPasta.filter(item=>item.type==="folder");
    const arquivos=itensPasta.filter(item=>item.type==="file").map(item=>({...item,nome:item.name}));
    const arquivosFallback=!carregandoPasta&&!itensPasta.length&&caminhoPastas.length<=1?(obra.documentosOneDrive||[]):[];
    return <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",minWidth:0}}>
      <div aria-label="Caminho da pasta" style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)",minWidth:0,overflowX:"auto",padding:"var(--arcd-space-half) var(--arcd-space-0) var(--arcd-space-1)",scrollbarWidth:"thin"}}>
        {caminhoPastas.map((pasta,indice)=><span key={pasta.id} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)",minWidth:0,flex:"0 0 auto"}}>{indice>0&&<span style={{color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>›</span>}<StandardButton variant="secondary" onClick={()=>navegarCaminhoPasta(indice)} title={pasta.nome} style={{maxWidth:220,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{pasta.nome}</StandardButton></span>)}
      </div>
      <div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-2)",alignItems:"end",minWidth:0}}>
        <div style={{flex:"1 1 260px",minWidth:0}}><Inp label={`Nova pasta em ${pastaAtual?.nome||"Arquivos da obra"}`} value={novaPasta} onChange={setNovaPasta} placeholder="Ex.: Projetos estruturais"/></div>
        <Btn v="info" onClick={criarSubpasta} disabled={!novaPasta.trim()||criandoPasta} style={{flex:"0 0 auto",maxWidth:"100%"}}><Ic n="folder"/> {criandoPasta?"Criando...":"Criar pasta"}</Btn>
      </div>
      <div style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",paddingTop:"var(--arcd-space-3)",minWidth:0}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",marginBottom:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>Conteúdo da pasta</p>{!carregandoPasta&&<span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",whiteSpace:"nowrap"}}>{contar(pastas.length,"pasta","pastas")} · {contar(arquivos.length||arquivosFallback.length,"arquivo","arquivos")}</span>}</div>
        {carregandoPasta?<LoadingState label="pastas e arquivos"/>:<>
          {!!pastas.length&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,210px),1fr))",gap:"var(--arcd-space-2)",marginBottom:"var(--arcd-space-2)"}}>{pastas.map(pasta=><StandardButton variant="secondary" key={pasta.id} onClick={()=>abrirPastaInterna(pasta)} title={`Abrir ${pasta.name}`} className="w-full min-w-0 justify-start text-left"><span style={{flex:"0 0 auto",color:"var(--arcd-action-primary)"}}><Ic n="folder"/></span><span style={{flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{pasta.name}</span><span style={{flex:"0 0 auto",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-body)"}}>›</span></StandardButton>)}</div>}
          {!!arquivos.length&&<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>{arquivos.map(doc=>linkDocumentoObra(doc))}</div>}
          {!arquivos.length&&!!arquivosFallback.length&&<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>{arquivosFallback.map(doc=>linkDocumentoObra(doc))}</div>}
          {!pastas.length&&!arquivos.length&&!arquivosFallback.length&&<div style={{padding:"var(--arcd-space-5) var(--arcd-space-2)",textAlign:"center",border:"var(--arcd-border-width) dashed var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)"}}><Ic n="folder" color={C.muted}/><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-1)"}}>Esta pasta está vazia</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Crie uma subpasta ou carregue um arquivo aqui.</p></div>}
        </>}
      </div>
    </div>;
  };

  const abrirModuloDaObra = destino => {
    const target=workNavigationTarget(destino,ehAdmin);
    if(!target){showToast("Esta área não está disponível. Volte à visão geral da obra.","error");setAbaConteudo("geral");return;}
    setWorkContextObra(obraId);
    if(target.global){onTab(target.id);return;}
    setGrupoMenuObra(target.group);
    const chaves={rdo:"arcd_rdo_obra",conferencia:"arcd_conferencia_obra",plan:"arcd_plan_obra",orc:"arcd_orc_obra",med:"arcd_med_obra",cmp:"arcd_compras_obra",est:"arcd_estoque_obra",dre:"arcd_dre_obra",ponto:"arcd_ponto_obra",equipe:"arcd_equipe_obra",terc:"arcd_terceiros_obra",equip:"arcd_equipamentos_obra",licenca:"arcd_licenca_obra"};
    if(chaves[destino])sessionContext.setItem(chaves[destino],obraId);
    setAbaConteudo(destino);
  };

  const acoesVisaoGeral = [
    previsaoObra.custos.temOrcamento && previsaoObra.custos.saldo < 0 && {
      destino: "dre", texto: "Conferir risco de estouro do orçamento",
      detalhe: `${fmt(Math.abs(previsaoObra.custos.saldo))} acima do orçamento na previsão`,
    },
    indicadoresGerais.atrasadas > 0 && {
      destino: "plan", texto: "Revisar atrasos no planejamento",
      detalhe: contar(indicadoresGerais.atrasadas, "tarefa atrasada", "tarefas atrasadas"),
    },
    indicadoresGerais.pendencias > 0 && {
      destino: "conferencia", texto: "Revisar pendências de conferência",
      detalhe: indicadoresGerais.criticas ? contar(indicadoresGerais.criticas, "pendência crítica", "pendências críticas")
        : contar(indicadoresGerais.pendencias, "pendência aberta", "pendências abertas"),
    },
    resumo.abaixoMin > 0 && {
      destino: "est", texto: "Conferir estoque mínimo",
      detalhe: contar(resumo.abaixoMin, "material abaixo do mínimo", "materiais abaixo do mínimo"),
    },
    resumo.cmp.aReceber > 0.01 && {
      destino: "cmp", texto: "Acompanhar compras a entregar",
      detalhe: `${fmt(resumo.cmp.aReceber)} em compras a entregar`,
    },
  ].filter(Boolean);

  const secoesVisaoGeral = [
    ["resumo", "Resumo"],
    ["detalhes", "Detalhes gerais"],
    ["arquivos", ehAdmin ? "Arquivos da obra" : "Enviar e organizar arquivos"],
    ["diarios", "Diário de obra"],
    ["cliente", "Dados do cliente"],
    ["tarefas", "Próximas tarefas"],
    ["pagamentos", "Próximos recebimentos"],
    ["financeiro", "Financeiro"],
    ["equipe", "Equipe"],
    ["orcamento", "Orçamento"],
    ["compras", "Compras"],
    ["estoque", "Estoque"],
    ["medicoes", "Medições"],
    ["atividade", "Atualizações da obra"],
  ];
  const titulosSecoes = new Map(secoesVisaoGeral);
  const secaoAtual = titulosSecoes.has(secaoVisaoGeral) ? secaoVisaoGeral : "resumo";
  const renderSecao = (id, children, atalho) => (
    <TabsContent key={id} value={id} className="work-overview-section">
      <section className="mrc-box">
        <header className="mrc-box__header"><h2>{titulosSecoes.get(id)}</h2></header>
        <div className="work-overview-section__body">
          {children}
          {atalho && <StandardButton variant="secondary" onClick={() => abrirModuloDaObra(atalho)}>
            Abrir {workNavigationTarget(atalho, ehAdmin)?.label || "visão geral"}
          </StandardButton>}
        </div>
      </section>
    </TabsContent>
  );

  const barra = (pct, cor) => (
    <div style={{marginTop:"var(--arcd-space-2)",height:6,background:"var(--arcd-border-default)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}>
      <div style={{height:"100%",width:`${Math.min(100,Math.max(0,pct))}%`,
                   background:cor,borderRadius:"var(--arcd-radius-pill)"}}/>
    </div>
  );

  const painelOrcamento = exibindoOrcamento && (
    <Suspense fallback={<LoadingState label="orçamento"/>}>
      <Orcamento key={obraId} data={dadosObra} update={atualizarDadosObra} showToast={showToast}
        obraIdFixo={obraId} currentUser={currentUser} todasObras={data.obras}
        todosOrcamentosGlobais={data.orcamentos} todosPlanosGlobais={data.planos}/>
    </Suspense>
  );
  const mostraResumoAberto = abaConteudo === "geral" && !orcamentoNaVisaoGeral;
  const acoesCapa = <>
    <Btn v="ghost" onClick={()=>inputCapaRef.current?.click()} disabled={enviandoCapa||removendoCapa}>{enviandoCapa?"Enviando...":obra.capaUrl?"Alterar imagem":"Adicionar imagem"}</Btn>
    {ehAdmin && dispatchCommand && obra.capaUrl && <RecordMore label="Mais ações da capa">
      <Btn v="danger" size="sm" disabled={enviandoCapa||removendoCapa} onClick={()=>setCapaParaRemover({obraId,url:obra.capaUrl})}>Remover capa</Btn>
    </RecordMore>}
  </>;
  const resumoAcoesObra = (abaConteudo!=="geral" || obra.capaUrl)&&<details className="work-detail-summary" data-overview={mostraResumoAberto} open={mostraResumoAberto}><summary>Resumo e ações da obra</summary>
        {abaConteudo!=="geral"&&<div className="work-detail-summary__actions">{acoesCapa}<Btn onClick={onEditarObra}><Ic n="edit" s={14}/> Editar obra</Btn></div>}
        {obra.capaUrl&&<img className="work-detail-image" src={obra.capaUrl} alt={`Imagem de ${obra.name}`}/>}
</details>;

  return (
    <div className="anim work-detail-workspace" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      <div className="work-detail-context">
        {exibindoOrcamento ? <div className="work-detail-budget-context">
          <Btn v="ghost" onClick={onVoltar}>Todas as obras</Btn>
          {resumoAcoesObra}
        </div> : <Btn v="ghost" onClick={onVoltar}>Todas as obras</Btn>}
        <PageHeader className="workspace-header" title={obra.name}
          description={[obra.cliente,obra.engineer&&`Eng. ${obra.engineer}`].filter(Boolean).join(" · ")}
          primaryAction={abaConteudo==="geral"&&<Btn onClick={onEditarObra}><Ic n="edit" s={14}/> Editar obra</Btn>}
          secondaryActions={abaConteudo==="geral"&&acoesCapa}>
          <div className="work-detail-status"><Badge color={st.c}>{st.l}</Badge>{resumo.fase&&<span>{resumo.fase.nome}</span>}</div>
        </PageHeader>
        <input ref={inputCapaRef} type="file" accept="image/*" style={{display:"none"}}
          onChange={event=>{const file=event.target.files?.[0];if(file)enviarCapa(file);event.target.value="";}}/>
        {ehAdmin && capaParaRemover?.obraId === obraId && <DesignSystemDialog open size="compact" title="Remover capa da obra"
          onOpenChange={()=>{if(!removendoCapa)setCapaParaRemover(null);}}
          footer={<>
            <DesignSystemButton variant="secondary" disabled={removendoCapa} onClick={()=>setCapaParaRemover(null)}>Cancelar</DesignSystemButton>
            <DesignSystemButton variant="danger" disabled={removendoCapa} loading={removendoCapa} onClick={removerCapa}>Remover capa</DesignSystemButton>
          </>}>
          <p>A obra {obra.name} volta a exibir o fundo padrão. O arquivo da imagem continua no local de armazenamento.</p>
        </DesignSystemDialog>}
        {!exibindoOrcamento && resumoAcoesObra}

      {/* Navegação compacta em dois níveis. O primeiro nível acompanha a
          largura da tela; o segundo mostra apenas os módulos do grupo ativo. */}
      {(()=>{const grupos=workNavigationGroups(ehAdmin);const grupo=grupos.find(g=>g.id===grupoMenuObra)||grupos[0];return <div className="work-detail-navigation" style={{marginBottom:"var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
        <label className="work-detail-navigation__mobile"><span>Telas da obra</span><SelectControl aria-label="Telas da obra" value={abaConteudo} onChange={event=>{const id=event.target.value;const owner=grupos.find(group=>group.itens.some(item=>item[0]===id));if(!owner)return;setGrupoMenuObra(owner.id);const item=owner.itens.find(entry=>entry[0]===id);if(["geral","arquivos","portal","qualidade","seguranca"].includes(id))setAbaConteudo(id);else if(item?.[2])abrirModuloDaObra(item[2]);}}>{grupos.map(group=><optgroup key={group.id} label={group.label}>{group.itens.map(([id,label])=><option key={id} value={id}>{label}</option>)}</optgroup>)}</SelectControl></label>
        <div className="work-detail-navigation__desktop"><TabRow label="Áreas da obra" equal tabs={grupos.map(g=>[g.id,g.label])} active={grupoMenuObra} onChange={id=>{const first=grupos.find(group=>group.id===id)?.itens[0];if(first)abrirModuloDaObra(first[0]);}}/>
        {grupo.id!=="geral"&&<TabRow label="Telas da obra" equal tabs={grupo.itens.map(([id,label])=>[id,label])} active={abaConteudo} onChange={id=>{const item=grupo.itens.find(([iid])=>iid===id);if(["arquivos","portal","qualidade","seguranca"].includes(id))setAbaConteudo(id);else if(item?.[2])abrirModuloDaObra(item[2]);}}/>}
        </div>
      </div>;})()}
      </div>

      {!workNavigationTarget(abaConteudo,ehAdmin)&&<div role="alert"><p>Esta tela da obra não está disponível.</p><StandardButton onClick={()=>abrirModuloDaObra("geral")}>Voltar à visão geral</StandardButton></div>}
      {abaConteudo==="medicoes"&&<StandardButton onClick={()=>abrirModuloDaObra("medicoes")}>Abrir medições a faturar</StandardButton>}
      {abaConteudo==="geral"?<Tabs value={secaoAtual} onValueChange={setSecaoVisaoGeral} activationMode="manual" className="work-overview-tabs">
        <TabsList ref={faixaVisaoGeral} aria-label="Informações da obra" className="work-overview-tabs__list">
          {secoesVisaoGeral.map(([id, titulo]) => <TabsTrigger key={id} value={id} className="work-overview-tabs__trigger">{titulo}</TabsTrigger>)}
        </TabsList>
      <TabsContent value="resumo" className="work-overview-tabs__summary">
      <div className="page-hero__stats work-overview-metrics" role="group" aria-label="Indicadores da obra">
        {[
          ["Orçado", previsaoObra.custos.temOrcamento ? fmt(previsaoObra.custos.orcado) : null, "Sem orçamento aprovado"],
          ["Comprometido em compras", fmt(resumo.cmp.comprado)],
          ["Custo reconhecido", fmt(resumo.despesas)],
          ["Avanço físico", previsaoObra.temBaseAvanco ? pct1(previsaoObra.progresso) : null, "Sem base de valor"],
        ].map(([label, value, missing]) => <div className="page-hero__stat" key={label}>
          <p className="page-hero__stat-label">{label}</p>
          {value == null ? <p className="page-hero__stat-detail">{missing}</p> : <p className="page-hero__stat-value">{value}</p>}
        </div>)}
      </div>

      <div className="work-overview-grid">
        <section className="mrc-box" aria-labelledby="work-stage-heading">
          <header className="mrc-box__header">
            <h2 id="work-stage-heading">Avanço por etapa</h2>
            <StandardButton variant="secondary" onClick={() => abrirModuloDaObra("plan")}>Abrir planejamento</StandardButton>
          </header>
          {previsaoObra.etapas.length ? <table className="arcd-data-table__table work-overview-table" aria-labelledby="work-stage-heading">
            <thead><tr><th scope="col">Etapa</th><th scope="col">Situação</th><th scope="col" data-align="end">Avanço</th></tr></thead>
            <tbody>{previsaoObra.etapas.map(({id, nome, progresso, atrasada}) => <tr key={id}>
              <th scope="row">{nome}</th>
              <td data-overdue={atrasada || undefined}>{atrasada ? "Em atraso" : progresso >= 100 ? "Concluída" : progresso > 0 ? "Em andamento" : progresso === 0 ? "Sem avanço" : "Sem base"}</td>
              <td data-align="end">{progresso == null ? "Sem base" : <div className="work-overview-progress">
                <progress aria-label={`Avanço de ${nome}`} max={100} value={progresso}/>
                <span>{pct1(progresso)}</span>
              </div>}</td>
            </tr>)}</tbody>
          </table> : <p className="work-overview-panel__message">Nenhuma etapa do orçamento está vinculada ao planejamento desta obra.</p>}
        </section>

        <section className="mrc-box" aria-labelledby="work-next-heading">
          <header className="mrc-box__header"><h2 id="work-next-heading">Próximas ações</h2></header>
          {acoesVisaoGeral.length ? <ul className="work-overview-actions">
            {acoesVisaoGeral.map(({destino, texto, detalhe}) => <li key={destino}>
              <RecordAction layout="row" style={{"--record-columns":"minmax(0, 1fr) auto"}} onClick={() => abrirModuloDaObra(destino)}>
                <span><strong>{texto}</strong><small>{detalhe}</small></span><span aria-hidden="true">›</span>
              </RecordAction>
            </li>)}
          </ul> : <p className="work-overview-panel__message">Nenhuma ação prioritária registrada.</p>}
        </section>
      </div>

      <TaskDisclosure summary="Previsão executiva da obra">
      <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:`var(--arcd-border-width) solid ${previsaoObra.prazo.atrasadas||previsaoObra.custos.saldo<0?"var(--arcd-danger-text)":"var(--arcd-action-primary)"}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",marginBottom:"var(--arcd-space-3)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Previsão executiva da obra</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>O avanço oficial vem do boletim técnico aprovado. A evolução informada no Planejamento pode ser diferente.</p></div><Btn size="sm" v="ghost" onClick={()=>abrirModuloDaObra("plan")}>Abrir planejamento</Btn></div>
        {!previsaoObra.temPlano?<div style={{marginTop:"var(--arcd-space-2)",background:"color-mix(in srgb, var(--arcd-warning-text) 4%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 33%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-warning-text)"}}>A obra ainda não possui cronograma executável.</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Crie ou sincronize o planejamento com o orçamento para habilitar previsão de prazo e avanço ponderado.</p></div>:<>
          <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}>{[
            ["Avanço físico",`${previsaoObra.progresso}%`,C.blue],
            ["Desvio de prazo",`${previsaoObra.prazo.desvioObra>0?"+":""}${contar(previsaoObra.prazo.desvioObra||0,"dia","dias")}`,previsaoObra.prazo.desvioObra>0?C.red:C.green],
            ["Conclusão prevista",previsaoObra.fimProjetado?fmtDate(previsaoObra.fimProjetado):"Sem data",previsaoObra.prazo.desvioObra>0?C.orange:C.green],
            ["Medição financeira",`${Math.min(999,previsaoObra.percentualMedido).toFixed(1)}%`,C.purple],
          ].map(([l,v,c])=><div key={l} style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{l}</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:c,marginTop:"var(--arcd-space-half)"}}>{v}</p></div>)}</div>
          {previsaoObra.tarefasCriticas.length>0&&<div style={{marginTop:"var(--arcd-space-2)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",paddingTop:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-danger-text)",textTransform:"uppercase"}}>Maiores atrasos medidos</p>{previsaoObra.tarefasCriticas.map(t=><div key={t.id} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-1)"}}><span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.nome}</span><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-danger-text)",whiteSpace:"nowrap"}}>+{t.desvio} dias · {Number(t.pctMedido||0).toFixed(0)}%</b></div>)}</div>}
        </>}
        <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",paddingTop:"var(--arcd-space-2)"}}>{[
          ["Orçado",previsaoObra.custos.orcado,C.blue],["Comprometido",previsaoObra.custos.comprometido,C.orange],
          ["Recebido na obra",previsaoObra.custos.recebido,C.purple],["Custo final estimado",previsaoObra.custos.projecao,previsaoObra.custos.temOrcamento&&previsaoObra.custos.projecao>previsaoObra.custos.orcado?C.red:C.green],
        ].map(([l,v,c])=><div key={l}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{l}</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:c,marginTop:"var(--arcd-space-half)"}}>{fmt(v)}</p></div>)}</div>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>Custo final = incorrido + restante ({fmt(previsaoObra.custos.restante)}) + reserva ({fmt(previsaoObra.custos.reserva)}) + mudanças adicionais ({fmt(previsaoObra.custos.mudancas)}). Confira a memória em Financeiro → Custos por etapa.</p>
        {(!previsaoObra.custos.temOrcamento||previsaoObra.custos.reconferir||previsaoObra.custos.semInicio)&&<p role="status" style={{color:"var(--arcd-warning-text)",fontSize:"var(--arcd-type-label)"}}>{!previsaoObra.custos.temOrcamento?"Sem orçamento de controle aprovado; comparação indisponível. ":""}{previsaoObra.custos.reconferir?"Revisões preservadas; reconferir a base atual. ":""}{previsaoObra.custos.semInicio?"Sem início válido; custos de ponto e equipamentos incompletos.":""}</p>}
        {previsaoObra.custos.temOrcamento&&previsaoObra.custos.saldo<0&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-danger-text)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-2)"}}>Risco de estouro: previsão supera o orçamento em {fmt(Math.abs(previsaoObra.custos.saldo))}.</p>}
      </div>

      </TaskDisclosure>

      <TaskDisclosure summary="Mudanças e aditivos">
        <AditivosContrato obra={obra} data={data} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast}/>
      </TaskDisclosure>

      {/* POP-UP DE CHEGADA: material a caminho que a obra ainda nao confirmou.
          A equipe de campo confirma aqui - o material entra no estoque sozinho. */}
      {update && resumo.pedAbertos.length > 0 && (
        <div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 5%, transparent)",border:"1.5px solid color-mix(in srgb, var(--arcd-action-primary) 33%, transparent)",
                     borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",marginBottom:"var(--arcd-space-2)"}}>
          <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",marginBottom:"var(--arcd-space-2)"}}>
            <Ic n="alert" s={16} color={C.blue}/>
            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>
              O material já chegou na obra?
            </p>
          </div>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-2)",lineHeight:"var(--arcd-line-height-normal)"}}>
            Tem {contar(resumo.pedAbertos.length,"pedido","pedidos")} a caminho. Ao confirmar a chegada,
            o material entra no estoque automaticamente.
          </p>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
            {resumo.pedAbertos.map(p => {
              const forn = (data.fornecedores||[]).find(f => f.id === p.fornecedorId);
              const nItens = (p.itens||[]).filter(i => Number(i.qtd||0) > Number(i.qtdRecebida||0)).length;
              return (
                <div key={p.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                     gap:"var(--arcd-space-2)",background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <div style={{minWidth:0,flex:1}}>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Pedido {p.numero}</p>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-0)"}}>
                      {forn?.nome || "Fornecedor não informado"} · {contar(nItens, "item a receber", "itens a receber")}
                    </p>
                  </div>
                  <Btn size="sm" onClick={() => setChegadaModal(p)}>Chegou</Btn>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Confirmacao da chegada: o mesmo modal do "Receber" de Compras (R6) */}
      {chegadaModal && (
        <Suspense fallback={<Modal title={`Confirmar chegada - pedido ${chegadaModal.numero}`} onClose={()=>!chegadaEnviando&&setChegadaModal(null)}><LoadingState label="recebimento"/></Modal>}>
          <ModalRecebimentoCompras pedido={chegadaModal} titulo={`Confirmar chegada - pedido ${chegadaModal.numero}`}
            obraNome={(data.obras||[]).find(item=>item.id===chegadaModal.obraId)?.name}
            onClose={() => !chegadaEnviando && setChegadaModal(null)} onReceber={confirmarChegada} attempt={tentativaChegada(chegadaModal)}
            nomeMat={id => (data.materiais||[]).find(m => m.id === id)?.descricao || "Material"}
            nomeForn={id => (data.fornecedores||[]).find(f => f.id === id)?.nome || "-"}/>
        </Suspense>
      )}

      </TabsContent>

      {renderSecao("detalhes", <>
        <div style={{display:"flex",justifyContent:"flex-end",marginBottom:"var(--arcd-space-2)"}}><Btn size="sm" v="ghost" onClick={onEditarObra}><Ic n="edit"/> Editar dados da obra</Btn></div>
        <div style={{display:"grid",gridTemplateColumns:cols(2,3,3),gap:"var(--arcd-space-2)"}}>
          {[["Tipo de contrato", CONTRACT_LABELS[obra.contractType]||obra.contractType],
            ["Valor do contrato", obra.contractValue>0?fmt(obra.contractValue):"-"],
            ["Área construída", Number(obra.areaM2)>0?`${obra.areaM2} m2`:"-"],
            ["Início", obra.contractStart?fmtDate(obra.contractStart):(obra.startDate?fmtDate(obra.startDate):"-")],
            ["Término previsto", obra.contractEnd?fmtDate(obra.contractEnd):"-"],
            ["Condomínio", obra.condominioNome?`${obra.condominioNome}${obra.quadra||obra.lote?` · Qd. ${obra.quadra||"-"} · Lt. ${obra.lote||"-"}`:""}`:"Fora de condomínio / não informado"],
            ["Endereço", obra.address||"-"]].map(([l,v])=>(
            <div key={l}>
              <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>{l}</p>
              <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{v}</p>
            </div>
          ))}
        </div>
        {(() => {
          const prz = prazoObra(obra);
          if (!prz) return null;
          return (
            <div style={{marginTop:"var(--arcd-space-3)"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:"var(--arcd-space-half)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Prazo decorrido</p>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:prz.cor}}>{prz.rotulo}</p>
              </div>
              {barra(prz.pct, prz.cor)}
            </div>
          );
        })()}
      </>)}

      {renderSecao("arquivos", <>
        {ehAdmin&&obra.oneDriveUrl ? (
          <>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginBottom:"var(--arcd-space-2)"}}>
              Projetos, contratos e documentos desta obra ficam armazenados e editáveis no OneDrive.
            </p>
            <Btn v="ghost" full onClick={() => abrirOneDrive(obra.oneDriveUrl)}>
              <Ic n="folder" /> Abrir pasta da obra ↗
            </Btn>
            <div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>
              <Inp value={novaPasta} onChange={setNovaPasta} placeholder="Nome da nova pasta" />
              <Btn v="ghost" onClick={criarSubpasta}>Criar pasta</Btn>
            </div>
            <Btn full onClick={()=>inputDocumentoRef.current?.click()} disabled={enviandoDocumento} style={{marginTop:"var(--arcd-space-2)"}}>
              <Ic n="file" /> {enviandoDocumento?"Enviando...":"Enviar documento"}
            </Btn>
            <input ref={inputDocumentoRef} type="file" style={{display:"none"}} onChange={e=>{enviarDocumento(e.target.files?.[0]);e.target.value="";}}/>
          </>
        ) : ehAdmin ? (
          <>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginBottom:"var(--arcd-space-2)"}}>
              Esta obra ainda não tem uma subpasta vinculada. Abra a pasta geral, crie a pasta da obra e depois cole o link ao editar o cadastro.
            </p>
            <Btn v="ghost" full onClick={() => abrirOneDrive(data.config?.oneDriveRootUrl)}>
              <Ic n="folder" /> Abrir pasta geral ↗
            </Btn>
          </>
        ) : <>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginBottom:"var(--arcd-space-2)"}}>Você pode criar pastas e enviar documentos pelo ArcD. A abertura e a navegação direta no OneDrive são exclusivas da administração.</p>
          <div style={{display:"flex",gap:"var(--arcd-space-1)"}}><Inp value={novaPasta} onChange={setNovaPasta} placeholder="Nome da nova pasta"/><Btn v="ghost" onClick={criarSubpasta}>Criar pasta</Btn></div>
          <Btn full onClick={()=>inputDocumentoRef.current?.click()} disabled={enviandoDocumento} style={{marginTop:"var(--arcd-space-2)"}}><Ic n="file"/> {enviandoDocumento?"Enviando...":"Enviar documento"}</Btn>
          <input ref={inputDocumentoRef} type="file" style={{display:"none"}} onChange={e=>{enviarDocumento(e.target.files?.[0]);e.target.value="";}}/>
        </>}
        <div style={{marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",marginBottom:"var(--arcd-space-1)"}}>Documentos disponíveis</p>{!(obra.documentosOneDrive||[]).length?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum documento enviado pelo ArcD.</p>:(obra.documentosOneDrive||[]).map(doc=>linkDocumentoObra(doc,true))}</div>
      </>)}

      {renderSecao("diarios", <>
        {(() => {const lista=(data.rdos||[]).filter(r=>r.obraId===obraId).sort((a,b)=>(b.data||"").localeCompare(a.data||"")).slice(0,3);return <>
          {lista.length?lista.map(r=><div key={r.id} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-1) var(--arcd-space-0)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><div><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>RDO-{String(r.codigo||0).padStart(3,"0")} · {fmtDate(r.data)}</b><p style={{fontSize:"var(--arcd-type-caption)",color:r.status==="concluido"?"var(--arcd-success-text)":"var(--arcd-warning-text)"}}>{r.status==="concluido"?"Concluído":"Em preparação"} · {contar((r.fotos||[]).length,"foto","fotos")}</p></div></div>):<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum relatório registrado para esta obra.</p>}
          <Btn full style={{marginTop:"var(--arcd-space-2)"}} onClick={()=>abrirModuloDaObra("rdo")}><Ic n="clipboard"/> Abrir histórico e registrar RDO</Btn>
        </>;})()}
      </>)}

      {/* Dados do cliente */}
      {renderSecao("cliente", (() => {
        const cli = obra.clienteId ? (data.comercial?.clientes||[]).find(item=>item.id===obra.clienteId) : undefined;
        if (!obra.cliente && !cli) return (
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Cliente não informado.</p><Btn size="sm" v="info" onClick={onEditarObra}><Ic n="plus"/> Cadastrar cliente</Btn></div>
        );
        return (
            <>{!cli&&<ScopeNote title="Contato cadastral">Confira o campo Cliente contratante nos detalhes da obra para consultar os contatos vinculados.</ScopeNote>}<div style={{display:"grid",gridTemplateColumns:cols(1,2,2),gap:"var(--arcd-space-2)"}}>
              {[["Nome", cli?.razaoSocial||cli?.nome||obra.cliente],
                ["Telefone", cli?.telefone||cli?.whatsapp||"-"],
                ["E-mail", cli?.email||"-"],
                ["Cidade", cli?.cidade||"-"]].map(([l,v])=>(
                <div key={l}>
                  <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>{l}</p>
                  <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{v}</p>
                </div>
              ))}
            </div><div style={{display:"flex",justifyContent:"flex-end",marginTop:"var(--arcd-space-2)"}}><Btn size="sm" v="info" onClick={onEditarObra}><Ic n="edit"/> Editar obra ou cliente</Btn></div></>
        );
      })())}

      {/* Proximas tarefas do cronograma */}
      {(() => {
        const plano = (data.planos||[]).find(p=>p.obraId===obraId);
        const orc = orcamentoDaObra(data, obraId);
        const tarefas = plano ? aplicarRollup(montarTarefas(plano, orc), orc)
          .filter(t=>!t.titulo && Number(t.progresso||0)<100)
          .sort((a,b)=>(a.inicio||"").localeCompare(b.inicio||""))
          .slice(0,5) : [];
        return (
          renderSecao("tarefas", <>
            {tarefas.length===0
              ? <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma tarefa pendente no cronograma.</p>
              : (
                <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                  {tarefas.map(t=>(
                    <div key={t.id} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",
                         alignItems:"center",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                      <div style={{minWidth:0,flex:1}}>
                        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",fontWeight:"var(--arcd-font-weight-semibold)",whiteSpace:"nowrap",
                                   overflow:"hidden",textOverflow:"ellipsis"}}>{t.nome}</p>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-0)"}}>
                          {t.inicio?fmtDate(t.inicio):"-"} a {t.fim?fmtDate(t.fim):"-"}
                        </p>
                      </div>
                      <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",flexShrink:0,
                            color:Number(t.progresso||0)>0?"var(--arcd-action-primary)":"var(--arcd-text-secondary)"}}>
                        {Number(t.progresso||0)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
          </>, "plan")
        );
      })()}

      {/* Próximos recebimentos do cliente */}
      {(() => {
        const pend = (data.medicoes||[])
          .filter(m=>m.obraId===obraId && statusRecebimentoMedicao(m)!=="recebida")
          .sort((a,b)=>(a.competencia||"").localeCompare(b.competencia||""))
          .slice(0,5);
        const total = pend.reduce((s,m)=>s+Number(m.valorPrevisto||0),0);
        return (
          renderSecao("pagamentos", <>
            {pend.length===0
              ? <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma parcela em aberto.</p>
              : (<>
                <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                  {pend.map(m=>(
                    <div key={m.id} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",
                         alignItems:"center",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                      <div style={{minWidth:0,flex:1}}>
                        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>
                          {m.descricao||m.competencia||"Parcela"}
                        </p>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-0)"}}>{m.competencia||"-"}</p>
                      </div>
                      <b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-action-primary)",flexShrink:0}}>{fmt(m.valorPrevisto)}</b>
                    </div>
                  ))}
                </div>
                <div style={{display:"flex",justifyContent:"space-between",marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)",
                             borderTop:"1.5px solid var(--arcd-border-default)"}}>
                  <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>Total em aberto</span>
                  <b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-success-text)"}}>{fmt(total)}</b>
                </div>
              </>)}
          </>, "medicoes")
        );
      })()}



      {renderSecao("financeiro", <>
        <Par l="Recebido" v={fmt(resumo.recebido)} c={C.green}/>
        <Par l="A receber" v={fmt(resumo.aReceber)} c={C.orange}/>
        <Par l="Despesas" v={fmt(resumo.despesas)} c={C.red}/>
        <div style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)"}}>
          <Par l="Resultado" v={fmt(margem)} c={margem >= 0 ? C.green : C.red}/>
        </div>
      </>, "dre")}

      {renderSecao("equipe", <>
        <Par l="Lotados nesta obra" v={`${resumo.equipe}`}/>
        <Par l="Presentes hoje" v={`${resumo.presentesHoje}`}
             c={resumo.presentesHoje > 0 ? C.green : C.muted}/>
        <Par l="Terceirizados" v={`${resumo.terceiros}`}/>
      </>, "ponto")}

      <TabsContent value="orcamento" className="work-overview-section">
        {painelOrcamento}
      </TabsContent>

      {renderSecao("compras", <>
        <Par l="Comprado" v={fmt(resumo.cmp.comprado)}/>
        <Par l="Recebido" v={fmt(resumo.cmp.recebido)} c={C.blue}/>
        <Par l="Aplicado" v={fmt(resumo.cmp.aplicado)} c={C.green}/>
        <Par l="Pedidos em aberto" v={`${resumo.pedAbertos.length}`}
             c={resumo.pedAbertos.length ? C.orange : C.muted}/>
      </>, "cmp")}

      {renderSecao("estoque", <>
        <Par l="Itens com saldo" v={`${resumo.itensEstoque}`}/>
        <Par l="Valor parado" v={fmt(resumo.valorEstoque)} c={C.yellow}/>
        <Par l="Abaixo do mínimo" v={`${resumo.abaixoMin}`}
             c={resumo.abaixoMin ? C.red : C.green}/>
      </>, "est")}

      {renderSecao("medicoes", <>
        <Par l="Emitidas" v={`${resumo.medicoes.length}`}/>
        <Par l="Recebidas" v={`${resumo.medicoes.filter(m=>statusRecebimentoMedicao(m)==="recebida").length}`} c={C.green}/>
        <Par l="Em aberto" v={fmt(resumo.aReceber)} c={C.orange}/>
      </>, "medicoes")}

      {renderSecao("atividade", <>
        {atualizacoesObra.length===0?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma atualização registrada ainda.</p>:<div style={{display:"flex",flexDirection:"column"}}>{atualizacoesObra.map((e,i)=>{const d=new Date(e.at);const hora=d.getHours()===0&&d.getMinutes()===0?"":d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});const cor=e.tipo==="removeu"?C.red:e.tipo==="criou"?C.green:e.tipo==="operacao"?C.orange:C.blue;return <div key={e.id} style={{display:"grid",gridTemplateColumns:"34px minmax(0,1fr) auto",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderTop:i?"var(--arcd-border-width) solid var(--arcd-border-default)":"none",alignItems:"start"}}><span style={{width:30,height:30,borderRadius:"var(--arcd-radius-pill)",display:"grid",placeItems:"center",background:`${cor}12`,color:cor,fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{String(e.responsavel||"S").split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase()}</span><div style={{minWidth:0}}><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",lineHeight:"var(--arcd-line-height-normal)"}}>{e.texto}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Responsável: <strong style={{color:"var(--arcd-text-primary)"}}>{e.responsavel}</strong></p></div><div style={{textAlign:"right",whiteSpace:"nowrap"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{d.toLocaleDateString("pt-BR")}</p>{hora&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{hora}</p>}{e.valor>0&&<p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-success-text)",marginTop:"var(--arcd-space-half)"}}>{fmt(e.valor)}</p>}</div></div>;})}</div>}
      </>)}
      </Tabs>:<div style={{paddingTop:"var(--arcd-space-1)"}}>
        {abaConteudo==="orc"&&painelOrcamento}
        {abaConteudo==="plan"&&<Suspense fallback={<LoadingState label="planejamento"/>}><Planejamento data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser} dispatchCommand={dispatchCommand}/></Suspense>}
        {abaConteudo==="rdo"&&<Suspense fallback={<LoadingState label="diário de obra"/>}><DiarioObra data={dadosObra} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId} dispatchCommand={dispatchCommand}/></Suspense>}
        {abaConteudo==="qualidade"&&<Qualidade data={dadosObra} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId} dispatchCommand={dispatchCommand}/>}
        {abaConteudo==="seguranca"&&<SegurancaObra data={dadosObra} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId} dispatchCommand={dispatchCommand}/>}
        {abaConteudo==="conferencia"&&<Suspense fallback={<LoadingState label="conferência"/>}><Conferencia data={dadosObra} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId} dispatchCommand={dispatchCommand}/></Suspense>}
        {abaConteudo==="med"&&<MedicaoEvolucao data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser} dispatchCommand={dispatchCommand}
          onAbrirPlanejamento={()=>abrirModuloDaObra("plan")}
          onAbrirTerceiro={(contratoId,novaMedicao)=>{setTerceiroAlvo({contratoId,novaMedicao,nonce:Date.now()});setGrupoMenuObra("rh");abrirModuloDaObra("terc");}}/>}
        {abaConteudo==="cmp"&&<Suspense fallback={<LoadingState label="compras"/>}><Compras data={dadosObra} update={atualizarDadosObra} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId} dispatchCommand={dispatchCommand}/></Suspense>}
        {abaConteudo==="est"&&<Suspense fallback={<LoadingState label="estoque"/>}><Estoque data={dadosObra} update={atualizarDadosObra} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId}/></Suspense>}
        {abaConteudo==="dre"&&<DRE data={dadosObra} reconciliationData={data} update={update} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId} dispatchCommand={dispatchCommand}/>}
        {abaConteudo==="ponto"&&<Ponto data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchCommand}/>}
        {abaConteudo==="equipe"&&<Suspense fallback={<LoadingState label="equipe"/>}><EquipeView data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} dispatchCommand={dispatchCommand} currentUser={currentUser} onTab={onTab}/></Suspense>}
        {abaConteudo==="terc"&&<Suspense fallback={<LoadingState label="terceiros"/>}><Terceiros data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser} dispatchCommand={dispatchCommand} contratoInicial={terceiroAlvo}/></Suspense>}
        {abaConteudo==="equip"&&<Suspense fallback={<LoadingState label="equipamentos"/>}><Equipamentos data={dadosObra} update={atualizarDadosObra} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchCommand} obraIdFixo={obraId}/></Suspense>}
        {abaConteudo==="licenca"&&<Suspense fallback={<LoadingState label="licenciamento"/>}><Licenciamento data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser} dispatchCommand={dispatchCommand}/></Suspense>}
        {abaConteudo==="portal"&&ehAdmin&&<PublicationReview domains={portalReview} busy={portalBusy} onClose={()=>setPortalReview(null)} onConfirm={publicarPortalSeguro}/>}
        {abaConteudo==="portal"&&ehAdmin&&<div style={{display:"grid",gap:"var(--arcd-space-3)"}}>
          <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:`var(--arcd-border-width) solid ${portal.ativo?"var(--arcd-success-text)":"var(--arcd-text-secondary)"}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-3)",flexWrap:"wrap"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Experiência do cliente</p><h2 style={{fontSize:"var(--arcd-type-section-title)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>Portal transparente da obra</h2><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",maxWidth:690,lineHeight:"var(--arcd-line-height-normal)"}}>Escolha exatamente o que o cliente poderá consultar. Dados bancários, PIX, margem, conciliação e observações internas permanecem privados. Administração e equipe pode liberar nomes, folha por funcionário, reservas e ponto da obra para perfis autorizados; confira as opções antes de publicar.</p></div><Btn v={portal.ativo?"danger":"success"} disabled={portalBusy} onClick={alternarPortal}><Ic n={portal.ativo?"x":"check"}/> {portal.ativo?"Desativar acesso":"Ativar portal"}</Btn></div>
            <div style={{marginTop:"var(--arcd-space-3)"}}><Inp label="Mensagem de abertura" value={portal.mensagem||""} onChange={v=>atualizarPortal({mensagem:v})} placeholder="Ex.: Sua obra avança com qualidade e segurança."/></div>
            <div style={{marginTop:"var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-2)"}}>Informações publicadas</p><div style={{display:"grid",gridTemplateColumns:cols(1,2,4),gap:"var(--arcd-space-2)"}}>{[
              ["publicarFotos","Diários e fotos","Relatos, serviços e fotos dos diários concluídos",portal.publicarFotos!==false],
              ["publicarCronograma","Cronograma","Etapas, datas e progresso",portal.publicarCronograma!==false],
              ["publicarFinanceiro","Medições","Parcelas e recebimentos",!!portal.publicarFinanceiro],
              ["publicarDocumentos","Documentos","Arquivos liberados",portal.publicarDocumentos!==false],
              ["publicarCaixaObra","Caixa da obra","Saldo, aportes e despesas",!!portal.publicarCaixaObra],
              ["publicarAdministracaoEquipe","Administração e equipe","Taxa do contrato, folha por funcionário, reservas e ponto da obra",!!portal.publicarAdministracaoEquipe],
              ["publicarCustos","Gastos por categoria","Custo reconhecido e pagamentos, sem dados individuais",!!portal.publicarCustos],
              ["publicarOrcamentoEtapas","Previsto e realizado por etapa","Orçamento aprovado e custos apropriados",!!portal.publicarOrcamentoEtapas],
              ["publicarNotasFiscais","Notas fiscais","Fornecedor, valores e situação",!!portal.publicarNotasFiscais],
              ["publicarCompras","Compras","Pedidos, itens e entregas",!!portal.publicarCompras],
              ["publicarCotacoes","Cotações","Propostas, preços e prazos",!!portal.publicarCotacoes],
            ].map(([k,l,sub,checked])=><label key={k} style={{display:"grid",gridTemplateColumns:"18px minmax(0,1fr)",columnGap:"var(--arcd-space-2)",alignItems:"start",padding:"var(--arcd-space-2) var(--arcd-space-3)",minHeight:58,border:`var(--arcd-border-width) solid ${checked?"var(--arcd-action-primary)":"var(--arcd-border-default)"}`,borderRadius:"var(--arcd-box-radius)",background:checked?"color-mix(in srgb, var(--arcd-action-primary) 3%, transparent)":"var(--arcd-surface-muted)",cursor:"pointer",color:"var(--arcd-text-primary)"}}><ChoiceControl type="checkbox" checked={checked} onChange={e=>atualizarPortal({[k]:e.target.checked})} style={{marginTop:"var(--arcd-space-half)"}}/><span><b style={{display:"block",fontSize:"var(--arcd-type-label)"}}>{l}</b><small style={{display:"block",marginTop:"var(--arcd-space-half)",fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-medium)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>{sub}</small></span></label>)}</div></div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)",flexWrap:"wrap"}}><Btn onClick={copiarLinkPortal}><Ic n="link"/> Copiar link de login</Btn><Btn v="primary" onClick={()=>window.open(linkNovoPortal,"_blank","noopener,noreferrer")}><Ic n="lock"/> Abrir login do cliente</Btn><Btn v="ghost" onClick={conferirPublicacaoPortal} disabled={portalBusy||!portal.ativo}><Ic n="refresh"/> Atualizar dados publicados</Btn>{portal.ativo&&<Btn v={visualizandoComoCliente?"primary":"ghost"} onClick={()=>setVisualizandoComoCliente(v=>!v)}><Ic n="eye"/> {visualizandoComoCliente?"Fechar visualização":"Visualizar legado"}</Btn>}<Btn v="ghost" onClick={()=>{setVisualizandoComoCliente(false);atualizarPortal({token:globalThis.crypto?.randomUUID?.()||uid()+uid()});}}><Ic n="refresh"/> Revogar link anterior</Btn></div>
            <p style={{marginTop:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)",lineHeight:"var(--arcd-line-height-normal)",color:"var(--arcd-text-secondary)"}}>O endereço de login exige acesso individual. Salve as opções antes de Atualizar dados publicados. Criar acesso não publica conteúdo. A visualização e a revogação de link anterior abaixo atendem somente ao legado.</p>
          </div>
          <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)"}}>
            <h3 style={{fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)"}}>Acessos individuais</h3>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Cadastre o cliente, defina a senha inicial e vincule-o a esta obra. Atualizar o mesmo e-mail troca a senha da conta em todas as obras e encerra suas sessões.</p>
            <div style={{display:"grid",gridTemplateColumns:cols(1,2,4),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)"}}>
              <label style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>E-mail<StandardInput value={portalForm.email} onChange={e=>setPortalForm(form=>({...form,email:e.target.value}))} type="email" placeholder="cliente@email.com" style={{display:"block",width:"100%",marginTop:"var(--arcd-space-1)",padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}/></label>
              <label style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Telefone<StandardInput value={portalForm.phone} onChange={e=>setPortalForm(form=>({...form,phone:e.target.value}))} placeholder="(81) 99999-9999" style={{display:"block",width:"100%",marginTop:"var(--arcd-space-1)",padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}/></label>
              <label style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Perfil<SelectControl value={portalForm.profile} onChange={e=>setPortalForm(form=>({...form,profile:e.target.value}))} className="mt-[var(--arcd-space-1)]"><option value="owner">Proprietário</option><option value="spouse">Cônjuge</option><option value="representative">Representante</option><option value="financial">Financeiro</option><option value="external_architect">Arquiteto externo</option><option value="observer">Observador</option></SelectControl></label>
              <label style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Senha inicial<div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-1)"}}><StandardInput value={portalForm.password} onChange={e=>setPortalForm(form=>({...form,password:e.target.value}))} style={{width:"100%",padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}/><Btn size="sm" v="ghost" onClick={gerarSenhaPortal}>Gerar</Btn></div></label>
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)",flexWrap:"wrap"}}><Btn onClick={cadastrarAcessoPortal} disabled={portalBusy||!portalForm.email||!portalForm.password}><Ic n="user"/> {portalBusy?"Salvando...":"Criar ou atualizar acesso"}</Btn>{portalForm.password&&<Btn v="ghost" onClick={()=>navigator.clipboard.writeText(`Portal MARCELL: ${linkNovoPortal}\nE-mail: ${portalForm.email}\nSenha inicial: ${portalForm.password}`)}><Ic n="copy"/> Copiar convite</Btn>}</div>
            <div style={{marginTop:"var(--arcd-space-3)"}}>{!acessosPortal.length?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum cliente com acesso individual nesta obra.</p>:acessosPortal.map(acesso=><div key={acesso.id} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",fontSize:"var(--arcd-type-label)"}}><div style={{flex:1}}><strong style={{color:"var(--arcd-text-primary)"}}>{acesso.email}</strong><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{acesso.profile} · {acesso.active?"Ativo":"Revogado"}{acesso.lastLoginAt?` · último acesso ${new Date(acesso.lastLoginAt).toLocaleString("pt-BR")}`:""}</p></div>{acesso.active&&<Btn size="sm" v="danger" onClick={()=>revogarAcessoPortal(acesso.id)} disabled={portalBusy}><Ic n="x"/> Revogar</Btn>}</div>)}</div>
          </div>
          {visualizandoComoCliente&&portal.ativo&&<div style={{background:"var(--arcd-surface-inverse)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:`0 14px 38px ${C.shadow}`}}><div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-inverse)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><span style={{width:9,height:9,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-surface-inverse)"}}/><span style={{width:9,height:9,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-surface-inverse)"}}/><span style={{width:9,height:9,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-surface-inverse)"}}/><div style={{flex:1,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1) var(--arcd-space-2)",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{linkPortal}</div><Btn size="sm" v="ghost" onClick={()=>window.open(linkPortal,"_blank","noopener,noreferrer")}>Abrir em nova aba ↗</Btn></div><div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"color-mix(in srgb, var(--arcd-action-primary) 4%, transparent)",borderBottom:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 15%, transparent)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>PRÉ-VISUALIZAÇÃO EXATA · abaixo está a mesma página acessada pelo cliente</div><iframe title={`Portal do cliente · ${obra.name}`} src={linkPortal} sandbox="allow-scripts allow-same-origin allow-popups" style={{display:"block",width:"100%",height:"min(760px,75vh)",border:0,background:"var(--arcd-surface-card)"}}/></div>}
          <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)"}}><h3 style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>Documentos liberados ao cliente</h3><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",margin:"var(--arcd-space-half) var(--arcd-space-0) var(--arcd-space-2)"}}>O documento só aparece no portal quando marcado individualmente.</p>{!(obra.documentosOneDrive||[]).length?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum documento enviado.</p>:(obra.documentosOneDrive||[]).map(doc=><label key={doc.id} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}><ChoiceControl type="checkbox" checked={doc.publicarCliente===true} onChange={e=>update({...data,obras:(data.obras||[]).map(o=>o.id===obraId?{...o,documentosOneDrive:(o.documentosOneDrive||[]).map(d=>d.id===doc.id?{...d,publicarCliente:e.target.checked}:d)}:o)})}/><Ic n="file"/><span style={{flex:1}}>{doc.nome}</span><span style={{color:doc.publicarCliente?"var(--arcd-success-text)":"var(--arcd-text-secondary)"}}>{doc.publicarCliente?"Publicado":"Interno"}</span></label>)}</div>
        </div>}
        {abaConteudo==="arquivos"&&<div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-panel-padding)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",minWidth:0}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap",minWidth:0}}>
            <div style={{flex:"1 1 320px",minWidth:0}}><h2 style={{fontSize:"var(--arcd-type-section-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Pastas do OneDrive</h2><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:"var(--arcd-line-height-normal)"}}>{ehAdmin?"Pastas físicas do OneDrive desta obra. Para documentos com revisões e permissões da central, use Abrir central de documentos.":"Navegue, crie subpastas e envie arquivos pelo ArcD. O acesso direto ao OneDrive permanece protegido."}</p>{podeAcessarAba(currentUser,"arquivos")&&<StandardButton onClick={()=>{setWorkContextObra(obraId);onTab("arquivos");}}>Abrir central de documentos</StandardButton>}</div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap",maxWidth:"100%"}}>{ehAdmin&&obra.oneDriveUrl&&<Btn v="ghost" onClick={()=>abrirOneDrive(obra.oneDriveUrl)}><Ic n="folder"/> Abrir no OneDrive</Btn>}<Btn onClick={()=>inputDocumentoRef.current?.click()} disabled={enviandoDocumento}><Ic n="file"/> {enviandoDocumento?"Enviando...":"Carregar arquivo"}</Btn><input ref={inputDocumentoRef} type="file" style={{display:"none"}} onChange={e=>{enviarDocumento(e.target.files?.[0]);e.target.value="";}}/></div>
          </div>
          {renderExploradorArquivos()}
        </div>}
      </div>}
    </div>
  );
}



const criteriosQualidade=(tipo,nome="")=>{
  const n=String(nome).toUpperCase();
  if(tipo==="fvm")return [
    ["Identificação, fabricante, lote e validade","Conferência documental"],["Quantidade e unidade recebidas","Contagem/medição"],["Integridade, embalagem e ausência de avarias","Inspeção visual"],["Dimensões e características especificadas","Medição/amostragem"],["Certificado, laudo, PSQ/SBAC ou relatório de ensaio aplicável","Análise documental"],["Condições de transporte e armazenamento","Inspeção visual"],["Rastreabilidade com pedido, nota fiscal e local de uso","Conferência documental"],
  ];
  const base=[["Projeto e revisão liberados para execução","Conferência documental"],["Materiais liberados por FVM e disponíveis","Rastreabilidade"],["Equipe orientada e procedimento executivo disponível","Entrevista/registro"],["Locação, alinhamento, nível, prumo e dimensões","Medição"],["Interfaces com serviços anteriores e posteriores","Inspeção visual"],["Acabamento, limpeza e proteção do serviço","Inspeção visual"],["Registros de ensaios e controle tecnológico aplicáveis","Análise documental"]];
  if(/FUNDA|ESTRUT|CONCRE|ARMA/.test(n))base.push(["Armadura, cobrimento, formas, embutidos e concreto conforme projeto","Inspeção antes/durante concretagem"],["Rastreabilidade do concreto, corpos de prova e cura","Registro/ensaio"]);
  if(/IMPERM/.test(n))base.push(["Preparação da base, caimentos, ralos, rodapés e arremates","Medição/visual"],["Teste de estanqueidade registrado antes da proteção","Ensaio"]);
  if(/ALVEN|VEDA/.test(n))base.push(["Amarração, juntas, vergas, contravergas e encunhamento","Medição/visual"]);
  if(/EL[EÉ]TR|HIDR|SANIT|G[AÁ]S|CLIM/.test(n))base.push(["Traçado, diâmetros/seções, suportes, identificação e interferências","Medição/visual"],["Ensaios funcionais, pressão, estanqueidade ou continuidade aplicáveis","Ensaio"]);
  if(/REVEST|PISO|PINT|FORRO/.test(n))base.push(["Base preparada, planeza, espessura, paginação, juntas e tonalidade","Medição/visual"]);
  if(/ESQUAD|VIDRO/.test(n))base.push(["Vãos, fixações, vedação, ferragens e funcionamento","Medição/teste funcional"]);
  return base;
};

function SegurancaObra({data,showToast,currentUser,obraIdFixo="",dispatchCommand=null}){
  const atividades=(data.scheduleActivities||[]).filter(item=>String(item.obraId||obraIdFixo)===String(obraIdFixo));
  const aprs=(data.jobRiskAnalyses||[]).filter(item=>item.obraId===obraIdFixo);
  const permits=(data.workPermits||[]).filter(item=>item.obraId===obraIdFixo);
  const dataHoje=new Date().toISOString().slice(0,10);
  const [apr,setApr]=useState({activityId:"",riscos:"",controles:""});
  const [pt,setPt]=useState({activityId:"",validFrom:dataHoje,validUntil:dataHoje});
  const enviar=async (factory,fallback)=>{
    if(!dispatchCommand){showToast?.("Esta operação exige conexão com o servidor.","error");return null;}
    const result=await dispatchCommand(factory);
    if(!result?.ok)showToast?.(result?.reason||fallback,"error");
    return result;
  };
  const salvarApr=async status=>{
    if(!apr.activityId){showToast?.("Selecione a atividade da APR.","error");return;}
    const riscos=apr.riscos.split("\n").map(item=>item.trim()).filter(Boolean),controles=apr.controles.split("\n").map(item=>item.trim()).filter(Boolean);
    const result=await enviar(()=>({type:OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED,idempotencyKey:`apr-${uid()}`,expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{analysis:{id:uid(),obraId:obraIdFixo,activityId:apr.activityId,status,risks:riscos,controls:controles}}}),"Não foi possível salvar a APR.");
    if(result?.ok){setApr({activityId:"",riscos:"",controles:""});showToast?.(status==="aprovada"?"APR aprovada.":"APR salva como rascunho.");}
  };
  const liberarPt=async()=>{
    if(!pt.activityId){showToast?.("Selecione a atividade da permissão.","error");return;}
    const result=await enviar(()=>({type:OPERATIONAL_COMMAND.SAFETY_WORK_PERMIT_SAVED,idempotencyKey:`pt-${uid()}`,expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{permit:{id:uid(),obraId:obraIdFixo,activityId:pt.activityId,status:"liberada",validFrom:pt.validFrom,validUntil:pt.validUntil}}}),"Não foi possível liberar a permissão.");
    if(result?.ok){setPt({activityId:"",validFrom:dataHoje,validUntil:dataHoje});showToast?.("Permissão de trabalho liberada.");}
  };
  const atividadeNome=id=>(atividades.find(item=>item.id===id)?.nome||atividades.find(item=>item.id===id)?.descricao||id||"Atividade não identificada");
  const activityOptions=[{v:"",l:"Selecione"},...atividades.map(item=>({v:item.id,l:item.nome||item.descricao||item.id}))];
  return <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}><PageHero eyebrow="Engenharia de campo" title="Segurança operacional" description="APR e Permissão de Trabalho que liberam atividades críticas de forma auditável."/><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:"var(--arcd-space-2)"}}><div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Nova APR</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>A aprovação exige risco e controle definidos.</p><div style={{marginTop:"var(--arcd-space-2)",display:"grid",gap:"var(--arcd-space-2)"}}><Sel label="Atividade" value={apr.activityId} onChange={value=>setApr(form=>({...form,activityId:value}))} options={activityOptions}/><Inp label="Riscos (um por linha)" multiline value={apr.riscos} onChange={value=>setApr(form=>({...form,riscos:value}))} placeholder="Queda de altura"/><Inp label="Controles (um por linha)" multiline value={apr.controles} onChange={value=>setApr(form=>({...form,controles:value}))} placeholder="Linha de vida inspecionada"/><div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="ghost" full onClick={()=>salvarApr("rascunho")}>Salvar rascunho</Btn><Btn full onClick={()=>salvarApr("aprovada")}>Aprovar APR</Btn></div></div></div><div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Permissão de trabalho</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Só é liberada quando houver APR aprovada para a atividade.</p><div style={{marginTop:"var(--arcd-space-2)",display:"grid",gap:"var(--arcd-space-2)"}}><Sel label="Atividade" value={pt.activityId} onChange={value=>setPt(form=>({...form,activityId:value}))} options={activityOptions}/><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Inp label="Início" type="date" value={pt.validFrom} onChange={value=>setPt(form=>({...form,validFrom:value}))}/><Inp label="Fim" type="date" value={pt.validUntil} onChange={value=>setPt(form=>({...form,validUntil:value}))}/></div><Btn full onClick={liberarPt}>Liberar permissão</Btn></div></div></div><div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}><div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Liberadores de atividades críticas</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>O avanço físico será bloqueado até APR aprovada e PT liberada.</p></div><Badge color={C.green}>{permits.filter(item=>item.status==="liberada").length} PT liberada(s)</Badge></div>{[...new Set([...aprs.map(item=>item.activityId),...permits.map(item=>item.activityId)])].map(activityId=>{const aprAtiva=aprs.find(item=>item.activityId===activityId&&item.status==="aprovada"),ptAtiva=permits.find(item=>item.activityId===activityId&&item.status==="liberada");const liberada=aprAtiva&&ptAtiva;return <div key={activityId} style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"center"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{atividadeNome(activityId)}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>APR {aprAtiva?"aprovada":"pendente"} · PT {ptAtiva?`${ptAtiva.validFrom} a ${ptAtiva.validUntil}`:"pendente"}</p></div><Badge color={liberada?C.green:C.orange}>{liberada?"LIBERADA":"PENDENTE"}</Badge></div>;})}{!aprs.length&&!permits.length&&<p style={{padding:"var(--arcd-space-4)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Ainda não há APR ou permissão registradas nesta obra.</p>}</div></div>;
}

function Qualidade({data,showToast,currentUser,obraIdFixo="",dispatchCommand=null}){
  const obra=(data.obras||[]).find(item=>item.id===obraIdFixo);
  const orc=orcamentoDaObra(data,obraIdFixo);
  const regs=(data.qualidadeRegistros||[]).filter(item=>item.obraId===obraIdFixo);
  const usuarios=(data.usuarios||[]).filter(item=>item.active!==false);
  const [aberto,setAberto]=useState("");
  const [gerando,setGerando]=useState(false);
  const [rascunhos,setRascunhos]=useState({});
  const rascunho=id=>rascunhos[id]||{};
  const editarRascunho=(id,patch)=>setRascunhos(atual=>({...atual,[id]:{...(atual[id]||{}),...patch}}));
  const limparRascunho=id=>setRascunhos(atual=>{const proximo={...atual};delete proximo[id];return proximo;});
  const executar=async(factory,erro)=>{
    if(!dispatchCommand){showToast("A operação de qualidade exige conexão com o servidor.","error");return null;}
    const result=await dispatchCommand(factory);
    if(!result?.ok)showToast(result?.reason||erro,"error");
    return result;
  };
  const gerarPlano=async()=>{
    if(!orc){showToast("Vincule um orçamento à obra antes de gerar o plano da qualidade.","error");return;}
    setGerando(true);
    try{
      const existentes=new Set(regs.map(item=>`${item.tipo}|${item.etapaId||item.materialId||item.itemOrcamentoId||""}`));
      const responsavel=usuarios.find(item=>item.id===obra?.engineerId)||currentUser;
      const novos=[];
      const montar=(tipo,chave,titulo,extra={})=>({id:uid(),obraId:obraIdFixo,tipo,codigo:`${tipo.toUpperCase()}-${String(regs.length+novos.length+1).padStart(4,"0")}`,titulo,...extra,responsavelId:responsavel?.id||"",responsavel:responsavel?.nome||"",inspetorId:"",inspetor:"",local:"",lote:"",fornecedor:"",notaFiscal:"",normaProjeto:"Validar projeto, memorial, procedimento e normas aplicáveis",itens:criteriosQualidade(tipo,titulo).map(([criterio,metodo])=>({id:uid(),criterio,metodo,tolerancia:"Conforme projeto, memorial, procedimento e norma aplicável",status:"pendente",observacao:"",responsavelId:"",responsavel:"",verificadoEm:""})),evidencias:[],naoConformidade:null});
      (orc.etapas||[]).filter(item=>!item.parentId).forEach(item=>{if(!existentes.has(`fvs|${item.id}`))novos.push(montar("fvs",item.id,item.nome,{etapaId:item.id}));});
      const materialIds=new Set((data.pedidos||[]).filter(item=>item.obraId===obraIdFixo&&item.status!=="cancelado").flatMap(item=>(item.itens||[]).map(linha=>linha.materialId).filter(Boolean)));
      materialIds.forEach(id=>{const material=(data.materiais||[]).find(item=>item.id===id);if(material&&!existentes.has(`fvm|${id}`))novos.push(montar("fvm",id,material.descricao,{materialId:id}));});
      if(!novos.length){showToast("O plano de qualidade já está atualizado.");return;}
      const result=await executar(()=>({type:OPERATIONAL_COMMAND.QUALITY_PLAN_GENERATED,idempotencyKey:`plano-qualidade-${obraIdFixo}-${uid()}`,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{records:novos}}),"Não foi possível gerar o plano de qualidade.");
      if(result?.ok)showToast(`${contar(novos.length,"ficha enviada","fichas enviadas")} para o plano de qualidade.`);
    }finally{setGerando(false);}
  };
  const inspecionar=(ficha,item,result)=>executar(atual=>{const vigente=(atual.qualidadeRegistros||[]).find(registro=>registro.id===ficha.id);return {type:OPERATIONAL_COMMAND.QUALITY_ITEM_INSPECTED,idempotencyKey:`inspecao-qualidade-${ficha.id}-${item.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:ficha.id,itemId:item.id,result}};},"Não foi possível registrar a inspeção.");
  const salvarDetalhes=async ficha=>{
    const draft=rascunho(ficha.id);const patch={};
    if(draft.normaProjeto!==undefined)patch.normaProjeto=draft.normaProjeto;
    if(draft.responsavelId!==undefined)patch.responsavelId=draft.responsavelId;
    if(!Object.keys(patch).length)return;
    const result=await executar(atual=>{const vigente=(atual.qualidadeRegistros||[]).find(registro=>registro.id===ficha.id);return {type:OPERATIONAL_COMMAND.QUALITY_RECORD_DETAILS_UPDATED,idempotencyKey:`ficha-qualidade-${ficha.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:ficha.id,patch}};},"Não foi possível atualizar a ficha.");
    if(result?.ok){limparRascunho(ficha.id);showToast("Ficha de qualidade atualizada.");}
  };
  const resolverNC=async ficha=>{
    const draft=rascunho(ficha.id);const correctiveAction=String(draft.acao||"").trim();const effectiveness=String(draft.eficacia||"").trim();
    if(!correctiveAction||!effectiveness){showToast("Registre a ação corretiva e a verificação de eficácia.","error");return;}
    const result=await executar(atual=>{const vigente=(atual.qualidadeRegistros||[]).find(registro=>registro.id===ficha.id);return {type:OPERATIONAL_COMMAND.QUALITY_NONCONFORMITY_RESOLVED,idempotencyKey:`nc-qualidade-${ficha.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:ficha.id,correctiveAction,effectiveness}};},"Não foi possível encerrar a não conformidade.");
    if(result?.ok){limparRascunho(ficha.id);showToast("Não conformidade encerrada após reinspeção.");}
  };
  const liberar=async ficha=>{
    const result=await executar(atual=>{const vigente=(atual.qualidadeRegistros||[]).find(registro=>registro.id===ficha.id);return {type:OPERATIONAL_COMMAND.QUALITY_RECORD_RELEASED,idempotencyKey:`liberar-qualidade-${ficha.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:ficha.id}};},"Não foi possível liberar a ficha.");
    if(result?.ok)showToast("Ficha liberada para medição.");
  };
  const naoConformes=regs.filter(item=>item.status==="reprovada").length;
  return <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-box-gap)"}}>
    <PageHero
      headingLevel={2}
      title="Qualidade · FVS e FVM"
      description="Confira os critérios de serviço e material antes de liberar a ficha."
      actions={<Btn onClick={gerarPlano} disabled={gerando||!orc}><Ic n="plus"/> {gerando?"Gerando…":"Gerar/atualizar plano"}</Btn>}
      stats={[
        {label:"FVS",value:regs.filter(item=>item.tipo==="fvs").length},
        {label:"FVM",value:regs.filter(item=>item.tipo==="fvm").length},
        {label:"Liberadas",value:regs.filter(item=>item.status==="aprovada").length},
        {label:"Não conformes",value:naoConformes,color:naoConformes?C.red:undefined},
      ]}
    />
    {orc
      ? <ScopeNote title="Orçamento de controle para gerar fichas">V{orc.versionNumber||1} · {orc.nome||orc.codigo||"Orçamento sem nome"}</ScopeNote>
      : <Alert variant="warning" role="status"><AlertDescription>Para gerar o plano, confirme a versão de controle em Obras → Orçamento. As fichas já existentes continuam disponíveis.</AlertDescription></Alert>}
    {regs.map(ficha=>{const open=aberto===ficha.id;const feitos=(ficha.itens||[]).filter(item=>item.status!=="pendente").length;const draft=rascunho(ficha.id);return <div key={ficha.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid ${ficha.status==="reprovada"?"var(--arcd-danger-text)":"var(--arcd-border-default)"}`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}><StandardButton variant="secondary" aria-expanded={open} onClick={()=>setAberto(open?"":ficha.id)} className="w-full justify-between text-left"><div><b style={{fontSize:"var(--arcd-type-label)",color:ficha.tipo==="fvs"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{ficha.codigo} · {ficha.tipo.toUpperCase()}</b><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{ficha.titulo}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Responsável: {ficha.responsavel||"Não definido"} · {feitos}/{(ficha.itens||[]).length} critérios</p></div><Badge color={ficha.status==="aprovada"?C.green:ficha.status==="reprovada"?C.red:C.orange}>{ficha.status}</Badge></StandardButton>{open&&<div style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",padding:"var(--arcd-space-2)"}}><Sel label="Responsável pela execução/correção" value={draft.responsavelId??ficha.responsavelId} onChange={value=>editarRascunho(ficha.id,{responsavelId:value})} options={[{v:"",l:"Selecione"},...usuarios.map(user=>({v:user.id,l:user.nome}))]}/><Inp label="Referência técnica (projeto, memorial, procedimento, norma)" value={draft.normaProjeto??ficha.normaProjeto} onChange={value=>editarRascunho(ficha.id,{normaProjeto:value})}/><Btn size="sm" v="ghost" style={{marginTop:"var(--arcd-space-2)"}} onClick={()=>salvarDetalhes(ficha)}>Salvar referência</Btn><div style={{marginTop:"var(--arcd-space-2)"}}>{(ficha.itens||[]).map(item=><div key={item.id} style={{padding:"var(--arcd-space-2) var(--arcd-space-0)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{item.criterio}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{item.metodo} · {item.tolerancia}</p><div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-1)",flexWrap:"wrap"}}>{[["conforme","Conforme"],["nao_conforme","Não conforme"],["nao_aplicavel","N/A"]].map(([status,label])=><StandardButton variant={status==="nao_conforme"?"destructive":"secondary"} key={status} onClick={()=>inspecionar(ficha,item,status)} disabled={ficha.status==="aprovada"}>{label}</StandardButton>)}</div>{item.verificadoEm&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{item.responsavel} · {new Date(item.verificadoEm).toLocaleString("pt-BR")}</p>}</div>)}</div>{ficha.naoConformidade&&ficha.naoConformidade.status!=="encerrada"&&<div style={{background:"color-mix(in srgb, var(--arcd-danger-text) 3%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-danger-text) 33%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-danger-text)"}}>Não conformidade</p><Inp label="Ação corretiva" value={draft.acao??""} onChange={value=>editarRascunho(ficha.id,{acao:value})} multiline/><Inp label="Verificação de eficácia" value={draft.eficacia??""} onChange={value=>editarRascunho(ficha.id,{eficacia:value})} multiline/><Btn size="sm" v="success" onClick={()=>resolverNC(ficha)}>Encerrar NC após reinspeção</Btn></div>}<Btn full style={{marginTop:"var(--arcd-space-2)"}} onClick={()=>liberar(ficha)} disabled={ficha.status==="aprovada"}>Liberar ficha</Btn></div>}</div>;})}{!regs.length&&<EmptyState title="Nenhuma ficha de qualidade" description={orc?"Gere o plano para criar fichas de serviço por etapa e fichas de material a partir dos pedidos da obra.":undefined}/>}</div>;
}





function CadastroLinha({ titulo, sub, onEdit, onDel }) {
  return <div className="flex items-center gap-[var(--arcd-space-1)] rounded-[var(--arcd-box-radius)] border border-[var(--arcd-border-default)] bg-[var(--arcd-surface-card)]">
    <RecordAction layout="row" aria-label={`Editar ${titulo}`} onClick={onEdit}>
      <span className="brk arcd-heading-card">{titulo}</span>
      {sub && <span className="brk arcd-body-muted">{sub}</span>}
    </RecordAction>
    {onDel && <div className="shrink-0 pe-[var(--arcd-space-2)]">
      <RecordMore label={`Mais ações de ${titulo}`}>
        <Btn size="sm" v="danger" onClick={onDel}>Excluir cadastro</Btn>
      </RecordMore>
    </div>}
  </div>;
}

function CompositionItemsTable({ items, onChange }) {
  const columns = [
    ["fonte", "Fonte", "22ch"],
    ["codigo", "Código", "22ch"],
    ["descricao", "Descrição", "38ch"],
    ["unidade", "Unidade", "16ch"],
  ];
  const numbers = [
    ["coeficiente", "Coeficiente"],
    ["precoUnit", "Preço unitário"],
  ];

  function changeItem(id, field, value) {
    onChange(current => current.map(item => item.id === id ? { ...item, [field]: value } : item));
  }

  return <div className="arcd-data-table arcd-data-table--scroll arcd-data-table--editing focus-visible:outline-2 focus-visible:outline-[var(--arcd-focus-ring)]"
    role="region" tabIndex={0} aria-label="Insumos e composições auxiliares">
    <table className="arcd-data-table__table">
      <thead><tr>
        <th scope="col">Tipo</th>
        {columns.map(([field, label]) => <th key={field} scope="col">{label}</th>)}
        {numbers.map(([field, label]) => <th key={field} scope="col" style={{ textAlign: "end" }}>{label}</th>)}
        <th scope="col" style={{ textAlign: "end" }}>Total</th>
        <th scope="col"><span className="sr-only">Ações</span></th>
      </tr></thead>
      <tbody>{items.map((item, index) => {
        const row = index + 1;
        return <tr key={item.id}>
          <td style={{ minWidth: "23ch" }}>
            <SelectControl aria-label={`Tipo do item ${row}`} value={item.tipoItem || "INSUMO"}
              onChange={event => changeItem(item.id, "tipoItem", event.target.value)}>
              <option value="INSUMO">Insumo</option>
              <option value="COMPOSICAO">Composição</option>
            </SelectControl>
          </td>
          {columns.map(([field, label, minWidth]) => <td key={field} style={{ minWidth }}>
            <StandardInput aria-label={`${label} do item ${row}`} value={item[field] || ""}
              onChange={event => changeItem(item.id, field, event.target.value)} />
          </td>)}
          {numbers.map(([field, label]) => <td key={field} style={{ minWidth: "16ch" }}>
            <StandardInput type="number" step="any" className="text-end tabular-nums"
              aria-label={`${label} do item ${row}`} value={item[field]}
              onChange={event => changeItem(item.id, field, event.target.value)} />
          </td>)}
          <td className="whitespace-nowrap tabular-nums" style={{ textAlign: "end" }}>
            {fmt(Number(item.coeficiente || 0) * Number(item.precoUnit || 0))}
          </td>
          <td><Btn v="danger" size="sm" iconOnly ariaLabel={`Remover item ${row}`}
            onClick={() => onChange(current => current.filter(value => value.id !== item.id))}>
            <Ic n="trash" />
          </Btn></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function Cadastros({ data, update, showToast, onTab, currentUser, dispatchCommand }) {
  const { cols, formGrid } = useBreakpoint();
  const [sec,   setSec]   = useState("menu");
  const [busca, setBusca] = useState("");

  const [uniModal,  setUniModal]  = useState(null);
  const [matModal,  setMatModal]  = useState(null);
  const [fornModal, setFornModal] = useState(null);
  const [tercModal, setTercModal] = useState(null);
  const [compModal, setCompModal] = useState(null);
  const [compEmpresaModal, setCompEmpresaModal] = useState(null);
  const [catModal,  setCatModal]  = useState(null);

  const unidades  = data.unidades || [];
  const materiais = useMemo(() => (data.materiais||[]).filter(m => m.ativo !== false), [data.materiais]);
  const fornec    = useMemo(() => (data.fornecedores||[]).filter(f => f.ativo !== false), [data.fornecedores]);
  const compsEmpresa = data.composicoesEmpresa || [];

  const filtra = (arr, campo) => {
    const t = busca.trim().toLowerCase();
    return t ? arr.filter(x => String(x[campo]||"").toLowerCase().includes(t)) : arr;
  };
  const persistirCadastro=async(next,mensagem,aoConfirmar)=>{
    const result=await update(next);
    if(!result?.ok){
      showToast(result?.reason||"O cadastro não foi confirmado pelo servidor. Os dados informados continuam na tela para nova tentativa.","error");
      return false;
    }
    aoConfirmar?.();
    showToast(mensagem);
    return true;
  };

  //  Unidade
  const salvarUnidade = async (f) => {
    const sigla = f.sigla.trim().toLowerCase();
    if (!sigla) { showToast("Informe a sigla.", "error"); return; }

    // Sigla duplicada é exatamente o que este cadastro existe para evitar.
    const jaExiste = unidades.some(u => u.sigla.toLowerCase() === sigla && u.id !== f.id);
    if (jaExiste) { showToast(`A sigla "${sigla}" já existe.`, "error"); return; }

    const u = { id: f.id || uid(), sigla, nome: f.nome.trim() };
    await persistirCadastro({ ...data, unidades: f.id
      ? unidades.map(x => x.id === f.id ? u : x)
      : [...unidades, u] },f.id ? "Unidade atualizada e salva." : "Unidade criada e salva.",()=>setUniModal(null));
  };

  const excluirUnidade = async (u) => {
    // Não deixa apagar unidade em uso: os materiais ficariam órfãos e o
    // sistema voltaria a ter unidade "fantasma".
    const emUso = (data.materiais||[]).filter(m => m.unidade === u.sigla).length
                + (data.composicoes||[]).filter(c => c.unidade === u.sigla).length;
    if (emUso) {
      showToast(`"${u.sigla}" está em uso por ${emUso} item(ns). Troque-os antes.`, "error");
      return;
    }
    if (!window.confirm(`Excluir a unidade "${u.sigla}"?`)) return;
    await persistirCadastro({ ...data, unidades: unidades.filter(x => x.id !== u.id) },"Unidade removida e alteração salva.");
  };

  //  Categoria do DRE
  const salvarCategoria = async (f) => {
    const nome = (f.l || "").trim();
    if (!nome) { showToast("Dê um nome à categoria.", "error"); return; }
    const atuais = categoriasDesp(data);
    // Chave: mantem a existente ou cria um slug estavel a partir do nome.
    const v = f.v || nome.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 20) || uid();
    const jaExiste = atuais.some(c => c.v === v && c.v !== f.v);
    if (jaExiste) { showToast("Já existe uma categoria com esse nome.", "error"); return; }
    // Parte das padrao se o operador ainda nao tinha lista propria.
    const base = (data.categoriasDesp || []).length ? data.categoriasDesp : OUTRAS_CATEGORIAS;
    const nova = f.v
      ? base.map(c => c.v === f.v ? { ...c, l: nome } : c)
      : [...base, { v, l: nome }];
    await persistirCadastro({ ...data, categoriasDesp: nova },f.v ? "Categoria atualizada e salva." : "Categoria criada e salva.",()=>setCatModal(null));
  };

  const excluirCategoria = async (c) => {
    // Nao deixa apagar categoria em uso: as despesas ficariam sem rotulo.
    const emUso = (data.outrasDesp || []).filter(d => d.categoria === c.v).length
                + (data.despesasEmpresa || []).filter(d => d.categoria === c.v).length;
    if (emUso) {
      showToast(`"${c.l}" está em uso por ${contar(emUso,"lançamento","lançamentos")}. Reclassifique antes.`, "error");
      return;
    }
    if (c.v === "outros") { showToast("A categoria Outros é a rede de segurança e não pode ser apagada.", "error"); return; }
    if (!window.confirm(`Excluir a categoria "${c.l}"?`)) return;
    const base = (data.categoriasDesp || []).length ? data.categoriasDesp : OUTRAS_CATEGORIAS;
    await persistirCadastro({ ...data, categoriasDesp: base.filter(x => x.v !== c.v) },"Categoria removida e alteração salva.");
  };

  //  Material
  const salvarMaterial = async (f) => {
    if (!f.descricao.trim()) { showToast("Descreva o material.", "error"); return; }
    const p = {
      id: f.id || uid(), codigo: f.id?f.codigo:proximoCodigoArcd(data), descricao: f.descricao.trim(),
      unidade: f.unidade || "un", categoria: f.categoria || "outros",
      estoqueMin: Number(f.estoqueMin||0), precoMedio: Number(f.precoMedio||0), ativo: true,
    };
    if(!dispatchCommand){await persistirCadastro({ ...data, materiais: f.id?(data.materiais||[]).map(m=>m.id===f.id?p:m):[...(data.materiais||[]),p]},f.id?"Insumo atualizado e salvo.":"Insumo cadastrado e salvo.",()=>setMatModal(null));return;}
    const result=await dispatchCommand(atual=>{const vigente=(atual.materiais||[]).find(m=>m.id===p.id);return {type:OPERATIONAL_COMMAND.MATERIAL_SAVED,idempotencyKey:`insumo-${p.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{material:p}};});
    if(!result?.ok){showToast(result?.reason||"O insumo não foi confirmado pelo servidor. Os dados continuam no formulário.","error");return;}
    setMatModal(null);showToast(f.id?"Insumo atualizado e confirmado pelo servidor.":"Insumo cadastrado e confirmado pelo servidor.");
  };

  //  Fornecedor
  const salvarForn = async (f) => {
    if (!f.nome.trim()) { showToast("Informe o nome.", "error"); return; }
    const p = { ...f, id: f.id || uid(), nome: f.nome.trim(),
      categorias: Array.isArray(f.categorias) ? f.categorias : [], ativo: f.ativo !== false };
    delete p.ramosSugeridos;
    if(!dispatchCommand){await persistirCadastro({ ...data, fornecedores:f.id?(data.fornecedores||[]).map(x=>x.id===f.id?p:x):[...(data.fornecedores||[]),p]},f.id?"Fornecedor atualizado e salvo.":"Fornecedor cadastrado e salvo.",()=>setFornModal(null));return;}
    const result=await dispatchCommand(atual=>{const vigente=(atual.fornecedores||[]).find(x=>x.id===p.id);return {type:OPERATIONAL_COMMAND.SUPPLIER_SAVED,idempotencyKey:`fornecedor-${p.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{supplier:p}};});
    if(!result?.ok){showToast(result?.reason||"O fornecedor não foi confirmado pelo servidor. Os dados continuam no formulário.","error");return;}
    setFornModal(null);showToast(f.id?"Fornecedor atualizado e confirmado pelo servidor.":"Fornecedor cadastrado e confirmado pelo servidor.");
  };

  //  Terceirizado
  const salvarTerc = async (f) => {
    if (!f.nome.trim()) { showToast("Informe o nome.", "error"); return; }
    const p = {
      ...(data.terceirizados||[]).find(t => t.id === f.id) || {},
      id: f.id || uid(),
      nome: f.nome.trim(),
      servico: f.servico || "",
      cnpj: f.cnpj || "",
      telefone: f.telefone || "",
      obraId: f.obraId || "",
      active: true,
    };
    await persistirCadastro({ ...data, terceirizados: f.id
      ? (data.terceirizados||[]).map(t => t.id === f.id ? p : t)
      : [...(data.terceirizados||[]), p] },f.id ? "Terceirizado atualizado e salvo." : "Terceirizado cadastrado e salvo.",()=>setTercModal(null));
  };

  //  Composição
  const salvarComposicao = async (f) => {
    if (!f.nome.trim()) { showToast("Dê um nome ao serviço.", "error"); return; }
    const itens = (f.itens||[]).filter(i => i.materialId && Number(i.coef) > 0)
      .map(i => ({ materialId: i.materialId, coef: Number(i.coef) }));
    if (!itens.length) { showToast("Adicione ao menos um insumo.", "error"); return; }
    const p = { id: f.id || uid(), codigo:f.id?(f.codigo||proximoCodigoArcd(data)):proximoCodigoArcd(data), nome: f.nome.trim(), unidade: f.unidade || "m2", itens };
    await persistirCadastro({ ...data, composicoes: f.id
      ? (data.composicoes||[]).map(c => c.id === f.id ? p : c)
      : [...(data.composicoes||[]), p] },"Composição confirmada pelo servidor.",()=>setCompModal(null));
  };

  // Composições próprias usadas pelo orçamento. Podem nascer de uma cópia
  // SINAPI/ORSE e ficam separadas das composições de baixa de estoque.
  const salvarComposicaoEmpresa = async (f) => {
    const codigo = maiusculoOrcamento(f.codigo||proximoCodigoArcd(data)).trim();
    const descricao = maiusculoOrcamento(f.descricao).trim();
    const unidade = maiusculoOrcamento(f.unidade || "UN").trim();
    if (!codigo || !descricao || !unidade) { showToast("Informe código, descrição e unidade.", "error"); return; }
    if (compsEmpresa.some(c => maiusculoOrcamento(c.codigo).trim() === codigo && c.id !== f.id)) {
      showToast(`O código ${codigo} já pertence a outra composição da empresa.`, "error"); return;
    }
    const itens = (f.itens || []).filter(i => i.codigo || i.descricao).map(i => ({
      ...i, id:i.id || uid(), fonte:maiusculoOrcamento(i.fonte || "SINAPI"),
      tipoItem:i.tipoItem === "COMPOSICAO" ? "COMPOSICAO" : "INSUMO",
      codigo:maiusculoOrcamento(i.codigo).trim(), descricao:maiusculoOrcamento(i.descricao).trim(),
      unidade:maiusculoOrcamento(i.unidade || "UN").trim(), coeficiente:Number(i.coeficiente || 0),
      precoUnit:Number(i.precoUnit || 0), dataBase:i.dataBase || "", uf:i.uf || "",
    }));
    if (!itens.length || itens.some(i => !(i.coeficiente > 0))) {
      showToast("Adicione ao menos um insumo e informe coeficientes maiores que zero.", "error"); return;
    }
    const antiga = compsEmpresa.find(c => c.id === f.id);
    const p = {...f,id:f.id || uid(),codigo,descricao,unidade,
      origemFonte:maiusculoOrcamento(f.origemFonte || "PRÓPRIA"),
      origemCodigo:maiusculoOrcamento(f.origemCodigo || ""),itens};
    const custo = itens.reduce((s,i) => s + i.coeficiente * i.precoUnit, 0);
    const codigoAntigo = maiusculoOrcamento(antiga?.codigo || "").trim();
    const favoritos = (data.baseFavoritos || []).filter(item => {
      if (maiusculoOrcamento(item.fonte) !== "PRÓPRIA") return true;
      const cod = maiusculoOrcamento(item.codigo).trim();
      return cod !== codigo && (!codigoAntigo || cod !== codigoAntigo);
    });
    favoritos.push({fonte:"PRÓPRIA",codigo,descricao,unidade,precoUnit:custo,
      composicao:JSON.stringify(itens),externa:true});
    await persistirCadastro({...data,composicoesEmpresa:f.id ? compsEmpresa.map(c => c.id === f.id ? p : c) : [...compsEmpresa,p],
      baseFavoritos:favoritos},
    f.id ? "Composição da empresa atualizada e salva." : "Composição adicionada e salva.",
    ()=>setCompEmpresaModal(null));
  };

  const excluirComposicaoEmpresa = async (comp) => {
    if (!window.confirm(`Retirar ${comp.codigo} do cadastro da empresa? Os orçamentos já emitidos serão preservados.`)) return;
    const codigo = maiusculoOrcamento(comp.codigo).trim();
    await persistirCadastro({...data,composicoesEmpresa:compsEmpresa.filter(c => c.id !== comp.id),
      baseFavoritos:(data.baseFavoritos || []).filter(item => !(maiusculoOrcamento(item.fonte) === "PRÓPRIA" && maiusculoOrcamento(item.codigo).trim() === codigo))},
    "Composição retirada e alteração salva. Os orçamentos existentes foram mantidos.",
    ()=>setCompEmpresaModal(null));
  };

  const Voltar = () => (
    <button onClick={()=>{setSec("menu");setBusca("");}} style={{
      background:"transparent", border:0, color:"var(--arcd-text-secondary)", cursor:"pointer",
      fontSize:"var(--arcd-type-control)", padding:0, marginBottom:"var(--arcd-space-half)", textAlign:"left",
      fontFamily:"var(--arcd-font-sans)", fontWeight:600,
    }}>← Cadastros</button>
  );

  const Card = ({ id, icone, titulo, qtd, sub, atalho }) => (
    <button
      onClick={() => atalho ? onTab(atalho) : setSec(id)}
      style={{
        background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)",
        padding:"var(--arcd-space-3) var(--arcd-space-3)", cursor:"pointer", textAlign:"left", width:"100%",
      }}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
        <div style={{minWidth:0}}>
          <p style={{fontSize:"var(--arcd-type-section-title)",marginBottom:"var(--arcd-space-1)"}}>{icone}</p>
          <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,
                     fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>{titulo}</p>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:1.4}}>{sub}</p>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:C.yellow,
                     fontFamily:"var(--arcd-font-sans)"}}>{qtd}</p>
          {atalho && <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>abrir →</p>}
        </div>
      </div>
    </button>
  );

  return (
    <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      <PageHeader className="workspace-header" title="Cadastros" description="Referências utilizadas no orçamento, estoque, compras e folha."/>

      {/*  MENU  */}
      {sec === "menu" && (<>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
          As tabelas de referência do sistema. O que você cadastra aqui alimenta
          orçamento, estoque, compras e folha.
        </p>

        <div style={{display:"grid",gridTemplateColumns:cols(1,2,2),gap:"var(--arcd-space-2)"}}>
          <Card id="unidades" icone="" titulo="Unidades de medida"
                qtd={unidades.length}
                sub="sc, m, kg... a base de tudo que se mede"/>
          <Card id="materiais" icone="" titulo="Insumos"
                qtd={materiais.length}
                sub="cimento, tijolo, aço e demais itens do orçamento"/>
          <Card id="fornecedores" icone="" titulo="Fornecedores"
                qtd={fornec.length}
                sub="quem te vende - usado em cotações e pedidos"/>
          <Card id="terceirizados" icone="" titulo="Terceirizados"
                qtd={(data.terceirizados||[]).length}
                sub="empreiteiras e equipes contratadas"/>
          <Card id="composicoes" icone="" titulo="Composições"
                qtd={(data.composicoes||[]).length + compsEmpresa.length}
                sub="composições da empresa e de baixa automática do estoque"/>
          <Card id="fases" icone="" titulo="Fases do quadro"
                qtd={(data.fases||[]).length}
                sub="as colunas do Kanban de obras"/>
          <Card id="categorias" icone="" titulo="Categorias do DRE"
                qtd={categoriasDesp(data).length}
                sub="como as despesas se agrupam no resultado"/>
        </div>

        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:1.5}}>
          Obras, Equipe e Usuários têm cadastro próprio, com regras de contrato,
          CLT e permissão. Ficam nas abas deles - duplicar aqui só criaria dois
          lugares para o mesmo bug.
        </p>

        <div style={{display:"grid",gridTemplateColumns:cols(1,3,3),gap:"var(--arcd-space-2)"}}>
          <Card icone="" titulo="Obras" qtd={(data.obras||[]).length}
                sub="contratos, Kanban" atalho="obras"/>
          <Card icone="" titulo="Equipe" qtd={(data.employees||[]).filter(e=>e.active!==false).length}
                sub="funcionários CLT" atalho="equipe"/>
          <Card icone="" titulo="Usuários" qtd={(data.usuarios||[]).length}
                sub="acesso e papéis" atalho="config"/>
        </div>
      </>)}

      {/*  UNIDADES  */}
      {sec === "unidades" && (<>
        <Voltar/>
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
            Antes a unidade era texto livre - alguém digitava <strong style={{color:"var(--arcd-text-primary)"}}>sc</strong>,
            outro <strong style={{color:"var(--arcd-text-primary)"}}>SC</strong>, outro <strong style={{color:"var(--arcd-text-primary)"}}>saco</strong>,
            e o sistema tratava como três coisas diferentes. Soma errada, curva ABC errada,
            composição que não baixa. Agora é uma lista fechada.
          </p>
        </div>
        <Btn onClick={()=>setUniModal({id:"",sigla:"",nome:""})} full><Ic n="plus"/> Nova unidade</Btn>
        <Inp value={busca} onChange={setBusca} placeholder="Buscar unidade..."/>
        {filtra(unidades,"sigla").map(u => (
          <CadastroLinha key={u.id} titulo={u.sigla} sub={u.nome}
                 onEdit={()=>setUniModal(u)} onDel={()=>excluirUnidade(u)}/>
        ))}
      </>)}

      {/*  INSUMOS  */}
      {sec === "materiais" && (<>
        <Voltar/>
        <Btn onClick={()=>setMatModal({id:"",codigo:proximoCodigoArcd(data),descricao:"",unidade:unidades[0]?.sigla||"un",
          categoria:"estrutural",estoqueMin:"",precoMedio:""})} full>
          <Ic n="plus"/> Novo insumo
        </Btn>
        <Inp value={busca} onChange={setBusca} placeholder="Buscar insumo..."/>
        {filtra(materiais,"descricao").map(m => (
          <CadastroLinha key={m.id} titulo={m.descricao}
                 sub={`${m.codigo ? m.codigo+" · " : ""}${m.unidade} · mín. ${m.estoqueMin}${Number(m.precoMedio)>0 ? " · "+fmt(m.precoMedio) : ""}`}
                 onEdit={()=>setMatModal({...m, estoqueMin:String(m.estoqueMin), precoMedio:String(m.precoMedio)})}/>
        ))}
      </>)}

      {/*  FORNECEDORES  */}
      {sec === "fornecedores" && (<>
        <Voltar/>
        <Btn onClick={()=>setFornModal({id:"",nome:"",nomeFantasia:"",razaoSocial:"",cnpj:"",contato:"",telefone:"",email:"",categorias:[],atividadeCnae:"",situacaoCadastral:"",dataAbertura:"",cep:"",endereco:"",numero:"",complemento:"",bairro:"",cidade:"",uf:"",obs:""})} full>
          <Ic n="plus"/> Novo fornecedor
        </Btn>
        <Inp value={busca} onChange={setBusca} placeholder="Buscar fornecedor..."/>
        {filtra(fornec,"nome").map(f => (
          <CadastroLinha key={f.id} titulo={f.nome}
                 sub={[f.cnpj,f.contato,f.telefone].filter(Boolean).join(" · ") || "sem contato"}
                 onEdit={()=>setFornModal(f)}/>
        ))}
      </>)}

      {/*  TERCEIRIZADOS  */}
      {sec === "terceirizados" && (<>
        <Voltar/>
        <Btn onClick={()=>setTercModal({id:"",nome:"",servico:"",cnpj:"",telefone:"",obraId:""})} full>
          <Ic n="plus"/> Novo terceirizado
        </Btn>
        <Inp value={busca} onChange={setBusca} placeholder="Buscar terceirizado..."/>
        {filtra((data.terceirizados||[]),"nome").map(t => (
          <CadastroLinha key={t.id} titulo={t.nome}
                 sub={[t.servico, t.cnpj, (data.obras||[]).find(o=>o.id===t.obraId)?.name]
                        .filter(Boolean).join(" · ") || "sem detalhes"}
                 onEdit={()=>setTercModal(t)}/>
        ))}
      </>)}

      {/*  COMPOSIÇÕES  */}
      {sec === "composicoes" && (<>
        <Voltar/>
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
            As composições da empresa alimentam todos os orçamentos. Você pode copiar uma composição
            SINAPI ou ORSE, alterar seus insumos e salvá-la com um código próprio, sem modificar a referência oficial.
          </p>
        </div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginTop:"var(--arcd-space-half)"}}>
          <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:C.blue}}>COMPOSIÇÕES DA EMPRESA PARA ORÇAMENTO</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Catálogo comum a todas as obras e orçamentos.</p></div>
          <Btn size="sm" v="ghost" onClick={()=>onTab("orc")}>PESQUISAR E CLONAR SINAPI/ORSE →</Btn>
        </div>
        {compsEmpresa.map(c => {
          const custo=(c.itens||[]).reduce((s,i)=>s+Number(i.coeficiente||0)*Number(i.precoUnit||0),0);
          const origem=c.origemCodigo?`ORIGEM ${c.origemFonte} ${c.origemCodigo}${c.origemDataBase?` · ${c.origemDataBase}`:""}${c.origemUf?` · ${c.origemUf}`:""}`:"CRIAÇÃO PRÓPRIA";
          return <CadastroLinha key={c.id} titulo={`${c.codigo} · ${c.descricao}`}
            sub={`${origem} · ${c.unidade} · ${contar((c.itens||[]).length,"item","itens")} · ${fmt(custo)}`}
            onEdit={()=>setCompEmpresaModal({...c,itens:(c.itens||[]).map(i=>({...i,coeficiente:String(i.coeficiente),precoUnit:String(i.precoUnit)}))})}
            onDel={()=>excluirComposicaoEmpresa(c)}/>;
        })}
        {!compsEmpresa.length&&<VazioObs texto="Nenhuma composição da empresa. Use o orçamento para pesquisar e clonar uma composição SINAPI/ORSE."/>}

        <div style={{borderTop:`var(--arcd-border-width) solid var(--arcd-border-default)`,paddingTop:"var(--arcd-space-3)",marginTop:"var(--arcd-space-1)"}}>
          <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>COMPOSIÇÕES DE ESTOQUE / BAIXA AUTOMÁTICA</p>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Quanto cada serviço executado consome dos materiais cadastrados no estoque.</p>
        </div>
        <Btn onClick={()=>setCompModal({id:"",codigo:proximoCodigoArcd(data),nome:"",unidade:"m2",itens:[{materialId:"",coef:""}]})} full>
          <Ic n="plus"/> Nova composição de estoque
        </Btn>
        {(data.composicoes||[]).map(c => (
          <CadastroLinha key={c.id} titulo={`${c.codigo} · ${c.nome}`}
                 sub={`por 1 ${c.unidade} · ${contar(c.itens.length,"insumo","insumos")}`}
                 onEdit={()=>setCompModal({...c, itens: c.itens.map(i=>({...i,coef:String(i.coef)}))})}/>
        ))}
      </>)}

      {/*  FASES  */}
      {sec === "fases" && (<>
        <Voltar/>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
          As colunas do quadro Kanban. Editar cor, ordem e nome é mais natural
          no próprio quadro, onde você vê o efeito.
        </p>
        {(data.fases||[]).sort((a,b)=>a.ordem-b.ordem).map(f => (
          <div key={f.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",
                                  padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
            <span style={{width:11,height:11,borderRadius:"var(--arcd-radius-control)",background:f.cor,flexShrink:0}}/>
            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",flex:1,minWidth:0}}>{f.nome}</p>
            <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",flexShrink:0}}>
              {contar((data.obras||[]).filter(o=>o.faseId===f.id).length,"obra","obras")}
            </span>
          </div>
        ))}
        <Btn v="ghost" onClick={()=>onTab("obras")} full>Abrir o quadro de obras →</Btn>
      </>)}

      {/*  CATEGORIAS DO DRE  */}
      {sec === "categorias" && (<>
        <Voltar/>
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
            Como as despesas se agrupam no DRE. Crie as suas (ex.: <strong style={{color:"var(--arcd-text-primary)"}}>Combustivel</strong>,
            <strong style={{color:"var(--arcd-text-primary)"}}> EPI</strong>, <strong style={{color:"var(--arcd-text-primary)"}}>Ferramentas</strong>).
            Categoria em uso não pode ser apagada - reclassifique antes.
          </p>
        </div>
        <Btn onClick={()=>setCatModal({ v:"", l:"" })} full><Ic n="plus"/> Nova categoria</Btn>
        {categoriasDesp(data).map(c => {
          const emUso = (data.outrasDesp||[]).filter(d=>d.categoria===c.v).length
                      + (data.despesasEmpresa||[]).filter(d=>d.categoria===c.v).length;
          return (
            <div key={c.v} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",
                                   padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",flex:1,minWidth:0}}>{c.l}</p>
              {emUso > 0 && <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",flexShrink:0}}>{emUso} lanc.</span>}
              <button onClick={()=>setCatModal({ v:c.v, l:c.l })} style={{background:"transparent",
                      border:0,color:"var(--arcd-text-secondary)",cursor:"pointer",padding:"var(--arcd-space-1)"}}><Ic n="edit" s={14}/></button>
              {c.v !== "outros" && (
                <button onClick={()=>excluirCategoria(c)} style={{background:"transparent",
                        border:0,color:C.red,cursor:"pointer",padding:"var(--arcd-space-1)"}}><Ic n="trash" s={14}/></button>
              )}
            </div>
          );
        })}
      </>)}

      {/*  MODAIS  */}
      {catModal && (
        <Modal title={catModal.v ? "Editar categoria" : "Nova categoria"} onClose={()=>setCatModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <Inp label="Nome da categoria *" value={catModal.l}
                 onChange={v=>setCatModal(f=>({...f,l:v}))} placeholder="Ex.: Combustivel"/>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="ghost" onClick={()=>setCatModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>salvarCategoria(catModal)} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}

      {uniModal && (
        <Modal title={uniModal.id ? "Editar unidade" : "Nova unidade"} onClose={()=>setUniModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
              <Inp label="Sigla *" value={uniModal.sigla}
                   onChange={v=>setUniModal(f=>({...f,sigla:v}))} placeholder="sc"/>
              <Inp label="Nome" value={uniModal.nome}
                   onChange={v=>setUniModal(f=>({...f,nome:v}))} placeholder="Saco"/>
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="ghost" onClick={()=>setUniModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>salvarUnidade(uniModal)} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}

      {matModal && <ModalMaterial form={matModal} setForm={setMatModal} onSave={salvarMaterial}
                                  unidades={unidades}/>}
      {fornModal && <FornecedorEditorPilot form={fornModal} setForm={setFornModal} onSave={salvarForn}/>}
      {compEmpresaModal && <Modal title="Editar composição da empresa" onClose={() => setCompEmpresaModal(null)} wide
        footer={<>
          <Btn v="secondary" onClick={() => setCompEmpresaModal(null)}>Cancelar</Btn>
          <Btn onClick={() => salvarComposicaoEmpresa(compEmpresaModal)}>Salvar no cadastro</Btn>
        </>}>
        <div className="grid min-w-0 gap-[var(--arcd-space-3)]">
          {compEmpresaModal.origemCodigo && <div className="arcd-data-table p-[var(--arcd-space-2)]">
            <p className="arcd-body-muted">Origem preservada</p>
            <p className="brk arcd-heading-card">{compEmpresaModal.origemFonte} {compEmpresaModal.origemCodigo}{compEmpresaModal.origemDataBase ? ` · ${compEmpresaModal.origemDataBase}` : ""}{compEmpresaModal.origemUf ? ` · ${compEmpresaModal.origemUf}` : ""}</p>
          </div>}
          <div style={{ display: "grid", gridTemplateColumns: formGrid(3), gap: "var(--arcd-space-2)" }}>
            <Inp label="Código automático" value={compEmpresaModal.codigo} onChange={() => {}} disabled />
            <Inp label="Unidade *" value={compEmpresaModal.unidade} onChange={unidade => setCompEmpresaModal(form => ({ ...form, unidade }))} />
            <div className="arcd-data-table p-[var(--arcd-space-2)]">
              <p className="arcd-body-muted">Custo unitário</p>
              <p className="arcd-heading-card tabular-nums">
                {fmt((compEmpresaModal.itens || []).reduce((total, item) => total + Number(item.coeficiente || 0) * Number(item.precoUnit || 0), 0))}
              </p>
            </div>
          </div>
          <Inp label="Descrição *" value={compEmpresaModal.descricao} onChange={descricao => setCompEmpresaModal(form => ({ ...form, descricao }))} />
          <div className="flex flex-wrap items-center justify-between gap-[var(--arcd-space-2)]">
            <h3 className="arcd-heading-card">Insumos e composições auxiliares</h3>
            <Btn size="sm" v="secondary" onClick={() => setCompEmpresaModal(form => ({ ...form, itens: [
              ...(form.itens || []),
              { id: uid(), fonte: "SINAPI", tipoItem: "INSUMO", codigo: "", descricao: "", unidade: "UN", coeficiente: "1", precoUnit: "0", dataBase: "", uf: "" },
            ] }))}><Ic n="plus" /> Adicionar item manual</Btn>
          </div>
          <CompositionItemsTable items={compEmpresaModal.itens || []}
            onChange={change => setCompEmpresaModal(form => ({ ...form, itens: change(form.itens || []) }))} />
        </div>
      </Modal>}
      {compModal && <ModalComposicao form={compModal} setForm={setCompModal} onSave={salvarComposicao}
                                     materiais={materiais} unidades={unidades}/>}

      {tercModal && (
        <Modal title={tercModal.id ? "Editar terceirizado" : "Novo terceirizado"}
               onClose={()=>setTercModal(null)} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
            <Inp label="Nome *" value={tercModal.nome}
                 onChange={v=>setTercModal(f=>({...f,nome:v}))} placeholder="Equipe Gesso Silva"/>
            <Inp label="Serviço" value={tercModal.servico}
                 onChange={v=>setTercModal(f=>({...f,servico:v}))} placeholder="Gesso, pintura..."/>
            <CampoCNPJ label="CNPJ (busca) / CPF" value={tercModal.cnpj}
                 onChange={v=>setTercModal(f=>({...f,cnpj:v}))}
                 onEncontrado={d=>setTercModal(f=>({
                   ...f,
                   nome: f.nome || d.nome,
                   telefone: f.telefone || d.telefone,
                   email: f.email || d.email,
                   cep: f.cep || d.cep,
                   endereco: f.endereco || [d.logradouro, d.numero].filter(Boolean).join(", "),
                   cidade: f.cidade || d.cidade,
                   ufEnd: f.ufEnd || d.uf,
                 }))}/>
            <Inp label="Telefone" value={tercModal.telefone}
                 onChange={v=>setTercModal(f=>({...f,telefone:v}))}/>
            <div style={{gridColumn:"1/-1"}}>
              <Sel label="Obra" value={tercModal.obraId}
                   onChange={v=>setTercModal(f=>({...f,obraId:v}))}
                   options={[{v:"",l:"- sem obra fixa -"},
                             ...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
            </div>
            <div style={{gridColumn:"1/-1",display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="ghost" onClick={()=>setTercModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>salvarTerc(tercModal)} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}



const CAIXA_CATS = [
  { v:"material",     l:"Material de construção", icon:"" },
  { v:"ferramenta",   l:"Ferramenta / Equipamento", icon:"" },
  { v:"frete",        l:"Frete / Transporte",     icon:"" },
  { v:"servico",      l:"Serviço avulso",         icon:"" },
  { v:"taxa",         l:"Taxa / Documentação",    icon:"" },
  { v:"outros",       l:"Outros",                 icon:"" },
];

function CaixaObra({data,showToast,currentUser,dispatchCommand}) {
  return <WorkCashView data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchCommand}
    categories={CAIXA_CATS} onReport={(obra,caixa)=>gerarRelatorioCaixaObraPDF(data,obra,caixa,showToast)}/>;
}

//
// DRE DA EMPRESA - Demonstrativo de Resultado do Exercício Gerencial
//

export const CATS_DESP = COMPANY_EXPENSE_CATEGORIES.map(category => ({
  v:category.id, l:category.label, grupo:category.group,
}));
const GRUPOS_DESP = COMPANY_EXPENSE_GROUPS.map(group => ({
  v:group.id, l:group.label, shortLabel:group.shortLabel,
}));
const emptyCompanyExpenseForm = competencia => ({
  competencia, categoria:"aluguel", descricao:"", valor:"", recorrente:false,
  fornecedor:"", documento:"", centroCusto:"escritorio", vencimento:"",
  formaPagamento:"", cartao:"", parcelas:"1", pago:false, dataPagamento:"",
  observacao:"",
});

function DREEmpresa(props) {
  const [annual,setAnnual]=useWorkspaceState("dre_emp","annual",false);
  const {navigate,intent}=useWorkflow();
  const user=props.currentUser;
  useEffect(()=>{
    if(intent?.tabId==="dre_emp"&&intent.action==="review-company-purchase-expenses"&&
      ["admin","financeiro"].includes(user?.role)&&!user.obraId&&podeAcessarAba(user,"dre_emp"))setAnnual(false);
  },[intent?.sequence]);
  const openBank=["admin","financeiro"].includes(user?.role)&&!user?.obraId&&podeAcessarAba(user,"conc")
    ? id=>navigate("conc",{},{action:"review-financial-origin",record:{transactionIds:[id],label:"Memorial do DRE"}})
    : undefined;
  return <><div className="annual-dre__view-switch" aria-label="Visão do DRE"><button type="button" aria-pressed={!annual} onClick={()=>setAnnual(false)}>DRE mensal e lançamentos</button><button type="button" aria-pressed={annual} onClick={()=>setAnnual(true)}>DRE anual ajustável</button></div>{annual?<AnnualDre update={props.update} onOpenWork={props.onOpenWork} onOpenBank={openBank}/>:<DREEmpresaMensal {...props} onOpenBank={openBank}/>}</>;
}

function DREEmpresaMensal({ data, showToast, currentUser=null, dispatchCommand=null, onOpenWork, onOpenBank }) {
  const {intent,navigate}=useWorkflow();
  const useSessionState=(key,initial)=>useWorkspaceState("dre_emp",key,initial);
  useWorkspaceScroll("dre_emp");
  const { cols, isMobile, formGrid } = useBreakpoint();
  const now = new Date();
  const [year,  setYear]   = useSessionState("year",now.getFullYear());
  const [month, setMonth]  = useSessionState("month",now.getMonth());
  const [bankAccount,setBankAccount]=useSessionState("bankAccount","");
  const [abaDRE, setAbaDRE] = useSessionState("abaDRE","inteligencia");
  const seeBankPosition=['admin','financeiro'].includes(currentUser?.role)&&!currentUser?.obraId&&podeAcessarAba(currentUser,'conc');
  useEffect(()=>{
    if(intent?.tabId!=="dre_emp"||intent.action==="resume")return;
    if(intent.scope.year!=null)setYear(intent.scope.year);
    if(intent.scope.month!=null)setMonth(intent.scope.month);
    if(intent.action==="review-company-purchase-expenses"&&["admin","financeiro"].includes(currentUser?.role)&&
      !currentUser.obraId&&podeAcessarAba(currentUser,"dre_emp"))setAbaDRE("despesas");
  },[intent?.sequence]);
  useRememberWorkflowScope("dre_emp",{obraId:"",year,month,period:"mes"});
  const [memorialDetail,setMemorialDetail]=useState(null);
  const [analiseConsultada, setAnaliseIA] = useState(null);
  const [analisandoIA, setAnalisandoIA] = useState(false);
  const [despModal, setDespModal] = useState(false);
  const [expenseCommandPending,setExpenseCommandPending]=useState(false);
  const [editDesp,  setEditDesp]  = useState(null);
  const [despForm,  setDespForm]  = useState(emptyCompanyExpenseForm(""));
  const [recurrencePreview,setRecurrencePreview]=useState(null);
  const [expenseGroupFilter,setExpenseGroupFilter]=useState("all");
  const [expenseCenterFilter,setExpenseCenterFilter]=useSessionState("expenseCenterFilter","all");
  const [expenseSearch,setExpenseSearch]=useState("");
  const [novaConsulta,setNovaConsulta]=useState(0);
  const consulta=useMemo(()=>({year,month,includeBankAudit:seeBankPosition}),[data,year,month,novaConsulta,seeBankPosition]);
  const [respostaRazao,setRespostaRazao]=useState(null);
  const respostaAtual=respostaRazao?.consulta===consulta?respostaRazao:null;
  const razaoEmpresa=respostaAtual?.report||null;
  const razaoCarregando=!respostaAtual;
  const analiseIA=analiseConsultada?.consulta===consulta?analiseConsultada.resultado:null;
  const DF = k => v => setDespForm(f=>({...f,[k]:v}));

  const ym      = `${year}-${String(month+1).padStart(2,"0")}`;
  const openNewCompanyExpense=()=>{
    setDespForm(emptyCompanyExpenseForm(ym));
    setEditDesp(null);
    setDespModal(true);
  };
  const openEditCompanyExpense=expense=>{
    const persisted=(data.despesasEmpresa||[]).find(item=>item.id===expense.id)||{};
    setDespForm({
      ...emptyCompanyExpenseForm(expense.competencia||ym),
      ...persisted,...expense,
      valor:String(expense.valor??persisted.valor??""),
      parcelas:String(expense.parcelas??persisted.parcelas??1),
      recorrente:expense.recorrente===true||persisted.recorrente===true,
      pago:expense.pago===true||persisted.pago===true,
    });
    setEditDesp(expense.id);
    setDespModal(true);
  };
  // A tela empresarial é leitora do snapshot canônico. Não há fallback para
  // filtros/reduções locais: se a projeção ainda não estiver disponível, a UI
  // mostra estado vazio e deixa explícita a pendência de sincronização.
  const dreVazio=useMemo(()=>({
    ym,faturamentoObras:0,receitaLocacoes:0,faturamentoTotal:0,recebidoObras:0,descontoLocacoes:0,deducoesTributarias:0,deducaoISS:0,deducaoPIS:0,deducaoCOFINS:0,totalDeducoes:0,receitaLiquida:0,
    laborTotal:0,benefTotal:0,tercTotal:0,rescTotal:0,outrasDiretas:0,repasseEquipamentosTerceiros:0,manutencaoLocacoes:0,custoLocacoes:0,totalCSP:0,lucroBruto:0,margemBruta:0,
    despPorCat:Object.fromEntries(CATS_DESP.map(item=>[item.v,0])),despPorGrupo:emptyCompanyExpenseGroupTotals(),
    totalDespPessoal:0,totalDespOcupacao:0,totalDespAdministrativo:0,totalDespComercial:0,totalDespFinanceiro:0,
    totalDespAdmin:0,totalDespFiscal:0,totalDespOutros:0,totalDespOp:0,
    ebitda:0,margemEbitda:0,resultFinanceiro:0,lair:0,provisaoIR:0,provisaoCSLL:0,totalImpostoLucro:0,lucroLiquido:0,margemLiquida:0,
    despEmp:[],porObra:[],entradasCaixa:0,saidasCaixa:0,saldoCaixa:0,contasReceber:0,contasPagar:0,comprometido:0,
    recebimentosNaoAlocados:0,pagamentosNaoAlocados:0,
  }),[ym]);
  useEffect(()=>{
    let ativo=true;
    setMemorialDetail(null);
    consultarDreEmpresaCanonico(consulta).then(report=>{
      if(!ativo)return;
      const valido=report?.status===200&&["canonical_ledger","closed_snapshot"].includes(report.source)
        &&["faturamentoTotal","receitaLiquida","ebitda","lucroLiquido"].every(field=>Number.isFinite(report.current?.[field]));
      setRespostaRazao(valido?{consulta,report}:{consulta,erro:report?.error||"O razão não retornou o demonstrativo deste período."});
    }).catch(()=>{
      if(ativo)setRespostaRazao({consulta,erro:"Confira a conexão e tente novamente."});
    });
    return()=>{ativo=false;};
  },[consulta]);
  const dre = useMemo(()=>["canonical_ledger","closed_snapshot"].includes(razaoEmpresa?.source)&&razaoEmpresa.current
    ? {...dreVazio,...razaoEmpresa.current,fonteFinanceira:"razao_canonico"}
    : {...dreVazio,fonteFinanceira:"sincronizacao_pendente"},[dreVazio,razaoEmpresa]);
  const expenseGroupTotals=useMemo(()=>GRUPOS_DESP.reduce((totals,group)=>({
    ...totals,
    [group.v]:Number(dre.despPorGrupo?.[group.v] ?? CATS_DESP
      .filter(category=>category.grupo===group.v)
      .reduce((sum,category)=>sum+Number(dre.despPorCat?.[category.v]||0),0)),
  }),emptyCompanyExpenseGroupTotals()),[dre.despPorCat,dre.despPorGrupo]);
  const visibleCompanyExpenses=useMemo(()=>{
    const query=expenseSearch.trim().toLowerCase();
    return (dre.despEmp||[]).filter(expense=>{
      const group=companyExpenseGroup(expense.categoria).id;
      if(expenseGroupFilter!=="all"&&group!==expenseGroupFilter)return false;
      if(expenseCenterFilter!=="all"&&expense.centroCusto!==expenseCenterFilter)return false;
      if(!query)return true;
      return [
        expense.descricao,expense.fornecedor,expense.documento,expense.cartao,
        companyExpenseCategory(expense.categoria).label,companyExpenseGroup(expense.categoria).label,companyCostCenterLabel(expense.centroCusto),
      ].join(" ").toLowerCase().includes(query);
    });
  },[dre.despEmp,expenseGroupFilter,expenseCenterFilter,expenseSearch]);
  const expenseControl=useMemo(()=>{
    const todayIso=today();
    return (dre.despEmp||[]).reduce((summary,expense)=>{
      if(expense.pago===true){summary.paid+=Number(expense.valor||0);return summary;}
      summary.open+=Number(expense.valor||0);
      if(expense.vencimento&&expense.vencimento<todayIso)summary.overdue+=Number(expense.valor||0);
      return summary;
    },{paid:0,open:0,overdue:0});
  },[dre.despEmp]);
  const period  = `${fullMonth(month)} ${year}`;
  const years   = Array.from({length:4},(_,i)=>now.getFullYear()-2+i).map(y=>({v:String(y),l:String(y)}));
  const fmt2    = n => Number(n||0).toFixed(2).replace(".",",");

  const currentMonth = today().slice(0,7);
  const historico = useMemo(() => companyDreHistory({
    year, month, report:razaoEmpresa, currentMonth,
  }), [year,month,razaoEmpresa,currentMonth]);

  const diagnosticoGerencial = useMemo(() => {
    const alertas = [];
    const acoesObra = dre.porObra.map(o => {
      const custoMO=o.laborCost+o.benefitCost;
      const semReceita=o.receita<=0&&o.despesa>0;
      const margem=o.margemPct;
      let nivel="saudavel", titulo="Margem preservada", acao="Manter acompanhamento semanal de custos e faturamento.";
      if(semReceita){nivel="critico";titulo="Custo sem faturamento no período";acao="Confirmar competência da medição e programar faturamento do serviço executado.";}
      else if(o.resultado<0){nivel="critico";titulo="Obra operando com resultado negativo";acao="Revisar imediatamente medição, efetivo alocado, terceiros e despesas não previstas.";}
      else if(margem!=null&&margem<15){nivel="atencao";titulo="Margem abaixo da faixa de segurança";acao="Negociar medição adicional e limitar custos até recuperar margem acima de 15%.";}
      else if(o.terc>o.despesa*.45&&o.despesa>0){nivel="atencao";titulo="Terceirização concentra os custos";acao="Conferir medições dos terceiros e comparar execução contratada versus entregue.";}
      else if(custoMO>o.despesa*.7&&o.despesa>0){nivel="atencao";titulo="Mão de obra concentra os custos";acao="Revisar produtividade, lotação diária e aderência do efetivo ao cronograma.";}
      return {...o,nivel,titulo,acao,custoMO};
    }).sort((a,b)=>({critico:0,atencao:1,saudavel:2}[a.nivel]-{critico:0,atencao:1,saudavel:2}[b.nivel]||a.resultado-b.resultado));
    const conversao=dre.faturamentoObras>0?dre.recebidoObras/dre.faturamentoObras*100:0;
    const pesoCSP=dre.receitaLiquida>0?dre.totalCSP/dre.receitaLiquida*100:0;
    const pesoOp=dre.receitaLiquida>0?dre.totalDespOp/dre.receitaLiquida*100:0;
    if(conversao<70&&dre.faturamentoObras>0)alertas.push({nivel:"critico",titulo:"Caixa abaixo do faturamento",texto:`Apenas ${conversao.toFixed(0)}% do faturado entrou em caixa.`,acao:"Priorizar cobrança das medições vencidas e confirmar datas de recebimento."});
    if(dre.receitaLiquida>0&&dre.margemEbitda<10)alertas.push({nivel:dre.ebitda<0?"critico":"atencao",titulo:"Resultado operacional pressionado",texto:`Margem EBITDA de ${dreMargin(dre.receitaLiquida,dre.margemEbitda)}.`,acao:"Atacar primeiro custos das obras negativas e despesas administrativas recorrentes."});
    if(pesoCSP>75)alertas.push({nivel:"atencao",titulo:"Custos diretos elevados",texto:`O CSP consome ${pesoCSP.toFixed(0)}% da receita líquida.`,acao:"Revisar produtividade de mão de obra, terceiros e despesas diretas por obra."});
    if(pesoOp>15)alertas.push({nivel:"atencao",titulo:"Estrutura administrativa pesada",texto:`Despesas operacionais representam ${pesoOp.toFixed(0)}% da receita líquida.`,acao:"Revisar contratos recorrentes e separar despesas que pertencem às obras."});
    const criticos=acoesObra.filter(o=>o.nivel==="critico").length;
    const atencao=acoesObra.filter(o=>o.nivel==="atencao").length;
    const score=Math.max(0,Math.min(100,100-criticos*18-atencao*8-(dre.ebitda<0?20:0)-(conversao<70?12:0)));
    return {alertas,acoesObra,conversao,pesoCSP,pesoOp,score,criticos,atencao};
  },[dre]);

  const executarAnaliseIA = async () => {
    setAnalisandoIA(true);
    try{
      const contexto={
        modulo:"dre",periodo:ym,
        empresa:{
          faturamento:dre.receitaLocacoes,recebido:null,receitaLiquida:dre.receitaLiquida,
          deducoes:{iss:dre.deducaoISS,pis:dre.deducaoPIS,cofins:dre.deducaoCOFINS,total:dre.totalDeducoes},
          custosDiretos:{repassesEManutencao:dre.custoLocacoes,total:dre.totalCSP},
          lucroBruto:dre.lucroBruto,margemBruta:dre.margemBruta,
          despesasOperacionais:{
            pessoal:expenseGroupTotals.pessoal,ocupacao:expenseGroupTotals.ocupacao,
            administrativas:expenseGroupTotals.administrativo,comercialViagens:expenseGroupTotals.comercial,
            financeiras:expenseGroupTotals.financeiro,fiscais:expenseGroupTotals.fiscal,
            outras:expenseGroupTotals.outros,total:dre.totalDespOp,porCategoria:dre.despPorCat,
          },
          ebitda:dre.ebitda,margemEbitda:dre.margemEbitda,lucroLiquido:dre.lucroLiquido,margemLiquida:dre.margemLiquida,
        },
        obras:[],
        tendencia:historico.map(h=>({mes:h.mes,receitaLocacoes:h.receitaLocacoes,custosDiretos:h.totalCSP,despesasOperacionais:h.totalDespOp,ebitda:h.ebitda,lucroLiquido:h.lucroLiquido})),
      };
      const prompt=`Você é o CFO da operação de locação de equipamentos. Produza uma Avaliação completa somente sobre o DRE das locações fornecido e retorne SOMENTE JSON válido:
{"veredicto":"saudavel|atencao|critico","resumoExecutivo":"4 a 6 frases objetivas com decisão central","diagnosticoEmpresa":{"resultado":"faturamento, lucro bruto, EBITDA e lucro líquido","caixa":"faturamento versus recebimento e risco","custos":"composição e concentração","maoDeObra":"custo, pessoas e homem-dias","tendencia":"comparação dos seis meses"},"indicadores":[{"nome":"indicador","valor":"valor fornecido ou percentual calculável","leitura":"interpretação curta"}],"prioridades":[{"nivel":"critico|atencao|oportunidade","titulo":"curto","evidencia":"com números fornecidos","causaProvavel":"hipótese identificada","acao":"decisão objetiva","impactoEsperado":"efeito, sem inventar valor","prazo":"Hoje|7 dias|30 dias","indicador":"como medir"}],"obras":[{"obraId":"ID existente","veredicto":"saudavel|atencao|critico","diagnostico":"resultado e margem","caixa":"situação observável","custos":"principal concentração","maoDeObra":"se está adequada, precisa revisão ou é inconclusiva","historico":"leitura mês a mês","riscos":["curto"],"acoes":["específica"],"impacto":"alto|medio|baixo"}],"plano30Dias":[{"ordem":1,"prazo":"Hoje|7 dias|15 dias|30 dias","acao":"verificável","responsavelSugerido":"função","indicador":"como medir conclusão"}],"oportunidades":["sustentada pelos dados"],"inconsistenciasDados":["ausência ou limitação"],"conclusao":"veredicto final em 2 a 4 frases"}.
Regras: não inclua faturamento, folha, compras ou custos de execução das obras. Não invente números, datas, clientes, recebimentos ou causas. Analise receita de locações, repasses, manutenção, despesas operacionais e evolução mensal. Faça no máximo 7 prioridades e 10 ações.`;
      const resposta=await chamarIA({modulo:"dre",prompt,contexto});
      if(!resposta.ok)throw new Error(resposta.error||"A IA não respondeu.");
      const estruturada=jsonDaRespostaIA(resposta.reply||resposta.answer);
      setAnaliseIA({consulta,resultado:{...estruturada,geradoEm:new Date().toISOString()}});
      showToast("Avaliação do CFO gerada pelo Gemini.");
    }catch(error){showToast(error.message||"Não foi possível gerar o parecer.","error");}
    finally{setAnalisandoIA(false);}
  };

  const copiarParecer = async () => {
    const linhas=[
      `AVALIAÇÃO DO CFO · ${period}`,
      analiseIA?.resumoExecutivo||analiseIA?.resumo||`Saúde financeira ${diagnosticoGerencial.score}/100.`,
      analiseIA?.diagnosticoEmpresa?.resultado&&`\nRESULTADO\n${analiseIA.diagnosticoEmpresa.resultado}`,
      analiseIA?.diagnosticoEmpresa?.caixa&&`\nCAIXA\n${analiseIA.diagnosticoEmpresa.caixa}`,
      analiseIA?.diagnosticoEmpresa?.custos&&`\nCUSTOS\n${analiseIA.diagnosticoEmpresa.custos}`,
      ...((analiseIA?.prioridades||diagnosticoGerencial.alertas).map(x=>`• ${x.titulo}: ${x.evidencia||x.texto||""} Ação: ${x.acao}`)),
      ...((analiseIA?.obras||diagnosticoGerencial.acoesObra.filter(o=>o.nivel!=="saudavel")).map(x=>`• ${x.nome||data.obras.find(o=>o.id===x.obraId)?.name||"Obra"}: ${x.diagnostico||x.titulo}. ${x.acao}`)),
      ...(analiseIA?.plano30Dias||[]).map(x=>`${x.ordem}. [${x.prazo}] ${x.acao} · ${x.responsavelSugerido} · Indicador: ${x.indicador}`),
      analiseIA?.conclusao&&`\nCONCLUSÃO\n${analiseIA.conclusao}`,
    ].filter(Boolean).join("\n");
    try{await navigator.clipboard.writeText(linhas);showToast("Parecer copiado.");}
    catch{showToast("Não foi possível copiar o parecer.","error");}
  };

  const imprimirRelatorioIA = () => {
    if(!analiseIA){showToast("Gere a Avaliação do CFO com o Gemini primeiro.","warn");return;}
    const lista=(itens=[])=>`<ul>${itens.map(x=>`<li>${escapeHtml(typeof x==="string"?x:x.acao||x.titulo||"")}</li>`).join("")}</ul>`;
    const obras=(analiseIA.obras||[]).map(o=>`<section class="obra">
      <h3>${escapeHtml(data.obras.find(x=>x.id===o.obraId)?.name||"Obra")}</h3>
      <p>${escapeHtml(o.diagnostico||"")}</p>
      <p><b>Caixa:</b> ${escapeHtml(o.caixa||"Não conclusivo")}</p>
      <p><b>Custos:</b> ${escapeHtml(o.custos||"Não conclusivo")}</p>
      ${lista(o.riscos)}${lista(o.acoes)}
    </section>`).join("");
    const html=`<!doctype html><html><head><meta charset="utf-8"><title>Relatório gerencial DRE · ${escapeHtml(period)}</title><style>
*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#252a2e;margin:0;padding:28px;font-size:11px}.toolbar{position:fixed;right:14px;top:12px}.toolbar button{padding:9px 14px;border:0;background:#d4af37;font-weight:700}.head{border-bottom:3px solid #b38c1b;padding-bottom:14px;margin-bottom:18px}.head small{color:#8a6b13;font-weight:700}.head h1{font-size:23px;margin:4px 0}.head p{color:#6f777c}.summary{font-size:13px;line-height:1.55;background:#f3f4f4;padding:13px;border-left:3px solid #b38c1b}.grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:15px 0}.box,.obra{border:1px solid #d8dcde;padding:11px;break-inside:avoid}.box h2,.obra h3{font-size:12px;margin:0 0 6px}.box p,.obra p{line-height:1.45;margin:4px 0}h2.sec{font-size:14px;margin:20px 0 8px;border-bottom:1px solid #ccd1d3;padding-bottom:5px}ul{padding-left:17px;margin:6px 0;line-height:1.45}.plan{width:100%;border-collapse:collapse}.plan th,.plan td{border-bottom:1px solid #ddd;padding:7px;text-align:left}.plan th{background:#eceeef;font-size:9px}.foot{margin-top:20px;color:#888;font-size:8px;border-top:1px solid #ddd;padding-top:8px}@media print{.toolbar{display:none}@page{size:A4;margin:10mm}body{padding:0}}</style></head><body>
<div class="toolbar"><button onclick="window.print()">Imprimir / salvar PDF</button></div>
<header class="head"><small>MARCELL · DIREÇÃO FINANCEIRA</small><h1>Avaliação do CFO</h1><p>${escapeHtml(period)} · Gemini · Veredicto: ${escapeHtml(analiseIA.veredicto||"inconclusivo")} · ${escapeHtml(new Date(analiseIA.geradoEm).toLocaleString("pt-BR"))}</p></header>
<p class="summary">${escapeHtml(analiseIA.resumoExecutivo||analiseIA.resumo||"")}</p>
<div class="grid">${Object.entries(analiseIA.diagnosticoEmpresa||{}).map(([k,v])=>`<div class="box"><h2>${escapeHtml(k.toUpperCase())}</h2><p>${escapeHtml(v)}</p></div>`).join("")}</div>
<h2 class="sec">Prioridades</h2>${(analiseIA.prioridades||[]).map((x,i)=>`<div class="box"><h2>${i+1}. ${escapeHtml(x.titulo||"")}</h2><p>${escapeHtml(x.evidencia||"")}</p><p><b>Ação:</b> ${escapeHtml(x.acao||"")} · ${escapeHtml(x.prazo||"")}</p></div>`).join("")}
<h2 class="sec">Análise por obra</h2><div class="grid">${obras}</div>
<h2 class="sec">Plano de 30 dias</h2><table class="plan"><thead><tr><th>PRAZO</th><th>AÇÃO</th><th>RESPONSÁVEL</th><th>INDICADOR</th></tr></thead><tbody>${(analiseIA.plano30Dias||[]).map(x=>`<tr><td>${escapeHtml(x.prazo||"")}</td><td>${escapeHtml(x.acao||"")}</td><td>${escapeHtml(x.responsavelSugerido||"")}</td><td>${escapeHtml(x.indicador||"")}</td></tr>`).join("")}</tbody></table>
<h2 class="sec">Oportunidades</h2>${lista(analiseIA.oportunidades)}
<h2 class="sec">Limitações e dados a conferir</h2>${lista(analiseIA.inconsistenciasDados)}
<h2 class="sec">Veredicto do CFO</h2><p>${escapeHtml(analiseIA.conclusao||"")}</p>
<p class="foot">Relatório gerencial baseado nos dados disponíveis no MARCELL. Não substitui validação contábil, fiscal ou documental.</p></body></html>`;
    openReportPreview(html);
  };

  // A cópia só é enviada depois da revisão das obrigações selecionadas.
  const replicarRecorrentes = () => {
    const fromCompetence=month===0?`${year-1}-12`:`${year}-${String(month).padStart(2,"0")}`;
    const plan=previewCompanyRecurrences(data,{fromCompetence,toCompetence:ym});
    setRecurrencePreview({...plan,fromCompetence,toCompetence:ym,selected:plan.rows.filter(row=>row.eligible).map(row=>row.source.id)});
  };
  const confirmarRecorrentes = async() => {
    if(!dispatchCommand||expenseCommandPending||!recurrencePreview?.selected.length)return;
    setExpenseCommandPending(true);
    try{
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.COMPANY_RECURRING_EXPENSES_REPLICATED,
        idempotencyKey:`company-expenses-replicate-${recurrencePreview.toCompetence}-${uid()}`,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{fromCompetence:recurrencePreview.fromCompetence,toCompetence:recurrencePreview.toCompetence,
          sourceIds:recurrencePreview.selected,previewFingerprint:recurrencePreview.fingerprint,
          ids:recurrencePreview.selected.map(()=>uid())},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a cópia.");
      setRecurrencePreview(null);
      showToast(`${contar(result.copied||0,"despesa recorrente copiada","despesas recorrentes copiadas")}.`);
    }catch(error){setRecurrencePreview(current=>({...current,error:error.message}));}
    finally{setExpenseCommandPending(false);}
  };

  const saveDesp = async() => {
    if(!dispatchCommand||expenseCommandPending)return;
    const id=editDesp||uid();
    setExpenseCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.despesasEmpresa||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.COMPANY_EXPENSE_SAVED,
          idempotencyKey:`company-expense-save-${id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{expense:{...despForm,id}},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a despesa.");
      setDespModal(false);setEditDesp(null);
      setDespForm(emptyCompanyExpenseForm(""));
      showToast(editDesp?"Despesa atualizada.":"Despesa registrada.");
    }catch(error){
      showToast(error.message||"Não foi possível registrar a despesa.","error");
    }finally{
      setExpenseCommandPending(false);
    }
  };

  const delDesp = async id => {
    const motivo=window.prompt("Motivo do cancelamento da despesa:");
    if(!String(motivo||"").trim())return;
    if(!dispatchCommand||expenseCommandPending)return;
    setExpenseCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.despesasEmpresa||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.COMPANY_EXPENSE_CANCELLED,
          idempotencyKey:`company-expense-cancel-${id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{expenseId:id,reason:motivo},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o cancelamento.");
      showToast("Despesa cancelada e preservada para auditoria.");
    }catch(error){
      showToast(error.message||"Não foi possível cancelar a despesa.","error");
    }finally{
      setExpenseCommandPending(false);
    }
  };

  //  PDF gerencial
  const gerarPDF = () => {
    const d=dre;
    const row=(label,value,cls="entry")=>
      `<tr class="${cls}"><td>${label}</td><td class="val ${value<0?'neg':value>0?'pos':''}">${value<0?'(R$ '+fmt2(-value)+')':'R$ '+fmt2(value)}</td></tr>`;
    const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>DRE - ${period}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,sans-serif;color:#121212;background:#fff;padding:30px;font-size:11px}
.btn-print{position:fixed;top:10px;right:10px;background:#D4AF37;color:#fff;border:none;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer}
.ph{display:flex;align-items:center;gap:14px;padding-bottom:14px;border-bottom:3px solid #121212;margin-bottom:20px}
.logo{background:#121212;color:#D4AF37;padding:10px 16px;font-family:Georgia;font-size:22px;font-weight:900;letter-spacing:2px}
.company h1{font-size:16px;font-weight:900}.company p{font-size:10px;color:#666;margin-top:2px}
.period{font-size:18px;font-weight:900;text-align:right;flex:1}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}
.kpi{border:1px solid #ddd;padding:10px 12px}
.kpi.gold{border-top:3px solid #D4AF37}.kpi.green{border-top:3px solid #2E7D32}.kpi.red{border-top:3px solid #C62828}.kpi.blue{border-top:3px solid #1565C0}
.kpi-l{font-size:9px;font-weight:700;text-transform:uppercase;color:#777}.kpi-v{font-size:16px;font-weight:900;margin-top:4px}
table{width:100%;border-collapse:collapse;margin:4px 0}
td{padding:5px 8px;border-bottom:1px solid #f0f0f0;font-size:11px}
td.val{text-align:right;font-weight:700;min-width:110px}
.pos{color:#2E7D32}.neg{color:#C62828}
.sec td{background:#F5F3EE;font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:#3D3530;padding:5px 8px;border-bottom:1px solid #E8E4DC}
.sub td{padding-left:18px;color:#555;font-style:italic}
.subtot td{font-weight:900;background:#F5F3EE;border-top:2px solid #C8C2B6}
.result td{font-size:13px;font-weight:900;border-top:2px solid #121212}
.result.liq td{font-size:15px}
.footer{margin-top:28px;text-align:center;font-size:9px;color:#bbb;border-top:1px solid #eee;padding-top:8px}
@media print{.btn-print{display:none}}
</style></head>
<body>
<button class="btn-print" onclick="window.print()"> Imprimir / PDF</button>
<div class="ph">
  <div class="logo">MARCELL</div>
  <div class="company">
    <h1>${escapeHtml(data.config.companyName||"MARCELL")}</h1>
    ${data.config.cnpj?`<p>CNPJ: ${escapeHtml(data.config.cnpj)}</p>`:""}
    <p>Demonstrativo de Resultado do Exercício - DRE Gerencial</p>
  </div>
  <div class="period">${period}</div>
</div>
<div class="kpis">
  <div class="kpi gold"><p class="kpi-l">Faturamento Bruto</p><p class="kpi-v">R$ ${fmt2(d.faturamentoTotal)}</p></div>
  <div class="kpi blue"><p class="kpi-l">Lucro Bruto</p><p class="kpi-v ${d.lucroBruto<0?'neg':'pos'}">R$ ${fmt2(d.lucroBruto)}</p></div>
  <div class="kpi green"><p class="kpi-l">EBITDA</p><p class="kpi-v ${d.ebitda<0?'neg':'pos'}">R$ ${fmt2(d.ebitda)}</p></div>
  <div class="kpi ${d.lucroLiquido>=0?'green':'red'}"><p class="kpi-l">Lucro Líquido</p><p class="kpi-v ${d.lucroLiquido<0?'neg':'pos'}">R$ ${fmt2(d.lucroLiquido)}</p></div>
</div>
<table><tbody>
  <tr class="sec"><td>RECEITA BRUTA DA EMPRESA</td><td class="val">R$ ${fmt2(d.faturamentoTotal)}</td></tr>
  ${row("Faturamento de obras (medições emitidas)",d.faturamentoObras,"sub")}
  ${row(d.rentalRevenueBasis?"Receitas de locação após recebimento":"Locação de equipamentos da empresa",d.receitaLocacoes,"sub")}
  ${d.receitaCorporativa>0?row("Outras receitas reconhecidas",d.receitaCorporativa,"sub"):""}
  <tr class="sec"><td>(-) DEDUÇÕES DA RECEITA</td><td class="val neg">(R$ ${fmt2(d.totalDeducoes)})</td></tr>
  ${d.descontoLocacoes>0?row("(-) Descontos comerciais das locações",-d.descontoLocacoes,"sub"):""}
  ${d.deducaoISS>0?row("(-) ISS "+data.config.aliquotaISS+"%",-d.deducaoISS,"sub"):""}
  ${d.deducaoPIS>0?row("(-) PIS "+data.config.aliquotaPIS+"%",-d.deducaoPIS,"sub"):""}
  ${d.deducaoCOFINS>0?row("(-) COFINS "+data.config.aliquotaCOFINS+"%",-d.deducaoCOFINS,"sub"):""}
  <tr class="subtot"><td>= RECEITA LÍQUIDA DE SERVIÇOS</td><td class="val ${d.receitaLiquida<0?'neg':'pos'}">R$ ${fmt2(d.receitaLiquida)}</td></tr>

  <tr class="sec"><td>(-) CUSTO DOS SERVIÇOS PRESTADOS (CSP)</td><td class="val neg">(R$ ${fmt2(d.totalCSP)})</td></tr>
  ${row("(-) Mão de obra direta (folha)",-d.laborTotal,"sub")}
  ${d.benefTotal>0?row("(-) Encargos e benefícios (VT/VR)",-d.benefTotal,"sub"):""}
  ${d.tercTotal>0?row("(-) Terceirizados",-d.tercTotal,"sub"):""}
  ${d.rescTotal>0?row("(-) Rescisões no período",-d.rescTotal,"sub"):""}
  ${d.outrasDiretas>0?row("(-) Outras despesas diretas de obra",-d.outrasDiretas,"sub"):""}
  ${d.repasseEquipamentosTerceiros>0?row("(-) Repasse dos equipamentos de terceiros",-d.repasseEquipamentosTerceiros,"sub"):""}
  ${d.manutencaoLocacoes>0?row("(-) Manutenção das locações paga pela empresa",-d.manutencaoLocacoes,"sub"):""}
  <tr class="result"><td>= LUCRO BRUTO</td><td class="val ${d.lucroBruto<0?'neg':'pos'}">R$ ${fmt2(d.lucroBruto)} (${dreMargin(d.receitaLiquida,d.margemBruta)})</td></tr>

  <tr class="sec"><td>(-) DESPESAS OPERACIONAIS</td><td class="val neg">(R$ ${fmt2(d.totalDespOp)})</td></tr>
  ${GRUPOS_DESP.filter(group=>expenseGroupTotals[group.v]>0).map(group=>`
    <tr class="sub"><td>${escapeHtml(group.l)}</td><td class="val neg">(R$ ${fmt2(expenseGroupTotals[group.v])})</td></tr>
    ${CATS_DESP.filter(category=>category.grupo===group.v&&Number(d.despPorCat?.[category.v]||0)>0)
      .map(category=>row("(-) "+category.l,-d.despPorCat[category.v],"sub")).join("")}
  `).join("")}
  <tr class="result"><td>= EBITDA (Resultado Operacional)</td><td class="val ${d.ebitda<0?'neg':'pos'}">R$ ${fmt2(d.ebitda)} (${dreMargin(d.receitaLiquida,d.margemEbitda)})</td></tr>

  <tr class="sec"><td>(+/-) RESULTADO FINANCEIRO</td><td class="val">-</td></tr>
  <tr class="subtot"><td>= LAIR (Lucro Antes do IR)</td><td class="val ${d.lair<0?'neg':'pos'}">R$ ${fmt2(d.lair)}</td></tr>

  ${d.totalImpostoLucro>0?`<tr class="sec"><td>(-) PROVISÃO PARA IR + CSLL</td><td class="val neg">(R$ ${fmt2(d.totalImpostoLucro)})</td></tr>`:""}
  ${d.provisaoIR>0?row("(-) IR "+data.config.aliquotaIR+"%",-d.provisaoIR,"sub"):""}
  ${d.provisaoCSLL>0?row("(-) CSLL "+data.config.aliquotaCSLL+"%",-d.provisaoCSLL,"sub"):""}

  <tr class="result liq"><td>= LUCRO / PREJUÍZO LÍQUIDO</td><td class="val ${d.lucroLiquido<0?'neg':'pos'}">R$ ${fmt2(d.lucroLiquido)} (${dreMargin(d.receitaLiquida,d.margemLiquida)})</td></tr>
</tbody></table>
<div class="footer">Gerado por MARCELL Ponto PRO · ${new Date().toLocaleString("pt-BR")} - uso gerencial, não substitui o balanço contábil oficial</div>
</body></html>`;
    openReportPreview(html);
  };

  //  Linha DRE reutilizável
  const DRow = ({label,value,color,bold=false,indent=0,pct=null,noBorder=false,sources})=>{
    const c = color||(value>=0?C.text:C.red);
    return (
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:`${bold?"8px":"5px"} 0 5px ${indent*14}px`,borderBottom:noBorder?"none":`var(--arcd-border-width) solid var(--arcd-border-subtle)22`,background:bold?`${c}05`:"transparent"}}>
        <p style={{fontSize:bold?"var(--arcd-type-body)":"var(--arcd-type-body)",color:bold?c:"var(--arcd-text-secondary)",fontWeight:bold?600:400}}>{label}</p>
        <div style={{textAlign:"right",flexShrink:0}}>
          <p style={{fontSize:bold?"var(--arcd-type-card-title)":"var(--arcd-type-body)",color:c,fontWeight:600}}>{sources?<Button variant="ghost" className="dre-monthly-memorial-trigger" disabled={razaoCarregando||!razaoEmpresa?.current} aria-label={`Consultar memorial: ${label}`} onClick={()=>setMemorialDetail({row:{label,sources},month:dre,period,value})}>{value<0?`(${fmt(Math.abs(value))})`:fmt(value)}</Button>:value<0?`(${fmt(Math.abs(value))})`:fmt(value)}</p>
          {pct!==null&&<p style={{fontSize:"var(--arcd-type-caption)",color:c,marginTop:1}}>{pct1(pct)}</p>}
        </div>
      </div>
    );
  };
  const DSec=({title,color=C.yellow,value=null})=>(
    <div style={{background:color==="separator"?"var(--arcd-border-subtle)":"var(--arcd-surface-card)",borderLeft:`var(--arcd-border-width) solid ${color==="separator"?C.line:color}`,padding:"var(--arcd-space-1) var(--arcd-space-2)",marginTop:"var(--arcd-space-2)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:color==="separator"?"var(--arcd-text-secondary)":color,textTransform:"uppercase",letterSpacing:1}}>{title}</p>
      {value!==null&&<p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:value<0?C.red:C.green}}>{value<0?`(${fmt(Math.abs(value))})`:fmt(value)}</p>}
    </div>
  );
  const DResult=({label,value,pct,size=1})=>(
    <div style={{background:value>=0?`${C.green}08`:`${C.red}08`,border:`var(--arcd-border-width) solid ${(value>0?C.green:value<0?C.red:C.muted)}55`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",marginTop:"var(--arcd-space-1)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <p style={{fontSize:"var(--arcd-type-label)"+size,fontWeight:600,color:(value>0?C.green:value<0?C.red:C.muted)}}>{label}</p>
      <div style={{textAlign:"right"}}>
        <p style={{fontSize:14+size,fontWeight:600,color:(value>0?C.green:value<0?C.red:C.muted)}}>{value<0?`(${fmt(Math.abs(value))})`:fmt(value)}</p>
        {pct!==undefined&&<p style={{fontSize:"var(--arcd-type-label)",color:((value>0?C.green:value<0?C.red:C.muted))}}>{dreMargin(dre.receitaLiquida,pct)}</p>}
      </div>
    </div>
  );

  return (
    <div className="anim dre-company" data-view={abaDRE} style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      {razaoEmpresa&&memorialDetail&&<MonthlyDreMemorial detail={memorialDetail} bankTraces={onOpenBank?razaoEmpresa.bankTraces:undefined} onClose={()=>setMemorialDetail(null)} onOpenWork={onOpenWork} onOpenBank={onOpenBank}/>}

      <PageHero
        eyebrow="Controladoria · Resultado da empresa"
        title="DRE Gerencial"
        description="Todas as receitas da empresa, com obras e locações conciliadas separadamente."
        actions={razaoEmpresa&&<>
          <Btn v="ghost" size="sm" onClick={copiarParecer}><Ic n="copy" s={13}/> Copiar parecer</Btn>
          {analiseIA&&<Btn v="ghost" size="sm" onClick={imprimirRelatorioIA}><Ic n="file" s={13}/> PDF da análise</Btn>}
          <Btn size="sm" onClick={gerarPDF}><Ic n="file" s={13}/> Exportar PDF</Btn>
        </>}
      />

      <ScopeNote title="Escopo do demonstrativo">Consolidado da empresa no seu acesso · {fullMonth(month)} {year}. Obra em foco não filtra este demonstrativo.</ScopeNote>

      <div className="dre-company-toolbar">
        <TabRow tabs={[
          { v:"inteligencia", l:"Visão gerencial", icon:"brain" },
          { v:"demonstrativo", l:"Demonstrativo", icon:"receipt" },
          { v:"obras", l:"Análise por obra", icon:"building" },
          { v:"despesas", l:"Despesas operacionais", icon:"wallet" },
        ]} active={abaDRE} onChange={setAbaDRE}/>
        <div className="dre-company-period">
          <Sel label="Ano" value={String(year)} onChange={v=>setYear(Number(v))} options={years}/>
          <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={Array.from({length:12},(_,i)=>({v:String(i),l:fullMonth(i)}))}/>
        </div>
      </div>

      {seeBankPosition&&<DreBankPosition data={data} year={year} month={month} today={today()} selectedAccount={bankAccount} onAccountChange={setBankAccount}
        onReconcile={record=>navigate?.('conc',{year,month},{action:'review-financial-origin',record:record||{label:'Saldo em conta'}})}/>}

      {razaoCarregando?<LoadingState label="o DRE mensal"/>:!razaoEmpresa?<Alert variant="warning" role="alert">
        <AlertDescription>
          <strong>DRE mensal indisponível para {period}</strong>
          <p>{respostaAtual.erro}</p>
        </AlertDescription>
        <Button variant="outline" onClick={()=>setNovaConsulta(n=>n+1)}>Tentar novamente</Button>
      </Alert>:<>
      {/* KPI bar */}
      <div className="dre-company-kpis mrc-kpi-strip mrc-kpi-strip--summary">
        {[
          ["Faturamento",dre.faturamentoTotal,`Obras ${fmt(dre.faturamentoObras)} · locações ${fmt(dre.receitaLocacoes)}`],
          ["Receita líquida",dre.receitaLiquida,`${((dre.totalDeducoes/Math.max(dre.faturamentoTotal,1))*100).toFixed(1)}% em deduções`],
          ["EBITDA",dre.ebitda,`Margem ${dreMargin(dre.receitaLiquida,dre.margemEbitda)}`],
          ["Lucro líquido",dre.lucroLiquido,`Margem ${dreMargin(dre.receitaLiquida,dre.margemLiquida)}`],
        ].map(([l,v,s])=>(
          <div className="mrc-kpi-strip__item" key={l} data-negative={v<0} data-tone={v<0?"danger":undefined}>
            <span className="mrc-kpi__label">{l}</span>
            <strong className={razaoCarregando?"mrc-kpi__value dre-kpi-loading":"mrc-kpi__value"}>{razaoCarregando?"":(v<0?`(${fmt(Math.abs(v))})`:fmt(v))}</strong>
            <span className="mrc-kpi__detail">{s}</span>
          </div>
        ))}
      </div>

      <section className="dre-company-panel dre-company-intelligence">
        <div className="dre-ai-command">
          <div className="dre-ai-score">
            <span>Saúde financeira</span>
            <strong>{diagnosticoGerencial.score}</strong>
            <small>de 100 · {contar(diagnosticoGerencial.criticos,"crítica","críticas")}, {diagnosticoGerencial.atencao} atenção</small>
          </div>
          <div className="dre-ai-summary">
            <p>Leitura automática · {period}</p>
            <h2>{analiseIA?.resumoExecutivo||analiseIA?.resumo||(
              dre.ebitda<0?"A empresa está consumindo caixa na operação."
              :diagnosticoGerencial.criticos?"Há obras que exigem correção financeira imediata."
              :dre.receitaLiquida<=0?"Sem receita líquida positiva para avaliar a margem."
              :dre.margemEbitda<10?"A operação é positiva, mas a margem está pressionada."
              :"A operação está positiva; preserve margem e acelere recebimentos."
            )}</h2>
            <span>Conversão em caixa {diagnosticoGerencial.conversao.toFixed(0)}% · CSP {diagnosticoGerencial.pesoCSP.toFixed(0)}% da receita líquida · estrutura {diagnosticoGerencial.pesoOp.toFixed(0)}%</span>
          </div>
          <button type="button" onClick={executarAnaliseIA} disabled={analisandoIA}>
            <Ic n="brain" s={15}/>{analisandoIA?"CFO analisando...":analiseIA?"Atualizar Avaliação do CFO":"Gerar Avaliação do CFO"}
          </button>
        </div>

        <div className="dre-ai-priorities">
          <div className="dre-ai-section-head"><div><p>Ordem de ação</p><h3>O que fazer agora</h3></div><span>{(analiseIA?.prioridades||diagnosticoGerencial.alertas).length} recomendação(ões)</span></div>
          <div className="dre-ai-priority-list">
            {(analiseIA?.prioridades||diagnosticoGerencial.alertas).length
              ? (analiseIA?.prioridades||diagnosticoGerencial.alertas).map((x,i)=><article key={`${x.titulo}-${i}`} data-level={x.nivel}>
                  <span>{String(i+1).padStart(2,"0")}</span>
                  <div><p>{x.titulo}</p><small>{x.evidencia||x.texto}</small></div>
                  <strong>{x.acao}</strong>
                </article>)
              : <div className="dre-ai-empty"><Ic n="check" s={17}/><p>Nenhum risco estrutural detectado neste período. Mantenha cobrança e custos sob acompanhamento.</p></div>}
          </div>
        </div>

        <div className="dre-ai-section-head"><div><p>Decisão por contrato</p><h3>Orientações por obra</h3></div><span>Ordenadas por impacto</span></div>
        <div className="dre-ai-work-grid">
          {(analiseIA?.obras?.length ? analiseIA.obras.map(x=>({
            ...x,name:data.obras.find(o=>o.id===x.obraId)?.name||"Obra",nivel:x.impacto==="alto"?"critico":x.impacto==="medio"?"atencao":"saudavel",
            titulo:x.diagnostico,acao:(x.acoes||[])[0]||x.acao||"Revisar no fechamento gerencial.",
            resultado:dre.porObra.find(o=>o.id===x.obraId)?.resultado||0,margemPct:dre.porObra.find(o=>o.id===x.obraId)?.margemPct,
          })) : diagnosticoGerencial.acoesObra).map(o=><article key={o.id||o.obraId} data-level={o.nivel}>
            <header><div><span>{o.nivel}</span><h4>{o.name}</h4></div><strong>{fmt(o.resultado)}</strong></header>
            <p>{o.titulo||o.diagnostico}</p>
            <small>{o.acao}</small>
            <footer><span>Margem {dreMargin(o.receita,o.margemPct)}</span><span>Verificar no fechamento</span></footer>
          </article>)}
        </div>
        {analiseIA&&<section className="dre-ai-full-report">
          <header>
            <div><p>Gemini · direção financeira</p><h3>Avaliação do CFO</h3></div>
            <button type="button" onClick={imprimirRelatorioIA}><Ic n="file" s={12}/> Imprimir / PDF</button>
          </header>
          <div className="dre-ai-diagnosis-grid">
            {Object.entries(analiseIA.diagnosticoEmpresa||{}).map(([chave,texto])=><article key={chave}>
              <span>{chave}</span><p>{texto}</p>
            </article>)}
          </div>
          {(analiseIA.indicadores||[]).length>0&&<div className="dre-ai-indicators">
            {analiseIA.indicadores.map((x,i)=><div key={`${x.nome}-${i}`}><span>{x.nome}</span><strong>{x.valor}</strong><small>{x.leitura}</small></div>)}
          </div>}
          <div className="dre-ai-report-columns">
            <div>
              <p className="dre-ai-report-label">Plano de 30 dias</p>
              <div className="dre-ai-action-plan">
                {(analiseIA.plano30Dias||[]).map((x,i)=><article key={`${x.ordem}-${i}`}>
                  <span>{x.prazo}</span><div><strong>{x.acao}</strong><small>{x.responsavelSugerido} · Indicador: {x.indicador}</small></div>
                </article>)}
              </div>
            </div>
            <div>
              <p className="dre-ai-report-label">Oportunidades</p>
              <ul>{(analiseIA.oportunidades||[]).map((x,i)=><li key={i}>{x}</li>)}</ul>
              <p className="dre-ai-report-label">Dados a conferir</p>
              <ul>{(analiseIA.inconsistenciasDados||analiseIA.perguntas||[]).map((x,i)=><li key={i}>{x}</li>)}</ul>
            </div>
          </div>
          {analiseIA.conclusao&&<div className="dre-ai-conclusion"><span>Veredicto do CFO · {analiseIA.veredicto||"inconclusivo"}</span><p>{analiseIA.conclusao}</p></div>}
        </section>}
        {analiseIA?.geradoEm&&<p className="dre-ai-disclaimer">Relatório gerado pelo Gemini em {new Date(analiseIA.geradoEm).toLocaleString("pt-BR")}. Confirme competência, contrato e documentos antes de decidir.</p>}
      </section>

      {/* DRE estruturado */}
      <div className="dre-company-panel dre-company-statement" style={{background:"var(--arcd-surface-page)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:`0 1px 4px ${C.shadow}`}}>
        <div style={{background:"var(--arcd-surface-card)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`}}>
          <p style={{fontWeight:600,fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",textTransform:"uppercase",letterSpacing:.5}}>DRE - {period}</p>
        </div>
        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p className="annual-dre__note">Clique nos valores dos lançamentos para consultar obras, datas e notas fiscais.</p>

          <DSec title="Receita Bruta da Empresa" color={C.green} value={dre.faturamentoTotal}/>
          <DRow label="Faturamento de obras (medições emitidas)" sources={["faturamentoObras"]} value={dre.faturamentoObras} indent={1}/>
          <DRow label={dre.rentalRevenueBasis?"Receitas de locação após recebimento":"Locação de equipamentos da empresa"} sources={["receitaLocacoes"]} value={dre.receitaLocacoes} color={C.green} indent={1}/>
          {dre.receitaCorporativa>0&&<DRow label="Outras receitas reconhecidas" sources={["receitaCorporativa"]} value={dre.receitaCorporativa} color={C.green} indent={1}/>}
          <DRow label="Recebido em caixa (referência)" value={dre.recebidoObras} color={C.muted} indent={1}/>

          <DSec title="(-) Deduções da Receita" color={C.red} value={-dre.totalDeducoes}/>
          {dre.descontoLocacoes>0&&<DRow label="(-) Descontos comerciais das locações" sources={["descontoLocacoes"]} value={-dre.descontoLocacoes} indent={1}/>}
          {dre.deducaoISS>0    && <DRow label={`(-) ISS ${data.config.aliquotaISS}%`}     sources={["deducaoISS"]} value={-dre.deducaoISS}    indent={1}/>}
          {dre.deducaoPIS>0    && <DRow label={`(-) PIS ${data.config.aliquotaPIS}%`}     sources={["deducaoPIS"]} value={-dre.deducaoPIS}    indent={1}/>}
          {dre.deducaoCOFINS>0 && <DRow label={`(-) COFINS ${data.config.aliquotaCOFINS}%`} sources={["deducaoCOFINS"]} value={-dre.deducaoCOFINS} indent={1}/>}
          {dre.totalDeducoes===0&&<DRow label="Configure as alíquotas em Ajustes → DRE" value={0} color={C.muted} indent={1}/>}
          <DResult label="= Receita Líquida de Serviços" value={dre.receitaLiquida}/>

          <DSec title="(-) Custo dos Serviços Prestados (CSP)" color={C.red} value={-dre.totalCSP}/>
          <DRow label="(-) Mão de obra direta (folha)" sources={["laborTotal"]} value={-dre.laborTotal} indent={1}/>
          {dre.benefTotal>0     && <DRow label="(-) Encargos e benefícios (VT/VR)" sources={["benefTotal"]} value={-dre.benefTotal} indent={1}/>}
          {dre.tercTotal>0      && <DRow label="(-) Terceirizados pagos" sources={["tercTotal"]} value={-dre.tercTotal} indent={1}/>}
          {dre.rescTotal>0      && <DRow label="(-) Rescisões" sources={["rescTotal"]} value={-dre.rescTotal} indent={1}/>}
          {dre.outrasDiretas>0  && <DRow label="(-) Outras despesas diretas de obra" sources={["outrasDiretas"]} value={-dre.outrasDiretas} indent={1}/>}
          {dre.repasseEquipamentosTerceiros>0&&<DRow label="(-) Repasse dos equipamentos de terceiros" sources={["repasseEquipamentosTerceiros"]} value={-dre.repasseEquipamentosTerceiros} indent={1}/>}
          {dre.manutencaoLocacoes>0&&<DRow label="(-) Manutenção das locações paga pela empresa" sources={["manutencaoLocacoes"]} value={-dre.manutencaoLocacoes} indent={1}/>}
          <DResult label="= Lucro Bruto" value={dre.lucroBruto} pct={dre.margemBruta} size={1}/>

          <DSec title="(-) Despesas Operacionais" color={C.orange} value={-dre.totalDespOp}/>
          {GRUPOS_DESP.filter(group=>expenseGroupTotals[group.v]>0).map(group=><div key={group.v}>
            <DRow sources={CATS_DESP.filter(category=>category.grupo===group.v).map(category=>`category:${category.v}`)} label={`(-) ${group.l}`} value={-expenseGroupTotals[group.v]} color={C.text} indent={1}/>
            {CATS_DESP.filter(category=>category.grupo===group.v&&Number(dre.despPorCat?.[category.v]||0)>0).map(category=>(
              <DRow sources={[`category:${category.v}`]} key={category.v} label={category.l} value={-dre.despPorCat[category.v]} color={C.muted} indent={2}/>
            ))}
          </div>)}
          {dre.totalDespOp===0&&<DRow label="Nenhuma despesa lançada neste mês" value={0} color={C.muted} indent={1}/>}
          <DResult label="= EBITDA / Resultado Operacional" value={dre.ebitda} pct={dre.margemEbitda} size={1}/>

          <DSec title="(+/-) Resultado Financeiro" color={C.blue} value={0}/>
          <DRow label="Receitas e encargos financeiros" value={0} color={C.muted} indent={1}/>
          <DResult label="= LAIR (Lucro Antes do IR)" value={dre.lair}/>

          {dre.totalImpostoLucro>0&&(<>
            <DSec title="(-) Provisão IR + CSLL" color={C.red} value={-dre.totalImpostoLucro}/>
            {dre.provisaoIR>0   && <DRow label={`(-) IR ${data.config.aliquotaIR}%`}   sources={["provisaoIR"]} value={-dre.provisaoIR}   indent={1}/>}
            {dre.provisaoCSLL>0 && <DRow label={`(-) CSLL ${data.config.aliquotaCSLL}%`} sources={["provisaoCSLL"]} value={-dre.provisaoCSLL} indent={1}/>}
          </>)}

          <DResult label="= LUCRO / PREJUÍZO LÍQUIDO" value={dre.lucroLiquido} pct={dre.margemLiquida} size={2}/>
        </div>
      </div>

      {/* Gráfico histórico */}
      <div className="dre-company-panel dre-company-trend">
        <Suspense fallback={<LoadingState label="gráfico"/>}>
          <LazyDreEmpresaHistoricoChart historico={historico}/>
        </Suspense>
      </div>

      {/* Receitas e despesas POR OBRA - analise gerencial */}
      {dre.porObra.length > 0 && (
        <div className="dre-company-panel dre-company-works" style={{background:"var(--arcd-surface-page)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:`0 1px 4px ${C.shadow}`}}>
          <div style={{background:"var(--arcd-surface-card)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`}}>
            <p style={{fontWeight:600,fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",textTransform:"uppercase",letterSpacing:.5}}>Receitas e despesas por obra - {period}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Quem contribui e quem drena o resultado no mes. Ordenado pelo resultado.</p>
          </div>
          <div style={{overflowX:"auto"}}>
            <table className="arcd-data-table__table" style={{width:"100%",borderCollapse:"collapse",minWidth:520}}>
              <thead>
                <tr style={{background:"var(--arcd-surface-card)",color:"var(--arcd-text-secondary)",textAlign:"right"}}>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"left",fontWeight:600}}>Obra</th>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontWeight:600}}>Receita</th>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontWeight:600}}>Despesa</th>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontWeight:600}}>Resultado</th>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontWeight:600}}>Margem</th>
                </tr>
              </thead>
              <tbody>
                {dre.porObra.map(o => (
                  <tr key={o.id} style={{borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",color:"var(--arcd-text-primary)",fontWeight:600}}>{o.name}</td>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:C.green}}>{fmt(o.receita)}</td>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:C.orange}} title={`MO ${fmt(o.laborCost)} + Benef ${fmt(o.benefitCost)} + Terc ${fmt(o.terc)} + Outras ${fmt(o.outras)}`}>{fmt(o.despesa)}</td>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",fontWeight:600,color:(o.resultado>0?C.green:o.resultado<0?C.red:C.muted)}}>{fmt(o.resultado)}</td>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:o.margemPct==null?"var(--arcd-text-secondary)":(o.margemPct>0?C.green:o.margemPct<0?C.red:C.muted)}}>
                      {o.margemPct==null?"-":`${o.margemPct.toFixed(0)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{borderTop:`2px solid var(--arcd-border-default)`,background:"var(--arcd-surface-card)",fontWeight:600}}>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",color:"var(--arcd-text-primary)"}}>Total</td>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:C.green}}>{fmt(dre.porObra.reduce((s,o)=>s+o.receita,0))}</td>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:C.orange}}>{fmt(dre.porObra.reduce((s,o)=>s+o.despesa,0))}</td>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:dre.porObra.reduce((s,o)=>s+o.resultado,0)>=0?C.green:C.red}}>{fmt(dre.porObra.reduce((s,o)=>s+o.resultado,0))}</td>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)"}}></td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",padding:"var(--arcd-space-2) var(--arcd-space-3)",lineHeight:1.5}}>
            Despesa por obra = mao de obra + beneficios + terceiros + outras despesas diretas do mes.
            Passe o mouse sobre a despesa para ver a composicao.
          </p>
        </div>
      )}

      {/* Gestão de despesas operacionais */}
      <div className="dre-company-panel dre-company-expenses" style={{background:"var(--arcd-surface-page)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:C.shHair}}>
        <div style={{background:"var(--arcd-surface-card)",padding:"var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`,display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-3)",flexWrap:"wrap"}}>
          <div>
            <p style={{fontWeight:600,fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)"}}>Central de despesas operacionais</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Competência, pagamento e classificação do DRE em uma única página · {period}</p>
          </div>
          <div style={{display:"flex",gap:"var(--arcd-space-1)"}}>
            <Btn size="sm" v="ghost" disabled={expenseCommandPending} onClick={replicarRecorrentes}><Ic n="copy"/> Replicar</Btn>
            <Btn size="sm" onClick={openNewCompanyExpense}>
              <Ic n="plus"/> Nova despesa
            </Btn>
          </div>
        </div>

        <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`,background:"var(--arcd-surface-page)"}}>
          {[
            ["Despesas do mês",dre.totalDespOp,C.red],
            ["Pagas",expenseControl.paid,C.green],
            ["Em aberto",expenseControl.open,C.orange],
            ["Vencidas",expenseControl.overdue,expenseControl.overdue?C.red:C.muted],
          ].map(([label,value,color],index)=><div key={label} style={{padding:"var(--arcd-space-3) var(--arcd-space-3)",borderRight:index<3?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none"}}>
            <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,textTransform:"uppercase",letterSpacing:.7,color:"var(--arcd-text-secondary)"}}>{label}</p>
            <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color,marginTop:"var(--arcd-space-half)"}}>{fmt(value)}</p>
          </div>)}
        </div>

        <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`,background:"var(--arcd-surface-card)"}}>
          {GRUPOS_DESP.map(group=><button key={group.v} type="button" onClick={()=>setExpenseGroupFilter(current=>current===group.v?"all":group.v)}
            style={{textAlign:"left",padding:"var(--arcd-space-2) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",cursor:"pointer",border:`var(--arcd-border-width) solid ${expenseGroupFilter===group.v?C.yellowD:C.line}`,background:expenseGroupFilter===group.v?`${C.yellow}14`:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)"}}>
            <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>{group.shortLabel}</span>
            <strong style={{display:"block",fontSize:"var(--arcd-type-body)",marginTop:"var(--arcd-space-half)"}}>{fmt(expenseGroupTotals[group.v])}</strong>
          </button>)}
        </div>

        <FilterBar layout="grid" label="Filtros de despesas operacionais">
          <DesignSystemInput type="search" label="Buscar despesa" value={expenseSearch} onChange={event=>setExpenseSearch(event.target.value)} placeholder="Descrição, fornecedor, documento ou cartão"/>
          <DesignSystemSelect label="Grupo da despesa" value={expenseGroupFilter} onChange={event=>setExpenseGroupFilter(event.target.value)} options={[
            {value:"all",label:"Todas as divisões do DRE"},
            ...GRUPOS_DESP.map(group=>({value:group.v,label:group.l})),
          ]}/>
          <DesignSystemSelect label="Centro de custo da consulta" value={expenseCenterFilter} onChange={event=>setExpenseCenterFilter(event.target.value)}
            options={[{value:"all",label:"Todos os centros"},...COMPANY_COST_CENTERS.map(center=>({value:center.id,label:center.label}))]}/>
        </FilterBar>

        {dre.despEmp.length===0 && (
          <div style={{padding:"var(--arcd-space-5) var(--arcd-space-3)",textAlign:"center"}}>
            <p style={{color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-body)",marginBottom:"var(--arcd-space-2)"}}>Nenhuma despesa operacional lançada em {period}.</p>
            <Btn size="sm" v="ghost" disabled={expenseCommandPending} onClick={replicarRecorrentes}> Replicar despesas do mês anterior</Btn>
          </div>
        )}

        {dre.despEmp.length>0&&visibleCompanyExpenses.length===0&&<div style={{padding:"var(--arcd-space-4)",textAlign:"center",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>Nenhuma despesa corresponde aos filtros.</div>}

        {visibleCompanyExpenses.map(d=>{
          const category=companyExpenseCategory(d.categoria);
          const group=companyExpenseGroup(d.categoria);
          const payment=COMPANY_PAYMENT_METHODS.find(item=>item.id===d.formaPagamento)?.label||"Forma não informada";
          const overdue=d.pago!==true&&d.vencimento&&d.vencimento<today();
          return <div key={d.id} style={{display:"grid",gridTemplateColumns:isMobile?"minmax(0,1fr) minmax(0,1fr)":"minmax(0,1.6fr) minmax(0,.8fr) minmax(0,.65fr) auto",alignItems:"center",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,gap:"var(--arcd-space-2)"}}>
            <div style={{minWidth:0,gridColumn:isMobile?"1/-1":undefined}}>
              <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{d.descricao||category.label}</p>
                {d.recorrente&&<span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,background:`${C.blue}12`,color:C.blue,padding:"var(--arcd-space-half) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)"}}>RECORRENTE</span>}
                <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,background:d.pago?`${C.green}12`:`${overdue?C.red:C.orange}12`,color:d.pago?C.green:overdue?C.red:C.orange,padding:"var(--arcd-space-half) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)"}}>{d.pago?"PAGA":overdue?"VENCIDA":"EM ABERTO"}</span>
              </div>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{group.shortLabel} · {category.label}{d.fornecedor?` · ${d.fornecedor}`:""}</p>
              <p>{companyCostCenterLabel(d.centroCusto)}</p>
            </div>
            <div style={{minWidth:0}}>
              <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>PAGAMENTO</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{payment}{d.cartao?` · ${d.cartao}`:""}</p>
              <p style={{fontSize:"var(--arcd-type-caption)",color:overdue?C.red:"var(--arcd-text-secondary)",marginTop:1}}>{d.pago&&d.dataPagamento?`Pago em ${fmtDate(d.dataPagamento)}`:d.vencimento?`Vence em ${fmtDate(d.vencimento)}`:"Sem vencimento"}</p>
            </div>
            <div>
              <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>VALOR</p>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:C.red,marginTop:"var(--arcd-space-half)"}}>({fmt(d.valor)})</p>
              {Number(d.parcelas||1)>1&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{d.parcelas} parcelas</p>}
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"center",justifyContent:"flex-end",gridColumn:isMobile?"1/-1":undefined}}>
              {d.native?<span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Gerido pelo título de origem</span>:<><Btn size="sm" v="ghost" title="Editar" onClick={()=>openEditCompanyExpense(d)}><Ic n="edit"/></Btn>
              <Btn size="sm" v="danger" disabled={expenseCommandPending} title="Excluir" onClick={()=>delDesp(d.id)}><Ic n="trash"/></Btn></>}
            </div>
          </div>;
        })}

        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-card)",display:"flex",justifyContent:"space-between"}}>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Total despesas operacionais</p>
          <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:C.red}}>({fmt(dre.totalDespOp)})</p>
        </div>
      </div>

      {/* Exportar PDF */}
      <div className="dre-company-panel dre-company-pdf"><Btn onClick={gerarPDF} v="secondary" full><Ic n="file"/> Gerar DRE PDF - {period}</Btn></div>

      {/* Modal despesa */}
      {recurrencePreview&&<Modal title="Prévia de despesas recorrentes" wide onClose={()=>!expenseCommandPending&&setRecurrencePreview(null)}>
        <FinancialPreview description={`Origem: ${recurrencePreview.fromCompetence} · Destino: ${recurrencePreview.toCompetence}. Novas obrigações em aberto, sem copiar pagamentos ou documentos do mês anterior.`}
          columns={["Copiar","Despesa / fornecedor","Vencimento previsto","Valor","Conferência"]}
          rows={recurrencePreview.rows.map(row=>({id:row.source.id,cells:[<input type="checkbox" aria-label={`Copiar ${row.source.descricao}`} disabled={!row.eligible||expenseCommandPending} checked={recurrencePreview.selected.includes(row.source.id)} onChange={event=>setRecurrencePreview(current=>({...current,selected:event.target.checked?[...current.selected,row.source.id]:current.selected.filter(id=>id!==row.source.id)}))}/>,`${row.source.descricao} · ${row.source.fornecedor||"Sem fornecedor"}`,row.dueDate?row.dueDate.split("-").reverse().join("/"):"Sem vencimento",fmt(row.source.valor),row.issue||(row.duplicate?(row.existingId?"Já existe no destino — ignorada":"Repetida nesta prévia — ignorada"):"Nova obrigação")] }))}
          error={recurrencePreview.error} pending={expenseCommandPending} disabled={!recurrencePreview.selected.length}
          onCancel={()=>setRecurrencePreview(null)} onConfirm={confirmarRecorrentes} confirmLabel={`Confirmar ${contar(recurrencePreview.selected.length,"recorrência","recorrências")}`}>
          <p>{contar(recurrencePreview.selected.length,"selecionada","selecionadas")} · Total: {fmt(recurrencePreview.rows.filter(row=>recurrencePreview.selected.includes(row.source.id)).reduce((total,row)=>total+Number(row.source.valor),0))}</p>
          <Btn v="ghost" disabled={expenseCommandPending} onClick={replicarRecorrentes}>Atualizar prévia</Btn>
        </FinancialPreview>
      </Modal>}
      {despModal&&(
        <Modal title={editDesp?"Editar despesa":"Nova despesa operacional"} onClose={()=>{setDespModal(false);setEditDesp(null);}} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(),gap:"var(--arcd-space-3)"}}>
            <DesignSystemInput label="Competência (mês/ano) *" type="month" value={despForm.competencia} onChange={e=>DF("competencia")(e.target.value)}/>
            <Sel label="Categoria *" value={despForm.categoria} onChange={DF("categoria")}
              options={companyExpenseCategoryOptions()}/>
            <div style={{gridColumn:"1/-1"}}><Inp label="Descrição *" value={despForm.descricao} onChange={DF("descricao")} placeholder="Ex.: Internet do escritório, passagem Recife–São Paulo..."/></div>
            <Inp label="Valor (R$) *" inputMode="decimal" value={despForm.valor} onChange={DF("valor")} placeholder="0,00"/>
            <Inp label="Fornecedor / favorecido" value={despForm.fornecedor} onChange={DF("fornecedor")} placeholder="Nome ou razão social"/>
            <Sel label="Centro de custo" value={despForm.centroCusto} onChange={DF("centroCusto")} options={COMPANY_COST_CENTERS.map(center=>({v:center.id,l:center.label}))}/>
            <Inp label="Documento / NF / fatura" value={despForm.documento} onChange={DF("documento")} placeholder="Número ou referência"/>
            <Inp label="Vencimento" type="date" value={despForm.vencimento} onChange={DF("vencimento")}/>
            <Sel label="Forma de pagamento" value={despForm.formaPagamento} onChange={DF("formaPagamento")}
              options={COMPANY_PAYMENT_METHODS.map(method=>({v:method.id,l:method.label}))}/>
            {["cartao_credito","cartao_debito"].includes(despForm.formaPagamento)&&
              <Inp label="Cartão utilizado" value={despForm.cartao} onChange={DF("cartao")} placeholder="Ex.: Visa final 1234"/>}
            <Inp label="Quantidade de parcelas" type="number" min="1" max="120" value={despForm.parcelas} onChange={DF("parcelas")}/>
            <div style={{gridColumn:"1/-1"}}><Inp label="Observações" value={despForm.observacao} onChange={DF("observacao")} placeholder="Informações complementares para conferência"/></div>

            <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",background:despForm.recorrente?`${C.blue}08`:"transparent",borderRadius:"var(--arcd-radius-control)",border:`1.5px solid ${despForm.recorrente?C.blue+"55":C.border}`}}>
              <div onClick={()=>DF("recorrente")(!despForm.recorrente)} style={{width:18,height:18,border:`2px solid ${despForm.recorrente?C.blue:C.muted}`,background:despForm.recorrente?C.blue:"transparent",borderRadius:"var(--arcd-radius-control)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,cursor:"pointer"}}>
                {despForm.recorrente&&<span style={{color:"var(--arcd-text-inverse)",fontSize:"var(--arcd-type-label)",fontWeight:600}}>ok</span>}
              </div>
              <div>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:despForm.recorrente?C.blue:"var(--arcd-text-secondary)"}}>Despesa recorrente</p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Aparece no botão "Replicar" do próximo mês</p>
              </div>
            </label>

            <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",background:despForm.pago?`${C.green}08`:"transparent",borderRadius:"var(--arcd-radius-control)",border:`1.5px solid ${despForm.pago?C.green+"55":C.border}`}}>
              <input type="checkbox" checked={despForm.pago===true} onChange={event=>DF("pago")(event.target.checked)} style={{width:18,height:18,accentColor:C.green}}/>
              <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:despForm.pago?C.green:"var(--arcd-text-secondary)"}}>Despesa já paga</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Se não estiver paga, permanece como conta a pagar.</p></div>
            </label>
            {despForm.pago&&<Inp label="Data do pagamento *" type="date" value={despForm.dataPagamento} onChange={DF("dataPagamento")}/>}

            <div style={{display:"flex",gap:"var(--arcd-space-2)",gridColumn:"1/-1"}}>
              <Btn v="ghost" onClick={()=>{setDespModal(false);setEditDesp(null);}} full>Cancelar</Btn>
              <Btn disabled={expenseCommandPending} onClick={saveDesp} full><Ic n="check"/> {expenseCommandPending?"Salvando...":"Salvar"}</Btn>
            </div>
          </div>
        </Modal>
      )}
      </>}
    </div>
  );
}
const Comercial = lazy(() => import("./domains/comercial/components/ComercialView"));
// A tela Comercial foi extraída para
// src/domains/comercial/components/ComercialView.jsx em 2026-08-16 -
// importada como `Comercial` acima, mesmo nome de sempre. O cluster de
// constantes/funções do motor de indicação (COM_*, rankingIndicadores,
// taxaIndicacao etc.) continua aqui, exportado.


// Painel corporativo para monitor/TV. É deliberadamente somente leitura:
// sintetiza progresso, qualidade, campo e suprimentos sem permitir que um
// clique acidental em uma tela compartilhada altere a operação.
function PainelTV({data,ultimaSync,onAtualizar,allowedTabs=[]}){
  const tvColors={...C,...DISTANCE_VIEW_COLORS};
  const [visao,setVisao]=useState("panorama");
  const podeVerEquipe=allowedTabs.includes("equipe_obras");
  const visaoAtual=podeVerEquipe?visao:"panorama";
  const raizRef=useRef(null);
  const {isDesktop}=useBreakpoint();
  const [pagina,setPagina]=useState(0);
  const [agora,setAgora]=useState(()=>new Date());
  const [telaCheia,setTelaCheia]=useState(false);
  const [cicloImagem,setCicloImagem]=useState(0);
  const [rotacaoPausada,setRotacaoPausada]=useState(()=>Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const telaCheiaLabel=telaCheia?"Sair da tela cheia":"Abrir em tela cheia";
  const dia=today();
  const obras=useMemo(()=>(data.obras||[]).filter(o=>o.status!=="done"),[data.obras]);
  const linhas=useMemo(()=>obras.map(obra=>{
    const plano=(data.planos||[]).find(p=>p.obraId===obra.id);
    const tarefas=plano?.tarefas||[];
    const executivas=tarefas.filter(t=>!t.titulo);
    const progresso=executivas.length?Math.round(executivas.reduce((s,t)=>s+Number(t.progresso||0),0)/executivas.length):0;
    const tarefasComDatas=executivas.filter(t=>t.inicio&&t.fim);
    const planejado=tarefasComDatas.length?Math.round(tarefasComDatas.reduce((s,t)=>s+Number(desvioTarefaAuto(t,dia).pctPrevisto||0),0)/tarefasComDatas.length):null;
    const atrasadas=tarefas.filter(t=>t.fim&&t.fim<dia&&Number(t.progresso||0)<100);
    const equipe=(data.employees||[]).filter(e=>e.active!==false&&e.obra===obra.id);
    const diarioHoje=(data.rdos||[]).find(r=>r.obraId===obra.id&&r.data===dia&&r.status==="concluido");
    const pendencias=(data.conferencias||[]).filter(c=>c.obraId===obra.id&&c.status!=="cancelada")
      .flatMap(openConferenceFindings);
    const qualidade=(data.qualidadeRegistros||[]).filter(q=>q.obraId===obra.id&&!["aprovada","liberada_concessao"].includes(q.status));
    const compras=(data.solicitacoesCompra||[]).filter(s=>s.obraId===obra.id&&!["atendida","cancelada","concluida"].includes(s.status));
    const necessidades=[];
    if(!obra.engineerId&&!obra.engineer)necessidades.push("Definir engenheiro responsável");
    if(equipe.length&&!diarioHoje)necessidades.push("RDO de hoje pendente");
    if(atrasadas.length)necessidades.push(`${contar(atrasadas.length,"atividade atrasada","atividades atrasadas")}`);
    if(pendencias.length)necessidades.push(`${contar(pendencias.length,"inconformidade aberta","inconformidades abertas")}`);
    if(qualidade.length)necessidades.push(`${qualidade.length} FVS/FVM em inspeção`);
    if(compras.length)necessidades.push(`${contar(compras.length,"solicitação","solicitações")} de compra`);
    const criticas=pendencias.filter(p=>p.impacto==="critico").length;
    const prazo=obra.contractEnd?Math.ceil((new Date(`${obra.contractEnd}T12:00:00`)-new Date(`${dia}T12:00:00`))/86400000):null;
    const severidade=criticas||prazo!==null&&prazo<0?3:atrasadas.length||pendencias.length||!diarioHoje&&equipe.length?2:necessidades.length?1:0;
    const fotosRdo=(data.rdos||[]).filter(r=>r.obraId===obra.id&&(r.fotos||[]).length)
      .sort((a,b)=>String(b.data||"").localeCompare(String(a.data||"")))
      .flatMap(r=>(r.fotos||[]).map((foto,indice)=>({url:foto.url||"",tipo:"rdo",legenda:foto.legenda||`Foto ${indice+1}`,data:r.data||"",codigo:r.codigo||""})))
      .filter(f=>f.url).slice(0,16);
    const imagens=[...(obra.capaUrl?[{url:obra.capaUrl,tipo:"capa",legenda:"Imagem da obra",data:"",codigo:""}]:[]),...fotosRdo]
      .filter((foto,indice,lista)=>lista.findIndex(x=>x.url===foto.url)===indice);
    return {obra,progresso,planejado,temPlanejamento:planejado!==null,desvioFisico:planejado===null?null:progresso-planejado,equipe:equipe.length,diarioHoje:!!diarioHoje,atrasadas:atrasadas.length,pendencias:pendencias.length,criticas,qualidade:qualidade.length,compras:compras.length,necessidades,prazo,severidade,imagens};
  }).sort((a,b)=>b.severidade-a.severidade||b.pendencias-a.pendencias||a.obra.name.localeCompare(b.obra.name)),[obras,data.planos,data.employees,data.rdos,data.conferencias,data.qualidadeRegistros,data.solicitacoesCompra,dia]);
  const porPagina=isDesktop?4:2,totalPaginas=Math.max(1,Math.ceil(linhas.length/porPagina));
  const visiveis=linhas.slice(pagina*porPagina,pagina*porPagina+porPagina);
  const linhasPlanejadas=linhas.filter(o=>o.temPlanejamento);
  const progressoGeral=linhasPlanejadas.length?Math.round(linhasPlanejadas.reduce((s,o)=>s+o.progresso,0)/linhasPlanejadas.length):0;
  const planejadoGeral=linhasPlanejadas.length?Math.round(linhasPlanejadas.reduce((s,o)=>s+o.planejado,0)/linhasPlanejadas.length):0;
  const necessidadesTotal=linhas.reduce((s,o)=>s+o.necessidades.length,0);
  const pendenciasTotal=linhas.reduce((s,o)=>s+o.pendencias,0);
  const obrasAtencao=linhas.filter(o=>o.severidade>=2).length;
  const imagem=data.config?.companyImageUrl||data.config?.logoUrl||ARCD_LOGO;

  useEffect(()=>{const t=window.setInterval(()=>setAgora(new Date()),1000);return()=>window.clearInterval(t);},[]);
  const rotacaoAtiva=visaoAtual==="panorama"&&!rotacaoPausada;
  useEffect(()=>{if(!rotacaoAtiva||totalPaginas<2)return;const t=window.setInterval(()=>setPagina(p=>(p+1)%totalPaginas),12000);return()=>window.clearInterval(t);},[rotacaoAtiva,totalPaginas]);
  useEffect(()=>{if(!rotacaoAtiva)return;const t=window.setInterval(()=>setCicloImagem(c=>c+1),7800);return()=>window.clearInterval(t);},[rotacaoAtiva]);
  useEffect(()=>setPagina(p=>Math.min(p,totalPaginas-1)),[totalPaginas]);
  useEffect(()=>{if(!onAtualizar)return undefined;const t=window.setInterval(()=>onAtualizar(),90000);return()=>window.clearInterval(t);},[onAtualizar]);
  useEffect(()=>{const fn=()=>setTelaCheia(document.fullscreenElement===raizRef.current);document.addEventListener("fullscreenchange",fn);return()=>document.removeEventListener("fullscreenchange",fn);},[]);
  const alternarTelaCheia=async()=>{if(document.fullscreenElement)await document.exitFullscreen?.();else await raizRef.current?.requestFullscreen?.();};

  return <div ref={raizRef} className="anim arcd-tv" style={{minHeight:telaCheia?"100vh":"calc(100vh - 126px)",background:"radial-gradient(circle at 78% 8%,rgba(212,175,55,.13),transparent 26%),linear-gradient(142deg,#111412,#1b1c18 62%,#111210)",color:tvColors.surface,borderRadius:telaCheia?0:"var(--arcd-box-radius)",overflow:"hidden",padding:"clamp(16px,2vw,28px)",position:"relative",display:"flex",flexDirection:"column",gap:"clamp(10px,1.3vw,17px)",boxShadow:"0 18px 60px rgba(18,18,18,.2)"}}>
    {!isDesktop&&<img src={imagem} alt="" aria-hidden="true" style={{position:"absolute",right:"3%",top:"5%",width:"min(30vw,420px)",height:"min(30vw,420px)",objectFit:"contain",opacity:.035,pointerEvents:"none"}}/>}
    <header className="arcd-tv-header" style={{position:"relative",zIndex:1,display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:18}}>
      <div>{!isDesktop&&<div style={{display:"flex",alignItems:"center",gap:9}}><span style={{width:8,height:8,borderRadius:"var(--arcd-radius-pill)",background:tvColors.green,boxShadow:`0 0 18px ${tvColors.green}`}}/><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,letterSpacing:2,textTransform:"uppercase",color:tvColors.yellow}}>MARCELL · Centro de operações</span></div>}<h1 style={{fontFamily:"var(--arcd-font-sans)",fontSize:"clamp(24px,3vw,46px)",fontWeight:600,letterSpacing:-1.2,lineHeight:1,marginTop:9}}>{visao==="equipe"&&podeVerEquipe?"Equipe nas Obras":"Panorama executivo das obras"}</h1>{!isDesktop&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-tv-secondary)",marginTop:7}}>{visao==="equipe"&&podeVerEquipe?"Equipe por obra e registros recebidos do ponto":"Visão contínua de avanço, campo, qualidade, suprimentos e prazos"}</p>}</div>
      <div style={{display:"flex",alignItems:"center",gap:10}}><div style={{textAlign:"right"}}><p style={{fontFamily:"var(--arcd-font-sans)",fontSize:"clamp(20px,2.2vw,34px)",fontWeight:600,color:tvColors.yellow,lineHeight:1}}>{agora.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",marginTop:5}}>{agora.toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"short"})}</p></div><button type="button" onClick={alternarTelaCheia} aria-label={telaCheiaLabel} title={telaCheiaLabel} style={{width:40,height:40,borderRadius:"var(--arcd-box-radius)",border:`1px solid ${tvColors.yellow}44`,background:"rgba(212,175,55,.08)",color:tvColors.yellow,cursor:"pointer"}}>{telaCheia?<Minimize size={16} aria-hidden="true"/>:<Maximize size={16} aria-hidden="true"/>}</button></div>
    </header>

    <Tabs className="arcd-tv-content" value={visaoAtual} onValueChange={setVisao} style={{display:"flex",flexDirection:"column",gap:16,flex:1,minHeight:0}}><TabsList className="arcd-tv-visoes" aria-label="Visão do Modo TV"><TabsTrigger value="panorama">Panorama executivo</TabsTrigger>{podeVerEquipe&&<TabsTrigger value="equipe">Equipe nas Obras</TabsTrigger>}</TabsList>
    <TabsContent value="panorama" style={{display:visaoAtual==="panorama"?"flex":"none",flexDirection:"column",gap:16,flex:1,minHeight:0}}>
    <div className="arcd-tv-pagination" role="group" aria-label="Navegação do panorama" style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:"var(--arcd-space-2)"}}>
      <Btn v="ghost" size="sm" onClick={()=>setRotacaoPausada(value=>!value)}>{rotacaoPausada?"Retomar rotação":"Pausar rotação"}</Btn>
      {totalPaginas>1&&<>
        <Btn v="ghost" size="sm" iconOnly ariaLabel="Página anterior" onClick={()=>setPagina(p=>(p-1+totalPaginas)%totalPaginas)}><Ic n="chevL"/></Btn>
        <span>Página {Math.min(pagina+1,totalPaginas)} de {totalPaginas}</span>
        <Btn v="ghost" size="sm" iconOnly ariaLabel="Próxima página" onClick={()=>setPagina(p=>(p+1)%totalPaginas)}><Ic n="chevR"/></Btn>
      </>}
    </div>
    <section aria-label="Resumo do panorama" className="arcd-tv-summary" style={{position:"relative",zIndex:1,display:"grid",gridTemplateColumns:isDesktop?"repeat(4,minmax(0,1fr))":"repeat(2,minmax(0,1fr))",gap:"clamp(7px,1vw,11px)"}}>{[
      ["Obras em operação",linhas.length,"carteira ativa",tvColors.yellow],
      ["Planejado × executado",linhasPlanejadas.length?`${planejadoGeral}% · ${progressoGeral}%`:"—",linhasPlanejadas.length?`${progressoGeral-planejadoGeral>=0?"+":""}${progressoGeral-planejadoGeral} p.p.`:"sem cronograma",linhasPlanejadas.length&&progressoGeral>=planejadoGeral?tvColors.green:tvColors.yellow,linhasPlanejadas.length>0&&progressoGeral<planejadoGeral?"warning":undefined],
      ["Pendências técnicas",pendenciasTotal,"conferências",pendenciasTotal?tvColors.red:tvColors.green,pendenciasTotal?"critical":undefined],
      ["Obras em atenção",obrasAtencao,necessidadesTotal?`${necessidadesTotal} ações mapeadas`:"operação regular",obrasAtencao?tvColors.yellow:tvColors.green,obrasAtencao?"warning":undefined],
    ].map(([l,v,s,c,tom])=><div key={l} data-tone={tom} style={{background:"rgba(245,243,238,.055)",border:"1px solid rgba(245,243,238,.12)",borderRadius:"var(--arcd-box-radius)",padding:"clamp(9px,1vw,13px)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,textTransform:"uppercase",letterSpacing:.7,color:"var(--arcd-tv-secondary)"}}>{l}</p><p style={{fontFamily:"var(--arcd-font-sans)",fontSize:"clamp(21px,2vw,32px)",fontWeight:600,color:c,lineHeight:1,marginTop:5}}>{v}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",marginTop:4}}>{s}</p></div>)}</section>

    <section className="arcd-tv-grid" aria-live="polite" style={{position:"relative",zIndex:1,display:"grid",gridTemplateColumns:isDesktop?"repeat(2,minmax(0,1fr))":"minmax(0,1fr)",gap:"clamp(8px,1vw,13px)",flex:1,minHeight:0}}>
      {visiveis.map((item,cardIndex)=>{const cor=item.severidade===3?tvColors.red:item.severidade===2?tvColors.yellow:item.severidade===1?tvColors.cinza:tvColors.green;const indiceImagem=item.imagens.length?(cicloImagem+cardIndex)%item.imagens.length:0;const foto=item.imagens[indiceImagem];if(isDesktop)return <DesktopTVWork key={item.obra.id} item={item} photo={foto}/>;return <article className="arcd-tv-work" key={item.obra.id} style={{position:"relative",overflow:"hidden",border:`1px solid ${cor}66`,borderRadius:"var(--arcd-box-radius)",background:"linear-gradient(145deg,#171a17,#0e100f)",display:"flex",flexDirection:"column",minHeight:0,boxShadow:"inset 0 0 38px rgba(0,0,0,.2)"}}>
        {foto&&<img key={`${item.obra.id}-${foto.url}-${cicloImagem}`} className="arcd-tv-photo" src={foto.url} alt="" aria-hidden="true" loading="eager" onError={e=>{e.currentTarget.style.display="none";}} style={{position:"absolute",inset:"-2%",width:"104%",height:"104%",objectFit:"cover",objectPosition:"center",filter:"saturate(.9) contrast(1.06) brightness(.94)",pointerEvents:"none"}}/>}
        <div aria-hidden="true" style={{position:"absolute",inset:0,zIndex:1,background:"color-mix(in srgb, var(--arcd-tv-canvas) 85%, transparent)"}}/>
        <div aria-hidden="true" style={{position:"absolute",inset:0,zIndex:1,opacity:.1,backgroundImage:`linear-gradient(${tvColors.yellow}55 1px,transparent 1px),linear-gradient(90deg,${tvColors.yellow}55 1px,transparent 1px)`,backgroundSize:"34px 34px",maskImage:"linear-gradient(90deg,transparent 20%,#000 100%)"}}/>
        {!foto&&<div aria-hidden="true" style={{position:"absolute",inset:0,zIndex:1,opacity:.2,backgroundImage:`linear-gradient(${tvColors.yellow}40 1px,transparent 1px),linear-gradient(90deg,${tvColors.yellow}40 1px,transparent 1px)`,backgroundSize:"30px 30px"}}/>}
        <span style={{position:"absolute",zIndex:3,left:0,top:0,bottom:0,width:3,background:cor,boxShadow:`0 0 18px ${cor}`}}/>
        <div className="arcd-tv-work-content" style={{position:"relative",zIndex:2,padding:"clamp(11px,1.15vw,16px)",display:"flex",flexDirection:"column",flex:1,minHeight:0}}>
          <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"flex-start"}}><div style={{minWidth:0}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,letterSpacing:1,textTransform:"uppercase",color:item.severidade===1?"var(--arcd-tv-secondary)":cor,textShadow:"0 1px 10px rgba(0,0,0,.8)"}}>{item.severidade>=3?"Atenção crítica":item.severidade===2?"Ação necessária":item.severidade===1?"Monitoramento":"Operação regular"}</p><h2 style={{fontFamily:"var(--arcd-font-sans)",fontSize:"clamp(17px,1.5vw,25px)",fontWeight:600,color:"var(--arcd-tv-text)",marginTop:4,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textShadow:"0 2px 14px #000"}}>{item.obra.name}</h2><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",marginTop:3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textShadow:"0 1px 8px #000"}}>Eng. {item.obra.engineer||"não definido"} · {contar(item.equipe,"pessoa","pessoas")} em campo</p>{foto&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",marginTop:4,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{foto.tipo==="rdo"?`RDO-${String(foto.codigo||0).padStart(3,"0")} · ${fmtDate(foto.data)} · ${foto.legenda}`:"Imagem cadastrada da obra"} · {indiceImagem+1}/{item.imagens.length}</p>}</div><div style={{textAlign:"right",flexShrink:0,padding:"5px 8px",borderRadius:"var(--arcd-box-radius)",background:"rgba(4,5,6,.52)",border:"1px solid rgba(255,255,255,.09)",backdropFilter:"blur(8px)"}}><strong style={{fontSize:"clamp(20px,2vw,31px)",fontWeight:600,color:tvColors.yellow,textShadow:`0 0 16px ${tvColors.yellow}55`}}>{item.progresso}%</strong><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",textTransform:"uppercase"}}>avanço</p></div></div>
          <div style={{marginTop:10,padding:"7px 9px",borderRadius:"var(--arcd-box-radius)",background:"rgba(5,8,10,.58)",border:"1px solid rgba(255,255,255,.11)",backdropFilter:"blur(8px)",boxShadow:"0 7px 22px rgba(0,0,0,.2)"}}><div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",marginBottom:5}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,letterSpacing:1,color:"var(--arcd-tv-secondary)",textTransform:"uppercase"}}>Curva física · hoje</p><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:item.temPlanejamento&&item.desvioFisico>=0?tvColors.green:tvColors.yellow}}>{item.temPlanejamento?`${item.desvioFisico>=0?"+":""}${item.desvioFisico} p.p.`:"sem cronograma"}</span></div>{[["Planejado",item.planejado,tvColors.cinza],["Executado",item.progresso,item.temPlanejamento&&item.progresso>=item.planejado?tvColors.green:tvColors.yellow]].map(([label,valor,cor])=>{const disponivel=valor!==null;return <div key={label} style={{display:"grid",gridTemplateColumns:"54px minmax(0,1fr) 30px",gap:6,alignItems:"center",marginTop:4}}><span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)"}}>{label}</span><div style={{height:4,borderRadius:"var(--arcd-radius-pill)",background:"rgba(255,255,255,.14)",overflow:"hidden"}}><i style={{display:"block",height:"100%",width:`${disponivel?Math.max(0,Math.min(100,valor)):0}%`,background:cor,boxShadow:disponivel?`0 0 10px ${cor}`:"none"}}/></div><b style={{fontSize:"var(--arcd-type-caption)",color:label==="Planejado"?"var(--arcd-tv-secondary)":cor,textAlign:"right"}}>{disponivel?`${valor}%`:"—"}</b></div>})}</div>
          <div className="arcd-tv-work-stats" tabIndex={0} role="region" aria-label={`Indicadores de ${item.obra?.name||item.name||"obra"}`} style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:5,marginTop:9}}>{[["RDO",item.diarioHoje?"OK":"Pendente",item.diarioHoje?tvColors.green:tvColors.yellow],["Atrasos",item.atrasadas,item.atrasadas?tvColors.red:tvColors.green],["Qualidade",item.qualidade,item.qualidade?tvColors.yellow:tvColors.green],["Compras",item.compras,item.compras?tvColors.yellow:tvColors.green]].map(([l,v,c])=><div key={l} style={{padding:"6px 7px",borderRadius:"var(--arcd-radius-control)",background:"rgba(6,8,9,.62)",border:"1px solid rgba(255,255,255,.11)",backdropFilter:"blur(8px)",minWidth:0}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",textTransform:"uppercase",fontWeight:600}}>{l}</p><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:c,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textShadow:"0 1px 7px #000"}}>{v}</p></div>)}</div>
          <div style={{marginTop:"auto",paddingTop:10,display:"flex",gap:6,alignItems:"center",minWidth:0}}><span style={{width:6,height:6,borderRadius:"var(--arcd-radius-pill)",background:cor,boxShadow:`0 0 10px ${cor}`,flexShrink:0}}/><p style={{fontSize:"var(--arcd-type-caption)",color:item.necessidades.length?"var(--arcd-tv-text)":tvColors.green,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textShadow:"0 1px 8px #000"}}>{item.necessidades[0]||"Sem necessidade operacional crítica"}{item.necessidades.length>1?` · +${item.necessidades.length-1}`:""}</p>{item.prazo!==null&&<span style={{marginLeft:"auto",padding:"3px 6px",borderRadius:"var(--arcd-radius-control)",background:"rgba(4,5,6,.55)",fontSize:"var(--arcd-type-caption)",color:item.prazo<0?tvColors.red:"var(--arcd-tv-secondary)",whiteSpace:"nowrap"}}>{item.prazo<0?`${Math.abs(item.prazo)}d vencido`:`${item.prazo}d restantes`}</span>}</div>
        </div>
      </article>;})}
      {!visiveis.length&&<div className="arcd-tv-empty" style={{gridColumn:"1/-1",display:"grid",placeItems:"center",border:"1px dashed rgba(245,243,238,.15)",borderRadius:"var(--arcd-box-radius)",color:"var(--arcd-tv-secondary)"}}>Nenhuma obra ativa para exibir.</div>}
    </section>

    <footer className="arcd-tv-footer">Última sincronização · {ultimaSync?ultimaSync.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"aguardando"}</footer>
    </TabsContent>
    {podeVerEquipe&&<TabsContent value="equipe" style={{flex:1}}><Suspense fallback={<LoadingState label="equipe"/>}><EquipeObrasTV /></Suspense></TabsContent>}
    </Tabs>
  </div>;
}

// App principal
//


function PortalClientePublico({ obraId, token }) {
  const [estado,setEstado]=useState({loading:true,portal:null,error:""});
  useEffect(()=>{let ativo=true;(async()=>{try{const resp=await fetch("/api/data",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"client-portal",companyId:activeCompany(),obraId,token})});const json=await resp.json();if(!resp.ok)throw new Error(json.error||"Portal indisponível.");if(ativo)setEstado({loading:false,portal:json.portal,error:""});}catch(e){if(ativo)setEstado({loading:false,portal:null,error:e.message});}})();return()=>{ativo=false};},[obraId,token]);
  if(estado.loading)return <><style>{G}</style><div style={{minHeight:"100vh",display:"grid",placeItems:"center",background:"var(--arcd-surface-page)",color:"var(--arcd-text-secondary)"}}>Carregando portal da obra...</div></>;
  if(estado.error)return <><style>{G}</style><div className="arcd-legacy-client-portal" style={{minHeight:"100vh",display:"grid",placeItems:"center",background:"var(--arcd-surface-page)",padding:"var(--arcd-space-6)"}}><div style={{maxWidth:460,textAlign:"center",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-6)"}}><BrandMark/><h1 style={{fontSize:"var(--arcd-type-section-title)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-4)"}}>Este link não está disponível</h1><p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)",lineHeight:1.6}}>{estado.error}<br/>Solicite um novo acesso à construtora.</p></div></div></>;
  const p=estado.portal,o=p.obra,concluidas=(p.cronograma||[]).filter(t=>t.progresso>=100).length;
  return <><style>{G}</style><div className="arcd-legacy-client-portal" style={{minHeight:"100vh",background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)"}}><header style={{background:"var(--arcd-surface-card)",color:"var(--arcd-text-primary)",padding:"16px clamp(16px,5vw,56px)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-3)"}}><BrandMark/><span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>ACOMPANHAMENTO SEGURO · SOMENTE LEITURA</span></header><main style={{maxWidth:1120,margin:"0 auto",padding:"24px clamp(14px,4vw,34px) 50px"}}>
    <section style={{minHeight:230,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",padding:"clamp(22px,5vw,48px)",display:"flex",alignItems:"flex-end",background:o.capaUrl?`linear-gradient(90deg,rgba(8,15,28,.92),rgba(8,15,28,.35)),url(${o.capaUrl}) center/cover`:"var(--arcd-surface-subtle)",color:"var(--arcd-text-primary)",boxShadow:`0 18px 45px ${C.shadow}`}}><div style={o.capaUrl?{background:"var(--arcd-surface-elevated)",padding:"var(--arcd-space-3)",borderRadius:"var(--arcd-radius-control)"}:undefined}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,letterSpacing:1,textTransform:"uppercase",color:"var(--arcd-text-secondary)"}}>Sua obra</p><h1 style={{fontSize:"clamp(30px,6vw,52px)",lineHeight:1,marginTop:"var(--arcd-space-2)"}}>{o.nome}</h1><p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>{[o.endereco,o.engenheiro&&`Responsável técnico: ${o.engenheiro}`].filter(Boolean).join(" · ")}</p></div></section>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)"}}>{[["Avanço físico",`${p.progresso}%`],["Etapas concluídas",`${concluidas}/${p.cronograma.length}`],["Últimos diários",p.diarios.length],["Fotos publicadas",p.fotos.length]].map(([l,v])=><div key={l} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{l}</p><p style={{fontSize:"var(--arcd-type-kpi)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-1)"}}>{v}</p></div>)}</div>
    <section style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)",marginTop:"var(--arcd-space-3)"}}><h2 style={{fontSize:"var(--arcd-type-card-title)"}}>Panorama da obra</h2><p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",lineHeight:1.65,marginTop:"var(--arcd-space-2)"}}>{p.mensagem}</p><div style={{height:8,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-border-subtle)",overflow:"hidden",marginTop:"var(--arcd-space-3)"}}><div style={{height:"100%",width:`${p.progresso}%`,background:"var(--arcd-action-primary)"}}/></div><div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}><span>Início {fmtDateFull(o.inicio)}</span><span>Previsão {fmtDateFull(o.terminoPrevisto)}</span></div></section>
    {!!p.fotos.length&&<section style={{marginTop:"var(--arcd-space-5)"}}><h2 style={{fontSize:"var(--arcd-type-section-title)",marginBottom:"var(--arcd-space-2)"}}>Registro fotográfico</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))",gap:"var(--arcd-space-2)"}}>{p.fotos.map((f,i)=><figure key={`${f.url}-${i}`} style={{margin:0,background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}><img src={f.url} alt={f.legenda||"Evolução da obra"} style={{width:"100%",aspectRatio:"1",objectFit:"cover",display:"block"}}/><figcaption style={{padding:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{f.legenda||`RDO-${String(f.rdoCodigo||0).padStart(3,"0")}`} · {fmtDateFull(f.data)}</figcaption></figure>)}</div></section>}
    {!!p.cronograma.length&&<section style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)",marginTop:"var(--arcd-space-5)"}}><h2 style={{fontSize:"var(--arcd-type-card-title)"}}>Cronograma resumido</h2>{p.cronograma.map(t=><div key={t.id} style={{padding:"var(--arcd-space-2) 0",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)"}}><b>{t.nome}</b><span style={{fontWeight:600,color:t.progresso>=100?"var(--arcd-success-text)":"var(--arcd-text-primary)"}}>{t.progresso}%</span></div><div style={{height:5,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-border-subtle)",marginTop:"var(--arcd-space-1)"}}><div style={{height:"100%",width:`${t.progresso}%`,borderRadius:"var(--arcd-radius-pill)",background:t.progresso>=100?"var(--arcd-success-text)":"var(--arcd-action-primary)"}}/></div></div>)}</section>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:"var(--arcd-space-3)",marginTop:"var(--arcd-space-5)"}}>{!!p.documentos.length&&<section style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)"}}><h2 style={{fontSize:"var(--arcd-type-card-title)"}}>Documentos liberados</h2>{p.documentos.map(d=><a key={d.id} href={d.url} target="_blank" rel="noreferrer" style={{display:"flex",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) 0",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,color:"var(--arcd-info-text)",fontSize:"var(--arcd-type-label)",textDecoration:"underline"}}><Ic n="file"/> {d.nome} ↗</a>)}</section>}{!!p.medicoes.length&&<section style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)"}}><h2 style={{fontSize:"var(--arcd-type-card-title)"}}>Medições e pagamentos</h2>{p.medicoes.map(m=><div key={m.id} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) 0",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,fontSize:"var(--arcd-type-label)"}}><span>{m.descricao}<small style={{display:"block",color:"var(--arcd-text-secondary)"}}>{m.recebido?"Recebido":"Em aberto"}</small></span><b style={{color:m.recebido?"var(--arcd-success-text)":"var(--arcd-text-primary)"}}>{fmt(m.recebido?m.valorRecebido:m.valorPrevisto)}</b></div>)}</section>}</div>
    {!!p.atualizacoes.length&&<section style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)",marginTop:"var(--arcd-space-5)"}}><h2 style={{fontSize:"var(--arcd-type-card-title)"}}>Atualizações recentes</h2>{p.atualizacoes.slice(0,8).map(a=><div key={a.id} style={{padding:"var(--arcd-space-2) 0",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><p style={{fontSize:"var(--arcd-type-label)"}}>{a.mensagem}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{a.responsavel} · {a.at?new Date(a.at).toLocaleString("pt-BR"):""}</p></div>)}</section>}
  </main></div></>;
}

function DesktopSidebar({
  SIDEBAR_W, sidebarResizing, sidebarCompacta, setSidebarCompacta, setBuscaAberta,
  visibleGroups, gruposAbertos, groupBadge, activeGroup, setGruposAbertos, toggleGrupo,
  tab, tabBadge, irPara, obrasMenuEngenharia, obraAberta, currentUser, trocarDeUsuario,
  sairDoSistema, sidebarWidth, setSidebarWidth, setSidebarResizing,
}) {
  return (
    <aside id="menu-lateral" className="no-print arcd-sidebar" data-resizing={sidebarResizing || undefined} style={{
      position:"fixed", top:0, left:0, bottom:0, width:SIDEBAR_W, zIndex:90,
      background:"var(--arcd-surface-page)", borderRight:`var(--arcd-border-width) solid var(--arcd-border-default)`,
      display:"flex", flexDirection:"column",
      boxShadow:"none",
      transition:sidebarResizing ? "none" : "width .18s ease",
    }}>
      {/* Marca */}
      <div style={{
        minHeight:64, padding:sidebarCompacta ? "var(--arcd-space-3) var(--arcd-space-2)" : "var(--arcd-space-3) var(--arcd-space-2) var(--arcd-space-3) var(--arcd-space-4)",
        borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`, display:"flex", alignItems:"center",
        justifyContent:"space-between", gap:"var(--arcd-space-2)",
      }}>
        {sidebarCompacta
          ? <div style={{ width:30, height:30, borderRadius:"var(--arcd-box-radius)", display:"grid", placeItems:"center", background:C.yellowDim }}>
              <Ic n="building" s={17} color={C.yellowD}/>
            </div>
          : <BrandMark dark signature={false}/>}
        <button
          onClick={()=>setSidebarCompacta(v=>!v)}
          title={sidebarCompacta ? "Expandir menu" : "Minimizar menu"}
          aria-label={sidebarCompacta ? "Expandir menu lateral" : "Minimizar menu lateral"}
          style={{
            width:30, height:30, flexShrink:0, borderRadius:"var(--arcd-box-radius)", cursor:"pointer",
            border:`var(--arcd-border-width) solid var(--arcd-border-default)`, background:"var(--arcd-surface-card)", color:"var(--arcd-text-secondary)",
            display:"grid", placeItems:"center", fontSize:"var(--arcd-type-control)", lineHeight:1,
          }}
        >{sidebarCompacta ? "›" : "‹"}</button>
      </div>

      {/* Busca global: atalho visível para o Ctrl/Cmd+K. */}
      <div style={{ padding:"var(--arcd-space-2) var(--arcd-space-2) var(--arcd-space-1)" }}>
        <button onClick={()=>setBuscaAberta(true)} style={{
          display:"flex", alignItems:"center", justifyContent:sidebarCompacta ? "center" : "flex-start", gap:"var(--arcd-space-2)", width:"100%",
          background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)",
          padding:sidebarCompacta ? "var(--arcd-space-2)" : "var(--arcd-space-2) var(--arcd-space-2)", cursor:"pointer", color:"var(--arcd-text-secondary)" }}
          title={sidebarCompacta ? "Buscar (Ctrl + K)" : undefined}
          aria-label={sidebarCompacta?"Buscar no sistema":undefined}>
          <Ic n="search" s={14} color={C.muted}/>
          {!sidebarCompacta && <span style={{ fontSize:"var(--arcd-type-body)", flex:1, textAlign:"left" }}>Buscar no sistema</span>}
          {!sidebarCompacta && <span aria-hidden="true" style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-radius-control)", padding:"1px var(--arcd-space-1)" }}>⌘K</span>}
        </button>
      </div>
      {/* Navegação: grupos colapsáveis. Clique no cabeçalho abre/fecha;
          o grupo da aba atual já começa aberto. O trilho na cor do grupo
          dá o senso de nível - filho pende do pai. */}
      <nav style={{ flex:1, overflowY:"auto", padding:"var(--arcd-space-2) var(--arcd-space-2)" }}>
        {visibleGroups.map(group => {
          const aberto = !!gruposAbertos[group.id];
          const badge = groupBadge[group.id];
          const contémAtiva = activeGroup?.id===group.id;

          if (sidebarCompacta) return (
            <button
              key={group.id}
              title={group.label}
              aria-label={`Abrir grupo ${group.label}`}
              aria-current={contémAtiva ? "page" : undefined}
              onClick={() => {
                setGruposAbertos(prev => ({ ...prev, [group.id]: true }));
                setSidebarCompacta(false);
              }}
              style={{
                width:"100%", height:42, marginBottom:"var(--arcd-space-1)", borderRadius:"var(--arcd-box-radius)", cursor:"pointer",
                border:contémAtiva ? `var(--arcd-border-width) solid ${group.color}55` : "var(--arcd-border-width) solid transparent",
                background:contémAtiva ? `${group.color}18` : "transparent",
                color:contémAtiva ? group.color : "var(--arcd-text-secondary)",
                display:"grid", placeItems:"center", position:"relative",
              }}
            >
              <Ic n={group.icon} s={17}/>
              {badge && (
                <span style={{ position:"absolute", top:7, right:8, width:6, height:6, borderRadius:"var(--arcd-radius-pill)", background:group.color }}/>
              )}
            </button>
          );

          // Cores do grupo viram variáveis CSS - é o que permite :hover.
          const vars = {
            "--gc":      group.color,
            "--gc-hov":  `${group.color}0F`,
            "--gc-act":  `${group.color}18`,
            "--gc-rail": aberto ? `${group.color}44` : "transparent",
          };

          return (
            <div key={group.id} style={{ marginBottom:"var(--arcd-space-half)", ...vars }}>
              {/* Cabeçalho clicável. Um grupo fechado que contém a aba
                  atual mostra um ponto na sua cor - você não perde de
                  vista onde está, mesmo com o grupo recolhido. */}
              <button
                className="nav-grp-hd"
                title={group.description}
                data-open={aberto || contémAtiva}
                onClick={() => toggleGrupo(group.id)}
                aria-expanded={aberto}
              >
                <Ic n={group.icon} s={13}/>
                <span>{group.label}</span>
                {badge && <span className="nav-dot" style={{ marginLeft:"auto" }}/>}
                {!badge && !aberto && contémAtiva &&
                  <span style={{ marginLeft:"auto", width:5, height:5, borderRadius:"var(--arcd-radius-pill)",
                                 background:"var(--gc)" }}/>}
                <span className="nav-chev" style={{ marginLeft:(badge||(!aberto&&contémAtiva)) ? "var(--arcd-space-2)" : "auto" }}>›</span>
              </button>

              {/* Corpo - só monta quando aberto */}
              {aberto && (
                <div className="nav-body">
                  {group.tabs.map(tabId => {
                    const meta = TAB_META[tabId];
                    const ativo = tab === tabId;
                    const temPend = tabBadge?.[tabId];
                    return (
                      <button
                        key={tabId}
                        className="nav-item"
                        data-active={ativo}
                        onClick={() => irPara(tabId)}
                        aria-current={ativo ? "page" : undefined}
                      >
                        <Ic n={meta.icon} s={13}/>
                        <span>{meta.label}</span>
                        {temPend && <span className="nav-dot"/>}
                      </button>
                    );
                  })}
                  {group.id==="eng_grp" && obrasMenuEngenharia.length>0 && (<>
                    <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:.6,margin:"var(--arcd-space-2) var(--arcd-space-2) var(--arcd-space-half)"}}>Obras ativas</p>
                    {obrasMenuEngenharia.map(obra => (
                      <button
                        key={obra.id}
                        className="nav-item"
                        data-active={tab==="obras"&&obraAberta===obra.id}
                        onClick={() => irPara("obras", obra.id)}
                        aria-current={(tab==="obras"&&obraAberta===obra.id) ? "page" : undefined}
                        title={obra.name}
                      >
                        <Ic n="building" s={13}/>
                        <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{obra.name}</span>
                      </button>
                    ))}
                  </>)}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Usuário + sair */}
      <div style={{ padding:sidebarCompacta ? "var(--arcd-space-2) var(--arcd-space-2)" : "var(--arcd-space-2) var(--arcd-space-3)", borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`, background:"var(--arcd-surface-card)" }}>
        {sidebarCompacta ? (
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"var(--arcd-space-2)" }}>
            <div title={`${currentUser?.nome} · ${ROLES.find(r=>r.v===currentUser?.role)?.l || "Usuário"}`} style={{
              width:30, height:30, borderRadius:"var(--arcd-radius-pill)", display:"grid", placeItems:"center",
              background:`${ROLES.find(r=>r.v===currentUser?.role)?.color || C.yellow}22`,
              color:ROLES.find(r=>r.v===currentUser?.role)?.color || C.yellow,
              fontSize:"var(--arcd-type-body)", fontWeight:600,
            }}>{(currentUser?.nome || "U").trim().charAt(0).toUpperCase()}</div>
            <button onClick={sairDoSistema} title="Sair do sistema" aria-label="Sair do sistema" style={{
              width:30, height:28, background:"transparent", border:0, color:"var(--arcd-text-secondary)",
              fontSize:"var(--arcd-type-control)", cursor:"pointer", lineHeight:1,
            }}>x</button>
          </div>
        ) : (
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:"var(--arcd-space-1)" }}>
          <div style={{ display:"flex", alignItems:"center", gap:"var(--arcd-space-1)", minWidth:0 }}>
            <div style={{
              width:7, height:7, borderRadius:"var(--arcd-radius-pill)", flexShrink:0,
              background: ROLES.find(r=>r.v===currentUser?.role)?.color || C.yellow,
            }}/>
            <div style={{ minWidth:0 }}>
              <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:600, color:"var(--arcd-text-primary)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                {currentUser?.nome}
              </p>
              <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>
                {ROLES.find(r=>r.v===currentUser?.role)?.l}
              </p>
            </div>
          </div>
          <div style={{display:"flex",gap:"var(--arcd-space-half)",flexShrink:0}}>
            <Btn v="ghost" iconOnly onClick={trocarDeUsuario} title="Trocar usuário (tablet compartilhado)" ariaLabel="Trocar usuário"><Ic n="users"/></Btn>
            <Btn v="ghost" iconOnly onClick={sairDoSistema} title="Sair do sistema" ariaLabel="Sair do sistema"><Ic n="x"/></Btn>
          </div>
        </div>
        )}
      </div>
      {!sidebarCompacta && <SidebarResize width={sidebarWidth} onChange={setSidebarWidth} onResizing={setSidebarResizing}/>}
    </aside>
  );
}

export default function App({portal,...workspace}){
  if (portal) return <PortalClientePublico obraId={portal.obraId} token={portal.token}/>;
  return <CompanyWorkspace {...workspace}/>;
}

function CompanyWorkspace({session,onProfileChanged,onCompanyChanged,onSessionEnded}) {
  const [initial] = useState(() => {
    const data = normalizeData(session.data || DEFAULT());
    const cadastro = data.usuarios.find(usuario=>usuario.id===session.usuario?.id);
    const perfilFinanceiro=session.usuario?.financeAccess&&session.usuario.role==="financeiro";
    return {data,user:{...session.usuario,...cadastro,...(perfilFinanceiro?{role:"financeiro",accessTabs:null}:{}),pin:undefined}};
  });
  const [sessionUser,setCurrentUser] = useState(initial.user);
  const [data,setData] = useState(initial.data);
  const activeRestrictions=data.usuarios?.find(usuario=>usuario.id===sessionUser.id)?.d4ActionRestrictions;
  const currentUser=useMemo(()=>({...sessionUser,d4ActionRestrictions:activeRestrictions??sessionUser.d4ActionRestrictions}),[sessionUser,activeRestrictions]);
  const {
    tab, setTab, buscaAberta, setBuscaAberta, obraAberta, setObraAberta,
    workflowIntent, workflowScopes, workflowViews, workflowTrail, rememberWorkflowScope,
    allowedTabs, visibleGroups, activeGroup, gruposAbertos, setGruposAbertos, sidebarCompacta, setSidebarCompacta,
    irPara, navigateWorkflow, returnWorkflow, toggleGrupo, goGroup,
  } = useWorkspaceNavigation(currentUser,C);
  const [switchingCompany,setSwitchingCompany]=useState(false);
  const [toast,       setToast]       = useState(null);
  const tabPresencaRef = useRef(tab);
  useEffect(() => {
    tabPresencaRef.current = tab;
    if (currentUser?.id) registrarPresenca(tab);
  }, [tab, currentUser?.id]);

  // Mantém a sessão visível para o administrador sem tocar no JSON principal.
  // O servidor considera on-line quem enviou heartbeat nos últimos 90 segundos.
  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const atualizar = () => { registrarPresenca(tabPresencaRef.current); };
    const aoMudarVisibilidade = () => { if (!document.hidden) atualizar(); };
    const aoFechar = () => { encerrarPresenca(true); };
    const timer = window.setInterval(atualizar, 45000);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("pagehide", aoFechar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("pagehide", aoFechar);
    };
  }, [currentUser?.id]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title = BRAND.name;
    let favicon = document.querySelector('link[rel~="icon"]');
    if (!favicon) {
      favicon = document.createElement("link");
      favicon.rel = "icon";
      document.head.appendChild(favicon);
    }
    favicon.type = "image/png";
    favicon.href = BRAND.icon;
    let appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
    if (!appleIcon) {
      appleIcon = document.createElement("link");
      appleIcon.rel = "apple-touch-icon";
      document.head.appendChild(appleIcon);
    }
    appleIcon.href = BRAND.icon;
  }, [data?.config?.companyName, data?.config?.productName]);

  const approvalHandledRef = useRef(false);
  const showToast = useCallback((msg, type = "success") => {
    setToast({ msg, type });
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const attendanceCommandInFlightRef=useRef(0);
  const attendanceQueueRef=useRef(null);
  const campoOfflineStoreRef=useRef(null),campoOfflineScopeRef=useRef('');
  const campoOfflineScope=companyStorageKey('arcd-field-operations-v1');
  if(!campoOfflineStoreRef.current||campoOfflineScopeRef.current!==campoOfflineScope){
    campoOfflineStoreRef.current?.close();
    campoOfflineScopeRef.current=campoOfflineScope;
    campoOfflineStoreRef.current=createOfflineOperationStore({dbName:campoOfflineScope});
  }
  const {
    leavingSessionRef,recoveryUserRef,recoveryAvailable,conflito,
    ultimaSync,setUltimaSync,estadoSalvar,setEstadoSalvar,edicaoRecusada,setEdicaoRecusada,
    baseServidorRef,dataAtualRef,ultimoDataRef,saveQueueRef,update,
    isProtectingEdits,hasMemoryEdits,resetSaveSession,parkEquipmentFailure,
    abrirRecuperacao,descartarMinhaVersao,atualizarPainelTV,recoveryContext,recoveryProps,
  } = useWorkspaceSaving({
    initialData:initial.data,data,setData,currentUser,showToast,normalizeData,defaultData:DEFAULT,
    hasPendingAttendance:()=>Boolean(attendanceCommandInFlightRef.current||attendanceQueueRef.current?.hasPending()),
  });

  // Ponte de migração para comandos por agregado. O comando é criado dentro
  // da atualização funcional, portanto `expectedVersion` é verificado contra
  // a entidade realmente vigente — não contra um render antigo do componente.
  // Comandos críticos não passam mais pelo save por seções: o servidor lê a
  // versão autoritativa, valida a entidade e persiste a alteração com sua
  // chave idempotente. A corrente evita que dois cliques deste navegador
  // disputem a mesma versão da entidade entre si.
  const commandTailRef=useRef(Promise.resolve());
  const operationalInFlightRef=useRef(0);
  const dispatchOperationalCommand=useCallback((commandOrFactory,{isolateEquipmentFailure=false}={})=>{
    if(leavingSessionRef.current||currentUser?.id!==recoveryUserRef.current?.id)return Promise.resolve({ok:false,status:0,reason:"A conta da operação mudou. Confira com a conta original."});
    const executar=async()=>{
      if(leavingSessionRef.current||currentUser?.id!==recoveryUserRef.current?.id)return {ok:false,status:0,reason:"A conta da operação mudou. Confira com a conta original."};
      // Não misturamos um comando versionado com um snapshot local ainda não
      // confirmado. Se a fila não puder esvaziar, preservar a edição local é
      // mais seguro que executar o comando sobre uma base desconhecida.
      if(saveQueueRef.current?.hasPending()){
        const drained=await saveQueueRef.current.waitForIdle();
        if(!drained.ok||saveQueueRef.current?.hasPending()){
          if(isolateEquipmentFailure&&!leavingSessionRef.current&&currentUser?.id===recoveryUserRef.current?.id){
            await parkEquipmentFailure();
          }
          if(!isolateEquipmentFailure||saveQueueRef.current?.hasPending()){
            return {ok:false,state:drained.state,reason:drained.reason||"Há alterações locais aguardando sincronização. Use o indicador de salvamento para resolver a pendência e tente novamente."};
          }
        }
      }
      const atual=dataAtualRef.current||DEFAULT();
      const command=typeof commandOrFactory==="function"?await commandOrFactory(atual):commandOrFactory;
      if(leavingSessionRef.current||currentUser?.id!==recoveryUserRef.current?.id)return {ok:false,status:0,reason:"A conta da operação mudou. Confira com a conta original."};
      const resposta=await executarComandoOperacional(command);
      if(leavingSessionRef.current||currentUser?.id!==recoveryUserRef.current?.id)return {ok:false,status:0,code:"SESSION_CHANGED",reason:"A conta da operação mudou. Confira com a conta original."};
      if(!resposta?.ok){
        // Só entra na fila offline durável quando a falha é de conectividade
        // (status 0/429/5xx — mesmo critério de retryable do save-queue), não
        // quando o servidor rejeitou a regra de negócio (ex.: validação),
        // caso em que repetir offline só confundiria o usuário.
        const offlineSpec=OFFLINE_QUEUEABLE_COMMANDS[command?.type];
        const retryable=resposta?.code!=="SESSION_CHANGED"&&[0,429,500,502,503,504].includes(Number(resposta?.status||0));
        if(offlineSpec&&retryable&&campoOfflineStoreRef.current){
          const entityId=offlineSpec.entityId(command)||command.idempotencyKey;
          const queued=await campoOfflineStoreRef.current.enqueue({
            type:offlineSpec.offlineType,idempotencyKey:command.idempotencyKey,
            entityId,payload:command,
          });
          if(queued.ok){
            showToast("Sem conexão. O lançamento foi guardado neste dispositivo e será enviado ao reconectar.","error");
            return {ok:true,offlineQueued:true,data:atual};
          }
        }
        return {ok:false,status:resposta?.status,code:resposta?.code,reason:resposta?.reason||resposta?.error||"O servidor não confirmou o comando operacional."};
      }
      const recebeuPatch=resposta.sections&&typeof resposta.sections==="object";
      if(recebeuPatch){
        await update({
          __adotarServidorPatch:true,
          sections:resposta.sections,
          updatedAt:resposta.updatedAt,
        });
      }else{
        await update({__adotarServidor:true,data:resposta.data,updatedAt:resposta.updatedAt});
      }
      const confirmado=dataAtualRef.current||resposta.data||DEFAULT();
      return {
        ok:true,idempotent:!!resposta.idempotent,data:confirmado,
        ...(resposta.copied!=null?{copied:resposta.copied}:{}),
        ...(resposta.summary!=null?{summary:resposta.summary}:{}),
      };
    };
    operationalInFlightRef.current++;
    const pendente=commandTailRef.current.then(executar,executar).finally(()=>{operationalInFlightRef.current=Math.max(0,operationalInFlightRef.current-1);});
    commandTailRef.current=pendente.catch(()=>undefined);
    return pendente;
  },[update,showToast,currentUser?.id,parkEquipmentFailure]);

  // Ao reconectar, reenvia os comandos guardados offline (Fase 3 do roadmap
  // de arquitetura) reusando a mesma idempotencyKey gerada no momento do
  // salvamento — o servidor já deduplica por essa chave (ver `duplicate()` em
  // operational-commands.js), então repetir com segurança não exige lógica
  // nova aqui.
  useEffect(()=>{
    const retomarOffline=async()=>{
      const store=campoOfflineStoreRef.current;
      if(!store)return;
      let pendentes=[];
      try{pendentes=await store.list();}catch{return;}
      const aguardando=pendentes.filter(item=>item.status==="pendente");
      if(!aguardando.length)return;
      let sincronizados=0;
      for(const operacao of aguardando){
        const resultado=await dispatchOperationalCommand(()=>operacao.payload);
        // offlineQueued significa que dispatchOperationalCommand tentou de
        // novo, falhou por conectividade e reenfileirou (idempotente) — ainda
        // não chegou no servidor. Marcar como resolvido aqui apagaria a
        // pendência de um dado que continua só neste dispositivo.
        if(resultado?.offlineQueued)continue;
        await store.resolve({
          idempotencyKey:operacao.idempotencyKey,
          ok:!!resultado?.ok,
          error:resultado?.ok?"":(resultado?.reason||"Falha ao sincronizar."),
        });
        if(resultado?.ok)sincronizados+=1;
      }
      if(sincronizados>0){
        showToast(`${contar(sincronizados,"lançamento","lançamentos")} offline sincronizado(s).`);
      }
    };
    window.addEventListener("online",retomarOffline);
    retomarOffline();
    return()=>window.removeEventListener("online",retomarOffline);
  },[dispatchOperationalCommand,showToast]);

  const executeAttendanceCommand=useCallback(async command=>{
      // Achado de 25/08/2026: ESTE guard (esperar saveQueueRef esvaziar antes
      // de registrar ponto) é herança de antes da Fase 1.5 (ver
      // server/domain-row-routing.js), quando Ponto ainda disputava a MESMA
      // linha/versão que o resto do cadastro. Hoje o servidor sempre relê a
      // linha de Ponto (e a linha por obra) do zero, sob lock, dentro de
      // executarComandoPontoBloqueado - nunca usa o snapshot local do
      // navegador para validar ou gravar um comando de ponto. E a
      // reconciliação otimista de `update()` (reconcileOptimisticSnapshot)
      // já preserva o `attendance` mais recente via `ultimoDataRef`
      // independente do estado da fila. Ou seja: um conflito de gravação
      // travado em outro domínio (ex.: dois navegadores editando um
      // fornecedor) não tem mais nenhuma razão técnica para bloquear o
      // registro de ponto - e a fila geral pode ficar presa em CONFLICT
      // (por design, só sai com resolução explícita do usuário - ver
      // save-queue.test.js) por tempo indefinido, travando o Ponto junto sem
      // necessidade. Reproduzido no achado de produção de 25/08/2026: o
      // banner fixo "Há alterações locais ainda não confirmadas..." impedia
      // bater ponto mesmo sem nenhuma edição pendente do próprio Ponto.
      attendanceCommandInFlightRef.current+=1;
      // O indicador de salvamento do cabeçalho (`estadoSalvar`) é compartilhado
      // com a fila geral (saveQueueRef). Se ela estiver presa em CONFLICT/
      // FAILED/OFFLINE - um problema real, em outro domínio, que só sai com
      // ação do usuário -, um registro de ponto bem-sucedido não deve
      // mascarar esse indicador de volta para SAVING/IDLE: o banner de
      // conflito (`conflito`, mais abaixo) continua visível de qualquer
      // forma, mas o pilulazinho do cabeçalho ficaria enganosamente "ok".
      const estadoGeralBloqueado=()=>[
        SAVE_QUEUE_STATE.CONFLICT,SAVE_QUEUE_STATE.FAILED,SAVE_QUEUE_STATE.OFFLINE,
      ].includes(saveQueueRef.current?.getState());
      const refletirEstadoPonto=estado=>{if(!estadoGeralBloqueado())setEstadoSalvar(estado);};
      refletirEstadoPonto(SAVE_QUEUE_STATE.SAVING);
      try{
        let resposta=null;
        for(let attempt=0;attempt<=3;attempt+=1){
          resposta=await executarComandoPonto(command);
          if(resposta?.ok)break;
          const retryable=[0,429,500,502,503,504].includes(Number(resposta?.status||0));
          if(!retryable||attempt===3)break;
          const serverDelay=Number(resposta?.status||0)===429
            ?Math.max(0,Number(resposta?.retryAfter||resposta?.retry_after_seconds||0)*1000)
            :0;
          await new Promise(resolve=>window.setTimeout(resolve,Math.max(1500*(attempt+1),serverDelay)));
        }
        if(!resposta?.ok){
          refletirEstadoPonto(SAVE_QUEUE_STATE.FAILED);
          return {
            ok:false,status:Number(resposta?.status||0),code:resposta?.code||"",
            reason:resposta?.error||"O servidor não confirmou o registro de ponto.",
          };
        }
        const atual=normalizeData(applyAttendanceServerResult(dataAtualRef.current||DEFAULT(),resposta.result));
        const base=normalizeData(applyAttendanceServerResult(baseServidorRef.current||DEFAULT(),resposta.result));
        adoptServerVersion(resposta.updatedAt);
        baseServidorRef.current=base;
        ultimoDataRef.current=atual;
        dataAtualRef.current=atual;
        setData(atual);
        setUltimaSync(new Date());
        refletirEstadoPonto(SAVE_QUEUE_STATE.IDLE);
        return {ok:true,idempotent:!!resposta.idempotent,result:resposta.result,data:atual};
      }catch(error){
        console.error("attendance-command",error);
        refletirEstadoPonto(SAVE_QUEUE_STATE.FAILED);
        return {ok:false,status:0,reason:"O servidor não confirmou o registro de ponto."};
      }finally{
        attendanceCommandInFlightRef.current=Math.max(0,attendanceCommandInFlightRef.current-1);
      }
  },[]);

  const dispatchAttendanceCommand=useCallback(commandOrFactory=>{
    const command=typeof commandOrFactory==="function"
      ?commandOrFactory(dataAtualRef.current||DEFAULT())
      :commandOrFactory;
    if(!attendanceQueueRef.current){
      attendanceQueueRef.current=createAttendanceCommandQueue({
        execute:executeAttendanceCommand,
        createOperationId:pointOperationId,
      });
    }
    return attendanceQueueRef.current.enqueue(command);
  },[executeAttendanceCommand]);

  // Mesmo motivo do cleanup de saveQueueRef acima: zera a ref para que a
  // fila seja recriada após destroy, em vez de ficar permanentemente
  // destruída (visível na montagem dupla do StrictMode em desenvolvimento).
  useEffect(()=>()=>{attendanceQueueRef.current?.destroy?.();attendanceQueueRef.current=null;},[]);

  useEffect(() => {
    if (!data || approvalHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const requestId = params.get("approve_unlock");
    if (!requestId) return;
    approvalHandledRef.current = true;

    const req = (data.unlockRequests||[]).find(r => r.id === requestId);
    if (!req) {
      showToast("Solicitação de permissão não encontrada.", "error");
      window.history.replaceState({}, "", window.location.pathname + window.location.hash);
      return;
    }

    if (req.status === "approved" && req.validUntil && new Date(req.validUntil) > new Date()) {
      showToast("Essa permissão já está aprovada e vigente.");
      window.history.replaceState({}, "", window.location.pathname + window.location.hash);
      return;
    }

    const ok = window.confirm(`Aprovar alteração do ponto por 30 minutos?\n\nObra: ${req.obraName}\nData: ${fmtDateFull(req.date)}\nTrabalhador: ${req.employeeName || "Todos / obra"}`);
    if (!ok) {
      window.history.replaceState({}, "", window.location.pathname + window.location.hash);
      return;
    }

    (async()=>{
      const result=await dispatchAttendanceCommand({
        action:"attendance-unlock-approve",
        operationId:pointOperationId(),
        requestId,
      });
      showToast(
        result?.ok?"Permissão aprovada por 30 minutos.":result?.reason||"A permissão não foi aprovada pelo servidor.",
        result?.ok?"success":"error",
      );
      window.history.replaceState({}, "", window.location.pathname + window.location.hash);
    })();
  }, [data, showToast, dispatchAttendanceCommand]);

  // Índice de busca global: tudo que a pessoa pode querer achar por nome ou
  // número, com a aba de destino. Só monta quando há dados e usuário logado.
  const indiceBusca = useMemo(() => buildGlobalSearchIndex(data, TAB_META), [data]);

  // Obras ativas para o submenu de Engenharia - acesso direto à obra sem
  // passar pela lista em "Obras". Respeita a mesma restrição de obra única
  // que o usuário já tem no resto do sistema.
  const obrasMenuEngenharia = useMemo(() => (data?.obras||[])
    .filter(o => o.status==="active" && (!currentUser?.obraId || o.id===currentUser.obraId))
    .sort((a,b)=>a.name.localeCompare(b.name)),
    [data?.obras, currentUser?.obraId]);
  // Usuário vinculado a uma obra: o topo mostra só o nome dela, sem escolha. O
  // carimbo vazio levaria as telas com "Todas as obras" para fora da obra dele,
  // e o de outra pessoa (tablet compartilhado, "Trocar de usuário") mostraria
  // outra obra. Ao entrar, o carimbo passa a ser a obra do usuário; uma escolha
  // dele depois (inclusive "Todas") vale. Layout effect: roda antes dos efeitos
  // das telas filhas.
  const carimboIniciado=useRef("");
  useLayoutEffect(()=>{
    const propria=currentUser?.obraId||"";
    if(!propria||carimboIniciado.current===propria||!obrasMenuEngenharia.some(o=>o.id===propria))return;
    carimboIniciado.current=propria;
    setWorkContextObra(propria);
  },[currentUser?.obraId,obrasMenuEngenharia]);

  const hasSubTabs   = activeGroup?.tabs.length > 1 ||
    (activeGroup?.id==="eng_grp" && obrasMenuEngenharia.length>0);

  // Layout responsivo
  const { isDesktop, pick } = useBreakpoint();
  const operationalWorkspace=tab!=="tv";
  const [sidebarWidth, setSidebarWidth] = useSidebarWidth();
  const [sidebarResizing, setSidebarResizing] = useState(false);
  const SIDEBAR_W = sidebarCompacta ? 68 : sidebarWidth;
  // No desktop a navegação vira sidebar → não há barra inferior ocupando espaço
  const navHeight  = isDesktop ? 0 : (hasSubTabs&&!operationalWorkspace ? 132 : 80);
  // Em monitor ultrawide (21:9, 34"), esticar o conteúdo até a borda deixa a
  // linha de texto longa demais e os cards deformados. O teto de 1440px mantém
  // a leitura confortável e centraliza o conteúdo, sem deixar a tela "vazia":
  // as grades já usam 4 colunas nesse tamanho.
  const maxConteudo = "100%";

  // Alerta rápido: ponto pendente hoje?
  const pontoPending = data
    ? getObraAttendanceSummary(data, today()).some(o => o.hasTeam && !o.completed)
    : false;
  const syncStatus = {
    [SAVE_QUEUE_STATE.IDLE]:{
      label:recoveryAvailable?"Edição protegida pendente":ultimaSync?`Salvo às ${ultimaSync.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`:"Dados sincronizados",
      color:recoveryAvailable?C.orange:C.green,
    },
    [SAVE_QUEUE_STATE.SAVING]:{label:"Salvando alterações...",color:C.yellowD},
    [SAVE_QUEUE_STATE.RETRY_SCHEDULED]:{label:"Tentando salvar novamente...",color:C.orange},
    [SAVE_QUEUE_STATE.OFFLINE]:{label:"Sem conexão · não salvo",color:C.orange},
    [SAVE_QUEUE_STATE.CONFLICT]:{label:"Conflito de salvamento",color:C.red},
    [SAVE_QUEUE_STATE.FAILED]:{label:"Alterações ainda não salvas",color:C.red},
  }[estadoSalvar]||{label:"Verificando salvamento...",color:C.muted};

  // Alerta: terceiros a pagar esta sexta?
  const tercPending = data ? (() => {
    const fri = getFridayOfWeek(0);
    const { start: ws } = getWeekRange(fri);
    return (data.terceirizados||[]).filter(t=>t.active!==false).some(
      t => !(data.pagsTerceiros||[]).some(p=>p.tercId===t.id&&p.date>=ws&&p.date<=fri)
    );
  })() : false;
  const compraPending=data?(data.solicitacoesCompra||[]).some(s=>s.status==="enviada"&&(!currentUser?.obraId||s.obraId===currentUser.obraId)):false;
  const aprovacaoPendente = data ? (data.instanciasAprovacao||[]).some(i =>
    i?.status==="em_andamento" && i.snapshotPolitica && i.snapshotPolitica.etapas.some((etapa,idx) => {
      const resultado = i.resultadosEtapas?.[idx];
      return resultado?.status==="em_andamento" && (resultado.aprovadoresElegiveis||[]).some(u=>u.id===currentUser?.id);
    })
  ) : false;
  const comercialPending=data?(()=>{
    const com=data.comercial||{},now=Date.now();
    const lead=(com.leads||[]).some(l=>!["perdido","arquivado","transferido"].includes(l.etapa)&&(!l.responsavelId||!l.proximaAtividadeEm));
    const tarefa=(com.atividades||[]).some(a=>a.status!=="concluida"&&a.dataHora&&new Date(a.dataHora).getTime()<now);
    const reuniao=(com.reunioes||[]).some(r=>r.status==="agendada"&&r.dataHora&&new Date(r.dataHora).getTime()<now);
    const contrato=(com.contratos||[]).some(k=>["enviado","aguardando_assinatura"].includes(k.status)||(k.assinadoEm&&!k.entradaPaga));
    return lead||tarefa||reuniao||contrato;
  })():false;

  // Badges por grupo
  const groupBadge = {
    eng_grp: null,
    rh_grp: (allowedTabs.includes("ponto")&&pontoPending)||(allowedTabs.includes("terc")&&tercPending) ? "!" : null,
    fin_grp:   null,
    compras_grp: compraPending ? "!" : null,
    com_grp: comercialPending ? "!" : null,
    equip_grp: null,
    painel:    aprovacaoPendente ? "!" : null,
    admin_grp: null,
  };

  // Pendência na aba exata que a causa - o ponto e os terceirizados.
  const tabBadge = {
    ponto: pontoPending || null,
    terc:  tercPending || null,
    cmp:   compraPending || null,
    com_dash: comercialPending || null,
    aprov_pend: aprovacaoPendente || null,
  };

  // Sair e trocar usuário agora fazem a mesma coisa por baixo: limpam o PIN da
  // memória e voltam pro login. Não existe mais uma "sessão do Supabase" por
  // cima - o PIN É a sessão.
  const prepararTrocaDeConta=()=>{
    if(saveQueueRef.current?.getState()===SAVE_QUEUE_STATE.SAVING||isProtectingEdits()||operationalInFlightRef.current||attendanceCommandInFlightRef.current||attendanceQueueRef.current?.hasPending()){
      showToast("Aguarde a conclusão do envio antes de trocar de conta.","error");return false;
    }
    if(hasMemoryEdits()||(saveQueueRef.current?.getFailure()?.local&&saveQueueRef.current.hasPending())){
      abrirRecuperacao();showToast("Proteja ou descarte a edição da memória antes de sair.","error");return false;
    }
    leavingSessionRef.current=true;
    resetSaveSession();
    attendanceQueueRef.current?.destroy();attendanceQueueRef.current=null;
    return true;
  };
  const podeTrocarContexto=()=>{
    if(hasWorkspaceEditor()||document.querySelector('.arcd-modal-panel,[role="dialog"]')||saveQueueRef.current?.hasPending()||isProtectingEdits()||hasMemoryEdits()||operationalInFlightRef.current||attendanceCommandInFlightRef.current||attendanceQueueRef.current?.hasPending()||recoveryAvailable){
      showToast('Conclua a edição e resolva os envios pendentes antes de continuar.','error');return false;
    }
    return true;
  };
  const trocarContexto=async (request,apply)=>{
    if(switchingCompany||!podeTrocarContexto())return;
    setSwitchingCompany(true);leavingSessionRef.current=true;
    try{
      const result=await request();
      if(!result.ok){leavingSessionRef.current=false;showToast(result.error,'error');return;}
      saveQueueRef.current?.destroy();attendanceQueueRef.current?.destroy();
      campoOfflineStoreRef.current?.close();
      apply(result);
    }finally{setSwitchingCompany(false);}
  };
  const escolherEmpresa=companyId=>{
    if(companyId===activeCompany()||currentUser?.role!=='admin'||!currentUser.companyIsolationEnabled)return;
    return trocarContexto(async()=>{
      await encerrarPresenca();
      return trocarEmpresa(companyId);
    },()=>onCompanyChanged(companyId));
  };
  const trocarPerfil=()=>trocarContexto(
    ()=>trocarPerfilOperacional(currentUser.role==="financeiro"?"compras":"financeiro"),onProfileChanged
  );
  const sairDoSistema = async () => {
    if (!window.confirm("Sair do sistema?")) return;
    if(!prepararTrocaDeConta())return;
    await encerrarPresenca();
    await encerrarSessao();
    onSessionEnded();
  };

  // Tablet compartilhado na obra: troca quem opera, sem a pergunta de confirmação.
  const trocarDeUsuario = async () => {
    if(!prepararTrocaDeConta())return;
    await encerrarPresenca();
    await encerrarSessao();
    onSessionEnded();
  };

  return (
    <SaveRecoveryContext.Provider value={recoveryContext}>
      <style>{G}</style>
      <div className="arcd-app-shell" data-tab={tab} style={{
        minHeight:"100vh", background:"transparent", color:"var(--arcd-text-primary)",
        paddingBottom: isDesktop ? "var(--arcd-space-2)" : `calc(${navHeight + 8}px + env(safe-area-inset-bottom))`,
        paddingLeft: isDesktop ? SIDEBAR_W : 0,   // abre espaço p/ a sidebar
        transition: sidebarResizing ? "none" : "padding-left .18s ease",
      }}>
        {!switchingCompany&&<a className="no-print arcd-skip-link" href="#arcd-main-content" onClick={event=>{
          event.preventDefault();
          document.getElementById("arcd-main-content")?.focus();
        }}>{UI_TEXT.navigation.skipToContent}</a>}

        {isDesktop && (
          <DesktopSidebar
            SIDEBAR_W={SIDEBAR_W} sidebarResizing={sidebarResizing}
            sidebarCompacta={sidebarCompacta} setSidebarCompacta={setSidebarCompacta}
            setBuscaAberta={setBuscaAberta} visibleGroups={visibleGroups}
            gruposAbertos={gruposAbertos} groupBadge={groupBadge} activeGroup={activeGroup}
            setGruposAbertos={setGruposAbertos} toggleGrupo={toggleGrupo}
            tab={tab} tabBadge={tabBadge} irPara={irPara}
            obrasMenuEngenharia={obrasMenuEngenharia} obraAberta={obraAberta}
            currentUser={currentUser} trocarDeUsuario={trocarDeUsuario} sairDoSistema={sairDoSistema}
            sidebarWidth={sidebarWidth} setSidebarWidth={setSidebarWidth} setSidebarResizing={setSidebarResizing}
          />
        )}

        {/*  HEADER  */}
        {/* A navegação acompanha a página; somente um conflito de salvamento
            mantém o aviso visível até a resolução. */}
        <div className="app-header-region" style={{ position:conflito?"sticky":"relative", top:conflito?0:undefined, zIndex:50 }}>
        <header className="no-print arcd-topbar" style={{
          background:"var(--arcd-surface-card)",
          borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`,
          boxShadow:"none",
        }}>
          <div className="app-header-inner" style={{ maxWidth:maxConteudo, margin:"0 auto", padding: isDesktop ? "var(--arcd-space-3) var(--arcd-space-5)" : "var(--arcd-space-2) var(--arcd-space-3)", display:"flex", justifyContent:"space-between", alignItems:"center", gap:"var(--arcd-space-2)" }}>
            <div className="app-header-context" style={{ display:"flex", alignItems:"center", gap:"var(--arcd-space-3)" }}>
              {/* No desktop a marca vive na sidebar - repetir aqui é ruído */}
              {!isDesktop && <BrandMark compact/>}
              {/* Breadcrumb */}
              {(isDesktop||!operationalWorkspace)&&<div className="app-breadcrumb" style={{ display:"flex", alignItems:"center", gap:"var(--arcd-space-1)" }}>
                <span style={{ fontSize:"var(--arcd-type-label)", color:activeGroup?.color, fontWeight:600, textTransform:"uppercase", letterSpacing:.8 }}>
                  {activeGroup?.label}
                </span>
                {hasSubTabs && (
                  <>
                    <span aria-hidden="true" style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)" }}>›</span>
                    <span style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)", fontWeight:600 }}>
                      {TAB_META[tab]?.label}
                    </span>
                  </>
                )}
              </div>}
              {currentUser.companyIsolationEnabled&&<CompanySelector companyId={activeCompany()} canSwitch={currentUser.role==='admin'} busy={switchingCompany} onChange={escolherEmpresa}/>}
              {currentUser.financeAccess===true&&<StandardButton variant="secondary" size="sm" onClick={trocarPerfil} disabled={switchingCompany}>
                {currentUser.role==="financeiro"?"Voltar a Compras":"Entrar em Financeiro"}
              </StandardButton>}
              <WorkContextStamp obras={obrasMenuEngenharia} todasObras={data?.obras||[]}/>
            </div>

            {/* Usuário logado + ponto rápido */}
            <div className="app-header-actions" style={{ display:"flex", alignItems:"center", gap:"var(--arcd-header-actions-gap,8px)" }}>
              <ThemeMenu />
              <HelpButton pageId={tab} allowedTabs={allowedTabs}/>
              <div className="app-header-chat-slot" data-chat-launcher-slot/>
              <div
                className="app-save-status"
                data-testid="save-status"
                data-state={estadoSalvar}
                role="status"
                aria-live="polite"
                title={syncStatus.label}
                style={{"--save-status-color":syncStatus.color}}
              >
                <span aria-hidden="true" className="app-save-status-dot"/>
                <span className="app-save-status-label">{syncStatus.label}</span>
              </div>
              {/* Badge do usuário - no desktop já aparece no rodapé da sidebar */}
              <div className="app-user-badge" style={{ display: isDesktop ? "none" : "flex", alignItems:"center", gap:"var(--arcd-space-1)", padding:"var(--arcd-space-1) var(--arcd-space-2)", background:"var(--arcd-surface-card)", borderRadius:"var(--arcd-box-radius)", border:`var(--arcd-border-width) solid var(--arcd-border-default)` }}>
                <div style={{ width:7, height:7, borderRadius:"var(--arcd-radius-pill)", background:ROLES.find(r=>r.v===currentUser?.role)?.color||C.yellow, flexShrink:0 }}/>
                <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:600, color:"var(--arcd-text-primary)", maxWidth:80, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{currentUser?.nome}</p>
                <button onClick={sairDoSistema} style={{
                  background:"transparent", border:0, color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-control)",
                  cursor:"pointer", lineHeight:1, padding:"0 var(--arcd-space-half)",
                }} title="Sair">x</button>
              </div>

              {/* Ponto rápido */}
              {allowedTabs.includes("ponto") && (
                <Button variant="secondary"
                  className="app-quick-point"
                  aria-label="Abrir Ponto"
                  aria-current={tab==="ponto"?"page":undefined}
                  onClick={() => setTab("ponto")}
                >
                  <Ic n="clock" s={13}/> <span className="app-quick-label">Ponto</span>
                  {pontoPending && tab!=="ponto" && (
                    <span style={{ position:"absolute", top:-4, right:-4, width:9, height:9, background:C.red, borderRadius:"var(--arcd-radius-pill)", border:`2px solid ${C.bg}` }}/>
                  )}
                </Button>
              )}
            </div>
            {!isDesktop&&operationalWorkspace&&<div className="workspace-mobile-navigation">
              <SelectControl key={activeGroup?.id} className="workspace-module-select" aria-label={activeGroup?`Telas de ${activeGroup.label}`:"Telas disponíveis"} value={tab==="obras"&&obrasMenuEngenharia.some(obra=>obra.id===obraAberta)?`obra:${obraAberta}`:tab} onChange={event=>event.target.value.startsWith("obra:")?irPara("obras",event.target.value.slice(5)):irPara(event.target.value)}>
                {activeGroup?.tabs.map(id=><option key={id} value={id}>{TAB_META[id]?.label||id}</option>)}
                {activeGroup?.id==="eng_grp"&&obrasMenuEngenharia.length>0&&<optgroup label="Obras ativas">{obrasMenuEngenharia.map(obra=><option key={obra.id} value={`obra:${obra.id}`}>{obra.name}</option>)}</optgroup>}
              </SelectControl>
            </div>}
          </div>
        </header>

        {/*  CONTEÚDO  */}
        </div>

        <main id="arcd-main-content" tabIndex={-1} inert={switchingCompany?"":undefined} className="arcd-main" data-workspace={operationalWorkspace?tab:undefined} style={{ maxWidth:maxConteudo, margin:"0 auto", padding: isDesktop ? "var(--arcd-space-6) var(--arcd-space-6)" : "var(--arcd-space-3)" }}>
          {data.localCompanySimulation?.enabled&&<ScopeNote title="Simulação local">Empresa {data.localCompanySimulation.companyId.toUpperCase()}. Pastas e fotos usam cópias privadas. Somente a limpeza de conciliação desta cópia pode ser gravada; os demais envios e as conexões com a nuvem estão bloqueados.</ScopeNote>}
          {conflito&&<Alert variant="warning" className="mb-3"><AlertDescription>
            <strong>Conflito de salvamento.</strong> Outra pessoa salvou alterações. Confira antes de reaplicar: sua versão pode substituir edições do mesmo registro. Mantenha esta aba aberta até resolver.
            <div className="flex flex-wrap gap-2 mt-2"><StandardButton onClick={abrirRecuperacao}>Reaplicar minhas alterações</StandardButton><StandardButton variant="outline" onClick={descartarMinhaVersao}>Descartar e recarregar</StandardButton></div>
          </AlertDescription></Alert>}
          <SaveRecovery key={`save-recovery:${currentUser.id}`} {...recoveryProps} pageId={tab} onUser={setCurrentUser}/>
          {edicaoRecusada&&<Alert variant="destructive" data-testid="save-rejected" className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <AlertDescription><b>Alteração não salva e desfeita</b> às {edicaoRecusada.em.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}: {edicaoRecusada.motivo}{edicaoRecusada.secoes.length?` (${edicaoRecusada.secoes.slice(0,4).join(", ")}${edicaoRecusada.secoes.length>4?"…":""})`:""}. A tela voltou ao último estado confirmado.</AlertDescription>
            <Btn v="ghost" size="sm" onClick={()=>setEdicaoRecusada(null)}>Entendi</Btn>
          </Alert>}
          {tab!=="projetos"&&allowedTabs.includes("projetos")&&(data.engineeringProjects||[]).some(project=>(project.sessions||[]).some(session=>session.userId===currentUser.id&&!session.endedAt))&&<Suspense fallback={null}><ProjectTimerStatus projects={data.engineeringProjects} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} onOpen={()=>setTab("projetos")} /></Suspense>}
          <WorkflowContext.Provider value={{navigate:navigateWorkflow,intent:workflowIntent,scopes:workflowScopes,rememberScope:rememberWorkflowScope,views:workflowViews.current,goBack:returnWorkflow,returnTo:workflowTrail.length?{label:`Voltar a ${workflowTrail.at(-1).obraId?(data.obras||[]).find(o=>o.id===workflowTrail.at(-1).obraId)?.name||"Obra":TAB_META[workflowTrail.at(-1).tabId]?.label||"tela anterior"}`}:null}}>
          <PendingOperations key={`pending-operations:${currentUser.id}`} user={currentUser} data={data} dispatch={dispatchOperationalCommand}/>
          <WorkflowReturn/>

          {tab === "home"   && (["engenheiro","engenheiro_auditor"].includes(currentUser?.role)
            ? <DashboardEngenheiro data={data} update={update} showToast={showToast} onTab={irPara} ultimaSync={ultimaSync} currentUser={currentUser} saveState={estadoSalvar}/>
            : <Dashboard data={data} update={update} showToast={showToast} onTab={irPara} onAbrirObra={obraId=>irPara("obras",obraId)} ultimaSync={ultimaSync} currentUser={currentUser}
                              onBuscar={()=>setBuscaAberta(true)} onAtualizar={descartarMinhaVersao} saveState={estadoSalvar} />)}
          {tab === "tv" && <PainelTV data={data} ultimaSync={ultimaSync} onAtualizar={atualizarPainelTV} allowedTabs={allowedTabs}/>}
          {tab === "chat" && <Comunicacao data={data} currentUser={currentUser} showToast={showToast}/>}
          {tab === "admin_central" && <Suspense fallback={<LoadingState label="central do administrador"/>}><CentralAdministrador data={data} update={update} showToast={showToast} currentUser={currentUser}/></Suspense>}
          {tab === "aprov_pend" && <Suspense fallback={<LoadingState label="aprovações"/>}><AprovacoesPendentesView data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/></Suspense>}
          {tab.startsWith("com_") && <Suspense fallback={<LoadingState label="comercial"/>}><Comercial data={data} update={update} dispatchCommand={dispatchOperationalCommand} showToast={showToast} currentUser={currentUser} view={tab} onTab={irPara} /></Suspense>}
          {tab === "obras"  && (obraAberta
            ? <ObraDetalhe data={data} obraId={obraAberta} update={update} showToast={showToast}
                           currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}
                           dispatchAttendanceCommand={dispatchAttendanceCommand}
                           onVoltar={() => setObraAberta("")}
                           onEditarObra={()=>{sessionContext.setItem("arcd_editar_obra",obraAberta);setObraAberta("");}}
                           onTab={irPara} />
            : <Obras       data={data} update={update} showToast={showToast} dispatchCommand={dispatchOperationalCommand}
                           currentUser={currentUser} onAbrirObra={setObraAberta} />)}
          {tab === "orc"    && <Suspense fallback={<LoadingState label="orçamento"/>}><Orcamento   data={data} update={update} showToast={showToast} currentUser={currentUser} /></Suspense>}
          {tab === "projetos" && <Suspense fallback={<LoadingState label="projetos"/>}><ProjetosEngenharia data={data} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} showToast={showToast} onRefresh={async()=>{const fresh=await loadDataWithMeta();if(!fresh?.data)throw new Error("Falha ao atualizar projetos.");await update({__adotarServidorPatch:true,sections:{engineeringProjects:fresh.data.engineeringProjects||[]},updatedAt:fresh.updatedAt});}} /></Suspense>}
          {tab === "arquivos" && <Suspense fallback={<LoadingState label="arquivos"/>}><ArquivosObra data={data} initialWorkId={obraAberta} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} onRefresh={async()=>{const fresh=await loadDataWithMeta();if(!fresh?.data)throw new Error("Falha ao atualizar arquivos.");await update({__adotarServidorPatch:true,sections:{workFileCabinets:fresh.data.workFileCabinets||[]},updatedAt:fresh.updatedAt});}} /></Suspense>}
          {tab === "plan"   && <Suspense fallback={<LoadingState label="planejamento"/>}><Planejamento data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} /></Suspense>}
          {tab === "plan_suprimentos" && <Suspense fallback={<LoadingState label="suprimentos"/>}><LazyMarcosCurvaASuprimentos data={data} update={update} showToast={showToast} currentUser={currentUser} /></Suspense>}
          {tab === "rdo"    && <Suspense fallback={<LoadingState label="diário de obra"/>}><DiarioObra data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} /></Suspense>}
          {tab === "conferencia" && <Suspense fallback={<LoadingState label="conferência"/>}><Conferencia data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} /></Suspense>}
          {tab === "med"    && <MedicaoEvolucao data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} onAbrirPlanejamento={()=>irPara("plan")}/>}
          {tab === "obsoletos" && <Obsoletos    data={data} update={update} showToast={showToast} onTab={irPara} dispatchCommand={dispatchOperationalCommand} />}
          {tab === "equipe" && <Suspense fallback={<LoadingState label="equipe"/>}><EquipeView data={data} update={update} showToast={showToast} dispatchCommand={dispatchOperationalCommand} currentUser={currentUser} onTab={irPara} /></Suspense>}
          {tab === "terc"   && <Suspense fallback={<LoadingState label="terceiros"/>}><Terceiros data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} /></Suspense>}
          {tab === "ponto"  && <Ponto       data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchOperationalCommand} onTab={irPara}/>}
          {tab === "equipe_obras" && <EquipeObras key={`team-works:${currentUser?.id}`} onTab={irPara} allowedTabs={allowedTabs}/>}
          {tab === "ponto_geral" && <PontoGeral data={data} update={update} showToast={showToast} currentUser={currentUser} onTab={irPara} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchOperationalCommand}/>}
          {tab === "ponto_app" && <PontoEletronico data={data} showToast={showToast} currentUser={currentUser} dispatchAttendanceCommand={dispatchAttendanceCommand} onTab={irPara}/>}
          {tab === "folha"  && <Suspense fallback={<LoadingState label="folha"/>}><Folha       data={data} showToast={showToast} onTab={irPara} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} /></Suspense>}
          {tab === "resc"   && <Suspense fallback={<LoadingState label="rescisão"/>}><RescisaoView data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} /></Suspense>}
          {tab === "rh_indic" && <Suspense fallback={<LoadingState label="indicadores"/>}><IndicadoresView data={data} currentUser={currentUser} /></Suspense>}
          {tab === "dre_emp"  && <DREEmpresa onOpenWork={allowedTabs.includes("obras")?obraId=>irPara("obras",obraId):undefined} data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} />}
          {tab === "dre"      && <DRE          data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} />}
          {tab === "fin"      && <Financeiro onOpenWork={allowedTabs.includes("obras")?obraId=>irPara("obras",obraId):undefined} data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} />}
          {tab === "conc"     && <Suspense fallback={<LoadingState label="conciliação"/>}><Conciliacao  data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/></Suspense>}
          {tab === "est"      && <Suspense fallback={<LoadingState label="estoque"/>}><Estoque data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/></Suspense>}
          {tab === "equip"    && <Suspense fallback={<LoadingState label="equipamentos"/>}><Equipamentos data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/></Suspense>}
          {tab === "equip_fin"&& <Suspense fallback={<LoadingState label="equipamentos"/>}><Equipamentos data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} contexto="financeiro"/></Suspense>}
          {tab === "patrimonio"&& <Suspense fallback={<LoadingState label="patrimônio"/>}><PatrimonioEmpresa data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/></Suspense>}
          {tab === "licenca"  && <Suspense fallback={<LoadingState label="licenciamento"/>}><Licenciamento data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/></Suspense>}
          {tab === "cmp"      && <Suspense fallback={<LoadingState label="compras"/>}><Compras      data={data} update={update} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/></Suspense>}
          {tab === "fornecedores" && <RankingFornecedores data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/>}
          {tab === "suprimentos" && <CotacoesMaterial data={data} update={update} showToast={showToast} onTab={irPara} currentUser={currentUser}/>}
          {tab === "cad"      && <Cadastros    data={data} update={update} showToast={showToast} onTab={irPara} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/>}
          {tab === "medicoes" && <Suspense fallback={<LoadingState label="medições"/>}><MedicoesView data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand} /></Suspense>}
          {tab === "caixa" && <CaixaObra data={data} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchOperationalCommand}/>}
          {tab === "relat"    && <Relatorios   data={data} showToast={showToast} currentUser={currentUser} />}
          {tab === "ia"     && <AgenteIA    data={data} showToast={showToast} onTab={irPara} />}
          {tab === "ia_config" && <ConfiguracaoIA showToast={showToast}/>}
          {tab === "config" && <Config      data={data} update={update} showToast={showToast} currentUser={currentUser} onLogout={sairDoSistema} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchOperationalCommand} />}
          {["dre_emp","conc"].includes(tab)&&<DreReconciliationManager data={data} update={update} currentUser={currentUser}/>}
          </WorkflowContext.Provider>
        </main>

        {/*  NAV INFERIOR - só celular/tablet (no desktop é sidebar)  */}
        {!isDesktop && (
        <nav className="no-print arcd-mobile-nav" style={{
          position:"fixed", bottom:0, left:0, right:0, zIndex:80,
          background:"color-mix(in srgb, var(--arcd-surface-elevated) 98%, transparent)", backdropFilter:"blur(20px)",
          borderTop:`var(--arcd-border-width) solid var(--arcd-border-default)`,
          boxShadow:"none",
        }}>
          <div style={{ maxWidth:maxConteudo, margin:"0 auto" }}>

            {/* Sub-tabs (só aparece quando grupo tem >1 aba) */}
            {hasSubTabs&&!operationalWorkspace && (
              <div className="mobile-subnav" style={{
                display:"flex", gap:"var(--arcd-space-1)", overflowX:"auto", padding:"var(--arcd-space-2) var(--arcd-space-3) var(--arcd-space-1)",
                borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)55`,
                scrollbarWidth:"none",
              }}>
                {activeGroup?.tabs.map(tabId => {
                  const meta = TAB_META[tabId];
                  const isActive = tab === tabId;
                  return (
                    <button key={tabId} data-active={isActive} onClick={() => irPara(tabId)} style={{
                      flexShrink:0,
                      background: isActive ? `${activeGroup.color}22` : "transparent",
                      color: isActive ? activeGroup.color : "var(--arcd-text-secondary)",
                      border: `1.5px solid ${isActive ? activeGroup.color : C.line}`,
                      borderRadius:"var(--arcd-radius-pill)", padding:"var(--arcd-space-1) var(--arcd-space-3)",
                      fontFamily:"var(--arcd-font-sans)", fontWeight:600, fontSize:"var(--arcd-type-control)",
                      letterSpacing:.5, cursor:"pointer", whiteSpace:"nowrap",
                      display:"flex", alignItems:"center", gap:"var(--arcd-space-1)",
                      transition:"all .15s ease",
                      "--ic-color": isActive ? activeGroup.color : C.muted,
                    }}>
                      <Ic n={meta.icon} s={12}/>
                      {meta.label}
                      {isActive && <span style={{ width:5, height:5, background:activeGroup.color, borderRadius:"var(--arcd-radius-pill)", flexShrink:0 }}/>}
                    </button>
                  );
                })}
                {activeGroup?.id==="eng_grp" && obrasMenuEngenharia.map(obra => {
                  const isActive = tab==="obras" && obraAberta===obra.id;
                  return (
                    <button key={obra.id} data-active={isActive} onClick={() => irPara("obras", obra.id)} style={{
                      flexShrink:0,
                      background: isActive ? `${activeGroup.color}22` : "transparent",
                      color: isActive ? activeGroup.color : "var(--arcd-text-secondary)",
                      border: `1.5px solid ${isActive ? activeGroup.color : C.line}`,
                      borderRadius:"var(--arcd-radius-pill)", padding:"var(--arcd-space-1) var(--arcd-space-3)",
                      fontFamily:"var(--arcd-font-sans)", fontWeight:600, fontSize:"var(--arcd-type-control)",
                      letterSpacing:.5, cursor:"pointer", whiteSpace:"nowrap",
                      display:"flex", alignItems:"center", gap:"var(--arcd-space-1)",
                      transition:"all .15s ease",
                      "--ic-color": isActive ? activeGroup.color : C.muted,
                    }}>
                      <Ic n="building" s={12}/>
                      {obra.name}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quatro setores prioritários + Mais. O setor atual permanece
                visível e o restante abre em um painel acessível. */}
            <Suspense fallback={<div className="mobile-primary-nav-loading" aria-hidden="true"/>}>
              <LazyLegacyMobileNavigation
                userLabel={currentUser.nome} onSignOut={sairDoSistema}
                groups={visibleGroups}
                activeGroupId={activeGroup?.id}
                badges={groupBadge}
                onSelectGroup={goGroup}
                renderIcon={(name,size)=><Ic n={name} s={size}/>}
              />
            </Suspense>
          </div>
        </nav>
        )}
      </div>
      <ReportIdentityDialog pageId={tab} allowedTabs={allowedTabs}/>
      <Toast toast={toast}/>
      {buscaAberta && currentUser && (
        <BuscaGlobal indice={indiceBusca} allowedTabs={allowedTabs} onIr={irPara} onFechar={()=>setBuscaAberta(false)}/>
      )}
      {currentUser && tab!=="tv" && (
        <ChatFlutuante currentUser={currentUser} usuarios={data?.usuarios||[]} showToast={showToast} bottomOffset={isDesktop||tab==="conferencia"?20:`calc(${navHeight+12}px + env(safe-area-inset-bottom))`}/>
      )}
    </SaveRecoveryContext.Provider>
  );
}
