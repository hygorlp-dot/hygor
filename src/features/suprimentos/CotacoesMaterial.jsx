import { useMemo, useState } from "react";
import { Button } from "../../design-system/primitives/Button.jsx";
import { Btn, Ic, Inp, MiniKpi, Modal, PageHero, Sel, TabRow } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { fmt, fmtCompact, fmtDate, today, uid } from "../../legacy/format.js";
import { contar } from "../../design-system/copy.js";
import { EmptyState } from "../../design-system/patterns/FeedbackState.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { ModalCotacaoWhatsApp } from "../../domains/compras/LegacySupport.jsx";
import { getPlanningBudget } from "../../domains/orcamentos/calculations.js";
import { orcamentoDaObra, somaDias } from "../../domains/planejamento/legacy-engine.js";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";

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

// Nomeado CotacoesMaterial (não mais "Suprimentos") para não colidir com o
// grupo de menu "Suprimentos" (que já agrupa Compras+Estoque) nem com o
// motor de marcos/curva ABC em src/domains/suprimentos - três coisas
// diferentes que disputavam o mesmo nome (raio-X de 25/08/2026).
export function CotacoesMaterial({ data, update, showToast, onTab, currentUser }) {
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

  // Uma obra pendente e curva vazia: a causa sobe para o vazio, sem repetir a lista abaixo.
  const unicaPendencia=curva.linhas.length===0&&curva.pendencias.length===1?curva.pendencias[0]:null;
  // Frase única: a primeira parte em maiúscula, as seguintes em minúscula, separadas por ";".
  const causaPendencia=({orcamento,planejamento,podePlanejar})=>[orcamento,planejamento,!podePlanejar&&"prepare o orçamento para começar o planejamento"].filter(Boolean)
    .map((parte,i)=>i?parte.charAt(0).toLocaleLowerCase("pt-BR")+parte.slice(1):parte.charAt(0).toLocaleUpperCase("pt-BR")+parte.slice(1)).join("; ");
  const acoesPendencia=({obra,orcamento,planejamento,podePlanejar})=>{
    const abrirOrc=orcamento&&navigate&&podeAcessarAba(currentUser,"orc"),abrirPlan=planejamento&&podePlanejar&&navigate&&podeAcessarAba(currentUser,"plan");
    if(!abrirOrc&&!abrirPlan)return null;
    return <div className="flex flex-wrap gap-2">
      {abrirOrc&&<Button variant="secondary" onClick={()=>navigate("orc",{obraId:obra.id},{action:"review-supply-origin"})}>Abrir Orçamento</Button>}
      {abrirPlan&&<Button variant="secondary" onClick={()=>navigate("plan",{obraId:obra.id})}>Abrir Planejamento</Button>}
    </div>;
  };

  return (
    <div className="anim" style={{ display:"flex", flexDirection:"column", gap:"var(--arcd-space-3)" }}>
      <PageHero
        eyebrow="Compras"
        title="Curva de compra e preços"
        description={`${contar(curva.linhas.length,"material","materiais")} na carteira de obras · ${curva.alertasPesquisa.length} a pesquisar`}
        actions={itensUrgentes.length>0&&<Btn size="sm" v="secondary" onClick={()=>setCotWppS(true)}><Ic n="cart"/> Cotar urgentes ({itensUrgentes.length})</Btn>}
      />
      {cotWppS&&<ModalCotacaoWhatsApp titulo={`Cotação · ${contar(itensUrgentes.length,"item urgente","itens urgentes")} da carteira`}
        itens={itensUrgentes} fornecedores={fornecedores} pedidos={data.pedidos} materiais={data.materiais} data={data}
        onClose={()=>setCotWppS(false)}/>}

      {/* A causa vem no próprio vazio: com uma obra pendente, o vazio diz o que falta e leva à tela certa. */}
      {curva.linhas.length===0&&<EmptyState title="Nenhum material na curva"
        description={unicaPendencia?`${unicaPendencia.obra.name||unicaPendencia.obra.id}: ${causaPendencia(unicaPendencia)}. A curva cruza o orçamento (o que comprar) com o planejamento (quando comprar).`
          :curva.pendencias.length?`${contar(new Set(curva.pendencias.map(p=>p.obra.id)).size,"obra precisa","obras precisam")} de orçamento ou planejamento. Veja abaixo o que falta em cada uma.`
          :"Cadastre uma obra com orçamento e planejamento para montar a curva."}
        action={unicaPendencia&&acoesPendencia(unicaPendencia)}/>}
      {curva.pendencias.length>0&&!unicaPendencia&&<TaskDisclosure summary="Vínculos do orçamento e planejamento por obra" defaultOpen={curva.linhas.length===0}>
        <ul className="grid gap-3">{curva.pendencias.map(pendencia=><li key={`${pendencia.obra.id}-${pendencia.planejamento}`}>
          <strong>{pendencia.obra.name||pendencia.obra.id}</strong>
          <p>{causaPendencia(pendencia)}</p>
          {acoesPendencia(pendencia)}
        </li>)}</ul>
      </TaskDisclosure>}

      {curva.linhas.length>0&&<>
      {/* KPIs rápidos */}
      <div style={{ display:"grid", gridTemplateColumns:formGrid(2), gap:"var(--arcd-space-2)" }}>
        <MiniKpi label="Comprar já (atrasado)" value={totalAtrasado} cor={totalAtrasado?C.red:C.muted}/>
        <MiniKpi label="Comprar em breve" value={totalUrgente} cor={totalUrgente?C.orange:C.muted}/>
        <MiniKpi label="A pesquisar preço" value={curva.alertasPesquisa.length} cor={curva.alertasPesquisa.length?C.orange:C.muted}/>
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
              {["Material","Classe","Qtd","Comprar até","Situação","Obras"].map((h,i)=>(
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
                  <Btn size="sm" v="secondary" onClick={()=>setCotModal({ codigo:l.codigo, descricao:l.descricao, unidade:l.unidade, fornecedorId:"", fornecedorNome:"", preco:"", data:today(), obs:"" })}>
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
                          <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600 }}> ({Math.round(Math.abs(l.economiaPct))}%)</span>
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
