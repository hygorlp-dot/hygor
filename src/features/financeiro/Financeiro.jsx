import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";
import { consultarSombraFinanceira, enviarArquivoOneDrive, executarComandoFinanceiro, gerarProjecoesDreAusentes, obterLinkArquivoOneDrive, prepararSombraFinanceira, renewEditingSession, sincronizarSombraFinanceira } from "../../api";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import { Button as StandardButton } from "../../components/ui/button.jsx";
import { contar, OBRA_EM_FOCO_DESCRICAO } from "../../design-system/copy.js";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { WorkspaceCommandBar, WorkspaceHeading } from "../../design-system/patterns/WorkspaceCommandBar.jsx";
import { WorkspaceNavigation } from "../../design-system/patterns/WorkspaceNavigation.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { Textarea as SharedTextarea } from "../../design-system/primitives/Textarea.jsx";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { D4_ACTION, isD4Restricted } from "../../domains/administracao/d4-action-restrictions.js";
import { recebidoPedido, saldoPagamentoPedido, totalPagoPedido, totalPedido } from "../../domains/compras/calculations";
import { PurchaseDossier } from "../../domains/compras/components/PurchaseDossier.jsx";
import { casarItensNota, divergenciasDoItem, fornecedorDoPedidoParaNota, fornecedorPorDocumento, lerXmlNfe, sugerirPedidosParaNota } from "../../domains/compras/nfe-xml";
import { mapaDaCotacao } from "../../domains/compras/quote-map";
import { statusRecebimentoMedicao } from "../../domains/conciliacao/index.js";
import { closingCorrectionScope } from "../../domains/financeiro/closing-correction.js";
import { duePeriodRange, isFinancialDate } from "../../domains/financeiro/dates";
import { documentRegister } from "../../domains/financeiro/document-register.js";
import { active as activeFinancialRecord } from "../../domains/financeiro/facts.js";
import { invoiceImportConflicts } from "../../domains/financeiro/invoice-import-preview.js";
import { buildFinancialLedger, selectAccountsPayable as selectLedgerAccountsPayable, selectCorporateOperatingCosts, selectFinancialMovements, toCents } from "../../domains/financeiro/ledger";
import { calcDREConsolidado, calcDREObra, calcLedgerAcumulado, calcVisaoFinanceira, calcularRankingFinanceiro } from "../../domains/financeiro/legacy-calculations.js";
import { monthlyClosingControls } from "../../domains/financeiro/monthly-closing-controls.js";
import { financeNextAction } from "../../domains/financeiro/next-action.js";
import { canRecordPayable } from "../../domains/financeiro/payable-access.js";
import { notaSemEfeito, saldoPagamentoNota, statusPagamentoNota, totalPagoNota, valorPagamentoNota } from "../../domains/financeiro/payables";
import { invoiceFiscalPending } from "../../domains/financeiro/payables.js";
import { awaitingBankReconciliation, requiresBankReconciliation } from "../../domains/financeiro/payment-evidence.js";
import { hasInvoiceBankPayment, invoiceBankContext } from "../../domains/financeiro/record-continuity.js";
import { createMonthlyClosingSnapshot } from "../../domains/financeiro/workflows";
import { isCompetenceInClosedPeriod, isDateInClosedPeriod } from "../../domains/financeiro/workflows.js";
import { financialEntry, overviewEntries, positionEntries, todayQueues } from "../../domains/financeiro/workspace.js";
import { CONTRACT_LABELS } from "../../domains/licenciamento/legacy-checklists.js";
import { prazoObra } from "../../domains/obras/legacy-deadline.js";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import CashWorkspace from "./CashWorkspace.jsx";
import ClosingOriginEditor from "./ClosingOriginEditor.jsx";
import ClosingPending from "./ClosingPending.jsx";
import DocumentCenter from "./DocumentCenter.jsx";
import FinanceToday from "./FinanceToday.jsx";
import FinancialHomologationReport from "./FinancialHomologationReport.jsx";
import FinancialMemorial from "./FinancialMemorial.jsx";
import { FinancialOverviewMetrics } from "./FinancialOverviewMetrics.jsx";
import FinancialPreview from "./FinancialPreview.jsx";
import FinancialReportCenter from "./FinancialReportCenter.jsx";
import InvoiceConference from "./InvoiceConference.jsx";
import { LinksDocumentosAuditaveis, ModalLegendaDocumento, ModoIADocumento, normalizarIdentificacaoObra } from "./LegacyDocumentTools.jsx";
import PaymentDialog from "./PaymentDialog.jsx";
import PaymentObligationCard from "./PaymentObligationCard.jsx";
import PaymentOverview from "./PaymentOverview.jsx";
import PaymentReversalDialog from "./PaymentReversalDialog.jsx";
import RecordRecoveryPanel from "./RecordRecoveryPanel.jsx";
import { SessionRenewalFields } from "./RecordRecoveryPanel.jsx";
import WorkStageCosts from "./WorkStageCosts.jsx";
import { captureFinancePosition, restoreFinancePosition } from "./navigation-context.js";
import { formatInvoiceEditor, invoiceRecoveryFields } from "./record-recovery.js";
import { useRecordRecovery } from "./useRecordRecovery.js";
import { useHelpTopic } from "../help/HelpContext.jsx";
import { FINANCE_HELP } from "../help/help-topics.js";
import UnsavedChangesPrompt from "../workflow/UnsavedChangesPrompt.jsx";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useQueuePreferences } from "../workflow/useQueuePreferences.js";
import { useUnsavedChanges } from "../workflow/useUnsavedChanges.js";
import { useSyncedWorkObra } from "../workflow/work-context.js";
import { useWorkspaceScroll, useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { XLSX, arquivoComoDataUrl, carregarXLSX } from "../../legacy/files.js";
import { fmt, fmtDate, fmtDateFull, fullMonth, pct1, today, uid } from "../../legacy/format.js";
import { C, C_ARCD_SETOR } from "../../legacy/palette.js";
import { confirmar, pedirMotivo } from "../../design-system/confirmacao.js";
import { Badge, Btn, Ic, Inp, LoadingState, Modal, PageHero, Sel, TabRow } from "../../legacy/ui.jsx";
import { FluxoCaixa } from "./FluxoCaixa.jsx";
import { workExpenseCategories } from "../../domains/dre/work-expense-categories.js";

const ForecastWorkspace = lazy(() => import("./ForecastWorkspace.jsx"));
const LazyFinanceiroCharts = lazy(() => import("../../components/charts/FinanceiroCharts.jsx"));
const categoriasDesp = workExpenseCategories;

//
// FINANCEIRO - KPIs por obra, receitas e contratos
//


const novaNotaFiscal=()=>({id:"",tipo:"nfe",numero:"",serie:"",chave:"",emissao:today(),vencimento:"",fornecedorId:"",fornecedorNome:"",documentoFornecedor:"",obraId:"",pedidoId:"",valorBruto:"",valorLiquido:"",retencoes:{iss:0,inss:0,irrf:0,pis:0,cofins:0,csll:0,outros:0},rateios:[],documentos:[],pagamentos:[],status:"recebida",divergencias:[],analiseIA:null});

function CentralFiscal({data,update,showToast,currentUser,obraIdFiltro="all",onObraChange,onMemorial,abrirNotaId="",onNotaAberta,abrirCadastro=false,pedidoInicialId="",onCadastroAberto,dispatchCommand=null}){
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
    // Vindo de "Lançar nota deste pedido" (Compras): a ficha abre com obra, pedido e fornecedor.
    const pedidoInicial=pedidoInicialId?(data.pedidos||[]).find(p=>String(p.id)===String(pedidoInicialId)):null;
    setSugestoesNota([]);
    const ref=pedidoInicial?.notaParaConferencia;
    const fiscal=ref?{numero:ref.numero,serie:ref.serie,emissao:ref.emissao,vencimento:ref.vencimento,
      valorBruto:String(ref.valorBruto),valorLiquido:String(ref.valorBruto),categoria:"material"}:{};
    setForm(pedidoInicial?{...novaNotaFiscal(),...fiscal,obraId:pedidoInicial.obraId||"",pedidoId:pedidoInicial.id,...fornecedorDoPedidoParaNota({},pedidoInicial,data.fornecedores)}:novaNotaFiscal());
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
    if(!dispatchCommand||invoiceCommandPending)return;
    const motivo=await pedirMotivo({title:`Rejeitar a nota ${n.numero}?`,confirmLabel:"Rejeitar nota",
      description:`${n.fornecedorNome||"Fornecedor não informado"} · ${fmt(n.valorBruto)}. O custo e a conta a pagar dela saem do DRE; o registro fica no histórico.`});
    if(!motivo)return;
    setInvoiceCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.notasFiscais||[]).find(item=>item.id===n.id);
        return {
          type:OPERATIONAL_COMMAND.INVOICE_REJECTED,
          idempotencyKey:`invoice-reject-${n.id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{invoiceId:n.id,reason:motivo},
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
    <Sel label="Obra" value={obraIdFiltro} onChange={onObraChange} options={[{v:"all",l:"Todas as obras"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/><div style={{display:"flex",gap:"var(--arcd-space-1)",overflowX:"auto"}}>{[["todas","Todas"],["recebida","Em conferência"],["aprovada","Aprovadas"],["paga","Pagas"],["rejeitada","Rejeitadas"]].map(([v,l])=><button key={v} onClick={()=>setFiltro(v)} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${filtro===v?C.purple:C.border}`,borderRadius:"var(--arcd-radius-control)",background:filtro===v?`${C.purple}12`:"var(--arcd-surface-card)",color:filtro===v?C.purple:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>{l}</button>)}</div>{lista.map(n=><div key={n.id} style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderLeft:`var(--arcd-border-width) solid ${n.divergencias?.length?C.red:n.status==="aprovada"?C.green:C.blue}`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-surface-card)"}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}><div><b style={{fontSize:"var(--arcd-type-body)"}}>{n.tipo.toUpperCase()} {n.numero} · {n.fornecedorNome||"Fornecedor"}</b><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{(data.obras||[]).find(o=>o.id===n.obraId)?.name} · emissão {fmtDate(n.emissao)} · {contar(n.documentos.length,"arquivo","arquivos")} no Drive</p></div><b style={{color:C.yellowD}}>{fmt(n.valorLiquido)}</b></div>{n.conferenciaFiscalPendente&&<p role="status">Conferência fiscal pendente. O pagamento registrado não substitui a revisão do documento.</p>}{n.divergencias?.map((d,i)=><p key={i} style={{fontSize:"var(--arcd-type-caption)",color:C.red,marginTop:"var(--arcd-space-1)"}}>⚠ {d}</p>)}{n.status==="rejeitada"&&<p style={{fontSize:"var(--arcd-type-caption)",color:C.red,marginTop:"var(--arcd-space-1)"}}>Rejeitada por {n.rejeitadoPor||"-"}: {n.motivoRejeicao||"sem motivo registrado"}</p>}<div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)",flexWrap:"wrap"}}><Btn size="sm" v="secondary" onClick={()=>setForm({...n,valorBruto:String(n.valorBruto),valorLiquido:String(n.valorLiquido)})}>Verificar</Btn><Btn size="sm" v="secondary" onClick={()=>onMemorial?.({title:`Nota ${n.numero}`,items:[financialEntry(data,{sourceType:"nota_fiscal",sourceId:n.id,obraId:n.obraId,amountCents:Math.round(valorPagamentoNota(n)*100)})],context:"Documento fiscal e dados vinculados"})}>Ver memorial</Btn>{(n.status==="recebida"||n.conferenciaFiscalPendente)&&!isD4Restricted(currentUser,D4_ACTION.APPROVE_INVOICE)&&<Btn size="sm" v="primary" onClick={()=>aprovar(n)}>Concluir conferência fiscal</Btn>}{["recebida","aprovada"].includes(n.status)&&<Btn size="sm" v="destructive" onClick={()=>rejeitar(n)}>Rejeitar</Btn>}{n.documentos.map(a=><a key={a.id} href={a.url} target="_blank" rel="noreferrer" style={{fontSize:"var(--arcd-type-caption)",color:C.blue,padding:"var(--arcd-space-1)"}}>{a.legenda||a.nome} ↗</a>)}</div></div>)}{!lista.length&&<p style={{padding:"var(--arcd-space-5)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma nota neste estágio.</p>}{form&&<Modal title={form.id?`Conferir nota ${form.numero}`:"Receber documento fiscal"} onClose={invoiceExit.requestClose} wide panelClass="invoice-conference-modal"><InvoiceConference documents={form.documentos||[]} driveId={(data.obras||[]).find(obra=>obra.id===(notas.find(nota=>nota.id===form.id)?.obraId||form.obraId))?.oneDriveDriveId} resolveFile={obterLinkArquivoOneDrive}><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}><div style={{display:"grid",gridTemplateColumns:formGrid(3),gap:"var(--arcd-space-2)"}}><Sel label="Tipo" value={form.tipo} onChange={F("tipo")} options={[{v:"nfe",l:"NF-e de produto"},{v:"nfse",l:"NFS-e de serviço"},{v:"cte",l:"CT-e / frete"},{v:"outro",l:"Outro documento"}]}/><Sel label="Obra *" value={form.obraId} onChange={v=>setForm(f=>({...f,obraId:v,pedidoId:""}))} options={[{v:"",l:"Selecione"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/><Sel label="Pedido relacionado" value={form.pedidoId} onChange={v=>setForm(f=>({...f,pedidoId:v,...fornecedorDoPedidoParaNota(f,(data.pedidos||[]).find(p=>p.id===v),data.fornecedores,(data.pedidos||[]).find(p=>p.id===f.pedidoId)),...(f.itensNota?.length?{itensNota:ligarItensAoPedido(f.itensNota,v)}:{})}))} options={[{v:"",l:"Sem pedido"},...(data.pedidos||[]).filter(p=>p.obraId===form.obraId).map(p=>({v:p.id,l:`${p.numero} · ${fmt(totalPedido(p))}`}))]}/><Inp label="Número *" value={form.numero} onChange={F("numero")}/><Inp label="Série" value={form.serie} onChange={F("serie")}/><Inp label="Chave de acesso" value={form.chave} onChange={F("chave")}/><Inp label="Emissão" type="date" value={form.emissao} onChange={F("emissao")}/><Inp label="Vencimento" type="date" value={form.vencimento} onChange={F("vencimento")}/><Inp label="Fornecedor" value={form.fornecedorNome} onChange={F("fornecedorNome")}/><Sel label="Categoria" value={form.categoria||""} onChange={F("categoria")} options={[{v:"",l:"Não informada"},...categoriasDesp(data),...(form.categoria&&!categoriasDesp(data).some(c=>c.v===form.categoria)?[{v:form.categoria,l:form.categoria}]:[])]}/><Inp label="Valor bruto *" type="number" value={form.valorBruto} onChange={v=>setForm(f=>({...f,valorBruto:v,valorLiquido:String(Math.max(0,Number(v||0)-totalRet(f)))}))}/><Inp label="Retenções" value={fmt(totalRet(form))} onChange={()=>{}} disabled/><Inp label="Valor líquido" type="number" value={form.valorLiquido} onChange={F("valorLiquido")}/></div><div style={{display:"grid",gridTemplateColumns:formGrid(4),gap:"var(--arcd-space-1)"}}>{Object.keys(form.retencoes).map(k=><Inp key={k} label={k.toUpperCase()} type="number" value={form.retencoes[k]} onChange={v=>setRetencao(k,v)}/>)}</div><label style={{padding:"var(--arcd-space-3)",border:`2px solid ${C.green}66`,borderRadius:"var(--arcd-box-radius)",textAlign:"center",cursor:"pointer",color:C.green,fontSize:"var(--arcd-type-label)",fontWeight:600,background:`${C.green}08`}}>Importar XML da NF-e (preenche a nota e confere com o pedido)<input type="file" accept=".xml,text/xml,application/xml" onChange={importarXmlNfe} style={{display:"none"}}/></label>{sugestoesNota.length>1&&<div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap",alignItems:"center"}}><span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Outros pedidos do fornecedor:</span>{sugestoesNota.map(s=><Btn key={s.pedido.id} size="sm" v={form.pedidoId===s.pedido.id?"success":"ghost"} onClick={()=>setForm(f=>({...f,obraId:s.pedido.obraId,pedidoId:s.pedido.id,...(f.itensNota?.length?{itensNota:ligarItensAoPedido(f.itensNota,s.pedido.id)}:{})}))}>{s.pedido.numero} · {fmt(s.total)} · {s.casados} item(ns)</Btn>)}</div>}{form.itensNota?.length>0&&(()=>{const ped=(data.pedidos||[]).find(p=>p.id===form.pedidoId);const nomeItem=i=>(data.materiais||[]).find(m=>m.id===i.materialId)?.descricao||i.descricaoRef||"Item";const usados=new Set(form.itensNota.map(i=>i.pedidoItemId).filter(Boolean));return <div style={{border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-card)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Itens da nota × pedido {ped?.numero||""}</p>{form.itensNota.map((it,ix)=>{const itemPed=ped?.itens?.find(x=>x.id===it.pedidoItemId);const divs=it.pedidoItemId?divergenciasDoItem(it,itemPed):[ped?"Sem item correspondente: vincule manualmente.":"Escolha o pedido para conferir."];return <div key={ix} style={{marginTop:"var(--arcd-space-1)",paddingTop:"var(--arcd-space-1)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:"var(--arcd-space-1)",alignItems:"center"}}><span className="brk" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}><b>{it.descricao}</b><small style={{display:"block",color:"var(--arcd-text-secondary)"}}>{Number(it.qtd).toLocaleString("pt-BR")} {it.unidade} × {fmt(it.precoUnit)} = {fmt(it.valorTotal)}</small></span><Sel label="Item do pedido" value={it.pedidoItemId||""} onChange={v=>setForm(f=>({...f,itensNota:f.itensNota.map((x,k)=>k===ix?{...x,pedidoItemId:v}:x)}))} options={[{v:"",l:"Sem vínculo"},...(ped?.itens||[]).filter(x=>x.id===it.pedidoItemId||!usados.has(x.id)).map(x=>({v:x.id,l:`${nomeItem(x)} · ${Number(x.qtd).toLocaleString("pt-BR")} × ${fmt(x.precoUnit)}`}))]}/>{divs.map((d,k)=><p key={k} style={{gridColumn:"1/-1",fontSize:"var(--arcd-type-caption)",color:C.red,fontWeight:600}}>⚠ {d}</p>)}</div>;})}{ped&&<p style={{fontSize:"var(--arcd-type-caption)",color:Math.abs(Number(form.valorBruto||0)-totalPedido(ped))>0.01?C.orange:C.green,fontWeight:600,marginTop:"var(--arcd-space-1)"}}>Nota {fmt(Number(form.valorBruto||0))} · pedido {fmt(totalPedido(ped))} · recebido {fmt(recebidoPedido(ped))}. A conferência completa roda ao salvar.</p>}</div>;})()}<label style={{padding:"var(--arcd-space-3)",border:`2px dashed ${C.blue}55`,borderRadius:"var(--arcd-box-radius)",textAlign:"center",cursor:"pointer",color:C.blue,fontSize:"var(--arcd-type-label)",fontWeight:600}}>{subindo?"Enviando e lendo documento...":form.documentos?.length?"+ Anexar outro XML, PDF ou imagem":"Anexar XML, PDF ou imagem da nota"}<input type="file" accept=".xml,.pdf,image/*" onChange={importar} disabled={subindo} style={{display:"none"}}/></label>{form.documentos?.map(a=><a key={a.id} href={a.url} target="_blank" rel="noreferrer" style={{fontSize:"var(--arcd-type-label)",color:C.blue,textDecoration:"underline"}}>{a.legenda||a.nome} · visualizar no OneDrive ↗</a>)}{pedido&&<div style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-box-radius)",fontSize:"var(--arcd-type-label)"}}>Pedido {pedido.numero}: <b>{fmt(totalPedido(pedido))}</b> · recebido: <b>{fmt(recebidoPedido(pedido))}</b></div>}<RecordRecoveryPanel data={data} recovery={invoiceRecovery} draft={form} fields={invoiceRecoveryFields} user={currentUser} onRebase={setForm} onConfirmed={async result=>{await update({__adotarServidorPatch:true,updatedAt:result.updatedAt,sections:{notasFiscais:result.data.notasFiscais,operationalCommandReceipts:result.data.operationalCommandReceipts}});setForm(null);}}/><div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="secondary" disabled={invoiceCommandPending} onClick={invoiceExit.requestClose} full>Cancelar</Btn><Btn onClick={salvar} disabled={invoiceCommandPending} loading={invoiceCommandPending&&"Salvando…"} full>Salvar e conferir</Btn></div></div></InvoiceConference></Modal>}{form&&<UnsavedChangesPrompt guard={invoiceExit}/>}{xmlPreview&&<Modal title="Prévia da importação XML" wide onClose={()=>setXmlPreview(null)}><FinancialPreview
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
      {purchase&&navigate&&<Button variant="secondary" onClick={()=>navigate('cmp',{obraId:selectedInvoice.obraId},{action:'open-order',record:{orderId:purchase.id}})}>Abrir compra de origem</Button>}
      <Button variant="secondary" onClick={()=>onViewChange(previous=>({...previous,invoiceId:''}))}>Mostrar todos os documentos</Button></div>}
    <WorkspaceCommandBar label="Comandos de pagamentos" scope={<Sel label="Obra" value={obraId} onChange={setObraId} options={[{v:"all",l:"Todas as obras"},...obras.map(o=>({v:o.id,l:o.name}))]}/>} actions={<><Btn size="sm" v="secondary" onClick={onAbrirFiscal}><Ic n="file"/> Ver notas fiscais</Btn><Btn size="sm" onClick={onNovaNota}><Ic n="plus"/> Receber documento fiscal</Btn></>}>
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
      <div style={{display:"grid",gridTemplateColumns:cols("1fr","1fr","1.1fr .9fr"),gap:"var(--arcd-space-2)"}}><div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Composição do período</p>{[["Faturamento",faturamento,C.green],["Recebido",recebido,C.blue],["Custos",custos,C.red],["Resultado",Math.abs(resultado),(resultado>0?C.green:resultado<0?C.red:C.muted)]].map(([l,v,c])=><div key={l} style={{marginTop:"var(--arcd-space-3)"}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",fontSize:"var(--arcd-type-caption)"}}><span style={{fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{l}</span><b style={{color:c}}>{l==="Resultado"&&resultado<0?"- ":""}{fmt(v)}</b></div><div style={{height:7,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-surface-muted)",overflow:"hidden",marginTop:"var(--arcd-space-1)"}}><i style={{display:"block",height:"100%",width:`${Math.max(2,v/maiorGrafico*100)}%`,background:c,borderRadius:"var(--arcd-radius-pill)"}}/></div></div>)}</div><div style={{background:`linear-gradient(145deg,${(resultado>0?C.green:resultado<0?C.red:C.muted)}12,var(--arcd-surface-card))`,border:`var(--arcd-border-width) solid ${resultado>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)"}55`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",display:"flex",flexDirection:"column",justifyContent:"center"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>Resultado gerencial</p><p style={{fontSize:"var(--arcd-type-kpi)",fontWeight:"var(--arcd-font-weight-semibold)",color:resultado>=0?"var(--arcd-success-text)":"var(--arcd-danger-text)",marginTop:"var(--arcd-space-1)"}}>{fmt(resultado)}</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>{faturamento?`${pct1(resultado/faturamento*100)} de margem no período`:"Sem faturamento no período"}</p></div></div>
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
    if(!await confirmar({title:"Preparar o banco para a homologação?",description:"Aplica a preparação FIN-002 uma única vez, por inteiro. Repetir não duplica nada e o motor financeiro continua desligado.",confirmLabel:"Preparar banco"}))return;
    setMigrando(true);
    const resposta=await prepararSombraFinanceira();
    setMigrando(false);
    if(!resposta.ok){setErro(resposta.error||"A migration não foi aplicada.");showToast(resposta.error||"A migration não foi aplicada.","error");return;}
    showToast("Migration FIN-002 aplicada e validada.");
    await carregar();
  };
  const sincronizar=async()=>{
    if(!await confirmar({title:"Sincronizar os registros com o razão financeiro?",description:"Grava a cópia dos registros de origem no razão. Repetir não duplica nada e o motor financeiro não é ligado. Confira as divergências antes de continuar.",confirmLabel:"Sincronizar registros"}))return;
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
    <PageHero headingLevel={2} title="Homologação financeira" description={isMobile?undefined:"Compare os dados de origem, o razão financeiro e as projeções do DRE. Consultar não altera registros."} actions={<div className="closing-pending__actions"><Btn v="secondary" onClick={carregar} disabled={carregando}>Atualizar relatório</Btn></div>}/>
    {carregando&&<LoadingState label="o razão canônico"/>}
    {!carregando&&!relatorio&&<div role="alert"><h3>Não foi possível consultar a homologação</h3><p>{erro||"Relatório indisponível. Confira a conexão e tente Atualizar relatório."}</p><p>Uma consulta indisponível não significa que o banco precisa de preparação.</p><TaskDisclosure summary="Preparação técnica do banco"><p>Use somente após o responsável técnico confirmar a necessidade. Esta ação aplica a preparação existente e não altera a ativação do motor.</p><Btn onClick={preparar} disabled={migrando}>{migrando?"Preparando banco...":"Preparar banco com segurança"}</Btn></TaskDisclosure></div>}
    {relatorio&&<FinancialHomologationReport report={relatorio} works={data.obras||[]} onGenerateMissing={gerarProjecoes}/>}
    <TaskDisclosure summary="Sincronização técnica dos registros"><p>Esta operação grava a sincronização existente. Confira o diagnóstico com o responsável financeiro antes de executar; ela não ativa nem desativa o motor.</p><Btn v="secondary" onClick={sincronizar} disabled={sincronizando||carregando}>{sincronizando?"Sincronizando registros...":"Executar carga idempotente"}</Btn></TaskDisclosure>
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
    closingLock.current=true;
    if(!await confirmar({title:`Fechar a competência ${competencia.split("-").reverse().join("/")}?`,description:"Os valores ficam congelados e o servidor recusa novos pagamentos e recebimentos com data neste mês.",confirmLabel:"Fechar competência"})){closingLock.current=false;return;}
    setProcessando(true);setClosingError('');setClosingStatus(0);setClosingNotice('');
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
    <div className="financial-closing__action"><p>{ready?`Competência ${competencia} pronta para confirmação.`:controls.blockers.length?"Resolva os bloqueios para fechar a competência.":requiresException?"Confira a exceção documental para prosseguir.":previa.error||"Confira a competência antes de fechar."}</p><Btn v="primary" onClick={fechar} disabled={processando||!ready}>{processando?"Fechando...":"Fechar competência"}</Btn></div>
    <div style={{border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
      <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-card)"}}><b style={{fontSize:"var(--arcd-type-label)"}}>Competências fechadas</b></div>
      {!fechamentos.length?<p style={{padding:"var(--arcd-space-4)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum fechamento mensal registrado.</p>:fechamentos.map(item=><div key={item.id} style={{display:"grid",gridTemplateColumns:"120px minmax(0,1fr) auto",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,alignItems:"center"}}><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{item.competencia}</b><div style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Fechado por {item.fechadoPor||"Administrador"} · {contar(item.snapshot?.eventCount||0,"evento","eventos")} congelados{item.documentException&&<TaskDisclosure summary="Exceção documental"><p>{item.documentException.reason}</p><p>Aprovada por {item.documentException.approvedBy||"Administrador"} · {contar(item.documentException.documentIds?.length||0,"registro","registros")}</p></TaskDisclosure>}</div><Badge color={C.green}>FECHADO</Badge></div>)}
    </div>
  </div>;
}

export function Financeiro({ data, update, showToast, currentUser, onOpenWork, dispatchCommand=async()=>({ok:false,reason:"Comandos financeiros indisponíveis."}), C=C_ARCD_SETOR }) {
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
  const [pedidoNovaNota,setPedidoNovaNota]=useState("");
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
  const abrirNovaNota=useCallback(()=>{setPedidoNovaNota("");setAbrirCadastroFiscal(true);setAreaFinanceira("fiscal");},[]);
  const abrirFiscal=useCallback(()=>{setAbrirCadastroFiscal(false);setAreaFinanceira("fiscal");},[]);
  const confirmarAberturaFiscal=useCallback(()=>setAbrirCadastroFiscal(false),[]);
  useEffect(()=>{
    if(intent?.tabId!=="fin"||!["review-purchase-invoice","review-purchase-payments"].includes(intent.action)||!['admin','financeiro'].includes(currentUser?.role)||!podeAcessarAba(currentUser,'fin'))return;
    const invoice=(data.notasFiscais||[]).find(n=>String(n.id)===String(intent.record?.invoiceId)&&String(n.obraId)===String(intent.scope?.obraId)&&(!currentUser.obraId||String(n.obraId)===String(currentUser.obraId))&&!n.deletedAt&&n.ativo!==false&&!['cancelada','cancelado','estornada','estornado'].includes(n.status));
    if(!invoice||!financeNextAction(data,{sourceType:'nota_fiscal',sourceId:invoice.id,obraId:invoice.obraId},currentUser))return;
    if(intent.action==="review-purchase-payments"){openInvoicePayments(invoice.id);return;}
    setNotaParaConferir(invoice.id);setAbrirCadastroFiscal(false);setAreaFinanceira('fiscal');
  },[intent?.sequence]);
  useEffect(()=>{
    if(intent?.tabId!=="fin"||intent.action!=="new-purchase-invoice"||!['admin','financeiro'].includes(currentUser?.role)||!podeAcessarAba(currentUser,'fin'))return;
    const pedido=(data.pedidos||[]).find(p=>String(p.id)===String(intent.record?.pedidoId)&&(!currentUser.obraId||String(p.obraId)===String(currentUser.obraId))&&p.status!=="cancelado");
    if(!pedido)return;
    setPedidoNovaNota(pedido.id);setNotaParaConferir("");setAbrirCadastroFiscal(true);setAreaFinanceira("fiscal");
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
  const workFilter=<Sel label="Obra" description={OBRA_EM_FOCO_DESCRICAO} value={filterObra} onChange={setFilterObra} options={[{v:"all",l:"Todas as obras"},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>;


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
    const recebimento=(data.payments||[]).find(item=>item.id===id);
    const motivo=await pedirMotivo({title:"Estornar este recebimento?",confirmLabel:"Estornar recebimento",
      description:`${recebimento?.description||"Recebimento sem descrição"} · ${fmt(recebimento?.amount)} · ${obraName(recebimento?.obraId)}. O valor sai dos recebimentos e o registro fica no histórico.`});
    if(!motivo)return;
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
    {financialReturn&&!taskReturn&&!fiscalReturn&&!documentReturn&&<nav className="financial-origin-return" aria-label="Retorno à conferência financeira"><p>Retome a origem com o recorte anterior.</p><Button variant="secondary" onClick={backFinancialOrigin}>{financialReturn.area==="fechamento"?"Voltar à conferência do fechamento":financialReturn.area==="documentos"?"Voltar à central de documentos":"Voltar à rotina financeira de origem"}</Button></nav>}{taskReturn&&<Btn v="secondary" onClick={()=>{positionToRestore.current=taskReturn.positions;setFilterObra(taskReturn.obraId);setDocumentMonth(taskReturn.month);setDocumentView(taskReturn.view);setAreaFinanceira(taskReturn.area);setTaskReturn(null);}}>{taskReturn.label}</Btn>}</>;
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
    onReconcile={podeAcessarAba(currentUser,"conc")?item=>navigateFinancial?.("conc",{obraId:item.obraId},{action:"review-financial-origin",record:item.sourceType==='company_receivable'?{label:item.description+' · '+item.counterparty,companyReceivableId:item.sourceId}:{label:item.description,transactionIds:(data.rentalInvoiceReceipts||[]).filter(receipt=>receipt.invoiceId===item.sourceId&&receipt.status==="confirmed").map(receipt=>receipt.transactionId)}}):undefined} user={currentUser} config={data.config} scopeControl={workFilter} scope={filterObra} preferences={todayPreferences} onPreferencesChange={setTodayPreferences} active={todayQueue} onActiveChange={setTodayQueue} queues={queues} today={currentDate} work={filterObra==="all"?"Todas as obras":obraName(filterObra)} onOpen={setMemorial} onAllocate={item=>setTodayPayment(item.sourceId)} resolveAction={item=>financeNextAction(data,item,currentUser)} onAction={openTodayAction} emptyAction={podeAcessarAdministrativoFinanceiro&&todayPreferences.direction!=="A receber"?<Button variant="secondary" onClick={abrirNovaNota}>Receber documento fiscal</Button>:undefined}/>{memorialPanel}{todayPayment&&<PaymentDialog data={data} user={currentUser} type="nota" id={todayPayment} pageId="fin" dispatch={dispatchCommand} onClose={()=>setTodayPayment(null)} onSaved={()=>showToast('Operação financeira confirmada.')}/>}{todayPurchase&&<PurchaseDossier data={data} selection={todayPurchase} currentUser={currentUser} onReviewInvoice={invoice=>openTodayAction({sourceType:'nota_fiscal',sourceId:invoice.id,obraId:invoice.obraId})} onClose={()=>setTodayPurchase(null)}/>}</div>;
  if(areaFinanceira==="etapas"&&podeAcessarAdministrativoFinanceiro)return <div className="financial-overview">{navegacaoFinanceira}{forecastReturn&&<Button variant="secondary" onClick={()=>{setForecastReturn(false);setAreaFinanceira("previsoes");}}>Voltar às previsões gerenciais</Button>}<WorkStageCosts data={data} ledger={stageLedger.ledger} missingStart={stageLedger.missingStart} obraId={filterObra} asOf={currentDate} onOpen={setMemorial} view={costReviewView} onViewChange={setCostReviewView} dispatchCommand={dispatchCommand} currentUser={currentUser}/>{memorialPanel}</div>;
  if(areaFinanceira==="relatorios"&&podeAcessarAdministrativoFinanceiro)return <div className="financial-overview">{navegacaoFinanceira}<FinancialReportCenter data={data} calcPeriod={calcVisaoFinanceira} view={reportView} onViewChange={setReportView} obraId={filterObra} onObraChange={setFilterObra} onOpen={setMemorial} loadSpreadsheet={async()=>{await carregarXLSX();return XLSX;}}/>{memorialPanel}</div>;
  if(areaFinanceira==="documentos"&&podeAcessarAdministrativoFinanceiro)return <div className="financial-overview">{navegacaoFinanceira}{documentReturn&&<Btn v="secondary" onClick={backToMemorial}>Voltar ao memorial de origem</Btn>}<DocumentCenter onExpenseEvidence={conferenceEvidence} onException={currentUser?.role==='admin'&&!currentUser?.obraId?openConferenceClosing:undefined} onBankExpense={podeAcessarAba(currentUser,'conc')?context=>navigateFinancial?.('conc',{obraId:context.obraId},{action:'review-financial-origin',record:context}):undefined} scopeControl={workFilter} onPayments={openInvoicePayments} onBank={podeAcessarAba(currentUser,"conc")?openInvoiceBank:undefined} currentUser={currentUser} onObra={setFilterObra} view={documentView} onViewChange={setDocumentView} data={data} obraId={filterObra} competence={documentMonth} onCompetence={setDocumentMonth} onOpen={setMemorial} onReview={conferirNota} onReceive={abrirNovaNota}/>{memorialPanel}{closingOrigin&&<ClosingOriginEditor key={`${closingOrigin.type}:${closingOrigin.record.id}`} row={closingOrigin} data={data} user={currentUser} dispatch={dispatchCommand} onAdopt={update} onClose={()=>setClosingOrigin(null)}/>}</div>;
  if(areaFinanceira==="pagamentos"&&podeAcessarAdministrativoFinanceiro)return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}{memorialPanel}<CentralPagamentosFinanceiro view={paymentView} onViewChange={setPaymentView} onBank={podeAcessarAba(currentUser,"conc")?openInvoiceBank:undefined} obraId={filterObra} onObraChange={setFilterObra} onMemorial={setMemorial} data={data} showToast={showToast} currentUser={currentUser} onNovaNota={abrirNovaNota} onAbrirFiscal={abrirFiscal} onReviewInvoice={invoice=>openTodayAction({sourceType:"nota_fiscal",sourceId:invoice.id,obraId:invoice.obraId})} dispatchCommand={dispatchCommand} C={C}/></div>;
  if(areaFinanceira==="administrativo"&&podeAcessarAdministrativoFinanceiro)return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}<FinanceiroAdministrativo data={data} update={update} showToast={showToast} currentUser={currentUser} C={C}/></div>;
  if(areaFinanceira==="fiscal"&&podeAcessarAdministrativoFinanceiro)return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>{navegacaoFinanceira}{fiscalReturn&&<Btn v="secondary" onClick={()=>{positionToRestore.current=fiscalReturn.positions;setFilterObra(fiscalReturn.obraId);setFiscalReturn(null);setAreaFinanceira("documentos");}}>Voltar à central de documentos</Btn>}{memorialPanel}<CentralFiscal abrirNotaId={notaParaConferir} onNotaAberta={confirmarNotaAberta} obraIdFiltro={filterObra} onObraChange={setFilterObra} onMemorial={setMemorial} data={data} update={update} showToast={showToast} currentUser={currentUser} abrirCadastro={abrirCadastroFiscal} pedidoInicialId={pedidoNovaNota} onCadastroAberto={confirmarAberturaFiscal} dispatchCommand={dispatchCommand}/></div>;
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

      <Btn v="secondary" onClick={()=>setAreaFinanceira("caixa")}>Abrir caixa por conta e previsão</Btn>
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
                              {" - "}{evoFin < prz.pct ? "recebimento atrás do prazo" : "recebimento adiantado"}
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
                    ["Contrato",fmt(r.contractValue)],
                    ["Administração",r.adminPercentage>0?`${r.adminPercentage}%`:"-"],
                    ["Área",r.areaM2>0?`${r.areaM2.toLocaleString("pt-BR")} m²`:"-"],
                    ["Mão de obra própria",fmt(r.laborCost)],
                    ["Custo terceiros",fmt(r.tercCost)],
                    ["Total trabalho",fmt(r.totalLaborAll)],
                    ["Benefícios",fmt(r.benefitCost)],
                    ["Custos incorridos",fmt(r.costs)],
                    ["Compras reconhecidas (NF)",fmt(r.comprasCost)],
                    ["Equipamentos",fmt(r.equipCost)],
                    ["Total recebido",fmt(r.receivedTotal)],
                    ["Contas a receber",fmt(r.receivable)],
                    ["Contas a pagar",fmt(r.payable)],
                    ["Receita reconhecida",fmt(r.revenue)],
                    ["Resultado competência",fmt(r.margin),r.margin<0?"var(--arcd-danger-text)":undefined],
                    ["Custos comprometidos",fmt(r.committed)],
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
            <Btn v="secondary" size="sm" onClick={()=>setMemorial({title:p.description,items:[financialEntry(data,p)],context:"Recebimento · data do movimento"})}>Ver memorial</Btn>{p.removable
              ? <Btn v="destructive" size="sm" disabled={paymentCommandPending} onClick={()=>removePayment(p.sourceId)}>Estornar</Btn>
              : <Badge color={C.muted}>Vinculado</Badge>}
          </div>
        </div>
      ))}

      <Btn onClick={exportXLS} v="secondary" full><Ic n="download"/> Exportar Excel (KPIs + Recebimentos)</Btn>

      {payModal&&(
        <Modal title="Registrar recebimento" onClose={()=>setPayModal(false)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <Sel label="Obra *" value={payForm.obraId} onChange={PF("obraId")} options={[{v:"",l:"Selecione a obra"},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>
            <Inp label="Data *" type="date" value={payForm.date} onChange={PF("date")}/>
            <Inp label="Valor recebido (R$) *" type="number" value={payForm.amount} onChange={PF("amount")} placeholder="0,00"/>
            <Inp label="Descrição" value={payForm.description} onChange={PF("description")} placeholder="Ex.: Medição #1, parcela 50%..."/>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" disabled={paymentCommandPending} onClick={()=>setPayModal(false)} full>Cancelar</Btn>
              <Btn v="primary" disabled={paymentCommandPending} onClick={savePayment} full><Ic n="check"/> {paymentCommandPending?"Salvando...":"Salvar"}</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
