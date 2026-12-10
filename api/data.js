import {handleMovementDocumentFile,verifyMovementFileProof} from '../server/reconciliation-document-files.js';
import { authorizeFinancialCommand, authorizeOperationalCommand } from "../server/command-role-policy.js";
import { resolveOperatorProfile } from "../server/operator-profile.js";
import { canGenerateMissingDre, missingDrePlan, buildMissingDreRows } from "../server/missing-dre-projections.js";
import {currentCompany, withCompanyContext} from '../server/company-context.js';
import {syncRentalCounterpartCosts} from '../server/rental-cost-bridge.js';
import {applyD4ProfileRestrictions,d4ProfileAccess,D4_PROFILE_AUDIT} from '../server/d4-profile-admin.js';
import {applyBudgetComposition,previewBudgetComposition,retainBudgetCompositionHistory} from '../server/budget-composition-application.js';
import {canManageD4Profiles} from '../src/domains/administracao/d4-action-restrictions.js';
import {verifiedFileTrashCommand} from '../server/work-file-trash.js';
import contractSourceModel from '../src/domains/comercial/contracts/administration-template.json' with {type:'json'};
import {ACCOUNTING_COMMAND_TYPES,validateAccountingSnapshotPolicy} from '../src/domains/financeiro/accounting-indicators.js';
import {BASELINE_COMMAND_TYPES} from '../src/domains/planejamento/approved-baseline.js';
import {quoteLinkKey,issueQuoteLink,verifyQuoteLink,quoteLinkAccess,publicQuoteView} from "../server/supplier-quote-link.js";
import {storeSupplierResponse} from "../src/domains/compras/supplier-quote-response.js";
import { reconcileImportedStatement } from "../server/reconciliation-after-import.js";
import { interMrcBalanceAction, interMrcReadAction } from "../server/inter-mrc-read.js";
import { buildInterImportCommand, confirmInterStatementMatch, prepareInterSingleImport, reviewInterBankImport, selectInterMovement } from "../server/inter-mrc-sync.js";
import { prepareInterStatement } from "../server/inter-bank-statement.js";
import {clearRememberedLogin, createRememberedLoginKey, readRememberedLogin, writeRememberedLogin} from '../server/remembered-login.js';
// ═══════════════════════════════════════════════════════════════════
// /api/data — a única porta de entrada para o banco
//
// POR QUE ISTO EXISTE
//
// Sem o login do Supabase, a alternativa "óbvia" seria o navegador falar
// direto com o banco usando a anon key. Só que a anon key está no bundle
// JavaScript — é pública. Qualquer pessoa abre o DevTools em
// pontosarcd.vercel.app, copia, e baixa CPF, PIX, salário e contrato de
// todo mundo. Nenhuma trava no App.jsx impede isso, porque o atacante nem
// usa o seu app: fala direto com o Supabase.
//
// A saída é o navegador NUNCA tocar no banco. Ele fala com esta função, que
// roda no servidor do Vercel e guarda a SERVICE_ROLE_KEY — chave que nunca
// chega ao navegador.
//
// E o PIN, que antes era só uma tela, vira credencial de verdade: é
// conferido AQUI, no servidor. Sem PIN válido, esta função não devolve dado.
// ═══════════════════════════════════════════════════════════════════

import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { comSql } from "../server/pg-conexao.js";
import { mesmoCarimboExato } from "../server/row-version.js";
import { anexarCronometro, criarCronometro } from "../server/server-timing.js";
import { criarValidadorDeToken } from "../server/token-auth.js";
import { createCompanyWorkspaceLoader } from "../server/load-company-workspace.js";
import { compactProfiles, decodeAppData, encodeAppData } from "../server/data-codec.js";
import { normalizeArchivedCosts, summarizeArchivedCosts } from "../server/archived-costs.js";
import { createArchivedLaborReader } from "../server/financial-archived-costs-reader.js";
import { createAttendanceArchivePersistence } from "../server/attendance-archive-persistence.js";
import { createAttendanceArchiveReader } from "../server/attendance-archive-reader.js";
import { createPersistenceHealthCheck } from "../server/persistence-health.js";
import { createFinancialShadowReport } from "../server/financial-shadow-report.js";
import { restorationRecord, restoreArchivedAttendance } from "../server/archived-restoration.js";
import { handleLaborProjectionReport } from "../server/labor-projection-report.js";
import { validatePurchaseChanges, validarAlteracoesConferencias, validarExclusaoObras } from "../server/permission-policies.js";
import { podeAcessarAba } from "../src/domains/administracao/abas-acesso.js";
import { compactAuditSnapshots } from "../src/domains/sync/section-delta.js";
import { validateProcurementChain } from "../server/procurement-chain-policy.js";
import { projectDataForUser, publicUser } from "../server/data-projection.js";
import {readInterBankBalance} from "../server/inter-bank-balance.js";
import { findSectionConflicts } from "../server/three-way-conflicts.js";
import { legacySaveAuditAction, legacySaveResponder, prepareBlobSave, prepareSectionSave, sameSaveInstant } from "../server/legacy-save-contract.js";
import { retryLegacySave } from "../server/legacy-save-retry.js";
import { legacySaveOperation, lockLegacySaveReceipt, readLegacySaveReceipt, recordLegacySaveReceipt } from "../server/legacy-save-receipts.js";
import { mergeThreeWay } from "../server/three-way-merge.js";
import { authorizeSectionChanges, validateTechnicalRetentionPolicy, validateBankReconciliationPolicy, validateBudgetBaselinePolicy, validateNoPhysicalDeletes, validatePlanningBaselinePolicy } from "../server/section-authorizations.js";
import { buildLegacyFinancialFacts } from "../server/financial-shadow.js";
import { buildAccumulatedWorkCosts, buildRequestedDreProjectionRows, dreSourceRevision } from "../server/dre-projection.js";
import { buildWorkDreCostEvidence } from "../server/work-dre-cost-evidence.js";
import { readAnnualLayout, saveAnnualLayout } from "../src/domains/dre/annual-statement.js";
import { applyReconciliationCommand, RECONCILIATION_COMMAND } from "../server/reconciliation-command.js";
import { authorizeReconciliationCommand } from "../server/reconciliation-policy.js";
import { executeReconciliationWithRetry } from "../server/reconciliation-execution.js";
import { projectReconciliationPatch } from "../server/reconciliation-response.js";
import { cashAllocations } from "../src/domains/conciliacao/cash-allocations.js";
import { buildIntegratedDreManagement, canonicalDreEvents, loadCanonicalDre, validateNativeDreCommand } from "../server/financial-dre-integration.js";
import { canReopenMonthlyClosing, monthlyClosingPeriodFromCommand, prepareMonthlyClosingRevision, prepareMonthlyFinancialClosing, previewMonthlyFinancialClosing } from "../server/financial-closing.js";
import { closedCompanyDreBySourceId, closedCompanyDreEntries, closedCompanyDreFor, overlayClosedCompanyDreYear, readCompanyDreRevisions } from "../server/financial-closing-read.js";
import { buildDreBankAudit } from "../server/dre-bank-audit.js";
import {
  validateClosedCompanyDreMutation,
  validateClosedRepresentationPreservation,
} from "../server/closed-dre-mutation-guard.js";
import { validarPontoEmCompetenciaAberta, validarConciliacaoEmCompetenciaAberta } from "../server/closed-dre-command-period.js";
import { projectChangedSectionsPatch } from "../server/section-patch.js";
import { ENGINEERING_COMMAND_TYPES } from "../src/domains/projetos/commands.js";
import { FILE_COMMAND_TYPES } from "../src/domains/arquivos/commands.js";
import { DOSSIER_COMMAND_TYPES } from '../src/domains/licenciamento/dossier.js';
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { validateOperationalCommandScope, operationalIdempotencyKey } from "../server/operational-command-policy.js";
import { buildOperationalCommandAudit } from "../server/operational-command-audit.js";
import { createCompanyDataReader } from "../server/company-data-reader.js";
import { createCompanyProfileIndex } from "../server/company-profile-index.js";
import { createCompanyBackup } from "../server/company-backup.js";
import {
  avaliarAcessoAceite, chaveLinkAceite, comandoAceitePorLink, gerarTokenAceite, linkAceiteDisponivel,
  podeGerarLinkAceite, verificarTokenAceite, visaoPublicaPedido,
} from "../server/supplier-acceptance-link.js";
import { stockTransferSectionViolation } from "../server/stock-transfer-section-guard.js";
import {
  FINANCIAL_OPERATIONAL_COMMANDS, legacyFinancialFactsChanged, requiresFinancialOperationalPersistence,
} from "../server/operational-command-persistence.js";
import {
  coreFieldsOnly, DOMAIN_ROW, domainForField, mergeDomainRows, pickDomainFields, rowForAttendanceCommand,
  rowForOperationalCommand, SPLITTABLE_DOMAINS,
} from "../server/domain-row-routing.js";
import { readFreshAttendance, readReviewEvents, readSyncEvents } from "../server/attendance-review-source.js";
import { planBiometricSync, validSyncRange, biometricSyncPreview } from '../server/attendance-biometric-sync.js';
import { applyAttendanceCommand, ATTENDANCE_COMMAND, validateAttendanceCertificate } from "../server/attendance-command.js";
import {handleRhDocuments} from "../server/rh-documents.js";
import {canAccessCompanyAttendanceArchive,canManageCompanyPayroll} from "../src/domains/ponto/permissions.js";
import {checkPayrollCertificates,payrollCertificateBlocker} from "../server/payroll-certificate-check.js";
import {enrichAttendanceWithAutomaticAllocation} from '../server/attendance-auto-allocation.js';
import {
  applyEntriesToAttendance, attendanceObraKeyPrefix,
  groupAttendanceEntriesByObra, groupObraDeparturesByBucket, mergeAttendanceObjects,
  obraBucketFromKey, tombstoneAttendanceEntries, withAttendanceSyncedAt,
} from "../server/attendance-obra-routing.js";
import { handleRegistryShadowReport, isRegistryShadowReport } from "../server/registry-shadow-report.js";
import { createProcurementLiveSync } from "../server/procurement-live-sync.js";
import { createPurchaseOrdersReadCompare } from "../server/core-relational-read-compare.js";
import { handlePurchaseRequestsReport, handlePurchaseRequestTestCleanup } from "../server/purchase-request-admin.js";
import { financialPersistenceMode, hasLegacyFinancialWrite, validateFinancialWritePath, validateProjectFinancialSnapshotPolicy } from "../server/financial-write-policy.js";
import { executeClientPortalAdmin } from "../server/client-portal-admin.js";
import { createAppAuthRateLimiter, hashAppPin, verifyAppPin } from "../server/app-auth-security.js";
import { readLegacyClientPortal } from "../server/legacy-client-portal.js";
import { sanitizeClientError, sanitizeServerError } from "../server/client-error-report.js";
import { assuntoLimitePinUsuario, normalizarIdentificador, resolverUsuarioPorIdentificador, respostaPerfisPublica } from "../server/login-identity.js";
import { authenticateAppUser } from "../server/app-auth.js";
import { criarTratadorPonto, ehAcaoPonto } from "../server/ponto-eletronico/handler.js";
import { lerConfiguracaoFiscal } from "../server/ponto-eletronico/fiscal/config.js";
import { criarServicosAssinaturaHttp } from "../server/ponto-eletronico/fiscal/servico-http.js";
import { enviarUdpComDgram, verificarHora } from "../server/ponto-eletronico/tempo/ntp.js";
import dgram from "node:dgram";

const URL     = process.env.SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;   // sem REACT_APP_ — server-side
const KEY     = "arced_ponto_v1";
// Linhas separadas na MESMA tabela (mesmo padrão do índice de perfis e do arquivo
// de ponto por quinzena, "${KEY}__arq__<id>") - eliminam a contenção de
// escrita entre domínios que hoje disputam a mesma linha (achado de
// 20/08/2026, ver server/domain-row-routing.js para a classificação
// completa e a justificativa de por que só estes domínios). RDO
// (21/08/2026) entrou depois que duplicarRdo migrou para dispatchCommand -
// ver o comentário em domain-row-routing.js.
const PONTO_KEY = `${KEY}__ponto`;
const LOOKAHEAD_KEY = `${KEY}__lookahead`;
const CONFIG_KEY = `${KEY}__config`;
const EQUIPAMENTOS_KEY = `${KEY}__equipamentos`;
const PATRIMONIO_KEY = `${KEY}__patrimonio`;
const RDO_KEY = `${KEY}__rdo`;
const ORCAMENTOS_KEY = `${KEY}__orcamentos`;
const SPLIT_ROW_KEYS = Object.freeze({
  [DOMAIN_ROW.PONTO]: PONTO_KEY,
  [DOMAIN_ROW.LOOKAHEAD]: LOOKAHEAD_KEY,
  [DOMAIN_ROW.CONFIG]: CONFIG_KEY,
  [DOMAIN_ROW.EQUIPAMENTOS]: EQUIPAMENTOS_KEY,
  [DOMAIN_ROW.PATRIMONIO]: PATRIMONIO_KEY,
  [DOMAIN_ROW.RDO]: RDO_KEY,
  [DOMAIN_ROW.ORCAMENTOS]: ORCAMENTOS_KEY,
});
const validarImportacaoAutomatica=async(before,after,command)=>{
  const competence=validarConciliacaoEmCompetenciaAberta(before,command);
  if(!competence.ok)return competence;
  return validarImutabilidadeDreFechado({before,after});
};

// Fase 1.5 reduzida (22/08/2026): `data.attendance` sai da linha "meta" de
// Ponto (PONTO_KEY, que continua só com locks/unlockRequests/
// dailyCheckDate/receipts) e passa a viver numa linha própria POR OBRA -
// descoberta por padrão de chave (LIKE), não por um dicionário fixo como
// SPLIT_ROW_KEYS, já que o número de obras muda com o tempo (ver
// server/attendance-obra-routing.js para a justificativa completa de
// escopo). `pontoObraKey(obraId)` gera a chave de uma obra;
// PONTO_OBRA_KEY_PREFIX é o padrão usado no filtro LIKE de lerLinha().
const PONTO_OBRA_KEY_PREFIX = attendanceObraKeyPrefix(PONTO_KEY);
const keyForDomain = domain => SPLIT_ROW_KEYS[domain] || KEY;
// A linha separada de um domínio só existe depois que
// scripts/seed-split-domain-rows.mjs roda contra a empresa. Enquanto isso
// não acontece, `rowVersions[domain]` vem null de lerLinha() - em vez de
// bloquear a escrita (o que exigiria coordenar exatamente o deploy com a
// migração, sob risco de derrubar Ponto/Lookahead/Config/Equipamentos
// inteiros até alguém rodar o script), cai de volta a gravar a linha core
// inteira, exatamente como sempre funcionou antes desta separação. Assim
// que o script rodar e a linha passar a existir, a PRÓXIMA escrita já
// migra sozinha para ela - sem exigir nenhuma ordem de deploy específica.
const linhaEfetivaParaEscrita = (domain, rowVersions) =>
  (domain!==DOMAIN_ROW.CORE && rowVersions[domain]==null) ? DOMAIN_ROW.CORE : domain;
// v29 = locações MRC×ARCD (linha de produção) + transferência de estoque entre obras (main, #247).
const DRE_PROJECTION_VERSION = "2026-12-locacoes-e-transferencia-estoque-v29";
const OPERATIONAL_RESPONSE_EXCLUDED_SECTIONS = [
  "operationalCommandReceipts",
  "changeLog",
];
// Ativação somente após executar a migração canônica e concluir a comparação
// em sombra. Evita quebrar instalações legadas durante a transição.
const FINANCIAL_ENGINE_ENFORCE = process.env.FINANCIAL_ENGINE_ENFORCE === "true";
const RECONCILIATION_COMMANDS=new Set(Object.values(RECONCILIATION_COMMAND));
const ATTENDANCE_COMMANDS=new Set(Object.values(ATTENDANCE_COMMAND));
const cronAutorizado=req=>!!process.env.CRON_SECRET&&req.headers.authorization===`Bearer ${process.env.CRON_SECRET}`;

const db = URL&&SERVICE ? createClient(URL, SERVICE, {
  auth: { persistSession: false, autoRefreshToken: false },
}) : null;
// Achado de 24/08/2026 (docs/BLUEPRINT_CONCORRENCIA_TRAVA.md, seção "Fase 2,
// primeiro consumidor real"): qualquer chamada db.auth.* (signInWithPassword,
// refreshSession, getUser, admin.*) muda o estado interno de autenticação do
// próprio cliente - chamadas .from()/.rpc() POSTERIORES nesse mesmo cliente
// passam a usar o JWT da sessão/usuário em vez da service_role key com que o
// cliente foi criado. Isso já derrubou core-registry-report com "permission
// denied" (tabelas que revogam tudo exceto service_role) e pode estar
// silenciosamente afetando qualquer leitura/escrita feita DEPOIS da
// resolução de `usuario` em toda ação deste arquivo - inclusive em
// instâncias "quentes" da função serverless, que sobrevivem entre
// requisições. authDb existe só para isolar as chamadas .auth.* - nunca deve
// ser usado para .from()/.rpc() de dado; `db` nunca deve receber uma chamada
// .auth.*.
const authDb = URL&&SERVICE ? createClient(URL, SERVICE, {
  auth: { persistSession: false, autoRefreshToken: false },
}) : null;
const validarToken = criarValidadorDeToken(authDb);
const rememberedLoginKey = createRememberedLoginKey(SERVICE);

const { backupFolder, criarBackupOneDrive, verificarBackupOneDrive } = createCompanyBackup(db);

// O ponto arquivado sai do dataset principal, mas seu custo não pode sair do
// DRE. O resumo abaixo é compacto: conserva competência/obra/custo e, para
// CLT mensal, apenas o ID interno necessário ao rateio histórico. CPF, PIX,
// documentos e demais dados pessoais continuam somente no cadastro/arquivo.
const { anexarCustosArquivados, exigirCustosArquivados, carregarCustosArquivadosNaTransacao } =
  createArchivedLaborReader({ db, key: KEY });
const relatorioSombraFinanceira = createFinancialShadowReport({
  db, exigirCustosArquivados, engineEnforced: FINANCIAL_ENGINE_ENFORCE,
});

const { bloqueado, registrarFalha, limparFalhas, rateLimitCentral } =
  createAppAuthRateLimiter({ db, currentCompany });

const clientErrorBuckets = new Map();
const CLIENT_ERROR_WINDOW = 60 * 1000;
const CLIENT_ERROR_LIMIT = 12;

const aceitarErroCliente = (ip, now=Date.now()) => {
  const atual=clientErrorBuckets.get(ip);
  if(!atual||now-atual.desde>=CLIENT_ERROR_WINDOW){
    clientErrorBuckets.set(ip,{desde:now,n:1});
    return true;
  }
  atual.n+=1;
  return atual.n<=CLIENT_ERROR_LIMIT;
};

// Lê a linha core e mescla nela as linhas separadas (Ponto/Lookahead/
// Config/Equipamentos), quando existirem. Antes da migração de dado rodar
// (ver scripts/seed-split-domain-rows.mjs), essas linhas simplesmente não
// existem ainda - o merge trata isso como "nenhuma contribuição", e os
// campos continuam vindo da linha core como sempre vieram, sem quebrar
// nada. `rowVersions` devolve o updated_at de CADA linha, para quem grava
// um domínio separado usar como CAS da própria linha, em vez do updated_at
// da core (que mudar por outro motivo não deveria invalidar essa gravação).
// App "Ponto de Obra": obras, funcionários, terceirizados e usuários moram
// todos na linha core (base única - ver server/domain-row-routing.js). Cada
// aparelho sincroniza a cada minuto, então lê só essa linha em vez de
// remontar o dataset inteiro com lerLinha().
const lerBasePonto = async () => {
  const { data, error } = await db.from("company_app_data").select("value")
    .eq("company_id", currentCompany()).eq("key", KEY).maybeSingle();
  if (error) throw error;
  return data ? decodeAppData(data.value) : {};
};
// Hora do ponto: relógio do host + medição periódica contra o NTP.br (HLB)
// gravada por "ponto-tempo-verificar" (rotina agendada ou admin).
const tratarAcaoPonto = request => criarTratadorPonto({
  db, company: currentCompany(), lerDados: lerBasePonto,
  lerConfigFiscal: () => lerConfiguracaoFiscal(),
  lerServicosAssinatura: () => criarServicosAssinaturaHttp(),
  lerSegredoAutomacao: () => process.env.PONTO_FISCAL_AUTOMACAO_TOKEN,
  lerDadosPainel: async () => (await lerLinha()).payload || {},
  integrarJornadas: async eventos => {
    // Datas apenas delimitam a releitura; horários e identidades usados no cálculo
    // vêm das tabelas da empresa, dentro da transação de ponto existente.
    if(!process.env.POSTGRES_URL_NON_POOLING)return {pending:true};
    const dates=[...new Set(eventos.slice(0,500).map(e=>new Date(e.marcadoEm)).filter(d=>Number.isFinite(d.getTime())).map(d=>d.toLocaleDateString('en-CA',{timeZone:'America/Bahia'})))];
    let pending=dates.length>32;
    for(const date of dates.slice(0,32)){
      const outcome=await executarComandoPontoBloqueado({usuario:{id:'system:ponto',nome:'Integração automática',role:'rh'},
        command:{action:ATTENDANCE_COMMAND.SYNC,automatic:true,startsOn:date,endsOn:date,operationId:crypto.randomUUID()},operationNow:new Date().toISOString()});
      if(outcome.kind==='error')pending=true;
    }
    return {pending};
  },
  verificarHoraNtp: () => verificarHora({ enviarUdp: enviarUdpComDgram(dgram) }),
  autenticarUsuario: body => authenticateAppUser(
    { userId: body.userId, pin: body.pin, accessToken: body.accessToken }, { scope: "ponto-eletronico" }),
})(request);

const { lerNucleo, completarLinha, lerLinha } = createCompanyDataReader({
  db, coreKey: KEY, attendanceKey: PONTO_KEY, splitRowKeys: SPLIT_ROW_KEYS,
});

const { salvarIndicePerfis, lerIndicePerfis, indicePerfisMudou, atualizarIndicePerfisSeguro } =
  createCompanyProfileIndex(db);
const loadCompanyWorkspace = createCompanyWorkspaceLoader({ anexarCustosArquivados, lerIndicePerfis, atualizarIndicePerfisSeguro });

// DATA-001: a RPC atualiza o blob e insere o evento append-only na mesma
// transação PostgreSQL. `before`/`after` recebem somente as seções alteradas,
// evitando duplicar um blob inteiro no histórico a cada pequena edição.
// Toda gravação na linha core passa por aqui - `value` pode chegar com uma
// cópia inteira de Ponto/Lookahead/Config/Equipamentos dentro (porque
// `atual`/`resultData`, em qualquer chamador, vêm do `data` já mesclado por
// lerLinha()). coreFieldsOnly tira essas 4 linhas separadas do que
// realmente vai ser codificado/gravado na core - sem isso, cada gravação
// core reencodava (gzip) e regravava todo o histórico dessas 4 linhas de
// novo, sem necessidade (achado de 21/08/2026: era a causa real de
// EMPLOYEE_SAVED levando ~25s mesmo depois da separação de linhas).
/** @returns {Promise<import("../server/legacy-save-contract.js").AuditedSaveReceipt>} */
const salvarComAuditoria = async ({ key=KEY, expectedUpdatedAt, value, rowVersions={}, keepDomain=null, actor, action, before, after, saveOperation=null }) => {
  const correlationId=saveOperation?.correlationId||crypto.randomUUID();
  const valorPersistido=key===KEY?coreFieldsOnly(value,rowVersions,keepDomain):value;
  const {data,error}=await db.rpc(saveOperation?"save_legacy_operation_with_audit":"company_save_with_audit",{
    p_company_id:currentCompany(),p_key:key,p_expected_updated_at:expectedUpdatedAt,p_value:encodeAppData(valorPersistido),
    p_actor_id:String(actor?.id||"system"),p_actor_name:String(actor?.nome||actor?.email||"Sistema"),
    p_correlation_id:correlationId,p_action:action,p_before:before||{},p_after:after||{},
    ...(saveOperation?{p_operation:saveOperation.action,p_operation_id:saveOperation.id,p_request_hash:saveOperation.hash}:{}),
  });
  if(error){
    if(/PGRST202|schema cache|Could not find the function|does not exist/i.test(`${error.code||""} ${error.message||""}`)){
      const missing=new Error("A migration de persistência e auditoria ainda não foi aplicada.");
      missing.code="AUDIT_RPC_MIGRATION_REQUIRED";
      throw missing;
    }
    throw error;
  }
  const result=Array.isArray(data)?data[0]:data;
  return { applied:!!result?.applied, updatedAt:result?.updated_at||null, correlationId:result?.correlation_id||correlationId,
    ...(result?.replayed?{replayed:true}:{}) };
};

const { executarArquivoPontoTransacional, sincronizarPontoAposArquivo, listArchiveRows, readArchiveRow } =
  createAttendanceArchivePersistence({ db, key: KEY, pontoKey: PONTO_KEY, salvarComAuditoria });
const { chaveArquivo, quinzenaValida, listQuinzenaArchives, loadQuinzenaArchive } =
  createAttendanceArchiveReader({ listArchiveRows, readArchiveRow, key: KEY });
const checkPersistenceHealth = createPersistenceHealthCheck({ db, key: KEY, randomUUID: crypto.randomUUID });

const {
  sincronizarSolicitacaoCompraAoVivo,
  sincronizarCotacaoAoVivo,
  sincronizarPedidoAoVivo,
  sincronizarComprasAlteradas,
  sincronizarPedidosConciliacao,
} = createProcurementLiveSync(db);
const conferirLeituraPedidos=createPurchaseOrdersReadCompare(db);

