import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const adapterId = '\0marcell-esm-react';
const identifier = /^[A-Za-z_$][\w$]*$/;

// O React é publicado em CommonJS. Sem este adaptador, cada `useState(...)` do
// aplicativo sai no pacote como `(0, react.useState)(...)`; com ele, as telas
// de `src` chamam a mesma função por referência direta. A instância do React é
// a mesma: o adaptador só reexporta o que o módulo instalado já expõe.
export function reactAdapterSource(entry, names) {
  return `import React from ${JSON.stringify(entry.replaceAll('\\', '/'))};\n` +
    'export default React;\n' +
    `export const {${names.join(',')}} = React;`;
}

export const reactExportNames = exports => Object.keys(exports)
  .filter(name => identifier.test(name) && name !== 'default' && !name.startsWith('__'));

// Bibliotecas de node_modules continuam com a importação original.
export const usesReactAdapter = (id, importer) => id === 'react' && Boolean(importer) &&
  importer !== adapterId && !importer.replaceAll('\\', '/').includes('/node_modules/') &&
  /\/src\//.test(importer.replaceAll('\\', '/'));

export function esmReact() {
  let adapter;

  return {
    name: 'marcell-esm-react',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      if (!config.isProduction) return;

      const entry = require.resolve('react');
      const production = ['react.production.min.js', 'react.production.js']
        .map(file => join(dirname(entry), 'cjs', file)).find(existsSync);
      // Os nomes vêm do React instalado, na versão de produção que vai ao pacote.
      adapter = reactAdapterSource(entry, reactExportNames(require(production || entry)));
    },
    resolveId(id, importer) {
      if (adapter && usesReactAdapter(id, importer)) return adapterId;
    },
    load(id) {
      if (id === adapterId) return adapter;
    },
  };
}
