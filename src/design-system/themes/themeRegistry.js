import {foundationTokens} from '../foundations.js';
export const DEFAULT_THEME = "marcell";
// The distance-reading display has a dark surface in every operational theme.
export const DISTANCE_VIEW_COLORS = Object.freeze({
  yellow:'#E6C36A', yellowD:'#E6C36A', green:'#8DD5AE', red:'#FFB4AB',
  blue:'#B1C9EF', orange:'#F4BE89', purple:'#C5C0FF', muted:'#CED2D5',
  subtle:'#AEBAC4', text:'#F5F3EE', surface:'#FFFFFF',
});

// Themes change semantic roles. Components never need to know a theme's ID.
const shared = Object.freeze({
  ...foundationTokens,
  "--arcd-nav-focus":"#235bb0",
  // Filete do item atual do menu lateral (marcell.css): igual em todos os temas.
  "--arcd-nav-active-marker-width":"3px",
  "--arcd-surface-card":"#ffffff", "--arcd-surface-elevated":"#ffffff",
  "--arcd-tv-canvas":"#101a28", "--arcd-tv-panel":"#1a2636", "--arcd-tv-border":"#405064",
  "--arcd-tv-text":DISTANCE_VIEW_COLORS.text, "--arcd-tv-secondary":DISTANCE_VIEW_COLORS.muted,
  "--arcd-tv-warning":DISTANCE_VIEW_COLORS.orange, "--arcd-tv-critical":DISTANCE_VIEW_COLORS.red,
  "--arcd-action-primary-text":"#ffffff", "--arcd-text-inverse":"#ffffff",
  // Preenchimento do botão principal; o Noite troca por um gradiente dourado.
  "--arcd-action-primary-fill":"var(--arcd-action-primary)",
  // F13: cores que viviam só no CSS dos temas passam a ter uma fonte única aqui.
  // Identidade oficial (tela de acesso e marca).
  "--mrc-navy":"#0d1b2e", "--mrc-gold":"#b9985b", "--mrc-sand":"#f3f0e9",
  "--arcd-selection-surface":"#e3d1ae", "--arcd-selection-text":"#0d1b2e",
  // Fundo da área de trabalho, caixas de vidro (vidro-erp.css) e cabeçalho em vidro; números em destaque.
  "--arcd-app-canvas":"var(--arcd-surface-page)", "--arcd-app-canvas-tv":"none",
  // Marca d'água (decisão do responsável em 25/12/2026: "bem mais discreta"): o emblema sai do fundo
  // fixo e vai para o fim da área de trabalho, depois do conteúdo (vidro-erp.css), sem passar por trás
  // de tabelas, indicadores e cartões. A opacidade multiplica a do próprio arquivo (6% claro, 4,5% noite).
  "--arcd-app-watermark":"none", "--arcd-watermark-opacity":".6", "--arcd-watermark-height":"clamp(7.5rem, 22vh, 13.75rem)",
  "--arcd-glass-surface":"var(--arcd-surface-card)", "--arcd-glass-border":"var(--arcd-border-default)", "--arcd-glass-shadow":"none", "--arcd-glass-solid":"var(--arcd-surface-card)",
  "--arcd-chrome-glass":"var(--arcd-nav-surface)", "--arcd-chrome-border":"var(--arcd-border-default)",
  "--arcd-text-emphasis":"var(--arcd-text-primary)",
  "--arcd-works-cover-surface":"var(--arcd-action-primary)", "--arcd-works-cover-text":"var(--arcd-text-inverse)",
  // Contexto de obra (data-context="field"): contraste maior para uso ao sol.
  "--arcd-field-border":"#747d83", "--arcd-field-text-secondary":"#40484d",
  // Impressão e PDF: sempre a paleta clara, em qualquer tema.
  "--arcd-print-surface":"#ffffff", "--arcd-print-surface-muted":"#f0f2f5", "--arcd-print-surface-subtle":"#f5f6f8",
  "--arcd-print-text-primary":"#0d1b2e", "--arcd-print-text-secondary":"#536171",
  "--arcd-print-border-subtle":"#e8ebef", "--arcd-print-border-default":"#d9dde2",
  "--arcd-print-success-text":"#24634b", "--arcd-print-warning-text":"#805517", "--arcd-print-danger-text":"#a2323b", "--arcd-print-info-text":"#285c91",
  "--arcd-success-text":"#24634b", "--arcd-success-surface":"#edf7f1", "--arcd-success-border":"#8cbba0",
  "--arcd-warning-text":"#805517", "--arcd-warning-surface":"#fff7e8", "--arcd-warning-border":"#d8b36f",
  "--arcd-danger-text":"#a2323b", "--arcd-danger-surface":"#fff0f1", "--arcd-danger-border":"#d8949b",
  "--arcd-info-text":"#285c91", "--arcd-info-surface":"#eef5fc", "--arcd-info-border":"#94b7dd",
  // Célula ocupada por locação no mapa de equipamentos: fundo e marca inferior.
  "--arcd-occupancy-rental-surface":"var(--arcd-info-surface)", "--arcd-occupancy-rental-edge":"var(--arcd-info-text)",
  "--arcd-neutral-text":"#526174", "--arcd-neutral-surface":"#f0f2f5", "--arcd-neutral-border":"#dce1e7",
  "--arcd-radius-control":".375rem", "--arcd-radius-lg":".5rem",
  "--arcd-workspace-header-surface":"transparent", "--arcd-workspace-header-padding":"0",
  "--arcd-workspace-nav-surface":"transparent", "--arcd-workspace-nav-padding":".25rem 0 .75rem",
  "--arcd-workspace-tab-surface":"var(--arcd-surface-card)", "--arcd-workspace-tab-border":"var(--arcd-border-default)",
  "--arcd-workspace-tab-active-surface":"var(--arcd-action-primary-subtle)", "--arcd-workspace-tab-active-border":"var(--arcd-action-primary)",
  "--arcd-workspace-count-radius":"9999px", "--arcd-heading-weight":"600", "--arcd-table-header-weight":"400",
  "--arcd-secondary-button-text":"var(--arcd-text-primary)", "--arcd-secondary-button-border":"var(--arcd-border-strong)",
  "--arcd-shell-toolbar-surface":"var(--arcd-surface-card)",
  "--arcd-group-tab-flex":"1 1 auto", "--arcd-table-stripe-surface":"#f3f0e9",
  "--arcd-toolbar-surface":"transparent", "--arcd-toolbar-padding":"0",
  "--arcd-mini-kpi-border-width":"3px",
  "--arcd-chart-1":"#7B6030", "--arcd-chart-2":"#5E6670", "--arcd-chart-3":"#0D1B2E",
  // 24/12/2026: séries 4 a 8 para gráficos com mais categorias (pizza de origens e situações).
  "--arcd-chart-4":"#1F6FA8", "--arcd-chart-5":"#C0392B", "--arcd-chart-6":"#1E7B3A", "--arcd-chart-7":"#7B4FB0", "--arcd-chart-8":"#C2378F",
  "--arcd-canvas-image":"none", "--arcd-canvas-veil":"transparent", "--arcd-canvas-content":"var(--arcd-surface-page)",
  "--arcd-material-blur":"0px", "--arcd-material-fallback":"var(--arcd-surface-card)", "--arcd-material-panel-surface":"var(--arcd-surface-card)",
});
const theme = (id,label,description,tokens,{enabled=true}={}) => Object.freeze({id,label,description,enabled,tokens:Object.freeze({...shared,...tokens})});
// Temas desligados em 23/12/2026 por decisão do responsável (F12 da crítica): ninguém os
// conferia. Os tokens ficam para religar; quem os tinha salvo volta ao padrão (normalizeTheme).
const desligado = {enabled:false};
const preciseTokens = Object.freeze({
  "--arcd-app-watermark":"url('/brand/marcell/emblem-marca-dagua-clara.svg')",
  "--arcd-app-canvas":"radial-gradient(70vmax 50vmax at 88% 12%, rgb(185 152 91 / 12%), transparent 60%), radial-gradient(60vmax 50vmax at 8% 92%, rgb(58 90 133 / 14%), transparent 60%), #e9edf1",
  "--arcd-glass-surface":"linear-gradient(135deg, rgb(255 255 255 / 66%), rgb(255 255 255 / 50%) 55%, rgb(255 255 255 / 60%))", "--arcd-glass-border":"rgb(255 255 255 / 78%)",
  "--arcd-glass-shadow":"0 18px 40px -24px rgb(13 27 46 / 32%), inset 0 1px 0 rgb(255 255 255 / 85%)", "--arcd-glass-solid":"#f8fafc",
  "--arcd-chrome-glass":"rgb(255 255 255 / 55%)", "--arcd-chrome-border":"rgb(255 255 255 / 75%)",
    "--arcd-surface-page":"#e9edf1", "--arcd-surface-card":"rgb(255 255 255 / 86%)", "--arcd-surface-muted":"#e6ebf0", "--arcd-surface-subtle":"#f1f4f7",
    "--arcd-surface-inverse":"#0d1b2e", "--arcd-surface-overlay":"rgb(13 27 46 / 56%)",
    "--arcd-text-primary":"#0d1b2e", "--arcd-text-secondary":"#4a5868", "--arcd-text-muted":"#4f5d6d",
    "--arcd-border-subtle":"rgb(13 27 46 / 8%)", "--arcd-border-default":"rgb(13 27 46 / 13%)", "--arcd-border-strong":"#7f8b9a",
    "--arcd-action-primary":"#0d1b2e", "--arcd-action-primary-hover":"#1b2c42", "--arcd-action-primary-active":"#060e1a",
    "--arcd-action-primary-subtle":"#e4e9f0", "--arcd-focus-ring":"#235bb0", "--arcd-nav-focus":"#9cc4ff",
    "--arcd-nav-surface":"#0d1b2e", "--arcd-nav-text":"#c4cfda", "--arcd-nav-active-text":"#ffffff",
    "--arcd-nav-active-surface":"#1e3150", "--arcd-nav-hover-surface":"#16263c", "--arcd-nav-hover-text":"#ffffff",
    "--arcd-nav-border":"#2a3a50", "--arcd-nav-brand-text":"#ffffff", "--arcd-radius-lg":".75rem",
    "--arcd-table-stripe-surface":"rgb(13 27 46 / 3%)",
    "--arcd-material-blur":"20px", "--arcd-material-fallback":"#f1f4f7", "--arcd-material-panel-surface":"rgb(255 255 255 / 62%)",
});
export const themeRegistry = Object.freeze({
  vidro:theme("vidro","MARCELL Vidro","Superfícies claras e translúcidas, com tons de pedra e azul-marinho.",{
    "--arcd-surface-page":"#eef2f4", "--arcd-surface-card":"rgb(248 251 253 / 76%)", "--arcd-surface-elevated":"#f8fbfd",
    "--arcd-surface-muted":"#e1e9ed", "--arcd-surface-subtle":"#f1f5f7", "--arcd-surface-inverse":"#142b3a", "--arcd-surface-overlay":"rgb(14 31 43 / 62%)",
    // F11: três níveis de texto distintos. O mudo não pode clarear (precisa de 4,5:1 sobre o vidro
    // em qualquer fundo), então o secundário escureceu um passo.
    "--arcd-text-primary":"#142b3a", "--arcd-text-secondary":"#213846", "--arcd-text-muted":"#2c414e",
    // F11: borda do cartão em azul-marinho translúcido (a branca sumia sobre o cartão claro).
    "--arcd-border-subtle":"#dce5ea", "--arcd-border-default":"rgb(20 43 58 / 16%)", "--arcd-border-strong":"#748895",
    "--arcd-action-primary":"#214f64", "--arcd-action-primary-hover":"#173c4d", "--arcd-action-primary-active":"#102e3d",
    "--arcd-action-primary-subtle":"#dae8ee", "--arcd-focus-ring":"#215d79", "--arcd-nav-focus":"#b4deef",
    "--arcd-nav-surface":"#142b3a", "--arcd-nav-text":"#d9e7ed", "--arcd-nav-active-text":"#ffffff",
    "--arcd-nav-active-surface":"#315b70", "--arcd-nav-hover-surface":"#234455", "--arcd-nav-hover-text":"#ffffff",
    "--arcd-nav-border":"#527181", "--arcd-nav-brand-text":"#ffffff", "--arcd-radius-lg":".875rem",
    // Séries de gráfico um passo mais escuras: o cartão translúcido clareia o fundo.
    "--arcd-chart-4":"#17588A", "--arcd-chart-5":"#A12E22", "--arcd-chart-6":"#16632E", "--arcd-chart-8":"#A22A76",
    "--arcd-table-stripe-surface":"#edf3f6", "--arcd-material-blur":"18px", "--arcd-material-fallback":"#f1f5f7", "--arcd-material-panel-surface":"rgb(248 251 253 / 68%)",
    "--arcd-canvas-image":"url('/brand/marcell/portal-residencia.webp')", "--arcd-canvas-veil":"rgb(14 30 43 / 22%)", "--arcd-canvas-content":"transparent",
  }),
  noite:theme("noite","MARCELL Noite","Fundo azul-noite com leve gradiente da marca, caixas de vidro e ações em dourado.",{
    "--arcd-surface-page":"#070d18", "--arcd-surface-card":"rgb(15 24 40 / 94%)", "--arcd-surface-elevated":"#111c2e",
    "--arcd-surface-muted":"#17243a", "--arcd-surface-subtle":"#0f1a2c", "--arcd-surface-inverse":"#f3efe6", "--arcd-surface-overlay":"rgb(3 7 14 / 72%)",
    "--arcd-text-primary":"#e8ecf2", "--arcd-text-secondary":"#b9c3cf", "--arcd-text-muted":"#9ba7b6", "--arcd-text-inverse":"#0d1b2e",
    "--arcd-border-subtle":"rgb(255 255 255 / 8%)", "--arcd-border-default":"rgb(255 255 255 / 14%)", "--arcd-border-strong":"#6f7d90",
    "--arcd-action-primary":"#e2c58f", "--arcd-action-primary-hover":"#efd9ad", "--arcd-action-primary-active":"#c9a46a",
    "--arcd-action-primary-fill":"linear-gradient(135deg,#efd9ad,#c9a46a)",
    "--arcd-app-canvas-tv":"radial-gradient(60vmax 60vmax at 105% -10%, rgb(226 197 143 / 16%), transparent 60%), radial-gradient(55vmax 55vmax at -10% 110%, rgb(64 118 196 / 18%), transparent 60%), #070d18",
    "--arcd-app-watermark":"url('/brand/marcell/emblem-marca-dagua-noite.svg')",
    "--arcd-app-canvas":"linear-gradient(150deg, #10223a 0%, #0a1526 38%, #070d18 70%, #0d1420 100%)",
    "--arcd-glass-surface":"linear-gradient(135deg, rgb(255 255 255 / 9%), rgb(255 255 255 / 3%) 55%, rgb(255 255 255 / 6%))", "--arcd-glass-border":"rgb(255 255 255 / 14%)",
    "--arcd-glass-shadow":"0 18px 48px rgb(0 0 0 / 28%), inset 0 1px 0 rgb(255 255 255 / 14%)", "--arcd-glass-solid":"#111c2e",
    "--arcd-chrome-glass":"linear-gradient(180deg,rgb(255 255 255 / 6%),rgb(255 255 255 / 2%)),rgb(9 16 29 / 72%)",
    "--arcd-text-emphasis":"#f6f8fb", "--arcd-works-cover-surface":"linear-gradient(160deg,#1a2a44,#0f1a2c)", "--arcd-works-cover-text":"#f3efe6", "--arcd-selection-surface":"#5a4a2c", "--arcd-selection-text":"#f6f8fb",
    "--arcd-field-border":"#8a97a8", "--arcd-field-text-secondary":"#d3dae3",
    "--arcd-action-primary-text":"#0d1b2e", "--arcd-action-primary-subtle":"#1d2d48", "--arcd-focus-ring":"#e2c58f", "--arcd-nav-focus":"#e2c58f",
    "--arcd-nav-surface":"rgb(9 16 29 / 90%)", "--arcd-nav-text":"#c9c3b6", "--arcd-nav-active-text":"#f3efe6",
    "--arcd-nav-active-surface":"#1d2d48", "--arcd-nav-hover-surface":"#16223a", "--arcd-nav-hover-text":"#ffffff",
    "--arcd-nav-border":"rgb(255 255 255 / 12%)", "--arcd-nav-brand-text":"#f3efe6",
    "--arcd-success-text":"#8dd5ae", "--arcd-success-surface":"#10291f", "--arcd-success-border":"#2f6b4f",
    "--arcd-warning-text":"#ff8c42", "--arcd-warning-surface":"#361a08", "--arcd-warning-border":"#a24d1a",
    "--arcd-danger-text":"#ffb4ab", "--arcd-danger-surface":"#321619", "--arcd-danger-border":"#7c3a3f",
    "--arcd-info-text":"#b1c9ef", "--arcd-info-surface":"#13233a", "--arcd-info-border":"#3b5b88",
    // No Noite o fundo informativo quase some no cartão (1,13:1): a locação ganha
    // fundo próprio (1,98:1 com o cartão, 1,72:1 com o fim de semana; texto 5,36:1).
    "--arcd-occupancy-rental-surface":"#244a78",
    "--arcd-neutral-text":"#c3ccd7", "--arcd-neutral-surface":"#172234", "--arcd-neutral-border":"#2c3a50",
    "--arcd-radius-lg":".875rem", "--arcd-table-stripe-surface":"#0d1727",
    "--arcd-secondary-button-text":"#e8ecf2", "--arcd-secondary-button-border":"rgb(226 197 143 / 55%)",
    "--arcd-shell-toolbar-surface":"rgb(9 16 29 / 70%)",
    "--arcd-chart-1":"#b1c9ef", "--arcd-chart-2":"#7d8a9c", "--arcd-chart-3":"#e8ecf2",
    "--arcd-chart-4":"#f4be89", "--arcd-chart-5":"#8dd5ae", "--arcd-chart-6":"#e2a1ff", "--arcd-chart-7":"#f0e442", "--arcd-chart-8":"#ff7a9c",
    "--arcd-material-blur":"20px", "--arcd-material-fallback":"#0f1a2c", "--arcd-material-panel-surface":"rgb(15 24 40 / 94%)",
  }),
  cristal:theme("cristal","MARCELL Cristal","Fundo claro com leve gradiente da marca e caixas de vidro translúcidas.",{
    "--arcd-app-canvas":"linear-gradient(150deg, #f7f3ea 0%, #eef1f4 42%, #e4eaf2 75%, #dde5ef 100%)",
    "--arcd-glass-surface":"linear-gradient(135deg, rgb(255 255 255 / 72%), rgb(255 255 255 / 52%) 55%, rgb(255 255 255 / 64%))", "--arcd-glass-border":"rgb(255 255 255 / 80%)",
    "--arcd-glass-shadow":"0 14px 40px rgb(20 43 58 / 10%), inset 0 1px 0 rgb(255 255 255 / 90%)", "--arcd-glass-solid":"#f8fafc",
    "--arcd-chrome-glass":"rgb(255 255 255 / 58%)", "--arcd-chrome-border":"rgb(255 255 255 / 80%)",
    "--arcd-surface-page":"#eef1f4", "--arcd-surface-card":"rgb(255 255 255 / 82%)", "--arcd-surface-elevated":"#ffffff",
    "--arcd-surface-muted":"#e3e9ee", "--arcd-surface-subtle":"#f3f6f8", "--arcd-surface-inverse":"#142b3a", "--arcd-surface-overlay":"rgb(14 31 43 / 55%)",
    "--arcd-text-primary":"#142b3a", "--arcd-text-secondary":"#33495a", "--arcd-text-muted":"#33495a",
    "--arcd-border-subtle":"rgb(20 43 58 / 8%)", "--arcd-border-default":"rgb(20 43 58 / 14%)", "--arcd-border-strong":"#748895",
    "--arcd-action-primary":"#1d4a63", "--arcd-action-primary-hover":"#163a4f", "--arcd-action-primary-active":"#102d3d",
    "--arcd-action-primary-subtle":"#dbe8ef", "--arcd-focus-ring":"#1d5d7c", "--arcd-nav-focus":"#1d5d7c",
    "--arcd-nav-surface":"#f7f9fb", "--arcd-nav-text":"#2c414e", "--arcd-nav-active-text":"#102d3d",
    "--arcd-nav-active-surface":"#dbe8ef", "--arcd-nav-hover-surface":"#e9f0f4", "--arcd-nav-hover-text":"#142b3a",
    "--arcd-nav-border":"rgb(20 43 58 / 12%)", "--arcd-nav-brand-text":"#142b3a",
    "--arcd-radius-lg":".875rem", "--arcd-table-stripe-surface":"rgb(255 255 255 / 45%)",
    "--arcd-material-blur":"18px", "--arcd-material-fallback":"#f3f6f8", "--arcd-material-panel-surface":"rgb(255 255 255 / 72%)",
  },desligado),
  operacional:theme("operacional","MARCELL Operacional","Faixas claras, hierarquia de trabalho e ações em azul, com referência SAP.",{
    "--arcd-surface-page":"#f5f6f7", "--arcd-surface-muted":"#eaecee", "--arcd-surface-subtle":"#f5f6f7",
    "--arcd-surface-inverse":"#223548", "--arcd-surface-overlay":"rgb(34 53 72 / 44%)",
    "--arcd-text-primary":"#223548", "--arcd-text-secondary":"#354a5f", "--arcd-text-muted":"#475e75",
    "--arcd-border-subtle":"#eaecee", "--arcd-border-default":"#d5dadd", "--arcd-border-strong":"#788fa5",
    "--arcd-action-primary":"#0057d2", "--arcd-action-primary-hover":"#0040b0", "--arcd-action-primary-active":"#022879",
    "--arcd-action-primary-subtle":"#ebf8ff", "--arcd-focus-ring":"#0057d2",
    "--arcd-nav-surface":"#ffffff", "--arcd-nav-text":"#354a5f", "--arcd-nav-active-text":"#0040b0",
    "--arcd-nav-active-surface":"#ebf8ff", "--arcd-nav-hover-surface":"#f5f6f7", "--arcd-nav-hover-text":"#223548",
    "--arcd-nav-border":"#d5dadd", "--arcd-nav-brand-text":"#0d1b2e",
    "--arcd-radius-control":".5rem", "--arcd-radius-lg":".75rem",
    "--arcd-workspace-header-surface":"#ffffff", "--arcd-workspace-header-padding":"1rem",
    "--arcd-workspace-nav-surface":"#ffffff", "--arcd-workspace-nav-padding":".5rem 1rem",
    "--arcd-workspace-tab-surface":"transparent", "--arcd-workspace-tab-border":"transparent",
    "--arcd-workspace-tab-active-surface":"transparent", "--arcd-workspace-tab-active-border":"transparent",
    "--arcd-workspace-count-radius":".25rem", "--arcd-heading-weight":"600", "--arcd-table-header-weight":"500",
    "--arcd-secondary-button-text":"#0040b0", "--arcd-secondary-button-border":"#788fa5",
    "--arcd-shell-toolbar-surface":"#f5f6f7",
    "--arcd-group-tab-flex":"0 1 auto", "--arcd-table-stripe-surface":"#f5f6f7",
    "--arcd-toolbar-surface":"#ffffff", "--arcd-toolbar-padding":"1rem",
    "--arcd-mini-kpi-border-width":"1px",
  },desligado),
  saas:theme("saas","MARCELL Claro","Navegação clara, superfícies neutras e ações em azul.",{
    "--arcd-surface-page":"#f6f7f9", "--arcd-surface-muted":"#f0f2f5", "--arcd-surface-subtle":"#f8f9fb",
    "--arcd-surface-inverse":"#202c3d", "--arcd-surface-overlay":"rgb(21 32 48 / 44%)",
    "--arcd-text-primary":"#202c3d", "--arcd-text-secondary":"#526174", "--arcd-text-muted":"#607086",
    "--arcd-border-subtle":"#e9edf2", "--arcd-border-default":"#dce1e7", "--arcd-border-strong":"#8995a5",
    "--arcd-action-primary":"#235bb0", "--arcd-action-primary-hover":"#19498e", "--arcd-action-primary-active":"#143b74",
    "--arcd-action-primary-subtle":"#edf3fc", "--arcd-focus-ring":"#235bb0",
    "--arcd-nav-surface":"#ffffff", "--arcd-nav-text":"#526174", "--arcd-nav-active-text":"#19498e",
    "--arcd-nav-active-surface":"#edf3fc", "--arcd-nav-hover-surface":"#f0f2f5", "--arcd-nav-hover-text":"#202c3d",
    "--arcd-nav-border":"#e4e8ee", "--arcd-nav-brand-text":"#0d1b2e",
  },desligado),
  // 19/11/2026 (direção Plataforma): caixas de vidro sobre o fundo da marca (vidro-erp.css), ação principal em azul-marinho.
  // Desde 25/12/2026 o emblema é uma marca d'água discreta, só na área livre da tela (--arcd-app-watermark).
  marcell:theme("marcell","MARCELL Preciso","Menu azul-marinho, caixas de vidro sobre o fundo da marca e ações em azul-marinho.",preciseTokens),
  plataforma:theme("plataforma","MARCELL Plataforma","Menu azul-ardósia, malha de projeto e caixas de vidro claro sobre a marca MARCELL.",{
    "--arcd-app-canvas":"url('/brand/marcell/emblem-marca-dagua-clara.svg') no-repeat right -6vw top 14vh / min(64vw, 1100px) auto, radial-gradient(70vmax 50vmax at 88% 12%, rgb(185 152 91 / 12%), transparent 60%), radial-gradient(60vmax 50vmax at 8% 92%, rgb(58 90 133 / 14%), transparent 60%), #e9edf1",
    "--arcd-glass-surface":"linear-gradient(135deg, rgb(255 255 255 / 66%), rgb(255 255 255 / 50%) 55%, rgb(255 255 255 / 60%))", "--arcd-glass-border":"rgb(255 255 255 / 78%)",
    "--arcd-glass-shadow":"0 18px 40px -24px rgb(13 27 46 / 32%), inset 0 1px 0 rgb(255 255 255 / 85%)", "--arcd-glass-solid":"#f8fafc",
    "--arcd-chrome-glass":"rgb(255 255 255 / 55%)", "--arcd-chrome-border":"rgb(255 255 255 / 75%)",
    ...preciseTokens,
    "--arcd-page-padding":"var(--arcd-space-4)", "--arcd-page-padding-mobile":"var(--arcd-space-3)",
    "--arcd-surface-page":"#e5e9ee", "--arcd-surface-card":"rgb(248 250 252 / 86%)",
    "--arcd-surface-muted":"#e5eaf0", "--arcd-surface-subtle":"#eff2f6",
    "--arcd-text-secondary":"#4d5e74", "--arcd-text-muted":"#526278",
    "--arcd-nav-surface":"#222f40", "--arcd-nav-text":"#c4cedb",
    "--arcd-nav-active-surface":"#344153", "--arcd-nav-hover-surface":"#2c3b4f",
    "--arcd-nav-border":"#405064", "--arcd-radius-control":".5rem", "--arcd-radius-lg":"1rem",
    "--arcd-workspace-tab-surface":"transparent", "--arcd-workspace-tab-border":"transparent",
    "--arcd-workspace-tab-active-surface":"transparent", "--arcd-workspace-tab-active-border":"transparent",
    "--arcd-material-panel-surface":"rgb(248 250 252 / 64%)",
  },desligado),
});
export const enabledThemeIds = Object.freeze(Object.values(themeRegistry).filter(theme=>theme.enabled).map(theme=>theme.id));
