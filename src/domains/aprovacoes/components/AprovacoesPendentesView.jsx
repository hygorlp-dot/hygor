// ===================================================================
// AprovacoesPendentesView — tela "Minhas aprovações pendentes",
// extraída de src/LegacyApp.jsx em 2026-08-18, mesma técnica já usada
// para os módulos anteriores (verbatim, mesma camada de dados, sem
// nova migration/RLS). Ver docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md.
// ===================================================================

import { useMemo, useRef, useState } from "react";
import { purchaseUnitOf, referenceTotalOf } from "../../compras/unit-conversion";
import { Btn, Ic, Inp, PageHero, Sel } from "../../../legacy/ui.jsx";
import { SETORES_APROVACAO } from "../../administracao/LegacySettings.jsx";
import { fmt, fmtDateFull, today } from "../../../legacy/format.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import {pendingApprovalStages,requestsWithoutApprovalFlow} from '../approval-inbox.js';
import {useWorkflow} from '../../../features/workflow/WorkflowNavigation.jsx';
import {podeAcessarAba} from '../../administracao/abas-acesso.js';
import {FormSection} from '../../../design-system/patterns/FormSection.jsx';
import {EmptyState} from '../../../design-system/patterns/FeedbackState.jsx';
import {contar} from '../../../design-system/copy.js';
import {confirmar} from '../../../design-system/confirmacao.js';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';
import {useWorkspaceState} from '../../../navigation/workspace-session.jsx';

const totalDe = sol => (sol.itens||[]).reduce((s,i)=>s+referenceTotalOf(i),0);
const preco = valor => valor>0?fmt(valor):"Sem preço informado";

// `comTotal`: só onde o título do quadro não traz o valor.
const ResumoSolicitacao = ({sol,comTotal=false}) => {
  const dias = Math.round((Date.parse(today())-Date.parse(sol.necessidade))/864e5);
  return <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{contar((sol.itens||[]).length,"item","itens")}{comTotal&&` · ${preco(totalDe(sol))}`} · Solicitante: {sol.solicitanteNome||"Não informado"} · Necessário em: {sol.necessidade?fmtDateFull(sol.necessidade):"Prazo não definido"}{dias>0&&<strong style={{color:"var(--arcd-danger-text)"}}> · vencido há {contar(dias,"dia","dias")}</strong>}</p>;
};

// Rótulo legível da entidade por trás de uma instância de aprovação - hoje
// só conhece solicitação de compra (único tipo com resolvedores reais); um
// novo tipo cai no fallback genérico até ganhar sua própria descrição aqui.
const rotuloEntidadeAprovacao = (instancia, data) => {
  if (instancia.entidadeTipo === "solicitacaoCompra") {
    const sol = (data.solicitacoesCompra||[]).find(s => s.id === instancia.entidadeId);
    if (!sol) return "Solicitação de compra removida";
    const obraNome = (data.obras||[]).find(o => o.id === sol.obraId)?.name || "Obra";
    return `Solicitação ${sol.numero} · ${obraNome} · ${preco(totalDe(sol))}`;
  }
  if (instancia.entidadeTipo === "pagamentoTerceiro") {
    const pag = (data.pagsTerceiros||[]).find(p => p.id === instancia.entidadeId);
    if (!pag) return "Pagamento de terceiro removido";
    const obraNome = (data.obras||[]).find(o => o.id === pag.obraId)?.name || "Obra";
    return `Pagamento · ${pag.tercName||"Terceiro"} · ${obraNome} · ${fmt(pag.amount)}${pag.medicaoTercId?" · com medição":" · sem medição"}`;
  }
  return SETORES_APROVACAO.find(s => s.v === instancia.entidadeTipo)?.l || instancia.entidadeTipo;
};