// `financialSnapshotData` é o `data` COMPLETO mesclado (todos os domínios),
// usado só para calcular os fatos financeiros de sincronização
// (buildLegacyFinancialFacts lê medicoes/pedidos/notasFiscais/etc., que não
// existem no `value` quando `value` é a fatia de uma linha separada, ex.:
// Equipamentos). Sem esse parâmetro, gravar um comando de Equipamentos
// routeado para a própria linha zeraria silenciosamente o snapshot
// financeiro. Todo chamador que ainda grava a linha core inteira (o caso de
// sempre, antes desta separação) não precisa passá-lo - o default preserva
// o comportamento exato de antes.
/** @returns {Promise<import("../server/legacy-save-contract.js").AuditedSaveReceipt & {syncResult?: Record<string, unknown>}>} */
const salvarFinanceiroComAuditoria = async ({ key=KEY, expectedUpdatedAt, value, financialSnapshotData=value, rowVersions={}, keepDomain=null, actor, action, before, after, saveOperation=null }) => {
  // Enquanto FIN-003 está em sombra, o legado é a fonte oficial. Exigir a
  // reconstrução integral do razão dentro de cada clique deixava conciliações
  // presas em 503 sob concorrência. A ativação do enforcement restaura a
  // transação conjunta; até lá, preservamos disponibilidade + auditoria.
  if(financialPersistenceMode(FINANCIAL_ENGINE_ENFORCE)==="audited_shadow"){
    return salvarComAuditoria({key,expectedUpdatedAt,value,rowVersions,keepDomain,actor,action,before,after,saveOperation});
  }
  if(!process.env.POSTGRES_URL_NON_POOLING)throw new Error("A conexão transacional do motor financeiro não está configurada.");
  const correlationId=saveOperation?.correlationId||crypto.randomUUID();
  const write=async sql=>{
    if(saveOperation){
      const receipt=await lockLegacySaveReceipt(sql,saveOperation);
      if(receipt)return {applied:true,replayed:true,updatedAt:receipt.updated_at,correlationId:receipt.correlation_id};
    }
    const snapshot=buildLegacyFinancialFacts(financialSnapshotData,{includeDreSnapshots:false});
    const valorPersistido=key===KEY?coreFieldsOnly(value,rowVersions,keepDomain):value;
    const [result]=await sql`
      select * from financial_save_with_sync(
        ${currentCompany()},${key},${expectedUpdatedAt},${sql.json(encodeAppData(valorPersistido))},
        ${String(actor?.id||"system")},${String(actor?.nome||actor?.email||"Sistema")},
        ${correlationId},${action},${sql.json(before||{})},${sql.json(after||{})},${sql.json(snapshot)},
        false
      )
    `;
    if(saveOperation&&result?.applied)await recordLegacySaveReceipt(sql,saveOperation,result.updated_at);
    return {
      applied:!!result?.applied,updatedAt:result?.updated_at||null,
      correlationId,syncResult:result?.sync_result||{},
    };
  };
  return comSql(sql=>saveOperation?sql.begin(write):write(sql));
};

// Valores jsonb vão sempre por `transaction.json(...)`. Interpolar
// JSON.stringify(x) seguido de ::jsonb faz o driver `postgres` codificar de novo e
// gravar um TEXTO JSON, não o objeto: a base passava a ser gravada como
// string, e a leitura seguinte regravava a base inteira só para corrigir o
// formato (~1 s a mais por salvamento, achado de 21/10/2026). O mesmo valia
// para before/after da auditoria. Teste: server/jsonb-gravacao.test.js.
const gravarMutacaoNaTransacao=async({
  transaction,key=KEY,rowVersions={},keepDomain=null,value,basePayload=null,actor,action,before,after,financial=false,correlationId=crypto.randomUUID(),
})=>{
  // Achado de 21/08/2026: este era o único ponto do caminho travado que
  // ainda gravava sempre em key=KEY, ignorando o roteamento por domínio -
  // ver executarMutacaoEmpresaBloqueada. Quando key aponta para uma linha
  // separada, `value` já chega recortado (pickDomainFields) e não precisa
  // de coreFieldsOnly; só a linha core precisa da poda.
  const valorPersistido=key===KEY?coreFieldsOnly(value,rowVersions,keepDomain):value;
  // basePayload só existe quando o chamador tem o dado completo de antes da
  // mutação em mãos (executarMutacaoEmpresaBloqueada); sem ele, o default
  // (true) preserva o comportamento de sempre - sincroniza incondicionalmente.
  const legacyFactsChanged=basePayload==null||legacyFinancialFactsChanged(basePayload,valorPersistido);
  if(financial&&basePayload&&(String(action).startsWith("reconciliation_")||String(action).startsWith("operational_transacoes_bancarias_"))){
    const previous=new Map((basePayload.transacoes||[]).map(item=>[item.id,item]));
    const changes=(value.transacoes||[]).filter(item=>JSON.stringify(previous.get(item.id))!==JSON.stringify(item)).map(item=>({id:item.id,status:item.status}));
    const partial=["reconciliation_link_partial_cash","reconciliation_reverse_partial_cash"].includes(action);
    await transaction`select financial_guard_source_reconciliation(${currentCompany()},${transaction.json(changes)}::jsonb,${partial})`;
  }
  if(financial&&FINANCIAL_ENGINE_ENFORCE&&legacyFactsChanged){
    // Achado de 21/08/2026: financial_sync_legacy_facts reconstruía também
    // os ~1.764 snapshots de DRE da empresa a cada chamada, dominando o
    // tempo do request (~25s medidos ao vivo). O DRE já se auto-repara na
    // leitura (ação financial-dre-report, via sourceRevision/updated_at),
    // então o caminho de escrita nunca precisa reconstruí-lo.
    const snapshot=buildLegacyFinancialFacts(valorPersistido,{includeDreSnapshots:false});
    const [saved]=await transaction`
      select * from financial_save_with_sync(
        ${currentCompany()},${key},
        (
          select updated_at
            from company_app_data
           where company_id=${currentCompany()} and key=${key}
        ),
        ${transaction.json(encodeAppData(valorPersistido))}::jsonb,
        ${String(actor?.id||"system")},${String(actor?.nome||actor?.email||"Sistema")},
        ${correlationId},${action},
        ${transaction.json(before||{})}::jsonb,
        ${transaction.json(after||{})}::jsonb,
        ${transaction.json(snapshot)}::jsonb,
        false
      )
    `;
    if(!saved?.applied)throw new Error("A mutação financeira perdeu o bloqueio exclusivo da base.");
    return {updatedAt:saved.updated_at,syncResult:saved.sync_result||{}};
  }

  // Vínculos não são pagamentos. Mesmo no modo compatível, a associação e
  // seus limites no razão são confirmados sob o mesmo lock do snapshot.
  if(financial&&(cashAllocations(value).length||cashAllocations(basePayload).length)){
    const snapshot=buildLegacyFinancialFacts(value,{includeDreSnapshots:false});
    await transaction`select financial_sync_dre_allocations(${currentCompany()},${transaction.json(snapshot)}::jsonb)`;
  }

  const [saved]=await transaction`
    update company_app_data
       set value=${transaction.json(encodeAppData(valorPersistido))}::jsonb,
           updated_at=clock_timestamp(),
           updated_by=null
     where company_id=${currentCompany()} and key=${key}
     returning updated_at
  `;
  if(!saved)throw new Error("A base da empresa desapareceu durante o salvamento.");
  await transaction`
    insert into audit_events(
      company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,
      correlation_id,before_snapshot,after_snapshot,source
    ) values (
      ${currentCompany()},'company_app_data',${key},${action},
      ${String(actor?.id||"system")},${String(actor?.nome||actor?.email||"Sistema")},
      ${correlationId},
      ${transaction.json(before||{})}::jsonb,
      ${transaction.json(after||{})}::jsonb,
      'api/data'
    )
  `;
  return {updatedAt:saved.updated_at};
};

// Todos os escritores preservam o roteamento por domínio. Os que alteram
// fatos financeiros precisam também serializar com o fechamento mensal:
// core primeiro, depois domínio, a mesma ordem usada pelo fechamento.
// RDO/Lookahead e demais operações sem efeito financeiro seguem independentes.
const travarCoreEmpresa=async transaction=>{
  const [lockedCore]=await transaction`
    select value,updated_at from company_app_data
     where company_id=${currentCompany()} and key=${KEY}
     for update
  `;
  return lockedCore;
};

export const executarMutacaoEmpresaBloqueada=async({actor,action,financial=false,protectClosedDre=false,domain=DOMAIN_ROW.CORE,linha:linhaConhecida=null,mutate})=>{
  // Achado de 21/08/2026: todo chamador já fez lerLinha() uma vez no topo
  // do handler, antes de qualquer branch. Reaproveitar essa leitura em vez
  // de repeti-la aqui evita um round-trip de rede inteiro - a mesma
  // leitura sem lock, só que mais nova que a garantia que realmente
  // precisamos (a tolerância a essa "quase-mesma-idade" é igual à de
  // sempre: só o que É travado precisa estar fresco).
  const linha=linhaConhecida||await lerLinha();
  const effectiveDomain=linhaEfetivaParaEscrita(domain,linha.rowVersions);
  const key=keyForDomain(effectiveDomain);
  return comSql(connection=>connection.begin(async transaction=>{
      const needsCoreLock=(financial||protectClosedDre)&&key!==KEY;
      const lockedCore=needsCoreLock?await travarCoreEmpresa(transaction):null;
      if(needsCoreLock&&!lockedCore)return {kind:"error",status:404,error:"Base de dados da empresa não encontrada."};
      const [locked]=await transaction`
        select value,updated_at
          from company_app_data
         where company_id=${currentCompany()} and key=${key}
         for update
      `;
      if(!locked)return {kind:"error",status:404,error:"Base de dados da empresa não encontrada."};
      // Reconstrói a visão mesclada completa (para mutate() ler qualquer
      // campo cross-domain), mas usando para `effectiveDomain` o valor
      // ACABADO DE TRAVAR - nunca a cópia de `linha` (lida sem lock antes da
      // transação), que poderia estar desatualizada por uma escrita
      // concorrente na janela entre a leitura e a aquisição do lock.
      const freshSlice=decodeAppData(locked.value);
      const rowPayloadsByDomain=Object.fromEntries(
        SPLITTABLE_DOMAINS.map(dominio=>[
          dominio,
          dominio===effectiveDomain?freshSlice:pickDomainFields(linha.payload,dominio),
        ]),
      );
      // Uma leitura anterior ao lock pode ter visto o mês aberto enquanto
      // outra transação o fechava. A guarda sempre recebe os fechamentos da
      // core recém-travada, inclusive nas escritas audit-only de equipamento.
      const corePayload=effectiveDomain===DOMAIN_ROW.CORE?freshSlice
        :coreFieldsOnly(lockedCore?decodeAppData(lockedCore.value):linha.payload,linha.rowVersions);
      const current=mergeDomainRows(corePayload,rowPayloadsByDomain);
      // Lista derivada da leitura (obras ativas da ARCD); nunca é gravada.
      if(linha.payload?.rentalClientWorks)current.rentalClientWorks=linha.payload.rentalClientWorks;
      const outcome=await mutate({payload:current,updatedAt:locked.updated_at,transaction});
      if(!outcome||outcome.kind!=="save")return outcome;
      if(effectiveDomain===DOMAIN_ROW.EQUIPAMENTOS)await syncRentalCounterpartCosts({transaction,companyId:currentCompany(),data:outcome.data,trusted:freshSlice,actor});
      const valueToWrite=effectiveDomain===DOMAIN_ROW.CORE?outcome.data:pickDomainFields(outcome.data,effectiveDomain);
      // Achado secundário de 02/09/2026, investigado a fundo (ver
      // docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): a linha "meta" de Ponto ainda
      // pode carregar uma cópia legada de `attendance`
      // como fallback de leitura para toda célula (funcionário,data) que
      // ainda não migrou para uma linha própria de obra (ver
      // lerLinha/mergeAttendanceObjects). `attendance` saiu de
      // DOMAIN_FIELDS[PONTO] em 22/08, então `pickDomainFields` não o inclui
      // - sem esta preservação, um attendance-daily-check/-lock/-unlock (os 5
      // comandos "meta" que passam por aqui) gravaria a linha só com os 4
      // campos meta e APAGARIA esse fallback inteiro, silenciosamente, sem
      // tombstone. Foi o que sumiu dias 24-25/08 de um funcionário sem
      // deixar rastro nem nos recibos. Preserva exatamente o que já estava
      // FISICAMENTE na linha recém-travada (`freshSlice`), nunca a visão
      // mesclada multi-obra de `outcome.data` - mesmo cuidado que
      // executarComandoPontoBloqueado (spread de freshPontoSlice) e o
      // caminho CAS (valorComAttendance) já tomam para esta mesma linha.
      if(effectiveDomain===DOMAIN_ROW.PONTO&&freshSlice&&freshSlice.attendance!=null){
        valueToWrite.attendance=freshSlice.attendance;
      }
      const saved=await gravarMutacaoNaTransacao({
        transaction,key,rowVersions:linha.rowVersions,keepDomain:effectiveDomain,
        value:valueToWrite,basePayload:freshSlice,actor,action,
        before:outcome.before,after:outcome.after,financial,
      });
      return {...outcome,updatedAt:saved.updatedAt,syncResult:saved.syncResult};
  }));
};

// Gravação de seções que moram em linhas diferentes (save-sections), numa
// transação só. Trava SEMPRE a linha core primeiro (ordem fixa: nenhum
// impasse com outro escritor) e depois as linhas separadas tocadas, e grava
// só as que mudaram: salvar um orçamento grava a linha de orçamentos
// (~0,4 MB antes de compactar), não a base inteira (~2,2 MB).
// A core recebe sempre o carimbo novo (updated_at), mesmo sem regravar o
// valor - é por ele que a tela detecta que outra pessoa salvou antes.
// Uma linha separada que ainda não existe é criada aqui, com a core travada
// e a partir do valor dela: nenhuma gravação concorrente se perde na troca.
const executarMutacaoMultiLinha=async({
  actor,action,financial=false,domains,writeDomains=domains,linha,mutate,cronometro,saveOperation=null,
})=>{
  const separados=[...new Set(domains)].filter(d=>d!==DOMAIN_ROW.CORE&&SPLIT_ROW_KEYS[d]);
  const separadosGravaveis=new Set(
    [...new Set(writeDomains||domains)].filter(d=>d!==DOMAIN_ROW.CORE&&SPLIT_ROW_KEYS[d]),
  );
  const resultado=await comSql(connection=>connection.begin(async transaction=>{
      cronometro?.marcar("conexao");
      if(saveOperation&&await lockLegacySaveReceipt(transaction,saveOperation))return {kind:"replayed"};
      // A leitura sem lock do topo do handler (lerLinha) já decodificou estas
      // mesmas linhas. O lock pede só o carimbo: se ele é EXATAMENTE o que foi
      // lido, a linha não mudou e a fatia já decodificada vale como se fosse
      // lida agora (o lock impede mudança a partir daqui). Só quando o carimbo
      // difere - outra gravação passou entre a leitura e o lock - o valor é
      // baixado, na mesma transação. Assim o caso comum não baixa nem
      // decodifica de novo a core e a linha de orçamentos.
      const conhecidas=new Map([
        [KEY,{versao:linha.rowVersions?.[DOMAIN_ROW.CORE],fatia:linha.linhasBrutas?.[DOMAIN_ROW.CORE]}],
        ...separados.map(dominio=>[SPLIT_ROW_KEYS[dominio],{versao:linha.rowVersions?.[dominio],fatia:linha.linhasBrutas?.[dominio]}]),
      ]);
      const travar=async key=>{
        const [travada]=await transaction`
          select updated_at,updated_at::text as carimbo_exato from company_app_data
           where company_id=${currentCompany()} and key=${key}
           for update
        `;
        if(!travada)return undefined;
        const conhecida=conhecidas.get(key);
        if(conhecida?.fatia&&mesmoCarimboExato(travada.carimbo_exato??travada.updated_at,conhecida.versao)){
          return {updated_at:travada.updated_at,fatia:conhecida.fatia};
        }
        const valor=travada.value!==undefined?travada.value
          :(await transaction`select value from company_app_data where company_id=${currentCompany()} and key=${key}`)[0]?.value;
        return {updated_at:travada.updated_at,fatia:decodeAppData(valor)};
      };
      const coreTravada=await travar(KEY);
      if(!coreTravada)return {kind:"error",status:404,error:"Base de dados da empresa não encontrada."};
      const coreFresca=coreTravada.fatia;
      const travadas={};
      for(const dominio of separados)travadas[dominio]=await travar(SPLIT_ROW_KEYS[dominio]);
      // Linha existente: valor travado. Ausente: o campo ainda mora na core.
      const fatias=Object.fromEntries(separados.map(dominio=>[
        dominio,travadas[dominio]?travadas[dominio].fatia:pickDomainFields(coreFresca,dominio),
      ]));
      // Domínio travado só para leitura não pode virar "criando": isso faria
      // coreFieldsOnly remover sua cópia de fallback da core sem materializar
      // a linha separada. "criando" fica restrito aos domínios realmente escritos.
      const versoes={...linha.rowVersions,...Object.fromEntries(separados.map(d=>[
        d,
        travadas[d]?.updated_at
          ||(separadosGravaveis.has(d)?"criando":linha.rowVersions?.[d]||null),
      ]))};
      const rowPayloadsByDomain=Object.fromEntries(SPLITTABLE_DOMAINS.map(dominio=>[
        dominio,fatias[dominio]||pickDomainFields(linha.payload,dominio),
      ]));
      const current=mergeDomainRows(coreFieldsOnly(coreFresca,linha.rowVersions),rowPayloadsByDomain);
      if(linha.payload?.rentalClientWorks)current.rentalClientWorks=linha.payload.rentalClientWorks;
      cronometro?.marcar("locks");
      const outcome=await mutate({
        payload:current,updatedAt:coreTravada.updated_at,transaction,rowVersions:versoes,
      });
      cronometro?.marcar("validacao");
      if(!outcome||outcome.kind!=="save")return outcome;
      if(separadosGravaveis.has(DOMAIN_ROW.EQUIPAMENTOS)&&!igual(pickDomainFields(outcome.data,DOMAIN_ROW.EQUIPAMENTOS),fatias[DOMAIN_ROW.EQUIPAMENTOS]))await syncRentalCounterpartCosts({transaction,companyId:currentCompany(),data:outcome.data,trusted:fatias[DOMAIN_ROW.EQUIPAMENTOS],actor});

      // Linhas separadas: grava só a que mudou (ou cria a que faltava).
      for(const dominio of separados){
        if(!separadosGravaveis.has(dominio))continue;
        const proximo=pickDomainFields(outcome.data,dominio);
        if(travadas[dominio]&&igual(proximo,fatias[dominio]))continue;
        await transaction`
          insert into company_app_data(company_id,key,value,updated_at,updated_by)
          values (${currentCompany()},${SPLIT_ROW_KEYS[dominio]},${transaction.json(encodeAppData(proximo))}::jsonb,clock_timestamp(),null)
          on conflict (company_id,key) do update set value=excluded.value,updated_at=excluded.updated_at,updated_by=null
        `;
      }
      // Core: regrava o valor só se algum campo dela mudou (inclui a primeira
      // vez, quando o campo sai da core para a linha nova); senão, só o carimbo.
      const coreProxima=coreFieldsOnly(outcome.data,versoes);
      const chavesCore=new Set([...Object.keys(coreProxima),...Object.keys(coreFresca)]);
      const coreMudou=[...chavesCore].some(chave=>coreProxima[chave]!==coreFresca[chave]&&!igual(coreProxima[chave],coreFresca[chave]));
      let saved;
      if(coreMudou||financial){
        saved=await gravarMutacaoNaTransacao({
          transaction,key:KEY,rowVersions:versoes,keepDomain:DOMAIN_ROW.CORE,
          value:coreProxima,basePayload:coreFresca,actor,action,
          before:outcome.before,after:outcome.after,financial,
          correlationId:saveOperation?.correlationId,
        });
      }else{
        const [carimbo]=await transaction`
          update company_app_data set updated_at=clock_timestamp()
           where company_id=${currentCompany()} and key=${KEY}
          returning updated_at
        `;
        await transaction`
          insert into audit_events(
            company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,
            correlation_id,before_snapshot,after_snapshot,source
          ) values (
            ${currentCompany()},'company_app_data',${separados.map(d=>SPLIT_ROW_KEYS[d]).join(",")||KEY},${action},
            ${String(actor?.id||"system")},${String(actor?.nome||actor?.email||"Sistema")},
            ${saveOperation?.correlationId||crypto.randomUUID()},
            ${transaction.json(outcome.before||{})}::jsonb,
            ${transaction.json(outcome.after||{})}::jsonb,
            'api/data'
          )
        `;
        saved={updatedAt:carimbo.updated_at,syncResult:{}};
      }
      cronometro?.marcar("gravacao");
      if(saveOperation)await recordLegacySaveReceipt(transaction,saveOperation,saved.updatedAt);
      return {...outcome,updatedAt:saved.updatedAt,syncResult:saved.syncResult};
  }));
  cronometro?.marcar("commit");
  return resultado;
};

const mensagemGuardFechado=validation=>{
  if(validation?.ok)return {ok:true};
  const competences=[...new Set((validation?.changes||[])
    .map(item=>item.competence).filter(Boolean))].sort();
  return {
    ok:false,
    code:"CLOSED_DRE_IMMUTABLE",
    error:competences.length
      ?`A alteração modifica fatos financeiros de competência fechada (${competences.join(", ")}). O histórico encerrado é imutável.`
      :"A alteração modifica fatos financeiros de competência fechada.",
    changes:validation?.changes||[],
  };
};

const validarImutabilidadeDreFechado=({before,after})=>
  mensagemGuardFechado(validateClosedCompanyDreMutation({before,after}));

const validarImutabilidadeDreFechadoLeitura=({before,after})=>
  mensagemGuardFechado(validateClosedRepresentationPreservation({before,after}));

// Uma alteração real na mesma entidade continua sendo recusada por
// `expectedVersion`; concorrência em outro módulo apenas aguarda o bloqueio.
const executarComandoOperacionalBloqueado=async({
  command:requestedCommand,usuario,financial,protectClosedDre=false,linha,interSync=false,interSingle=null,
})=>{
  const hasBankIncome = requestedCommand.type === OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED
    && !interSingle && requestedCommand.payload?.transactions?.some(row => Number(row.valor) > 0);
  // Receiving a rental invoice updates the bank row and the equipment ledger together.
  const persist = hasBankIncome
    ? options => executarMutacaoMultiLinha({...options, domains:[DOMAIN_ROW.CORE, DOMAIN_ROW.EQUIPAMENTOS], linha})
    : executarMutacaoEmpresaBloqueada;
  return persist({
    actor:usuario,
    action:`operational_${requestedCommand.type.toLowerCase()}`,
    financial,
    protectClosedDre,
    domain:rowForOperationalCommand(requestedCommand.type),
    linha,
    mutate:async({payload:current,updatedAt,transaction})=>{
      const interReview=interSingle?prepareInterSingleImport(current,requestedCommand,interSingle):
        interSync?reviewInterBankImport(current,requestedCommand):null;
      if(interReview?.error)return {kind:"error",status:409,error:interReview.error};
      if(interReview?.link)return {kind:"idempotent",data:current,updatedAt,link:interReview.link};
      const command=interReview?.command||requestedCommand;
      const scope=validateOperationalCommandScope({user:usuario,data:current,command});
      if(!scope.ok)return {kind:"error",status:scope.error.includes("vinculado")?400:403,error:scope.error};
      if(interReview&&!command.payload.transactions.length)return {kind:"idempotent",data:current,updatedAt,
        summary:{imported:0,duplicates:interReview.duplicates,possibleDuplicates:interReview.review}};
      let executed=applyOperationalCommand(current,{
        ...command,actorId:usuario.id,actorRole:usuario.role||"",
        actorName:usuario.nome||usuario.email||"Usuário autenticado",
      });
      if(!executed.ok)return {
        kind:"error",status:409,error:executed.reason,
        conflict:true,currentUpdatedAt:updatedAt,
      };
      if(executed.idempotent)return {
        kind:"idempotent",data:current,updatedAt,summary:executed.summary,
      };
      if(command.type===OPERATIONAL_COMMAND.PAYROLL_FORTNIGHT_CLOSED){
        const company=currentCompany();
        const freshAttendance=await readFreshAttendance(transaction,company,current);
        const check=await checkPayrollCertificates({data:freshAttendance,periodKey:command.payload.periodKey,company,transaction});
        const blocker=payrollCertificateBlocker(check);
        if(blocker)return {kind:"error",status:blocker.status,error:blocker.error};
      }
      if(interSingle&&executed.summary?.imported!==1)return {kind:"error",status:409,error:"Atualize o extrato antes de tentar importar novamente."};
      if(!interSingle)executed=await reconcileImportedStatement(executed,command,usuario,validarImportacaoAutomatica);
      if(interReview){
        executed.summary={...executed.summary,duplicates:(executed.summary?.duplicates||0)+interReview.duplicates,
          possibleDuplicates:interReview.review};
      }
      if(protectClosedDre){
        const closedGuard=await validarImutabilidadeDreFechado({
          before:current,after:executed.data,
        });
        if(!closedGuard.ok)return {
          kind:"error",status:409,error:closedGuard.error,code:closedGuard.code,
          closedDreChanges:closedGuard.changes||[],
          };
      }
      return {
        kind:"save",data:executed.data,
        basePayload:current,
        copied:executed.copied,summary:executed.summary,
        ...buildOperationalCommandAudit(command),
        ...(interSingle?{link:{state:"linked",transactionId:command.payload.transactions[0].id,accountId:command.payload.statement.contaBancariaId,status:"pendente"}}:{}),
      };
    },
  });
};

