// Política única para mutações do blob legado. A UI pode ocultar um botão,
// mas a autorização definitiva ocorre antes de qualquer update no servidor.
export const SECTION_ROLES = Object.freeze({
  usuarios:["admin"], config:["admin"], obras:["admin"], condominios:["admin"],
  orcamentos:["admin","engenheiro","engenheiro_auditor"], budgetBaselines:["admin"],
  // Achado de 27/10/2026: adicionar um item SINAPI ao orçamento também grava
  // o item em baseFavoritos, e salvar/excluir composição própria grava
  // composicoesEmpresa (OrcamentoView.jsx). Sem entrada aqui, todo
  // engenheiro recebia "A seção baseFavoritos não pode ser alterada por esta
  // rota" e, como a seção pendente segue em todo salvamento seguinte, nada
  // mais do orçamento salvava. Mesmos perfis que editam `orcamentos`.
  baseFavoritos:["admin","engenheiro","engenheiro_auditor"], composicoesEmpresa:["admin","engenheiro","engenheiro_auditor"],
  planos:["admin","engenheiro","engenheiro_auditor"], rdos:["admin","engenheiro"],
  productionWbs:["admin","engenheiro","engenheiro_auditor","planejamento"], scheduleCalendars:["admin","engenheiro","planejamento"], scheduleBaselines:["admin","diretoria"], scheduleActivities:["admin","engenheiro","engenheiro_auditor","planejamento"], scheduleDependencies:["admin","engenheiro","engenheiro_auditor","planejamento"], activityResources:["admin","engenheiro","planejamento"], activityLocations:["admin","engenheiro","planejamento"], lookaheadWindows:["admin","engenheiro","engenheiro_auditor","planejamento","mestre"], constraints:["admin","engenheiro","engenheiro_auditor","planejamento","mestre","qualidade","seguranca"], weeklyPlans:["admin","engenheiro","planejamento","mestre"], weeklyCommitments:["admin","engenheiro","planejamento","mestre"], progressRecords:["admin","engenheiro","planejamento","mestre"], productivityRecords:["admin","engenheiro","planejamento","mestre"], dailyLogs:["admin","engenheiro","mestre"],
  curvaAbcSnapshots:["admin","engenheiro","engenheiro_auditor"], planosSuprimento:["admin","engenheiro","engenheiro_auditor","compras"], marcosSuprimento:["admin","engenheiro","engenheiro_auditor","compras"], alertasSuprimento:["admin","engenheiro","engenheiro_auditor","compras"], reservasEstoque:["admin","compras","engenheiro","engenheiro_auditor"], suprimentosConfig:["admin","engenheiro","engenheiro_auditor"],
  conferencias:["admin","engenheiro","engenheiro_auditor"], qualidadeRegistros:["admin","engenheiro","engenheiro_auditor"],
  qualityPlans:["admin","engenheiro","qualidade"], inspectionTemplates:["admin","engenheiro","qualidade"], inspections:["admin","engenheiro","engenheiro_auditor","qualidade"], nonconformities:["admin","engenheiro","engenheiro_auditor","qualidade"], materialInspections:["admin","compras","estoque","engenheiro","qualidade"],
  safetyDocuments:["admin","seguranca","rh"], workerEligibility:["admin","seguranca","rh","engenheiro"], ppeDeliveries:["admin","seguranca"], toolboxTalks:["admin","seguranca","engenheiro"], jobRiskAnalyses:["admin","seguranca","engenheiro"], workPermits:["admin","seguranca","engenheiro"], safetyInspections:["admin","seguranca","engenheiro"], incidents:["admin","seguranca","engenheiro"], incidentActions:["admin","seguranca","engenheiro"],
  documents:["admin","engenheiro","engenheiro_auditor","documentos"], documentRevisions:["admin","engenheiro","engenheiro_auditor","documentos"], rfis:["admin","engenheiro","engenheiro_auditor","planejamento"], submittals:["admin","engenheiro","qualidade","compras"],
  changeEvents:["admin","engenheiro","diretoria"], cashflowScenarios:["admin","diretoria","financeiro"], cashflowProjectionItems:["admin","diretoria","financeiro"],
  wasteRecords:["admin","engenheiro","ambiental"], resourceConsumption:["admin","engenheiro","ambiental"], environmentalLicenses:["admin","engenheiro","ambiental"], punchItems:["admin","engenheiro","qualidade"], warranties:["admin","engenheiro","assistencia"], serviceTickets:["admin","engenheiro","assistencia"],
  solicitacoesCompra:["admin","compras","engenheiro","engenheiro_auditor"], pedidos:["admin","compras","financeiro"], cotacoes:["admin","compras"],
  // Achado do Pathfinder de Compras (27/10/2026): a tela "Preços e curva ABC"
  // grava a pesquisa de preços em `cotacoesMaterial` por update() direto, mas a
  // seção não tinha entrada aqui. Só o administrador conseguia registrar um
  // preço; compras e engenharia (que têm a aba) recebiam "a seção não pode ser
  // alterada por esta rota". Mesmos perfis que acessam a aba `suprimentos`.
  cotacoesMaterial:["admin","compras","engenheiro","engenheiro_auditor"],
  fornecedores:["admin","compras","financeiro"], materiais:["admin","compras","engenheiro","engenheiro_auditor"], estoque:["admin","compras","engenheiro","engenheiro_auditor"], movEstoque:["admin","compras","engenheiro","engenheiro_auditor"],
  employees:["admin","rh"], advances:["admin","rh"],
  titulosFolha:["admin","rh","financeiro"], pagamentosFolha:["admin","rh","financeiro"], rescisoes:["admin","rh","financeiro"], quinzenasArquivadas:["admin","rh"],
  payments:["admin","financeiro"], medicoes:["admin","financeiro"], outrasDesp:["admin","financeiro"], despesasEmpresa:["admin","financeiro"], caixaObra:["admin","financeiro"], notasFiscais:["admin","financeiro","compras"], documentosMovimentacoes:["admin","financeiro"], transacoes:["admin","financeiro"], reconciliationLinks:["admin","financeiro"], fechamentosFinanceiros:["admin"],
  equipamentos:["admin","engenheiro","engenheiro_auditor","compras","financeiro"], locacoesEquip:["admin","engenheiro","engenheiro_auditor","financeiro"], terceirizados:["admin","rh","engenheiro","engenheiro_auditor","financeiro","compras"], medicoesTerc:["admin","engenheiro","engenheiro_auditor"], pagsTerceiros:["admin","financeiro"],
  comercial:["admin","comercial"],
  // Achado de 25/08/2026 (ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): estas
  // 4 seções de src/features/conciliacao/ConciliacaoView.jsx (contas
  // bancárias, regras de auto-classificação, fechamento de período e
  // rejeição de candidata) sempre gravaram por update() direto, mas nunca
  // tinham entrada aqui - qualquer usuário não-admin (inclusive
  // "financeiro", que src/domains/conciliacao/permissions.js
  // explicitamente autoriza a operar essas telas) recebia
  // "a seção X não pode ser alterada por esta rota" ao tentar salvar. Só
  // administrador conseguia usar essas 4 funcionalidades na prática.
  fechamentosBancarios:["admin","financeiro"], contasBancarias:["admin","financeiro"],
  regrasConc:["admin","financeiro"], rejeicoesConc:["admin","financeiro"],
});

