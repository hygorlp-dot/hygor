import { parseSync } from 'rolldown/utils';

const UNUSED_IMPORTS = new Set([
  'Area',
  'AreaChart',
  'Brush',
  'ErrorBar',
  'Funnel',
  'FunnelChart',
  'PolarAngleAxis',
  'PolarRadiusAxis',
  'Radar',
  'RadarChart',
  'RadialBar',
  'RadialBarChart',
  'Scatter',
  'ScatterChart',
]);

const STUB_COMPONENTS = [
  {
    suffix: '/node_modules/recharts/es6/cartesian/Area.js',
    exportName: 'Area',
    extra: 'Area.defaultProps = {};',
  },
  {
    suffix: '/node_modules/recharts/es6/cartesian/Scatter.js',
    exportName: 'Scatter',
    extra: 'Scatter.defaultProps = {};',
  },
  {
    suffix: '/node_modules/recharts/es6/cartesian/Brush.js',
    exportName: 'Brush',
    extra: 'Brush.defaultProps = {};',
  },
  {
    suffix: '/node_modules/recharts/es6/cartesian/ErrorBar.js',
    exportName: 'ErrorBar',
    extra: 'ErrorBar.defaultProps = {};',
  },
  {
    suffix: '/node_modules/recharts/es6/polar/PolarAngleAxis.js',
    exportName: 'PolarAngleAxis',
    extra: [
      'PolarAngleAxis.axisType = "angleAxis";',
      'PolarAngleAxis.defaultProps = { type: "category", angleAxisId: 0, scale: "auto", cx: 0, cy: 0, orientation: "outer", axisLine: true, tickLine: true, tickSize: 8, tick: true, hide: false, allowDuplicatedCategory: true };',
    ].join('\n'),
  },
  {
    suffix: '/node_modules/recharts/es6/polar/PolarRadiusAxis.js',
    exportName: 'PolarRadiusAxis',
    extra: [
      'PolarRadiusAxis.axisType = "radiusAxis";',
      'PolarRadiusAxis.defaultProps = { type: "number", radiusAxisId: 0, cx: 0, cy: 0, angle: 0, orientation: "right", stroke: "#ccc", axisLine: true, tick: true, tickCount: 5, allowDataOverflow: false, scale: "auto", allowDuplicatedCategory: true };',
    ].join('\n'),
  },
];

function stubCode({ exportName, extra }) {
  return [
    `function ${exportName}() { throw new Error("Este componente de gráfico (${exportName}) exige revisão do adaptador de gráficos do ERP."); }`,
    `${exportName}.displayName = ${JSON.stringify(exportName)};`,
    extra,
    `export { ${exportName} };`,
  ].join('\n');
}

export function assertOperationalChartComponents(source, file) {
  if (!source.includes('recharts') && !source.includes('LazyRecharts')) return;
  const lang = file.endsWith('.tsx') ? 'tsx' : file.endsWith('.ts') ? 'ts' : file.endsWith('.jsx') ? 'jsx' : 'js';
  const ast = parseSync(file, source, { lang });
  if (ast.errors.length) throw Error(`Não foi possível conferir componentes de gráficos: ${file}`);
  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration') continue;
    const target = String(node.source.value);
    if (target !== 'recharts' && !target.includes('LazyRecharts')) continue;
    for (const specifier of node.specifiers) {
      const imported = specifier.imported?.name;
      if (imported && UNUSED_IMPORTS.has(imported)) {
        throw Error(`Componente de gráfico ${imported} exige revisão do adaptador de gráficos do ERP: ${file}`);
      }
    }
  }
}

// Recharts acopla Brush, ErrorBar, Area, Scatter e eixos polares dentro de
// ComposedChart, PieChart, Bar, Line e ChartUtils mesmo quando não são usados.
// Substituímos esses módulos internos por stubs que preservam displayName e
// metadados estáticos exigidos pelo PieChart, travando qualquer uso novo no build.
export function operationalChartComponents() {
  const stubs = new Map();
  return {
    name: 'operational-chart-components',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      stubs.clear();
    },
    transform(source, id) {
      const normalized = id.replaceAll('\\', '/');
      if (normalized.includes('/src/') && /\.[jt]sx?$/.test(normalized) && !normalized.includes('.test.')) {
        assertOperationalChartComponents(source, id);
      }
    },
    async resolveId(source, importer) {
      if (!importer?.replaceAll('\\', '/').includes('/node_modules/recharts/es6/')) return;
      if (!/Brush|ErrorBar|Area|Scatter|PolarAngleAxis|PolarRadiusAxis/.test(source)) return;
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      const normalized = resolved?.id?.replaceAll('\\', '/');
      if (!normalized) return;
      const spec = STUB_COMPONENTS.find(item => normalized.endsWith(item.suffix));
      if (!spec) return;
      const key = '\0operational-chart-component:' + spec.exportName;
      stubs.set(key, spec);
      return key;
    },
    load(id) {
      const spec = stubs.get(id);
      if (spec) return stubCode(spec);
    },
  };
}
