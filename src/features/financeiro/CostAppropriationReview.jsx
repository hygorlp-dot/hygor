import {useMemo,useRef,useState} from 'react';
import {Button} from '../../components/ui/button.jsx';
import {Input} from '../../components/ui/input.jsx';
import {SelectControl} from '../../design-system/primitives/Select.jsx';
import {contar} from '../../design-system/copy.js';
import {fmtDateFull} from '../../legacy/format.js';
import {HelpButton} from '../help/HelpButton.jsx';
import {useHelpTopic} from '../help/HelpContext.jsx';
import {buildFinancialLedger,selectDRE} from '../../domains/financeiro/ledger.js';
import {financialEntry} from '../../domains/financeiro/workspace.js';
import {COST_CONTROL_COMMAND} from '../../domains/financeiro/cost-control.js';
import {COST_APPROPRIATION_SOURCES,costAppropriationTargets,costAppropriationTotals,readCostAppropriation} from '../../domains/financeiro/cost-appropriation.js';

const money=cents=>(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function DistributionHelpTopic(){useHelpTopic('fin','fin_apropriacao',10);return null;}

function Distribution({entry,budget,dispatchCommand,currentUser,onOpen,onEdit,visible}){
 const targets=useMemo(()=>costAppropriationTargets(budget),[budget]);
 const current=readCostAppropriation(entry.record,entry,budget);
 const [baseVersion,setBaseVersion]=useState(Number(entry.record.version||0));
 const [baseAmount,setBaseAmount]=useState(entry.amountCents);
 const startingRows=()=>{
  if(current)return current.parts.map(p=>({target:JSON.stringify([p.itemId?'item':'stage',p.itemId||p.stageId]),value:String(p.amountCents/100)}));
  const allocation=entry.record.rateios?.find(r=>String(r.id)===entry.sourceSubId&&r.obraId===entry.obraId);
  const id=allocation?.etapaId||entry.record.etapaId||entry.record.orcNivel1Id;
  const target=targets.find(t=>!t.itemId&&t.stageId===id);
  return target?[{target:target.key,value:String(entry.amountCents/100)}]:[];
 };
 const [rows,setRows]=useState(startingRows);
 const [note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const attempt=useRef(null),pending=useRef(false);
 const [opened,setOpened]=useState(false);
 const amounts=rows.map(r=>Math.round(Number(r.value)*100));
 const total=amounts.reduce((s,n)=>s+n,0),remaining=baseAmount-total;
 const valid=rows.every((r,i)=>targets.some(t=>t.key===r.target)&&r.value!==''&&/^\d+(?:\.\d{1,2})?$/.test(r.value)&&Number.isSafeInteger(amounts[i])&&amounts[i]>0)&&new Set(rows.map(r=>r.target)).size===rows.length&&Number.isSafeInteger(total)&&remaining>=0;
 const stale=baseVersion!==Number(entry.record.version||0)||baseAmount!==entry.amountCents;
 const canEdit=['admin','financeiro'].includes(currentUser?.role)&&(!currentUser?.obraId||currentUser.obraId===entry.obraId);
 const setRow=(index,patch)=>setRows(previous=>previous.map((r,i)=>i===index?{...r,...patch}:r));
 const reload=()=>{setBaseVersion(Number(entry.record.version||0));setBaseAmount(entry.amountCents);setRows(startingRows());attempt.current=null;setError('');setMessage('Origem recarregada. Confira os destinos e os valores.');};
 const save=async e=>{
  e.preventDefault();if(pending.current||!canEdit||!valid||stale||note.trim().length<5)return;
  const allocations=rows.map((r,i)=>{const target=targets.find(t=>t.key===r.target);return {stageId:target.stageId,itemId:target.itemId,amountCents:amounts[i]};});
  const command={type:COST_CONTROL_COMMAND.COST_ALLOCATION_SAVED,expectedVersion:baseVersion,payload:{obraId:entry.obraId,budgetId:budget.id,sourceType:entry.sourceType,sourceId:entry.sourceId,sourceSubId:entry.sourceSubId||'',sourceAmountCents:baseAmount,allocations,note:note.trim()}};
  const signature=JSON.stringify(command);if(attempt.current?.signature!==signature)attempt.current={signature,key:`cost-distribution-${crypto.randomUUID()}`};
  const idempotencyKey=attempt.current.key;pending.current=true;setBusy(true);setError('');setMessage('');
  try{const result=await dispatchCommand(()=>({...command,idempotencyKey,actorId:currentUser.id,actorName:currentUser.nome}));
   if(!result?.ok)throw Error(result?.reason||result?.error||'A distribuição não foi confirmada. Seus valores foram mantidos.');
   const record=(result.data?.[COST_APPROPRIATION_SOURCES[entry.sourceType]]||[]).find(r=>r.id===entry.sourceId);
   if(record)setBaseVersion(Number(record.version||0));
   setNote('');attempt.current=null;setMessage(`Distribuição confirmada. ${money(result.summary?.unassignedCents??remaining)} permanece sem apropriação. O custo reconhecido e os pagamentos não foram alterados.`);
  }catch(cause){setError(cause.message);}finally{pending.current=false;setBusy(false);}
 };
 return <details name={`cost-distribution-${entry.obraId}`} onToggle={e=>setOpened(e.currentTarget.open)}>
  {opened&&visible&&<DistributionHelpTopic/>}
  <summary>{entry.description} · {money(entry.amountCents)}</summary>
  <p>{entry.obra} · {entry.date?fmtDateFull(entry.date):entry.competence?.split('-').reverse().join('/')||'Data não informada'} · {entry.counterparty||'Contraparte não informada'}</p>
  <Button variant="outline" disabled={busy} onClick={()=>onOpen({title:'Conferir origem da distribuição',context:'Distribuir o custo não altera a nota, o pagamento ou o DRE da obra.',items:[entry],totalCents:entry.amountCents})}>Ver origem e documentos</Button>
  {current?.issues.map((issue,i)=><p role="status" key={i}>{issue}</p>)}
  {stale&&<p role="alert">A origem mudou durante a conferência. Seus valores foram mantidos; confira a origem antes de recarregar e preencher novamente.</p>}
  {!canEdit&&<p>Somente administrador ou financeiro com acesso à obra pode confirmar esta distribuição.</p>}
  <form onSubmit={save} onChange={onEdit}>
   <fieldset disabled={busy||!canEdit}>
    <legend>Distribuição por etapa ou serviço</legend>
    {rows.map((row,index)=><div className="cost-control__coverage" key={index}>
     <label>Destino {index+1}<SelectControl required value={row.target} onChange={e=>setRow(index,{target:e.target.value})}><option value="">Escolha o destino após conferir</option>{targets.map(t=><option key={t.key} value={t.key}>{t.itemId?'Serviço: ':'Etapa: '}{t.label}</option>)}</SelectControl></label>
     {row.target&&<p>Destino escolhido: {targets.find(t=>t.key===row.target)?.label||'Destino indisponível; escolha novamente.'}</p>}
     <label>Valor do destino {index+1} (R$)<Input required type="number" min="0.01" step="0.01" inputMode="decimal" value={row.value} onChange={e=>setRow(index,{value:e.target.value})}/></label>
     <div><Button type="button" variant="outline" onClick={()=>{onEdit();setRows(previous=>previous.filter((_,i)=>i!==index));}}>Retirar destino {index+1} da distribuição</Button></div>
    </div>)}
    <Button type="button" variant="outline" disabled={rows.length>=100||!targets.length} onClick={()=>{onEdit();setRows(previous=>[...previous,{target:'',value:''}]);}}>Adicionar destino</Button>
    <dl className="cost-control__basis"><div><dt>Custo de origem</dt><dd>{money(baseAmount)}</dd></div><div><dt>Distribuído</dt><dd>{Number.isFinite(total)?money(total):'Confira os valores'}</dd></div><div><dt>Saldo sem apropriação</dt><dd>{Number.isFinite(remaining)?money(remaining):'Confira os valores'}</dd></div></dl>
    {!valid&&<p role="status">Escolha destinos sem repetição e valores positivos, com até duas casas decimais. A soma não pode superar o custo de origem.</p>}
    <p>Sem destinos, todo o custo fica sem apropriação após confirmar.</p>
    <label>Justificativa da distribuição<Input required minLength={5} maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/></label>
    {note.trim().length<5&&<p>Informe uma justificativa com pelo menos cinco caracteres para confirmar.</p>}
    <div className="cost-control__actions"><Button type="submit" disabled={!valid||stale||note.trim().length<5}>{busy?'Confirmando…':'Confirmar distribuição'}</Button>{stale&&<Button type="button" variant="outline" onClick={reload}>Recarregar origem e descartar edição</Button>}</div>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
   </fieldset>
  </form>
 </details>;
}

export default function CostAppropriationReview({data,report,work,asOf,dispatchCommand,currentUser,onOpen}){
 const [query,setQuery]=useState(''),[page,setPage]=useState(0);
 const [edited,setEdited]=useState(()=>new Set());
 const entries=useMemo(()=>selectDRE(buildFinancialLedger(data),{obraId:work.id,endDate:asOf.slice(0,7)}).events.filter(e=>e.effect==='cost'&&COST_APPROPRIATION_SOURCES[e.sourceType]).map(e=>financialEntry(data,e)).filter(e=>e.record),[data,work.id,asOf]);
 const filtered=entries.filter(e=>`${e.description} ${e.counterparty} ${e.documentNumber||''}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')));
 const currentPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/10)-1));
 const visible=new Set(filtered.slice(currentPage*10,currentPage*10+10).map(e=>e.id));
 const totals=useMemo(()=>costAppropriationTotals(report.budget,report.rows||[]),[report.budget,report.rows]);
 return <section aria-label={`Distribuição de custos de ${work.name}`}>
  <h3>Distribuir custos por destino</h3>
  <HelpButton pageId="fin_apropriacao" allowedTabs={['fin']} label="Ajuda da distribuição de custos"/>
  <label>Buscar custo para distribuir<Input value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
  <p>{contar(filtered.length,'custo disponível','custos disponíveis')} neste recorte.</p>
  {!report.budget?<p>Confira o orçamento de controle da obra antes de distribuir custos.</p>:entries.filter(e=>visible.has(e.id)||edited.has(e.id)).map(e=><div key={`${e.id}:${report.budget.id}`} hidden={!visible.has(e.id)}><Distribution entry={e} budget={report.budget} dispatchCommand={dispatchCommand} currentUser={currentUser} onOpen={onOpen} visible={visible.has(e.id)} onEdit={()=>setEdited(previous=>previous.has(e.id)?previous:new Set([...previous,e.id]))}/></div>)}
  {!filtered.length&&<p>Nenhum custo reconhecido dessas origens neste recorte.</p>}
  {filtered.length>10&&<div className="cost-control__actions"><Button variant="outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Anteriores</Button><span>Página {currentPage+1} de {Math.ceil(filtered.length/10)}</span><Button variant="outline" disabled={(currentPage+1)*10>=filtered.length} onClick={()=>setPage(currentPage+1)}>Próximos</Button></div>}
  {report.budget&&report.totals&&<details>
   <summary>Consultar incorrido por etapa e serviço</summary>
   <p>Os subtotais das etapas já incluem seus serviços e subetapas.</p>
   <div className="scroll-x work-stage-costs"><table className="arcd-data-table__table cash-forecast-table">
    <thead><tr><th>Destino</th><th data-align="end">Incorrido</th></tr></thead>
    <tbody>{totals.map(t=><tr key={t.key}><th scope="row">{t.label}</th><td data-align="end" data-label="Incorrido">{money(t.cents)}</td></tr>)}
     <tr><th scope="row">Sem apropriação</th><td data-align="end" data-label="Incorrido">{money(report.rows.find(r=>r.id==='unassigned').incurred)}</td></tr>
    </tbody><tfoot><tr><th scope="row">Total da obra</th><td data-align="end" data-label="Incorrido">{money(report.totals.incurred)}</td></tr></tfoot>
   </table></div>
  </details>}
 </section>;
}
