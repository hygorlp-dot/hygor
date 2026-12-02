import DreDistribuicaoCustosChart from "./DreDistribuicaoCustosChart.jsx";

const dre = {
  totalCustos: 15737.43,
  costCompositionCents: {
    labor: 540000,
    company: 737743,
    maintenance: 20000,
    otherWork: 276000,
  },
};

export default { title: "Gráficos/DreDistribuicaoCustosChart", component: DreDistribuicaoCustosChart, tags: ["autodocs"], args: { dre } };
export const Default = {};