/**
 * Mesma regra de papel que o servidor aplica ao salvamento geral. O app usa
 * para não enviar uma seção que o perfil não pode gravar: uma única seção
 * recusada derrubava o envio inteiro, com o orçamento junto.
 * @param {string|undefined} role
 * @param {string} key
 * @returns {boolean}
 */
export const podeGravarSecao=(role,key)=>role==="admin"||Boolean(SECTION_ROLES[key]?.includes(String(role||"")));

/**
 * Devolve `proximo` com as seções que o perfil não pode gravar de volta à
 * versão do servidor, e quais foram. Seção sem regra na tabela fica como está:
 * o servidor continua decidindo.
 * @template {Record<string, unknown>} T
 * @param {string|undefined} role
 * @param {Record<string, unknown>|null|undefined} servidor
 * @param {T} proximo
 * @returns {{dados:T, bloqueadas:string[]}}
 */
export const separarSecoesSemPermissao=(role,servidor,proximo)=>{
  if(role==="admin"||!servidor||!proximo)return {dados:proximo,bloqueadas:[]};
  const bloqueadas=Object.keys(proximo).filter(key=>SECTION_ROLES[key]&&!podeGravarSecao(role,key)
    &&JSON.stringify(proximo[key])!==JSON.stringify(servidor[key]));
  if(!bloqueadas.length)return {dados:proximo,bloqueadas};
  return {dados:{...proximo,...Object.fromEntries(bloqueadas.map(key=>[key,servidor[key]]))},bloqueadas};
};
