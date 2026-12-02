// Extraído de src/LegacyApp.jsx (26/08/2026, Onda 4 do raio-X, item 12)
// para virar seu próprio chunk lazy - ver LazyDreDistribuicaoCustosChart
// no ponto de uso em LegacyApp.jsx.
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ArcdChartTooltip, ChartPanel } from "../../legacy/ui.jsx";
import { fmt } from "../../legacy/format.js";
import { toCents } from "../../domains/financeiro/facts.js";

const costGroups = [
  {key:"labor",name:"Mão de obra própria",fill:"var(--arcd-chart-3)"},
  {key:"benefits",name:"Benefícios",fill:"var(--arcd-chart-2)"},
  {key:"thirdParty",name:"Terceirizados",fill:"color-mix(in srgb, var(--arcd-info-text) 55%, var(--arcd-chart-3))"},
  {key:"severance",name:"Rescisões",fill:"var(--arcd-neutral-text)"},
  {key:"materials",name:"Materiais e notas fiscais",fill:"var(--arcd-border-strong)"},
  {key:"equipment",name:"Equipamentos das obras",fill:"var(--arcd-text-muted)"},
  {key:"otherWork",name:"Outros custos das obras",fill:"var(--arcd-info-border)"},
  {key:"company",name:"Despesas da empresa",fill:"var(--arcd-chart-1)"},
  {key:"maintenance",name:"Manutenção de equipamentos",fill:"var(--arcd-success-text)"},
  {key:"rentalOwners",name:"Repasses de locação",fill:"var(--arcd-warning-border)"},
];

export default function DreDistribuicaoCustosChart({ dre }) {
  const groups = costGroups.map(group=>({...group,cents:dre.costCompositionCents?.[group.key]??0}))
    .filter(group=>group.cents!==0)
    .sort((a,b)=>Math.abs(b.cents)-Math.abs(a.cents));
  const composed = dre.costCompositionCents && groups.reduce((sum,group)=>sum+group.cents,0)===toCents(dre.totalCustos);
  const signed = groups.some(group=>group.cents<0);
  const showPie = composed && groups.length>1 && !signed;
  const legend = composed ? groups.map(group=>({
    label:`${group.name} · ${fmt(group.cents/100)}`,
    color:group.fill,
  })) : [];
  const message = !composed ? "Composição de custos indisponível para este total." :
    !groups.length ? "Nenhum custo no período." :
    signed ? "Os valores da legenda incluem estornos." : "";
  return (
    <ChartPanel title="Distribuição de custos" subtitle={<>
      Total de custos do consolidado · {fmt(dre.totalCustos)}
      {message && <span role="status" className="block">{message}</span>}
    </>}
      height={showPie?205:"auto"} legend={legend}>
      {showPie ? <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={groups} dataKey="cents" nameKey="name" innerRadius={40} outerRadius={70} isAnimationActive={false}>
            {groups.map(item=><Cell key={item.key} fill={item.fill} aria-label={`${item.name}: ${fmt(item.cents/100)}`}/>)}
          </Pie>
          <Tooltip content={<ArcdChartTooltip formatter={v=>fmt(v/100)}/>}/>
        </PieChart>
      </ResponsiveContainer> : null}
    </ChartPanel>
  );
}