// Painel de pendências - qualquer usuário elegível em qualquer etapa "em
// andamento" de qualquer instância, independente do setor. Fica de fora da
// Central do Administrador de propósito: quem decide não precisa ser admin.
function AprovacoesPendentes({ data, showToast, currentUser, dispatchCommand = null }) {
  const [justificativas, setJustificativas] = useState({});
  const {navigate}=useWorkflow();
  const [erros,setErros]=useState({});
  const [enviando,setEnviando]=useState("");
  const [busca,setBusca]=useWorkspaceState("aprov_pend","busca","");
  const [obraFiltro,setObraFiltro]=useWorkspaceState("aprov_pend","obra","");
  const travado=useRef(false),campos=useRef({});
  const solicitacaoDe=instancia=>instancia.entidadeTipo==="solicitacaoCompra"&&(data.solicitacoesCompra||[]).find(s=>s.id===instancia.entidadeId&&(!currentUser?.obraId||s.obraId===currentUser.obraId))||null;
  // Quem tem prazo mais próximo aparece primeiro; sem prazo fica no fim.
  const pendentes=useMemo(()=>pendingApprovalStages(data,currentUser).map(item=>({...item,sol:solicitacaoDe(item.instancia),rotulo:rotuloEntidadeAprovacao(item.instancia,data)}))
    .sort((a,b)=>(a.sol?.necessidade||"9999").localeCompare(b.sol?.necessidade||"9999")),[data,currentUser]);
  const termo=busca.trim().toLocaleLowerCase("pt-BR");
  const obraDe=item=>item.sol?.obraId||item.instancia.contexto?.obraId;
  const obras=(data.obras||[]).filter(o=>pendentes.some(item=>obraDe(item)===o.id));
  const obra=obras.some(o=>o.id===obraFiltro)?obraFiltro:"";
  const visiveis=pendentes.filter(item=>(!obra||obraDe(item)===obra)&&`${item.rotulo} ${item.sol?.solicitanteNome||""}`.toLocaleLowerCase("pt-BR").includes(termo));
  const admin=currentUser?.role==="admin"&&podeAcessarAba(currentUser,"admin_central");
  const hoje=new Date().toDateString();
  const decididas=(data.decisoesAprovacao||[]).filter(d=>d.aprovadorId===currentUser?.id&&new Date(d.data).toDateString()===hoje)
    .map(d=>({...d,instancia:(data.instanciasAprovacao||[]).find(i=>i.id===d.instanciaId)})).filter(d=>d.instancia);
  const semFluxo=requestsWithoutApprovalFlow(data,currentUser);
  const abrirSolicitacao=sol=>navigate?.('cmp',{obraId:sol.obraId},{record:{type:'purchaseRequest',id:sol.id}});

  // A decisão é um comando do servidor: ele grava o usuário autenticado como
  // aprovador e confere a elegibilidade (approval-commands.js). Antes, o
  // salvamento genérico desta coleção só funcionava para o administrador.
  const decidir = async (instancia, etapa, decisao, rotulo) => {
    const chave=`${instancia.id}:${etapa.id}`, aprovar=decisao==="aprovado";
    if (travado.current) return;
    const justificativa = (justificativas[chave] || "").trim();
    if (!aprovar && !justificativa) { setErros(e=>({...e,[chave]:"Informe o motivo para reprovar."})); campos.current[chave]?.focus(); return; }
    if (!dispatchCommand) { showToast("Registrar a decisão exige conexão com o servidor.", "error"); return; }
    // A falha fica no cartão, junto dos botões que servem de nova tentativa.
    const falhar=texto=>setErros(e=>({...e,[`${chave}:envio`]:texto}));
    travado.current=true;
    try {
      if (!await confirmar({title:`${aprovar?"Aprovar":"Reprovar"} ${rotulo.split(" · ")[0].replace(/^./,c=>c.toLowerCase())}?`,
        description:`${rotulo}\n${etapa.nome||"Etapa de aprovação"}. A decisão fica registrada no seu nome e não pode ser desfeita.`,
        confirmLabel:aprovar?"Aprovar":"Reprovar",tone:aprovar?"primary":"danger"})) return;
      falhar("");setEnviando(`${chave}:${decisao}`);
      const result = await dispatchCommand(() => ({
        type: OPERATIONAL_COMMAND.APPROVAL_DECISION_RECORDED,
        // Uma etapa decidida não reabre: a mesma pessoa repetindo a mesma decisão
        // (resposta perdida, tela recarregada) reenvia a mesma chave, sem gravar duas vezes.
        idempotencyKey: `aprovacao-${instancia.id}-${etapa.id}-${currentUser?.id||""}-${decisao}`,
        actorId: currentUser?.id||"", actorName: currentUser?.nome||"",
        payload: { instanciaId: instancia.id, etapaId: etapa.id, decisao, justificativa },
      }));
      if (!result?.ok) { falhar(result?.reason||"O servidor não confirmou a decisão. Tente de novo."); return; }
      setJustificativas(j => ({ ...j, [chave]: "" }));
      showToast(aprovar ? "Aprovação registrada." : "Reprovação registrada.");
    } catch { falhar("O servidor não confirmou a decisão. Tente de novo."); }
    finally { travado.current=false; setEnviando(""); }
  };

  return <div className="anim flex flex-col gap-3">
    <PageHero eyebrow="Aprovações" title="Minhas aprovações" description="Só os pedidos que esperam a sua decisão agora. Os que esperam outra pessoa não entram."/>
    {!pendentes.length&&<EmptyState headingLevel={2} title="Nada esperando a sua decisão"
      description={semFluxo.length
        ?`Isso não quer dizer que todas as solicitações de compra estão aprovadas: ${contar(semFluxo.length,"solicitação está","solicitações estão")} sem regra de aprovação e aparece${semFluxo.length===1?"":"m"} logo abaixo.`
        :"Isso não quer dizer que todas as solicitações de compra estão aprovadas. Em Compras você vê as que estão em análise ou com outra pessoa."}
      action={podeAcessarAba(currentUser,'cmp')&&navigate?<Button variant="secondary" onClick={()=>navigate('cmp',{})}>Abrir Compras</Button>:null}/>}
    {obras.length>1&&<Sel label="Obra" value={obra} onChange={setObraFiltro} options={[{v:"",l:"Todas as obras"},...obras.map(o=>({v:o.id,l:o.name}))]}/>}
    {pendentes.length>5&&<Inp label="Buscar pedido" value={busca} onChange={setBusca} placeholder="Número, obra ou solicitante"/>}
    {!!pendentes.length&&!visiveis.length&&<EmptyState headingLevel={2} title="Nenhum pedido com esta busca" action={<Button variant="secondary" onClick={()=>{setBusca("");setObraFiltro("");}}>Limpar busca</Button>}/>}
    {visiveis.map(({instancia,etapas,sol,rotulo})=><div key={instancia.id} className="mrc-box mrc-box--padded flex flex-col gap-[var(--arcd-space-3)]">
      <h2 style={{fontSize:"var(--arcd-type-card-title)"}}>{rotulo}</h2>
      {sol&&<ResumoSolicitacao sol={sol}/>}
      {sol&&!(totalDe(sol)>0)&&<p>Sem preço: peça a cotação em Compras antes de aprovar.</p>}
      {sol&&podeAcessarAba(currentUser,'cmp')&&navigate&&<span><Button variant="secondary" aria-label={`Abrir solicitação · ${sol.numero}`} onClick={()=>abrirSolicitacao(sol)}>Abrir solicitação</Button></span>}
      {sol?.itens?.length>0&&<TaskDisclosure summary="Ver itens"><ul>{sol.itens.map((item,i)=><li key={item.id||i}>{[item.descricao||item.nome||"Item sem descrição",`${Number(item.quantidade??item.qtd??0).toLocaleString("pt-BR")} ${purchaseUnitOf(item)}`.trim(),preco(referenceTotalOf(item))].join(" · ")}</li>)}</ul></TaskDisclosure>}
      {etapas.map(({etapa,resultado})=>{const chave=`${instancia.id}:${etapa.id}`;return <div key={etapa.id} style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-subtle)",paddingTop:"var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{etapa.nome||"Etapa de aprovação"}</p>
        {(resultado.autoaprovacaoDestacada||resultado.semAprovadorEncontrado) && <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-warning-text)"}}>{resultado.autoaprovacaoDestacada?"Este pedido é seu, e a regra da empresa permite que você mesmo aprove.":"Ninguém podia aprovar esta etapa, então ela veio para o administrador."}</p>}
        <Inp label="Justificativa (obrigatória para reprovar)" value={justificativas[chave]||""} error={erros[chave]} inputRef={el=>{campos.current[chave]=el;}} onChange={v=>{setJustificativas(j=>({...j,[chave]:v}));setErros(e=>({...e,[chave]:""}));}} multiline/>
        {erros[`${chave}:envio`]&&<p role="alert" className="arcd-field__error">{erros[`${chave}:envio`]}</p>}
        <div className="flex justify-between gap-2">
          {[["aprovado","secondary","check","Aprovar"],["reprovado","danger","x","Reprovar"]].map(([decisao,v,icone,texto])=><Btn key={decisao} v={v} disabled={!!enviando&&enviando!==`${chave}:${decisao}`} loading={enviando===`${chave}:${decisao}`&&"Registrando…"} onClick={()=>decidir(instancia,etapa,decisao,rotulo)}><Ic n={icone}/> {texto}</Btn>)}
        </div>
      </div>;})}
    </div>)}
    {decididas.length>0&&<TaskDisclosure summary={`Decididos por você hoje (${decididas.length})`}><ul>{decididas.map(d=><li key={d.id}>{[d.decisao==="aprovado"?"Aprovado":"Reprovado",rotuloEntidadeAprovacao(d.instancia,data),d.justificativa].filter(Boolean).join(" · ")}</li>)}</ul></TaskDisclosure>}
    {semFluxo.length>0&&<TaskDisclosure defaultOpen={!pendentes.length} summary={`Solicitações sem regra de aprovação (${semFluxo.length})`}>
     <div className="mrc-box mrc-box--padded flex flex-col gap-[var(--arcd-space-2)]"><p>Sem regra da empresa, não dá para decidir por aqui. {admin?"Confira a regra em Aprovações, na Central do administrador.":"Peça ao administrador para conferir a regra em Aprovações."}</p>
     {admin&&navigate&&<span><Button variant={pendentes.length?"secondary":"primary"} onClick={()=>navigate("admin_central",{},{action:"open-approvals"})}>Abrir regras de aprovação</Button></span>}</div>
     {semFluxo.map(sol=><FormSection key={sol.id} title={sol.numero} description={(data.obras||[]).find(o=>o.id===sol.obraId)?.name||'Obra não disponível'}>
      <ResumoSolicitacao sol={sol} comTotal/>
      {navigate&&<Button variant="secondary" style={{marginTop:"var(--arcd-space-3)"}} aria-label={`Abrir solicitação · ${sol.numero}`} onClick={()=>abrirSolicitacao(sol)}>Abrir solicitação</Button>}
     </FormSection>)}
    </TaskDisclosure>}
  </div>;
}

export default AprovacoesPendentes;
