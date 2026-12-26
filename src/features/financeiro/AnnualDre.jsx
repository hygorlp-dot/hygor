import { contar } from "../../design-system/copy.js";
import { confirmar } from "../../design-system/confirmacao.js";
import {RecordAction} from '../../design-system/primitives/RecordAction.jsx';
import {Input as StandardInput} from '../../components/ui/input.jsx';
import {Button as StandardButton} from '../../components/ui/button.jsx';
import {ChoiceControl} from '../../design-system/primitives/ChoiceControl.jsx';
import {Select} from '../../design-system/primitives/Select.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { consultarDreAnual, salvarLayoutDreAnual } from "../../api.js";
import { ANNUAL_GROUPS, ANNUAL_SOURCES, buildAnnualStatement } from "../../domains/dre/annual-statement.js";
import DreMemorial from "./DreMemorial.jsx";
import DreBankAuditSummary from "./DreBankAuditSummary.jsx";
import "./annual-dre.css";

const MONTHS=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const monthName=new Intl.DateTimeFormat("pt-BR",{month:"long",timeZone:"UTC"});
const money=value=>(value/100).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const percentage=value=>value==null?"—":`${value.toLocaleString("pt-BR",{maximumFractionDigits:1})}%`;

export default function AnnualDre({update,onOpenWork,onOpenBank,mirror=false,currentUser}){
  const [year,setYear]=useState(new Date().getFullYear());
  const [month,setMonth]=useState(()=>new Date().getMonth());
  const [report,setReport]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState("");
  const [draft,setDraft]=useState(null),[selected,setSelected]=useState(""),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const [hideZero,setHideZero]=useState(true),[detail,setDetail]=useState(null);
  const dialog=useRef(null),request=useRef(0),saving=useRef(false);
  const includeBankAudit=mirror||Boolean(onOpenBank);
  const load=useCallback(async()=>{
    const token=++request.current;setLoading(true);setError("");setReport(null);
    try{
      const result=await consultarDreAnual(year,includeBankAudit);
      if(token!==request.current)return;
      if(!result.ok)throw new Error(result.error||"Não foi possível consultar o DRE anual.");
      setReport(result);
    }catch(cause){if(token===request.current)setError(cause.message);}
    finally{if(token===request.current)setLoading(false);}
  },[year,includeBankAudit]);
  useEffect(()=>{load();return()=>{request.current+=1;};},[load]);
  useEffect(()=>{if((draft||detail)&&!dialog.current?.open)dialog.current?.showModal();},[draft,detail]);
  const matrix=useMemo(()=>report?buildAnnualStatement(report.months,report.layout):[],[report]);
  const edited=draft?.find(row=>row.id===selected);
  const patch=changes=>setDraft(rows=>rows.map(row=>row.id===selected?{...row,...changes}:row));
  const close=async()=>{
    if(saving.current)return;
    // O <dialog> nativo cobre a pergunta: fecha enquanto ela está aberta e volta se a pessoa desistir.
    dialog.current?.close();
    if(draft&&JSON.stringify(draft)!==JSON.stringify(report.layout.rows)&&!await confirmar({title:"Descartar os ajustes do DRE?",description:"Os nomes, a ordem e as fontes que você mudou não serão salvos.",confirmLabel:"Descartar",cancelLabel:"Continuar ajustando",tone:"danger"})){dialog.current?.showModal();return;}
    setDraft(null);setDetail(null);};
  const move=direction=>setDraft(rows=>{
    const peers=rows.filter(row=>row.group===edited.group),index=peers.findIndex(row=>row.id===selected),other=peers[index+direction];
    if(!other)return rows;
    const copy=rows.slice(),a=copy.findIndex(row=>row.id===selected),b=copy.findIndex(row=>row.id===other.id);
    [copy[a],copy[b]]=[copy[b],copy[a]];return copy;
  });
  const save=async()=>{
    if(saving.current)return;saving.current=true;setBusy(true);setError("");setStatus("Salvando…");
    try{
      const sync=await update({__aguardarFila:true});
      if(!sync?.ok)throw new Error("Conclua o salvamento pendente antes de ajustar o DRE.");
      const result=await salvarLayoutDreAnual({rows:draft,expectedVersion:report.layout.version});
      if(!result.ok)throw new Error(result.error||"Não foi possível salvar a estrutura.");
      await update({__adotarServidorPatch:true,sections:result.sections||{},updatedAt:result.updatedAt});
      setReport(current=>({...current,layout:result.layout}));
      dialog.current.close();setDraft(null);setStatus("Salvo");
    }catch(cause){setError(cause.message);setStatus("Falha ao salvar");}
    finally{saving.current=false;setBusy(false);}
  };
  const openEditor=()=>{setError("");setDraft(report.layout.rows.map(row=>({...row,sources:row.sources.slice()})));setSelected(report.layout.rows[0].id);};
  const exportCsv=()=>{
    const escape=value=>`"${String(value).replace(/"/g,'""')}"`;
    const safeLabel=value=>/^[\s]*[=+@-]/.test(value)?`'${value}`:value;
    const csv=[[`DRE anual ${year} · competência · valores em R$`,...MONTHS,"Total do ano"],...matrix.map(row=>[safeLabel(row.label),...(row.values||Array(12).fill(null)).map(value=>value==null?"":row.kind==="margin"?percentage(value):money(value)),row.total==null?"":row.kind==="margin"?percentage(row.total):money(row.total)])].map(row=>row.map(escape).join(";")).join("\r\n");
    const url=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8;"})),link=document.createElement("a");
    link.href=url;link.download=`DRE-${year}.csv`;link.click();URL.revokeObjectURL(url);
  };
  const net=matrix.find(row=>row.id==="netProfit"),revenue=matrix.find(row=>row.id==="netRevenue"),margin=matrix.find(row=>row.id==="netMargin");
  const columns=mirror?[month]:MONTHS.map((_,index)=>index);
  const visibleRows=mirror||!hideZero?matrix:matrix.filter(row=>row.kind!=="line"||row.values.some(value=>value!==0));
  const title=mirror?"Espelho do DRE":"DRE mês a mês";
  return <section className="annual-dre" data-mirror={mirror||undefined} aria-label={mirror?title:"DRE anual ajustável"}>
    <header className="annual-dre__header"><div><h2>{title}</h2><p>{mirror?"Valores por competência, com a estrutura do DRE da empresa. Abra uma linha para consultar sua composição.":"Obras, locações e despesas da empresa em uma visão anual. Valores em reais."}</p></div><div className="annual-dre__tools">
      <label>Ano<StandardInput type="number" min="2000" max="2100" value={year} disabled={!!draft} onChange={event=>setYear(event.target.value)}/></label>
      {mirror&&<Select label="Mês" value={month} onChange={event=>setMonth(Number(event.target.value))} options={MONTHS.map((_,index)=>({value:index,label:monthName.format(new Date(Date.UTC(2000,index,1)))}))}/>}
      <StandardButton variant="secondary" type="button" disabled={loading||!!draft} onClick={load}>Atualizar</StandardButton>
      {!mirror&&<><StandardButton variant="secondary" type="button" disabled={!report||loading} onClick={exportCsv}>Exportar CSV</StandardButton>
      <StandardButton variant="primary" type="button" className="annual-dre__primary" disabled={!report||loading} onClick={openEditor}>Ajustar linhas</StandardButton></>}
    </div></header>
    <div role="status" className="annual-dre__status">{loading?"Consultando os 12 meses…":status}</div>
    {error&&!draft&&<p role="alert" className="annual-dre__error">{error}</p>}
    {report&&<>
      {mirror&&<DreBankAuditSummary key={`${year}-${month}`} report={report} month={month} year={year} netResult={net.values[month]} currentUser={currentUser} onReopened={async result=>{
        try{await update?.({__adotarServidorPatch:true,sections:result.sections||{},updatedAt:result.updatedAt});}
        finally{await load();}
      }}/>}
      {!mirror&&<><div className="annual-dre__summary mrc-kpi-strip mrc-kpi-strip--summary"><div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Receita líquida no ano</span><strong className="mrc-kpi__value">R$ {money(revenue.total)}</strong></div><div className="mrc-kpi-strip__item" data-tone={net.total<0?"danger":undefined}><span className="mrc-kpi__label">Lucro líquido no ano</span><strong className="mrc-kpi__value">R$ {money(net.total)}</strong></div><div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Margem líquida anual</span><strong className="mrc-kpi__value">{percentage(margin.total)}</strong></div></div>
      <div className="annual-dre__table-tools"><label><ChoiceControl type="checkbox" checked={hideZero} onChange={event=>setHideZero(event.target.checked)}/> Ocultar linhas sem movimento</label><span>Clique em um valor para consultar lançamentos, obras e documentos.</span></div></>}
      {report.issues?.length>0&&<p className="annual-dre__error" role="alert">Há {contar(report.issues.length,"registro","registros")} com classificação pendente no razão. Confira a gestão financeira antes de concluir a análise.</p>}
      <div className="annual-dre__scroll mrc-box mrc-box--scroll" role="region" aria-label={mirror?"Linhas do DRE da competência":"Tabela mensal do DRE; role horizontalmente para consultar os meses"} tabIndex={0}>
        <table className="arcd-data-table__table" data-table-layout="fixed-matrix"><caption>DRE {year} · regime de competência · R$</caption><thead className="arcd-sticky-table-header-cells"><tr><th scope="col">Conta de resultado</th>{columns.map(index=><th key={index} scope="col">{MONTHS[index]}</th>)}{!mirror&&<th scope="col">Total do ano</th>}</tr></thead><tbody>
          {visibleRows.map(row=><tr key={row.id} className={`annual-dre__${row.kind}`}>
            <th scope="row">{row.label}</th>{row.kind==="group"?<td colSpan={mirror?1:13}/>:<>{columns.map(index=>{const value=row.values[index];return <td key={index} data-negative={value<0}>{row.kind==="line"?<RecordAction type="button" aria-label={`${row.label}, ${MONTHS[index]}: R$ ${money(value)}`} onClick={()=>setDetail({row,index})}>{value===0&&!mirror?"—":money(value)}</RecordAction>:row.kind==="margin"?percentage(value):money(value)}</td>;})}{!mirror&&<td data-negative={row.total<0}>{row.kind==="margin"?percentage(row.total):money(row.total)}</td>}</>}
          </tr>)}
        </tbody></table>
      </div><p className="annual-dre__note">{mirror?"A competência é o mês do reconhecimento no DRE. Pagamentos e recebimentos são consultados no extrato pela data bancária. Linhas calculadas, como provisões e arredondamentos, podem não ter movimento próprio.":"Os subtotais seguem o razão do DRE da empresa. Aportes e transferências não compõem receita. A margem anual usa o resultado e a receita do ano inteiro. Provisões seguem as alíquotas configuradas; valores futuros podem conter registros já programados."}</p>
    </>}
    <dialog ref={dialog} className="annual-dre__dialog" aria-labelledby="annual-dialog-title" onCancel={event=>{event.preventDefault();close();}}>
      {draft&&<><header><div><h3 id="annual-dialog-title">Ajustar estrutura do DRE</h3><p>Personalize nomes e ordem. Cada fonte pertence a uma única linha.</p></div><StandardButton variant="secondary" type="button" onClick={close} disabled={busy} aria-label="Fechar ajustes">×</StandardButton></header>
        {error&&<p role="alert" className="annual-dre__error">{error}</p>}
        <div className="annual-dre__editor"><nav aria-label="Linhas do DRE">{ANNUAL_GROUPS.map(group=><div key={group.id}><strong>{group.label}</strong>{draft.filter(row=>row.group===group.id).map(row=><StandardButton variant="secondary" type="button" key={row.id} aria-pressed={selected===row.id} onClick={()=>setSelected(row.id)} disabled={busy}>{row.label||"Sem nome"}</StandardButton>)}</div>)}</nav>
          {edited&&<fieldset disabled={busy}><legend>Editar linha</legend><label>Nome da linha<StandardInput maxLength={120} value={edited.label} onChange={event=>patch({label:event.target.value})}/></label><p>Grupo: <strong>{ANNUAL_GROUPS.find(group=>group.id===edited.group).label}</strong></p>
            <div className="annual-dre__tools"><StandardButton variant="secondary" type="button" onClick={()=>move(-1)}>Subir linha</StandardButton><StandardButton variant="secondary" type="button" onClick={()=>move(1)}>Descer linha</StandardButton><StandardButton variant="secondary" type="button" disabled={edited.sources.length>0||draft.length<=1} onClick={()=>{setDraft(rows=>rows.filter(row=>row.id!==selected));setSelected(draft.find(row=>row.id!==selected).id);}}>Excluir linha vazia</StandardButton></div>
            <h4>Dados que alimentam esta linha</h4><p>Marcar uma fonte transfere seu valor da linha indicada para esta. Os totais são preservados.</p>
            {ANNUAL_SOURCES.filter(item=>item.group===edited.group).map(item=>{const owner=draft.find(row=>row.sources.includes(item.id));return <label key={item.id} className="annual-dre__source"><ChoiceControl type="checkbox" checked={owner?.id===selected} onChange={()=>{if(owner?.id===selected)return;setDraft(rows=>rows.map(row=>({...row,sources:row.id===selected?[...row.sources,item.id]:row.sources.filter(id=>id!==item.id)})));}}/><span>{item.label}<small>{owner?.id===selected?"Nesta linha":`Transferir de: ${owner?.label}`}</small></span></label>;})}
            <p>Para retirar uma fonte, selecione outra linha deste grupo e transfira a fonte para ela.</p>
            <StandardButton variant="secondary" type="button" onClick={()=>{const row={id:`custom_${crypto.randomUUID()}`,label:"Nova linha",group:edited.group,sources:[]};setDraft(rows=>[...rows,row]);setSelected(row.id);}}>+ Adicionar linha neste grupo</StandardButton>
          </fieldset>}
        </div><footer><span role="status">{busy?"Salvando…":"A estrutura é compartilhada entre todos os anos."}</span><StandardButton variant="secondary" type="button" disabled={busy} onClick={close}>Cancelar</StandardButton><StandardButton variant="primary" type="button" disabled={busy} className="annual-dre__primary" onClick={save}>Salvar estrutura</StandardButton></footer></>}
      {detail&&<><header><h3 id="annual-dialog-title">{detail.row.label} · {MONTHS[detail.index]} / {year}</h3><StandardButton variant="secondary" type="button" onClick={close} aria-label="Fechar memorial">×</StandardButton></header><DreMemorial row={detail.row} month={report.months[detail.index]} bankTraces={includeBankAudit?report.bankAudit?.traces:undefined} onOpenBank={onOpenBank?id=>{close();onOpenBank(id);}:undefined} onOpenWork={onOpenWork?obraId=>{close();onOpenWork(obraId);}:undefined}/><p>Total: <strong>R$ {money(detail.row.values[detail.index])}</strong></p><footer><StandardButton variant="secondary" type="button" onClick={close}>Fechar</StandardButton></footer></>}
    </dialog>
  </section>;
}
