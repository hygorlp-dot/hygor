

import {hasWorkspaceEditor} from './features/workflow/editing-scope.js';
import {ChatFlutuante} from './features/workflow/ChatFlutuante.jsx';
import {AgenteIA,ConfiguracaoIA} from './features/ia/AgenteIA.jsx';
import {Cadastros} from './features/cadastros/Cadastros.jsx';
import {Config} from './features/config/Config.jsx';
import {CalendarioEmpresa} from './features/painel/CalendarioEmpresa.jsx';
import {PainelTV} from './features/painel/PainelTV.jsx';
import {RankingFornecedores} from './features/fornecedores/RankingFornecedores.jsx';
import {CotacoesMaterial} from './features/suprimentos/CotacoesMaterial.jsx';
import {CompanySelector} from './features/company/CompanySelector.jsx';
import {Financeiro} from './features/financeiro/Financeiro.jsx';
import {DRE} from './features/dre/DreObra.jsx';
import { Ponto, PontoGeral, pointOperationId } from './features/ponto/Ponto.jsx';
import { ObraDetalhe } from './features/obra/ObraDetalhe.jsx';
import { Dashboard, DashboardEngenheiro } from './features/dashboard/Dashboard.jsx';
import { DEFAULT, normalizeData } from './domains/data/normalize-data.js';
import {DREEmpresa} from './features/dre/DreEmpresa.jsx';
export {CATS_DESP} from './features/dre/DreEmpresa.jsx';
import './features/company/company-selector.css';
import {activeCompany,companyStorageKey,companyIsolationActive} from './lib/company-scope.js';
import {trocarEmpresa,trocarPerfilOperacional} from './api.js';
import {PublicationReview} from "./client-portal/components/PublicationReview.jsx";

import {ReportIdentityDialog} from './reports/ReportIdentityDialog.jsx';
import { WorkspaceCommandBar } from './design-system/patterns/WorkspaceCommandBar.jsx';
import {WorkContextStamp} from './features/workflow/WorkContextStamp.jsx';
import {ScopeNote} from './design-system/patterns/ScopeNote.jsx';
import {DashboardFinancialReading} from './domains/dashboard/components/DashboardFinancialReading.jsx';
import {DashboardDailyOperation} from './domains/dashboard/components/DashboardDailyOperation.jsx';
import {DashboardPriorities} from './domains/dashboard/components/DashboardPriorities.jsx';
import {Comunicacao} from './features/workflow/Comunicacao.jsx';
import {useRecordPage} from './design-system/data/useRecordPage.js';
import {RecordListPagination} from './design-system/data/RecordListPagination.jsx';
import WorkCashView from "./features/financeiro/WorkCashView.jsx";
import {TaskDisclosure} from './design-system/patterns/TaskDisclosure.jsx';
import { setWorkContextObra } from './features/workflow/work-context.js';
import {SaveRecoveryContext} from './features/workflow/SaveRecoveryContext.jsx';
import {SaveRecovery} from './domains/sync/SaveRecovery.jsx';
import PaymentDialog from './features/financeiro/PaymentDialog.jsx';
import PaymentObligationCard from './features/financeiro/PaymentObligationCard.jsx';
import PaymentReversalDialog from './features/financeiro/PaymentReversalDialog.jsx';



