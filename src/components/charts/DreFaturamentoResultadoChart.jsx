import { useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArcdChartTooltip, ChartPanel } from "../../legacy/ui.jsx";
import { compactNumber, fmt } from "../../legacy/format.js";
import { Select } from "../../design-system/primitives/Select.jsx";
import { DataTable } from "../../design-system/data/DataTable.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";

const modes = {
  competence:{
    title:"Evolução do resultado",
    description:"Faturamento, custos e lucro por competência.",
    series:[
      {key:"faturamento",label:"Faturamento apurado",color:"var(--arcd-chart-1)"},
      {key:"totalCustos",label:"Custos",color:"var(--arcd-chart-2)"},
      {key:"lucroBruto",label:"Lucro bruto",color:"var(--arcd-chart-3)"},
    ],
  },
  cash:{
    title:"Fluxo de caixa por mês",
    description:"Entradas, saídas e saldo do mês, pela data da movimentação.",
    series:[
      {key:"entradasCaixa",label:"Entradas de caixa",color:"var(--arcd-chart-1)"},
      {key:"saidasCaixa",label:"Saídas de caixa",color:"var(--arcd-chart-2)"},
      {key:"saldoCaixa",label:"Saldo do mês",color:"var(--arcd-chart-3)"},
    ],
  },
};
const options=[{value:"competence",label:"Competência"},{value:"cash",label:"Caixa"}];
const amount = value => Number.isFinite(value)?fmt(value):"—";

export default function DreFaturamentoResultadoChart({ hist, comparisonScope="consolidado" }) {
  const [mode,setMode]=useState("competence");
  const {title,description,series}=modes[mode];
  const [first,second,result]=series;
  const rentalNote=mode==="competence"&&comparisonScope==="consolidado"
    ? " O faturamento do consolidado inclui valores apurados dos contratos de locação." : "";
  const columns=[{key:"mes",header:"Mês",sortable:false,hideable:false},
    ...series.map(item=>({key:item.key,header:item.label,align:"end",sortable:false,hideable:false,
      render:row=>amount(row[item.key])}))];
  const hasData=hist.some(row=>series.some(item=>Number.isFinite(row[item.key])&&row[item.key]!==0));
  return (
    <div className="grid min-w-0 gap-2">
      <ChartPanel title={title} subtitle={`${description}${rentalNote} Seis meses civis até ${hist.at(-1)?.mes||"o mês selecionado"}.`}
        height={hasData?245:"auto"}
        action={<Select label="Leitura do gráfico" options={options} value={mode} onChange={event=>setMode(event.target.value)}/>}
        legend={hasData?series:[]}>
        {hasData?<ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={hist} margin={{left:4,right:12,bottom:4,top:8}} accessibilityLayer barGap={4} maxBarSize={26}>
            <CartesianGrid stroke="var(--arcd-border-subtle)" strokeDasharray="3 5" vertical={false}/>
            <XAxis dataKey="mes" axisLine={false} tickLine={false} tick={{fill:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-caption)"}}/>
            <YAxis width={55} axisLine={false} tickLine={false} tick={{fill:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-caption)"}} tickFormatter={compactNumber}/>
            <ReferenceLine y={0} stroke="var(--arcd-border-strong)"/>
            <Tooltip content={<ArcdChartTooltip formatter={amount}/>}/>
            {[first,second].map(item=><Bar key={item.key} dataKey={item.key} name={item.label} fill={item.color} radius={[4,4,0,0]} isAnimationActive={false}/>)}
            <Line dataKey={result.key} name={result.label} stroke={result.color} strokeWidth={2} dot={{r:3}} isAnimationActive={false}/>
          </ComposedChart>
        </ResponsiveContainer>:<p role="status">Sem valores nesta leitura do período.</p>}
      </ChartPanel>
      {hist.length>0&&<TaskDisclosure summary="Ver valores mês a mês">
        <DataTable data={hist} columns={columns} rowKey="mes" pagination={{pageSize:6}}/>
      </TaskDisclosure>}
    </div>
  );
}
