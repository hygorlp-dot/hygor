// ===================================================================
// AprovacoesPendentesView — tela "Minhas aprovações pendentes",
// extraída de src/LegacyApp.jsx em 2026-08-18, mesma técnica já usada
// para os módulos anteriores (verbatim, mesma camada de dados, sem
// nova migration/RLS). Ver docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md.
// ===================================================================

import { useMemo, useState } from "react";
import { referenceTotalOf } from "../../compras/unit-conversion";
import { Btn, Ic, Inp, PageHero } from "../../../legacy/ui.jsx";
import { C } from "../../../legacy/palette.js";
import { SETORES_APROVACAO } from "../../administracao/LegacySettings.jsx";
import { fmt, uid } from "../../../legacy/format.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import {pendingApprovalStages,requestsWithoutApprovalFlow} from '../approval-inbox.js';
import {useWorkflow} from '../../../features/workflow/WorkflowNavigation.jsx';
import {podeAcessarAba} from '../../administracao/abas-acesso.js';
import {ScopeNote} from '../../../design-system/patterns/ScopeNote.jsx';
import {FormSection} from '../../../design-system/patterns/FormSection.jsx';
import {EmptyState} from '../../../design-system/patterns/FeedbackState.jsx';
import {contar} from '../../../design-system/copy.js';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {fmtDateFull} from '../../../legacy/format.js';
import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';

// Rótulo legível da entidade por trás de uma instância de aprovação - hoje
// só conhece solicitação de compra (único tipo com resolvedores reais); um
// novo tipo cai no fallback genérico até ganhar sua própria descrição aqui.
const rotuloEntidadeAprovacao = (instancia, data) => {
  if (instancia.entidadeTipo === "solicitacaoCompra") {
    const sol = (data.solicitacoesCompra||[]).find(s => s.id === instancia.entidadeId);
    if (!sol) return "Solicitação de compra removida";
    const obraNome = (data.obras||[]).find(o => o.id === sol.obraId)?.name || "Obra";
    const valor = (sol.itens||[]).reduce((s,i)=>s+referenceTotalOf(i),0);
    return `Solicitação ${sol.numero} · ${obraNome} · ${fmt(valor)}`;
  }
  if (instancia.entidadeTipo === "pagamentoTerceiro") {
    const pag = (data.pagsTerceiros||[]).find(p => p.id === instancia.entidadeId);
    if (!pag) return "Pagamento de terceiro removido";
    return `Pagamento · ${pag.tercName||"Terceiro"} · ${fmt(pag.amount)}${pag.medicaoTercId?" · com medição":" · sem medição"}`;
  }
  return SETORES_APROVACAO.find(s => s.v === instancia.entidadeTipo)?.l || instancia.entidadeTipo;
};