import PendingOperations from './features/workflow/PendingOperations.jsx';
import {useQueuePreferences} from './features/workflow/useQueuePreferences.js';
import {SidebarResize, useSidebarWidth} from './design-system/patterns/SidebarResize.jsx';
import {SelectControl} from './design-system/primitives/Select.jsx';
import {RecordAction} from './design-system/primitives/RecordAction.jsx';
import {ChoiceControl} from './design-system/primitives/ChoiceControl.jsx';
import {Button as StandardButton} from './components/ui/button.jsx';
import {FilterBar} from "./design-system/patterns/FilterBar.jsx";
import { C, C_ARCD_SETOR, FONT_DISPLAY, TYPO, KB } from "./legacy/palette.js";
export { C, C_ARCD_SETOR, TYPO, KB } from "./legacy/palette.js";
import { uid, today, fmt, fmtCompact, fmtDate, fmtDateFull, monthName, MONTHS, fullMonth, fmtMesAno, escapeHtml, compactNumber, maiusculoOrcamento, proximoCodigoArcd, obraContextoSalvo, compLabel, rotuloRamo } from "./legacy/format.js";
export { uid, today, fmt, fmtCompact, fmtDate, fmtDateFull, monthName, MONTHS, fullMonth, fmtMesAno, escapeHtml, compactNumber, maiusculoOrcamento, proximoCodigoArcd, obraContextoSalvo, compLabel, rotuloRamo } from "./legacy/format.js";
import { LoadingState, Ic, Btn, Inp, Sel, SelBtn, Badge, ArcdChartTooltip, ChartPanel, PageHero, TabRow, Divider, Modal, MiniKpi, Bloco, CampoCNPJ } from "./legacy/ui.jsx";
export { Ic, Btn, Inp, Sel, SelBtn, Badge, ArcdChartTooltip, ChartPanel, PageHero, TabRow, Divider, Modal, MiniKpi, Bloco, CampoCNPJ } from "./legacy/ui.jsx";
import { XLSX, carregarXLSX, lerSinapiEmSegundoPlano, arquivoComoDataUrl, comprimirImagem } from "./legacy/files.js";
export { XLSX, carregarXLSX, lerSinapiEmSegundoPlano, arquivoComoDataUrl, comprimirImagem } from "./legacy/files.js";
import { COM_ETAPAS, COM_IMOBILIARIO_SECTIONS, COM_JORNADA, COM_PERDAS, COM_ROUTE_SECTION, COM_TEMPERATURA, cicloMedioVenda, comDateTime, comDias, comEtapaLabel, comFaseDaEtapa, conversaoPorFase, momentosIndicacao, npsResumo, rankingIndicadores, taxaIndicacao } from "./domains/comercial/legacy-model.js";
export { COM_ETAPAS, COM_IMOBILIARIO_SECTIONS, COM_JORNADA, COM_PERDAS, COM_ROUTE_SECTION, COM_TEMPERATURA, cicloMedioVenda, comDateTime, comDias, comEtapaLabel, comFaseDaEtapa, conversaoPorFase, momentosIndicacao, npsResumo, rankingIndicadores, taxaIndicacao } from "./domains/comercial/legacy-model.js";
import { LazyRealEstateCommercial } from "./domains/comercial/LegacyRealEstate.jsx";
export { LazyRealEstateCommercial } from "./domains/comercial/LegacyRealEstate.jsx";
import { GestaoAprovacoes, GestaoUsuarios, ROLES, SETORES_APROVACAO, MOTORES_APROVACAO_POR_ENTIDADE, TAB_META } from "./domains/administracao/LegacySettings.jsx";
export { GestaoAprovacoes, GestaoUsuarios, ROLES, SETORES_APROVACAO, MOTORES_APROVACAO_POR_ENTIDADE } from "./domains/administracao/LegacySettings.jsx";
import { FornecedorEditorPilot, ModalCotacaoWhatsApp, fornecedoresParaMateriais, guardaPreco, linkWhatsApp, melhorPrecoHist, mensagemWhatsAppCobranca, mensagemWhatsAppCompra, oportunidadesConsolidacao, pedidosEmAtraso, slaSolicitacao, UNIDADES_PADRAO, CATS_MATERIAL } from "./domains/compras/LegacySupport.jsx";
export { FornecedorEditorPilot, ModalCotacaoWhatsApp, fornecedoresParaMateriais, guardaPreco, linkWhatsApp, melhorPrecoHist, mensagemWhatsAppCobranca, mensagemWhatsAppCompra, oportunidadesConsolidacao, pedidosEmAtraso, slaSolicitacao, UNIDADES_PADRAO, CATS_MATERIAL } from "./domains/compras/LegacySupport.jsx";
import { LinksDocumentosAuditaveis, ModalLegendaDocumento, ModoIADocumento, jsonDaRespostaIA } from "./features/financeiro/LegacyDocumentTools.jsx";
export { LinksDocumentosAuditaveis, ModalLegendaDocumento, ModoIADocumento, jsonDaRespostaIA } from "./features/financeiro/LegacyDocumentTools.jsx";
import { LICENCAS, LIC_STATUS, LIC_TERRAS_ALPHA_VERIFICACAO, licStatusInfo, licencaPorId, preRequisitosOk, progressoChecklist, CONTRACT_LABELS, DIA_VENC_1_PADRAO, DIA_VENC_2_PADRAO, clampDiaNoMes } from "./domains/licenciamento/legacy-checklists.js";
export { LICENCAS, LIC_STATUS, LIC_TERRAS_ALPHA_VERIFICACAO, licStatusInfo, licencaPorId, preRequisitosOk, progressoChecklist, CONTRACT_LABELS, DIA_VENC_1_PADRAO, DIA_VENC_2_PADRAO, clampDiaNoMes } from "./domains/licenciamento/legacy-checklists.js";
import { ETAPAS_PADRAO, MAX_NIVEL, CLASSE_ABC, SINAPI_UFS, calcControleCustosOrcamento } from "./domains/orcamentos/legacy-reference.js";
export { ETAPAS_PADRAO, MAX_NIVEL, CLASSE_ABC, SINAPI_UFS, calcControleCustosOrcamento } from "./domains/orcamentos/legacy-reference.js";
export { ModalComposicao, ModalMaterial } from "./domains/estoque/LegacyEditors.jsx";
import { semAcentoConc, parseBRConc, chaveTransacao, somaRateios, sugerirRateio, diasEntre, sugerirMedicoes, sugerirPagamentoMaoObra, periodoPontoDaTransacao } from "./domains/conciliacao/legacy-suggestions.js";
export { semAcentoConc, parseBRConc, chaveTransacao, somaRateios, sugerirRateio, diasEntre, sugerirMedicoes, sugerirPagamentoMaoObra, periodoPontoDaTransacao } from "./domains/conciliacao/legacy-suggestions.js";
import { montarRelatorioPadraoHtml, abrirRelatorioPadrao, gerarFichaFuncionarioPDF, ARCD_LOGO } from "./reports/legacy-standard.js";
export { montarRelatorioPadraoHtml, abrirRelatorioPadrao, gerarFichaFuncionarioPDF, ARCD_LOGO } from "./reports/legacy-standard.js";
import { calcProjecaoContratoObra } from "./domains/financeiro/legacy-calculations.js";
import {useVisualViewportBounds} from "./lib/useVisualViewportBounds.js";
import {useUnsavedChanges} from "./features/workflow/useUnsavedChanges.js";
import UnsavedChangesPrompt from "./features/workflow/UnsavedChangesPrompt.jsx";
import {AditivosContrato} from "./domains/obras/components/AditivosContrato.jsx";
import { sessionContext } from "./lib/session-context.js";
import {HelpButton} from './features/help/HelpButton.jsx';

