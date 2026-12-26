export const PORTAL_PAGES = Object.freeze([
  {id:"home",path:"home",label:"Início",help:"cliente_inicio"},
  {id:"photos",path:"diario",label:"Diário da obra",help:"cliente_fotos",capabilities:["viewMedia","viewWeeklyUpdates"]},
  {id:"progress",path:"progresso",label:"Avanço físico",help:"cliente_progresso",capabilities:["viewProgress","viewWeeklyUpdates"]},
  {id:"costs",path:"gastos",label:"Gastos por categoria",help:"cliente_gastos",capabilities:["viewCosts"]},
  {id:"cash",path:"caixa",label:"Caixa da obra",help:"cliente_caixa",capabilities:["viewProjectCash"]},
  {id:"budget",path:"orcamento",label:"Previsto e realizado",help:"cliente_orcamento",capabilities:["viewStageBudget"]},
  {id:"purchases",path:"pedidos",label:"Pedidos",help:"cliente_compras",capabilities:["viewProcurement"]},
  {id:"invoices",path:"notas-fiscais",label:"Notas fiscais",help:"cliente_notas",capabilities:["viewProcurement"]},
  {id:"administration",path:"administracao-equipe",label:"Administração e equipe",help:"cliente_administracao_equipe",capabilities:["viewAdministrationTeam"]},
  {id:"decisions",path:"decisoes",label:"Alterações do contrato",help:"cliente_decisoes",capabilities:["viewFinancial"],requires:["viewChanges"]},
  {id:"financial",path:"financeiro",label:"Contrato e pagamentos",help:"cliente_financeiro",capabilities:["viewFinancial"]},
  {id:"documents",path:"documentos",label:"Documentos",help:"cliente_documentos",capabilities:["downloadDocuments"]},
  {id:"account",path:"conta",label:"Minha conta",help:"cliente_conta"},
]);
export const canOpenPortalPage = (page,permissions={}) => Boolean(page && (!page.capabilities || page.capabilities.some(capability=>permissions[capability]===true)) && (page.requires||[]).every(capability=>permissions[capability]===true));
// Endereços antigos continuam abrindo a aba atual.
const PAGE_ALIASES = Object.freeze({fotos:"photos",compras:"purchases",transparencia:"cash"});
export const portalPageByPath = path => PORTAL_PAGES.find(item=>item.path===path||item.id===PAGE_ALIASES[path]);