// Painel de pendências - qualquer usuário elegível em qualquer etapa "em
// andamento" de qualquer instância, independente do setor. Fica de fora da
// Central do Administrador de propósito: quem decide não precisa ser admin.
function AprovacoesPendentes({ data, showToast, currentUser, dispatchCommand = null }) {
  const [justificativas, setJustificativas] = useState({});
  const {navigate}=useWorkflow();
  const pendentes=useMemo(()=>pendingApprovalStages(data,currentUser),[data.instanciasAprovacao,currentUser]);
  const semFluxo=requestsWithoutApprovalFlow(data,currentUser);
  const abrirSolicitacao=sol=>navigate?.('cmp',{obraId:sol.obraId},{record:{type:'purchaseRequest',id:sol.id}});

  // A decisão é um comando do servidor: ele grava o usuário autenticado como
  // aprovador e confere a elegibilidade (approval-commands.js). Antes, o
  // salvamento genérico desta coleção só funcionava para o administrador.
  const decidir = async (instancia, etapaId, decisao) => {
    const justificativa = justificativas[`${instancia.id}:${etapaId}`] || "";
    if (decisao === "reprovado" && !justificativa.trim()) { showToast("Informe o motivo da reprovação.", "error"); return; }
    if (!dispatchCommand) { showToast("Registrar a decisão exige conexão com o servidor.", "error"); return; }
    const result = await dispatchCommand(() => ({
      type: OPERATIONAL_COMMAND.APPROVAL_DECISION_RECORDED,
      idempotencyKey: `aprovacao-${instancia.id}-${etapaId}-${uid()}`,
      actorId: currentUser?.id||"", actorName: currentUser?.nome||"",
      payload: { instanciaId: instancia.id, etapaId, decisao, justificativa: justificativa.trim() },
    }));
    if (!result?.ok) { showToast(result?.reason||"O servidor não confirmou a decisão.", "error"); return; }
    setJustificativas(j => ({ ...j, [`${instancia.id}:${etapaId}`]: "" }));
    showToast(decisao==="aprovado" ? "Aprovação registrada." : "Reprovação registrada.");
  };

  return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero eyebrow="Aprovações" title="Minhas aprovações" description="Pedidos que esperam a sua decisão, de qualquer área da empresa."/>
    <ScopeNote title="O que aparece aqui">Só os pedidos em que a regra de aprovação da empresa pede a sua decisão agora. Pedidos que esperam outra pessoa não entram.</ScopeNote>
    {!pendentes.length&&<EmptyState headingLevel={2} title="Nada esperando a sua decisão"
      description={semFluxo.length
        ?`Isso não quer dizer que todas as solicitações de compra estão aprovadas: ${contar(semFluxo.length,"solicitação está","solicitações estão")} sem regra de aprovação e aparece${semFluxo.length===1?"":"m"} logo abaixo.`
        :"Isso não quer dizer que todas as solicitações de compra estão aprovadas. Em Compras você vê as que estão em análise ou com outra pessoa."}
      action={podeAcessarAba(currentUser,'cmp')&&navigate?<Button variant="secondary" onClick={()=>navigate('cmp',{})}>Abrir Compras</Button>:null}/>}
    {pendentes.map(({instancia,etapas})=><div key={instancia.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
      <b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{rotuloEntidadeAprovacao(instancia,data)}</b>
      {instancia.entidadeTipo==='solicitacaoCompra'&&podeAcessarAba(currentUser,'cmp')&&navigate&&(()=>{const sol=(data.solicitacoesCompra||[]).find(s=>s.id===instancia.entidadeId&&(!currentUser.obraId||s.obraId===currentUser.obraId));return sol?<Button variant="secondary" onClick={()=>abrirSolicitacao(sol)}>Consultar solicitação · {sol.numero}</Button>:null;})()}
      {etapas.map(({etapa,resultado})=><div key={etapa.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{etapa.nome||"Etapa de aprovação"}</p>
        {(resultado.autoaprovacaoDestacada||resultado.semAprovadorEncontrado) && <p style={{fontSize:"var(--arcd-type-caption)",color:C.yellowD}}>{resultado.autoaprovacaoDestacada?"Você é o próprio solicitante - autoaprovação permitida pela política.":"Sem aprovador elegível originalmente - encaminhado à fila do administrador."}</p>}
        <Inp label="Justificativa (obrigatória para reprovar)" value={justificativas[`${instancia.id}:${etapa.id}`]||""} onChange={v=>setJustificativas(j=>({...j,[`${instancia.id}:${etapa.id}`]:v}))} multiline/>
        <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
          <Btn v="danger" onClick={()=>decidir(instancia,etapa.id,"reprovado")}><Ic n="x"/> Reprovar</Btn>
          <Btn onClick={()=>decidir(instancia,etapa.id,"aprovado")}><Ic n="check"/> Aprovar</Btn>
        </div>
      </div>)}
    </div>)}
    {semFluxo.length>0&&<TaskDisclosure defaultOpen={!pendentes.length} summary={`Solicitações sem regra de aprovação (${semFluxo.length})`}><FormSection title="Solicitações sem regra de aprovação" description="Nenhuma regra de aprovação da empresa vale para estas solicitações, então não dá para decidir por aqui. Abra a solicitação e peça ao administrador para conferir a regra em Aprovações; o sistema não cria aprovação sozinho.">
     {semFluxo.map(sol=><FormSection key={sol.id} title={sol.numero} description={(data.obras||[]).find(o=>o.id===sol.obraId)?.name||'Obra não disponível'}>
      <p>Solicitante: {sol.solicitanteNome||'Não informado'} · Necessário em: {sol.necessidade?fmtDateFull(sol.necessidade):'Prazo não definido'}</p>
      <p>Próxima ação: conferir a solicitação e a regra de aprovação que deveria valer para ela.</p>
      {navigate&&<Button variant="secondary" onClick={()=>abrirSolicitacao(sol)}>Abrir solicitação · {sol.numero}</Button>}
     </FormSection>)}
    </FormSection></TaskDisclosure>}
    {pendentes.length>0&&<ScopeNote title="Consultas e decisões">Em Compras ficam também as solicitações em análise e as que esperam outra pessoa. Uma mensagem no chat não registra uma aprovação.</ScopeNote>}  </div>;
}

export default AprovacoesPendentes;
