import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { esmReact, reactExportNames, usesReactAdapter } from './esm-react.mjs';

const require = createRequire(import.meta.url);
const React = require('react');

const pluginFor = isProduction => {
  const plugin = esmReact();
  plugin.configResolved({ isProduction });
  return plugin;
};

describe('adaptador ESM do React', () => {
  it('só vale para o código do aplicativo em src', () => {
    expect(usesReactAdapter('react', 'C:\\dev\\app\\src\\features\\x\\Tela.jsx')).toBe(true);
    expect(usesReactAdapter('react', '/app/src/index.js')).toBe(true);
    expect(usesReactAdapter('react', '/app/node_modules/react-dom/index.js')).toBe(false);
    expect(usesReactAdapter('react', '/app/node_modules/pkg/src/index.js')).toBe(false);
    expect(usesReactAdapter('react/jsx-runtime', '/app/src/index.js')).toBe(false);
    expect(usesReactAdapter('react-dom', '/app/src/index.js')).toBe(false);
    expect(usesReactAdapter('react', undefined)).toBe(false);
  });

  it('reexporta todos os nomes públicos do React instalado, sem os internos', () => {
    const names = reactExportNames(React);
    for (const name of ['useState', 'useEffect', 'useMemo', 'useRef', 'lazy', 'Suspense', 'Fragment', 'createContext']) expect(names).toContain(name);
    expect(names.some(name => name.startsWith('__'))).toBe(false);
    expect(names).not.toContain('default');
  });

  it('em produção entrega um módulo que aponta para o mesmo React', () => {
    const plugin = pluginFor(true);
    const id = plugin.resolveId('react', '/app/src/index.js');
    expect(id).toBeTruthy();
    expect(plugin.resolveId('react', id)).toBeUndefined();
    const source = plugin.load(id);
    expect(source).toContain('export default React;');
    const exported = source.match(/export const \{([^}]+)\} = React;/)[1].split(',');
    expect(exported).toEqual(reactExportNames(React));
    expect(source.match(/import React from "([^"]+)"/)[1]).toBe(require.resolve('react').replaceAll('\\', '/'));
  });

  it('fora da produção não troca a importação', () => {
    const plugin = pluginFor(false);
    expect(plugin.resolveId('react', '/app/src/index.js')).toBeUndefined();
  });
});
