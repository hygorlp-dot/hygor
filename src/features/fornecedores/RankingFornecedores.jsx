import { useMemo, useRef, useState } from "react";
import { Btn, Ic, Inp, PageHero, Sel } from "../../legacy/ui.jsx";
import { fmt, fmtDate, rotuloRamo, uid } from "../../legacy/format.js";
import { contar } from "../../design-system/copy.js";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { Badge as DesignSystemBadge } from "../../design-system/primitives/Badge.jsx";
import { Button as DesignSystemButton } from "../../design-system/primitives/Button.jsx";
import { Dialog as DesignSystemDialog } from "../../design-system/primitives/Dialog.jsx";
import { FilterBar } from "../../design-system/patterns/FilterBar.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { WorkScopeNote } from "../../design-system/patterns/WorkScopeNote.jsx";
import { EmptyState } from "../../design-system/patterns/FeedbackState.jsx";
import { MobileRecordList } from "../../design-system/data/MobileRecordList.jsx";
import { RecordListPagination } from "../../design-system/data/RecordListPagination.jsx";
import { useRecordPage } from "../../design-system/data/useRecordPage.js";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { FornecedorEditorPilot, comandoFornecedor } from "../../domains/compras/LegacySupport.jsx";
import { STATUS_PEDIDO, statusPedido, totalPedido } from "../../domains/compras/calculations";
import { supplierOrderEvidence, supplierQuoteSamples } from "../../domains/compras/supplier-ranking-evidence.js";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { confirmar } from "../../design-system/confirmacao.js";
import { useEnvioUnico } from "../../hooks/useEnvioUnico.js";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useWorkContextScreen } from "../workflow/work-context.js";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";

const limitarNotaFornecedor=n=>Math.max(0,Math.min(100,Math.round(Number(n)||0)));
const textoFreteFornecedor=valor=>String(valor||"").toLowerCase();
const supplierPeriods=[{v:"6",l:"Últimos 6 meses"},{v:"12",l:"Últimos 12 meses"},{v:"24",l:"Últimos 24 meses"},{v:"todos",l:"Todo o histórico"}];
const criterios=[["geral","Nota geral"],["preco","Preço"],["frete","Frete"],["prazo","Prazo"],["qualidade","Qualidade"]];
const supplierOrdersLabel=count=>contar(count,"pedido","pedidos");

