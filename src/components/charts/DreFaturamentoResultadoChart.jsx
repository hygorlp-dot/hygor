// Extraído de src/LegacyApp.jsx (26/08/2026, Onda 4 do raio-X, item 12)
// para virar seu próprio chunk lazy - ver LazyDreFaturamentoResultadoChart
// no ponto de uso em LegacyApp.jsx.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArcdChartTooltip, ChartPanel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { compactNumber, fmt } from "../../legacy/format.js";

export default function DreFaturamentoResultadoChart({ hist }) {
  return (
    <ChartPanel eyebrow="Desempenho financeiro" title="Evolução de faturamento e resultado" subtitle="Comparativo móvel dos últimos seis meses." height={220} legend={[{label:"Faturamento",color:"var(--arcd-chart-1)",shape:"bar"},{label:"Recebido",color:"var(--arcd-chart-2)",shape:"bar"},{label:"Lucro bruto",color:"var(--arcd-chart-3)",shape:"bar"}]}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={hist} barSize={15} barGap={3}>
          <CartesianGrid stroke={C.line} strokeDasharray="3 5" vertical={false}/>
          <XAxis dataKey="mes" axisLine={false} tickLine={false} tick={{fill:C.muted,fontSize:"var(--arcd-type-caption)"}}/>
          <YAxis axisLine={false} tickLine={false} tick={{fill:C.muted,fontSize:"var(--arcd-type-caption)"}} tickFormatter={compactNumber}/>
          <Tooltip cursor={{fill:`${C.yellow}0A`}} content={<ArcdChartTooltip formatter={v=>fmt(v)}/>}/>
          <Bar dataKey="faturamento" name="Faturamento" className="arcd-serie-1" fill="var(--arcd-chart-1)" radius={[5,5,1,1]} isAnimationActive={false}/>
          <Bar dataKey="recebido" name="Recebido" className="arcd-serie-2" fill="var(--arcd-chart-2)" radius={[5,5,1,1]} isAnimationActive={false}/>
          <Bar dataKey="lucroBruto" name="Lucro bruto" className="arcd-serie-3" fill="var(--arcd-chart-3)" radius={[5,5,1,1]} isAnimationActive={false}/>
        </BarChart>
      </ResponsiveContainer>
    </ChartPanel>
  );
}
