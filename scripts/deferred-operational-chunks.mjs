import { fileURLToPath } from 'node:url';

const entrypoints = [
  '../src/index.js',
  '../src/LegacyApp.jsx',
  '../src/client-portal/app/ClientPortalApp.jsx',
  '../src/supplier-quote/SupplierQuotePage.jsx',
  '../src/supplier-acceptance/SupplierAcceptancePage.jsx',
].map(path=>fileURLToPath(new URL(path,import.meta.url)).replaceAll('\\','/'));

export function deferredOperationalChunks() {
  let protectedModules;
  let usable = true;
  return {
    test: /\/src\/(?:domains|features|components\/documents)\//,
    priority: 45,
    includeDependenciesRecursively: false,
    maxSize: 1_440_000,
    name(id, graph) {
      if (!protectedModules) {
        protectedModules = new Set();
        const pending = [...entrypoints];
        while (pending.length) {
          const current = pending.pop();
          if (protectedModules.has(current)) continue;
          protectedModules.add(current);
          const info = graph.getModuleInfo(current);
          if (!info && entrypoints.includes(current)) usable = false;
          pending.push(...(info?.importedIds ?? []));
        }
      }
      // Módulos usados na entrada mantêm seus grupos originais. Só os
      // exclusivamente deferidos compartilham o grupo de compressão.
      return usable && !protectedModules.has(id) ? 'operational-deferred' : null;
    },
  };
}