export function RankingFornecedores({data,showToast,currentUser,dispatchCommand}){
  const {isDesktop,isMobile}=useBreakpoint();
  const {navigate}=useWorkflow();
  // A Obra em foco não filtra o ranking: o filtro Obra é desta tela.
  useWorkContextScreen({mode:"company"});
  const [busca,setBusca]=useWorkspaceState("fornecedores","search","");
  const [obraFiltro,setObraId]=useWorkspaceState("fornecedores","work","");
  const [periodo,setPeriodo]=useWorkspaceState("fornecedores","period","12");
  const [ordem,setOrdem]=useWorkspaceState("fornecedores","sort","geral");
  const [crescente,setCrescente]=useWorkspaceState("fornecedores","ascending",false);
  const [inativos,setInativos]=useWorkspaceState("fornecedores","inactive","");
  const [selecionadoId,setSelecionadoId]=useState("");
  const [fornModal,setFornModal]=useState(null);
  const [enviando,enviar]=useEnvioUnico();
  const tentativa=useRef(null);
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

  const todos=useMemo(()=>{let posicao=0;return fornecedores.map(f=>{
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
  }).sort((a,b)=>(b.geral??-1)-(a.geral??-1)||b.confianca-a.confianca).map(r=>({...r,posicao:r.fornecedor.ativo===false?0:++posicao}));},[fornecedores,amostrasCotacao,pedidos,notas,obraId,inicio]);
  // Inativo só entra na lista: não ocupa posição nem conta nos indicadores.
  const ranking=todos.filter(r=>r.posicao);

  const termo=busca.trim().toLowerCase();
  const lista=(inativos?todos:ranking).filter(r=>!termo||`${r.fornecedor.nome} ${r.fornecedor.cnpj||""} ${(r.fornecedor.categorias||[]).join(" ")}`.toLowerCase().includes(termo))
    .sort((a,b)=>Number(a[ordem]===null)-Number(b[ordem]===null)||(b[ordem]-a[ordem])*(crescente?-1:1));
  const ordenar=criterio=>{setCrescente(criterio===ordem&&!crescente);setOrdem(criterio);};
  const suppliersPage=useRecordPage('fornecedores',lista,JSON.stringify([busca,obraId,periodo,ordem,crescente,inativos]));
  const selecionado=todos.find(r=>r.fornecedor.id===selecionadoId);
  const avaliados=ranking.filter(r=>r.geral!==null);
  const entregasTotal=ranking.reduce((s,r)=>s+r.entregas,0);
  const noPrazoTotal=ranking.reduce((s,r)=>s+r.noPrazo,0);
  const novoFornecedor=()=>({id:"",rascunhoId:uid(),nome:"",razaoSocial:"",nomeFantasia:"",cnpj:"",contato:"",telefone:"",email:"",categorias:[],cep:"",endereco:"",numero:"",complemento:"",bairro:"",cidade:"",uf:"",obs:"",ativo:true});
  const salvarForn=async f=>{
    if(!dispatchCommand){showToast("O cadastro seguro do fornecedor exige conexão com o servidor.","error");return;}
    // O servidor recusa CNPJ repetido, inclusive de inativo: a saída é o cadastro que já existe.
    const cnpj=String(f.cnpj||"").replace(/\D/g,"");
    const repetido=cnpj&&fornecedores.find(x=>x.id!==(f.id||f.rascunhoId)&&String(x.cnpj||"").replace(/\D/g,"")===cnpj);
    if(repetido){
      if(await confirmar({title:`Abrir o cadastro de ${repetido.nome}?`,description:`O CNPJ ${f.cnpj} já está em ${repetido.nome}${repetido.ativo===false?", que está inativo":""}, e cada CNPJ tem um só cadastro. Ao abrir, o que foi digitado aqui não é salvo.`,confirmLabel:"Abrir cadastro existente",cancelLabel:"Voltar e corrigir"}))editar(repetido);
      return;
    }
    const result=await dispatchCommand(comandoFornecedor(tentativa,f,currentUser));
    if(!result?.ok){showToast(result?.reason||"O fornecedor não foi confirmado pelo servidor.","error");return;}
    setFornModal(null);showToast(f.id?"Fornecedor atualizado.":"Fornecedor cadastrado.");
  };
  const editar=f=>{setSelecionadoId("");setFornModal({...f,categorias:f.categorias||[]});};
  const poucosDados=r=>r.geral!==null&&r.confianca<50&&<small>Poucos dados</small>;
  const notaNaLista=(r,k)=>k==="geral"&&poucosDados(r)||nota(r[k]);
  const nota=valor=>valor===null?<small>Sem dados</small>:<DesignSystemBadge>{valor}</DesignSystemBadge>;
  const filtrado=busca||periodo!=="12"||inativos||(!currentUser?.obraId&&obraFiltro);
  // Com poucos dados a nota não sustenta uma posição; a ordem da lista não muda.
  const situacao=r=>r.posicao?r.geral===null||r.confianca<50?"—":`${r.posicao}º`:<DesignSystemBadge>Inativo</DesignSystemBadge>;
  const botaoEditar=r=><Btn size="sm" v="secondary" ariaLabel={`Editar cadastro de ${r.fornecedor.nome}`} onClick={e=>{e?.stopPropagation?.();editar(r.fornecedor);}}>Editar</Btn>;
  const filtrosRanking=<>
    <Sel label="Obra" value={obraId} onChange={setObraId} disabled={!!currentUser?.obraId} options={[{v:"",l:"Todas as obras"},...obras.map(o=>({v:o.id,l:o.name}))]}/>
    <Sel label="Período" value={periodo} onChange={setPeriodo} options={supplierPeriods}/>
    <Sel label="Situação" value={inativos} onChange={setInativos} options={[{v:"",l:"Só ativos"},{v:"1",l:"Ativos e inativos"}]}/>
    {isMobile&&<Sel label="Ordenar por" value={ordem} onChange={v=>{setOrdem(v);setCrescente(false);}} options={criterios.map(([v,l])=>({v,l}))}/>}
  </>;

  return <div className="supplier-page">
    <PageHero
      title="Fornecedores"
      description="Compare preço, frete, prazo e qualidade."
      actions={<Btn onClick={()=>setFornModal(novoFornecedor())}><Ic n="plus"/> Novo fornecedor</Btn>}
    />
    <FilterBar layout="grid" className={isMobile?"":"supplier-toolbar"} label="Filtros do ranking">
      <Inp label="Buscar fornecedor" value={busca} onChange={setBusca} placeholder="Nome, CNPJ ou ramo..."/>
      {isMobile?<TaskDisclosure summary="Obra, período e situação"><FilterBar label="Recorte do ranking" layout="grid">{filtrosRanking}</FilterBar></TaskDisclosure>:filtrosRanking}
    </FilterBar>
    <WorkScopeNote id="fornecedores-escopo" kind={currentUser?.obraId?"acesso":obraId?"obra":"todas"} name={nomeObra(obraId)} period={periodoLabel} source={currentUser?.obraId?"fixa":"local"}/>
    <TaskDisclosure summary="Indicadores de fornecedores" defaultOpen={isDesktop}><section className="supplier-kpis mrc-kpi-strip mrc-kpi-strip--summary" aria-describedby="fornecedores-escopo">
      <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Fornecedores avaliados</span><strong className="mrc-kpi__value">{avaliados.length}<small> de {ranking.length}</small></strong></div>
      <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Propostas analisadas</span><strong className="mrc-kpi__value">{ranking.reduce((s,r)=>s+r.propostas.length,0)}</strong></div>
      <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Pedidos considerados</span><strong className="mrc-kpi__value">{ranking.reduce((s,r)=>s+r.pedidos.length,0)}</strong></div>
      <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Entregas no prazo</span><strong className="mrc-kpi__value">{entregasTotal?<>{Math.round(noPrazoTotal/entregasTotal*100)}%<small> {noPrazoTotal}/{entregasTotal}</small></>:<small>Sem histórico</small>}</strong></div>
    </section>
    </TaskDisclosure>
    <section className="supplier-ranking-card">
      <div className="supplier-card-title"><h2 className="mr-auto!">Ranking {ordem==="geral"?"geral":`por ${criterios.find(([k])=>k===ordem)?.[1].toLowerCase()}`}</h2><span>{nomeObra(obraId)||(obraId?"Obra selecionada":"Todas as obras")} · {periodoLabel}</span>
        {filtrado&&lista.length>0&&<Btn size="sm" v="quiet" onClick={()=>{setBusca("");setObraId("");setPeriodo("12");setInativos("");}}>Limpar filtros</Btn>}</div>
      {lista.some(r=>r.geral!==null)&&<div className="px-3"><TaskDisclosure summary="Como a nota é calculada">
        <p>Preço 35% · Frete 15% · Prazo 25% · Qualidade 25%</p><p>Preço compara propostas do mesmo item. Prazo usa o prazo da proposta e as remessas recebidas. Qualidade usa quantidade atendida e divergências. Frete usa valores, condições e CT-e. Só entram critérios com dados. Com poucos dados, a nota aparece só no detalhe.</p>
      </TaskDisclosure></div>}
      {!lista.length?<EmptyState inset headingLevel={3}
        title={termo?`Nenhum fornecedor para “${busca.trim()}”`:fornecedores.length?"Nenhum fornecedor com estes filtros":"Nenhum fornecedor cadastrado"}
        description={termo?"Procure pelo nome, CNPJ ou ramo.":fornecedores.length?`${contar(fornecedores.length,"fornecedor está inativo","fornecedores estão inativos")}, e Situação mostra só os ativos.`:"O ranking aparece aqui com as propostas e os pedidos dele."}
        action={termo?<DesignSystemButton variant="secondary" onClick={()=>setBusca("")}>Limpar busca</DesignSystemButton>:fornecedores.length?<DesignSystemButton variant="secondary" onClick={()=>setInativos("1")}>Mostrar inativos</DesignSystemButton>:<DesignSystemButton variant="secondary" onClick={()=>setFornModal(novoFornecedor())}>Novo fornecedor</DesignSystemButton>}/>
      :isMobile?<MobileRecordList
        rows={suppliersPage.rows.map(row=>({...row,id:row.fornecedor.id}))}
        columns={[...criterios.map(([key,header])=>({key,header,render:row=>notaNaLista(row,key)})),{key:"editar",header:"Ações",render:botaoEditar}]}
        config={{
          layout:"rows",
          title:row=><RecordAction aria-label={`Ver detalhes de ${row.fornecedor.nome}`} onClick={()=>setSelecionadoId(row.id)}>{row.fornecedor.nome}</RecordAction>,
          subtitle:row=><>{situacao(row)!=="—"&&<>{situacao(row)} · </>}{[row.pedidos.length&&supplierOrdersLabel(row.pedidos.length),row.propostas.length&&contar(row.propostas.length,"proposta","propostas")].filter(Boolean).join(" · ")||"Sem dados"}</>,
          primaryFields:[...new Set(["geral",ordem,"editar"])],
        }}
      />:<div className="supplier-table-wrap"><table className="arcd-data-table__table supplier-table">
        <thead><tr><th>#</th><th>Fornecedor</th>{criterios.map(([k,l])=><th key={k} data-align="end" aria-sort={ordem!==k?undefined:crescente?"ascending":"descending"}><button type="button" className="arcd-data-table__sort" onClick={()=>ordenar(k)}>{l}{ordem===k&&(crescente?" ↑":" ↓")}</button></th>)}<th>Dados usados</th><th><span className="sr-only">Ações</span></th></tr></thead>
        <tbody className="[&_td]:align-middle!">{suppliersPage.rows.map(r=><tr key={r.fornecedor.id} onClick={()=>setSelecionadoId(r.fornecedor.id)} className={selecionadoId===r.fornecedor.id?"is-selected":""}>
          <td data-label="Posição">{r.posicao?<b className="supplier-rank">{situacao(r)}</b>:situacao(r)}</td>
          <td data-label="Fornecedor"><div className="supplier-name"><RecordAction className="min-h-(--arcd-touch-target-min)! -mb-(--arcd-space-2)!" aria-label={`Ver detalhes de ${r.fornecedor.nome}`} onClick={e=>{e.stopPropagation();setSelecionadoId(r.fornecedor.id);}}>{r.fornecedor.nome}</RecordAction><span>{(r.fornecedor.categorias||[]).slice(0,2).map(rotuloRamo).join(" · ")||r.fornecedor.cidade||"Ramo não informado"}</span></div></td>
          {criterios.map(([k,l])=><td key={k} data-label={l} data-align="end">{notaNaLista(r,k)}</td>)}
          <td data-label="Dados usados"><div className="supplier-confidence"><b>{supplierOrdersLabel(r.pedidos.length)}</b><span>{contar(r.propostas.length,"proposta","propostas")}</span></div></td>
          <td data-align="end">{botaoEditar(r)}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
    {lista.length>0&&<RecordListPagination pagination={suppliersPage} label="fornecedores" singular="fornecedor"/>}
    {selecionado&&<DesignSystemDialog open drawer protectEdits={false} onOpenChange={()=>setSelecionadoId("")} title={selecionado.fornecedor.nome}>
      <p>{selecionado.fornecedor.cnpj||"CNPJ não informado"} · {nomeObra(obraId)||(obraId?"Obra selecionada":"Todas as obras")} · {periodoLabel}</p>
      <p>{[selecionado.fornecedor.contato,selecionado.fornecedor.telefone,selecionado.fornecedor.email].filter(Boolean).join(" · ")||"Contato não informado"}</p>
      <div className="supplier-detail-score"><div>{nota(selecionado.geral)}<span>nota geral</span>{poucosDados(selecionado)}</div><p><b>{supplierOrdersLabel(selecionado.pedidos.length)} no período</b><br/>{contar(selecionado.propostas.length,"proposta","propostas")} · {contar(selecionado.vitorias,"proposta escolhida","propostas escolhidas")} · {contar(selecionado.docsFrete,"documento de frete","documentos de frete")}</p></div>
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
      <div className="supplier-detail-actions"><DesignSystemButton variant="quiet" onClick={()=>editar(selecionado.fornecedor)}><Ic n="edit"/> Editar cadastro</DesignSystemButton></div>
    </DesignSystemDialog>}
    {fornModal&&<FornecedorEditorPilot form={fornModal} setForm={setFornModal} busy={enviando==="fornecedor"} onSave={f=>enviar("fornecedor",()=>salvarForn(f))}/>}
  </div>;
}
