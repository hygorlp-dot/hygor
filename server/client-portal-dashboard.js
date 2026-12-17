import {currentCompany} from './company-context.js';
import {buildClientAdministrationTeam,clientTeamMonth} from './client-portal-team.js';
import {isPortalRecordVisible,projectClientPortalData} from './client-portal-projection.js';
import {readClientPortalSource} from './client-portal-source.js';
import {buildClientPortalPublicationRows} from './client-portal-publication.js';
import {buildClientFinancialRows} from './client-portal-financial.js';
import {buildClientContractPosition} from './client-portal-contract.js';

// Montagem do que o cliente lê no portal. Fica fora de api/client.js para que
// a prévia do administrador (client-portal-admin.js) use exatamente a mesma
// regra do acesso do cliente, sem segunda implementação dos números.
export const PORTAL_DOMAINS = Object.freeze({
  weekly_update:"weeklyUpdates", timeline:"timeline", media:"media", decision:"decisions",
  change_order:"changeOrders", financial_summary:"financialSummaries", measurement:"measurements",
  payment:"clientPayments", cash_summary:"projectCashSummaries", cash_movement:"projectCashMovements",
  invoice:"clientInvoices", purchase_order:"clientPurchaseOrders", quotation:"clientQuotations",
  document:"documents", message:"messages", team:"team", support:"support",
  cost_summary:"costSummaries",stage_budget:"stageBudgets",
  daily_report:"dailyReports",contract_position:"contractPositions",
  administration_team:"administrationTeam",
});
const array = value => Array.isArray(value) ? value : [];
export const recordFromPublication = (row, projectId) => ({
  ...(row.payload || {}), obraId:projectId, status:row.status,
  clientStatus:row.payload?.clientStatus || row.payload?.status || "",
  visibility:row.visibility,
  visibleToProfiles:array(row.visible_to_profiles), visibleToUserIds:array(row.visible_to_user_ids),
});

export async function publishedPortalRows(db,projectId,user,permissions,{month}={}){
  const publications=[];
  for(let offset=0;;offset+=1000){
    const {data,error}=await db.from("client_portal_publications").select("id,domain,status,visibility,visible_to_profiles,visible_to_user_ids,payload,published_at").eq("company_id",currentCompany()).eq("project_id",projectId).eq("status","published").order("id").range(offset,offset+999);
    if(error)throw error;
    publications.push(...(data||[]));
    if((data||[]).length<1000)break;
  }
  let rows=publications.filter(row=>isPortalRecordVisible(recordFromPublication(row,projectId),user));
  if(!rows.some(row=>row.domain==="project_summary"))return rows;
  const policy=rows.find(row=>row.domain==="publication_policy")?.payload;
  if(!policy)return rows;
  const requested={
    publicarAdministracaoEquipe:policy.publicarAdministracaoEquipe&&permissions.viewAdministrationTeam,
    publicarCustos:policy.publicarCustos&&permissions.viewCosts,
    publicarOrcamentoEtapas:policy.publicarOrcamentoEtapas&&permissions.viewStageBudget,
    publicarCaixaObra:policy.publicarCaixaObra&&permissions.viewProjectCash,
    publicarNotasFiscais:policy.publicarNotasFiscais&&permissions.viewProcurement,
    publicarCompras:policy.publicarCompras&&permissions.viewProcurement,
    publicarDiarios:policy.publicarDiarios&&(permissions.viewWeeklyUpdates||permissions.viewMedia),
    publicarFotos:policy.publicarDiarios&&permissions.viewMedia,
    publicarFinanceiro:policy.publicarFinanceiro&&permissions.viewFinancial,
    publicarCronograma:policy.publicarCronograma&&permissions.viewProgress,
  };
  const {data,canonical}=await readClientPortalSource(db,currentCompany(),{financial:Boolean(requested.publicarCustos||requested.publicarOrcamentoEtapas||requested.publicarAdministracaoEquipe)});
  const obra=data.obras?.find(item=>String(item.id)===projectId);
  if(!obra||obra.portalCliente?.ativo!==true)throw Object.assign(new Error("Publicação suspensa"),{status:404});
  const current=obra.portalCliente;
  if(current.publicarDocumentos!==true)rows=rows.filter(row=>row.domain!=='document');
  if(current.publicarCotacoes!==true)rows=rows.filter(row=>row.domain!=='quotation');
  for(const key of Object.keys(requested)){
    const enabled=key==='publicarDiarios'||key==='publicarFotos'?current.publicarFotos!==false:key==='publicarCronograma'?current.publicarCronograma!==false:current[key]===true;
    requested[key]=Boolean(requested[key]&&enabled);
  }
  const liveData={...data,obras:data.obras.map(item=>String(item.id)===projectId?{...item,portalCliente:{...item.portalCliente,...requested}}:item)};
  const now=new Date().toISOString();
  const asOf=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bahia",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
  const domains=new Set(["cash_summary","cash_movement","invoice","purchase_order","daily_report","media","weekly_update","contract_position","financial_summary","measurement","payment","change_order","cost_summary","stage_budget","timeline","administration_team"]);
  if(requested.publicarCronograma){domains.add("project_summary");domains.add("timeline");}
  const liveRows=buildClientPortalPublicationRows({data:liveData,projectId,publishedAt:now}).filter(row=>domains.has(row.domain));
  if(requested.publicarAdministracaoEquipe)liveRows.push(buildClientAdministrationTeam({data,projectId,asOf,month:clientTeamMonth(month,asOf),canonicalEvents:canonical.events,issues:canonical.issues}));
  if(requested.publicarFinanceiro)liveRows.push(buildClientContractPosition({data,projectId,asOf}));
  if(requested.publicarCustos||requested.publicarOrcamentoEtapas){
    const financial=buildClientFinancialRows({data,projectId,asOf,canonicalEvents:canonical.events,issues:canonical.issues});
    if(requested.publicarCustos)liveRows.push(...financial.filter(row=>row.domain==="cost_summary"));
    if(requested.publicarOrcamentoEtapas)liveRows.push(...financial.filter(row=>row.domain==="stage_budget"));
  }
  rows=rows.filter(row=>!domains.has(row.domain));
  return [...rows,...liveRows.map(row=>({...row,status:"published",visibility:"project_users",published_at:now}))];
}

/** Devolve null quando a obra ainda não tem resumo publicado. */
export async function readPortalDashboard(db,projectId,user,permissions,{month}={}){
  const rows=await publishedPortalRows(db,projectId,user,permissions,{month});
  const summary=rows.find(row=>row.domain==="project_summary");
  if(!summary)return null;
  const sourceData={};
  for(const row of rows){const key=PORTAL_DOMAINS[row.domain];if(key)(sourceData[key] ||= []).push(recordFromPublication(row,projectId));}
  const portal=projectClientPortalData({user,permissions,project:{...(summary.payload || {}),id:projectId,portal:summary.payload || {}},sourceData});
  return {portal,sourceData};
}
