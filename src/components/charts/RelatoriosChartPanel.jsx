// Extraído de src/LegacyApp.jsx (26/08/2026, Onda 4 do raio-X, item 12)
// para virar seu próprio chunk lazy - ver LazyRelatoriosChartPanel no
// ponto de uso em features/relatorios/RelatoriosView.jsx.
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArcdChartTooltip, ChartPanel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { compactNumber, fmt } from "../../legacy/format.js";

const primarySeries = "var(--arcd-chart-1)";
const secondarySeries = "var(--arcd-chart-3)";
const absenceSeries = "var(--arcd-danger-text)";

// Sem nenhum valor no modo escolhido, o gráfico vira uma frase (REGRAS-UX-UI §5.3, VG-9):
// eixos vazios e "Selecione uma barra" sem barra confundiam.
export const relatorioSemDados = (byObra, chartMode) => !byObra.some(r => chartMode === "custos" ? Number(r.custo) || Number(r.custoTotal) : Number(r.presentes) || Number(r.faltas));

export default function RelatoriosChartPanel({ byObra, chartMode, setChartMode, highlightObra, setHighlightObra, period = "" }) {
  const vazio = relatorioSemDados(byObra, chartMode);
  // Sem benefício lançado, as duas séries teriam a mesma altura: fica só uma.
  // Com poucas obras o valor cabe em cima da barra, sem precisar passar o ponteiro.
  const rotulo = byObra.length<=6?{position:"top",formatter:compactNumber,fill:C.muted,fontSize:"var(--arcd-type-caption)"}:false;
  const comBeneficio = byObra.some(r => Number(r.custo) !== Number(r.custoTotal));
  return (
    <ChartPanel eyebrow="Comparativo por obra" title={chartMode==="custos"?"Custo de mão de obra por obra":"Presença e disciplina operacional"} subtitle={vazio?(chartMode==="custos"?`Nenhum custo de mão de obra lançado${period?` em ${period}`:""} nas obras escolhidas.`:`Nenhuma presença ou falta registrada${period?` em ${period}`:""} nas obras escolhidas.`):byObra.length>1?"Selecione uma barra para destacar a obra no detalhamento.":undefined} height={vazio?null:270} legend={vazio?[]:chartMode==="custos"?[{label:"Mão de obra",color:primarySeries},...(comBeneficio?[{label:"Total com benefícios",color:secondarySeries}]:[])]:[{label:"Presenças",color:primarySeries},{label:"Faltas",color:absenceSeries}]} action={<div style={{display:"flex",gap:"var(--arcd-space-half)",padding:"var(--arcd-space-half)",background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-box-radius)"}}>{[["custos","Custos"],["ponto","Ponto"]].map(([v,l])=><button key={v} type="button" aria-pressed={chartMode===v} onClick={()=>setChartMode(v)} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",border:0,borderRadius:"var(--arcd-radius-control)",background:chartMode===v?"var(--arcd-surface-muted)":"transparent",color:chartMode===v?"var(--arcd-text-primary)":"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer"}}>{l}</button>)}</div>}>
      {!vazio&&<ResponsiveContainer width="100%" height="100%">
        <BarChart data={byObra} margin={{top:20}} barGap={4} barCategoryGap="28%" onClick={s=>s?.activePayload?.[0]?.payload?.id&&setHighlightObra(s.activePayload[0].payload.id)}>
          <CartesianGrid stroke={C.line} strokeDasharray="3 5" vertical={false}/>
          <XAxis dataKey="name" tickFormatter={nome=>nome.length>30?`${nome.slice(0,29).trimEnd()}…`:nome} height={48} interval={byObra.length>6?"preserveEnd":0} stroke={C.cinza} tick={{fill:C.muted,fontSize:"var(--arcd-type-caption)",width:80}} axisLine={false} tickLine={false}/>
          <YAxis stroke={C.cinza} tick={{fill:C.muted,fontSize:"var(--arcd-type-caption)"}} axisLine={false} tickLine={false} allowDecimals={chartMode==="custos"} tickFormatter={compactNumber}/>
          <Tooltip cursor={{fill:`${C.yellow}0A`}} content={<ArcdChartTooltip formatter={chartMode==="custos"?v=>fmt(v):v=>v}/>} />
          {chartMode==="custos"?<><Bar label={rotulo} dataKey="custo" name="Mão de obra" fill={primarySeries} radius={[5,5,1,1]}>{byObra.map(r=><Cell key={r.id} fillOpacity={!highlightObra||highlightObra===r.id?1:.22}/>)}</Bar>{comBeneficio&&<Bar label={rotulo} dataKey="custoTotal" name="Total com benefícios" fill={secondarySeries} radius={[5,5,1,1]}>{byObra.map(r=><Cell key={r.id} fillOpacity={!highlightObra||highlightObra===r.id?1:.22}/>)}</Bar>}</>:<><Bar label={rotulo} dataKey="presentes" name="Presenças" fill={primarySeries} radius={[5,5,1,1]}>{byObra.map(r=><Cell key={r.id} fillOpacity={!highlightObra||highlightObra===r.id?1:.22}/>)}</Bar><Bar label={rotulo} dataKey="faltas" name="Faltas" fill={absenceSeries} radius={[5,5,1,1]}>{byObra.map(r=><Cell key={r.id} fillOpacity={!highlightObra||highlightObra===r.id?1:.22}/>)}</Bar></>}
        </BarChart>
      </ResponsiveContainer>}
    </ChartPanel>
  );
}
