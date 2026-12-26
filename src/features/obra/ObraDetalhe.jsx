import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { criarEstruturaOneDrive, criarPastaOneDrive, enviarArquivoOneDrive, gerenciarAcessoPortalCliente, listarPastaOneDrive, obterLinkArquivoOneDrive } from "../../api";
import { PublicationReview } from "../../client-portal/components/PublicationReview.jsx";
import { ClientPortalPreview } from "./ClientPortalPreview.jsx";
import { portalLoginUrl } from "../../client-portal/routes.js";
import { Button as StandardButton } from "../../components/ui/button.jsx";
import { Input as StandardInput } from "../../components/ui/input.jsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { contar } from "../../design-system/copy.js";
import { PageHeader } from "../../design-system/patterns/PageHeader.jsx";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { Button as DesignSystemButton } from "../../design-system/primitives/Button.jsx";
import { ChoiceControl } from "../../design-system/primitives/ChoiceControl.jsx";
import { Dialog as DesignSystemDialog } from "../../design-system/primitives/Dialog.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { SelectControl } from "../../design-system/primitives/Select.jsx";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { recebidoPedido, statusPedido, totalPagoPedido, totalPedido } from "../../domains/compras/calculations";
import { montarRecebimento } from "../../domains/compras/receipt";
import { statusRecebimentoMedicao } from "../../domains/conciliacao/index.js";
import { calcSaldos } from "../../domains/estoque/calculations";
import { buildFinancialLedger, selectAccountsReceivable as selectLedgerAccountsReceivable, selectCashFlow as selectLedgerCashFlow, selectDRE as selectLedgerDRE } from "../../domains/financeiro/ledger";
import { calcLedgerAcumulado } from "../../domains/financeiro/legacy-calculations.js";
import { workStageCosts } from "../../domains/financeiro/work-stage-costs.js";
import { CONTRACT_LABELS } from "../../domains/licenciamento/legacy-checklists.js";
import { MedicaoEvolucao } from "../../domains/medicoes/components/MedicaoEvolucao.jsx";
import { resumoMedicao } from "../../domains/medicoes/evolution-summary.js";
import { AditivosContrato } from "../../domains/obras/components/AditivosContrato.jsx";
import { prazoObra } from "../../domains/obras/legacy-deadline.js";
import { projectDaysToDeadline, projectRegistrationAlerts } from "../../domains/obras/project-validation.js";
import { dadosDaObraIsolados, recomporDadosDaObra } from "../../domains/obras/work-data-snapshot.js";
import { workNavigationGroups, workNavigationTarget } from "../../domains/obras/work-navigation.js";
import { calcControleCustosOrcamento } from "../../domains/orcamentos/legacy-reference.js";
import { canEditProject } from "../../domains/obras/project-commands.js";
import { aplicarRollup, desvioAutomatico, fundirEvolucao, janelaPlano, montarTarefas, orcamentoDaObra, somaDias } from "../../domains/planejamento/legacy-engine.js";
import { resolveEmployeeAttendanceObraId } from "../../domains/ponto/permissions";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import { active } from "../../domains/financeiro/facts.js";
import { DRE } from "../dre/DreObra.jsx";
import { useHelpTopic } from "../help/HelpContext.jsx";
import { WORK_HELP } from "../help/help-topics.js";
import { Qualidade, SegurancaObra } from "./QualidadeSeguranca.jsx";
import { Ponto } from "../ponto/Ponto.jsx";
import { dispatchConfirmedAttempt } from "../workflow/command-attempt.js";
import { setWorkContextObra, useWorkContextScreen } from "../workflow/work-context.js";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { comprimirImagem } from "../../legacy/files.js";
import { fmt, fmtDate, pct1, today, uid } from "../../legacy/format.js";
import { C } from "../../legacy/palette.js";
import { Badge, Btn, Ic, Inp, LoadingState, Modal, TabRow } from "../../legacy/ui.jsx";
import { sessionContext } from "../../lib/session-context.js";
import { pedidoVivo } from "../../domains/compras/purchase-position";
import { activeCompany, companyIsolationActive } from "../../lib/company-scope.js";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";

