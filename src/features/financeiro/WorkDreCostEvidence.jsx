import {useEffect,useState} from 'react';
import {consultarConferenciaCustosObra} from '../../api.js';
import {Button} from '../../components/ui/button.jsx';
import {DataTable} from '../../design-system/data/DataTable.jsx';
import {LoadingState} from '../../design-system/patterns/LoadingState.jsx';
import {TaskDisclosure} from '../../design-system/patterns/TaskDisclosure.jsx';
import {contar} from '../../design-system/copy.js';
import {financialDateLabel} from '../../domains/financeiro/dates.js';

const format=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const money=cents=>cents==null?'Sem evento':format.format(cents/100);
const difference=row=>(row.currentCents??0)-(row.closedCents??0);
const columns=[
 {key:'description',header:'Origem',hideable:false,render:row=><span className="block break-words">{row.description}<small className="block">{financialDateLabel(row.date)}</small></span>},
 {key:'stage',header:'Etapa na base atual',hideable:false,sortable:false,render:row=>row.stage?.label||'Sem evento atual'},
 {key:'closedCents',header:'Fechamento salvo',align:'end',hideable:false,render:row=>money(row.closedCents)},
 {key:'currentCents',header:'Razão atual',align:'end',hideable:false,render:row=>money(row.currentCents)},
 {key:'difference',header:'Diferença',align:'end',hideable:false,sortValue:difference,render:row=>money(difference(row))},
];

function CostEvidence({scope}){
 const [result,setResult]=useState(null);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;
  const failed=()=>{if(active)setResult({error:true});};
  consultarConferenciaCustosObra(scope).then(report=>{
   if(report.status!==200||report.obraId!==scope.obraId||!Array.isArray(report.rows)){failed();return;}
   if(active)setResult(report);
  },failed);
  return ()=>{active=false;};
 },[scope,attempt]);

 if(!result)return <LoadingState label="a conferência dos custos"/>;
 if(result.error)return <div role="status"><p>Conferência de custos indisponível.</p><Button variant="outline" onClick={()=>{setResult(null);setAttempt(value=>value+1);}}>Tentar novamente</Button></div>;

 const visibleColumns=result.hasFrozenEvidence?columns:columns.filter(column=>!['closedCents','difference'].includes(column.key));
 const differences=result.rows.filter(row=>row.closedCents!==row.currentCents).length;
 const pending=result.rows.filter(row=>row.stage?.pending).length;
 const date=financialDateLabel(String(result.closedAt||'').slice(0,10),'Data de fechamento indisponível');
 return <section className="grid gap-2" aria-label="Resultado da conferência de custos">
  {result.hasFrozenEvidence?<>
   <p>Fechamento salvo em {date} · {money(result.closedCents)}. Razão atual · {money(result.currentCents)}.</p>
   <p>{differences?`${contar(differences,'evento divergente','eventos divergentes')} entre as bases.`:'Os eventos conferem entre as bases.'}</p>
  </>:<p>{result.isClosed?`Competência fechada em ${date}. O histórico disponível não contém os eventos de custo para comparação.`:'Competência em aberto. A consulta apresenta o razão atual.'} Total no recorte {money(result.currentCents)}.</p>}
  {pending>0&&<p>{contar(pending,'evento com etapa a conferir','eventos com etapa a conferir')} no orçamento de controle atual.</p>}
  {!!result.issues?.length&&<TaskDisclosure summary={contar(result.issues.length,'pendência de origem ou rateio','pendências de origem ou rateio')}>
   <ul>{result.issues.map(issue=><li key={issue.id}><strong>{issue.label}</strong> · {issue.reason}</li>)}</ul>
  </TaskDisclosure>}
  <DataTable columns={visibleColumns} data={result.rows} emptyMessage="Nenhum custo de nota ou medição neste recorte."/>
 </section>;
}

export default function WorkDreCostEvidence({obraId,year,month,origin}){
 const [open,setOpen]=useState(false);
 const [scope]=useState(()=>({obraId,year,month,sourceType:origin?.type,sourceIds:origin?[...origin.ids]:undefined}));
 return <section className="work-dre-cost-evidence grid gap-2" aria-label="Conferência de notas e medições">
  <Button variant="outline" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>Conferir notas e medições com o fechamento</Button>
  {open&&<CostEvidence scope={scope}/>}
 </section>;
}