import PaymentOverview from "./features/financeiro/PaymentOverview.jsx";
import WorkStageCosts from "./features/financeiro/WorkStageCosts.jsx";
import DocumentCenter from "./features/financeiro/DocumentCenter.jsx";
import ClosingPending from "./features/financeiro/ClosingPending.jsx";

import ClosingOriginEditor from './features/financeiro/ClosingOriginEditor.jsx';

import RecordRecoveryPanel from './features/financeiro/RecordRecoveryPanel.jsx';
import {useRecordRecovery} from './features/financeiro/useRecordRecovery.js';


import CashWorkspace from "./features/financeiro/CashWorkspace.jsx";
import DreBankPosition from "./features/financeiro/DreBankPosition.jsx";
import FinanceToday from "./features/financeiro/FinanceToday.jsx";
import FinancialMemorial from "./features/financeiro/FinancialMemorial.jsx";
import FinancialHomologationReport from "./features/financeiro/FinancialHomologationReport.jsx";

import {PurchaseDossier} from './domains/compras/components/PurchaseDossier.jsx';
import FinancialReportCenter from "./features/financeiro/FinancialReportCenter.jsx";
import InvoiceConference from "./features/financeiro/InvoiceConference.jsx";
import FinancialPreview from "./features/financeiro/FinancialPreview.jsx";




import {AttendancePayMode} from "./domains/rh/components/AttendancePayMode.jsx";
import { createPortal } from "react-dom";
import { BRAND } from "./brand/identity.js";
import { FinancialOverviewMetrics } from "./features/financeiro/FinancialOverviewMetrics.jsx";
import { PageHeader } from "./design-system/patterns/PageHeader.jsx";
import { contar, UI_TEXT } from "./design-system/copy.js";
import { WorkspaceNavigation } from "./design-system/patterns/WorkspaceNavigation.jsx";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { lazyWithCssRetry as lazy } from "./lib/lazy-with-css-retry.js";
import DreReconciliationManager from "./features/financeiro/DreReconciliationManager.jsx";
import { useWorkspaceNavigation } from "./navigation/use-workspace-navigation.js";
import { buildGlobalSearchIndex } from "./navigation/global-search.js";
import { BuscaGlobal } from "./navigation/BuscaGlobal.jsx";
import { Obsoletos } from "./domains/administracao/components/Obsoletos.jsx";
import { WorkflowContext } from "./features/workflow/WorkflowNavigation.jsx";
import { WorkflowReturn } from "./features/workflow/workspace-session.jsx";
import {LaborAreaTabs} from './domains/rh/components/LaborAreaTabs.jsx';

