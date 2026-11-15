import {defineConfig, mergeConfig} from "vite";
import react from "@vitejs/plugin-react";
import {fileURLToPath, URL} from "node:url";
import {spreadsheetBrowserConfig} from "./scripts/spreadsheet-browser-config.mjs";
import {sharedSinapiWorker} from "./scripts/shared-sinapi-worker.mjs";

export default defineConfig(({mode})=>mergeConfig({
  plugins: [react(),sharedSinapiWorker()],
  // EvidÃªncias e builds locais nÃ£o sÃ£o fontes da aplicaÃ§Ã£o. ObservÃ¡-los
  // dispara recargas contÃ­nuas enquanto outras verificaÃ§Ãµes estÃ£o rodando.
  optimizeDeps: {entries:["index.html"]},
  server: {
    watch: {ignored: ["**/artifacts/**", "**/analises/**", "**/.impeccable/**", "**/test-results*/**", "**/playwright-report/**", "**/output/**"]},
  },
  resolve: {
    // GrÃ¡ficos operacionais exibem o estado final, preservando o contrato
    // de renderizaÃ§Ã£o do Recharts sem carregar seu motor de interpolaÃ§Ã£o.
    alias: [
      {find:"@",replacement:fileURLToPath(new URL("./src",import.meta.url))},
      {find:/^react-smooth$/,replacement:fileURLToPath(new URL("./src/components/charts/ChartFinalState.jsx",import.meta.url))},
    ],
  },
  // O formato padrÃ£o de worker do Vite Ã© "iife" - incompatÃ­vel com
  // `new Worker(url, {type:"module"})`, que sinapi-parser.worker.js e
  // orse-parser.worker.js usam. Sem "es" aqui, o worker nÃ£o passa pelo
  // empacotamento de verdade: fica com o `import` relativo original,
  // sem nenhum arquivo de destino publicado, e falha ao instanciar no
  // navegador (raiz do "nÃ£o lÃª as tabelas" do ORSE em produÃ§Ã£o).
  worker: { format: "es" },
  build: {
    // Shared stylesheet compression avoids loading a separate CSS asset per route.
    // Preserve all styles; verify desktop and mobile when changing this option.
    cssCodeSplit: false,
    // O navegador de produÃ§Ã£o nÃ£o precisa receber 10+ MB de mapas contendo o
    // cÃ³digo-fonte completo. Previews e builds locais preservam os mapas para
    // diagnÃ³stico; produÃ§Ã£o publica somente os artefatos executÃ¡veis.
    sourcemap: process.env.VERCEL_ENV === "production" ? false : "hidden",
    chunkSizeWarningLimit: 650,
    // Um Web Worker pequeno (como o do ORSE, orse-parser.worker.js) vira
    // uma data: URL inline por tamanho - mas nesse caminho o bundler nÃ£o
    // resolve o `import` interno do worker (nÃ£o existe "pasta" de uma
    // data: URL para resolver caminho relativo), e o worker falha ao
    // instanciar sem avisar - "nÃ£o lÃª as tabelas" em produÃ§Ã£o era isso.
    // Workers nunca devem ser inlinados; assets de verdade (imagens,
    // fontes) continuam usando o limite padrÃ£o.
    assetsInlineLimit: (filePath) => filePath.includes(".worker.") ? false : undefined,
    rollupOptions: {
      output: {
        assetFileNames: "assets/[hash][extname]",
        // Compacta apenas os prefixos dos arquivos; hashes e nomes com
        // orÃ§amentos individuais permanecem intactos. O manifest mapeia a origem.
        chunkFileNames(chunk) {
          const name=chunk.name;
          const preserve=["LegacyApp","spreadsheet-tools","charts","vendor","ClientPortalApp"].includes(name)||/worker/i.test(name);
          const prefix=preserve?name:name==="financial-domain"?"fi":"r";
          return `assets/${preserve||name==="financial-domain"?prefix+"-":""}[hash].js`;
        },
        codeSplitting: {groups:[
          // Pure document data and permissions share one initialization boundary.
          {name:'work-file-data',test:/\/src\/domains\/arquivos\/(model|access)\.js$/,priority:10,includeDependenciesRecursively:false},
          {debugName:'existing-modules',name(id) {
          // Fluxo de arquivos e seu formulÃ¡rio compartilham uma Ãºnica fronteira
          // de carregamento; regras de negÃ³cio e leitor PDF mantÃªm suas fronteiras.
          if(/\/src\/domains\/arquivos\/(ArquivosView\.jsx|FileForms\.jsx|file-drop\.js)$/.test(id))return 'work-files-ui';
          // Shared interface primitives are loaded by the application shell.
          // Keeping them together avoids repeated import paths and independent
          // compression overhead across small chunks, without changing UI code.
          if(id.includes('/src/design-system/')||id.includes('/src/components/ui/'))return 'interface';
          // Os adaptadores legados jÃ¡ usam os mesmos controles. MantÃª-los
          // junto da base compartilha a compressÃ£o, sem antecipar as telas.
          if(id.includes('/src/legacy/')||id.includes('/src/hooks/')||id.includes('/src/features/workflow/'))return 'interface';
          // O mesmo repertÃ³rio de Ã­cones atende todos os mÃ³dulos. Compartilhar
          // a compressÃ£o evita o custo repetido dos pequenos chunks por Ã­cone.
          if(id.includes('/node_modules/lucide-react/'))return 'interface';
          if(id.includes('/node_modules/fflate/')||id.endsWith('/src/lib/zip-reader.js'))return 'zip-codec';
          // Os grÃ¡ficos compartilham Lodash com a leitura CSV do ExcelJS.
          // Um chunk comum evita vÃ¡rios blocos pequenos comprimidos Ã  parte.
          if(id.includes("/node_modules/recharts/")||id.includes("/node_modules/lodash/"))return "charts";
          if (id.includes("exceljs")) return "spreadsheet-tools";
          if (
            id.includes("/src/domains/financeiro/")
            // SincronizaÃ§Ã£o e finanÃ§as compartilham deltas, comandos e validaÃ§Ãµes.
            || (id.includes("/src/domains/sync/")&&!id.endsWith(".jsx"))
            || id.includes("/src/domains/dre/")
            || id.includes("/src/domains/conciliacao/")
            || (id.includes('/src/domains/compras/')&&!id.includes('/components/')&&!id.endsWith('/LegacySupport.jsx')&&!id.endsWith('/export-sheets.js'))
          ) return "financial-domain";
          // As demais dependÃªncias compartilhadas ficam a cargo do
          // particionamento automÃ¡tico do Rolldown.
        }}]},
      },
    },
  },
  test: {
    testTimeout: 10000,
    environment: "jsdom",
    globals: true,
    setupFiles: ["src/test-setup.js"],
    include: ["src/**/*.test.{js,jsx}", "server/**/*.test.{js,jsx}", "api/**/*.test.{js,jsx}", "scripts/**/*.test.{js,mjs}", "apps/ponto-obra/src/**/*.test.js"],
    exclude: ["node_modules/**", ".agents/**", ".claude/**", ".claude-flow/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["src/domains/**/*.js"],
      thresholds: {
        statements: 75,
        branches: 55,
        functions: 70,
        lines: 80,
      },
    },
  },
},mode==="test"?{}:spreadsheetBrowserConfig()));
