import { useEffect, useId, useRef, useState } from "react";
import { confirmar } from "../../design-system/confirmacao.js";
import { contar } from "../../design-system/copy.js";
import { Btn, Ic, Inp, Modal, Sel } from "../../legacy/ui.jsx";
import { C, TYPO } from "../../legacy/palette.js";
import { fmtDate, fmtDateFull, today, uid } from "../../legacy/format.js";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import "./calendario-empresa.css";

const TIPO_EVENTO_EMPRESA={
  aniversario:{l:"Aniversário",c:C.purple}, reuniao:{l:"Reunião",c:C.blue},
  feriado:{l:"Feriado",c:C.orange}, outro:{l:"Outro",c:C.muted},
};

// Calendário compartilhado, visível para toda a empresa independente do
// papel do usuário (aniversários, reuniões gerais, feriados, avisos). Não usa
// o motor de comandos: é um cadastro leve, sem impacto financeiro ou de
// auditoria, salvo pelo caminho simples de seção (como leads/clientes).
export function CalendarioEmpresa({data,update,showToast,currentUser}){
  const {isDesktop}=useBreakpoint();
  const [mesOffset,setMesOffset]=useState(0);
  const [diaSelecionado,setDiaSelecionado]=useState("");
  const [eventoForm,setEventoForm]=useState(null);
  const eventSaveLock=useRef(false);
  const [salvando,setSalvando]=useState(false);
  const eventos=data.eventosEmpresa||[];
  // Sem evento futuro, o calendário fica recolhido numa linha (VG-4): a grade vazia ocupava ~420 px.
  // A regra é derivada dos eventos a cada render (um evento salvo ou sincronizado abre a grade);
  // a escolha da pessoa em "Ver o mês"/"Recolher o mês" prevalece depois que ela usa o botão.
  const futuros=eventos.filter(e=>e.data>=today()).length;
  const [gradeEscolhida,setGradeEscolhida]=useState(/** @type {boolean|null} */ (null));
  const gradeAberta=gradeEscolhida??futuros>0;
  const gradeId=useId();
  const gradeRef=useRef(null);
  const focarGrade=useRef(false);
  useEffect(()=>{if(gradeAberta&&focarGrade.current){focarGrade.current=false;gradeRef.current?.focus();}},[gradeAberta]);
  const alternarGrade=()=>{focarGrade.current=!gradeAberta;setGradeEscolhida(!gradeAberta);};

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
    eventSaveLock.current=true;setSalvando(true);
    setEventoForm(previous=>previous?{...previous,id:registro.id}:previous);
    try{
    const result=await update({...data,eventosEmpresa:lista});
    if(result&&result.ok===false){showToast(result.reason||"Não foi possível salvar o evento.",result.deferred?"info":"error");return;}
    setEventoForm(null);
    showToast(f.id?"Evento atualizado.":"Evento cadastrado.");
    }finally{eventSaveLock.current=false;setSalvando(false);}
  };

  const excluirEvento=async evento=>{
    if(!await confirmar({title:`Excluir o evento ${evento.titulo}?`,description:`${fmtDateFull(evento.data)}. Ele sai do calendário de toda a empresa.`,confirmLabel:"Excluir evento",tone:"danger"}))return;
    const result=await update(atual=>({...atual,eventosEmpresa:(atual.eventosEmpresa||[]).filter(e=>e.id!==evento.id)}));
    if(result&&result.ok===false){showToast(result.reason||"Não foi possível excluir o evento.",result.deferred?"info":"error");return;}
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

  return <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",boxShadow:"none",padding:"var(--arcd-box-padding)"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"var(--arcd-space-3)",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
      <h3 style={TYPO.h3}>Calendário da empresa</h3>
      <span className="calendario-empresa__acoes">
        <Btn v="quiet" size="sm" onClick={alternarGrade} aria-expanded={gradeAberta} aria-controls={gradeId}>{gradeAberta?"Recolher o mês":"Ver o mês"}</Btn>
        <Btn v="secondary" size="sm" onClick={()=>setEventoForm({id:"",titulo:"",data:diaSelecionado||today(),tipo:"outro",descricao:""})}><Ic n="plus"/> Novo evento</Btn>
      </span>
    </div>
    {!gradeAberta&&<p className="calendario-empresa__vazio">{futuros?`${contar(futuros,"evento futuro","eventos futuros")}. Use Ver o mês para abrir a grade.`:"Nenhum evento futuro. Cadastre aniversários, reuniões e feriados em Novo evento."}</p>}
    {gradeAberta&&<div id={gradeId} ref={gradeRef} tabIndex={-1} role="group" aria-label={`Calendário de ${calRef.toLocaleDateString("pt-BR",{month:"long",year:"numeric"})}`} className="calendario-empresa__grade" style={{display:"grid",gridTemplateColumns:isDesktop?"minmax(0,1fr) 220px":"1fr",gap:"var(--arcd-space-4)"}}>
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
    </div>}
    {eventoForm&&<Modal title={eventoForm.id?"Editar evento":"Novo evento"} onClose={()=>setEventoForm(null)}>
      <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
        <Inp label="Título *" value={eventoForm.titulo} onChange={v=>setEventoForm(f=>({...f,titulo:v}))}/>
        <Inp label="Data *" type="date" value={eventoForm.data} onChange={v=>setEventoForm(f=>({...f,data:v}))}/>
        <Sel label="Tipo" value={eventoForm.tipo} onChange={v=>setEventoForm(f=>({...f,tipo:v}))} options={Object.entries(TIPO_EVENTO_EMPRESA).map(([v,o])=>({v,l:o.l}))}/>
        <Inp label="Descrição" value={eventoForm.descricao} onChange={v=>setEventoForm(f=>({...f,descricao:v}))}/>
        <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
          <Btn v="ghost" full onClick={()=>setEventoForm(null)}>Cancelar</Btn>
          <Btn full loading={salvando&&"Salvando…"} onClick={salvarEvento}><Ic n="check"/> Salvar</Btn>
        </div>
      </div>
    </Modal>}
  </div>;
}