import MonthlyDreMemorial from "./features/financeiro/MonthlyDreMemorial.jsx";
import AnnualDre from "./features/financeiro/AnnualDre.jsx";
import {AttendanceCertificateDialog} from "./domains/ponto/components/AttendanceCertificateDialog.jsx";

// O navegador não conversa mais com o banco. Fala com /api/data, que roda no
// servidor e é quem guarda a chave. Sem chave de banco neste bundle.
import { logout as encerrarSessao, registrarPresenca, encerrarPresenca, loadDataWithMeta, adoptServerVersion, executarComandoOperacional, executarComandoPonto } from "./api";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Card } from "./components/ui/card";
import { Alert, AlertDescription } from "./components/ui/alert";
import { ThemeMenu } from "./design-system/theme/ThemeMenu.jsx";
import { useTheme } from "./design-system/theme/ThemeProvider.jsx";

import { RecordMore } from "./design-system/primitives/RecordMore.jsx";
import { features } from "./config/features";
import { useCountUp } from "./lib/useCountUp";
import { useBreakpoint } from "./hooks/useBreakpoint";
const LazyLegacyMobileNavigation = lazy(() => import("./mobile/LegacyMobileNavigation.jsx")
  .then(module => ({ default:module.LegacyMobileNavigation })));
const Equipamentos = lazy(() => import("./domains/equipamentos/components/EquipamentosView"));
const PatrimonioEmpresa = lazy(() => import("./domains/patrimonio/components/PatrimonioEmpresaView"));
const DiarioObra = lazy(() => import("./domains/obras/components/DiarioObraView.jsx"));
const Estoque = lazy(() => import("./domains/estoque/components/EstoqueView.jsx"));
const ProjectTimerStatus = lazy(() => import("./domains/projetos/ProjectTimerStatus.jsx"));
const ProjetosEngenharia = lazy(() => import("./domains/projetos/ProjetosView.jsx"));
const ArquivosObra = lazy(() => import("./domains/arquivos/ArquivosView.jsx"));
const Licenciamento = lazy(() => import("./domains/licenciamento/components/LicenciamentoView.jsx"));
const Conferencia = lazy(() => import("./domains/qualidade/components/ConferenciaView.jsx"));
const EquipeObras = lazy(() => import("./domains/ponto-eletronico/components/EquipeObrasView.jsx"));
const PontoEletronico = lazy(() => import("./domains/ponto-eletronico/components/PontoEletronicoView.jsx"));
// Onda 4 do raio-X (item 12, 26/08/2026): cada tela de gráfico vira seu
// próprio chunk lazy - Recharts+d3 só entram no bundle quando a tela
// efetivamente monta. Ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md.
import RelatoriosView from "./features/relatorios/RelatoriosView.jsx";
import ObrasCarteira from "./domains/obras/components/ObrasCarteira.jsx";
import { calcOrcadoComprado, niveisUmOrcamento } from "./domains/compras/budget-tracking";





import { reconciliationCategories } from "./domains/conciliacao/categories.js";


import { gerarRelatorioCaixaObraPDF } from "./reports/work-cash-report.js";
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
import WorkDreCostEvidence from "./features/financeiro/WorkDreCostEvidence.jsx";
import GestaoAVistaObras, {WORK_SCORE_SEARCH_ID} from "./domains/dashboard/components/GestaoAVistaObras.jsx";
import { applyAttendanceServerResult } from "./domains/ponto/attendance-mutations";
import { createAttendanceCommandQueue } from "./domains/ponto/attendance-command-queue";
import { ATTENDANCE_STATUSES } from "./domains/ponto/attendance-status";
import { getObraAttendanceSummary, toLocalISODate } from "./domains/ponto/attendance-engine";
// DISMISSAL_TO_RESCISSION_TYPE/RESCISSION_TYPE_TO_DISMISSAL,
// employeeLifecycleStatus, isRescissionActive, isAdvanceActive e
// buildAdvanceInstallments moveram com Equipe/Rescisao para
// src/domains/rh/components/ em 2026-08-20 (únicos consumidores). Só

