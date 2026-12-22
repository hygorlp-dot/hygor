// @vitest-environment node
import { createRequire } from 'node:module';
import { rolldown } from 'rolldown';
import { expect, it } from 'vitest';
import { sharedChartHelpers } from './shared-chart-helpers.mjs';
import { operationalChartScales } from './operational-chart-scales.mjs';
import { assertOperationalChartComponents, operationalChartComponents } from './operational-chart-components.mjs';

it('permite apenas os componentes de gráficos usados pelo ERP', () => {
  expect(() => assertOperationalChartComponents(
    `import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";`,
    'View.jsx',
  )).not.toThrow();
});

it('bloqueia componentes de gráficos excluídos do bundle sem revisão do adaptador', () => {
  for (const name of ['Area', 'Brush', 'DefaultLegendContent', 'ErrorBar', 'Legend', 'Scatter', 'PolarAngleAxis', 'PolarRadiusAxis', 'ReferenceArea', 'ReferenceDot', 'ZAxis', 'AreaChart', 'RadarChart']) {
    expect(() => assertOperationalChartComponents(
      `import { ${name} } from "recharts";`,
      'View.jsx',
    )).toThrow('revisão');
  }
});

it('preserva o SVG de LineChart, BarChart, PieChart e ComposedChart (Bar + Line) e remove os módulos não usados', async () => {
  const require = createRequire(import.meta.url);
  const rechartsEntry = JSON.stringify(require.resolve('recharts/es6/index.js').replaceAll('\\', '/'));
  const entry = `import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from ${rechartsEntry};
const data = [
  { mes: 'Janeiro', receita: 120, custo: 80, resultado: 40 },
  { mes: 'Fevereiro', receita: 0, custo: 35, resultado: -35 },
  { mes: 'Março', receita: 145, custo: 90, resultado: 55 },
];
export function render() {
  return [
    h(LineChart, { width: 600, height: 360, data }, h(XAxis, { dataKey: 'mes' }), h(YAxis), h(CartesianGrid), h(ReferenceLine, { y: 0 }), h(Tooltip), h(Line, { dataKey: 'receita', isAnimationActive: false })),
    h(BarChart, { width: 600, height: 360, data }, h(XAxis, { dataKey: 'mes' }), h(YAxis), h(Tooltip), h(Bar, { dataKey: 'custo', isAnimationActive: false }, data.map((_, index) => h(Cell, { key: index, fill: '#123456' })))),
    h(PieChart, { width: 600, height: 360 }, h(Tooltip), h(Pie, { data, dataKey: 'custo', nameKey: 'mes', isAnimationActive: false, label: true })),
    h(ComposedChart, { width: 600, height: 360, data }, h(XAxis, { dataKey: 'mes' }), h(YAxis), h(Tooltip), h(Bar, { dataKey: 'receita', isAnimationActive: false }), h(Bar, { dataKey: 'custo', isAnimationActive: false }), h(Line, { dataKey: 'resultado', isAnimationActive: false })),
    typeof ResponsiveContainer,
  ].map(item => typeof item === 'string' ? item : renderToStaticMarkup(item));
}`;

  const compile = async trimmed => {
    const bundle = await rolldown({
      input: 'charts-entry',
      platform: 'node',
      external: ['react', 'react-dom', 'react-dom/server'],
      plugins: [
        { name: 'chart-fixture', resolveId: id => id === 'charts-entry' ? id : null, load: id => id === 'charts-entry' ? entry : null },
        sharedChartHelpers(),
        operationalChartScales(),
        ...(trimmed ? [operationalChartComponents()] : []),
      ],
    });
    try {
      const { output } = await bundle.generate({ format: 'cjs' });
      const code = output.find(item => item.type === 'chunk').code;
      const mod = { exports: {} };
      new Function('module', 'exports', 'require', code)(mod, mod.exports, require);
      return { rendered: mod.exports.render(), size: code.length };
    } finally {
      await bundle.close();
    }
  };

  const baseline = await compile(false);
  const trimmed = await compile(true);
  expect(trimmed.rendered).toEqual(baseline.rendered);
  for (const svg of trimmed.rendered.slice(0, 4)) {
    expect(svg).toContain('<svg');
    expect(svg).toContain('<path');
  }
  expect(trimmed.size).toBeLessThan(baseline.size);
}, 30000);
