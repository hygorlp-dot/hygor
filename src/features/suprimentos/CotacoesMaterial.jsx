import { useEffect, useMemo, useState } from "react";
import { Button } from "../../design-system/primitives/Button.jsx";
import { Btn, Ic, Inp, Modal, PageHero, Sel } from "../../legacy/ui.jsx";
import { Badge } from "../../design-system/primitives/Badge.jsx";
import { StatusBadge } from "../../design-system/patterns/StatusBadge.jsx";
import { FilterBar } from "../../design-system/patterns/FilterBar.jsx";
import { WorkspaceNavigation } from "../../design-system/patterns/WorkspaceNavigation.jsx";
import { useEnvioUnico } from "../../hooks/useEnvioUnico.js";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { fmt, fmtCompact, fmtDateFull, today, uid } from "../../legacy/format.js";
import { UI_TEXT, contar } from "../../design-system/copy.js";
import { DataTable } from "../../design-system/data/DataTable.jsx";
import { EmptyState } from "../../design-system/patterns/FeedbackState.jsx";
import { RecordListPagination } from "../../design-system/data/RecordListPagination.jsx";
import { useRecordPage } from "../../design-system/data/useRecordPage.js";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { WorkScopeNote, companyScope } from "../../design-system/patterns/WorkScopeNote.jsx";
import { ModalCotacaoWhatsApp } from "../../domains/compras/LegacySupport.jsx";
import { erroDataCotacao } from "../../domains/compras/quote-date.js";
import { getPlanningBudget } from "../../domains/orcamentos/calculations.js";
import { orcamentoDaObra, somaDias } from "../../domains/planejamento/legacy-engine.js";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useWorkContextScreen } from "../workflow/work-context.js";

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
      pendencias.push({obra,orcamento:!orc?"orçamento aprovado":!itens.length?"materiais com código e quantidade no orçamento":"",
        planejamento:!plano?"planejamento":"",podePlanejar});
    }
    if (!plano || !orc) return;
    // data de início por etapa (a tarefa que cobre aquela etapa)
    const inicioEtapa = {};
    (plano.tarefas||[]).forEach(t => { if (t.etapaId && t.inicio) {
      if (!inicioEtapa[t.etapaId] || t.inicio < inicioEtapa[t.etapaId]) inicioEtapa[t.etapaId] = t.inicio;
    }});
    const semData=itens.filter(it=>!inicioEtapa[it.etapaId]).length;
    if(semData)pendencias.push({obra,podePlanejar:true,planejamento:`data no planejamento para a etapa de ${contar(semData,"item","itens")}`});
    itens.forEach(it => {
      const qtd = Number(it.quantidade||0);
      const valor = qtd * Number(it.precoUnit||0);
      const inicio = inicioEtapa[it.etapaId] || "";       // quando a etapa começa
      const cod = it.codigo;
      const reg = mat.get(cod) || {
        codigo: cod, descricao: it.descricao, unidade: it.unidade, fonte: it.fonte,
        quantidade: 0, valor: 0, precoBase: Number(it.precoUnit||0),
        inicioMaisCedo: "", obras: new Set(), obraIds: new Set(),
      };
      reg.quantidade += qtd;
      reg.valor += valor;
      reg.obras.add(obra.name || obra.id);
      reg.obraIds.add(obra.id);
      if (inicio && (!reg.inicioMaisCedo || inicio < reg.inicioMaisCedo)) reg.inicioMaisCedo = inicio;
      mat.set(cod, reg);
    });
  });

  let linhas = Array.from(mat.values()).map(r => ({ ...r, obras: Array.from(r.obras), obraIds: Array.from(r.obraIds) }));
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