const Equipamentos = lazy(() => import("../../domains/equipamentos/components/EquipamentosView"));
const DiarioObra = lazy(() => import("../../domains/obras/components/DiarioObraView.jsx"));
const Estoque = lazy(() => import("../../domains/estoque/components/EstoqueView.jsx"));
const Licenciamento = lazy(() => import("../../domains/licenciamento/components/LicenciamentoView.jsx"));
const Conferencia = lazy(() => import("../../domains/qualidade/components/ConferenciaView.jsx"));
const Orcamento = lazy(() => import("../../domains/orcamentos/components/OrcamentoView"));
const Planejamento = lazy(() => import("../../domains/planejamento/components/PlanejamentoView"));
const Compras = lazy(() => import("../../domains/compras/components/ComprasView"));
// R6: "Chegou" (tela da obra) usa o mesmo modal de recebimento de Compras.
const ModalRecebimentoCompras = lazy(() => import("../../domains/compras/components/ReceiptModal").then(m => ({ default: m.ModalRecebimento })));
const Terceiros = lazy(() => import("../../domains/terceirizados/components/TerceirosView"));
const EquipeView = lazy(() => import("../../domains/rh/components/EquipeView"));

// obraIds aceita um único id (string) ou uma lista de ids (visão "todas as
// obras"): normalizamos para array e filtramos por inclusão nos dois casos.
const calcCompras = (data, obraIds) => {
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

//
// PAINEL DA OBRA - tudo sobre uma obra, num lugar só
//
// Junta o que hoje está espalhado por 8 abas: contrato, financeiro, equipe,
// orçamento, compras, estoque, medições e o que aconteceu ultimamente.
//
const PortalDocRow=({name,checked,...control})=><label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}><ChoiceControl type="checkbox" checked={checked} {...control}/><Ic n="file"/><span style={{flex:1}}>{name}</span><span style={{color:checked?"var(--arcd-success-text)":"var(--arcd-text-secondary)"}}>{checked?"Publicado":"Interno"}</span></label>;
export function ObraDetalhe({ data, obraId, onVoltar, onTab, onEditarObra, update, showToast, currentUser, dispatchCommand=null, dispatchAttendanceCommand=null }) {
  const { cols } = useBreakpoint();
  const ehAdmin=currentUser?.role==="admin";
  const podeEditarObra=canEditProject(currentUser,obraId);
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
  // Marca se há abas escondidas à direita ou à esquerda, para a borda esmaecida.
  const marcarRolagemFaixa = useCallback(() => {
    const faixa = faixaVisaoGeral.current;
    if (!faixa) return;
    faixa.toggleAttribute("data-more-start", faixa.scrollLeft > 1);
    faixa.toggleAttribute("data-more-end", faixa.scrollLeft + faixa.clientWidth < faixa.scrollWidth - 1);
  }, []);
  // Observa só a faixa (que existe na visão geral); não registra nada a cada render.
  useEffect(() => {
    const faixa = faixaVisaoGeral.current;
    marcarRolagemFaixa();
    if (!faixa || typeof ResizeObserver === "undefined") return undefined;
    const observador = new ResizeObserver(marcarRolagemFaixa);
    observador.observe(faixa);
    return () => observador.disconnect();
  }, [marcarRolagemFaixa, abaConteudo, obraId]);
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
  const [acessosPortal,setAcessosPortal]=useState([]);
  const [portalBusy,setPortalBusy]=useState(false);
  const [portalReview,setPortalReview]=useState(null);
  const [portalPreviewOpen,setPortalPreviewOpen]=useState(false);
  const portalPreviewTriggerRef=useRef(null);
  useEffect(()=>{setPortalPreviewOpen(false);},[obraId,abaConteudo]);
  const fecharPreviaPortal=()=>{setPortalPreviewOpen(false);requestAnimationFrame(()=>portalPreviewTriggerRef.current?.focus());};
  const [portalForm,setPortalForm]=useState({email:"",phone:"",profile:"owner",password:""});
  const portal = obra?.portalCliente || {};
  const atualizarPortal = (campos) => {
    update({...data,obras:(data.obras||[]).map(o=>o.id===obraId?{...o,portalCliente:{...portal,...campos,atualizadoEm:new Date().toISOString()}}:o)});
  };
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

  // Mesma regra da publicação no servidor: nota ativa, fora de rascunho, desta obra.
  const notasComAnexo=(data.notasFiscais||[]).filter(nota=>String(nota.obraId)===String(obraId)&&active(nota)&&!nota.rascunho&&nota.documentos?.length);
  const publicarAnexoNota=async(nota,documentId,publish)=>{
    const result=await dispatchCommand(atual=>({
      type:OPERATIONAL_COMMAND.INVOICE_DOCUMENT_PUBLICATION_SET,idempotencyKey:`nf-anexo-portal-${uid()}`,
      expectedVersion:Number((atual.notasFiscais||[]).find(item=>item.id===nota.id)?.version||0),
      payload:{invoiceId:nota.id,documentId,publish},
    }));
    if(!result?.ok)showToast?.(result?.reason||"Não foi possível alterar o anexo da nota.","error");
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
        <Btn v="secondary" onClick={onVoltar} full style={{marginTop:"var(--arcd-space-3)"}}>← Voltar</Btn>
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
        <Btn v="primary" onClick={criarSubpasta} disabled={!novaPasta.trim()||criandoPasta} style={{flex:"0 0 auto",maxWidth:"100%"}}><Ic n="folder"/> {criandoPasta?"Criando...":"Criar pasta"}</Btn>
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

  // Mesmas pendências da carteira, separadas entre o que se completa no cadastro
  // e os alertas de situação ou prazo (obra pausada, prazo vencido).
  const alertasObra = projectRegistrationAlerts(obra, projectDaysToDeadline(obra, today()));
  const alertaDeSituacao = alerta => alerta === "Obra pausada" || alerta.startsWith("Prazo vencido");
  const pendenciasCadastro = alertasObra.filter(alerta => !alertaDeSituacao(alerta));
  const alertasSituacao = alertasObra.filter(alertaDeSituacao);
  const listaAlertas = lista => `${contar(lista.length, "pendência", "pendências")}: ${lista.join(", ").toLocaleLowerCase("pt-BR")}`;
  const acoesVisaoGeral = [
    pendenciasCadastro.length > 0 && {
      destino: "cadastro", texto: "Completar o cadastro da obra",
      detalhe: listaAlertas(pendenciasCadastro),
      abrir: podeEditarObra ? onEditarObra : null,
    },
    alertasSituacao.length > 0 && {
      destino: "situacao", texto: "Revisar situação e prazo da obra",
      detalhe: listaAlertas(alertasSituacao),
      abrir: podeEditarObra ? onEditarObra : null,
    },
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
    <Btn v="secondary" onClick={()=>inputCapaRef.current?.click()} disabled={enviandoCapa||removendoCapa}>{enviandoCapa?"Enviando...":obra.capaUrl?"Alterar imagem":"Adicionar imagem"}</Btn>
    {ehAdmin && dispatchCommand && obra.capaUrl && <RecordMore label="Mais ações da capa">
      <Btn v="destructive" size="sm" disabled={enviandoCapa||removendoCapa} onClick={()=>setCapaParaRemover({obraId,url:obra.capaUrl})}>Remover capa</Btn>
    </RecordMore>}
  </>;
  const resumoAcoesObra = (abaConteudo!=="geral" || obra.capaUrl)&&<details className="work-detail-summary" data-overview={mostraResumoAberto} open={mostraResumoAberto}><summary>Resumo e ações da obra</summary>
        {abaConteudo!=="geral"&&<div className="work-detail-summary__actions">{acoesCapa}{podeEditarObra&&<Btn onClick={onEditarObra}><Ic n="edit" s={14}/> Editar obra</Btn>}</div>}
        {obra.capaUrl&&<img className="work-detail-image" src={obra.capaUrl} alt={`Imagem de ${obra.name}`}/>}
</details>;

  return (
    <div className="anim work-detail-workspace" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      <div className="work-detail-context">
        {exibindoOrcamento ? <div className="work-detail-budget-context">
          <Btn v="secondary" onClick={onVoltar}>Todas as obras</Btn>
          {resumoAcoesObra}
        </div> : <Btn v="secondary" onClick={onVoltar}>Todas as obras</Btn>}
        <PageHeader className="workspace-header" title={obra.name}
          description={[obra.cliente,obra.engineer&&`Eng. ${obra.engineer}`].filter(Boolean).join(" · ")}
          primaryAction={abaConteudo==="geral"&&podeEditarObra&&<Btn onClick={onEditarObra}><Ic n="edit" s={14}/> Editar obra</Btn>}
          secondaryActions={abaConteudo==="geral"&&acoesCapa}>
          <div className="work-detail-status"><Badge color={st.c}>{st.l}</Badge>{resumo.fase&&<span>{resumo.fase.nome}</span>}</div>
        </PageHeader>
        <input ref={inputCapaRef} type="file" accept="image/*" style={{display:"none"}}
          onChange={event=>{const file=event.target.files?.[0];if(file)enviarCapa(file);event.target.value="";}}/>
        {ehAdmin && capaParaRemover?.obraId === obraId && <DesignSystemDialog open size="compact" title="Remover capa da obra"
          onOpenChange={()=>{if(!removendoCapa)setCapaParaRemover(null);}}
          footer={<>
            <DesignSystemButton variant="secondary" disabled={removendoCapa} onClick={()=>setCapaParaRemover(null)}>Cancelar</DesignSystemButton>
            <DesignSystemButton variant="destructive" disabled={removendoCapa} loading={removendoCapa} onClick={removerCapa}>Remover capa</DesignSystemButton>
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
        <label className="work-overview-tabs__mobile"><span>Seção da visão geral</span><SelectControl aria-label="Seção da visão geral" value={secaoAtual} onChange={event=>setSecaoVisaoGeral(event.target.value)}>{secoesVisaoGeral.map(([id, titulo]) => <option key={id} value={id}>{titulo}</option>)}</SelectControl></label>
        <TabsList ref={faixaVisaoGeral} aria-label="Informações da obra" className="work-overview-tabs__list" onScroll={marcarRolagemFaixa}>
          {secoesVisaoGeral.map(([id, titulo]) => <TabsTrigger key={id} value={id} className="work-overview-tabs__trigger">{titulo}</TabsTrigger>)}
        </TabsList>
      <TabsContent value="resumo" className="work-overview-tabs__summary">
      <div className="page-hero__stats work-overview-metrics" role="group" aria-label="Indicadores da obra">
        {[
          ["Orçado", previsaoObra.custos.temOrcamento ? fmt(previsaoObra.custos.orcado) : null, (data.orcamentos || []).some(o => o.obraId === obraId) ? "Sem orçamento de controle aprovado" : "Sem orçamento"],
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
            {acoesVisaoGeral.map(({destino, texto, detalhe, abrir}) => <li key={destino}>
              {abrir === null ? <p className="work-overview-panel__message"><strong>{texto}</strong> <small>{detalhe}. Peça ao administrador para completar.</small></p>
              : <RecordAction layout="row" style={{"--record-columns":"minmax(0, 1fr) auto"}} onClick={() => abrir ? abrir() : abrirModuloDaObra(destino)}>
                <span><strong>{texto}</strong><small>{detalhe}</small></span><span aria-hidden="true">›</span>
              </RecordAction>}
            </li>)}
          </ul> : <p className="work-overview-panel__message">Nenhuma ação prioritária registrada.</p>}
        </section>
      </div>

      <TaskDisclosure summary="Previsão executiva da obra">
      <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:`var(--arcd-border-width) solid ${previsaoObra.prazo.atrasadas||previsaoObra.custos.saldo<0?"var(--arcd-danger-text)":"var(--arcd-action-primary)"}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",marginBottom:"var(--arcd-space-3)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Previsão executiva da obra</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>O avanço oficial vem do boletim técnico aprovado. A evolução informada no Planejamento pode ser diferente.</p></div><Btn size="sm" v="secondary" onClick={()=>abrirModuloDaObra("plan")}>Abrir planejamento</Btn></div>
        {!previsaoObra.temPlano?<div className="arcd-tint is-warning" style={{marginTop:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-warning-text)"}}>A obra ainda não possui cronograma executável.</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Crie ou sincronize o planejamento com o orçamento para habilitar previsão de prazo e avanço ponderado.</p></div>:<>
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
        {podeEditarObra&&<div style={{display:"flex",justifyContent:"flex-end",marginBottom:"var(--arcd-space-2)"}}><Btn size="sm" v="secondary" onClick={onEditarObra}><Ic n="edit"/> Editar dados da obra</Btn></div>}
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
            <Btn v="secondary" full onClick={() => abrirOneDrive(obra.oneDriveUrl)}>
              <Ic n="folder" /> Abrir pasta da obra ↗
            </Btn>
            <div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>
              <Inp value={novaPasta} onChange={setNovaPasta} placeholder="Nome da nova pasta" />
              <Btn v="secondary" onClick={criarSubpasta}>Criar pasta</Btn>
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
            <Btn v="secondary" full onClick={() => abrirOneDrive(data.config?.oneDriveRootUrl)}>
              <Ic n="folder" /> Abrir pasta geral ↗
            </Btn>
          </>
        ) : <>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginBottom:"var(--arcd-space-2)"}}>Você pode criar pastas e enviar documentos pelo ArcD. A abertura e a navegação direta no OneDrive são exclusivas da administração.</p>
          <div style={{display:"flex",gap:"var(--arcd-space-1)"}}><Inp value={novaPasta} onChange={setNovaPasta} placeholder="Nome da nova pasta"/><Btn v="secondary" onClick={criarSubpasta}>Criar pasta</Btn></div>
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
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Cliente não informado.</p><Btn size="sm" v="primary" onClick={onEditarObra}><Ic n="plus"/> Cadastrar cliente</Btn></div>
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
            </div>{podeEditarObra&&<div style={{display:"flex",justifyContent:"flex-end",marginTop:"var(--arcd-space-2)"}}><Btn size="sm" v="primary" onClick={onEditarObra}><Ic n="edit"/> Editar obra ou cliente</Btn></div>}</>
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
        {abaConteudo==="est"&&<Suspense fallback={<LoadingState label="estoque"/>}><Estoque data={dadosObra} update={atualizarDadosObra} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId} dispatchCommand={dispatchCommand}/></Suspense>}
        {abaConteudo==="dre"&&<DRE data={dadosObra} reconciliationData={data} update={update} showToast={showToast} currentUser={currentUser} obraIdFixo={obraId} dispatchCommand={dispatchCommand}/>}
        {abaConteudo==="ponto"&&<Ponto data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchCommand}/>}
        {abaConteudo==="equipe"&&<Suspense fallback={<LoadingState label="equipe"/>}><EquipeView data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} dispatchCommand={dispatchCommand} currentUser={currentUser} onTab={onTab}/></Suspense>}
        {abaConteudo==="terc"&&<Suspense fallback={<LoadingState label="terceiros"/>}><Terceiros data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser} dispatchCommand={dispatchCommand} contratoInicial={terceiroAlvo}/></Suspense>}
        {abaConteudo==="equip"&&<Suspense fallback={<LoadingState label="equipamentos"/>}><Equipamentos data={dadosObra} update={atualizarDadosObra} showToast={showToast} currentUser={currentUser} dispatchCommand={dispatchCommand} obraIdFixo={obraId}/></Suspense>}
        {abaConteudo==="licenca"&&<Suspense fallback={<LoadingState label="licenciamento"/>}><Licenciamento data={dadosObra} update={atualizarDadosObra} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser} dispatchCommand={dispatchCommand}/></Suspense>}
        {abaConteudo==="portal"&&ehAdmin&&<PublicationReview domains={portalReview} busy={portalBusy} onClose={()=>setPortalReview(null)} onConfirm={publicarPortalSeguro}/>}
        {abaConteudo==="portal"&&ehAdmin&&portalPreviewOpen&&<ClientPortalPreview key={obraId} obraId={obraId} onClose={fecharPreviaPortal}/>}
        {abaConteudo==="portal"&&ehAdmin&&!portalPreviewOpen&&<div style={{display:"grid",gap:"var(--arcd-space-3)"}}>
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
            <div style={{display:"flex",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)",flexWrap:"wrap"}}><Btn onClick={copiarLinkPortal}><Ic n="link"/> Copiar link de login</Btn><Btn v="primary" onClick={()=>window.open(linkNovoPortal,"_blank","noopener,noreferrer")}><Ic n="lock"/> Abrir login do cliente</Btn><Btn v="secondary" onClick={conferirPublicacaoPortal} disabled={portalBusy||!portal.ativo}><Ic n="refresh"/> Atualizar dados publicados</Btn><DesignSystemButton ref={portalPreviewTriggerRef} variant="secondary" onClick={()=>setPortalPreviewOpen(true)} disabled={!portal.ativo}>Ver como o cliente</DesignSystemButton></div>
            <p style={{marginTop:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)",lineHeight:"var(--arcd-line-height-normal)",color:"var(--arcd-text-secondary)"}}>O endereço de login exige acesso individual. Salve as opções antes de Atualizar dados publicados. Criar acesso não publica conteúdo. A visualização e a revogação de link anterior abaixo atendem somente ao legado.</p>
          </div>
          <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)"}}>
            <h3 style={{fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)"}}>Acessos individuais</h3>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Cadastre o cliente, defina a senha inicial e vincule-o a esta obra. Atualizar o mesmo e-mail troca a senha da conta em todas as obras e encerra suas sessões.</p>
            <div style={{display:"grid",gridTemplateColumns:cols(1,2,4),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)"}}>
              <label style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>E-mail<StandardInput value={portalForm.email} onChange={e=>setPortalForm(form=>({...form,email:e.target.value}))} type="email" placeholder="cliente@email.com" style={{display:"block",width:"100%",marginTop:"var(--arcd-space-1)",padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}/></label>
              <label style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Telefone<StandardInput value={portalForm.phone} onChange={e=>setPortalForm(form=>({...form,phone:e.target.value}))} placeholder="(81) 99999-9999" style={{display:"block",width:"100%",marginTop:"var(--arcd-space-1)",padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}/></label>
              <label style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Perfil<SelectControl value={portalForm.profile} onChange={e=>setPortalForm(form=>({...form,profile:e.target.value}))} className="mt-[var(--arcd-space-1)]"><option value="owner">Proprietário</option><option value="spouse">Cônjuge</option><option value="representative">Representante</option><option value="financial">Financeiro</option><option value="external_architect">Arquiteto externo</option><option value="observer">Observador</option></SelectControl></label>
              <label style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Senha inicial<div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-1)"}}><StandardInput value={portalForm.password} onChange={e=>setPortalForm(form=>({...form,password:e.target.value}))} style={{width:"100%",padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}/><Btn size="sm" v="secondary" onClick={gerarSenhaPortal}>Gerar</Btn></div></label>
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)",flexWrap:"wrap"}}><Btn onClick={cadastrarAcessoPortal} disabled={portalBusy||!portalForm.email||!portalForm.password}><Ic n="user"/> {portalBusy?"Salvando...":"Criar ou atualizar acesso"}</Btn>{portalForm.password&&<Btn v="secondary" onClick={()=>navigator.clipboard.writeText(`Portal MARCELL: ${linkNovoPortal}\nE-mail: ${portalForm.email}\nSenha inicial: ${portalForm.password}`)}><Ic n="copy"/> Copiar convite</Btn>}</div>
            <div style={{marginTop:"var(--arcd-space-3)"}}>{!acessosPortal.length?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum cliente com acesso individual nesta obra.</p>:acessosPortal.map(acesso=><div key={acesso.id} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",fontSize:"var(--arcd-type-label)"}}><div style={{flex:1}}><strong style={{color:"var(--arcd-text-primary)"}}>{acesso.email}</strong><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{acesso.profile} · {acesso.active?"Ativo":"Revogado"}{acesso.lastLoginAt?` · último acesso ${new Date(acesso.lastLoginAt).toLocaleString("pt-BR")}`:""}</p></div>{acesso.active&&<Btn size="sm" v="destructive" onClick={()=>revogarAcessoPortal(acesso.id)} disabled={portalBusy}><Ic n="x"/> Revogar</Btn>}</div>)}</div>
          </div>
          <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-4)"}}><h3 style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>Documentos liberados ao cliente</h3><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",margin:"var(--arcd-space-half) var(--arcd-space-0) var(--arcd-space-2)"}}>Documentos e anexos de notas fiscais só aparecem no portal quando marcados um a um.</p>{!(obra.documentosOneDrive||[]).length?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum documento enviado.</p>:(obra.documentosOneDrive||[]).map(doc=><PortalDocRow key={doc.id} name={doc.nome} checked={doc.publicarCliente===true} onChange={e=>update({...data,obras:(data.obras||[]).map(o=>o.id===obraId?{...o,documentosOneDrive:(o.documentosOneDrive||[]).map(d=>d.id===doc.id?{...d,publicarCliente:e.target.checked}:d)}:o)})}/>)}{notasComAnexo.length>0&&<h4 className="mt-[var(--arcd-space-3)] text-[length:var(--arcd-type-label)]">Anexos de notas fiscais</h4>}{notasComAnexo.map(nota=><div key={nota.id} role="group" aria-label={`Nota ${nota.numero||"sem número"}`}><p className="my-[var(--arcd-space-2)] text-[length:var(--arcd-type-caption)] text-[var(--arcd-text-secondary)]">Nota {nota.numero||"sem número"} · {(data.fornecedores||[]).find(f=>f.id===nota.fornecedorId)?.nome||"Fornecedor não informado"}</p>{nota.documentos.map((doc,index)=><PortalDocRow key={doc.id||index} name={doc.nome||doc.name||`Anexo ${index+1}`} checked={doc.publicarCliente===true} disabled={!dispatchCommand} onChange={e=>publicarAnexoNota(nota,doc.id||`anexo-${index}`,e.target.checked)}/>)}</div>)}</div>
        </div>}
        {abaConteudo==="arquivos"&&<div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-panel-padding)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",minWidth:0}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap",minWidth:0}}>
            <div style={{flex:"1 1 320px",minWidth:0}}><h2 style={{fontSize:"var(--arcd-type-section-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Pastas do OneDrive</h2><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:"var(--arcd-line-height-normal)"}}>{ehAdmin?"Pastas físicas do OneDrive desta obra. Para documentos com revisões e permissões da central, use Abrir central de documentos.":"Navegue, crie subpastas e envie arquivos pelo ArcD. O acesso direto ao OneDrive permanece protegido."}</p>{podeAcessarAba(currentUser,"arquivos")&&<StandardButton onClick={()=>{setWorkContextObra(obraId);onTab("arquivos");}}>Abrir central de documentos</StandardButton>}</div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap",maxWidth:"100%"}}>{ehAdmin&&obra.oneDriveUrl&&<Btn v="secondary" onClick={()=>abrirOneDrive(obra.oneDriveUrl)}><Ic n="folder"/> Abrir no OneDrive</Btn>}<Btn onClick={()=>inputDocumentoRef.current?.click()} disabled={enviandoDocumento}><Ic n="file"/> {enviandoDocumento?"Enviando...":"Carregar arquivo"}</Btn><input ref={inputDocumentoRef} type="file" style={{display:"none"}} onChange={e=>{enviarDocumento(e.target.files?.[0]);e.target.value="";}}/></div>
          </div>
          {renderExploradorArquivos()}
        </div>}
      </div>}
    </div>
  );
}