// Fase 1.5 reduzida (22/08/2026, ver server/attendance-obra-routing.js):
// attendance-upsert/attendance-batch-upsert são os únicos comandos de Ponto
// que tocam `data.attendance` - por isso são os únicos que precisam de um
// caminho de trava dedicado, capaz de travar MAIS de uma linha na mesma
// transação (a linha "meta" de Ponto, para locks/unlockRequests/
// dailyCheckDate/receipts, mais uma linha por obra distinta tocada pelo
// lote). Os outros 5 comandos (lock/unlock/daily-check) continuam no
// executarMutacaoEmpresaBloqueada genérico, domain:PONTO, sem mudança.
//
// A leitura de `current.attendance` usada para VALIDAR o comando (dentro de
// applyAttendanceCommand) vem da cópia sem lock de `linha` (a mesma
// tolerância que o caminho otimista/CAS já aceita hoje) - só fica
// desatualizada no raro caso de dois usuários editando o EXATO mesmo
// funcionário+data ao mesmo tempo. A GRAVAÇÃO em si nunca sofre esse risco:
// cada linha de obra é travada (for update) e mesclada contra o valor
// recém-lido via applyEntriesToAttendance, nunca sobrescrita às cegas -
// nenhuma escrita concorrente em OUTRO funcionário/data da mesma obra se
// perde.
export const executarComandoPontoBloqueado=async({usuario,command,operationNow,linha:linhaConhecida=null})=>{
  const linha=linhaConhecida||await lerLinha();
  const pontoEfetiva=linhaEfetivaParaEscrita(DOMAIN_ROW.PONTO,linha.rowVersions);
  const pontoKeyAlvo=keyForDomain(pontoEfetiva);
  return comSql(connection=>connection.begin(async transaction=>{
      // Serializa com CLOSE_MONTHLY_FINANCIAL antes de adquirir PONTO.
      // O fechamento mantém esta mesma ordem, evitando tanto a janela de
      // escrita pós-fechamento quanto uma inversão de locks entre os dois.
      const lockedCore=await travarCoreEmpresa(transaction);
      if(!lockedCore)return {kind:"error",status:404,error:"Base de dados da empresa não encontrada."};
      const [lockedPonto]=pontoKeyAlvo===KEY?[lockedCore]:await transaction`
        select value,updated_at from company_app_data
         where company_id=${currentCompany()} and key=${pontoKeyAlvo}
         for update
      `;
      if(!lockedPonto)return {kind:"error",status:404,error:"Base de dados da empresa não encontrada."};
      const freshPontoSlice=decodeAppData(lockedPonto.value);
      // locks/unlockRequests/dailyCheckDate/receipts vêm da linha RECÉM
      // TRAVADA (nunca de `linha`, que pode estar desatualizada) - é o que
      // garante que ensureUnlocked e a checagem de idempotência (via
      // attendanceOperationReceipts) enxerguem o estado mais novo possível.
      const current={
        ...linha.payload,
        ...coreFieldsOnly(decodeAppData(lockedCore.value),linha.rowVersions),
        ...await readFreshAttendance(transaction,currentCompany(),linha.payload),
        attendanceLocks:freshPontoSlice.attendanceLocks||{},
        unlockRequests:freshPontoSlice.unlockRequests||[],
        dailyCheckDate:freshPontoSlice.dailyCheckDate||"",
        attendanceOperationReceipts:freshPontoSlice.attendanceOperationReceipts||[],
      };
      const sourceEvents=command.action===ATTENDANCE_COMMAND.REVIEW?await readReviewEvents(transaction,currentCompany(),command):
        command.action===ATTENDANCE_COMMAND.SYNC&&validSyncRange(command)?await readSyncEvents(transaction,currentCompany(),command):[];
      const applied=enrichAttendanceWithAutomaticAllocation(
        applyAttendanceCommand(current,usuario,command,operationNow,sourceEvents),
        {now:operationNow,operationId:command.operationId,actorId:usuario.id,actorName:usuario.nome||usuario.email},
      );
      if(!applied.ok)return {kind:"error",status:applied.status||400,error:applied.error};
      if(applied.idempotent)return {kind:"idempotent",result:applied.result,updatedAt:lockedPonto.updated_at};
      const closedPoint=validarPontoEmCompetenciaAberta(current,command);
      if(!closedPoint.ok)return {
        kind:"error",status:409,error:closedPoint.error,code:closedPoint.code,
        closedCompetence:closedPoint.competence,
      };

      // Preserva (`...freshPontoSlice`) qualquer campo que já estivesse
      // gravado nesta linha antes desta escrita - inclusive um eventual
      // `attendance` legado (a própria linha de Ponto chegou a acumular
      // attendance completo antes desta Fase 1.5, quando ainda fazia parte
      // de DOMAIN_FIELDS[PONTO]). Sem o spread, esta gravação sobrescreveria
      // a linha inteira só com os 4 campos meta, apagando esse legado para
      // todo funcionário/data que este request específico não tocou.
      const pontoValue={
        ...freshPontoSlice,
        attendanceLocks:applied.data.attendanceLocks||{},
        unlockRequests:applied.data.unlockRequests||[],
        dailyCheckDate:applied.data.dailyCheckDate||"",
        attendanceOperationReceipts:applied.data.attendanceOperationReceipts||[],
      };
      // CORE já está travada nesta transação: cadastro, histórico, ponto e
      // recibo idempotente só são confirmados juntos. Nunca gravar um snapshot
      // de RH que foi lido antes do lock nem reatribuir pontos anteriores.
      if(applied.result.employeeAllocations?.length){
        const allocationValue={employees:applied.data.employees,changeLog:applied.data.changeLog};
        if(pontoKeyAlvo===KEY)Object.assign(pontoValue,allocationValue);
        else await transaction`
          update company_app_data
             set value=${transaction.json(encodeAppData({...decodeAppData(lockedCore.value),...allocationValue}))}::jsonb,
                 updated_at=clock_timestamp(), updated_by=null
           where company_id=${currentCompany()} and key=${KEY}
        `;
      }
      const correlationId=crypto.randomUUID();
      const [savedPonto]=await transaction`
        update company_app_data
           set value=${transaction.json(encodeAppData(pontoValue))}::jsonb,
               updated_at=clock_timestamp(), updated_by=null
         where company_id=${currentCompany()} and key=${pontoKeyAlvo}
         returning updated_at
      `;
      await transaction`
        insert into audit_events(
          company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,
          correlation_id,before_snapshot,after_snapshot,source
        ) values (
          ${currentCompany()},'company_app_data',${pontoKeyAlvo},${applied.audit?.action||command.action},
          ${String(usuario?.id||"system")},${String(usuario?.nome||usuario?.email||"Sistema")},
          ${correlationId},
          ${transaction.json(applied.audit?.before||{})}::jsonb,
          ${transaction.json(applied.audit?.after||{operationId:command.operationId})}::jsonb,
          'api/data'
        )
      `;

      // Um lançamento que MUDOU de obra nesta operação (previousObraId !==
      // obraId) precisa apagar sua cópia na linha da obra ANTIGA - senão ela
      // sobra como fantasma que pode vencer a cópia nova ao reconstruir
      // `attendance` na leitura. Achado de 02/09/2026 (ver server/
      // attendance-obra-routing.js: groupObraDeparturesByBucket).
      //
      // Achado de 04/09/2026: depender da ORDEM de escrita dentro desta
      // transação (tombstone antes do valor novo) não bastava - o
      // `updated_at` que a leitura usava para desempatar é da LINHA
      // inteira, compartilhado por todo funcionário/dia que mora nela, e
      // uma gravação alheia (outro funcionário, outra data) na MESMA obra
      // podia "refrescar" esse timestamp e fazer um tombstone antigo
      // parecer mais novo que o valor correto de outra linha. A correção
      // real é carimbar cada célula com `operationNow` (o instante deste
      // comando, não `clock_timestamp()` do Postgres) via
      // `withAttendanceSyncedAt`/`mergeAttendanceObjects` - a ordem entre
      // os dois blocos abaixo deixou de importar para a correção, mas
      // continua tombstone-antes-do-novo por clareza de leitura do código.
      const partidas=groupObraDeparturesByBucket(applied.result?.attendance);
      for(const [obraBucket,pares] of partidas){
        const key=`${PONTO_OBRA_KEY_PREFIX}${obraBucket}`;
        const [lockedObraAntiga]=await transaction`
          select value from company_app_data
           where company_id=${currentCompany()} and key=${key}
           for update
        `;
        if(!lockedObraAntiga)continue; // obra antiga nunca ganhou linha própria - nada a apagar
        const decodedAntiga=decodeAppData(lockedObraAntiga.value);
        const proximo=tombstoneAttendanceEntries(decodedAntiga?.attendance||{},pares,operationNow,decodedAntiga?.attendanceSyncedAt||{});
        await transaction`
          update company_app_data
             set value=${transaction.json(encodeAppData({attendance:proximo.attendance,attendanceSyncedAt:proximo.syncedAt}))}::jsonb,
                 updated_at=clock_timestamp(), updated_by=null
           where company_id=${currentCompany()} and key=${key}
        `;
      }

      // Uma linha por obra distinta tocada pelo lote - criada sob demanda
      // (insert ... on conflict do nothing + select for update logo em
      // seguida, para não haver corrida entre dois primeiros-escritores da
      // MESMA obra nova) e sempre mesclada contra o valor recém-travado via
      // applyEntriesToAttendance, nunca sobrescrita inteira. Não precisa de
      // um script de seed prévio: cada edição migra sozinha a célula
      // (funcionário,data) tocada, e a leitura (lerLinha) já mescla
      // corretamente linha-de-obra + sobra legada na linha de Ponto.
      const grupos=groupAttendanceEntriesByObra(applied.result?.attendance);
      for(const [obraBucket,entries] of grupos){
        const key=`${PONTO_OBRA_KEY_PREFIX}${obraBucket}`;
        await transaction`
          insert into company_app_data(company_id,key,value,updated_at,updated_by)
          values (${currentCompany()},${key},${transaction.json(encodeAppData({attendance:{}}))}::jsonb,clock_timestamp(),null)
          on conflict (company_id,key) do nothing
        `;
        const [lockedObra]=await transaction`
          select value from company_app_data
           where company_id=${currentCompany()} and key=${key}
           for update
        `;
        const decodedObra=decodeAppData(lockedObra.value);
        const proximo=applyEntriesToAttendance(decodedObra?.attendance||{},entries,applied.data.attendance,operationNow,decodedObra?.attendanceSyncedAt||{});
        await transaction`
          update company_app_data
             set value=${transaction.json(encodeAppData({attendance:proximo.attendance,attendanceSyncedAt:proximo.syncedAt}))}::jsonb,
                 updated_at=clock_timestamp(), updated_by=null
           where company_id=${currentCompany()} and key=${key}
        `;
      }

      return {kind:"save",result:applied.result,updatedAt:savedPonto.updated_at};
  }));
};

// Confere o PIN contra o hash guardado no próprio dataset
const conferirPin = (payload, userId, pin) => {
  const u = (payload?.usuarios || []).find(x => x.id === userId && x.active !== false);
  if (!u) return {usuario:null,upgradeHash:""};
  const verification=verifyAppPin(pin,u.pin);
  return {usuario:verification.ok?u:null,upgradeHash:verification.needsUpgrade?hashAppPin(pin):""};
};

const encontrarUsuarioAuth = (payload, authUser) => {
  if (!authUser) return null;
  const email = String(authUser.email || "").trim().toLowerCase();
  return (payload?.usuarios || []).find(u => u.active !== false &&
    (u.authUserId === authUser.id || (email && String(u.email || "").trim().toLowerCase() === email))) || null;
};

const igual = (a,b) => JSON.stringify(a) === JSON.stringify(b);

