import { DataTable } from "../../design-system/data/DataTable.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { fmt, pct1 } from "../../legacy/format.js";

export default function DreWorkPortfolio({ works, onOpenWork, period }) {
  const rows=works.filter(row=>row.obra?.id&&Number.isFinite(row.lucroBruto))
    .map(row=>({...row,id:row.obra.id,workName:row.obra.name||"Obra sem nome"}))
    .sort((a,b)=>a.lucroBruto-b.lucroBruto||a.workName.localeCompare(b.workName,"pt-BR"));
  const columns=[
    {key:"workName",header:"Obra",sortable:false,hideable:false,render:row=><RecordAction
      aria-label={`Abrir DRE de ${row.workName}`} onClick={()=>onOpenWork(row.id)}>{row.workName}</RecordAction>},
    {key:"lucroBruto",header:"Lucro bruto",align:"end",sortable:false,hideable:false,render:row=>
      <strong className={row.lucroBruto<0?"text-[var(--arcd-danger-text)]":undefined}>{fmt(row.lucroBruto)}</strong>},
    {key:"totalCustos",header:"Custos",align:"end",sortable:false,hideable:false,render:row=>fmt(row.totalCustos)},
    {key:"aReceber",header:"A receber",align:"end",sortable:false,hideable:false,render:row=>fmt(row.aReceber)},
    {key:"physicalProgress",header:"Avanço físico atual",align:"end",sortable:false,hideable:false,
      render:row=>Number.isFinite(row.physicalProgress)?pct1(row.physicalProgress):"Sem medição"},
  ];
  return <section className="mrc-box" aria-label="Resultado por obra">
    <header className="mrc-box__header">
      <div><h3>Resultado por obra</h3><p>{period} · Do menor ao maior lucro bruto. O avanço físico reflete a posição atual da obra.</p></div>
    </header>
    <DataTable data={rows} columns={columns} pagination={{pageSize:6}} emptyMessage="Nenhuma obra com resultado disponível."/>
  </section>;
}
