import { minify } from "terser";
import { gzipSync } from "node:zlib";
import MagicString from "magic-string";
import ts from "typescript";

const selectedChunks = new Set(["charts", "spreadsheet-tools", "LegacyApp"]);
// Prefixo curto só nos arquivos gerados. Se já existir, o chunk fica intacto.
const literalPrefix = "$Z";
const literalProfiles = [
  // Ocorrências mínimas, comprimento do texto e distância no arquivo.
  [4, 18, 40_000],
  [4, 18, 80_000],
  [6, 18, 80_000],
  [8, 12, 20_000],
  [10, 18, 40_000],
];

function shareDistantLiterals(code, filename) {
  if (!/^(LegacyApp|od)-/.test(filename.split("/").at(-1)) || code.includes(literalPrefix)) return code;
  const source = ts.createSourceFile(filename, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  if (source.parseDiagnostics.length) return code;
  const occurrences = new Map();

  function collect(node) {
    const parent = node.parent;
    if (ts.isStringLiteralLike(node) && node.text.length >= 12 && (
      (ts.isPropertyAssignment(parent) && parent.initializer === node) ||
      ts.isArrayLiteralExpression(parent) ||
      ts.isReturnStatement(parent) ||
      ts.isConditionalExpression(parent) ||
      (ts.isCallExpression(parent) && parent.expression.kind !== ts.SyntaxKind.ImportKeyword && parent.arguments.includes(node))
    )) {
      if (!occurrences.has(node.text)) occurrences.set(node.text, []);
      occurrences.get(node.text).push(node);
    }
    ts.forEachChild(node, collect);
  }
  collect(source);

  let smallest = code;
  let size = gzipSync(code).length;
  for (const [count, length, distance] of literalProfiles) {
    const literals = [];
    for (const [value, nodes] of occurrences) {
      if (value.length < length || nodes.length < count || nodes.at(-1).pos - nodes[0].pos < distance) continue;
      const literal = nodes.reduce((shortest, node) => {
        const spelling = node.getText(source);
        return spelling.length < shortest.length ? spelling : shortest;
      }, JSON.stringify(value));
      literals.push({ literal, nodes });
    }
    if (!literals.length) continue;
    for (const useTable of [false, true]) {
      const edited = new MagicString(code);
      const declarations = literals.map(({ literal, nodes }, index) => {
        const name = literalPrefix + index.toString(36);
        const call = useTable ? `${literalPrefix}(${index})` : `${name}()`;
        for (const node of nodes) {
          const start = node.getStart(source);
          // return"texto" e case"texto" precisam de espaço ao perder a aspa inicial.
          const separator = /[\w$\u0080-\uffff]/u.test(code[start - 1] ?? "") ? " " : "";
          edited.overwrite(start, node.end, separator + call);
        }
        return `function ${name}(){return ${literal}}`;
      });
      // Funções hoisted e var sem inicializador continuam disponíveis em ciclos ESM.
      const cache = literalPrefix + "Cache";
      edited.append("\n;" + (useTable
        ? `var ${cache};function ${literalPrefix}(i){return (${cache}||(${cache}=[${literals.map(({literal}) => literal).join(",")}]))[i]}`
        : declarations.join("")));
      const candidate = edited.toString();
      const candidateSize = gzipSync(candidate).length;
      if (candidateSize < size) {
        smallest = candidate;
        size = candidateSize;
      }
    }
  }
  return smallest;
}

export function minifyVendorChunks() {
  return {
    name: "minify-vendor-chunks",
    apply: "build",
    // A formatação final depende do conteúdo do chunk. Versione a etapa para
    // invalidar os URLs anteriores mesmo quando só o formato do JS mudar.
    augmentChunkHash: () => "gzip-format-v7-literals",
    renderChunk: {
      order: "post",
      async handler(code, chunk, output) {
        // O leitor ESM do PDF.js pode herdar o nome do arquivo do worker no chunk.
        // Selecione pelo módulo para manter o worker separado e intacto.
        const pdfReader = chunk.moduleIds.some(id =>
          id.replaceAll("\\", "/").endsWith("/node_modules/pdfjs-dist/build/pdf.mjs"));
        const largeApplicationChunk = code.length >= 90_000 && chunk.moduleIds.some(id =>
          id.replaceAll("\\", "/").includes("/src/"));
        if (!selectedChunks.has(chunk.name) && !pdfReader && !largeApplicationChunk && !chunk.isEntry) return;

        const options = {
          ecma: 2020,
          module: output.format === "es",
          safari10: true,
          sourceMap: Boolean(output.sourcemap),
        };
        const variants = [{passes:3}];
        // Selecione pelo gzip, que pode crescer quando o JS puro encolhe.
        // Sem reduce_vars, constantes citadas em várias telas não são repetidas em cada uso.
        if (largeApplicationChunk) variants.push({passes:1},{passes:2},{passes:4},{passes:2,reduce_vars:false});
        if (chunk.name === "LegacyApp") variants.push({passes:2,hoist_funs:true});
        let result;
        let smallest = Infinity;
        for (const compress of variants) {
          const candidate = await minify(code, {...options,compress});
          const size = gzipSync(candidate.code).length;
          if (size < smallest) {
            smallest = size;
            result = candidate;
          }
        }
        return {code:result.code,map:result.map??null};
      },
    },
    generateBundle: {
      order: "post",
      async handler(output, bundle) {
        if (output.format !== "es" || (output.sourcemap && output.sourcemap !== "hidden")) return;
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== "chunk" || chunk.code.length < 15_000 || !chunk.fileName.endsWith(".js")) continue;
          const map = bundle[`${chunk.fileName}.map`];
          const options = {
            compress: false, mangle: false, module: true, safari10: true,
            sourceMap: map?.type === "asset" ? { content: String(map.source), filename: chunk.fileName } : false,
          };
          let smallest = gzipSync(chunk.code).length;
          let selected;
          // A saída final já recebeu a minificação do Vite. Compare somente
          // representações textuais e mantenha a menor no mesmo gzip do controle.
          const variants = [{format:{ascii_only:true}},{format:{quote_style:2}}];
          for (const variant of variants) {
            const candidate = await minify(chunk.code, {...options,...variant});
            const size = gzipSync(candidate.code).length;
            if (size < smallest) {
              smallest = size;
              selected = candidate;
            }
          }
          if (selected) chunk.code = selected.code;
          // Mapas de diagnóstico mantêm os offsets produzidos pelo minificador.
          if (!output.sourcemap) chunk.code = shareDistantLiterals(chunk.code, chunk.fileName);
          if (selected?.map && map?.type === "asset") {
            map.source = selected.map;
            if (chunk.map) Object.assign(chunk.map, JSON.parse(selected.map));
          }
        }
      },
    },
  };
}
