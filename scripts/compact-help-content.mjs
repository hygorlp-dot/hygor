import assert from 'node:assert/strict';
import {constants, zstdCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {decompress} from 'fzstd';

function restoreManual(packed) {
  const [keys, rows, extraFields, ...sections] = packed;
  const guides = rows.map(row => Object.fromEntries(keys.map((key, index) => [key, row[index]])));
  for (const [index, extras] of extraFields) Object.assign(guides[index], extras);
  return [guides, ...sections];
}

// Compile the final manual after all topic extensions have run. The guide stays
// in the lazy Help chunk, works offline and counts toward the normal JS budget.
export function compactHelpContent() {
  return {
    name: 'compact-help-content',
    apply: 'build',
    async transform(source, id) {
      if (!id.replaceAll('\\', '/').endsWith('/src/features/help/help-content.js')) return;
      const manual = await import(pathToFileURL(id).href);
      const fields = ['HELP_GUIDES', 'HELP_INTERFACE_GUIDE', 'HELP_INTERRUPTION_GUIDE', 'HELP_GLOSSARY'];
      const content = fields.map(field => manual[field]);
      const [guides, ...sections] = content;
      const keys = Object.keys(guides[0]).filter(key => guides.every(guide => Object.hasOwn(guide, key)));
      const common = new Set(keys);
      const rows = guides.map(guide => keys.map(key => guide[key]));
      const extraFields = guides.flatMap((guide, index) => {
        const extras = Object.entries(guide).filter(([key]) => !common.has(key));
        return extras.length ? [[index, Object.fromEntries(extras)]] : [];
      });
      // O português cabe em um byte por letra. Escape caracteres fora do
      // repertório comum e a faixa em que o decodificador Windows-1252 difere.
      const serialized = JSON.stringify([keys, rows, extraFields, ...sections])
        .replace(/[\u0080-\u009f\u0100-\uffff]/g, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
      const decoder = new TextDecoder('windows-1252');
      const compressed = zstdCompressSync(Buffer.from(serialized, 'latin1'), {
        params: {[constants.ZSTD_c_compressionLevel]: 22},
      });
      assert.deepEqual(restoreManual(JSON.parse(decoder.decode(decompress(compressed)))), content);
      return {
        code: [
          "import {decompress} from 'fzstd';",
          restoreManual.toString(),
          `const bytes = Uint8Array.from(atob(${JSON.stringify(compressed.toString('base64'))}), c => c.charCodeAt(0));`,
          `export const [${fields.join(',')}] = restoreManual(JSON.parse(new TextDecoder('windows-1252').decode(decompress(bytes))));`,
          `export const HELP_REVIEWED_AT = ${JSON.stringify(manual.HELP_REVIEWED_AT)};`,
          'export const HELP_BY_ID = Object.fromEntries(HELP_GUIDES.map(item => [item.id, item]));',
          `export ${manual.normalizeHelp.toString()}`,
          `export ${manual.searchHelp.toString()}`,
          "export {PURCHASE_HELP, FINANCE_HELP, WORK_HELP} from './help-topics.js';",
        ].join('\n'),
        map: null,
      };
    },
  };
}