// Nomeado CotacoesMaterial (não mais "Suprimentos") para não colidir com o
// grupo de menu "Suprimentos" (que já agrupa Compras+Estoque) nem com o
// motor de marcos/curva ABC em src/domains/suprimentos - três coisas
// diferentes que disputavam o mesmo nome (raio-X de 25/08/2026).
// Compara o preço digitado com o último conhecido. Só informa: nada impede salvar.
const referenciaPreco = ({ ultima, base, preco }) => {
  const ref = Number(ultima?.preco || base || 0);
  if (!ref) return undefined;
  const dif = Number(preco) > 0 ? Math.round((Number(preco)/ref-1)*100) : 0;
  return `${ultima ? `Última cotação, em ${fmtDateFull(ultima.data)}` : "Preço da base"}: ${fmt(ref)}.${dif ? ` O digitado está ${Math.abs(dif)}% ${dif>0?"acima":"abaixo"}.` : ""}`;
};

const caixa = { display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:"var(--arcd-space-2)", background:"var(--arcd-surface-card)", border:"var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius:"var(--arcd-box-radius)", padding:"var(--arcd-space-3)" };
const pilha = { display:"flex", flexDirection:"column", gap:"var(--arcd-space-2)" };
const legenda = { fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)" };
const detalhe = { ...legenda, fontSize:"var(--arcd-type-caption)" };
// O filtro Obra guarda o id da obra. Filtro salvo antes, pelo nome, vira o id quando
// o nome é de uma obra só; nome repetido ou que não existe mais é ignorado.
export const obraSalvaParaId=(valor,obras=[])=>{
  if(!valor||obras.some(obra=>obra.id===valor))return valor||"";
  const mesmas=obras.filter(obra=>(obra.name||obra.id)===valor);
  return mesmas.length===1?mesmas[0].id:"";
};

const forte = { fontSize:"var(--arcd-type-body)", fontWeight:600, color:"var(--arcd-text-primary)" };

export function CotacoesMaterial({ data, update, showToast, onTab, currentUser }) {
  const {navigate}=useWorkflow();
  const [aba, setAba] = useWorkspaceState("supr","area","curva");   // curva | precos | alertas
  const [busca, setBusca] = useWorkspaceState("supr","busca","");
  const [filtroClasse, setFiltroClasse] = useWorkspaceState("supr","classe","todas");
  const [obraSalva, setObraId] = useWorkspaceState("supr","obra","");
  // A Obra em foco não filtra a curva: o filtro Obra é desta tela.
  useWorkContextScreen({mode:"company"});
  const [situacao, setSituacao] = useWorkspaceState("supr","situacao","");
  const [enviando, enviar] = useEnvioUnico();
  const [cotModal, setCotModal] = useState(null);   // {codigo, descricao, unidade}

  const curvaTodas = useMemo(() => calcCurvaMateriais(data, today()),
    [data.obras, data.planos, data.orcamentos, data.cotacoesMaterial]);
  // Com o filtro Obra, a curva é recalculada só com a obra: quantidades, classe ABC,
  // indicadores e contagem do cabeçalho passam a valer para ela. Filtro de uma obra que
  // saiu da curva é ignorado, para os filtros não sumirem com a lista vazia.
  const obras = data.obras || [];
  const nomeObra = id => obras.find(obra => obra.id === id)?.name || id;
  const obraId = obraSalvaParaId(obraSalva, obras);
  const obraFiltro = obraId && curvaTodas.linhas.some(l => l.obraIds.includes(obraId)) ? obraId : "";
  // Com o filtro, a quantidade é da obra; a de todas as obras aparece ao lado quando o material é compartilhado.
  const totalPorCodigo = new Map(curvaTodas.linhas.map(l => [l.codigo, l]));
  // Filtro salvo pelo nome vira o id; o de uma obra que saiu da curva é limpo da sessão
  // (com a curva carregada). Uma segunda leitura não muda mais nada.
  // Sem obras carregadas não há como conferir: o filtro salvo fica como está.
  const obraGuardar = !obras.length ? obraSalva : curvaTodas.linhas.length ? obraFiltro : obraId;
  useEffect(() => { if (obraSalva !== obraGuardar) setObraId(obraGuardar); }, [obraSalva, obraGuardar, setObraId]);
  const curva = useMemo(() => obraFiltro
    ? calcCurvaMateriais({ ...data, obras:obras.filter(obra => obra.id === obraFiltro) }, today())
    : curvaTodas,
  [curvaTodas, obraFiltro]); // curvaTodas já muda com obras, planos, orçamentos e cotações

  // O cabeçalho diz quais obras entraram de fato na curva, como o Estoque mostra a obra,
  // para o total não parecer geral.
  const naCurva = new Set(curva.linhas.flatMap(l => l.obras));
  const obrasAnalise = [...new Set(obras.map(obra => obra.name || obra.id))].filter(nome => naCurva.has(nome));

  const fornecedores = data.fornecedores || [];
  const fornName = id => fornecedores.find(f=>f.id===id)?.nome || "";

  const STAT = {
    atrasado:{label:"Atrasado", tone:"danger"},
    urgente: {label:"Urgente",  tone:"warning"},
    proximo: {label:"Próximo",  tone:"neutral"},
    ok:      {label:"No prazo", tone:"neutral"},
    sem_data:{label:"Sem data", tone:"neutral"},
  };
  const novaCotacao = l => setCotModal({ id:uid(), ultima:l.ultimaCotacao, base:l.precoBase, codigo:l.codigo, descricao:l.descricao, unidade:l.unidade, fornecedorId:"", fornecedorNome:"", preco:"", data:today(), obs:"" });

  const linhasFiltradas = curva.linhas
    .filter(l => filtroClasse==="todas" || l.classe===filtroClasse)
    .filter(l => !situacao || (situacao==="economia" ? l.economiaVsBase>0 : l.statusCompra===situacao))
    .filter(l => !obraFiltro || l.obraIds.includes(obraFiltro))
    .filter(l => [l.codigo,l.descricao].join(" ").toLowerCase().includes(busca.trim().toLowerCase()));
  const pesquisasVencidas = linhasFiltradas.filter(l => l.pesquisaVencida);
  const filtrado = Boolean(busca.trim()) || filtroClasse!=="todas" || Boolean(obraFiltro) || Boolean(situacao);
  const pagina = useRecordPage("supr", aba==="alertas"?pesquisasVencidas:linhasFiltradas, JSON.stringify([busca,filtroClasse,obraFiltro,situacao]), aba);
  const limparFiltros = () => { setBusca(""); setFiltroClasse("todas"); setObraId(""); setSituacao(""); };
  const botaoLimpar = filtrado && <Button variant="secondary" onClick={limparFiltros}>Limpar filtros</Button>;
  // Os indicadores contam a curva da obra em análise: abrir um deles tira os outros filtros
  // (menos a obra) para a lista bater com o número.
  const abrirLista = (area, status) => { setBusca(""); setFiltroClasse("todas"); setSituacao(status); setAba(area); };

  // Ordena a curva por urgência de compra (atrasado > urgente > ...), depois classe.
  const ordemStatus = { atrasado:0, urgente:1, proximo:2, ok:3, sem_data:4 };
  const linhasCurva = [...linhasFiltradas].sort((a,b) =>
    (ordemStatus[a.statusCompra]-ordemStatus[b.statusCompra]) ||
    (a.classe.localeCompare(b.classe)));

  // Salvar uma cotação de fornecedor.
  const salvarCotacao = async f => {
    const erros = { fornecedor:!f.fornecedorId && !f.fornecedorNome.trim() && "Escolha ou digite o fornecedor.", preco:!(Number(f.preco)>0) && "Informe um preço maior que zero." };
    if(erros.fornecedor||erros.preco||erroDataCotacao(f.data)){ setCotModal({...f,erros}); requestAnimationFrame(()=>document.querySelector('[role="dialog"] [aria-invalid="true"]')?.focus()); return; }
    const nova = {
      id: f.id, codigo: f.codigo, descricao: f.descricao, unidade: f.unidade||"UN",
      fornecedorId: f.fornecedorId||"", fornecedorNome: f.fornecedorId ? fornName(f.fornecedorId) : (f.fornecedorNome||""),
      preco: Number(f.preco), data: f.data||today(), obs: f.obs||"",
    };
    const result = await update(atual => ({ ...atual, cotacoesMaterial: [...(atual.cotacoesMaterial||[]).filter(c=>c.id!==nova.id), nova] }));
    if(!result?.ok){ showToast(result?.reason||"A cotação não foi salva. Os dados continuam aqui; tente de novo.","error"); return; }
    setCotModal(null);
    showToast(`Cotação de ${f.descricao} registrada.`);
  };

  const totalAtrasado = curva.linhas.filter(l=>l.statusCompra==="atrasado").length;
  const totalUrgente  = curva.linhas.filter(l=>l.statusCompra==="urgente").length;
  const economiaPotencial = curva.linhas.reduce((s,l)=> s + (l.economiaVsBase>0 ? l.economiaVsBase*l.quantidade : 0), 0);

  // Cotacao em massa dos itens atrasados/urgentes do filtro, até 20 por mensagem.
  const [cotWppS, setCotWppS] = useState(false);
  const urgentes = linhasCurva.filter(l => l.statusCompra === "atrasado" || l.statusCompra === "urgente");
  const itensUrgentes = urgentes.slice(0, 20)
    .map(l => ({ descricao: l.descricao, qtd: Number(l.quantidade.toFixed(2)), unidade: l.unidade || "" }));

  // Uma obra pendente e curva vazia: a causa sobe para o vazio, sem repetir a lista abaixo.
  const unicaPendencia=curva.linhas.length===0&&curva.pendencias.length===1?curva.pendencias[0]:null;
  const causaPendencia=({orcamento,planejamento,podePlanejar})=>`${[orcamento,planejamento].filter(Boolean).join(" e ")}.${planejamento&&!podePlanejar?" O planejamento abre depois do orçamento aprovado.":""}`;
  const acoesPendencia=({obra,orcamento,planejamento,podePlanejar})=>{
    const abrirOrc=orcamento&&navigate&&podeAcessarAba(currentUser,"orc"),abrirPlan=planejamento&&podePlanejar&&navigate&&podeAcessarAba(currentUser,"plan");
    if(!abrirOrc&&!abrirPlan)return null;
    return <div className="flex flex-wrap gap-2">
      {abrirOrc&&<Button variant="secondary" onClick={()=>navigate("orc",{obraId:obra.id},{action:"review-supply-origin"})}>Abrir Orçamento</Button>}
      {abrirPlan&&<Button variant="secondary" onClick={()=>navigate("plan",{obraId:obra.id})}>Abrir Planejamento</Button>}
    </div>;
  };

  // Cotações já registradas do material, da mais recente para a mais antiga.
  const historico=l=>l.cotacoes.length>0&&<div style={{width:"100%"}}><TaskDisclosure summary={`Ver ${contar(l.cotacoes.length,"cotação registrada","cotações registradas")}`}>
    <ul className="grid gap-2">{l.cotacoes.map(c=><li key={c.id}>
      <p style={legenda}><b style={forte}>{fmt(c.preco)}</b> · {c.fornecedorNome||fornName(c.fornecedorId)||"Fornecedor não informado"} · {c.data?fmtDateFull(c.data):"Sem data"}</p>
      {c.obs&&<p style={detalhe}>{c.obs}</p>}
    </li>)}</ul>
  </TaskDisclosure></div>;

  return (
    <div className="anim" style={{ display:"flex", flexDirection:"column", gap:"var(--arcd-space-3)" }}>
      <PageHero
        title="Curva e preços"
        description={`Quando comprar cada material e quanto ele custa${curva.linhas.length?` · ${contar(curva.linhas.length,"material do orçamento","materiais do orçamento")}`:""}`}
        actions={itensUrgentes.length>0&&<Btn size="sm" v="secondary" onClick={()=>setCotWppS(true)}><Ic n="cart"/> Cotar {urgentes.length>20?`20 de ${urgentes.length} urgentes`:contar(urgentes.length,"urgente","urgentes")}</Btn>}
      />
      {/* Os filtros só aparecem com material na curva; sem eles, a nota não fala em filtro desta tela. */}
      <WorkScopeNote id="supr-escopo" source={curva.linhas.length?"local":"empresa"} {...(obraFiltro?{kind:"obra",name:nomeObra(obraFiltro)}:currentUser?.obraId?companyScope(currentUser,obras):{})}
        extra={!obraFiltro&&obrasAnalise.length>0&&`${UI_TEXT.workScope.inCurve}: ${obrasAnalise.join(", ")}`}/>
      {cotWppS&&<ModalCotacaoWhatsApp titulo={`Cotação · ${contar(itensUrgentes.length,"item urgente","itens urgentes")}`}
        itens={itensUrgentes} fornecedores={fornecedores} pedidos={data.pedidos} materiais={data.materiais} data={data}
        onClose={()=>setCotWppS(false)}/>}

      {/* A causa vem no próprio vazio: com uma obra pendente, o vazio diz o que falta e leva à tela certa. */}
      {curva.linhas.length===0&&<EmptyState title="Nenhum material na curva"
        description={unicaPendencia?`${unicaPendencia.obra.name||unicaPendencia.obra.id}: falta ${causaPendencia(unicaPendencia)} A curva cruza o orçamento (o que comprar) com o planejamento (quando comprar).`
          :curva.pendencias.length?`${contar(new Set(curva.pendencias.map(p=>p.obra.id)).size,"obra precisa","obras precisam")} de orçamento ou planejamento. Veja o que falta abaixo.`
          :"Cadastre uma obra com orçamento e planejamento para montar a curva."}
        action={unicaPendencia&&acoesPendencia(unicaPendencia)}/>}
      {curva.pendencias.length>0&&!unicaPendencia&&<TaskDisclosure summary="O que falta em cada obra" defaultOpen={curva.linhas.length===0}>
        <ul className="grid gap-2">{curva.pendencias.map(pendencia=><li key={`${pendencia.obra.id}-${pendencia.planejamento}`} style={caixa}>
          <div><strong>{pendencia.obra.name||pendencia.obra.id}</strong>
          <p>Falta: {causaPendencia(pendencia)}</p></div>
          {acoesPendencia(pendencia)}
        </li>)}</ul>
      </TaskDisclosure>}

      {curva.linhas.length>0&&<>
      {/* KPIs rápidos */}
      <div className="mrc-kpi-strip mrc-kpi-strip--summary" role="group" aria-label="Resumo da curva" aria-describedby="supr-escopo">{[["Compra atrasada",totalAtrasado,"curva","atrasado"],["Comprar em até 7 dias",totalUrgente,"curva","urgente"],["Preços a pesquisar",curva.alertasPesquisa.length,"alertas",""],["Economia possível",fmtCompact(economiaPotencial),"precos",economiaPotencial>0?"economia":""]]
        .map(([rotulo,valor,area,status])=><div key={rotulo} className="mrc-kpi-strip__item" data-tone={status==="atrasado"&&valor?"danger":undefined}><Button variant="quiet" className="mrc-kpi__action" onClick={()=>abrirLista(area,status)}><span className="mrc-kpi__label">{rotulo}</span><strong className="mrc-kpi__value">{valor}</strong><small className="mrc-kpi__detail">Ver lista</small></Button></div>)}</div>

      {/* Abas */}
      <WorkspaceNavigation label="Áreas de Curva e preços" active={aba} onChange={setAba} items={[{id:"curva",label:"Curva de necessidade"},{id:"precos",label:"Comparação de preços"},{id:"alertas",label:"Preços a pesquisar"}]}/>

      {/* filtros comuns */}
      <FilterBar label="Filtros dos materiais" layout="grid">
        <Inp label="Buscar material" value={busca} onChange={setBusca} placeholder="Nome ou código"/>
        <Sel label="Obra" value={obraFiltro} onChange={setObraId} options={[{v:"",l:"Todas as obras"},...[...new Set(curvaTodas.linhas.flatMap(l=>l.obraIds))].map(id=>({v:id,l:nomeObra(id)}))]}/>
        <Sel label="Classe" value={filtroClasse} onChange={setFiltroClasse} options={[{v:"todas",l:"Todas as classes"},{v:"A",l:"Classe A"},{v:"B",l:"Classe B"},{v:"C",l:"Classe C"}]}/>
        <Sel label="Situação da compra" value={situacao} onChange={setSituacao} options={[{v:"",l:"Todas"},...Object.entries(STAT).map(([v,s])=>({v,l:s.label})),{v:"economia",l:"Abaixo da base"}]}/>
      </FilterBar>
      <p style={legenda}>Classe A: materiais que somam 80% do valor. B: os 15% seguintes. C: os demais.{urgentes.length>20&&" A mensagem de cotação leva 20 itens por vez; filtre por obra ou classe para cotar os demais."}</p>
      {filtrado&&!linhasFiltradas.length&&aba!=="alertas"&&<EmptyState title="Nenhum material neste filtro" action={botaoLimpar}/>}

      </>}

      {/* ---------- CURVA DE NECESSIDADE ---------- */}
      {aba==="curva" && linhasCurva.length>0 && <DataTable key={`${busca}|${filtroClasse}|${obraFiltro}|${situacao}`} rowKey="codigo" data={linhasCurva}
        columns={[
          {key:"descricao",header:"Material",hideable:false,render:l=><><b>{l.descricao}</b><div style={detalhe}>{l.fonte} {l.codigo}</div></>},
          {key:"classe",header:"Classe",hideable:false,render:l=><Badge>{l.classe}</Badge>},
          {key:"quantidade",header:"Quantidade",align:"end",sortable:false,hideable:false,render:l=>{const todas=obraFiltro?totalPorCodigo.get(l.codigo):null;return `${l.quantidade.toLocaleString("pt-BR")} ${l.unidade}${todas&&todas.obras.length>1?` · ${todas.quantidade.toLocaleString("pt-BR")} ${l.unidade} em todas as obras`:""}`;}},
          {key:"dataCompra",header:"Comprar até",hideable:false,render:l=>l.dataCompra?<><b>{fmtDateFull(l.dataCompra)}</b><div style={detalhe}>{l.diasAteComprar<0?`há ${contar(-l.diasAteComprar,"dia","dias")}`:l.diasAteComprar?`em ${contar(l.diasAteComprar,"dia","dias")}`:"hoje"}</div></>:"—"},
          {key:"statusCompra",header:"Situação",hideable:false,sortValue:l=>ordemStatus[l.statusCompra],render:l=><StatusBadge status={l.statusCompra} catalog={STAT}/>},
          {key:"obras",header:"Obras",hideable:false,render:l=>l.obras.join(", ")},
        ]}
        mobileConfig={{title:l=>l.descricao,subtitle:l=>`Classe ${l.classe} · ${l.fonte||""} ${l.codigo}`,status:l=><StatusBadge status={l.statusCompra} catalog={STAT}/>,primaryFields:["dataCompra","quantidade","obras"]}}/>}

      {/* ---------- COMPARAÇÃO DE PREÇOS ---------- */}
      {aba==="precos" && <div style={pilha}>
        {pagina.rows.map(l=>{
          const cot = l.melhorCotacao, maisBarato = l.economiaVsBase > 0, tom = {...forte,color:maisBarato||!l.economiaVsBase?"var(--arcd-text-primary)":"var(--arcd-danger-text)"};
          return <div key={l.codigo} style={caixa}>
            <div style={{minWidth:0}}>
              <Badge>Classe {l.classe}</Badge>{" "}<b style={forte}>{l.descricao}</b>
              <div style={detalhe}>{l.fonte} {l.codigo} · {l.unidade}</div>
            </div>
            <Btn size="sm" v="secondary" ariaLabel={`Registrar cotação de ${l.descricao}`} onClick={()=>novaCotacao(l)}><Ic n="plus"/> Registrar cotação</Btn>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,minmax(0,1fr))", gap:"var(--arcd-space-2)", width:"100%" }}>
              <div><p style={detalhe}>Base{l.fonte?` (${l.fonte})`:""}</p><p style={forte}>{fmt(l.precoBase)}</p></div>
              <div><p style={detalhe}>Menor cotação</p>{cot?<><p style={tom}>{fmt(cot.preco)}</p><p style={detalhe}>{cot.fornecedorNome} · {fmtDateFull(cot.data)}</p></>:<p style={legenda}>Sem cotação</p>}</div>
              <div><p style={detalhe}>Diferença</p>{cot?<><p style={tom}>{l.economiaVsBase?`${maisBarato?"−":"+"}${fmt(Math.abs(l.economiaVsBase))} (${Math.round(Math.abs(l.economiaPct))}%)`:"Mesmo preço"}</p>
                {maisBarato&&<p style={detalhe}>Economia de {fmt(l.economiaVsBase*l.quantidade)} {obraFiltro?"nesta obra":"no total"}</p>}</>:<p style={legenda}>—</p>}</div>
            </div>
            {historico(l)}
          </div>;
        })}
        {pagina.count>0&&<RecordListPagination pagination={pagina} label="materiais" singular="material"/>}
      </div>}

      {/* ---------- PESQUISA DE PREÇO (ALERTAS ABC) ---------- */}
      {aba==="alertas" && curva.linhas.length>0 && <div style={pilha}>
        <p style={legenda}>Refaça a pesquisa da classe A a cada 30 dias, da B a cada 60 e da C a cada 90. Estes materiais passaram do prazo.</p>
        {!pesquisasVencidas.length
          ? <EmptyState title="Nenhuma pesquisa vencida" description={filtrado?"Nenhum material deste filtro passou do prazo de pesquisa.":"Todos os materiais têm cotação dentro do prazo."} action={botaoLimpar}/>
          : <>{pagina.rows.map(l=><div key={l.codigo} style={caixa}>
            <div style={{minWidth:0}}>
              <Badge>Classe {l.classe}</Badge>{" "}<b style={forte}>{l.descricao}</b>
              <p style={detalhe}>{l.ultimaPesquisa?`Última pesquisa há ${contar(l.diasDesdePesquisa,"dia","dias")}, prazo de ${l.periodoPesquisa} dias`:"Nunca pesquisado"} · {l.fonte} {l.codigo}</p>
            </div>
            <Btn size="sm" v="secondary" ariaLabel={`Registrar cotação de ${l.descricao}`} onClick={()=>novaCotacao(l)}><Ic n="plus"/> Registrar cotação</Btn>
            {historico(l)}
          </div>)}
          <RecordListPagination pagination={pagina} label="materiais" singular="material"/></>}
      </div>}

      {/* Modal de cotação */}
      {cotModal && (
        <Modal title="Registrar cotação de preço" onClose={()=>setCotModal(null)}>
          <div style={pilha}>
            <div><p style={forte}>{cotModal.descricao}</p><p style={detalhe}>{cotModal.codigo} · {cotModal.unidade}</p></div>
            <Sel label="Fornecedor *" error={!cotModal.fornecedorId&&!cotModal.fornecedorNome.trim()&&cotModal.erros?.fornecedor||""} value={cotModal.fornecedorId} onChange={v=>setCotModal(f=>({...f,fornecedorId:v}))}
              options={[{v:"",l:"Escolher ou digitar abaixo"}, ...fornecedores.map(f=>({v:f.id,l:f.nome}))]}/>
            {!cotModal.fornecedorId && (
              <Inp label="Ou nome do fornecedor" value={cotModal.fornecedorNome} onChange={v=>setCotModal(f=>({...f,fornecedorNome:v}))} placeholder="Depósito X"/>
            )}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"var(--arcd-space-2)" }}>
              <Inp label="Preço unitário (R$) *" error={!(Number(cotModal.preco)>0)&&cotModal.erros?.preco||""} type="number" description={referenciaPreco(cotModal)} value={cotModal.preco} onChange={v=>setCotModal(f=>({...f,preco:v}))}/>
              <Inp label="Data" type="date" error={cotModal.erros&&erroDataCotacao(cotModal.data)} value={cotModal.data} onChange={v=>setCotModal(f=>({...f,data:v}))}/>
            </div>
            <Inp label="Observação" value={cotModal.obs} onChange={v=>setCotModal(f=>({...f,obs:v}))} placeholder="Prazo de entrega, condição..."/>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"var(--arcd-space-2)" }}>
              <Btn full v="secondary" onClick={()=>setCotModal(null)}>Cancelar</Btn>
              <Btn full loading={!!enviando&&"Salvando…"} onClick={()=>enviar("cotacao",()=>salvarCotacao(cotModal))}><Ic n="check"/> Salvar cotação</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