const Orcamento = lazy(() => import("./domains/orcamentos/components/OrcamentoView"));
const Planejamento = lazy(() => import("./domains/planejamento/components/PlanejamentoView"));
const Compras = lazy(() => import("./domains/compras/components/ComprasView"));
import {
} from "./domains/terceirizados/catalog";
import {
  paymentFriday as getFridayOfWeek,
  paymentWeekRange as getWeekRange,
} from "./domains/terceirizados/payment-week";
const Terceiros = lazy(() => import("./domains/terceirizados/components/TerceirosView"));
const LazyMarcosCurvaASuprimentos = lazy(() => import("./domains/suprimentos/components/MarcosCurvaASuprimentos"));
const Conciliacao = lazy(() => import("./features/conciliacao/ConciliacaoView"));
const MedicoesView = lazy(() => import("./domains/medicoes/components/MedicoesView"));
const Folha = lazy(() => import("./domains/ponto/components/FolhaView"));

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

/* Pendência com quantidade: par de tokens de alerta, legível nos temas claros e no Noite.
   O número vem por CSS (data-count) para não entrar no texto do item do menu. */
.nav-pending-count::after{ content:attr(data-count); }
.nav-pending-count{
  margin-left:auto; flex-shrink:0;
  min-width:var(--arcd-space-4); padding:0 var(--arcd-space-1);
  border-radius:var(--arcd-radius-pill);
  background:var(--arcd-danger-surface); color:var(--arcd-danger-text);
  border:var(--arcd-border-width) solid var(--arcd-danger-border);
  font-size:var(--arcd-type-caption); font-weight:var(--arcd-font-weight-semibold);
  line-height:var(--arcd-space-4); text-align:center;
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



//
// MEDIÇÕES / FATURAMENTO - por obra
//

function Obras(props) {
  return <ObrasCarteira {...props}/>;
}

//
// Folha
//


function Relatorios(props) {
  return <RelatoriosView {...props}/>;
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
export * from "./domains/planejamento/legacy-engine.js";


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

const Comercial = lazy(() => import("./domains/comercial/components/ComercialView"));
// A tela Comercial foi extraída para
// src/domains/comercial/components/ComercialView.jsx em 2026-08-16 -
// importada como `Comercial` acima, mesmo nome de sempre. O cluster de
// constantes/funções do motor de indicação (COM_*, rankingIndicadores,
// taxaIndicacao etc.) continua aqui, exportado.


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
                        {temPend && (typeof temPend==="number"
                          ? <span className="nav-pending-count" role="img" aria-label={contar(temPend,"pendência","pendências")} data-count={temPend>99?"99+":temPend}/>
                          : <span className="nav-dot"/>)}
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
  const compraPending=data?(data.solicitacoesCompra||[]).filter(s=>s.status==="enviada"&&(!currentUser?.obraId||s.obraId===currentUser.obraId)).length:0;
  const aprovacaoPendente = data ? (data.instanciasAprovacao||[]).filter(i =>
    i?.status==="em_andamento" && i.snapshotPolitica && i.snapshotPolitica.etapas.some((etapa,idx) => {
      const resultado = i.resultadosEtapas?.[idx];
      return resultado?.status==="em_andamento" && (resultado.aprovadoresElegiveis||[]).some(u=>u.id===currentUser?.id);
    })
  ).length : 0;
  // Contagens baratas (sem razão financeiro) para o número ao lado da tela no menu.
  const notasAConferir=data?(data.notasFiscais||[]).filter(n=>n.status==="recebida"&&(!currentUser?.obraId||n.obraId===currentUser.obraId)).length:0;
  const licencasAVencer=data?(()=>{
    const limite=new Date();limite.setDate(limite.getDate()+30);const ate=toLocalISODate(limite);
    const ativas=new Set((data.obras||[]).filter(o=>o.status!=="done"&&(!currentUser?.obraId||o.id===currentUser.obraId)).map(o=>o.id));
    return (data.licencas||[]).filter(l=>l.validade&&l.validade<=ate&&ativas.has(l.obraId)).length;
  })():0;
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
    eng_grp: allowedTabs.includes("licenca")&&licencasAVencer ? "!" : null,
    rh_grp: (allowedTabs.includes("ponto")&&pontoPending)||(allowedTabs.includes("terc")&&tercPending) ? "!" : null,
    fin_grp:   allowedTabs.includes("fin")&&notasAConferir ? "!" : null,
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
    fin: notasAConferir || null,
    licenca: licencasAVencer || null,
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
