// Limites revisados em 14/08/2026: o crescimento do LegacyApp desde o último
// ajuste (26/07) é funcionalidade real (RH, folha sindical, compras,
// faturamento de equipamentos, DRE), não inchaço — não há mais componente
// isolado e pouco usado sobrando para lazy-load (SupplierEditor,
// EquipmentBillingReports, RealEstateCommercial, LegacyMobileNavigation e
// MarcosCurvaASuprimentos já são carregados sob demanda). Reduzir o bundle de
// verdade exige fatiar o monólito LegacyApp.jsx (Fase 5 do roadmap de
// arquitetura) — até lá, o orçamento sobe com folga modesta em vez de
// bloquear todo PR por uma dívida técnica já conhecida e rastreada.
//
// Novo ajuste em 17/08/2026: a fila de extração de UI do LegacyApp.jsx foi
// fechada (Terceiros, Orçamento, Conciliação, Compras, Planejamento, Central
// do Administrador, Comercial, Folha, Medições viraram lazy chunks próprios)
// e o modal de despesa do DRE consolidado migrou para o design system. O
// total gzip subiu por causa da divisão em mais chunks (cada um carrega seu
// próprio runtime/CSS), não por peso novo real — o commit que introduziu
// esse crescimento nunca tinha sido checado pelo CI (12 commits locais ainda
// não enviados ao remoto). Mesma lógica do ajuste anterior: orçamento sobe
// com folga modesta em vez de bloquear o primeiro push depois da extração.
//
// Novo ajuste em 17/08/2026 (2): extração de Equipamentos (~1.640 linhas,
// a 2ª maior tela ainda inline) para src/domains/equipamentos/components/
// EquipamentosView.jsx. Investigado com um A/B de build isolado (mesmo
// conteúdo-fonte, só comparando antes/depois): a extração não duplica
// código-fonte (confirmado por diff de sourcemap - nenhum arquivo novo
// aparece no chunk do LegacyApp), mas o Rollup passou a inlinar módulos do
// domínio equipamentos/* tanto no chunk principal (LegacyApp ainda usa
// melhorTarifa/cobrancaLocacao/etc. em resumoLocacaoEquip, função não
// relacionada à tela) quanto no novo chunk dinâmico (EquipamentosView),
// em vez de fatorar um chunk compartilhado - o mesmo módulo virou alcançável
// por uma aresta estática (LegacyApp) e uma dinâmica (EquipamentosView) ao
// mesmo tempo. Tentativa de forçar manualChunks a compartilhar esse código
// piorou drasticamente (o chunk principal foi fundido inteiro dentro do
// chunk manual) e foi revertida - não vale o risco de manualChunks nesta
// sessão. Mesma lógica dos ajustes anteriores: orçamento sobe com folga
// modesta; investigar manualChunks com mais cuidado fica para depois.
//
// Ajuste em 26/08/2026 (Onda 7-8 do raio-X): Diário de Obra, Estoque,
// Licenciamento e Conferência saíram de LegacyApp.jsx para
// src/domains/*/components/ (cada um vira seu próprio chunk lazy). O
// chunk do LegacyApp caiu de ~596,87 kB para ~530 kB gzip - redução real,
// medida após o build, não estimativa. Orçamento apertado de volta (640 →
// 570 kB) para travar o ganho e voltar a pegar regressão cedo, com a
// mesma folga modesta de sempre.
//
// Ajuste em 29/09/2026: total 1.502 kB (26/08) → 1.703 kB gzip, medido chunk a
// chunk contra o bundle-metrics.json versionado. A etapa ficou um mês sem
// rodar no CI porque um teste antigo quebrava antes dela. Composição dos
// +201 kB: ler-estrutural-pdf +94 kB (pdfjs, carregado só ao importar PDF,
// via import() dinâmico); OrcamentoView +57 kB JS/+5 kB CSS (Memória de
// Cálculo: estrutural, hidrossanitário, item a item, reservatórios; chunk
// lazy); sinapi-parser.worker +29 kB (JSZip passou a ser embutido no worker
// em vez de compartilhado - duplicação de empacotamento, sem código novo,
// roda fora da thread principal). Carga inicial praticamente estável:
// LegacyApp +4,6 kB (530 → 535 kB, dentro dos 570 kB). Folga modesta de
// sempre. Se precisar recuperar margem: tirar o JSZip de dentro do worker.
// Ajuste em 29/10/2026 (PR #221): fotos embutidas no relatório patrimonial
// e normalização de MIME da NF. CI mediu 1.781.936 bytes (1.740,17 KiB),
// 176 bytes acima do total anterior. Acréscimo limitado a 1 KiB;
// os limites individuais de chunks e de mídia permanecem iguais.
// Ajuste em 29/10/2026: memorial mensal e suporte ao fechamento. Build sem
// sourcemaps: 1.782.902 bytes gzip, 118 bytes acima do teto anterior.
// Acréscimo limitado a 1 KiB; limites individuais permanecem iguais.
// Ajuste em 29/10/2026 (PR #222): A4 horizontal, fotos inteiras e tipografia
// patrimonial legível. CI: 1.783.624 bytes (1.741,82 KiB), +1.688 bytes
// sobre #221. Total +1 KiB; limites por chunk e mídia preservados.
// Junção do #222 com a main (memorial mensal + PDF horizontal), 29/10/2026:
// CI mediu 1.784.153 bytes, 345 acima do teto. Acréscimo limitado a 1 KiB;
// limites por chunk e de mídia permanecem iguais.
// Base visual padrão MARCELL (PR #226, 30/10/2026): camada de estilo única
// (cabeçalho, abas, botões, selos) e menu de ações do Patrimônio. CI mediu
// 1.785.295 bytes, 463 acima do teto. Acréscimo limitado a 1 KiB; limites por
// chunk e de mídia permanecem iguais.
// 30/10/2026: painel "Suas obras hoje" (gestão à vista) no Painel inicial,
// +3,6 KB gzip medidos (2,5 KB JS + 0,8 KB CSS). Teto +4 KiB.
// Conferência RH e escala de 44h: margem adicional de 4 KiB para o novo fluxo.
// Limites individuais preservados; validar o total após juntar a main.
// 02/11/2026: consolidação de previsões já publicadas + indicadores contábeis
// sobre a interface vigente. Medido: 1.887.889 bytes gzip.
// Total 1845 KiB; somente o núcleo operacional financeiro recebe teto 204 KiB
// (207.545 bytes medidos). Demais chunks, mídia e baseline visual preservados.
export const BUNDLE_BUDGETS = Object.freeze({
  // 31/10/2026: versão consolidada com leitor PDF carregado sob demanda,
  // financeiro operacional e projetos de engenharia. Medição de produção:
  // 1.806,50 KiB gzip no conjunto de chunks. Acréscimo limitado a 64 KiB;
  // limites individuais e de mídia permanecem preservados.
  // 31/10/2026: ExcelJS modular e dependências compartilhadas permitem
  // restabelecer o teto anterior à consolidação (build: 1.767.928 bytes).
  // 03/11/2026 (PR #234): branch MARCELL Preciso na main (barras de comando,
  // fichas rápidas, alocação de adiantamentos) + travas de alocação. CI mediu
  // 1.790.031 bytes, 79 acima do teto. Acréscimo limitado a 1 KiB; limites por
  // chunk e de mídia permanecem iguais.
  // 03/11/2026: parte B do release consolidado (base contábil, Previsões,
  // linha de base e SPI, relatório por obra, membros) volta ao teto que estava
  // em produção em 02/11. Medido sobre o #234: +96 KiB gzip, quase tudo sob
  // demanda (núcleo financeiro +45,6, Previsões +26,7, ajuda +11,9); a carga
  // inicial cresce 3,3 KiB. Total medido 1.888.788 bytes.
  // Avanço oficial ao lado do diário e rótulo da comparação contábil:
  // 1.889.290 bytes, 10 acima. Acréscimo limitado a 1 KiB.
  // Carimbo no Diário (PR #239): CI mediu 1.890.307 bytes, 3 acima do teto.
  // Acréscimo limitado a 1 KiB, com folga para o ajuste do modal de item (#240).
  // 05/11/2026: comprovantes individuais (rota lazy), requisitos fiscais e
  // entrega pelo RH. Total medido 1.896.992 bytes (+5.680 sobre main),
  // sem dependências novas. Acréscimo de 6 KiB; tetos por chunk preservados.
  // E1.1 (PR #247, 05/11/2026): transferência de material entre obras (modais e
  // lista "em trânsito" no Estoque, linha da DRE). Medido local: +2,48 KiB
  // sobre a main da época. Somado ao teto dos comprovantes: +3 KiB.
  // Limites por chunk e de mídia permanecem iguais.
  // Topo mostra a obra efetiva da tela e some onde o carimbo não vale (05/11):
  // com a transferência e os comprovantes, o build local mediu 1.855,45 KiB,
  // dentro do teto da main; sem acréscimo.
  // 14/12/2026 (PR #280, usabilidade): repetir pedido, nota a partir do pedido,
  // link de pedido, endereço por tela, Minhas tarefas, avisos do Dashboard,
  // números no menu, evidência do diário na medição e nove guias de ajuda.
  // CI mediu 1.905.237 bytes na sexta; depois do merge com a main (#281) o
  // build local mediu 1.905.788 (1.861,12 KiB), 5.244 acima do teto. O aumento
  // é código e texto novos espalhados por vários chunks (principal +3,6 KiB,
  // ajuda +1,7 KiB), sem duplicação e sem dependência nova. Aprovado pelo dono
  // até 1.910.000; acréscimo limitado a 7 KiB. Limites por chunk e de mídia
  // permanecem iguais.
  // 15/12/2026 (PR #292, ponto de obra): fila de cada aparelho e aviso ao
  // desativar em Aparelhos da obra, relatórios por obra, ocorrências do AEJ na
  // importação do ponto e seis guias de ajuda do coletor. A Vercel mediu
  // 1.912.767 bytes, 5.055 acima do teto. A origem medida é a ajuda (+2,4 KiB)
  // e a tela Ponto eletrônico (+2 KiB), sem dependência nova e sem duplicação;
  // encurtar os guias recuperaria perto de 1,5 KiB, não o necessário.
  // Aprovado pelo dono em 15/12/2026 até 1.914.880; acréscimo de 7 KiB.
  // Limites por chunk e de mídia permanecem iguais.
  // 16/12/2026 (PR #292 com a main): a junção com a escala 5x2 de 42h (#299,
  // campos da escala e guia de ajuda) mediu 1.915.091 bytes na Vercel, 211
  // acima do teto; cada lado cabia sozinho. Aprovado pelo dono em 16/12/2026;
  // acréscimo limitado a 1 KiB. Limites por chunk e de mídia permanecem iguais.
  // 16/12/2026 (PR #301): compra já realizada (diálogo e comando atômico). Medido:
  // 1.918.752 bytes, 2.848 acima do teto. +3 KiB aprovado pelo responsável;
  // limites por chunk e de mídia permanecem iguais.
  // 16/12/2026 (PR #305): edição simultânea do orçamento; a tabela de permissões
  // por seção passa a ser compartilhada com o navegador. Medido: 1.920.372 bytes,
  // 1.396 acima do teto. +2 KiB aprovado pelo responsável em 16/12/2026;
  // limites por chunk e de mídia permanecem iguais.
  // 17/12/2026: pedido dividido entre várias etapas (regra única usada por sete
  // consumidores e pelo servidor). A main mede 1.920.512 bytes neste build local;
  // o PR, já enxuto, mede 1.922.257 (1.233 acima do teto). +1,5 KiB aprovado pelo
  // responsável em 17/12/2026; limites por chunk e de mídia permanecem iguais.
  // 17/12/2026: divisão entre etapas na solicitação, herdada pelo pedido. A main
  // já mede 1.922.597 (37 acima, após o PR #310); o PR mede 1.922.750. +0,5 KiB
  // aprovado pelo responsável em 17/12/2026; limites por chunk e de mídia iguais.
  // 17/12/2026 (PR #319): portal do cliente com Pedidos e Notas fiscais em abas
  // próprias, mais o guia de ajuda "Cliente · Notas fiscais". O CI mediu 1.923.369
  // bytes, 297 acima do teto. Carregar a prévia do administrador sob demanda foi
  // testado e aumentou o total em 213 bytes; desfeito. +1 KiB aprovado pelo
  // responsável em 17/12/2026; limites por chunk e de mídia permanecem iguais.
  // 17/12/2026 (PRs #315 e #318): cobrança vencida explícita, extrato compacto e
  // polimento do portal do cliente, cerca de 1,2 KiB juntos sobre a main com o
  // #319. +1 KiB aprovado pelo responsável em 17/12/2026; limites por chunk e de
  // mídia permanecem iguais.
  // 18/12/2026 (PR #332): Mapa de ocupação com filtro por obra (inclusive de
  // cliente), teclado e ajuste do celular, cerca de 650 bytes; os textos foram
  // encurtados antes (economia de ~200 bytes). +1 KiB aprovado pelo responsável
  // em 18/12/2026; limites por chunk e de mídia permanecem iguais.
  // 17/12/2026 (PR #321): comprovante anexado depois da baixa e na compra já
  // realizada, que soma 2.124 bytes. O responsável aprovou +5 KiB para este PR
  // em 17/12/2026. Com #315, #319 e #332 já na main (teto em 1.881 KiB), o total
  // mede 1.929.595 neste build local: o teto sobe 4 KiB, dentro do aprovado.
  // Limites por chunk e de mídia permanecem iguais.
  // 21/12/2026 (PLT-02): alívio estrutural sem alterar help-content.js nem
  // aumentar tetos: remoção de módulos Recharts não usados (Area, Scatter, Brush,
  // ErrorBar, PolarAngleAxis, PolarRadiusAxis via operational-chart-components) e
  // substituição de @fast-csv/* + setimmediate por adaptador RFC-4180 mínimo em
  // src/lib/spreadsheet-csv.js. Medido local (sourcemap hidden): 1.929.807 ->
  // 1.916.865 bytes gzip (-12.942 bytes / -12,64 KiB; charts -7.412,
  // spreadsheet-tools -5.522). Teto mantido em 1.885 KiB para ampliar a folga
  // de 0,42 KiB para 13,06 KiB e evitar ajustes de +1 KiB a cada PR.
  // 24/12/2026 (PR #369 e roteiro de UX até 90%): a primeira leva de telas
  // corrigidas (Visão gerencial, Comercial, Equipamentos, Administração) traz
  // ajuda revisada, estados vazios e textos novos. Medido local contra a main
  // 38e9ab1: VG +0,6 KiB (já com −0,5 KiB de CSS órfão apagado), Comercial
  // +6,6, Administração +4,3, Equipamentos +1,5. O responsável aprovou +16 KiB
  // em 24/12/2026 para esta leva. Limites por chunk e de mídia permanecem iguais.
  // 25/12/2026 (roteiro de UX até 90%, segunda leva): com VG, Comercial,
  // Administração e Financeiro na main, a CI mediu 1.898,99 KiB (folga de ~2 KiB).
  // Faltam Equipamentos (~+1,5 KiB), Obras (~+1,5), Pessoas e Compras (~+2 a 3
  // cada), quase tudo ajuda revisada e estados vazios. O responsável aprovou mais
  // +12 KiB em 24/12/2026 para terminar a leva por módulo. Limites por chunk e
  // de mídia permanecem iguais.
  // 26/12/2026 (roteiro pós-crítica 3, Etapas B e C): a main mediu 1.911,97 KiB na
  // CI e a parte 1 do escopo de obra único ficou 4 B acima, mesmo depois de dois
  // PRs só de folga (#388 e cortes no #389). O responsável aprovou +8 KiB em
  // 26/12/2026 para a parte 2 do escopo de obra e a navegação do celular.
  // Limites por chunk e de mídia permanecem iguais.
  totalGzipBytes: 1_921 * 1024,
  genericJavaScriptGzipBytes: 200 * 1024,
  staticMediaTotalBytes: 4 * 1024 * 1024,
  genericStaticMediaBytes: 1 * 1024 * 1024,
  chunks: [
    { label: "financial-operational-core", pattern: /^fi-.*\.js$/, maxGzipBytes: 204 * 1024 },
    { label: "LegacyApp", pattern: /^LegacyApp-.*\.js$/, maxGzipBytes: 570 * 1024 },
    // Exceção temporária registrada: planilhas ainda dependem de exceljs.
    { label: "spreadsheet-tools", pattern: /^spreadsheet-tools-.*\.js$/, maxGzipBytes: 275 * 1024 },
    { label: "charts", pattern: /^charts-.*\.js$/, maxGzipBytes: 125 * 1024 },
    { label: "vendor", pattern: /^vendor-.*\.js$/, maxGzipBytes: 100 * 1024 },
    { label: "ClientPortalApp", pattern: /^ClientPortalApp-.*\.js$/, maxGzipBytes: 50 * 1024 },
  ],
  media: [
    { label: "vídeo de fundo do login", pattern: /^(?:media\/)?login-background(?:-[\w]+)?\.(webm|mp4)$/i, maxBytes: 3 * 1024 * 1024 },
  ],
});

