// Extraído de src/LegacyApp.jsx (26/08/2026, Onda 4 do raio-X, item 12)
// para virar seu próprio chunk lazy - ver LazyDreDistribuicaoCustosChart
// no ponto de uso em LegacyApp.jsx.
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ArcdChartTooltip, ChartPanel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { fmt } from "../../legacy/format.js";
import { dreCostGroups } from "../../domains/dre/statement-lines.js";

// Grupos do gráfico a partir das mesmas linhas do demonstrativo (tela, PDF e
// Excel), para o gráfico nunca esquecer um custo que entra no total.
const CORES = {
  mao_obra:C.orange, beneficios:C.muted, terceiros:C.purple, materiais:C.yellowD,
  equipamentos:C.blue, rescisoes:C.red, outras:C.yellow,
};

export default function DreDistribuicaoCustosChart({ dre }) {
  const dados = dreCostGroups(dre).map(grupo => ({ ...grupo, value:Math.round(grupo.value), fill:CORES[grupo.id] }))
    .filter(item => item.value > 0);
  const totalCustos = Number(dre?.totalCustos || 0);
  // Com um grupo só (ou nenhum), o anel inteiro não informa nada: diz em texto.
  // "Nenhum custo" só quando não há custo algum; custo líquido negativo de um
  // grupo (material enviado a outra obra) não some do texto.
  if (dados.length<2) return (
    <ChartPanel eyebrow="Composição" title="Distribuição de custos" subtitle="Participação de cada grupo no custo total do período.">
      <p className="dre-distribution-single">{dados.length===1
        ?`Todo o custo do período está em ${dados[0].name}: ${fmt(dados[0].value)}.`
        :Math.abs(totalCustos)>0.004?`Custo total do período: ${fmt(totalCustos)}.`:"Nenhum custo lançado no período."}</p>
    </ChartPanel>
  );
  return (
    <ChartPanel eyebrow="Composição" title="Distribuição de custos" subtitle="Participação de cada grupo no custo total do período." height={205}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={dados} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={2} isAnimationActive={false}>
            {dados.map(item=><Cell key={item.name} fill={item.fill} aria-label={`${item.name}: ${fmt(item.value)}`}/>)}
          </Pie>
          <Tooltip content={<ArcdChartTooltip formatter={v=>fmt(v)}/>}/>
        </PieChart>
      </ResponsiveContainer>
    </ChartPanel>
  );
}
