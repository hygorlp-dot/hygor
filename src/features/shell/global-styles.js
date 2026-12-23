// CSS global legado do ERP, injetado por <style>. Saiu de LegacyApp.jsx em 14/12/2026.
export const LEGACY_GLOBAL_CSS = `
@keyframes chatMentionPulse{0%,100%{box-shadow:var(--arcd-shadow-md)}50%{box-shadow:0 0 0 8px color-mix(in srgb, var(--arcd-focus-ring) 28%, transparent), var(--arcd-shadow-md)}}
@keyframes chatMessageFlash{0%,100%{outline-color:transparent}35%{outline-color:var(--arcd-focus-ring)}}
.chat-mention-pulse{animation:chatMentionPulse 1.4s ease-in-out infinite}
.chat-msg-flash{outline:3px solid transparent;animation:chatMessageFlash 1.2s ease-in-out 2}
:root{
  --bg:var(--arcd-surface-page);--surface:var(--arcd-surface-card);--card:var(--arcd-surface-card);
  --gold:var(--arcd-gold-400);--text:var(--arcd-text-primary);--muted:var(--arcd-text-secondary);
  --green:var(--arcd-success-text);--red:var(--arcd-danger-text);--blue:var(--arcd-info-text);
  --grafite:var(--arcd-text-primary);--areia:var(--arcd-surface-subtle);--cinza:var(--arcd-neutral-border);
  --type-display:var(--arcd-font-sans);
  --type-body:var(--arcd-font-sans);
  --type-data:var(--arcd-font-mono);
  --fs-caption:var(--arcd-type-caption);--fs-label:var(--arcd-type-label);--fs-body:var(--arcd-type-body);--fs-title:var(--arcd-type-section-title);
  --fs-page-title:var(--arcd-type-page-title);
  --fs-section-title:var(--arcd-type-section-title);
  --fs-card-title:var(--arcd-type-card-title);
  --radius-control:var(--arcd-radius-control);--radius-card:var(--arcd-box-radius);
}
*{box-sizing:border-box;margin:0;padding:0}
html,body,#root{width:100%;min-width:0;max-width:100%;min-height:100%}
body{min-width:320px}

/*  LAYOUT FLUIDO
   O elemento que exceder deve ser corrigido ou receber rolagem local. A raiz
   não mascara estouros com overflow hidden. */

/* Em CSS Grid e Flex, um filho tem min-width:auto por padrão: ele se
   RECUSA a encolher abaixo da largura da palavra mais longa que contém.
   Era isso que empurrava o "38%" do painel para fora do celular - a coluna
   do título não cedia espaço. min-width:0 devolve o controle ao layout. */
.fluid-grid > *{min-width:0}

/* Palavra longa (e-mail, nome de obra, descrição SINAPI) não rasga o card */
.brk{overflow-wrap:anywhere;word-break:break-word}

/* Atalhos da escala tipográfica do DESIGN.md (F19): título de página, indicador e legenda.
   Os tamanhos fluidos antigos (até 28 px e mínimo de 10 px) saíram da escala. */
.t-hero{font-size:var(--arcd-type-page-title);line-height:1.08;letter-spacing:-.2px}
.t-kpi {font-size:var(--arcd-type-kpi);line-height:1;letter-spacing:-.45px}
.t-lead{font-size:var(--arcd-type-caption)}

/* Tabelas largas (orçamento, DRE) rolam sozinhas em vez de rasgar a página */
.scroll-x{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}
body{
  background:var(--arcd-surface-page);
  color:var(--arcd-text-primary);
  font-family:var(--type-body);
  -webkit-tap-highlight-color:transparent;
  font-size:var(--arcd-type-body);
  line-height:1.5;
  letter-spacing:.16px;
}
/* Escala comum para todas as telas. Os módulos antigos possuem muitos
   tamanhos inline; estes tetos impedem títulos gigantes e preservam a
   hierarquia sem apagar KPIs e números de operação. */
main h1{font-family:var(--type-display)!important;font-size:var(--fs-page-title)!important;font-weight:600!important;line-height:1.12!important;letter-spacing:-.55px!important}
main h2:not(.page-hero__title){font-family:var(--type-display)!important;font-size:var(--fs-section-title)!important;font-weight:600!important;line-height:1.18!important;letter-spacing:-.32px!important}
main h3:not(.arcd-dialog__title):not(.arcd-heading-page){font-family:var(--type-display)!important;font-size:var(--fs-card-title)!important;font-weight:600!important;line-height:1.24!important;letter-spacing:-.12px!important}
main table{font-size:var(--arcd-type-table);font-variant-numeric:tabular-nums}
main th{font-size:var(--arcd-type-label);font-weight:600;letter-spacing:.1px;text-transform:none;color:var(--arcd-text-secondary)}
main input:not([type="checkbox"]):not([type="radio"]),main select,main textarea{font-size:var(--arcd-type-control)!important;line-height:1.5}
main textarea{min-height:76px}
main label>span:first-child{font-size:var(--arcd-type-label)!important;font-weight:500!important;letter-spacing:.1px!important}
main button{font-size:var(--arcd-type-control)}
/* Sem textura decorativa: ferramenta técnica tem fundo limpo. */
body>*{position:relative;z-index:1}
input,select,textarea,button{
  font-family:var(--type-body);
}
button:disabled{opacity:.4;cursor:not-allowed!important}
button{touch-action:manipulation;transition:background .12s ease,border-color .12s ease,color .12s ease}
button:not(:disabled):not([aria-busy="true"]):hover{filter:brightness(.98)}
button:not(:disabled):not([aria-busy="true"]):active{filter:brightness(.94)}
button:focus-visible{outline:2px solid var(--arcd-gold-400);outline-offset:2px}
.arcd-btn{
  min-height:40px;border-width:var(--arcd-border-width)!important;border-radius:var(--radius-control)!important;
  font-size:var(--arcd-type-body)!important;font-weight:600!important;letter-spacing:.08px!important;
  text-transform:none!important;line-height:1.1;white-space:nowrap;
  box-shadow:none!important;
  transition:background .15s ease,border-color .15s ease,color .15s ease,transform .1s ease!important;
}
.arcd-btn[data-size="sm"]{min-height:36px;padding:var(--arcd-space-1) var(--arcd-space-2)!important;font-size:var(--arcd-type-label)!important;border-radius:var(--radius-control)!important}
.arcd-btn[data-size="lg"]{min-height:42px;padding:var(--arcd-space-2) var(--arcd-space-4)!important;font-size:var(--arcd-type-body)!important;border-radius:var(--radius-control)!important}
.arcd-btn svg{width:13px!important;height:13px!important;flex:0 0 13px}
.arcd-btn[data-size="sm"] svg{width:11px!important;height:11px!important;flex-basis:11px}
.arcd-btn[data-icon-only="true"]{width:36px;padding:0!important}
.arcd-btn[data-size="sm"][data-icon-only="true"]{width:30px}
.arcd-btn[data-size="lg"][data-icon-only="true"]{width:42px}
.arcd-btn:not(:disabled):not([aria-busy="true"]):active{transform:translateY(1px);filter:none}
.arcd-btn[aria-busy="true"]{cursor:progress}
.arcd-btn[aria-busy="true"] svg{animation:spin .8s linear infinite}
/* No celular o espaço clicável é maior que o ícone. Isso preserva a
   densidade visual da tabela, mas evita toques imprecisos em campo. */
@media(max-width:767px){
  .arcd-btn{min-height:var(--arcd-touch-target-min)!important}
  .arcd-btn[data-icon-only="true"]{width:var(--arcd-touch-target-min);min-width:var(--arcd-touch-target-min)}
  .arcd-tab{min-height:var(--arcd-touch-target-min)}
  button:not(.arcd-btn)[title="Editar"],button:not(.arcd-btn)[title="Excluir"],button:not(.arcd-btn)[title="Remover"],button:not(.arcd-btn)[title="Editar obra"],button:not(.arcd-btn)[title="Excluir obra"]{
    width:var(--arcd-touch-target-min)!important;height:var(--arcd-touch-target-min)!important;
    min-width:var(--arcd-touch-target-min)!important;min-height:var(--arcd-touch-target-min)!important;
  }
}
.arcd-tab{min-height:32px;padding:var(--arcd-space-1) var(--arcd-space-2)!important;border:0!important;border-bottom:2px solid transparent!important;background:transparent!important;border-radius:0!important;color:var(--arcd-text-secondary);font-size:var(--arcd-type-label)!important;font-weight:600!important;white-space:nowrap}
.arcd-tab[data-active="true"]{color:var(--arcd-text-primary)!important;border-bottom-color:var(--arcd-gold-400)!important;font-weight:600!important}
.arcd-tab:hover{color:var(--arcd-text-primary);filter:none!important}
.arcd-pill{min-height:23px;padding:var(--arcd-space-half) var(--arcd-space-2)!important;border-radius:var(--arcd-radius-pill)!important;font-size:var(--arcd-type-caption)!important;font-weight:600!important;letter-spacing:.08px}
button:not(.arcd-btn)[title="Editar"],button:not(.arcd-btn)[title="Excluir"],button:not(.arcd-btn)[title="Remover"],button:not(.arcd-btn)[title="Editar obra"],button:not(.arcd-btn)[title="Excluir obra"]{
  width:28px!important;height:28px!important;min-width:28px!important;min-height:28px!important;
  padding:0!important;display:inline-grid!important;place-items:center!important;border-radius:var(--radius-control)!important;
  border:var(--arcd-border-width) solid var(--arcd-border-default)!important;background:var(--arcd-surface-card)!important;box-shadow:none!important;
}
input:focus,select:focus,textarea:focus{
  outline:none;
  border-color:var(--arcd-gold-400)!important;
  box-shadow:0 0 0 2px color-mix(in srgb, var(--arcd-gold-400) 13%, transparent);
}
/* Cards e elevação */
.lift-card{transition:background .15s ease,border-color .15s ease}
.lift-card:hover{border-color:color-mix(in srgb, var(--arcd-gold-400) 53%, transparent);background:var(--arcd-surface-muted)}
/* Elevação padrão para cards em fundo branco */
.card-base{
  background:var(--arcd-surface-card);
  border:var(--arcd-border-width) solid var(--arcd-border-default);
  box-shadow:none;
  border-radius:var(--arcd-radius-control);
}
/* Linha de acento ouro */
.brand-slice{position:relative;overflow:hidden}
.brand-slice:after{content:"";position:absolute;bottom:0;left:0;right:0;height:2px;background:var(--arcd-gold-400)}
/* Animações */
@keyframes fadeIn   {from{opacity:0;transform:translateY(6px)}  to{opacity:1;transform:none}}
@keyframes fadeInUp {from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:none}}
@keyframes spin     {to{transform:rotate(360deg)}}
@keyframes slideIn  {from{opacity:0;transform:translateX(-6px)} to{opacity:1;transform:none}}
@keyframes arcdTvPhotoIn{0%{opacity:0;transform:scale(1.045)}12%{opacity:.82}100%{opacity:.86;transform:scale(1)}}
.anim   {animation:fadeIn    .2s ease}
.animUp {animation:fadeInUp  .3s ease}
.animSl {animation:slideIn   .16s ease}
.arcd-tv-photo{animation:arcdTvPhotoIn 7.8s ease-out both;will-change:opacity,transform}
.arcd-tv:fullscreen{width:100vw;height:100vh;border-radius:0!important}
.no-scroll{overflow:hidden}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}

/*
   NAVEGAÇÃO LATERAL

   O trilho: obra se mede com prumo, e a barra segue essa lógica. Cada grupo
   aberto tem um fio vertical na sua cor; a aba ativa é o marcador que assenta
   nele. É a única coisa ousada aqui - o resto fica quieto de propósito.

   Cada grupo injeta suas cores como variáveis (--gc, --gc-hov, --gc-act),
   porque estilo inline não faz :hover.
    */

/* Cabeçalho do grupo - clicável */
.nav-grp-hd{
  width:100%; display:flex; align-items:center; gap:var(--arcd-space-2);
  padding:var(--arcd-space-1) var(--arcd-space-2); margin-bottom:1px;
  background:transparent; border:0; border-radius:var(--arcd-radius-control);
  cursor:pointer; text-align:left;
  color:var(--arcd-text-secondary);
  font-family:var(--type-body);
  font-size:var(--arcd-type-caption); font-weight:600; letter-spacing:.6px; text-transform:uppercase;
  transition:background .12s ease, color .12s ease;
}
.nav-grp-hd:hover{ background:var(--gc-hov); color:var(--gc); }
.nav-grp-hd[data-open="true"]{ color:var(--gc); }
.nav-grp-hd:focus-visible{ outline:2px solid var(--arcd-gold-400); outline-offset:1px; }

/* Seta */
.nav-chev{
  margin-left:auto; flex-shrink:0;
  transition:transform .18s ease;
  font-size:var(--arcd-type-caption); line-height:1; opacity:.55;
}
.nav-grp-hd[data-open="true"] .nav-chev{ transform:rotate(90deg); opacity:1; }

/* Quantas abas há num grupo fechado - para não esconder o que existe */
.nav-count{
  margin-left:auto; flex-shrink:0;
  font-size:var(--arcd-type-caption); font-weight:600; letter-spacing:0;
  color:var(--arcd-text-secondary); opacity:.6;
}

/* Corpo do grupo: o trilho vive aqui */
.nav-body{
  overflow:hidden;
  margin-left:var(--arcd-space-3);
  border-left:var(--arcd-border-width) solid var(--gc-rail);
  padding-left:0;
  animation:navOpen .18s ease;
}
@keyframes navOpen{
  from{ opacity:0; transform:translateY(-3px) }
  to  { opacity:1; transform:none }
}

/* Aba */
.nav-item{
  position:relative;
  width:100%; display:flex; align-items:center; gap:var(--arcd-space-2);
  padding:var(--arcd-space-1) var(--arcd-space-2) var(--arcd-space-1) var(--arcd-space-3); margin-bottom:0;
  background:transparent; border:0; border-radius:0 var(--arcd-radius-control) var(--arcd-radius-control) 0;
  cursor:pointer; text-align:left;
  color:var(--arcd-text-secondary);
  font-family:var(--type-body);
  font-size:12px; font-weight:500;
  transition:background .12s ease, color .12s ease;
  --ic-color:var(--arcd-text-secondary);
}

/* O marcador que assenta no trilho */
.nav-item::before{
  content:""; position:absolute; left:-1.5px; top:50%;
  transform:translateY(-50%);
  width:2.5px; height:0; border-radius:0 var(--arcd-radius-control) var(--arcd-radius-control) 0;
  background:var(--gc);
  transition:height .16s ease, opacity .16s ease;
  opacity:0;
}

.nav-item:hover{
  background:var(--gc-hov);
  color:var(--arcd-text-muted);
  --ic-color:var(--gc);
}
.nav-item:hover::before{ height:13px; opacity:.45; }

.nav-item[data-active="true"]{
  background:var(--gc-act);
  color:var(--arcd-text-primary);
  font-weight:600;
  --ic-color:var(--gc);
}
.nav-item[data-active="true"]::before{ height:100%; opacity:1; }

.nav-item:focus-visible{
  outline:2px solid var(--arcd-gold-400);
  outline-offset:-2px;
}

/* Pendência */
.nav-dot{
  margin-left:auto; flex-shrink:0;
  width:5px; height:5px; border-radius:50%;
  background:var(--arcd-danger-text);
}

/* Pendência com quantidade: par de tokens de alerta, legível nos temas claros e no Noite.
   O número vem por CSS (data-count) para não entrar no texto do item do menu. */
.nav-pending-count::after{ content:attr(data-count); }
.nav-pending-count{
  margin-left:auto; flex-shrink:0;
  min-width:var(--arcd-space-4); padding:0 var(--arcd-space-1);
  border-radius:var(--arcd-radius-pill);
  background:var(--arcd-danger-surface); color:var(--arcd-danger-text);
  border:var(--arcd-border-width) solid var(--arcd-danger-border);
  font-size:var(--arcd-type-caption); font-weight:var(--arcd-font-weight-semibold);
  line-height:var(--arcd-space-4); text-align:center;
}

/* Quem prefere menos movimento não leva movimento nenhum */
@media (prefers-reduced-motion: reduce){
  .nav-grp-hd, .nav-chev, .nav-item, .nav-item::before{ transition:none }
  .nav-body{ animation:none }
}

/* ==============================================================
   ACORDEAO DO PAINEL DA OBRA
   Cada secao abre e fecha, como no app que o Hygor ja usa. No
   celular isso importa: uma tela cheia de blocos fixos obriga a
   rolar muito; o acordeao deixa aberto so o que interessa agora.
   ============================================================== */
.acc-sec{
  background:var(--arcd-surface-card);
  border:var(--arcd-border-width) solid var(--arcd-border-default);
  border-radius:var(--arcd-box-radius);
  overflow:hidden;
  margin-bottom:var(--arcd-space-2);
}
.acc-hd{
  width:100%; display:flex; align-items:center; gap:var(--arcd-space-2);
  padding:var(--arcd-space-3) var(--arcd-space-4);
  background:transparent; border:0; cursor:pointer; text-align:left;
  font-family:var(--type-display);
  transition:background .14s ease;
}
.acc-hd:hover{ background:var(--arcd-surface-card); }
.acc-hd:focus-visible{ outline:2px solid var(--arcd-gold-400); outline-offset:-2px; }
.acc-ic{ flex-shrink:0; --ic-color:var(--acc-color); }
.acc-title{
  flex:1; min-width:0;
  font-size:var(--arcd-type-label); font-weight:600; color:var(--arcd-text-primary);
}
.acc-badge{
  flex-shrink:0; min-width:20px; height:20px; padding:0 var(--arcd-space-1);
  display:flex; align-items:center; justify-content:center;
  border-radius:var(--arcd-radius-control); font-size:var(--arcd-type-caption); font-weight:600;
  background:var(--acc-color); color:var(--arcd-text-inverse);
}
.acc-chev{
  flex-shrink:0; font-size:var(--arcd-type-caption); color:var(--arcd-text-secondary);
  transition:transform .18s ease;
}
.acc-hd[data-open="true"] .acc-chev{ transform:rotate(180deg); }
.acc-body{
  padding:0 var(--arcd-space-4) var(--arcd-space-3);
  animation:accOpen .18s ease;
}
@keyframes accOpen{
  from{ opacity:0; transform:translateY(-4px) }
  to  { opacity:1; transform:none }
}
.acc-link{
  width:100%; margin-top:var(--arcd-space-3); padding:var(--arcd-space-2);
  background:transparent; border:var(--arcd-border-width) solid var(--arcd-border-default);
  border-radius:var(--arcd-box-radius); cursor:pointer;
  color:var(--arcd-gold-400); font-size:var(--arcd-type-caption); font-weight:600;
  font-family:var(--type-display);
  transition:background .14s ease, border-color .14s ease;
}
.acc-link:hover{ background:color-mix(in srgb, var(--arcd-gold-400) 6%, transparent); border-color:var(--arcd-gold-400); }

@media (prefers-reduced-motion: reduce){
  .acc-hd, .acc-chev{ transition:none }
  .acc-body{ animation:none }
}
/* Scrollbar */
::-webkit-scrollbar{width:4px;height:4px}
::-webkit-scrollbar-track{background:var(--arcd-surface-card)}
::-webkit-scrollbar-thumb{background:var(--arcd-text-muted);border-radius:var(--arcd-radius-pill)}
/* Print */
@media print{
  .no-print{display:none!important}
  body{background:var(--arcd-print-surface);color:var(--arcd-print-text-primary);font-size:var(--arcd-type-caption)}
  body:before{display:none}
}
/* Hide sub-nav scrollbar */
div::-webkit-scrollbar{height:0;width:0}
/* Ponto da quinzena: controles e legenda (sem estas regras os filtros e a
   legenda caiam um sob o outro, sem espaçamento nem quebra responsiva). */
.ponto-legend-chip{display:inline-flex;align-items:center;gap:var(--arcd-space-1)}
.ponto-legend-chip>[aria-hidden="true"]{width:8px;height:8px;border-radius:var(--arcd-radius-pill);display:block;flex-shrink:0;background:var(--record-cell-status,var(--arcd-text-muted))}
.ponto-legend-help{margin-left:auto;font-style:italic}
@media(max-width:767px){
    .ponto-legend-help{margin-left:0;width:100%}
}
`;
