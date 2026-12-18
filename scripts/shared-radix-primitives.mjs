import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const primitives = {
  '@radix-ui/react-compose-refs': {
    sha256: 'b2d325c2cb3f942349c49a45c3dd61b343624c08ec9d3d44bdfaabd8639a78c2',
    imports: ['react'],
  },
  '@radix-ui/react-slot': {
    sha256: 'de9e52b78cdb8c5e5d5e79ccbe97ddbb44f875e17114c6db1ac48201a4527850',
    imports: ['react', '@radix-ui/react-compose-refs'],
  },
  '@radix-ui/react-primitive': {
    sha256: 'afc3f2101e8c1522cb29d1c8d234390237af5c0faacf589007e813d9499c7fc4',
    imports: ['react', 'react-dom', 'react/jsx-runtime', '@radix-ui/react-slot'],
  },
  '@radix-ui/primitive': {
    sha256: '76c2ee4c9e784f66766f1fa37ec6419387edaea9f4ec2f581472571a4f50c303',
    imports: [],
  },
  '@radix-ui/react-use-layout-effect': {
    sha256: '0536577f323396a80926162d987638f33b296386b62c6275b4373a2070a41c7d',
    imports: ['react'],
  },
  '@radix-ui/react-use-effect-event': {
    sha256: '20eff37b454e6a2e3833b2a936418d2cb1c21141fa1e0b71970e351decc3be2a',
    imports: ['react', '@radix-ui/react-use-layout-effect'],
  },
  '@radix-ui/react-use-callback-ref': {
    sha256: '968c0cbeba49151fb433ce3b1b45e27bc364614183d965ab664006ed3d6e1dce',
    imports: ['react', '@radix-ui/react-use-layout-effect'],
    owner: '@radix-ui/react-dismissable-layer',
  },
  '@radix-ui/react-presence': {
    sha256: '1707d09ce8f6c4829d23cd94291f6db131b83c7e7a00ccb5a4088defcd7b1f36',
    imports: ['react', '@radix-ui/react-use-layout-effect'],
  },
  '@radix-ui/react-context': {
    sha256: 'adacd67aa2bb5fc3e8304b7d64500e5d47e506560692731f1a9956a42e75ab9d',
    imports: ['react', 'react/jsx-runtime'],
  },
  '@radix-ui/react-id': {
    sha256: 'd763c4f45606a4d55b73ddbbae84fb3d37b714e2b3b7a1d478ac431657271c46',
    imports: ['react', '@radix-ui/react-use-layout-effect'],
  },
  '@radix-ui/react-use-controllable-state': {
    sha256: 'b6d63311993e2b9e788ae3ed8703c90b35493436a6c360520ba235509ee65e0e',
    imports: ['react', '@radix-ui/primitive/is-development', '@radix-ui/react-use-layout-effect', '@radix-ui/react-use-effect-event'],
  },
};

const isModule = (id, name) => id?.replaceAll('\\', '/').endsWith(`/node_modules/${name}/dist/index.mjs`);
const isNested = id => /\/node_modules\/@radix-ui\/[^/]+\/node_modules\//.test(id.replaceAll('\\', '/'));
const projectImporter = fileURLToPath(import.meta.url);

function fingerprint(id) {
  try {
    return createHash('sha256').update(readFileSync(id)).digest('hex');
  } catch {
    return null;
  }
}

async function equivalent(resolve, name, original, shared) {
  if (!original || !shared) return false;
  if (original === shared) return true;
  const contract = primitives[name];
  if (!contract || !isModule(original, name) || !isModule(shared, name)) return false;
  if (fingerprint(original) !== contract.sha256 || fingerprint(shared) !== contract.sha256) return false;

  for (const dependency of contract.imports) {
    const left = await resolve(dependency, original);
    const right = await resolve(dependency, shared);
    if (!await equivalent(resolve, dependency, left, right)) return false;
  }
  return true;
}

// Redireciona apenas cópias ESM aninhadas e conhecidas. Imports diretos da raiz
// e cópias com contrato diferente mantêm sua resolução original.
export function sharedRadixPrimitives() {
  return {
    name: 'shared-radix-primitives',
    apply: 'build',
    enforce: 'pre',
    async resolveId(name, importer) {
      if (!importer || !Object.hasOwn(primitives, name)) return;
      const resolve = async (source, owner) => (await this.resolve(source, owner, { skipSelf: true }))?.id;
      const original = await resolve(name, importer);
      if (!isModule(original, name) || !isNested(original)) return;
      const root = await resolve(name, projectImporter);
      if (await equivalent(resolve, name, original, root)) return root;
      const owner = await resolve(primitives[name].owner ?? '@radix-ui/react-popover', projectImporter);
      const shared = owner && await resolve(name, owner);
      if (original !== shared && await equivalent(resolve, name, original, shared)) return shared;
    },
  };
}