async function handler(req, res, {readOnlyReview=false,interOverlapProof}={}) {
  if (!URL || !SERVICE) {
    return res.status(503).json({
      error:"Persistência não configurada: SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausente.",
      code:"PERSISTENCE_ENV_MISSING",
    });
  }

  // Tempo por fase da requisição, devolvido em `Server-Timing` (ver
  // server/server-timing.js). Mostra no DevTools e em window.arcdTemposResumo()
  // onde cada ação gasta tempo.
  const cronometro=criarCronometro();
  anexarCronometro(res,cronometro);

  const ip = req.headers["x-forwarded-for"]?.split(",")[0] || "desconhecido";
  let { action=req.query?.action, userId, identificador, pin, accessToken, payload } = req.body || {};
  const getActions=new Set(["profiles","client-portal","pedido-aceite-ver","backup-create","backup-verify","ponto-tempo-verificar"]);
  if(req.method&&req.method!=="POST"&&!(req.method==="GET"&&getActions.has(action)))return res.status(405).json({error:"Método não permitido."});
  const managingLoginCookie=action==="auth-forget"||action==="auth-change-password"
    ||(action==="auth-login"&&typeof req.body?.rememberMe==="boolean")
    ||(action==="auth-refresh"&&req.body?.remembered===true);
  if(managingLoginCookie&&req.headers["sec-fetch-site"]&&req.headers["sec-fetch-site"]!=="same-origin"){
    return res.status(403).json({error:"Use a página de acesso da MARCELL para continuar."});
  }

  try {
    if(action==="client-error"){
      if(!aceitarErroCliente(ip))return res.status(429).json({error:"Limite de diagnósticos atingido."});
      console.error("[ARCD_CLIENT_ERROR]",JSON.stringify(sanitizeClientError(req.body)));
      return res.status(202).json({ok:true});
    }
    if(action==="backup-create"&&cronAutorizado(req))return res.status(200).json(await criarBackupOneDrive(req,"system:vercel-cron"));
    if(action==="backup-verify"&&cronAutorizado(req))return res.status(200).json(await verificarBackupOneDrive(req));
    // App "Ponto de Obra" (REP-P): ações próprias, sem rota nova na Vercel.
    // A gestão de ponto atual (attendance) não passa por aqui.
    if(ehAcaoPonto(action)){
      const comprovanteIndividual=action==="ponto-comprovantes-individuais";
      if(comprovanteIndividual){
        res.setHeader("Cache-Control","no-store");
        const limite=await rateLimitCentral(`ponto-comprovantes|${ip}`,"status");
        if(limite?.blocked)return res.status(429).json({error:"Muitas tentativas. Aguarde alguns minutos."});
      }
      // O código de pareamento tem 8 números: sem limite, dá para tentar em
      // série. Mesmo contador persistente do login, com assunto próprio.
      const pareamento=action==="ponto-parear";
      if(pareamento){
        const limite=await rateLimitCentral(`ponto-parear|${ip}`,"status");
        if(limite?.blocked)return res.status(429).json({error:"Muitas tentativas de pareamento. Aguarde alguns minutos."});
      }
      const resposta=await tratarAcaoPonto({action,body:req.body||{},headers:req.headers||{},cron:cronAutorizado(req)});
      if(comprovanteIndividual)await rateLimitCentral(`ponto-comprovantes|${ip}`,resposta.status===200?"success":"failure");
      if(pareamento)await rateLimitCentral(`ponto-parear|${ip}`,resposta.status===200?"success":"failure");
      return res.status(resposta.status).json(resposta.json);
    }
    if(action==="cotacao-fornecedor-ver"||action==="cotacao-fornecedor-responder"){
      const subject=`supplier-quote|${ip}`;
      const limit=await rateLimitCentral(subject,"status");
      if(limit?.blocked)return res.status(429).json({error:"Muitas tentativas. Aguarde e tente novamente."});
      const claims=verifyQuoteLink({key:quoteLinkKey(),token:req.body?.token,company:currentCompany()});
      if(!claims){await rateLimitCentral(subject,"failure");return res.status(404).json({error:"Link inválido ou vencido. Solicite outro a Compras."});}
      const line=await lerLinha(),access=quoteLinkAccess(line.payload,claims);
      if(!access){await rateLimitCentral(subject,"failure");return res.status(404).json({error:"A cotação foi alterada ou não está mais disponível."});}
      res.setHeader("Cache-Control","no-store");
      if(action==="cotacao-fornecedor-ver")return res.status(200).json({ok:true,cotacao:publicQuoteView(line.payload,access)});
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"O recebimento seguro está indisponível. Tente novamente mais tarde."});
      const actor={id:`fornecedor:${access.proposal.fornecedorId}`,nome:"Fornecedor pelo portal",role:"fornecedor"};
      const outcome=await executarMutacaoEmpresaBloqueada({actor,action:"supplier_quote_response",domain:rowForOperationalCommand(OPERATIONAL_COMMAND.QUOTATION_SAVED),linha:line,
        mutate:async({payload:current,updatedAt})=>{
          const locked=quoteLinkAccess(current,claims);
          if(!locked)return {kind:"error",status:409,error:"A cotação mudou. Solicite outro link."};
          const result=storeSupplierResponse(current,{quoteId:claims.q,proposalId:claims.p,responseId:locked.responseId,scope:locked.scope,body:req.body||{}});
          if(!result.ok)return {kind:"error",status:409,error:result.reason};
          if(result.idempotent)return {kind:"idempotent",data:current,updatedAt};
          return {kind:"save",data:result.data,basePayload:current,before:{quoteId:claims.q},after:{quoteId:claims.q,responseId:locked.responseId,status:"pendente"}};
        }});
      if(outcome.kind==="error"){await rateLimitCentral(subject,"failure");return res.status(outcome.status||409).json({error:outcome.error});}
      await sincronizarCotacaoAoVivo({companyId:currentCompany(),quoteId:claims.q,mergedData:outcome.data,actor});
      return res.status(200).json({ok:true,status:"pendente"});
    }
    // Link de aceite do pedido (fornecedor, sem login). O código é assinado e
    // não fica guardado; cada tentativa conta no limite persistente por IP.
    if(action==="pedido-aceite-ver"||action==="pedido-aceite-confirmar"){
      const sujeito=`pedido-aceite|${ip}`;
      const limite=await rateLimitCentral(sujeito,"status");
      if(limite?.blocked)return res.status(429).json({error:"Muitas tentativas. Aguarde alguns minutos e tente de novo."});
      const key=chaveLinkAceite();
      // Código inválido ou vencido não chega a ler a base da empresa.
      if(!verificarTokenAceite({key,token:req.body?.token}).ok){
        await rateLimitCentral(sujeito,"failure");
        return res.status(404).json({error:avaliarAcessoAceite({key,token:req.body?.token,data:{}}).error});
      }
      const linhaAceite=await lerLinha();
      const acesso=avaliarAcessoAceite({key,token:req.body?.token,data:linhaAceite.payload});
      if(acesso.falha){
        await rateLimitCentral(sujeito,"failure");
        return res.status(acesso.status).json({error:acesso.error});
      }
      // Acerto não zera o contador de falhas do IP.
      if(action==="pedido-aceite-ver"){
        return res.status(200).json({ok:true,situacao:acesso.situacao,expiraEm:acesso.verificado.expiraEm,
          pedido:visaoPublicaPedido(linhaAceite.payload,acesso.pedido)});
      }
      const preparado=comandoAceitePorLink({...acesso,body:req.body||{}});
      if(preparado.error)return res.status(preparado.status).json({error:preparado.error});
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"O aceite está temporariamente indisponível."});
      const outcome=await executarMutacaoEmpresaBloqueada({
        actor:preparado.actor,action:"supplier_order_accepted_by_link",
        domain:rowForOperationalCommand(OPERATIONAL_COMMAND.PURCHASE_ORDER_SUPPLIER_ACCEPTED),
        linha:linhaAceite,
        mutate:async({payload:current,updatedAt})=>{
          // Confere de novo sobre a linha travada: o pedido pode ter mudado.
          const travado=avaliarAcessoAceite({key,token:req.body?.token,data:current});
          const novo=travado.falha?travado:comandoAceitePorLink({...travado,body:req.body||{}});
          if(novo.error)return {kind:"error",status:novo.status,error:novo.error};
          const command={type:OPERATIONAL_COMMAND.PURCHASE_ORDER_SUPPLIER_ACCEPTED,...novo.command};
          const executed=applyOperationalCommand(current,command);
          if(!executed.ok)return {kind:"error",status:409,error:executed.reason,currentUpdatedAt:updatedAt};
          if(executed.idempotent)return {kind:"idempotent",data:current,updatedAt};
          return {kind:"save",data:executed.data,basePayload:current,
            before:{command:command.type,entityId:command.payload.orderId},
            after:{command:command.type,idempotencyKey:command.idempotencyKey}};
        },
      });
      if(outcome.kind==="error")return res.status(outcome.status||409).json({error:outcome.error});
      if(outcome.kind==="save"){
        await sincronizarPedidoAoVivo({companyId:currentCompany(),orderId:acesso.verificado.orderId,
          mergedData:outcome.data,actor:preparado.actor});
      }
      return res.status(200).json({ok:true});
    }
    if (action === "client-portal") {
      const { payload } = await lerLinha();
      const result = await readLegacyClientPortal({
        data:payload,request:req.body,companyId:currentCompany(),storage:db.storage,
        equalTokens:(left,right)=>crypto.timingSafeEqual(Buffer.from(left),Buffer.from(right)),
      });
      return res.status(result.status).json(result.body);
    }

    if (action === "auth-login" || action === "auth-change-password") {
      res.setHeader("Cache-Control","private, no-store");
      const email=String(req.body?.email||"").trim().toLowerCase();
      const password=String(req.body?.password||"");
      const changingPassword=action==="auth-change-password";
      const newPassword=String(req.body?.newPassword||"");
      if(changingPassword&&(newPassword.length<8||password===newPassword)){
        return res.status(400).json({error:"Escolha uma senha diferente da atual, com pelo menos 8 caracteres."});
      }
      if(changingPassword&&Buffer.byteLength(newPassword,"utf8")>72){
        return res.status(400).json({error:"A nova senha é longa demais. Use uma senha mais curta."});
      }
      const authSubject=`${ip}|email:${email||"unknown"}`;
      const limiteCentral=await rateLimitCentral(authSubject,"status");
      if(limiteCentral?.blocked||bloqueado(authSubject)){
        return res.status(429).json({error:"Muitas tentativas. Aguarde 5 minutos."});
      }
      const {data:auth,error}=await authDb.auth.signInWithPassword({email,password});
      if(error||!auth?.session){
        registrarFalha(authSubject);
        await rateLimitCentral(authSubject,"failure");
        return res.status(401).json({error:"E-mail ou senha inválidos."});
      }
      const {payload:p,updatedAt}=await lerLinha();
      // signInWithPassword já devolve um usuário autenticado pelo Supabase.
      // Consultá-lo novamente com getUser adicionava uma viagem de rede inteira
      // ao login sem aumentar a segurança desta mesma requisição.
      const usuario=encontrarUsuarioAuth(p,auth.user||auth.session.user);
      if(!usuario)return res.status(403).json({error:"Conta sem vínculo com um operador ativo do ArcD."});
      limparFalhas(authSubject);
      await rateLimitCentral(authSubject,"success");
      if(changingPassword){
        const identity=auth.user||auth.session.user;
        const {error:changeError}=await authDb.auth.admin.updateUserById(identity.id,{password:newPassword});
        if(changeError)return res.status(400).json({error:"Não foi possível salvar a nova senha. Confira os requisitos e tente novamente."});
        await authDb.auth.admin.signOut(auth.session.access_token,"global").catch(()=>{});
        clearRememberedLogin(res);
        return res.status(200).json({ok:true});
      }
      const completo=await anexarCustosArquivados(p);
      const remembered=req.body?.rememberMe===true&&writeRememberedLogin(res,rememberedLoginKey,auth.session.refresh_token);
      if(req.body?.rememberMe===false)clearRememberedLogin(res);
      return res.status(200).json({data:projectDataForUser(completo,usuario),updatedAt,usuario:publicUser(usuario),accessToken:auth.session.access_token,
        ...(remembered?{remembered:true}:{refreshToken:auth.session.refresh_token})});
    }

    if (action === "auth-refresh") {
      res.setHeader("Cache-Control","private, no-store");
      const remembered=req.body?.remembered===true;
      const saved=remembered?readRememberedLogin(req,rememberedLoginKey):null;
      if(remembered&&!saved)return res.status(401).json({error:"Sessão expirada."});
      const {data:auth,error}=await authDb.auth.refreshSession({refresh_token:saved?.refreshToken||String(req.body?.refreshToken||"")});
      if(error||!auth?.session)return res.status(401).json({error:"Sessão expirada."});
      if(saved){
        const {payload:p}=await lerLinha();
        const usuario=encontrarUsuarioAuth(p,auth.user||auth.session.user);
        if(!usuario)return res.status(403).json({error:"Sessão sem vínculo com um operador ativo."});
        if(!writeRememberedLogin(res,rememberedLoginKey,auth.session.refresh_token,Date.now(),saved.until))return res.status(401).json({error:"Sessão expirada."});
        return res.status(200).json({accessToken:auth.session.access_token,userId:usuario.id});
      }
      return res.status(200).json({accessToken:auth.session.access_token,refreshToken:auth.session.refresh_token});
    }

    if (action === "auth-forget") {
      res.setHeader("Cache-Control","private, no-store");
      const saved=readRememberedLogin(req,rememberedLoginKey);
      clearRememberedLogin(res);
      if(saved){
        const {data:auth}=await authDb.auth.refreshSession({refresh_token:saved.refreshToken});
        if(auth?.session)await authDb.auth.admin.signOut(auth.session.access_token,"local");
      }
      return res.status(200).json({ok:true});
    }

    // ── 1. Estado público do primeiro acesso ──────────────────────
    // O login não publica nomes, IDs ou papéis antes da autenticação.
    if (action === "profiles") {
      let indice=await lerIndicePerfis();
      if(!indice){const {payload:p}=await lerLinha();indice=compactProfiles(p);await salvarIndicePerfis(p);}
      return res.status(200).json(respostaPerfisPublica(indice));
    }

    // ── 2. Primeiro acesso: cria o admin inicial ───────────────────
    //
    // ATENÇÃO — este trecho já teve um bug que destruía dados.
    //
    // A versão errada fazia `value = payload`, ou seja, gravava por cima da
    // linha o dataset VAZIO que o navegador manda (só com o admin recém-criado).
    // Se a empresa já tivesse obras, funcionários e pontos lançados, mas ainda
    // nenhum usuário com PIN, o "Primeiro acesso" apagaria TUDO.
    //
    // Agora o admin é MESCLADO no que já existe. A base atual é a verdade;
    // o cliente só contribui com o usuário. Nenhum outro campo é tocado.
    if (action === "setup") {
      const { payload: existente } = await lerLinha();

      if ((existente?.usuarios || []).length > 0) {
        return res.status(409).json({ error: "Já existe usuário. Setup encerrado." });
      }

      const recebido = (payload?.usuarios || [])[0];
      const pinInicial=String(recebido?.pinPlain||"");
      if (!recebido?.id || pinInicial.length<4) {
        return res.status(400).json({ error: "Dados do administrador incompletos." });
      }
      const {pinPlain:_,...camposUsuario}=recebido;
      const novoUsuario={...camposUsuario,pin:hashAppPin(pinInicial)};

      // Se já há dados, PRESERVA tudo e só acrescenta o usuário.
      // Se a linha está vazia/inexistente, aí sim usa o payload como base.
      const temDados = existente && Object.keys(existente).length > 0;
      const base = temDados
        ? { ...existente, usuarios: [novoUsuario] }
        : { ...(payload || {}), usuarios: [novoUsuario] };

      const agora = new Date().toISOString();

      if (!existente) {
        await db.from("company_app_data")
          .insert({ company_id: currentCompany(), key: KEY, value: encodeAppData(base), updated_at: agora });
      } else {
        await db.from("company_app_data")
          .update({ value: encodeAppData(base), updated_at: agora })
          .eq("company_id", currentCompany()).eq("key", KEY);
      }
      await salvarIndicePerfis(base);

      const novo = await lerLinha();
      return res.status(200).json({ data: novo.payload, updatedAt: novo.updatedAt });
    }

    // ── Daqui pra baixo, sessão individual ou PIN de transição ─────
    // Token JWT válido não participa do contador de tentativas de PIN. Isso
    // impede que falhas de outra pessoa no mesmo NAT bloqueiem sessões ativas.
    const usaPin=!accessToken;
    if(usaPin){
      const limiteCentral=await rateLimitCentral(ip,"status");
      if (limiteCentral?.blocked||bloqueado(ip)) {
        return res.status(429).json({ error: "Muitas tentativas. Aguarde 5 minutos." });
      }
    }

    // Autenticar só exige a linha core (os `usuarios` moram nela). A validação
    // do token não depende dessa leitura e corre em paralelo com ela. As demais
    // linhas do dataset só são baixadas depois que a sessão é aceita: uma
    // chamada sem sessão válida nunca paga a leitura completa.
    const [nucleo,tokenAuth] = await Promise.all([
      lerNucleo(),
      validarToken(accessToken),
    ]);
    // Sessões PIN existentes continuam enviando userId. O primeiro login
    // resolve o identificador apenas aqui, sem oferecer uma consulta pública.
    const pinUserId=usaPin?(userId||resolverUsuarioPorIdentificador(nucleo.payload?.usuarios,identificador)?.id||""):"";
    const limiteUsuario=usaPin
      ? (pinUserId?assuntoLimitePinUsuario(pinUserId):`pin-identificador|${normalizarIdentificador(identificador)}`)
      : "";
    if(usaPin){
      const limite=await rateLimitCentral(limiteUsuario,"status");
      if(limite?.blocked||bloqueado(limiteUsuario))return res.status(429).json({error:"Muitas tentativas. Aguarde 5 minutos."});
    }
    cronometro.marcar("auth");
    const pinAuth=usaPin?conferirPin(nucleo.payload,pinUserId,pin):{usuario:null,upgradeHash:""};
    const authenticatedUser = (!tokenAuth.error&&tokenAuth.data?.user?encontrarUsuarioAuth(nucleo.payload,tokenAuth.data.user):null) || pinAuth.usuario;

    if (!authenticatedUser) {
      if(usaPin){
        registrarFalha(ip);
        registrarFalha(limiteUsuario);
        await Promise.all([
          rateLimitCentral(ip,"failure"),
          rateLimitCentral(limiteUsuario,"failure"),
        ]);
      }
      return res.status(401).json({ error: "Sessão inválida ou PIN incorreto." });
    }
    const usuario=resolveOperatorProfile(authenticatedUser,req.body?.operatorProfile);
    if(!usuario)return res.status(403).json({code:"OPERATOR_PROFILE_FORBIDDEN",error:"Este perfil não está liberado para sua conta nesta empresa."});
    // Sessão aceita: completa a leitura do dataset. O contador de tentativas
    // do PIN é uma chamada de rede independente e segue em paralelo.
    const [linha] = await Promise.all([
      completarLinha(nucleo),
      usaPin ? rateLimitCentral(ip,"success") : null,
      usaPin ? rateLimitCentral(limiteUsuario,"success") : null,
    ]);
    cronometro.marcar("leitura");
    let { payload: atual, updatedAt, rowVersions, rowVersionsPontoObra } = linha;
    if(atual?.rentalCompanyTransfer?.status==='active'&&!process.env.POSTGRES_URL_NON_POOLING&&['save','save-sections','operational-command','reconciliation-command'].includes(action))return res.status(503).json({error:'A integração de locações entre empresas exige persistência transacional.'});
    if(usaPin){
      limparFalhas(ip);
      limparFalhas(limiteUsuario);
      if(pinAuth.upgradeHash){
        const atualizado={...atual,usuarios:(atual.usuarios||[]).map(item=>item.id===usuario.id?{...item,pin:pinAuth.upgradeHash}:item)};
        const migration=await salvarComAuditoria({
          expectedUpdatedAt:updatedAt,value:atualizado,rowVersions,actor:usuario,action:"auth_pin_upgraded",
          before:{userId:usuario.id,algorithm:"sha256"},after:{userId:usuario.id,algorithm:"scrypt-v1"},
        });
        if(migration.applied){
          atual=atualizado;
          updatedAt=migration.updatedAt;
          await salvarIndicePerfis(atualizado);
        }
      }
    }

    if(action==="d4-profile-read"||action==="d4-profile-save"){
      if(!canManageD4Profiles(usuario))return res.status(403).json({error:"Somente o administrador com acesso geral na empresa pode gerenciar restrições."});
      const {targetUserId}=req.body||{};
      if(typeof targetUserId!=="string"||!targetUserId||targetUserId.length>200)return res.status(400).json({error:"Selecione um membro válido."});
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"A configuração de restrições está indisponível. Tente novamente mais tarde."});
      if(action==="d4-profile-read"){
        const access=d4ProfileAccess(atual,usuario.id,targetUserId);
        if(access.kind==="error")return res.status(access.status).json({error:access.error});
        const history=await comSql(sql=>sql`
          select id,created_at as "createdAt",actor_name as "actorName",
                 before_snapshot->'restrictions' as "previous",
                 after_snapshot->'restrictions' as "current",
                 after_snapshot->>'reason' as reason
            from audit_events
           where company_id=${currentCompany()} and action=${D4_PROFILE_AUDIT}
             and after_snapshot->>'userId'=${targetUserId}
           order by created_at desc,id desc limit 20
        `);
        return res.status(200).json({ok:true,profile:access.profile,history});
      }
      const outcome=await executarMutacaoEmpresaBloqueada({
        actor:usuario,action:D4_PROFILE_AUDIT,linha:{payload:atual,rowVersions},
        mutate:({payload})=>applyD4ProfileRestrictions(payload,usuario.id,req.body),
      });
      if(outcome.kind==="error")return res.status(outcome.status).json({error:outcome.error});
      const actor=outcome.data?.usuarios.find(item=>item.id===usuario.id)||usuario;
      return res.status(200).json({ok:true,profile:outcome.profile,unchanged:outcome.kind==="unchanged",
        ...(outcome.kind==="save"?{data:projectDataForUser(outcome.data,actor),updatedAt:outcome.updatedAt}:{})});
    }

    if(action==="budget-composition-preview"||action==="budget-composition-apply"){
      const input=req.body||{};
      if([input.budgetId,input.itemId].some(id=>typeof id!=="string"||!id||id.length>200))return res.status(400).json({error:"Selecione um orçamento e um item válidos."});
      const preview=previewBudgetComposition(atual,usuario.id,input);
      if(preview.kind==="error")return res.status(preview.status).json({error:preview.error});
      if(action==="budget-composition-preview"){
        const {budget,item,compositions,version}=preview;
        return res.status(200).json({ok:true,version,compositions,
          budget:{name:budget.nome,number:budget.versionNumber||1,workName:(atual.obras||[]).find(work=>work.id===budget.obraId)?.name||"Obra não localizada"},
          item:{label:item.descricao,code:item.codigo,unit:item.unidade,quantity:item.quantidade,price:item.precoUnit}});
      }
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"A aplicação de composição está indisponível. Tente novamente mais tarde."});
      const outcome=await executarMutacaoMultiLinha({
        actor:usuario,action:"budget_composition_applied",domains:[DOMAIN_ROW.ORCAMENTOS],linha:{payload:atual,rowVersions,linhasBrutas:linha.linhasBrutas},
        mutate:({payload,updatedAt:currentVersion})=>({
          updatedAt:currentVersion,...applyBudgetComposition(payload,usuario.id,input,new Date().toISOString()),
        }),
      });
      if(outcome.kind==="error")return res.status(outcome.status).json({error:outcome.error});
      return res.status(200).json({ok:true,unchanged:outcome.kind==="unchanged",updatedAt:outcome.updatedAt,
        sections:projectChangedSectionsPatch({},{orcamentos:outcome.data.orcamentos},usuario)});
    }

    if(action==="auth-pin-set"){
      if(usuario.role!=="admin")return res.status(403).json({error:"Apenas administradores podem definir o PIN de operadores."});
      const targetUserId=String(req.body?.targetUserId||"");
      const newPin=String(req.body?.newPin||"");
      if(newPin.length<4||newPin.length>12||!/^[0-9]+$/.test(newPin))return res.status(400).json({error:"O PIN deve conter entre 4 e 12 dígitos."});
      const outcome=await executarMutacaoEmpresaBloqueada({
        actor:usuario,action:"auth_pin_set",financial:false,
        linha:{payload:atual,rowVersions},
        mutate:async({payload:current})=>{
          const target=(current.usuarios||[]).find(item=>String(item.id)===targetUserId);
          if(!target)return {kind:"error",status:404,error:"Operador não encontrado."};
          return {
            kind:"save",
            data:{...current,usuarios:(current.usuarios||[]).map(item=>String(item.id)===targetUserId?{...item,pin:hashAppPin(newPin)}:item)},
            before:{userId:targetUserId,credentialChanged:true},after:{userId:targetUserId,algorithm:"scrypt-v1"},
          };
        },
      });
      if(outcome.kind==="error")return res.status(outcome.status||400).json({error:outcome.error});
      await salvarIndicePerfis(outcome.data);
      return res.status(200).json({ok:true,data:projectDataForUser(outcome.data,usuario),updatedAt:outcome.updatedAt});
    }

    if (action === "auth-provision") {
      if(usuario.role!=="admin")return res.status(403).json({error:"Apenas administradores podem ativar contas."});
      const alvo=(atual.usuarios||[]).find(u=>u.id===req.body?.targetUserId);
      const email=String(alvo?.email||"").trim().toLowerCase(), password=String(req.body?.password||"");
      if(!alvo||!email)return res.status(400).json({error:"Cadastre um e-mail válido para o operador."});
      if(password.length<8)return res.status(400).json({error:"A senha temporária deve ter ao menos 8 caracteres."});
      let authId=alvo.authUserId||"";
      if(authId){
        const {error}=await authDb.auth.admin.updateUserById(authId,{email,password,email_confirm:true,user_metadata:{arcdUserId:alvo.id,nome:alvo.nome}});
        if(error)return res.status(400).json({error:error.message});
      }else{
        // A conta pode ter sido criada antes da implantação do vínculo
        // authUserId (ou diretamente no painel do Supabase). Nesse caso não
        // tentamos cadastrar o mesmo e-mail novamente: localizamos a conta,
        // redefinimos a senha e passamos a vinculá-la ao operador do ArcD.
        const {data:listagem,error:erroLista}=await authDb.auth.admin.listUsers({page:1,perPage:1000});
        if(erroLista)return res.status(400).json({error:erroLista.message});
        const existente=(listagem?.users||[]).find(u=>String(u.email||"").trim().toLowerCase()===email);
        if(existente){
          const vinculo=(atual.usuarios||[]).find(u=>u.id!==alvo.id&&u.authUserId===existente.id);
          if(vinculo)return res.status(409).json({error:`Este e-mail já está vinculado ao operador ${vinculo.nome}.`});
          authId=existente.id;
          const {error}=await authDb.auth.admin.updateUserById(authId,{email,password,email_confirm:true,user_metadata:{...(existente.user_metadata||{}),arcdUserId:alvo.id,nome:alvo.nome}});
          if(error)return res.status(400).json({error:error.message});
        }else{
          const {data:criado,error}=await authDb.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{arcdUserId:alvo.id,nome:alvo.nome}});
          if(error)return res.status(400).json({error:error.message});
          authId=criado.user.id;
        }
      }
      if(process.env.POSTGRES_URL_NON_POOLING){
        const outcome=await executarMutacaoEmpresaBloqueada({
          actor:usuario,action:"auth_provision",
          linha:{payload:atual,rowVersions},
          mutate:async({payload:current})=>{
            const vigente=(current.usuarios||[]).find(u=>u.id===alvo.id);
            if(!vigente)return {kind:"error",status:409,error:"O operador foi removido durante a ativação da conta."};
            const linked={...vigente,authUserId:authId,email};
            return {
              kind:"save",
              data:{...current,usuarios:(current.usuarios||[]).map(u=>u.id===vigente.id?linked:u)},
              before:{usuario:{id:vigente.id,email:vigente.email||"",authUserId:vigente.authUserId||""}},
              after:{usuario:{id:linked.id,email:linked.email,authUserId:linked.authUserId}},
            };
          },
        });
        if(outcome.kind==="error")return res.status(outcome.status||409).json({error:outcome.error});
        await salvarIndicePerfis(outcome.data);
        return res.status(200).json({ok:true,data:outcome.data,updatedAt:outcome.updatedAt});
      }
      const novo={...atual,usuarios:(atual.usuarios||[]).map(u=>u.id===alvo.id?{...u,authUserId:authId,email}:u)};
      const agora=new Date().toISOString();
      const {data:gravado,error}=await db.from("company_app_data").update({value:encodeAppData(coreFieldsOnly(novo,rowVersions)),updated_at:agora}).eq("company_id",currentCompany()).eq("key",KEY).select("updated_at").maybeSingle();
      if(error)throw error;
      await salvarIndicePerfis(novo);
      return res.status(200).json({ok:true,data:novo,updatedAt:gravado?.updated_at||agora});
    }

    if (action === "client-portal-admin") {
      const result=await executeClientPortalAdmin({db,companyId:currentCompany(),data:atual,actor:usuario,body:req.body});
      const {status,...body}=result;
      return res.status(status).json(body);
    }

    // Prévia do fechamento: mesma semântica do fechamento autoritativo,
    // porém sem RPC e sem qualquer escrita. A confirmação sempre recalcula
    // a fotografia dentro da transação; o navegador nunca fecha a partir
    // dos números retornados por esta consulta.
    if(action==="financial-reopen-period"){
      res.setHeader("Cache-Control","private, no-store");
      if(!canReopenMonthlyClosing(usuario)||!podeAcessarAba(usuario,"dre_emp")||!podeAcessarAba(usuario,"conc")){
        return res.status(403).json({error:"A reabertura exige um perfil Financeiro com acesso à Conciliação e ao DRE da empresa."});
      }
      if(!process.env.POSTGRES_URL_NON_POOLING){
        return res.status(503).json({error:"A revisão exige a conexão transacional do servidor."});
      }
      const {closingId,reason,password}=req.body||{};
      if(typeof closingId!=="string"||!closingId||closingId.length>250||typeof password!=="string"||!password||password.length>1024){
        return res.status(400).json({error:"Informe o fechamento e a senha da sua conta do Financeiro."});
      }
      const preview=prepareMonthlyClosingRevision(atual,{closingId,reason},usuario);
      if(!preview.ok)return res.status(preview.status).json({error:preview.error});
      const subject=`financial-reopen-period|${usuario.id}`;
      const limit=await rateLimitCentral(subject,"status");
      if(limit?.blocked||bloqueado(subject))return res.status(429).json({error:"Muitas tentativas. Aguarde 5 minutos."});
      const credentialClient=createClient(URL,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}});
      const {data:proof,error:credentialError}=await credentialClient.auth.signInWithPassword({email:usuario.email,password});
      const identity=proof?.user||proof?.session?.user;
      if(proof?.session?.access_token)await credentialClient.auth.admin.signOut(proof.session.access_token,"local").catch(()=>{});
      if(credentialError||!proof?.session||encontrarUsuarioAuth(atual,identity)?.id!==usuario.id
        ||(usuario.authUserId&&identity?.id!==usuario.authUserId)){
        registrarFalha(subject);
        await rateLimitCentral(subject,"failure");
        return res.status(422).json({error:"Senha da conta do Financeiro não confirmada."});
      }
      limparFalhas(subject);
      await rateLimitCentral(subject,"success");
      try {
        const outcome=await executarMutacaoMultiLinha({
          actor:usuario,action:"financial_reopen_accounting_period",domains:[DOMAIN_ROW.CORE],linha,
          mutate:async({payload:current,transaction})=>{
            const actor=resolveOperatorProfile(encontrarUsuarioAuth(current,identity),req.body?.operatorProfile);
            if(actor?.id!==usuario.id||(actor.authUserId&&actor.authUserId!==identity.id)
              ||!podeAcessarAba(actor,"dre_emp")||!podeAcessarAba(actor,"conc")){
              return {kind:"error",status:403,error:"O acesso do Financeiro mudou. Verifique o perfil da conta."};
            }
            const revised=prepareMonthlyClosingRevision(current,{closingId,reason},actor);
            if(!revised.ok)return {kind:"error",status:revised.status,error:revised.error};
            const {startsOn,endsOn,competencia}=revised.period;
            await transaction`select pg_advisory_xact_lock(hashtextextended(${`${currentCompany()}:financial-shadow-sync`},0))`;
            const [row]=await transaction`
              update accounting_periods set status='open'
               where company_id=${currentCompany()} and starts_on=${startsOn}::date
                 and ends_on=${endsOn}::date and status='closed'
              returning id
            `;
            if(!row)return {kind:"error",status:409,error:"O período do razão não corresponde ao fechamento. Nada foi reaberto."};
            return {kind:"save",data:revised.data,basePayload:current,
              before:{competencia,closingId,status:"fechado"},
              after:{competencia,closingId,status:"reaberto",revision:revised.closing.revision},
            };
          },
        });
        if(outcome.kind==="error")return res.status(outcome.status||409).json({error:outcome.error});
        return res.status(200).json({ok:true,updatedAt:outcome.updatedAt,sections:projectChangedSectionsPatch(outcome.basePayload,outcome.data,usuario)});
      }catch{
        return res.status(409).json({error:"A reabertura não foi efetivada. Atualize a consulta antes de tentar novamente."});
      }
    }

    if(action==="financial-closing-preview"){
      if(usuario.role!=="admin"||usuario.obraId){
        return res.status(403).json({error:"A prévia de fechamento exige administrador sem restrição de obra."});
      }
      const command={
        type:"CLOSE_ACCOUNTING_PERIOD",
        payload:{
          startsOn:String(req.body?.startsOn||""),
          endsOn:String(req.body?.endsOn||""),
        },
      };
      const period=monthlyClosingPeriodFromCommand(command);
      if(!period.ok)return res.status(400).json({error:period.error});

      // Competência já encerrada deve ser consultável pela fotografia histórica
      // mesmo que o razão vivo de meses posteriores tenha pendências novas.
      const stored=previewMonthlyFinancialClosing({
        data:atual,command,actor:usuario,requireCanonicalDre:true,
      });
      if(stored?.ok&&stored.alreadyClosed){
        return res.status(200).json({
          ok:true,source:"closed_snapshot",engineEnforced:FINANCIAL_ENGINE_ENFORCE,
          period:stored.period,closing:stored.closing,conference:stored.conference,
          alreadyClosed:true,
          sourceRevision:stored.closing?.snapshot?.canonicalDre?.sourceRevision||"",
          canonicalRevision:stored.closing?.snapshot?.canonicalDre?.canonicalRevision||"",
          projectionVersion:stored.closing?.snapshot?.canonicalDre?.projectionVersion||"",
        });
      }

      const fonteFinanceira=await exigirCustosArquivados(atual);
      const canonical=await loadCanonicalDre(db,currentCompany());
      if(canonical.issues.length){
        return res.status(409).json({
          error:"Existem títulos canônicos sem classificação suficiente para fechar o DRE.",
          canonicalIssues:canonical.issues,
        });
      }
      const [year,monthNumber]=period.competencia.split("-").map(Number);
      const dreRow=buildRequestedDreProjectionRows(fonteFinanceira,[{
        year,month:monthNumber-1,period:"mes",scope:"company_dre",includeMemorial:true,
      }],canonical.events)[0];
      if(!dreRow?.payload){
        return res.status(409).json({error:"Não foi possível materializar o DRE canônico da competência."});
      }
      const canonicalDreSnapshot={
        sourceId:dreRow.sourceId,
        canonicalRevision:canonical.revision,
        sourceRevision:dreSourceRevision({
          updatedAt,rowVersions,rowVersionsPontoObra,
        }),
        projectionVersion:DRE_PROJECTION_VERSION,
        payload:dreRow.payload,
      };
      const preview=previewMonthlyFinancialClosing({
        data:fonteFinanceira,
        command,
        actor:usuario,
        supplementalEvents:canonical.events,
        canonicalDreSnapshot,
        requireCanonicalDre:true,
        now:new Date().toISOString(),
      });
      if(!preview?.ok){
        return res.status(409).json({
          error:preview?.error||"A competência não pode ser fechada.",
          ...(preview?.conference?{conference:preview.conference}:{}),
        });
      }
      return res.status(200).json({
        ok:true,
        source:"canonical_ledger",
        engineEnforced:FINANCIAL_ENGINE_ENFORCE,
        period:preview.period,
        closing:preview.closing,
        conference:preview.conference,
        controls:preview.controls,
        alreadyClosed:!!preview.alreadyClosed,
        sourceRevision:canonicalDreSnapshot.sourceRevision,
        canonicalRevision:canonical.revision,
        projectionVersion:DRE_PROJECTION_VERSION,
      });
    }

    // Motor Financeiro Canônico: o navegador envia somente o comando. A RPC
    // faz bloqueios, idempotência, saldo, evento, auditoria e outbox na mesma
    // transação PostgreSQL. Mantido nesta rota para caber no plano Hobby da
    // Vercel sem criar uma 13ª função serverless.
    if (action === "financial-command") {
      const command=req.body?.command||{};
      const authzFin=authorizeFinancialCommand(command.type,usuario.role);
      if(!authzFin.ok)return res.status(authzFin.status).json({error:authzFin.error});
      if(!/^[a-zA-Z0-9_-]{16,200}$/.test(String(command.idempotencyKey||"")))return res.status(400).json({error:"Chave de idempotência inválida."});
      if(usuario.obraId)return res.status(403).json({error:"Comandos diretos do razão exigem um perfil financeiro sem restrição de obra."});
      const validationError=validateNativeDreCommand(command);
      if(validationError)return res.status(400).json({error:validationError});
      if(["REGISTER_SETTLEMENT","REVERSE_SETTLEMENT"].includes(command.type)){
        let titleId=command.payload?.titleId;
        if(command.type==="REVERSE_SETTLEMENT"){
          const {data:settlement,error:lookupError}=await db.from("settlements").select("title_id").eq("company_id",currentCompany()).eq("id",command.payload?.settlementId).maybeSingle();
          if(lookupError)throw lookupError;
          titleId=settlement?.title_id;
        }
        if(titleId){
          const {data:title,error:lookupError}=await db.from("financial_titles").select("metadata").eq("company_id",currentCompany()).eq("id",titleId).maybeSingle();
          if(lookupError)throw lookupError;
          if(title?.metadata?.legacyId)return res.status(409).json({error:"Este pagamento pertence a um módulo operacional. Use o comando de origem para preservar a integração com o DRE."});
        }
      }
      if(command.type==="CLOSE_ACCOUNTING_PERIOD"){
        if(!process.env.POSTGRES_URL_NON_POOLING){
          return res.status(503).json({
            error:"O fechamento mensal exige a conexão transacional do servidor. Nenhum fechamento foi salvo.",
            code:"FINANCIAL_CLOSING_TRANSACTION_REQUIRED",
          });
        }
        try{
          const outcome=await executarMutacaoMultiLinha({
            actor:usuario,
            action:"financial_close_accounting_period",
            financial:true,
            // O fechamento lê e trava todos os domínios que alimentam o DRE,
            // mas grava somente a core, onde vive fechamentosFinanceiros.
            domains:[DOMAIN_ROW.CORE,...SPLITTABLE_DOMAINS],
            writeDomains:[DOMAIN_ROW.CORE],
            linha,
            mutate:async({
              payload:current,updatedAt:lockedUpdatedAt,transaction,rowVersions:lockedRowVersions,
            })=>{
              const period=monthlyClosingPeriodFromCommand(command);
              if(!period.ok)return {kind:"error",status:400,error:period.error};
              // Serializa o fechamento com toda carga/sincronização do razão.
              // O save transacional financeiro usa a mesma chave depois de
              // travar a core; a ordem permanece core -> advisory em ambos.
              await transaction`
                select pg_advisory_xact_lock(
                  hashtextextended(${`${currentCompany()}:financial-shadow-sync`},0)
                )
              `;
              const executeCanonicalClosing=async()=>{
                const [executed]=await transaction`
                  select financial_execute_command(
                    ${currentCompany()},
                    ${String(usuario.id||"")},
                    ${transaction.json(command)}::jsonb
                  ) as result
                `;
                return executed?.result;
              };
              const validateClosingReplay=async closing=>{
                const [receipt]=await transaction`
                  select 1 from idempotency_records
                   where company_id=${currentCompany()} and command_key=${command.idempotencyKey}
                `;
                if(!receipt)return {kind:"error",status:409,error:"Fechamento sem recibo canônico. Confira o histórico antes de tentar novamente."};
                const result=await executeCanonicalClosing();
                if(!result?.ok||result?.idempotent!==true)throw new Error("O razão canônico não confirmou o reenvio do fechamento.");
                return {kind:"idempotent",data:current,updatedAt:lockedUpdatedAt,closing,result};
              };
              const replayProbe=prepareMonthlyFinancialClosing({
                data:current,command,actor:usuario,requireCanonicalDre:true,
              });
              if(replayProbe?.ok&&replayProbe.idempotent)return validateClosingReplay(replayProbe.closing);
              if(replayProbe?.ok===false&&(replayProbe.staleAttempt||/já possui fechamento auditável/i.test(String(replayProbe.error||"")))){
                return {kind:"error",status:409,error:replayProbe.error};
              }

              // Ponto por obra alimenta custo de mão de obra no DRE, mas vive
              // fora do dicionário fixo de linhas. Trava e relê essas linhas
              // aqui, depois da linha meta de Ponto, na mesma ordem usada pelo
              // pipeline de marcação. Elas são somente leitura neste fechamento.
              const lockedAttendanceRows=await transaction`
                select key,value,updated_at
                  from company_app_data
                 where company_id=${currentCompany()}
                   and key like ${`${PONTO_OBRA_KEY_PREFIX}%`}
                 order by key
                 for update
              `;
              const attendanceSources=[current.attendance||{}];
              const closingPontoVersions={};
              for(const row of lockedAttendanceRows){
                const decoded=decodeAppData(row.value);
                const bucket=obraBucketFromKey(PONTO_KEY,row.key);
                closingPontoVersions[bucket]=row.updated_at||null;
                attendanceSources.push(
                  withAttendanceSyncedAt(decoded?.attendance,decoded?.attendanceSyncedAt),
                );
              }
              const closingDataBase={
                ...current,
                attendance:mergeAttendanceObjects(...attendanceSources),
              };
              const archived=await carregarCustosArquivadosNaTransacao(transaction,closingDataBase);
              if(archived.missing.length)return {
                kind:"error",status:409,code:"ARCHIVED_LABOR_SOURCE_MISSING",
                error:"Existem quinzenas arquivadas sem o arquivo imutável correspondente. O fechamento foi bloqueado.",
                missingArchivedPeriods:archived.missing,
              };
              const closingData=archived.data;

              const [titles,settlements,banks]=await Promise.all([
                transaction`
                  select id,origin_type,obra_id,direction,competence,due_date,created_at,
                         original_amount,status,metadata
                    from financial_titles
                   where company_id=${currentCompany()}
                   order by id
                `,
                transaction`
                  select id,title_id,bank_transaction_id,amount,settlement_date,status
                    from settlements
                   where company_id=${currentCompany()}
                   order by id
                `,
                transaction`
                  select id,amount,status,metadata
                    from bank_transactions
                   where company_id=${currentCompany()}
                   order by id
                `,
              ]);
              const canonical=canonicalDreEvents({titles,settlements,banks});
              if(canonical.issues.length)return {
                kind:"error",status:409,
                error:"Existem títulos canônicos sem classificação suficiente para fechar o DRE.",
                canonicalIssues:canonical.issues,
              };
              const [year,monthNumber]=period.competencia.split("-").map(Number);
              const dreRow=buildRequestedDreProjectionRows(closingData,[{
                year,month:monthNumber-1,period:"mes",scope:"company_dre",includeMemorial:true,
              }],canonical.events)[0];
              if(!dreRow?.payload)return {
                kind:"error",status:409,error:"Não foi possível materializar o DRE canônico da competência.",
              };
              const canonicalDreSnapshot={
                sourceId:dreRow.sourceId,
                canonicalRevision:canonical.revision,
                sourceRevision:dreSourceRevision({
                  updatedAt:lockedUpdatedAt,
                  rowVersions:lockedRowVersions,
                  rowVersionsPontoObra:closingPontoVersions,
                }),
                projectionVersion:DRE_PROJECTION_VERSION,
                payload:dreRow.payload,
              };
              const prepared=prepareMonthlyFinancialClosing({
                data:closingData,command,actor:usuario,
                supplementalEvents:canonical.events,
                canonicalDreSnapshot,
                requireCanonicalDre:true,
                now:new Date().toISOString(),
              });
              if(!prepared?.ok)return {
                kind:"error",status:409,error:prepared?.error||"A competência não pode ser fechada.",
                ...(prepared?.conference?{conference:prepared.conference}:{}),
              };
              if(prepared.idempotent)return validateClosingReplay(prepared.closing);

              const result=await executeCanonicalClosing();
              if(!result?.ok||result.idempotent)throw new Error("O razão canônico não confirmou um novo fechamento.");

              return {
                kind:"save",
                data:prepared.data,
                basePayload:current,
                closing:prepared.closing,
                result,
                before:{competencia:prepared.period.competencia,status:"aberto"},
                after:{
                  competencia:prepared.period.competencia,status:"fechado",
                  snapshot:prepared.closing.snapshot,
                  idempotencyKey:command.idempotencyKey,
                },
              };
            },
          });

          if(outcome.kind==="error"){
            return res.status(outcome.status||409).json({
              error:outcome.error,
              ...(outcome.code?{code:outcome.code}:{}),
              ...(outcome.missingArchivedPeriods?.length?{missingArchivedPeriods:outcome.missingArchivedPeriods}:{}),
              ...(outcome.conference?{conference:outcome.conference}:{}),
              ...(outcome.canonicalIssues?{canonicalIssues:outcome.canonicalIssues}:{}),
            });
          }
          if(outcome.kind==="idempotent"){
            return res.status(200).json({
              ...outcome.result,
              closing:outcome.closing,
              updatedAt:outcome.updatedAt,
            });
          }
          return res.status(200).json({
            ...outcome.result,
            closing:outcome.closing,
            updatedAt:outcome.updatedAt,
            sections:projectChangedSectionsPatch(outcome.basePayload,outcome.data,usuario),
          });
        }catch(error){
          console.error("Falha no fechamento financeiro mensal:",error.message);
          return res.status(409).json({
            error:"O fechamento não foi efetivado. O período e o snapshot auditável permaneceram inalterados.",
            code:"FINANCIAL_CLOSING_NOT_COMMITTED",
          });
        }
      }

      const {data:resultado,error}=await db.rpc("financial_execute_command",{p_company_id:currentCompany(),p_actor_id:usuario.id,p_command:command});
      if(error){console.error("Falha no motor financeiro:",error.message);return res.status(409).json({error:"O comando não foi efetivado. Nenhum lançamento parcial foi salvo."});}
      return res.status(200).json(resultado);
    }

    // REC-001: a classificação bancária não recebe mais um snapshot montado
    // no navegador. O servidor relê a transação, aplica a regra pura e salva
    // blob, auditoria e projeção financeira canônica na mesma transação.
    if(action==="reconciliation-command"){
      const command=req.body?.command||{};
      if(!RECONCILIATION_COMMANDS.has(command.type))return res.status(400).json({error:"Comando de conciliação inválido."});
      if(command.type===RECONCILIATION_COMMAND.REPAIR_COMPANY_EXPENSE_DUPLICATE){
        const authorization=authorizeReconciliationCommand(atual,command,usuario);
        if(!authorization.ok)return res.status(403).json({error:authorization.error});
        if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({
          error:"A correção de duplicidade exige a conexão transacional do servidor.",
          code:"RECONCILIATION_TRANSACTION_REQUIRED",
        });
      }
      if([RECONCILIATION_COMMAND.LINK_PARTIAL_CASH,RECONCILIATION_COMMAND.REVERSE_PARTIAL_CASH].includes(command.type)&&!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"Vínculos parciais exigem a conexão transacional do servidor. Nenhum vínculo foi salvo."});
      if(command.type===RECONCILIATION_COMMAND.REVERSE_RECONCILIATION&&usuario.role!=="admin")return res.status(403).json({error:"Somente administrador pode desfazer uma conciliação."});
      if(!/^[a-zA-Z0-9_-]{16,200}$/.test(String(command.idempotencyKey||"")))return res.status(400).json({error:"Chave idempotente de conciliação inválida."});

      const transactionId=String(command.payload?.transactionId||"");
      const canonicalPayload=JSON.stringify(command.payload||{},(_,value)=>
        value&&typeof value==="object"&&!Array.isArray(value)
          ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]]))
          :value);
      const payloadHash=crypto.createHash("sha256").update(canonicalPayload).digest("hex");
      const rentalWrite=[RECONCILIATION_COMMAND.LINK_RENTAL_COLLECTION,RECONCILIATION_COMMAND.CONFIRM_RENTAL_RECEIPT].includes(command.type)
        ||(command.type===RECONCILIATION_COMMAND.REVERSE_RECONCILIATION&&
          (command.payload?.expectedBatchVersion!==undefined||['rentalInvoice','rentalInvoiceBatch'].includes(atual.transacoes?.find(tr=>tr.id===transactionId)?.vinculo?.tipo)));
      const automaticIncome=command.type===RECONCILIATION_COMMAND.AUTO_MATCH&&atual.transacoes?.some(tr=>tr.id===transactionId&&tr.valor>0);
      if(rentalWrite&&!process.env.POSTGRES_URL_NON_POOLING){
        return res.status(503).json({error:"A baixa de locação exige gravação transacional. Nenhuma fatura foi alterada."});
      }
      const execute=base=>{
        const authorization=authorizeReconciliationCommand(base,command,usuario);
        if(!authorization.ok)return {forbidden:true,error:authorization.error};
        const already=(base.reconciliationCommandLog||[]).find(item=>item.idempotencyKey===command.idempotencyKey);
        if(already){
          if(already.actorId!==usuario.id||already.type!==command.type||already.transactionId!==transactionId||
            (already.payloadHash&&already.payloadHash!==payloadHash)){
            return {code:"RECONCILIATION_COMMAND_CONFLICT",error:"A chave de conciliação já foi usada. Atualize e confira o movimento antes de tentar novamente."};
          }
          if(!already.payloadHash)return {
            code:"RECONCILIATION_LEGACY_RECEIPT",
            error:"Existe um registro anterior desta conciliação. Atualize e confira o movimento e o histórico antes de tentar novamente.",
          };
          return {idempotent:true,data:base,receipt:already};
        }
        const closedReconciliation=validarConciliacaoEmCompetenciaAberta(base,command);
        if(!closedReconciliation.ok)return {
          error:closedReconciliation.error,code:closedReconciliation.code,
          closedCompetence:closedReconciliation.competence,
          transactionId:closedReconciliation.transactionId,
        };
        const result=applyReconciliationCommand(base,command,usuario);
        if(!result?.resumo?.ok)return {error:result?.resumo?.motivo||"Não foi possível conciliar a transação."};
        if(command.type===RECONCILIATION_COMMAND.AUTO_MATCH&&result.resumo.vinculo?.tipo==='rentalInvoice'&&
          (!automaticIncome||!process.env.POSTGRES_URL_NON_POOLING))return {error:"Atualize a fila e confira a conexão transacional para baixar a locação."};
        const purchaseOrderIds=(result.data.pedidos||[]).filter(order=>JSON.stringify(order)!==JSON.stringify((base.pedidos||[]).find(item=>item.id===order.id))).map(order=>order.id);
        const auditEntry={id:crypto.randomUUID(),idempotencyKey:command.idempotencyKey,type:command.type,transactionId,actorId:usuario.id,payloadHash,createdAt:new Date().toISOString(),resumo:result.resumo,purchaseOrderIds};
        return {data:{...result.data,reconciliationCommandLog:[...(result.data.reconciliationCommandLog||[]),auditEntry].slice(-1000)},resumo:result.resumo};
      };
      if(process.env.POSTGRES_URL_NON_POOLING){
        const executeLocked=rentalWrite||automaticIncome||command.type===RECONCILIATION_COMMAND.REVERSE_RECONCILIATION
          ?options=>executarMutacaoMultiLinha({...options,domains:[DOMAIN_ROW.CORE,DOMAIN_ROW.EQUIPAMENTOS],linha})
          :executarMutacaoEmpresaBloqueada;
        const outcome=await executeLocked({
          actor:usuario,
          action:`reconciliation_${String(command.type).toLowerCase()}`,
          financial:true,
          linha:{payload:atual,rowVersions},
          mutate:async({payload:current,updatedAt:lockedUpdatedAt,transaction})=>{
            const executed=execute(current);
            if(executed.forbidden)return {kind:"error",status:403,error:executed.error};
            if(executed.error)return {
              kind:"error",status:409,error:executed.error,
              code:executed.code,closedCompetence:executed.closedCompetence,
              currentUpdatedAt:lockedUpdatedAt,
            };
            if(executed.idempotent)return {
              kind:"idempotent",data:current,updatedAt:lockedUpdatedAt,receipt:executed.receipt,
            };
            const closedGuard=await validarImutabilidadeDreFechado({
              before:current,after:executed.data,
            });
            if(!closedGuard.ok)return {
              kind:"error",status:409,error:closedGuard.error,code:closedGuard.code,
              closedDreChanges:closedGuard.changes||[],
                  };
            const beforeTransaction=(current.transacoes||[]).find(item=>String(item.id)===transactionId)||null;
            const afterTransaction=(executed.data?.transacoes||[]).find(item=>String(item.id)===transactionId)||null;
            return {
              kind:"save",data:executed.data,resumo:executed.resumo,basePayload:current,
              before:{transaction:beforeTransaction},
              after:{transaction:afterTransaction,command:{type:command.type,idempotencyKey:command.idempotencyKey}},
            };
          },
        });
        if(outcome.kind==="error")return res.status(outcome.status||409).json({
          error:outcome.error,
          ...(outcome.code?{code:outcome.code}:{}),
          ...(outcome.closedCompetence?{closedCompetence:outcome.closedCompetence}:{}),
          ...(outcome.closedDreChanges?.length?{closedDreChanges:outcome.closedDreChanges}:{}),
          ...(outcome.currentUpdatedAt?{currentUpdatedAt:outcome.currentUpdatedAt}:{}),
        });
        if(outcome.kind==="idempotent"){
          await sincronizarPedidosConciliacao(outcome.data,outcome.receipt,usuario);
          return res.status(200).json({
          ok:true,idempotent:true,resumo:outcome.receipt.resumo||{ok:true},
          data:projectDataForUser(outcome.data,usuario),updatedAt:outcome.updatedAt,
          });
        }
        await sincronizarComprasAlteradas(outcome.basePayload,outcome.data,usuario);
        return res.status(200).json({
          ok:true,resumo:outcome.resumo,updatedAt:outcome.updatedAt,
          sections:projectReconciliationPatch(outcome.basePayload,outcome.data,usuario),
        });
      }
      if(closedCompanyDreEntries(atual).length)return res.status(503).json({
        error:"Há competência financeira fechada. A conciliação exige a conexão transacional do servidor.",
        code:"CLOSED_DRE_TRANSACTION_REQUIRED",
      });
      const persist=async(base,executed)=>{
        const beforeTransaction=(base.payload?.transacoes||[]).find(item=>String(item.id)===transactionId)||null;
        const afterTransaction=(executed.data?.transacoes||[]).find(item=>String(item.id)===transactionId)||null;
        return salvarFinanceiroComAuditoria({
          expectedUpdatedAt:base.updatedAt,
          value:executed.data,
          rowVersions,
          actor:usuario,
          action:`reconciliation_${String(command.type).toLowerCase()}`,
          before:{transaction:beforeTransaction},
          after:{transaction:afterTransaction,command:{type:command.type,idempotencyKey:command.idempotencyKey}},
        });
      };
      const outcome=await executeReconciliationWithRetry({
        initial:{payload:atual,updatedAt},execute,persist,reload:lerLinha,maxAttempts:6,
      });
      if(outcome.kind==="error"){
        return res.status(outcome.forbidden?403:409).json({
          error:outcome.error,
          ...(outcome.code?{code:outcome.code}:{}),
          ...(outcome.closedCompetence?{closedCompetence:outcome.closedCompetence}:{}),
          ...(outcome.forbidden?{}:{conflict:outcome.attempts>1,currentUpdatedAt:outcome.base?.updatedAt}),
        });
      }
      if(outcome.kind==="idempotent"){
        await sincronizarPedidosConciliacao(outcome.base.payload,outcome.receipt,usuario);
        return res.status(200).json({
        ok:true,idempotent:true,resumo:outcome.receipt.resumo||{ok:true},
        data:projectDataForUser(outcome.base.payload,usuario),updatedAt:outcome.base.updatedAt,
        });
      }
      if(outcome.kind==="busy")return res.status(503).json({
        error:"O servidor está processando outras alterações. A conciliação não foi perdida; tente confirmar novamente.",
        code:"RECONCILIATION_CONCURRENCY_BUSY",retryable:true,currentUpdatedAt:outcome.base?.updatedAt,
      });
      // Sem concorrência, devolvemos somente as seções confirmadas pelo
      // comando. Se foi preciso reexecutar sobre uma versão mais nova, a
      // fotografia completa continua sendo enviada para incorporar também as
      // mudanças do outro operador.
      await sincronizarComprasAlteradas(outcome.base.payload,outcome.executed.data,usuario);
      const resposta={
        ok:true,resumo:outcome.executed.resumo,
        updatedAt:outcome.saved.updatedAt||new Date().toISOString(),
      };
      if(outcome.attempts===1){
        resposta.sections=projectReconciliationPatch(outcome.base.payload,outcome.executed.data,usuario);
      }else{
        resposta.data=projectDataForUser(outcome.executed.data,usuario);
      }
      return res.status(200).json(resposta);
    }

    if(action==="payroll-certificate-check"){
      res.setHeader("Cache-Control","private, no-store");
      if(!canManageCompanyPayroll(usuario)){
        return res.status(403).json({ok:false,error:"Seu perfil não pode conferir os atestados da folha da empresa."});
      }
      const check=await checkPayrollCertificates({data:atual,periodKey:req.body.periodKey,db,company:currentCompany()});
      return res.status(check.status||200).json(check);
    }
    // Ponto é persistido por fato, nunca pela substituição da seção projetada.
    // O payload permanece constante (um registro ou lote curto), a validação
    // usa o dataset autoritativo e a mesma RPC grava mutação + auditoria.
    if(action==='reconciliation-document-file'){
      res.setHeader('Cache-Control','private, no-store');
      const result=await handleMovementDocumentFile({data:atual,user:usuario,body:req.body,
        company:currentCompany(),storage:db.storage,secret:SERVICE});
      return res.status(result.status).json(result.body);
    }
    if(action==='attendance-certificate'){
      res.setHeader('Cache-Control','private, no-store');
      const proof=validateAttendanceCertificate(atual,usuario,req.body);
      if(!proof.ok)return res.status(proof.status).json({ok:false,error:proof.error});
      if(proof.currentRecord?.status!=="AT"){
        const closing=validarPontoEmCompetenciaAberta(atual,{action:ATTENDANCE_COMMAND.UPSERT,date:proof.date});
        if(!closing.ok)return res.status(409).json({ok:false,error:closing.error,code:closing.code});
      }
      const result=await handleRhDocuments({
        db,user:usuario,body:{...req.body,employeeId:proof.employeeId},company:currentCompany(),attendance:proof,
      });
      return res.status(result.status).json(result.body);
    }
    if(action==='attendance-preview-punches'){
      if(!['admin','rh'].includes(usuario.role))return res.status(403).json({ok:false,error:'Somente RH e administrador podem sincronizar batidas.'});
      if(!validSyncRange(req.body))return res.status(400).json({ok:false,error:'Escolha um período válido de até 32 dias.'});
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({ok:false,error:'A consulta de batidas requer conexão transacional.'});
      const items=await comSql(async transaction=>planBiometricSync(atual,req.body,await readSyncEvents(transaction,currentCompany(),req.body),new Date().toISOString()));
      return res.status(200).json({ok:true,items:biometricSyncPreview(items)});
    }
    if(ATTENDANCE_COMMANDS.has(action)){
      const command={...req.body,action};
      const operationNow=new Date().toISOString();
      // upsert/batch-upsert e conferência RH tocam `attendance`
      // (agora particionado por obra - ver executarComandoPontoBloqueado);
      // os outros 5 (lock/unlock/daily-check) só mexem nos campos "meta" que
      // continuam numa única linha compartilhada, então seguem no caminho
      // genérico de sempre.
      const isAttendanceWrite=[ATTENDANCE_COMMAND.UPSERT,ATTENDANCE_COMMAND.BATCH_UPSERT,ATTENDANCE_COMMAND.REVIEW,ATTENDANCE_COMMAND.SYNC].includes(action);
      if([ATTENDANCE_COMMAND.REVIEW,ATTENDANCE_COMMAND.SYNC].includes(action)){
        if(!["admin","rh"].includes(usuario.role))return res.status(403).json({ok:false,error:"Somente RH e administrador podem conferir batidas."});
        if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({ok:false,error:"A integração de ponto requer conexão transacional. Contate o administrador."});
      }
      if(process.env.POSTGRES_URL_NON_POOLING&&isAttendanceWrite){
        const outcome=await executarComandoPontoBloqueado({
          usuario,command,operationNow,linha:{payload:atual,rowVersions},
        });
        if(outcome.kind==="error")return res.status(outcome.status||400).json({
          ok:false,error:outcome.error,
          ...(outcome.code?{code:outcome.code}:{}),
          ...(outcome.closedCompetence?{closedCompetence:outcome.closedCompetence}:{}),
        });
        return res.status(200).json({
          ok:true,idempotent:outcome.kind==="idempotent",
          result:outcome.result,updatedAt:outcome.updatedAt,
        });
      }
      if(process.env.POSTGRES_URL_NON_POOLING){
        const outcome=await executarMutacaoEmpresaBloqueada({
          actor:usuario,
          action,
          domain:rowForAttendanceCommand(),
          linha:{payload:atual,rowVersions},
          mutate:async({payload:current,updatedAt:lockedUpdatedAt})=>{
            const applied=applyAttendanceCommand(current,usuario,command,operationNow);
            if(!applied.ok)return {kind:"error",status:applied.status||400,error:applied.error};
            if(applied.idempotent)return {
              kind:"idempotent",result:applied.result,updatedAt:lockedUpdatedAt,
            };
            return {
              kind:"save",data:applied.data,result:applied.result,
              before:applied.audit?.before||{},
              after:applied.audit?.after||{operationId:command.operationId},
            };
          },
        });
        if(outcome.kind==="error")return res.status(outcome.status||400).json({
          ok:false,error:outcome.error,
        });
        return res.status(200).json({
          ok:true,idempotent:outcome.kind==="idempotent",
          result:outcome.result,updatedAt:outcome.updatedAt,
        });
      }
      // Ponto grava na própria linha (PONTO_KEY) assim que ela existir - o
      // CAS passa a usar o updated_at da linha de ponto, então uma escrita
      // em qualquer outro domínio (ex.: EMPLOYEE_SAVED) não invalida mais
      // esta tentativa (achado de 20/08/2026: essa contenção cruzada é o
      // que causava a demora/retentativas reportadas ao salvar um
      // funcionário). Antes de scripts/seed-split-domain-rows.mjs rodar,
      // cai de volta a gravar a linha core inteira - ver
      // linhaEfetivaParaEscrita.
      const dominioInicial=linhaEfetivaParaEscrita(DOMAIN_ROW.PONTO,rowVersions);
      let base={payload:atual,domain:dominioInicial,rowVersions,updatedAt:dominioInicial===DOMAIN_ROW.CORE?updatedAt:rowVersions[DOMAIN_ROW.PONTO]};
      for(let attempt=0;attempt<6;attempt+=1){
        const applied=applyAttendanceCommand(base.payload,usuario,command,operationNow);
        if(!applied.ok)return res.status(applied.status||400).json({ok:false,error:applied.error});
        if(applied.idempotent){
          return res.status(200).json({
            ok:true,idempotent:true,result:applied.result,updatedAt:base.updatedAt,
          });
        }
        const closedPoint=validarPontoEmCompetenciaAberta(base.payload,command);
        if(!closedPoint.ok)return res.status(409).json({
          ok:false,error:closedPoint.error,code:closedPoint.code,
          closedCompetence:closedPoint.competence,
        });
        // `attendance` saiu de DOMAIN_FIELDS[PONTO] (Fase 1.5 - agora vive em
        // linhas por obra, ver executarComandoPontoBloqueado), então
        // pickDomainFields sozinho não bastaria mais aqui: este caminho
        // (CAS, hoje inativo em produção - POSTGRES_URL_NON_POOLING está
        // definido) não implementa a divisão por obra, só continua gravando
        // o blob inteiro de attendance na linha de Ponto, exatamente como
        // sempre fez. Isso é seguro na leitura: linhas de obra (quando
        // existirem) sempre vencem essa cópia no merge de lerLinha().
        const valorComAttendance=data=>({...pickDomainFields(data,DOMAIN_ROW.PONTO),attendance:data.attendance||{}});
        const saved=await salvarComAuditoria({
          key:keyForDomain(base.domain),
          expectedUpdatedAt:base.updatedAt,
          value:base.domain===DOMAIN_ROW.CORE?applied.data:valorComAttendance(applied.data),
          rowVersions:base.rowVersions,keepDomain:DOMAIN_ROW.PONTO,
          actor:usuario,
          action:applied.audit?.action||action,
          before:applied.audit?.before||{},
          after:applied.audit?.after||{operationId:command.operationId},
        });
        if(saved.applied){
          return res.status(200).json({
            ok:true,result:applied.result,updatedAt:saved.updatedAt||operationNow,
          });
        }
        const recarregado=await lerLinha();
        const domain=linhaEfetivaParaEscrita(DOMAIN_ROW.PONTO,recarregado.rowVersions);
        base={payload:recarregado.payload,domain,rowVersions:recarregado.rowVersions,updatedAt:domain===DOMAIN_ROW.CORE?recarregado.updatedAt:recarregado.rowVersions[DOMAIN_ROW.PONTO]};
      }
      return res.status(503).json({
        ok:false,code:"ATTENDANCE_CONCURRENCY_BUSY",
        error:"Há muitas atualizações de ponto ao mesmo tempo. O servidor preservou os dados; tente novamente em instantes.",
      });
    }

    // Comandos operacionais usam versão da própria entidade, não a semântica
    // insegura de "último snapshot vence". A rota ainda devolve a projeção
    // filtrada pelo papel para poder substituir o save legado gradualmente.
    if(action==="inter-mrc-read"){
      if(usaPin)return res.status(403).json({error:"Entre com sua conta para consultar o Inter."});
      res.setHeader("Cache-Control","no-store");
      const {status,...result}=await interMrcReadAction({companyId:currentCompany(),user:usuario,
        accounts:atual.contasBancarias,transactions:atual.transacoes,statements:atual.extratos,body:req.body});
      return res.status(status).json(result);
    }
    if(["inter-mrc-match","inter-mrc-import-one","inter-mrc-sync"].includes(action)&&readOnlyReview)return res.status(403).json({error:"Revisão somente para leitura."});
    if(action==="inter-mrc-match"){
      res.setHeader("Cache-Control","no-store");
      if(usaPin||currentCompany()!=="mrc"||!["admin","financeiro"].includes(usuario.role)||usuario.obraId||!podeAcessarAba(usuario,"conc")){
        return res.status(403).json({error:"A confirmação exige acesso à Conciliação da MRC sem restrição de obra."});
      }
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"A confirmação exige a conexão transacional do ERP."});
      const {date,amountCents,transactionId,movementKey}=req.body;
      const reference=String(req.body.reference||"").trim();
      if(!/^[a-zA-Z0-9_-]{8,128}$/.test(reference)||!Number.isSafeInteger(amountCents)||
        typeof transactionId!=="string"||!transactionId||transactionId.length>120||
        typeof movementKey!=="string"||!/[a-f0-9]{64}/.test(movementKey)||movementKey.length!==64){
        return res.status(400).json({error:"Informe a referência completa do comprovante do Inter."});
      }
      const subject=`inter-match|${usuario.id}|${ip}`;
      if((await rateLimitCentral(subject,"status"))?.blocked)return res.status(429).json({error:"Aguarde alguns minutos para tentar confirmar novamente."});
      const inter=await interMrcReadAction({companyId:currentCompany(),user:usuario,accounts:atual.contasBancarias,body:{date},forMatch:true});
      if(!inter.ok)return res.status(inter.status).json({error:inter.error});
      const outcome=await executarMutacaoEmpresaBloqueada({actor:usuario,action:"inter_statement_match_confirmed",
        linha:{payload:atual,rowVersions},mutate:({payload:current,updatedAt:lockedUpdatedAt})=>{
          const confirmed=confirmInterStatementMatch(current,{account:inter.account,rows:inter.rows,date,amountCents,transactionId,reference,movementKey},usuario);
          if(confirmed.error)return {kind:"error",error:confirmed.error};
          if(confirmed.idempotent)return {kind:"idempotent",match:confirmed.match,data:current,updatedAt:lockedUpdatedAt};
          return {kind:"save",data:confirmed.data,match:confirmed.match,updatedAt:lockedUpdatedAt,
            before:{transactionId,confirmed:false},after:{transactionId,accountId:inter.account.id,evidence:confirmed.proof.evidence}};
        }});
      await rateLimitCentral(subject,outcome.kind==="error"?"failure":"success");
      if(outcome.kind==="error")return res.status(409).json({error:outcome.error});
      const projected=projectDataForUser(outcome.data,usuario);
      return res.status(200).json({ok:true,match:outcome.match,updatedAt:outcome.updatedAt,sections:{transacoes:projected.transacoes}});
    }
    if(action==="inter-mrc-import-one"){
      res.setHeader("Cache-Control","no-store");
      if(usaPin||currentCompany()!=="mrc"||!["admin","financeiro"].includes(usuario.role)||usuario.obraId||!podeAcessarAba(usuario,"conc")){
        return res.status(403).json({error:"A importação exige acesso à Conciliação da MRC sem restrição de obra."});
      }
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"A importação exige a conexão transacional do ERP."});
      const {date,movementKey}=req.body;
      if(typeof movementKey!=="string"||!(/^[a-f0-9]{64}$/).test(movementKey)){
        return res.status(400).json({error:"Atualize o extrato e selecione o movimento novamente."});
      }
      const inter=await interMrcReadAction({companyId:currentCompany(),user:usuario,accounts:atual.contasBancarias,body:{date},forMatch:true});
      if(!inter.ok)return res.status(inter.status).json({error:inter.error});
      const bank=selectInterMovement(inter.rows,date,movementKey);
      if(!bank)return res.status(409).json({error:"O Inter não retornou uma referência única para este movimento. Atualize a consulta."});
      const command=buildInterImportCommand({...inter,rows:[bank]});
      const outcome=await executarComandoOperacionalBloqueado({command,usuario,financial:true,protectClosedDre:true,
        interSingle:bank,linha:{payload:atual,rowVersions}});
      if(outcome.kind==="error")return res.status(outcome.status||409).json({error:outcome.error});
      const projected=projectDataForUser(outcome.data,usuario);
      return res.status(200).json({ok:true,link:outcome.link,idempotent:outcome.kind==="idempotent",
        updatedAt:outcome.updatedAt,sections:{transacoes:projected.transacoes,extratos:projected.extratos,historicoConc:projected.historicoConc}});
    }
    if(action==="inter-mrc-sync"){
      res.setHeader("Cache-Control","no-store");
      if(usaPin)return res.status(403).json({error:"Entre com sua conta para conciliar pelo Inter."});
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"A conciliação pelo Inter exige a conexão transacional do ERP."});
      const bank=await interMrcReadAction({companyId:currentCompany(),user:usuario,accounts:atual.contasBancarias,forSync:true});
      if(!bank.ok)return res.status(bank.status).json({error:bank.error});
      return await runOperationalCommand(buildInterImportCommand(bank),bank);
    }
    if(action==="financial-inter-statement-preview"||action==="financial-inter-statement-import"){
      const importing=action==="financial-inter-statement-import";
      if(importing&&readOnlyReview)return res.status(403).json({error:"A revisão local permite somente consultar o extrato."});
      const authz=authorizeOperationalCommand(OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED,usuario.role);
      if(!authz.ok)return res.status(authz.status).json({error:authz.error});
      const {accountId,start,end}=req.body;
      const result=await prepareInterStatement({company:currentCompany(),user:usuario,data:atual,accountId,start,end,
        overlapProof:readOnlyReview?interOverlapProof:undefined});
      if(result.status!==200)return res.status(result.status).json(result.body);
      if(!importing)return res.status(200).json({...result.body,readOnly:readOnlyReview});
      if(!result.command||!result.body.imported)return res.status(200).json({ok:true,idempotent:true,summary:result.body});
      if(result.body.fingerprint!==req.body.fingerprint){
        return res.status(409).json({error:"O extrato mudou após a consulta. Atualize a prévia."});
      }
      return await runOperationalCommand(result.command);
    }
    if(action==="operational-command"){
      const rawCommand=verifiedFileTrashCommand(req.body?.command||{});
      if(rawCommand.type===OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED&&
        (rawCommand.payload?.statement?.origem==='inter-api'||rawCommand.payload?.statement?.bankSource==='inter'||(Array.isArray(rawCommand.payload?.transactions)&&
          rawCommand.payload.transactions.some(row=>row?.interTransactionId)))){
        return res.status(400).json({error:"Consulte o extrato do Inter pela integração bancária."});
      }
      return await runOperationalCommand(rawCommand);
    }
    async function runOperationalCommand(rawCommand,interResult=null){
      if([
        OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_DISCOUNT_REVISED,
        OPERATIONAL_COMMAND.PROJECT_EXPENSE_DUE_DATE_SET,
        OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,
        OPERATIONAL_COMMAND.PURCHASE_PAYMENT_RECLASSIFIED,
      ].includes(rawCommand.type)){
        rawCommand.now=new Date().toISOString();
      }
      // Engineering durations always use server time, never a supplied browser clock.
      const command=(rawCommand.type===OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED||rawCommand.type===OPERATIONAL_COMMAND.BANK_STATEMENT_ACCOUNT_LINKED||ACCOUNTING_COMMAND_TYPES.has(rawCommand.type)||BASELINE_COMMAND_TYPES.has(rawCommand.type)||ENGINEERING_COMMAND_TYPES.has(rawCommand.type)||FILE_COMMAND_TYPES.has(rawCommand.type)||DOSSIER_COMMAND_TYPES.has(rawCommand.type)||rawCommand.type===OPERATIONAL_COMMAND.CLOSING_SOURCE_CORRECTED||rawCommand.type===OPERATIONAL_COMMAND.ORDER_PAYMENT_ALLOCATED)?{...rawCommand,now:new Date().toISOString()}:rawCommand;
      if(command.type===OPERATIONAL_COMMAND.CLOSING_SOURCE_CORRECTED){command.actorId=usuario.id;command.actorName=usuario.nome;}
      const authz=authorizeOperationalCommand(command.type,usuario.role);
      if(!authz.ok)return res.status(authz.status).json({error:authz.error});
      command.idempotencyKey=operationalIdempotencyKey(command);
      if(!/^[a-zA-Z0-9_-]{16,200}$/.test(String(command.idempotencyKey||"")))return res.status(400).json({error:"Chave idempotente operacional inválida."});
      const scope=validateOperationalCommandScope({user:usuario,data:atual,command});
      if(!scope.ok)return res.status(scope.error.includes("vinculado")?400:403).json({error:scope.error});

      if(command.type===OPERATIONAL_COMMAND.MOVEMENT_DOCUMENT_REGISTERED){
        command.now=new Date().toISOString();
        if(!verifyMovementFileProof({payload:command.payload,user:usuario,company:currentCompany(),secret:SERVICE})){
          return res.status(400).json({ok:false,error:'O arquivo precisa ser enviado para este movimento.'});
        }
      }
      const persistenciaFinanceira=requiresFinancialOperationalPersistence(
        command.type,FINANCIAL_OPERATIONAL_COMMANDS,
      );
      // A conexão direta permite serializar TODOS os comandos, não somente os
      // financeiros. Cadastro, RH, compras e engenharia deixam de concorrer
      // entre si pela linha global da empresa.
      if(process.env.POSTGRES_URL_NON_POOLING){
        const outcome=await executarComandoOperacionalBloqueado({
          command,usuario,financial:persistenciaFinanceira,interSync:!!interResult,
          // FINANCIAL_OPERATIONAL_COMMANDS inclui também equipamentos cujo
          // sync é audit-only, mas que alteram a projeção gerencial do DRE.
          protectClosedDre:FINANCIAL_OPERATIONAL_COMMANDS.has(command.type),
          linha:{payload:atual,rowVersions},
        });
        if(outcome.kind==="error")return res.status(outcome.status||409).json({
          error:outcome.error,reason:outcome.error,
          ...(outcome.code?{code:outcome.code}:{}),
          ...(outcome.closedDreChanges?.length?{closedDreChanges:outcome.closedDreChanges}:{}),
          ...(outcome.conflict?{conflict:true,currentUpdatedAt:outcome.currentUpdatedAt}:{}),
        });
        // Project every record changed by the committed command, including
        // indirect request/quote changes when generating or cancelling orders.
        if(outcome.kind==="save"){
          await sincronizarComprasAlteradas(outcome.basePayload,outcome.data,usuario);
        }
        if(outcome.kind==="idempotent"&&!interResult){
          const payload=command.payload||{};
          const orderIds=new Set([payload.order?.id,payload.orderId,payload.pedidoId,
            payload.targetType==="pedido"?payload.targetId:null,
            ...Object.values(payload.orders||{}).map(entry=>entry?.orderId)].filter(Boolean));
          const orders=(outcome.data?.pedidos||[]).filter(order=>orderIds.has(order.id));
          const quoteIds=new Set([payload.quote?.id,payload.quoteId,...orders.map(order=>order.cotacaoId)].filter(Boolean));
          const quotes=(outcome.data?.cotacoes||[]).filter(quote=>quoteIds.has(quote.id));
          const requestIds=new Set([payload.request?.id,payload.requestId,
            ...orders.map(order=>order.solicitacaoId),...quotes.map(quote=>quote.solicitacaoId)].filter(Boolean));
          for(const requestId of requestIds){
            await sincronizarSolicitacaoCompraAoVivo({companyId:currentCompany(),requestId,mergedData:outcome.data,actor:usuario});
          }
          for(const quoteId of quoteIds){
            await sincronizarCotacaoAoVivo({companyId:currentCompany(),quoteId,mergedData:outcome.data,actor:usuario});
          }
          for(const orderId of orderIds){
            await sincronizarPedidoAoVivo({companyId:currentCompany(),orderId,mergedData:outcome.data,actor:usuario});
          }
        }
        return res.status(200).json({
          ok:true,idempotent:outcome.kind==="idempotent",
          ...(outcome.kind==="idempotent"
            ?(interResult?{}:{data:projectDataForUser(outcome.data,usuario)})
            :{sections:projectChangedSectionsPatch(
              outcome.basePayload,outcome.data,usuario,
              {exclude:OPERATIONAL_RESPONSE_EXCLUDED_SECTIONS},
            )}),
          updatedAt:outcome.updatedAt,
          ...(interResult?{inter:{accountId:interResult.account.id,accountSuffix:interResult.accountSuffix,period:interResult.period,checked:interResult.rows.length}}:{}),
          ...(outcome.copied!=null?{copied:outcome.copied}:{}),
          ...(outcome.summary!=null?{summary:outcome.summary}:{}),
        });
      }
      if(FINANCIAL_OPERATIONAL_COMMANDS.has(command.type)&&closedCompanyDreEntries(atual).length){
        return res.status(503).json({
          error:"Há competência financeira fechada. Este comando financeiro exige a conexão transacional do servidor.",
          code:"CLOSED_DRE_TRANSACTION_REQUIRED",
        });
      }

      // Lookahead/Config/Equipamentos gravam na própria linha assim que ela
      // existir (achado de 20/08/2026 - ver server/domain-row-routing.js);
      // qualquer outro tipo de comando (RH, RDO, Financeiro, Compras...)
      // continua indo para a linha core, exatamente como antes desta
      // separação. Antes de scripts/seed-split-domain-rows.mjs rodar, cai
      // de volta a gravar a linha core inteira - ver linhaEfetivaParaEscrita.
      const domainAlvo=rowForOperationalCommand(command.type);

      const persistir=async(base,resultData)=>{
        // `financialSnapshotData` sempre recebe o `data` COMPLETO mesclado -
        // buildLegacyFinancialFacts precisa de medicoes/pedidos/notasFiscais
        // etc., que não existem em `valorLinha` quando o domínio é uma linha
        // separada (ex.: Equipamentos, que é financeiro).
        const valorLinha=base.domain===DOMAIN_ROW.CORE?resultData:pickDomainFields(resultData,base.domain);
        const save=persistenciaFinanceira
          ?salvarFinanceiroComAuditoria
          :salvarComAuditoria;
        return save({key:keyForDomain(base.domain),expectedUpdatedAt:base.updatedAt,value:valorLinha,
        financialSnapshotData:resultData,rowVersions:base.rowVersions,keepDomain:domainAlvo,actor:usuario,
        action:`operational_${command.type.toLowerCase()}`,
        ...buildOperationalCommandAudit(command)});
      };

      // Um único reenvio não bastava sob concorrência real: qualquer gravação
      // em qualquer outra tela que divida a MESMA linha já derrubava a
      // segunda tentativa. Reexecuta o comando sobre a fotografia mais nova,
      // no mesmo padrão de tentativas limitadas usado acima para o ponto.
      const dominioInicial=linhaEfetivaParaEscrita(domainAlvo,rowVersions);
      let base={payload:atual,domain:dominioInicial,rowVersions,updatedAt:dominioInicial===DOMAIN_ROW.CORE?updatedAt:rowVersions[domainAlvo]};
      for(let attempt=0;attempt<6;attempt+=1){
        const retryScope=validateOperationalCommandScope({user:usuario,data:base.payload,command});
        if(!retryScope.ok)return res.status(403).json({error:retryScope.error});
        const result=await reconcileImportedStatement(applyOperationalCommand(base.payload,{...command,actorId:usuario.id,actorRole:usuario.role||"",actorObraId:usuario.obraId||"",actorName:usuario.nome||usuario.email||"Usuário autenticado"}),command,usuario,validarImportacaoAutomatica,{allowRentalSettlement:false});
        if(!result.ok)return res.status(409).json({conflict:true,reason:result.reason,currentUpdatedAt:base.updatedAt});
        if(result.idempotent)return res.status(200).json({ok:true,idempotent:true,data:projectDataForUser(base.payload,usuario),updatedAt:base.updatedAt,summary:result.summary});
        if(command.type===OPERATIONAL_COMMAND.PAYROLL_FORTNIGHT_CLOSED){
          const check=await checkPayrollCertificates({data:base.payload,periodKey:command.payload.periodKey,db,company:currentCompany()});
          const blocker=payrollCertificateBlocker(check);
          if(blocker)return res.status(blocker.status).json({error:blocker.error,reason:blocker.error});
        }
        const gravacao=await persistir(base,result.data);
        if(gravacao.applied){
          if(command.type===OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED)await sincronizarComprasAlteradas(base.payload,result.data,usuario);
          if(indicePerfisMudou(base.payload,result.data))await atualizarIndicePerfisSeguro(result.data);
          return res.status(200).json({
            ok:true,
            sections:projectChangedSectionsPatch(
              base.payload,result.data,usuario,
              {exclude:OPERATIONAL_RESPONSE_EXCLUDED_SECTIONS},
            ),
            updatedAt:gravacao.updatedAt||new Date().toISOString(),
            ...(result.copied!=null?{copied:result.copied}:{}),
            ...(result.summary!=null?{summary:result.summary}:{}),
          });
        }
        const recarregado=await lerLinha();
        const domain=linhaEfetivaParaEscrita(domainAlvo,recarregado.rowVersions);
        base={payload:recarregado.payload,domain,rowVersions:recarregado.rowVersions,updatedAt:domain===DOMAIN_ROW.CORE?recarregado.updatedAt:recarregado.rowVersions[domainAlvo]};
      }
      return res.status(503).json({
        ok:false,code:"OPERATIONAL_COMMAND_CONCURRENCY_BUSY",
        error:"Há muitas atualizações ao mesmo tempo. O servidor preservou os dados; tente novamente em instantes.",
      });
    }

    // FIN-002: fotografia em sombra do legado versus motor canônico. Não
    // grava nem altera o legado; serve como portão objetivo antes de FIN-003.
    if(action==="financial-shadow-report"){
      if(usuario.role!=="admin")return res.status(403).json({error:"Apenas administradores homologam o motor financeiro."});
      try{
        const report=await relatorioSombraFinanceira(atual);
        return res.status(200).json({...report,canGenerateMissingDre:canGenerateMissingDre(currentCompany(),usuario)});
      }
      catch(error){
        if(/financial_shadow_runs|does not exist|schema cache/i.test(String(error?.message||""))){
          return res.status(409).json({error:"A migration FIN-002 ainda não foi aplicada. Execute migrations/001_sync_legacy_financial.up.sql."});
        }
        throw error;
      }
    }

    if(action==="financial-shadow-migrate"){
      if(usuario.role!=="admin")return res.status(403).json({error:"Apenas administradores preparam o motor financeiro."});
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"A conexão direta do Supabase não está configurada na produção."});
      const migrationPaths=[
        path.join(process.cwd(),"migrations","001_sync_legacy_financial.up.sql"),
        path.join(process.cwd(),"migrations","002_financial_transactional_projection.up.sql"),
        path.join(process.cwd(),"migrations","003_accounting_period_enforcement.up.sql"),
        path.join(process.cwd(),"migrations","20261023144434_api_reconciliation_integrity.up.sql"),
        path.join(process.cwd(),"migrations","021_financial_reversal_status_integrity.up.sql"),
        path.join(process.cwd(),"migrations","008_skip_dre_snapshot_sync_on_write.up.sql"),
        path.join(process.cwd(),"migrations","20261023154632_dre_cash_allocations.up.sql"),
        path.join(process.cwd(),"migrations","022_closed_period_legacy_source_guard.up.sql"),
      ];
      if(migrationPaths.some(file=>!fs.existsSync(file)))return res.status(500).json({error:"As migrations financeiras versionadas não foram incluídas no deploy."});
      const sql=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:"require",max:1,connect_timeout:20,idle_timeout:5});
      try{
        for(const migrationPath of migrationPaths)await sql.unsafe(fs.readFileSync(migrationPath,"utf8"));
        const [check]=await sql`
          select
            to_regclass('public.financial_shadow_runs') is not null as table_ok,
            exists(
              select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
              where n.nspname='public' and p.proname='financial_sync_legacy_facts'
            ) as function_ok,
            exists(
              select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
              where n.nspname='public' and p.proname='financial_save_with_sync'
            ) as projection_ok
        `;
        if(!check?.table_ok||!check?.function_ok||!check?.projection_ok)throw new Error("A validação pós-migração não encontrou os objetos esperados.");
        return res.status(200).json({ok:true,migration:"001-003_financial_engine",...check});
      }catch(error){
        console.error("Falha na migration FIN-002:",error.message);
        return res.status(409).json({error:"A migration FIN-002 foi revertida pela transação. Consulte os logs do servidor antes de repetir."});
      }finally{await sql.end({timeout:2});}
    }

    if(action==="financial-dre-generate-missing"){
      const company=currentCompany();
      if(!canGenerateMissingDre(company,usuario))return res.status(403).json({error:"A geração de projeções exige administrador da MRC sem restrição de obra."});
      const fonte=await exigirCustosArquivados(atual);
      const plan=missingDrePlan(fonte,req.body?.sourceIds);
      if(!plan)return res.status(400).json({error:"A lista de projeções é inválida. Atualize o relatório."});
      const existing=new Set();
      for(let offset=0;offset<plan.length;offset+=40){
        const {data,error}=await db.from("financial_events").select("source_id")
          .eq("company_id",company).eq("event_type","dre_snapshot").eq("source_type","dre_projection")
          .in("source_id",plan.slice(offset,offset+40).map(row=>row.sourceId));
        if(error)throw error;
        for(const row of data||[])existing.add(row.source_id);
      }
      const missing=plan.filter(row=>!existing.has(row.sourceId));
      if(!missing.length)return res.status(200).json({ok:true,requested:plan.length,generated:0});
      const canonical=await loadCanonicalDre(db,company);
      const sourceRevision=`${dreSourceRevision({updatedAt,rowVersions,rowVersionsPontoObra})}|canonical:${canonical.revision}`;
      const rows=buildMissingDreRows({
        data:fonte,requests:missing,canonicalEvents:canonical.events,company,actor:usuario.id,
        sourceRevision,projectionVersion:DRE_PROJECTION_VERSION,
      });
      const {data:created,error}=await db.from("financial_events")
        .upsert(rows,{onConflict:"company_id,event_type,source_type,source_id",ignoreDuplicates:true}).select("source_id");
      if(error)throw error;
      return res.status(200).json({ok:true,requested:plan.length,generated:(created||[]).length});
    }

    if(action==="financial-shadow-sync"){
      if(usuario.role!=="admin")return res.status(403).json({error:"Apenas administradores executam a carga financeira em sombra."});
      const fonteFinanceira=await exigirCustosArquivados(atual);
      const snapshot=buildLegacyFinancialFacts(fonteFinanceira);
      if(!process.env.POSTGRES_URL_NON_POOLING)return res.status(503).json({error:"A conexão direta do Supabase não está configurada."});
      const sql=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:"require",max:1,connect_timeout:20,idle_timeout:5});
      let sync;
      try{
        const [row]=await sql`select financial_sync_legacy_facts(${currentCompany()},${usuario.id},${sql.json(snapshot)}) as result`;
        sync=row.result;
      }catch(error){
        console.error("Falha na carga financeira em sombra:",error.message);
        return res.status(409).json({error:/financial_sync_legacy_facts|does not exist/i.test(error.message)
          ?"A migration FIN-002 ainda não foi aplicada. Prepare o banco antes da carga."
          :"A carga foi recusada pelo banco e nenhuma ativação foi realizada."});
      }finally{await sql.end({timeout:2});}
      const report=await relatorioSombraFinanceira(atual);
      await db.from("data_quality_cases").update({status:"resolved",resolved_at:new Date().toISOString()})
        .eq("company_id",currentCompany()).eq("category","financial_shadow_divergence").eq("status","open");
      if(report.divergencias.length){
        const cases=report.divergencias.map(item=>({
          company_id:currentCompany(),category:"financial_shadow_divergence",
          severity:Math.abs(item.difference)>=100?"high":"medium",entity_type:item.scope==="empresa"?"company":"obra",
          entity_id:item.scope,details:item,status:"open",
        }));
        const {error:caseError}=await db.from("data_quality_cases").insert(cases);
        if(caseError)console.error("Falha ao registrar divergências da sombra:",caseError.message);
      }
      return res.status(200).json({...report,sync});
    }

    if(isRegistryShadowReport(action)){
      return await handleRegistryShadowReport({
        action, usuario, res, db,
        createCoreDb: () => createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } }),
      });
    }

    // Gera o link de aceite do pedido para o fornecedor (C2.5): mesmos perfis
    // que enviam o pedido. Só o código assinado sai daqui; nada é gravado.
    if(action==="cotacao-fornecedor-link"){
      if(!["admin","compras"].includes(usuario.role))return res.status(403).json({error:"Somente Compras ou Administração geram links."});
      const quote=(atual.cotacoes||[]).find(q=>q.id===req.body?.quoteId);
      if(!quote||(usuario.obraId&&usuario.obraId!==quote.obraId))return res.status(404).json({error:"Cotação indisponível."});
      const proposal=quote.propostas?.find(p=>p.id===req.body?.proposalId);
      if(!proposal||!(atual.fornecedores||[]).some(f=>f.id===proposal.fornecedorId&&f.ativo!==false))return res.status(409).json({error:"Fornecedor indisponível."});
      try{return res.status(200).json({ok:true,...issueQuoteLink({key:quoteLinkKey(),quote,proposalId:proposal.id,company:currentCompany()})});}
      catch{return res.status(409).json({error:"Não foi possível gerar o link. Confira a cotação e a configuração do servidor."});}
    }
    if(action==="pedido-aceite-link"){
      if(!podeGerarLinkAceite(usuario.role))return res.status(403).json({error:"Somente Administração ou Compras geram o link de aceite."});
      const pedido=(atual?.pedidos||[]).find(item=>String(item.id)===String(req.body?.orderId||""));
      if(!linkAceiteDisponivel(pedido))return res.status(409).json({error:pedido?.aceiteFornecedor?.nome
        ?"Este pedido já foi aceito pelo fornecedor."
        :"Só pedido enviado e ainda não aceito recebe link de aceite."});
      const key=chaveLinkAceite();
      if(!key)return res.status(503).json({error:"A chave do link de aceite não está configurada no servidor."});
      const {token,expiraEm}=gerarTokenAceite({key,order:pedido});
      return res.status(200).json({ok:true,token,expiraEm});
    }
    if(action==="purchase-requests-report"){
      return await handlePurchaseRequestsReport({ db, usuario, res });
    }
    if(action==="purchase-requests-cleanup-test-blob-entry"){
      return await handlePurchaseRequestTestCleanup({
        req,res,usuario,atual,rowVersions,executarMutacaoEmpresaBloqueada,
      });
    }

    if(action==="labor-projection-report"){
      return await handleLaborProjectionReport({
        req,res,usuario,atual,updatedAt,rowVersions,rowVersionsPontoObra,db,lerLinha,baseKey:KEY,
      });
    }

    if(action==="financial-annual-dre-report"||action==="financial-annual-dre-layout"){
      if(!["admin","financeiro"].includes(usuario.role)||usuario.obraId||!podeAcessarAba(usuario,"dre_emp")){
        return res.status(403).json({error:"O DRE anual exige acesso ao DRE da empresa sem restrição de obra."});
      }
      if(action==="financial-annual-dre-layout"){
        const outcome=await executarMutacaoEmpresaBloqueada({
          actor:usuario,action:"dre_annual_layout_saved",domain:DOMAIN_ROW.CONFIG,linha:{payload:atual,rowVersions},
          mutate:async({payload:current,updatedAt:currentUpdatedAt})=>{
            try{
              const saved=saveAnnualLayout(current,req.body?.rows,req.body?.expectedVersion,usuario);
              if(saved.unchanged)return {kind:"unchanged",data:current,layout:saved.layout,updatedAt:currentUpdatedAt};
              return {kind:"save",data:saved.data,layout:saved.layout,
                before:{layout:readAnnualLayout(current.config)},after:{layout:saved.layout}};
            }catch(cause){return {kind:"error",status:409,error:cause.message};}
          },
        });
        if(outcome.kind==="error")return res.status(outcome.status).json({error:outcome.error});
        return res.status(200).json({ok:true,layout:outcome.layout,updatedAt:outcome.updatedAt,
          sections:projectChangedSectionsPatch({}, {config:outcome.data.config}, usuario)});
      }
      const year=Number(req.body?.year);
      if(!Number.isInteger(year)||year<2000||year>2100)return res.status(400).json({error:"Ano inválido."});
      const closedMonths=closedCompanyDreEntries(atual).filter(item=>item.competencia.startsWith(`${year}-`));
      const closedMonthNumbers=new Set(closedMonths.map(item=>Number(item.competencia.slice(5,7))-1));
      const requests=Array.from({length:12},(_,month)=>({year,month,period:"mes",scope:"company_dre",includeMemorial:true}))
        .filter(request=>!closedMonthNumbers.has(request.month));
      // Meses fechados são lidos da fotografia. Um ano inteiro fechado não
      // depende de arquivos de ponto que só seriam usados para recalcular.
      const fonteFinanceira=requests.length?await exigirCustosArquivados(atual):atual;
      const canonical=await loadCanonicalDre(db,currentCompany());
      const liveMonths=Array(12).fill(null);
      for(const row of buildRequestedDreProjectionRows(fonteFinanceira,requests,canonical.events)){
        liveMonths[row.month]=row.payload;
      }
      const months=overlayClosedCompanyDreYear(atual,year,liveMonths);
      const bankAudit=req.body?.includeBankAudit===true&&podeAcessarAba(usuario,"conc")
        ? buildDreBankAudit(fonteFinanceira,canonical,year,months) : null;
      return res.status(200).json({ok:true,year,months,layout:readAnnualLayout(fonteFinanceira.config),
        source:closedMonths.length?"canonical_ledger_with_closed_snapshots":"canonical_ledger",
        sourceRevision:`${dreSourceRevision({updatedAt,rowVersions,rowVersionsPontoObra})}|canonical:${canonical.revision}`,
        closedCompetences:closedMonths.map(item=>item.competencia),
        ...(bankAudit&&{bankAudit,revisions:readCompanyDreRevisions(atual,year),closings:closedMonths.map(item=>({
          competence:item.competencia, id:item.closingId, date:item.closedAt,
          author:(atual.fechamentosFinanceiros||[]).find(closing=>String(closing.id)===item.closingId)?.fechadoPor||"",
        }))}),
        issues:canonical.issues});
    }

    // Painel "Suas obras hoje": custo acumulado das obras ativas até o último
    // mês fechado, no mesmo motor do DRE por obra (com títulos nativos e custos
    // arquivados). Exige a aba Obras e acesso à DRE; perfil de uma obra só vê a sua.
    if(action==="obras-custo-acumulado"){
      const year=Number(req.body?.year),month=Number(req.body?.month);
      if(!Number.isInteger(year)||year<2000||year>2100||!Number.isInteger(month)||month<0||month>11){
        return res.status(400).json({error:"Período do custo acumulado inválido."});
      }
      if(!podeAcessarAba(usuario,"obras")||!(podeAcessarAba(usuario,"dre")||podeAcessarAba(usuario,"dre_emp"))){
        return res.status(403).json({error:"Este perfil não tem acesso ao custo das obras."});
      }
      const encerradas=new Set(["done","concluida","concluido","cancelada","cancelado","arquivada","arquivado"]);
      const obraIds=(atual.obras||[]).filter(obra=>obra?.id&&!encerradas.has(String(obra.status||"").toLowerCase())
        &&(!usuario.obraId||String(obra.id)===String(usuario.obraId))).map(obra=>obra.id);
      const fonteFinanceira=await exigirCustosArquivados(atual);
      const canonical=await loadCanonicalDre(db,currentCompany());
      return res.status(200).json({ok:true,custoAte:`${year}-${String(month+1).padStart(2,"0")}`,
        obras:buildAccumulatedWorkCosts(fonteFinanceira,{year,month,obraIds},canonical.events)});
    }

    if(action==="financial-management-report"){
      if(!["admin","financeiro"].includes(usuario.role)||usuario.obraId)return res.status(403).json({error:"A gestão de conciliação do DRE exige acesso financeiro sem restrição de obra."});
      const fonteFinanceira=await exigirCustosArquivados(atual);
      const canonical=await loadCanonicalDre(db,currentCompany());
      return res.status(200).json({ok:true,...buildIntegratedDreManagement(fonteFinanceira,canonical),updatedAt});
    }

    if(action==="financial-inter-bank-balance"){
      const {accountId,year,month}=req.body;
      res.setHeader?.("Cache-Control","no-store");
      if(currentCompany()==="mrc"&&process.env.MRC_INTER_CLIENT_ID){
        if(usaPin)return res.status(403).json({position:null});
        res.setHeader("Cache-Control","no-store");
        const {status,...result}=await interMrcBalanceAction({companyId:currentCompany(),user:usuario,accounts:atual.contasBancarias,body:req.body});
        return res.status(status).json(result);
      }
      const result=await readInterBankBalance({company:currentCompany(),user:usuario,data:atual,accountId,year,month});
      return res.status(result.status).json(result.body);
    }

    if(action==="financial-work-cost-evidence"){
      const {obraId,year,month,sourceType,sourceIds=[]}=req.body;
      if(typeof obraId!=="string"||!obraId||!Number.isInteger(year)||year<2000||year>2100||!Number.isInteger(month)||month<0||month>11||
        !Array.isArray(sourceIds)||sourceIds.some(id=>typeof id!=="string"||!id)||
        (sourceType?!["nota_fiscal","medicao_terceiro"].includes(sourceType)||!sourceIds.length:sourceIds.length>0)){
        return res.status(400).json({error:"Informe uma obra, competência e origem válidas."});
      }
      const canReadServices=podeAcessarAba(usuario,"terc")||podeAcessarAba(usuario,"fin");
      if(!podeAcessarAba(usuario,"dre")||(usuario.obraId&&String(usuario.obraId)!==obraId)||
        !(atual.obras||[]).some(work=>work.id===obraId)||(sourceType==="medicao_terceiro"&&!canReadServices)){
        return res.status(403).json({error:"Esta origem de custo está fora do seu acesso."});
      }
      res.setHeader?.("Cache-Control","no-store");
      const canonical=await loadCanonicalDre(db,currentCompany());
      const evidence=buildWorkDreCostEvidence(atual,{obraId,year,month,sourceType,sourceIds,canReadServices},canonical.events);
      return res.status(200).json({ok:true,...evidence});
    }

    if(action==="financial-dre-report"||action==="financial-company-dre-report"){
      const year=Number(req.body?.year),month=Number(req.body?.month);
      const period=["mes","q1","q2"].includes(req.body?.period)?req.body.period:"mes";
      const requestedWork=String(req.body?.obraId||"");
      const companyStatement=action==="financial-company-dre-report";
      if(!Number.isInteger(year)||year<2000||year>2100||!Number.isInteger(month)||month<0||month>11){
        return res.status(400).json({error:"Período do DRE inválido."});
      }
      // Mesma regra de abas da tela: sem a aba, a API também não entrega a DRE.
      if(companyStatement?!podeAcessarAba(usuario,"dre_emp"):!(podeAcessarAba(usuario,"dre")||podeAcessarAba(usuario,"dre_emp"))){
        return res.status(403).json({error:"Este perfil não tem acesso à DRE."});
      }
      if(companyStatement&&usuario.obraId){
        return res.status(403).json({error:"O DRE da empresa não está disponível para um perfil restrito a uma obra."});
      }
      if(!companyStatement&&usuario.obraId&&requestedWork!==String(usuario.obraId)){
        return res.status(403).json({error:"O DRE solicitado está fora do escopo da obra do usuário."});
      }
      const scope=companyStatement?"company_dre":(requestedWork||"empresa");
      const currentId=`${year}-${String(month+1).padStart(2,"0")}:${period}:${scope}`;
      const historyRequests=Array.from({length:6},(_,index)=>{
        const date=new Date(year,month-5+index,1);
        return {year:date.getFullYear(),month:date.getMonth(),period:"mes",scope};
      });
      const historyIds=historyRequests.map(item=>
        `${item.year}-${String(item.month+1).padStart(2,"0")}:mes:${scope}`);
      const ids=[...new Set([currentId,...historyIds])];
      const frozenById=companyStatement?closedCompanyDreBySourceId(atual):new Map();
      const frozenCurrent=companyStatement&&period==="mes"?closedCompanyDreFor(atual,year,month):null;
      const loadEvents=()=>db.from("financial_events")
        .select("source_id,payload,effective_date")
        .eq("company_id",currentCompany()).eq("event_type","dre_snapshot")
        .eq("source_type","dre_projection").in("source_id",ids);
      let {data:events,error}=await loadEvents();
      if(error)throw error;
      const currentEvent=(events||[]).find(event=>
        event.source_id===currentId&&event.payload?.active!==false);
      const canonical=await loadCanonicalDre(db,currentCompany());
      const sourceRevision=`${dreSourceRevision({updatedAt,rowVersions,rowVersionsPontoObra})}|canonical:${canonical.revision}`;
      const projectionIsCurrent=payload=>payload?.sourceRevision===sourceRevision&&payload?.projectionVersion===DRE_PROJECTION_VERSION;
      if(!frozenCurrent&&(
        !currentEvent
        ||!projectionIsCurrent(currentEvent.payload)
        ||(companyStatement&&!currentEvent.payload?.memorial)
      )){
        const fonteFinanceira=await exigirCustosArquivados(atual);
        const projectionRequests=[
          {year,month,period,scope,includeMemorial:companyStatement},
          ...historyRequests,
        ].filter(request=>{
          if(!companyStatement||request.period!=="mes")return true;
          const sourceId=`${request.year}-${String(request.month+1).padStart(2,"0")}:mes:company_dre`;
          return !frozenById.has(sourceId);
        });
        const rows=buildRequestedDreProjectionRows(fonteFinanceira,projectionRequests,canonical.events).map(row=>({
          company_id:currentCompany(),event_type:"dre_snapshot",source_type:"dre_projection",
          source_id:row.sourceId,effective_date:`${row.year}-${String(row.month+1).padStart(2,"0")}-01`,
          payload:{...row.payload,active:true,obraId:row.obraId,year:row.year,month:row.month,
            period:row.period,sourceRevision,projectionVersion:DRE_PROJECTION_VERSION},
          created_by:String(usuario.id||"system"),
        }));
        if(!readOnlyReview){
          const {error:projectionError}=await db.from("financial_events").upsert(rows,{
            onConflict:"company_id,event_type,source_type,source_id",
          });
          if(projectionError){
            console.error("Falha ao materializar o DRE canônico:",{
              code:projectionError.code,message:projectionError.message,
              details:projectionError.details,hint:projectionError.hint,
              sourceId:currentId,
            });
            return res.status(503).json({
              error:"O razão canônico não conseguiu atualizar a projeção deste período.",
              code:"DRE_PROJECTION_SYNC_FAILED",
            });
          }
          ({data:events,error}=await loadEvents());
          if(error)throw error;
        }else{
          const computed=new Map(rows.map(row=>[row.source_id,row]));
          events=[...(events||[]).filter(event=>!computed.has(event.source_id)),...computed.values()];
        }
      }
      const activeEvents=(events||[]).filter(event=>event.payload?.active!==false);
      const byId=new Map(activeEvents.map(event=>[event.source_id,event.payload]));
      const currentPayload=frozenCurrent?.payload||byId.get(currentId)||null;
      const history=historyIds.map(sourceId=>{
        const frozen=frozenById.get(sourceId);
        if(frozen)return frozen.payload;
        const payload=byId.get(sourceId);
        return (!companyStatement||projectionIsCurrent(payload))?payload||null:null;
      });
      const bankTraces=companyStatement&&currentPayload&&req.body?.includeBankAudit===true&&
        !usuario.obraId&&["admin","financeiro"].includes(usuario.role)&&podeAcessarAba(usuario,"conc")
        ? buildDreBankAudit(atual,canonical,year,[currentPayload]).traces : null;
      return res.status(200).json({
        ok:true,engineEnforced:FINANCIAL_ENGINE_ENFORCE,
        source:frozenCurrent?"closed_snapshot":"canonical_ledger",
        canonicalRevision:frozenCurrent?.canonicalRevision||canonical.revision,
        sourceRevision:frozenCurrent?.sourceRevision||sourceRevision,
        projectionVersion:frozenCurrent?.projectionVersion||DRE_PROJECTION_VERSION,
        closed:frozenCurrent?{
          closingId:frozenCurrent.closingId,
          competence:frozenCurrent.competencia,
          closedAt:frozenCurrent.closedAt,
          closedById:frozenCurrent.closedById,
        }:null,
        issues:frozenCurrent?[]:canonical.issues.filter(issue=>!usuario.obraId||issue.obraId===String(usuario.obraId)),
        current:currentPayload,
        history,
        ...(bankTraces&&{bankTraces}),
        ...(companyStatement?{closedHistory:historyIds.filter(id=>frozenById.has(id)).map(id=>id.slice(0,7))}:{}),
      });
    }

    if(action==="backup-status")return res.status(200).json({ok:true,configured:!!process.env.BACKUP_ENCRYPTION_KEY,destination:"OneDrive",folder:backupFolder()});
    if(action==="backup-create"){
      if(usuario.role!=="admin")return res.status(403).json({error:"Apenas administradores operam backups."});
      return res.status(201).json(await criarBackupOneDrive(req,usuario.id));
    }
    if(action==="backup-verify"){
      if(usuario.role!=="admin")return res.status(403).json({error:"Apenas administradores verificam backups."});
      return res.status(200).json(await verificarBackupOneDrive(req));
    }

    // ── 3. Carregar ────────────────────────────────────────────────
    if(action==='commercial-contract-model'){
      if(usuario.role!=='admin')return res.status(403).json({error:'Somente o administrador pode consultar o texto protegido dos modelos.'});
      return res.status(200).json({ok:true,model:{id:contractSourceModel.id,version:contractSourceModel.version,nodes:contractSourceModel.nodes}});
    }
    if (action === "load") {
      const workspace = await loadCompanyWorkspace({ data: atual, updatedAt, user: usuario });
      // F2: só observa; com a chave desligada não lê nada e não muda o retorno.
      await conferirLeituraPedidos({ companyId: currentCompany(), data: atual });
      return res.status(200).json(workspace);
    }

    if(action==="persistence-health"){
      const { status, body } = await checkPersistenceHealth(usuario);
      return res.status(status).json(body);
    }

    const saveOperation=action==="save"||action==="save-sections"
      ?legacySaveOperation(req.body,currentCompany(),String(usuario.id),action):null;
    const replaySave=async()=>{
      const confirmed=await lerLinha();
      const savedSections=action==="save-sections"?prepareSectionSave(req.body,confirmed.payload).keys:undefined;
      const complete=await anexarCustosArquivados(confirmed.payload);
      return legacySaveResponder(res)(200,{ok:true,replayed:true,merged:true,
        data:projectDataForUser(complete,usuario),updatedAt:confirmed.updatedAt,savedSections});
    };
    if(saveOperation&&await readLegacySaveReceipt(db,saveOperation))return await replaySave();

    // ── 4. Salvar somente os módulos alterados ─────────────────────
    // O estado histórico continua compatível com o blob existente, porém o
    // navegador não precisa mais reenviar (e duplicar como base) toda a empresa
    // a cada clique. Cada chave de primeiro nível funciona como uma unidade de
    // alteração: Obras, RH, Compras, Financeiro etc. Em concorrência, somente
    // as seções realmente tocadas entram no merge de três vias.
    if (action === "save-sections") {
      const reply=legacySaveResponder(res);
      const input=prepareSectionSave(req.body||{},atual);
      if(!input.ok)return reply(400,{error:input.error});
      const {sections,baseSections,expectedUpdatedAt,keys:chaves}=input;
      if(chaves.includes("budgetCompositionHistory"))return reply(409,{error:"O histórico é gerado ao salvar uma composição própria."});
      const commandOnlySections=["commercialContractRecords","commercialContractCompany","workFileCabinets","engineeringProjects","attendance","attendanceLocks","unlockRequests","dailyCheckDate","attendanceOperationReceipts","changeLog","fechamentosFinanceiros","reconciliationDocuments","companyReceivables"];
      const legacyPointWrite=chaves.find(key=>commandOnlySections.includes(key));
      if(legacyPointWrite)return reply(409,{
        error:`A seção ${legacyPointWrite} exige o comando granular do servidor.`,
        code:"ATTENDANCE_GRANULAR_REQUIRED",
      });
      // E1.1: transferência entre obras só pelos comandos (move custo na DRE).
      if(chaves.includes("movEstoque")){
        const transferenciaAlterada=stockTransferSectionViolation(atual?.movEstoque,sections.movEstoque);
        if(transferenciaAlterada)return res.status(409).json({
          error:"Transferência entre obras só pode ser enviada, recebida ou estornada pela tela de Estoque.",
          code:"STOCK_TRANSFER_COMMAND_REQUIRED",
        });
      }
      // Mesmo em sombra, toda mutação financeira atualiza a projeção
      // canônica na mesma transação do blob. Assim o DRE pode ler o razão sem
      // ficar defasado; FIN-003 continua sendo apenas o bloqueio das escritas
      // legadas, ainda desligado.
      const secoesFinanceiras=Object.fromEntries(chaves.map(key=>[key,sections[key]]));
      const sincronizaFinanceiro=hasLegacyFinancialWrite(secoesFinanceiras);
      const protegeDreFechado=sincronizaFinanceiro;
      if (!chaves.length) return reply(200,{ ok:true, updatedAt, unchanged:true });
      if(process.env.POSTGRES_URL_NON_POOLING){
        const outcome=await executarMutacaoMultiLinha({
          actor:usuario,
          action:legacySaveAuditAction(action,sincronizaFinanceiro),
          financial:sincronizaFinanceiro,
          domains:chaves.map(domainForField),
          linha:{payload:atual,rowVersions,linhasBrutas:linha.linhasBrutas},
          cronometro,saveOperation,
          mutate:async({payload:current,updatedAt:lockedUpdatedAt,transaction})=>{
            const houveConcorrencia=expectedUpdatedAt&&lockedUpdatedAt
              &&!sameSaveInstant(expectedUpdatedAt,lockedUpdatedAt);
            if(houveConcorrencia&&!baseSections)return {
              kind:"error",status:409,conflict:true,
              error:"A versão de origem é necessária para mesclar alterações concorrentes.",
              currentUpdatedAt:lockedUpdatedAt,
            };
            if(houveConcorrencia){
              const conflicts=findSectionConflicts(baseSections,sections,current,chaves);
              if(conflicts.length)return {
                kind:"error",status:409,conflict:true,
                error:"Outro operador alterou o mesmo registro. Atualize os dados antes de tentar novamente.",
                conflicts,currentUpdatedAt:lockedUpdatedAt,
              };
            }
            const value={...(current||{})};
            chaves.forEach(key=>{
              value[key]=baseSections&&Object.prototype.hasOwnProperty.call(baseSections,key)
                ?mergeThreeWay(baseSections[key],sections[key],current?.[key])
                :sections[key];
            });
            const erroSnapshotObra=validateProjectFinancialSnapshotPolicy({
              engineEnforced:FINANCIAL_ENGINE_ENFORCE,before:current,after:value,
            });
            if(!erroSnapshotObra.ok)return {kind:"error",status:409,error:erroSnapshotObra.error,code:"PROJECT_FINANCIAL_COMMAND_REQUIRED"};
            const erroMotorFinanceiro=validateFinancialWritePath({
              engineEnforced:FINANCIAL_ENGINE_ENFORCE,sections:secoesFinanceiras,
            });
            if(!erroMotorFinanceiro.ok)return {kind:"error",status:409,error:erroMotorFinanceiro.error,code:"FINANCIAL_ENGINE_ENFORCED"};
            const erroAutorizacao=authorizeSectionChanges(usuario,secoesFinanceiras,{before:current,after:value});
            if(erroAutorizacao)return {kind:"error",status:403,error:erroAutorizacao};
            // Valida o que será gravado (a mesclagem de três vias), não o eco
            // da tela: um registro que o cliente não tocou volta do banco
            // intacto, mesmo que a cópia dele no navegador tenha sido
            // normalizada (ex.: versão aprovada de orçamento).
            const erroExclusao=validateNoPhysicalDeletes(
              Object.fromEntries(chaves.map(key=>[key,current?.[key]])),
              Object.fromEntries(chaves.map(key=>[key,value[key]])),
            );
            if(erroExclusao)return {kind:"error",status:409,error:erroExclusao};
            const erroGarantia=validateTechnicalRetentionPolicy(current,value);
            if(erroGarantia)return {kind:'error',status:403,error:erroGarantia};
            const erroBaseline=validateBudgetBaselinePolicy(current,value,usuario);
            if(erroBaseline)return {kind:"error",status:403,error:erroBaseline};
            const erroBaseContabil=validateAccountingSnapshotPolicy(current,value);
            if(erroBaseContabil)return {kind:"error",status:403,error:erroBaseContabil};
            const erroBaselinePlano=validatePlanningBaselinePolicy(current,value,usuario);
            if(erroBaselinePlano)return {kind:"error",status:403,error:erroBaselinePlano};
            if(chaves.includes("conferencias")){
              const origin=baseSections&&Object.prototype.hasOwnProperty.call(baseSections,"conferencias")
                ?baseSections.conferencias:current?.conferencias;
              const erro=validarAlteracoesConferencias(usuario,origin||[],sections.conferencias||[],current?.conferencias||[],current?.obras||[]);
              if(erro)return {kind:"error",status:403,error:erro};
            }
            if(chaves.includes("pedidos")){
              const origin=baseSections&&Object.prototype.hasOwnProperty.call(baseSections,"pedidos")
                ?baseSections.pedidos:current?.pedidos;
              const erro=validatePurchaseChanges(usuario,origin||[],sections.pedidos||[]);
              if(erro)return {kind:"error",status:403,error:erro};
            }
            if(chaves.some(key=>["solicitacoesCompra","cotacoes","pedidos","notasFiscais"].includes(key))){
              const erro=validateProcurementChain(value);
              if(erro)return {kind:"error",status:409,error:erro};
            }
            if(chaves.includes("obras")){
              const origin=baseSections&&Object.prototype.hasOwnProperty.call(baseSections,"obras")
                ?baseSections.obras:current?.obras;
              const erro=validarExclusaoObras(usuario,origin||[],sections.obras||[]);
              if(erro)return {kind:"error",status:403,error:erro};
            }
            if(protegeDreFechado){
              const closedGuard=await validarImutabilidadeDreFechado({
                before:current,after:value,
              });
              if(!closedGuard.ok)return {
                kind:"error",status:409,error:closedGuard.error,code:closedGuard.code,
                closedDreChanges:closedGuard.changes||[],
                      };
            }
            return {
              kind:"save",data:chaves.includes("composicoesEmpresa")
                ?retainBudgetCompositionHistory(current,value,new Date().toISOString()):value,
              merged:!!houveConcorrencia,
              ...compactAuditSnapshots(
                Object.fromEntries(chaves.map(key=>[key,current?.[key]])),
                Object.fromEntries(chaves.map(key=>[key,value?.[key]])),
              ),
            };
          },
        });
        if(outcome.kind==="replayed")return await replaySave();
        if(outcome.kind==="error")return reply(outcome.status||409,{
          error:outcome.error,code:outcome.code,
          ...(outcome.closedDreChanges?.length?{closedDreChanges:outcome.closedDreChanges}:{}),
          ...(outcome.conflict?{
            conflict:true,reason:outcome.error,conflicts:outcome.conflicts,
            currentUpdatedAt:outcome.currentUpdatedAt,
          }:{}),
        });
        if(chaves.includes("usuarios")||chaves.includes("obras"))await salvarIndicePerfis(outcome.data);
        return reply(200,{
          ok:true,merged:!!outcome.merged,
          data:outcome.merged?projectDataForUser(outcome.data,usuario):undefined,
          updatedAt:outcome.updatedAt,savedSections:chaves,
        });
      }
      // Com competência fechada não existe fallback otimista: sem a conexão
      // transacional não conseguimos provar que a mutação preserva o DRE.
      if(protegeDreFechado&&closedCompanyDreEntries(atual).length)return reply(503,{
        error:"Há competência financeira fechada. Esta alteração exige a conexão transacional do servidor.",
        code:"CLOSED_DRE_TRANSACTION_REQUIRED",
      });
      // Caminho sem conexão transacional (só ambiente sem POSTGRES_URL): grava
      // apenas a core, então recusa seção que já mora em linha própria.
      const secaoEmOutraLinha=chaves.find(key=>
        domainForField(key)!==DOMAIN_ROW.CORE&&rowVersions[domainForField(key)]!=null);
      if(secaoEmOutraLinha)return reply(409,{
        error:"Recarregue a página para salvar estas alterações.",code:"SECTION_IN_OWN_ROW",section:secaoEmOutraLinha,
      });
      const erroSnapshotObra=validateProjectFinancialSnapshotPolicy({
        engineEnforced:FINANCIAL_ENGINE_ENFORCE,before:atual,after:{...atual,...sections},
      });
      if(!erroSnapshotObra.ok)return reply(409,{error:erroSnapshotObra.error,code:"PROJECT_FINANCIAL_COMMAND_REQUIRED"});
      const erroMotorFinanceiro=validateFinancialWritePath({engineEnforced:FINANCIAL_ENGINE_ENFORCE,sections:secoesFinanceiras});
      if(!erroMotorFinanceiro.ok)return reply(409,{error:erroMotorFinanceiro.error,code:"FINANCIAL_ENGINE_ENFORCED"});
      const aplicar = estado => {
        const value={...estado,...Object.fromEntries(chaves.map(key=>[key,
        baseSections&&Object.prototype.hasOwnProperty.call(baseSections,key)
          ?mergeThreeWay(baseSections[key],sections[key],estado?.[key]):sections[key],
        ]))};
        return chaves.includes("composicoesEmpresa")
          ?retainBudgetCompositionHistory(estado,value,new Date().toISOString()):value;
      };
      let valor=aplicar(atual);
      const erroAutorizacao=authorizeSectionChanges(usuario,secoesFinanceiras,{before:atual,after:valor});
      if(erroAutorizacao)return reply(403,{error:erroAutorizacao});
      const erroExclusao=validateNoPhysicalDeletes(
        Object.fromEntries(chaves.map(key=>[key,atual?.[key]])),
        Object.fromEntries(chaves.map(key=>[key,valor[key]])),
      );
      if(erroExclusao)return reply(409,{error:erroExclusao});
      const erroGarantia=validateTechnicalRetentionPolicy(atual,{...atual,...sections});
            if(erroGarantia)return reply(403,{error:erroGarantia});
            const erroBaseline=validateBudgetBaselinePolicy(atual,{...atual,...sections},usuario);
      if(erroBaseline)return reply(403,{error:erroBaseline});
      const erroBaseContabil=validateAccountingSnapshotPolicy(atual,{...atual,...sections});
      if(erroBaseContabil)return reply(403,{error:erroBaseContabil});
      const erroBaselinePlano=validatePlanningBaselinePolicy(atual,{...atual,...sections},usuario);
      if(erroBaselinePlano)return reply(403,{error:erroBaselinePlano});
      const erroConciliacaoBancaria=validateBankReconciliationPolicy(atual,{...atual,...sections},usuario);
      if(erroConciliacaoBancaria)return reply(403,{error:erroConciliacaoBancaria});
      if(chaves.includes("conferencias")){
        const baseConferencias=baseSections&&Object.prototype.hasOwnProperty.call(baseSections,"conferencias")?baseSections.conferencias:atual?.conferencias;
        const erroPermissao=validarAlteracoesConferencias(usuario,baseConferencias||[],sections.conferencias||[],atual?.conferencias||[],atual?.obras||[]);
        if(erroPermissao)return reply(403,{error:erroPermissao});
      }
      if(chaves.includes("pedidos")){
        const basePedidos=baseSections&&Object.prototype.hasOwnProperty.call(baseSections,"pedidos")?baseSections.pedidos:atual?.pedidos;
        const erroCompras=validatePurchaseChanges(usuario,basePedidos||[],sections.pedidos||[]);
        if(erroCompras)return reply(403,{error:erroCompras});
      }
      if(chaves.some(key=>["solicitacoesCompra","cotacoes","pedidos","notasFiscais"].includes(key))){
        const erroCadeiaCompras=validateProcurementChain({...atual,...sections});
        if(erroCadeiaCompras)return reply(409,{error:erroCadeiaCompras});
      }
      if(chaves.includes("obras")){
        const baseObras=baseSections&&Object.prototype.hasOwnProperty.call(baseSections,"obras")?baseSections.obras:atual?.obras;
        const erroObras=validarExclusaoObras(usuario,baseObras||[],sections.obras||[]);
        if(erroObras)return reply(403,{error:erroObras});
      }

      const houveConcorrencia=expectedUpdatedAt&&updatedAt&&!sameSaveInstant(expectedUpdatedAt,updatedAt);
      if(houveConcorrencia&&!baseSections)return reply(409,{conflict:true,reason:"A versão de origem é necessária para mesclar alterações concorrentes."});
      if(houveConcorrencia){
        const conflicts=findSectionConflicts(baseSections,sections,atual,chaves);
        if(conflicts.length)return reply(409,{conflict:true,reason:"Outro operador alterou o mesmo registro. Atualize os dados antes de tentar novamente.",conflicts,currentUpdatedAt:updatedAt});
      }
      let agora=new Date().toISOString();
      const salvarVersao=sincronizaFinanceiro?salvarFinanceiroComAuditoria:salvarComAuditoria;
      const saveAction=legacySaveAuditAction(action,sincronizaFinanceiro);
      const gravacao=await salvarVersao({expectedUpdatedAt:updatedAt,value:valor,rowVersions,actor:usuario,action:saveAction,saveOperation,
        ...compactAuditSnapshots(Object.fromEntries(chaves.map(key=>[key,atual?.[key]])),Object.fromEntries(chaves.map(key=>[key,valor?.[key]])))});
      if(gravacao.replayed)return await replaySave();
      let gravado=gravacao.applied?{updated_at:gravacao.updatedAt}:null;

      let combinado=houveConcorrencia;
      if(!gravado){
        const retry=await retryLegacySave({
          readCurrent:lerLinha,base:baseSections,incoming:sections,keys:chaves,sections:secoesFinanceiras,
          merge:aplicar,save:attempt=>salvarVersao({...attempt,saveOperation}),actor:usuario,action:saveAction,
          onRetry:()=>{agora=new Date().toISOString();},
        });
        if(!retry.ok){
          if(saveOperation&&await readLegacySaveReceipt(db,saveOperation))return await replaySave();
          return reply(retry.status,retry.body);
        }
        if(retry.replayed)return await replaySave();
        valor=retry.value;
        gravado={updated_at:retry.updatedAt};combinado=true;
      }
      if(chaves.includes("usuarios")||chaves.includes("obras"))await salvarIndicePerfis(valor);
      return reply(200,{ok:true,merged:combinado,data:combinado?projectDataForUser(valor,usuario):undefined,updatedAt:gravado?.updated_at||agora,savedSections:chaves});
    }

    // ── 4b. Salvar blob completo (compatibilidade / primeiro acesso) ─
    if (action === "save") {
      const reply=legacySaveResponder(res);
      const input=prepareBlobSave(req.body||{});
      if(!input.ok)return reply(400,{error:input.error});
      const {payload,basePayload,expectedUpdatedAt}=input;
      // Depois do primeiro fechamento mensal, o blob completo não é mais uma
      // unidade de escrita segura: qualquer alteração deve passar por comando
      // ou save-sections, onde o DRE fechado é revalidado antes do commit.
      if((atual.fechamentosFinanceiros||[]).some(item=>["fechado","reaberto"].includes(item.status)))return reply(409,{
        error:"Há histórico de fechamento financeiro. Recarregue a página e salve pela operação granular do módulo.",
        code:"CLOSED_DRE_GRANULAR_REQUIRED",
      });
      if(Object.hasOwn(payload,"budgetCompositionHistory"))return reply(409,{error:"O histórico é gerado ao salvar uma composição própria."});
      const commandOnlySections=["commercialContractRecords","commercialContractCompany","workFileCabinets","engineeringProjects","attendance","attendanceLocks","unlockRequests","dailyCheckDate","attendanceOperationReceipts","changeLog","fechamentosFinanceiros","reconciliationDocuments","companyReceivables"];
      const attemptedCommandOnly=commandOnlySections.find(key=>
        Object.prototype.hasOwnProperty.call(payload,key)&&!igual(payload?.[key],
          key==="reconciliationDocuments"?projectDataForUser(atual,usuario)[key]:atual?.[key]));
      if(attemptedCommandOnly)return reply(409,{
        error:`A seção ${attemptedCommandOnly} exige o comando granular do servidor.`,
        code:"ATTENDANCE_GRANULAR_REQUIRED",
      });
      const incomingPayload={...payload};
      commandOnlySections.forEach(key=>{
        if(Object.prototype.hasOwnProperty.call(atual||{},key))incomingPayload[key]=atual[key];
        else delete incomingPayload[key];
      });
      const secoesAlteradas=Object.fromEntries([...new Set([...Object.keys(incomingPayload||{}),...Object.keys(atual||{})])]
        .filter(key=>key!=="budgetCompositionHistory"&&key!=="rentalClientWorks"&&!igual(incomingPayload?.[key],atual?.[key])).map(key=>[key,incomingPayload?.[key]]));
      const legacyPointWrite=Object.keys(secoesAlteradas).find(key=>
        commandOnlySections.includes(key));
      if(legacyPointWrite)return reply(409,{
        error:`A seção ${legacyPointWrite} exige o comando granular do servidor.`,
        code:"ATTENDANCE_GRANULAR_REQUIRED",
      });
      // O envio completo grava só a linha core: uma seção que já mora em linha
      // própria (orçamentos, equipamentos...) seria descartada em silêncio.
      const secaoEmOutraLinha=Object.keys(secoesAlteradas).find(key=>
        domainForField(key)!==DOMAIN_ROW.CORE&&rowVersions[domainForField(key)]!=null);
      if(secaoEmOutraLinha)return reply(409,{
        error:"Recarregue a página para salvar estas alterações.",code:"SECTION_IN_OWN_ROW",section:secaoEmOutraLinha,
      });
      const sincronizaFinanceiro=hasLegacyFinancialWrite(secoesAlteradas);
      const erroSnapshotObra=validateProjectFinancialSnapshotPolicy({
        engineEnforced:FINANCIAL_ENGINE_ENFORCE,before:atual,after:incomingPayload,
      });
      if(!erroSnapshotObra.ok)return reply(409,{error:erroSnapshotObra.error,code:"PROJECT_FINANCIAL_COMMAND_REQUIRED"});
      const erroMotorFinanceiro=validateFinancialWritePath({engineEnforced:FINANCIAL_ENGINE_ENFORCE,sections:secoesAlteradas});
      if(!erroMotorFinanceiro.ok)return reply(409,{error:erroMotorFinanceiro.error,code:"FINANCIAL_ENGINE_ENFORCED"});
      const aplicarBlob=estado=>{
        const value=basePayload?mergeThreeWay(basePayload,incomingPayload,estado):incomingPayload;
        return retainBudgetCompositionHistory(estado,value,new Date().toISOString());
      };
      let valor=aplicarBlob(atual);
      const erroAutorizacao=authorizeSectionChanges(usuario,secoesAlteradas,{before:atual,after:valor});
      if(erroAutorizacao)return reply(403,{error:erroAutorizacao});
      const erroExclusao=validateNoPhysicalDeletes(atual,incomingPayload);
      if(erroExclusao)return reply(409,{error:erroExclusao});
      const erroGarantia=validateTechnicalRetentionPolicy(atual,incomingPayload);
            if(erroGarantia)return reply(403,{error:erroGarantia});
            const erroBaseline=validateBudgetBaselinePolicy(atual,incomingPayload,usuario);
      if(erroBaseline)return reply(403,{error:erroBaseline});
      const erroBaseContabil=validateAccountingSnapshotPolicy(atual,incomingPayload);
      if(erroBaseContabil)return reply(403,{error:erroBaseContabil});
      const erroBaselinePlano=validatePlanningBaselinePolicy(atual,incomingPayload,usuario);
      if(erroBaselinePlano)return reply(403,{error:erroBaselinePlano});
      const erroConciliacaoBancaria=validateBankReconciliationPolicy(atual,incomingPayload,usuario);
      if(erroConciliacaoBancaria)return reply(403,{error:erroConciliacaoBancaria});
      if(!igual(incomingPayload.conferencias,atual?.conferencias)){
        const erroPermissao=validarAlteracoesConferencias(usuario,basePayload?.conferencias||atual?.conferencias||[],incomingPayload.conferencias||[],atual?.conferencias||[],atual?.obras||[]);
        if(erroPermissao)return reply(403,{error:erroPermissao});
      }
      if(!igual(incomingPayload.pedidos,atual?.pedidos)){
        const erroCompras=validatePurchaseChanges(usuario,basePayload?.pedidos||atual?.pedidos||[],incomingPayload.pedidos||[]);
        if(erroCompras)return reply(403,{error:erroCompras});
      }
      if(["solicitacoesCompra","cotacoes","pedidos","notasFiscais"].some(key=>!igual(incomingPayload?.[key],atual?.[key]))){
        const erroCadeiaCompras=validateProcurementChain(incomingPayload);
        if(erroCadeiaCompras)return reply(409,{error:erroCadeiaCompras});
      }
      if(!igual(incomingPayload.obras,atual?.obras)){
        const erroObras=validarExclusaoObras(usuario,basePayload?.obras||atual?.obras||[],incomingPayload.obras||[]);
        if(erroObras)return reply(403,{error:erroObras});
      }

      // Se outro salvou depois da sua leitura, recusa — e devolve a versão
      // do servidor + o que você tentou salvar, para o app reaplicar.
      //
      // ⚠️ COMPARAR INSTANTE, NÃO STRING.
      //
      // Este trecho já teve um bug que travava TODO salvamento a partir do
      // segundo. O JS gera "2026-07-14T09:46:11.545Z"; o Postgres, na coluna
      // timestamptz, devolve "2026-07-14T09:46:11.545+00:00". É o MESMO
      // instante, mas são strings diferentes — e comparar com !== dava
      // conflito eterno. O ponto simplesmente não salvava.
      const houveConcorrencia=expectedUpdatedAt&&updatedAt&&!sameSaveInstant(expectedUpdatedAt,updatedAt);
      if(houveConcorrencia&&basePayload){
        const conflicts=findSectionConflicts(basePayload,incomingPayload,atual,Object.keys(secoesAlteradas));
        if(conflicts.length)return reply(409,{conflict:true,reason:"Outro operador alterou o mesmo registro. Atualize os dados antes de tentar novamente.",conflicts,currentUpdatedAt:updatedAt});
      }
      if(houveConcorrencia&&!basePayload)return reply(409,{conflict:true,reason:"Outro usuário salvou enquanto você trabalhava.",currentData:projectDataForUser(atual,usuario),currentUpdatedAt:updatedAt});

      const agora = new Date().toISOString();
      const beforeAudit=Object.fromEntries(Object.keys(secoesAlteradas).map(key=>[key,atual?.[key]]));
      const afterAudit=Object.fromEntries(Object.keys(secoesAlteradas).map(key=>[key,valor?.[key]]));

      // .select() devolve a linha COMO O BANCO A GUARDOU. Assim o carimbo que
      // mandamos de volta ao navegador é exatamente o que estará lá na próxima
      // comparação — sem discrepância de formato.
      const salvarVersao=sincronizaFinanceiro?salvarFinanceiroComAuditoria:salvarComAuditoria;
      const saveAction=legacySaveAuditAction(action,sincronizaFinanceiro);
      const primeira=await salvarVersao({expectedUpdatedAt:updatedAt,value:valor,rowVersions,actor:usuario,action:saveAction,before:beforeAudit,after:afterAudit,saveOperation});
      if(primeira.replayed)return await replaySave();
      let gravado=primeira.applied?{updated_at:primeira.updatedAt}:null;
      // Outra gravação pode entrar entre a leitura e o UPDATE. A condição no
      // updated_at impede sobrescrita; nesse caso relê e reaplica a mesma mescla.
      if(!gravado){
        if(!basePayload){
          if(saveOperation&&await readLegacySaveReceipt(db,saveOperation))return await replaySave();
          return reply(409,{conflict:true,reason:"Outro usuário salvou ao mesmo tempo."});
        }
        const retry=await retryLegacySave({
          readCurrent:lerLinha,base:basePayload,incoming:incomingPayload,keys:Object.keys(secoesAlteradas),
          sections:secoesAlteradas,merge:aplicarBlob,
          save:attempt=>salvarVersao({...attempt,saveOperation}),actor:usuario,action:saveAction,
        });
        if(!retry.ok){
          if(saveOperation&&await readLegacySaveReceipt(db,saveOperation))return await replaySave();
          return reply(retry.status,retry.body);
        }
        if(retry.replayed)return await replaySave();
        valor=retry.value;
        gravado={updated_at:retry.updatedAt};
      }
      if(indicePerfisMudou(atual,valor))await atualizarIndicePerfisSeguro(valor);
      return reply(200,{ ok: true, merged:!!houveConcorrencia||!sameSaveInstant(gravado?.updated_at,agora), data:(houveConcorrencia||!sameSaveInstant(gravado?.updated_at,agora))?projectDataForUser(valor,usuario):undefined, updatedAt: gravado?.updated_at || agora });
    }

    // ── 5. Quinzenas arquivadas ────────────────────────────────────
    //
    // O dataset principal e UM json so, e a Vercel corta o corpo da
    // requisicao em ~4,5MB. Com 60 funcionarios lancando ponto todo dia,
    // um dia o save simplesmente para de passar. A saida: quinzena
    // finalizada e paga sai do json principal e vira uma LINHA PROPRIA
    // (key `arced_ponto_v1__arq__2026-07-Q1`), consultada sob demanda.
    //
    // A cirurgia acontece AQUI, no servidor, sobre o estado atual do
    // banco: mover os lancamentos e gravar as duas linhas na mesma
    // requisicao elimina a janela em que um conflito perderia dados.
    // O papel (rh/admin) e conferido aqui - a tela apenas esconde o botao.

    if (action === "archive-quinzena") {
      if (!canAccessCompanyAttendanceArchive(usuario)) {
        return res.status(403).json({ error: "Arquivar a quinzena exige acesso à Gestão do ponto da empresa inteira." });
      }
      const { quinzenaId, label, dates } = req.body.archive || {};
      if (!quinzenaValida(quinzenaId) || !Array.isArray(dates) || !dates.length) {
        return res.status(400).json({ error: "Quinzena inválida." });
      }
      if ((atual?.quinzenasArquivadas || {})[quinzenaId]) {
        return res.status(409).json({ error: "Esta quinzena já foi arquivada." });
      }
      const certificateCheck=await checkPayrollCertificates({data:atual,periodKey:quinzenaId,archiveDates:dates,db,company:currentCompany()});
      const certificateBlock=payrollCertificateBlocker(certificateCheck);
      if(certificateBlock)return res.status(certificateBlock.status).json({error:certificateBlock.error});
      const { data: jaExiste } = await db.from("company_app_data")
        .select("key").eq("company_id", currentCompany()).eq("key", chaveArquivo(quinzenaId)).maybeSingle();
      if (jaExiste) {
        return res.status(409).json({ error: "Esta quinzena já foi arquivada." });
      }

      // Recorta do attendance principal apenas as datas da quinzena.
      const setDatas = new Set(dates);
      const fatia = {};
      const restante = {};
      let totalLanc = 0;
      for (const [empId, mapa] of Object.entries(atual?.attendance || {})) {
        const dentro = {};
        const fora = {};
        for (const [d, reg] of Object.entries(mapa || {})) {
          if (setDatas.has(d)) { dentro[d] = reg; totalLanc += 1; }
          else fora[d] = reg;
        }
        if (Object.keys(dentro).length) fatia[empId] = dentro;
        if (Object.keys(fora).length) restante[empId] = fora;
      }
      if (!totalLanc) {
        return res.status(400).json({ error: "Não há lançamentos nesta quinzena para arquivar." });
      }

      // Fotografia dos funcionarios envolvidos: diaria e beneficios DA EPOCA
      // ficam congelados no arquivo, mesmo que o cadastro mude depois.
      const idsEnvolvidos = new Set(Object.keys(fatia).map(String));
      const employeesSnapshot = (atual?.employees || [])
        .filter(e => idsEnvolvidos.has(String(e.id)))
        .map(e => ({
          id: e.id, name: e.name, role: e.role || "", obra: e.obra || "",
          dailyRate: Number(e.dailyRate || 0),
          monthlySalary: Number(e.monthlySalary || 0),
          remunerationMode: ["clt", "mei"].includes(e.remunerationMode) ? e.remunerationMode : "daily",
          meiMonthlyValue: Number(e.meiMonthlyValue || 0),
          remunerationEffectiveFrom: String(e.remunerationEffectiveFrom || ""),
          remunerationHistory:(e.remunerationHistory||[]).map(item=>({
            date:String(item?.date||""),
            mode:["clt","mei"].includes(item?.mode)?item.mode:"daily",
          })),
          obraHistory:(e.obraHistory||[]).map(item=>({
            date:String(item?.date||""),
            fromObraId:String(item?.fromObraId||item?.fromId||""),
            toObraId:String(item?.toObraId||item?.toId||""),
          })),
          vtDaily: Number(e.vtDaily || 0), vrDaily: Number(e.vrDaily || 0),
          workdayHours: Number(e.workdayHours || 8),
          workStart: String(e.workStart || "07:00"),
          overtimeAdditionalPercent: Number(e.overtimeAdditionalPercent ?? 50),
          startDate: e.startDate || "", endDate: e.endDate || "",
        }));

      const agora = new Date().toISOString();
      const meta = {
        quinzenaId,
        label: String(label || quinzenaId),
        inicio: dates[0],
        fim: dates[dates.length - 1],
        totalLancamentos: totalLanc,
        funcionarios: employeesSnapshot.length,
        archivedAt: agora,
        archivedBy: { id: usuario.id, nome: usuario.nome },
      };
      // Autoritativo: o cliente informa apenas qual quinzena será arquivada.
      // Valores são calculados exclusivamente pelo servidor com a fotografia
      // de ponto, lotação, diária e benefícios que acabou de ler do banco.
      const resumoFinanceiro = normalizeArchivedCosts(
        summarizeArchivedCosts(
          { attendance: fatia, employeesSnapshot },
          atual?.config,
          atual?.employees||[],
          atual?.titulosFolha||[],
        )
      );

      const novoPrincipal = {
        ...atual,
        attendance: restante,
        archivedLaborCosts: {
          ...(atual?.archivedLaborCosts || {}),
          [quinzenaId]: resumoFinanceiro,
        },
        quinzenasArquivadas: { ...(atual?.quinzenasArquivadas || {}), [quinzenaId]: meta },
      };
      const archiveValue={meta,attendance:fatia,employeesSnapshot,financialSnapshot:resumoFinanceiro};
      const closedArchive=await validarImutabilidadeDreFechadoLeitura({
        before:atual,after:novoPrincipal,
      });
      if(!closedArchive.ok)return res.status(409).json({
        error:closedArchive.error,code:closedArchive.code,
        ...(closedArchive.changes?.length?{closedDreChanges:closedArchive.changes}:{}),
      });
      // `attendance` está sendo gravado aqui de verdade (é o objetivo do
      // arquivamento) - por isso keepDomain=PONTO garante que ele nunca é
      // removido, mesmo que a linha própria de Ponto já exista. Mas o
      // ARQUIVAMENTO em si sempre grava a linha core (mainKey=KEY, sem
      // roteamento por domínio) - se a linha de Ponto já existir, o
      // `attendance` reduzido gravado aqui fica sem efeito na próxima
      // leitura (a mesclagem sempre prioriza a linha de Ponto sobre a
      // core). Isso é uma limitação conhecida, não corrigida nesta rodada -
      // ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md.
      const transaction=await executarArquivoPontoTransacional({
        mode:"archive",expectedUpdatedAt:updatedAt,mainValue:coreFieldsOnly(novoPrincipal,rowVersions,DOMAIN_ROW.PONTO),
        archiveKey:chaveArquivo(quinzenaId),archiveValue,actor:usuario,
        before:{quinzenaId,attendance:fatia},
        after:{quinzenaId,meta,financialSnapshot:resumoFinanceiro},
      });
      if(!transaction.applied){
        const status=transaction.reason==="archive_exists"?409:transaction.reason==="concurrent_update"?409:500;
        return res.status(status).json({
          error:transaction.reason==="archive_exists"?"Esta quinzena já foi arquivada.":"Os dados mudaram durante o arquivamento. Recarregue e tente novamente.",
          code:`ATTENDANCE_ARCHIVE_${transaction.reason.toUpperCase()}`,
        });
      }
      await sincronizarPontoAposArquivo({rowVersions,novoPrincipal,actor:usuario,quinzenaId,action:"attendance_archive_ponto_sync"});
      return res.status(200).json({
        ok:true,data:projectDataForUser(novoPrincipal,usuario),
        updatedAt:transaction.updatedAt||agora,meta,
      });
    }

    if (action === "list-quinzena-archives") {
      const { status, body } = await listQuinzenaArchives(usuario);
      return res.status(status).json(body);
    }

    if (action === "load-quinzena-archive") {
      const { status, body } = await loadQuinzenaArchive(usuario, req.body?.quinzenaId);
      return res.status(status).json(body);
    }

    // Restaurar e ato de ADMIN: desfaz um arquivamento feito por engano.
    // Os lancamentos voltam ao principal SEM sobrescrever o que ja existir la
    // (se alguem relancou um dia, o relancado vence e o do arquivo e descartado).
    if (action === "restore-quinzena") {
      if (usuario.role !== "admin" || !canAccessCompanyAttendanceArchive(usuario)) {
        return res.status(403).json({ error: "Restaurar a quinzena exige administrador com acesso à Gestão do ponto da empresa inteira." });
      }
      const { quinzenaId } = req.body || {};
      if (!quinzenaValida(quinzenaId)) return res.status(400).json({ error: "Quinzena inválida." });
      if((atual?.quinzenasRestauradas||{})[quinzenaId]){
        return res.status(200).json({
          ok:true,data:projectDataForUser(atual,usuario),updatedAt,
          devolvidos:0,mantidos:0,idempotent:true,
        });
      }
      const { data: linha, error: errLer } = await db.from("company_app_data")
        .select("value")
        .eq("company_id", currentCompany()).eq("key", chaveArquivo(quinzenaId)).maybeSingle();
      if (errLer) throw errLer;
      if (!linha) return res.status(404).json({ error: "Arquivo não encontrado." });

      const arq = linha.value || {};
      const restauracoes = {...(atual?.quinzenasRestauradas || {})};
      const {attendance, devolvidos, mantidos} = restoreArchivedAttendance({
        attendance: atual?.attendance || {}, archiveAttendance: arq.attendance || {},
        employeesSnapshot: arq.employeesSnapshot || [],
      });

      const agora = new Date().toISOString();
      const marcadores = { ...(atual?.quinzenasArquivadas || {}) };
      delete marcadores[quinzenaId];
      const custosArquivados = { ...(atual?.archivedLaborCosts || {}) };
      delete custosArquivados[quinzenaId];
      restauracoes[quinzenaId] = restorationRecord({archive: arq, quinzenaId, actor: usuario, at: agora});
      const novoPrincipal = {
        ...atual,
        attendance,
        archivedLaborCosts: custosArquivados,
        quinzenasArquivadas: marcadores,
        quinzenasRestauradas: restauracoes,
      };
      const closedRestore=await validarImutabilidadeDreFechadoLeitura({
        before:atual,after:novoPrincipal,
      });
      if(!closedRestore.ok)return res.status(409).json({
        error:closedRestore.error,code:closedRestore.code,
        ...(closedRestore.changes?.length?{closedDreChanges:closedRestore.changes}:{}),
      });
      // Mesma ressalva do arquivamento (ver comentário lá): grava sempre a
      // linha core; se a linha própria de Ponto já existir, o `attendance`
      // restaurado aqui fica sem efeito na próxima leitura.
      const transaction=await executarArquivoPontoTransacional({
        mode:"restore",expectedUpdatedAt:updatedAt,mainValue:coreFieldsOnly(novoPrincipal,rowVersions,DOMAIN_ROW.PONTO),
        archiveKey:chaveArquivo(quinzenaId),actor:usuario,
        before:{quinzenaId,meta:arq.meta||{}},
        after:{quinzenaId,devolvidos,mantidos,restoration:restauracoes[quinzenaId]},
      });
      if(!transaction.applied){
        if(transaction.reason==="archive_not_found"){
          const recent=await lerLinha();
          if(recent.payload?.quinzenasRestauradas?.[quinzenaId]){
            return res.status(200).json({
              ok:true,data:projectDataForUser(recent.payload,usuario),updatedAt:recent.updatedAt,
              devolvidos:0,mantidos:0,idempotent:true,
            });
          }
        }
        return res.status(transaction.reason==="concurrent_update"?409:404).json({
          error:transaction.reason==="concurrent_update"
            ?"Os dados mudaram durante a restauração. Recarregue e tente novamente."
            :"Arquivo não encontrado.",
          code:`ATTENDANCE_RESTORE_${transaction.reason.toUpperCase()}`,
        });
      }
      await sincronizarPontoAposArquivo({rowVersions,novoPrincipal,actor:usuario,quinzenaId,action:"attendance_restore_ponto_sync"});
      return res.status(200).json({
        ok:true,data:projectDataForUser(novoPrincipal,usuario),
        updatedAt:transaction.updatedAt||agora,devolvidos,mantidos,
      });
    }

    return res.status(400).json({ error: "Ação desconhecida." });
  } catch (err) {
    if(err?.code==="INVALID_SAVE_OPERATION"||err?.code==="P0409"){
      return res.status(err.code==="P0409"?409:400).json({
        error:err.message,code:err.code==="P0409"?"SAVE_OPERATION_REUSED":err.code,
      });
    }
    const correlationId=crypto.randomUUID();
    console.error(`Falha em /api/data [${correlationId}]:`, sanitizeServerError(err));
    if(err?.code==="ARCHIVED_LABOR_SOURCE_MISSING"){
      return res.status(409).json({
        error:"Há quinzena arquivada sem a fonte imutável necessária para calcular o financeiro.",
        code:err.code,
        missingArchivedPeriods:Array.isArray(err.missing)?err.missing:[],
        correlationId,
        retryable:false,
      });
    }
    if(err?.code==="ATTENDANCE_ARCHIVE_MIGRATION_REQUIRED"){
      return res.status(503).json({
        error:"O arquivamento seguro ainda não está instalado no banco. Execute migrations/006_attendance_archive_transaction.up.sql.",
        code:err.code,
        correlationId,
        retryable:false,
      });
    }
    if(err?.code==="AUDIT_RPC_MIGRATION_REQUIRED"){
      return res.status(503).json({
        error:err.message,
        code:err.code,
        correlationId,
        retryable:false,
      });
    }
    // Não devolve o erro cru: pode conter nome de tabela, coluna, etc.
    return res.status(500).json({
      error:"Não foi possível concluir a operação no servidor.",
      code:"DATA_INTERNAL_ERROR",
      correlationId,
      retryable:true,
    });
  }
}

export {
  authorizeFinancialCommand, authorizeOperationalCommand,
  FINANCIAL_COMMANDS, FINANCIAL_COMMAND_ROLES, OPERATIONAL_COMMAND_ROLES,
} from "../server/command-role-policy.js";

export { legacyFinancialFactsChanged, LEGACY_FINANCIAL_FACT_FIELDS } from "../server/operational-command-persistence.js";

export const createDataHandlerWithInMemoryDre=interOverlapProof=>withCompanyContext((req,res)=>
  handler(req,res,{readOnlyReview:true,interOverlapProof}));
export const dataHandlerWithInMemoryDre=createDataHandlerWithInMemoryDre();
export default withCompanyContext(handler);
