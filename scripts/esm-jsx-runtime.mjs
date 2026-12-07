import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const adapterId = '\0marcell-esm-jsx-runtime';

export function esmJsxRuntime() {
  let adapter;

  return {
    name: 'marcell-esm-jsx-runtime',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      if (!config.isProduction) return;

      const runtime = require.resolve('react/jsx-runtime');
      const productionFile = join(dirname(runtime), 'cjs', 'react-jsx-runtime.production.min.js');
      const sharedFactory = existsSync(productionFile) &&
        /\bexports\.jsx=(\w+);exports\.jsxs=\1;/.test(readFileSync(productionFile, 'utf8'));

      // As referências ESM permitem chamadas diretas antes do minificador.
      // Preserve a instância do React e as funções do runtime instalado.
      adapter = `import runtime from ${JSON.stringify(runtime.replaceAll('\\', '/'))};\n` +
        (sharedFactory
          ? 'const {Fragment, jsx} = runtime;\nexport {Fragment, jsx, jsx as jsxs};'
          : 'const {Fragment, jsx, jsxs} = runtime;\nexport {Fragment, jsx, jsxs};');
    },
    resolveId(id) {
      if (adapter && id === 'react/jsx-runtime') return adapterId;
    },
    load(id) {
      if (id === adapterId) return adapter;
    },
  };
}
