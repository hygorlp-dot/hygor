// Linhas do demonstrativo do DRE por obra e do consolidado, numa fonte só para
// a tela, o PDF e o Excel. As linhas de receita somam o faturamento e as de
// custo somam o total de custos: o que aparece no relatório fecha com o total.
//
// Locação de equipamentos (decisão do responsável em 24/12/2026): no
// consolidado, a receita da frota aparece em linha própria quando é recebida;
// o custo da locação fica na obra que usou o equipamento, inclusive quando o
// equipamento é da própria empresa (não há eliminação interna).

const numero = value => Number(value || 0);
const temValor = value => Math.abs(numero(value)) > 0.004;

export const isConsolidatedStatement = dre => dre?.faturamentoObras !== undefined;

export const dreRevenueLines = dre => {
  if (!isConsolidatedStatement(dre)) {
    return [{ key:"faturamento", label:"Faturamento emitido (medições)", value:numero(dre?.faturamento) }];
  }
  return [
    { key:"faturamentoObras", label:"Faturamento das obras (medições)", value:numero(dre.faturamentoObras), always:true },
    { key:"equipReceita", label:"Locação de equipamentos recebida", value:numero(dre.equipReceita) },
    { key:"receitaCorporativa", label:"Outras receitas da empresa", value:numero(dre.receitaCorporativa) },
  ].filter(line => line.always || temValor(line.value));
};

export const dreCostLines = dre => {
  const consolidado = isConsolidatedStatement(dre);
  const transfer = numero(dre?.transferCost);
  const lines = [
    { key:"laborCost", label:"(-) Mão de obra própria", value:numero(dre?.laborCost ?? dre?.moData?.laborCost), always:true },
    { key:"benefitCost", label:"(-) Benefícios (VT/VR)", value:numero(dre?.benefitCost ?? dre?.moData?.benefitCost), always:true },
    { key:"tercCost", label:consolidado ? "(-) Terceirizados (obras)" : "(-) Terceirizados", value:numero(dre?.tercCost), always:true },
    { key:"comprasCost", label:"(-) Materiais reconhecidos por nota fiscal", value:numero(dre?.comprasCost) },
    // Transferência líquida entre obras: positivo é custo recebido, negativo reduz o custo.
    { key:"transferCost", label:transfer >= 0 ? "(-) Material recebido de outra obra" : "(+) Material enviado a outra obra",
      value:transfer, display:Math.abs(transfer) },
    { key:"rescTotal", label:"(-) Rescisões", value:numero(dre?.rescTotal), always:true },
    { key:"equipCost", label:consolidado ? "(-) Locação de equipamentos nas obras" : "(-) Locação de equipamentos",
      value:numero(consolidado ? dre?.equipCostObras : dre?.equipCost) },
    ...(consolidado ? [
      { key:"equipRepasseTerceiros", label:"(-) Repasse a donos de equipamentos de terceiros", value:numero(dre.equipRepasseTerceiros) },
      { key:"equipManutencao", label:"(-) Manutenção de equipamentos", value:numero(dre.equipManutencao) },
    ] : []),
    { key:"caixaObraCost", label:"(-) Despesas do caixa da obra sem nota", value:numero(dre?.caixaObraCost) },
    { key:"outrasTotal", label:"(-) Outras despesas", value:numero(dre?.outrasTotal), always:true },
    ...(consolidado ? [
      { key:"custosCorporativos", label:"(-) Despesas da empresa", value:numero(dre.custosCorporativos) },
    ] : []),
  ].filter(line => line.always || temValor(line.value))
    .map(line => ({ ...line, display:line.display ?? line.value }));
  // Salvaguarda: custo reconhecido no razão que não tem linha própria (ou
  // categoria contada em duas linhas) aparece como diferença explícita, para
  // o demonstrativo nunca esconder valor nem deixar de fechar com o total.
  if (dre?.totalCustos !== undefined) {
    const residual = Math.round((numero(dre.totalCustos) - lines.reduce((total, line) => total + line.value, 0)) * 100) / 100;
    if (temValor(residual)) lines.push({ key:"semLinha", label:"(-) Outros custos sem linha própria (confira as origens)", value:residual, display:residual });
  }
  return lines;
};

// Referências que não entram na soma (só informam a origem do desembolso).
export const dreReferenceLines = dre => {
  const tercEmpresa = numero(dre?.tercEmpresaObra ?? dre?.tercEmpresaObras);
  return temValor(tercEmpresa)
    ? [{ key:"tercEmpresa", label:"Terceirizados pagos pela empresa no período (referência, não entra na soma)", value:tercEmpresa }]
    : [];
};

// Grupos da distribuição de custos (gráfico do consolidado).
const COST_GROUPS = [
  { id:"mao_obra", name:"MO Própria", keys:["laborCost"] },
  { id:"beneficios", name:"Benefícios", keys:["benefitCost"] },
  { id:"terceiros", name:"Terceiros", keys:["tercCost"] },
  { id:"materiais", name:"Materiais", keys:["comprasCost", "transferCost"] },
  { id:"equipamentos", name:"Equipamentos", keys:["equipCost", "equipRepasseTerceiros", "equipManutencao"] },
  { id:"rescisoes", name:"Rescisões", keys:["rescTotal"] },
  { id:"outras", name:"Outras despesas", keys:["outrasTotal", "caixaObraCost", "custosCorporativos", "semLinha"] },
];

export const dreCostGroups = dre => {
  const lines = dreCostLines(dre);
  return COST_GROUPS.map(group => ({
    id:group.id, name:group.name,
    value:lines.filter(line => group.keys.includes(line.key)).reduce((total, line) => total + line.value, 0),
  }));
};
