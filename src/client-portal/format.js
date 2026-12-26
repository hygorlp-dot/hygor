export const portalMoney=value=>value===null||value===undefined||!Number.isFinite(Number(value))?"Não disponível":new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value));
// Número no padrão brasileiro (12,5); o que não é número volta como veio.
export const portalNumber=(value,digits=3)=>value===null||value===undefined||value===""||!Number.isFinite(Number(value))?String(value??""):new Intl.NumberFormat("pt-BR",{maximumFractionDigits:digits}).format(Number(value));
export const portalPercent=value=>value===null||value===undefined||!Number.isFinite(Number(value))?"Não disponível":`${portalNumber(value,2)}%`;
export function portalPeriod(value){
  const match=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(value||""));
  return match?new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${match[1]}-${match[2]}-01T12:00:00Z`)):value||"Período não informado";
}
export function portalDate(value,fallback="Não informada"){
  if(!value)return fallback;
  const date=new Date(String(value).length===10?`${value}T12:00:00`:value);
  return Number.isNaN(date.getTime())?fallback:new Intl.DateTimeFormat("pt-BR",{dateStyle:"medium"}).format(date);
}
export const portalCategory=value=>({material:"Materiais",materiais:"Materiais",mao_obra:"Mão de obra",beneficios:"Benefícios da equipe",terceirizado:"Serviços de terceiros",equipamento:"Equipamentos",engenharia_campo:"Engenharia de campo",rescisao:"Rescisões",outros:"Outras categorias",caixa_obra:"Despesas do caixa"}[value]||String(value||"Sem categoria").replaceAll("_"," "));
// Dias de atraso de um vencimento em relação à data da posição publicada
// (não ao relógio do aparelho), para o portal e a equipe lerem o mesmo número.
export function portalDaysLate(dueDate,asOf){
  const day=value=>/^\d{4}-\d{2}-\d{2}/.test(String(value||""))?Date.UTC(...String(value).slice(0,10).split("-").map((part,index)=>Number(part)-(index===1?1:0))):NaN;
  const late=Math.round((day(asOf)-day(dueDate))/86400000);
  return Number.isFinite(late)&&late>0?late:0;
}
// Contato do Financeiro, igual em todas as telas do portal.
export const PORTAL_FINANCE_CONTACT="Financeiro · financeiro@marcelleng.com.br · (81) 98975-1300";