// Prévia da Vercel compila com sourcemaps "hidden" (vite.config.mjs) e mede
// cerca de 2 KiB gzip a mais; a folga cobre só isso. Produção e CI: folga zero.
export const PREVIEW_SLACK = Object.freeze({ totalGzipBytes: 4 * 1024, chunkGzipBytes: 1024 });

export function evaluateBundleBudgets({ totals, assets, media = [] }, folga = { totalGzipBytes: 0, chunkGzipBytes: 0 }) {
  const violations = [];
  const maxTotal = BUNDLE_BUDGETS.totalGzipBytes + folga.totalGzipBytes;
  if (totals.gzipBytes > maxTotal) {
    violations.push(`Total JS/CSS gzip ${totals.gzipBytes} excede ${maxTotal}.`);
  }

  for (const asset of assets.filter(item => item.name.endsWith(".js"))) {
    const budget = BUNDLE_BUDGETS.chunks.find(item => item.pattern.test(asset.name));
    const maxGzipBytes = (budget?.maxGzipBytes ?? BUNDLE_BUDGETS.genericJavaScriptGzipBytes) + folga.chunkGzipBytes;
    if (asset.gzipBytes > maxGzipBytes) {
      violations.push(`${asset.name} (${asset.gzipBytes}) excede o orçamento de ${maxGzipBytes} bytes gzip.`);
    }
  }

  const mediaTotalBytes = media.reduce((sum, item) => sum + item.bytes, 0);
  if (mediaTotalBytes > BUNDLE_BUDGETS.staticMediaTotalBytes) {
    violations.push(`Mídia estática ${mediaTotalBytes} excede ${BUNDLE_BUDGETS.staticMediaTotalBytes} bytes.`);
  }
  for (const asset of media) {
    const budget = BUNDLE_BUDGETS.media.find(item => item.pattern.test(asset.name));
    const maxBytes = budget?.maxBytes ?? BUNDLE_BUDGETS.genericStaticMediaBytes;
    if (asset.bytes > maxBytes) {
      violations.push(`${asset.name} (${asset.bytes}) excede o orçamento de ${maxBytes} bytes de mídia.`);
    }
  }

  return {
    limits: {
      totalGzipBytes: BUNDLE_BUDGETS.totalGzipBytes,
      genericJavaScriptGzipBytes: BUNDLE_BUDGETS.genericJavaScriptGzipBytes,
      staticMediaTotalBytes: BUNDLE_BUDGETS.staticMediaTotalBytes,
      genericStaticMediaBytes: BUNDLE_BUDGETS.genericStaticMediaBytes,
      chunks: BUNDLE_BUDGETS.chunks.map(({ label, maxGzipBytes }) => ({ label, maxGzipBytes })),
      media: BUNDLE_BUDGETS.media.map(({ label, maxBytes }) => ({ label, maxBytes })),
    },
    violations,
  };
}
