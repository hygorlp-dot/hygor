import {isAdvanceActive} from './advance-commands.js';
import {employeeComplianceStatus} from './compliance.js';
import {employeeLifecycleStatus} from './employee-commands.js';
import {laborArea} from './labor-area.js';
import {remunerationModeOnDate} from './remuneration-mode.js';
import {WORKER_TRAINING_TYPES} from '../seguranca/constants.js';

const normalized=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const positive=value=>Number.isFinite(Number(value))&&Number(value)>0?Number(value):null;
export const EMPLOYEE_STATUS_LABELS={ativo:'Ativo',desligamento_agendado:'Desligamento agendado',desligado:'Desligado',arquivado:'Arquivado'};
const modes={daily:'Diária',clt:'CLT mensal',mei:'Contrato MEI'};

// Projeção de consulta: não estima folha, custo, descontos ou saldo a pagar.
export function employeeDirectoryRow(employee,works,{asOf,canReadPay=false}={}){
  const lifecycle=employeeLifecycleStatus(employee,asOf),mode=remunerationModeOnDate(employee,asOf);
  const area=laborArea(employee),work=works.find(item=>String(item.id)===String(employee.obra));
  const unassigned=!employee.obra&&area!=='central';
  const documentation=employeeComplianceStatus(employee,asOf);
  const dates=[employee.examExpiresAt,...WORKER_TRAINING_TYPES.map(item=>employee.trainings?.[item.key]?.expiresAt)].filter(Boolean);
  const amount=canReadPay?(mode==='clt'?(positive(employee.monthlySalary)??positive(employee.cltPayroll?.profile?.salary)):positive(mode==='mei'?employee.meiMonthlyValue:employee.dailyRate)):null;
  const incomplete=[!employee.role&&'Função não informada',!employee.startDate&&'Admissão não informada',canReadPay&&amount===null&&'Remuneração não informada'].filter(Boolean);
  const issues=[...documentation.expired.map(name=>`${name} vencido`),unassigned&&'Sem lotação',...incomplete].filter(Boolean);
  return {employee,lifecycle,mode,modeLabel:modes[mode],amount,unit:mode==='daily'?'dia':'mês',area,unassigned,
    workLabel:work?.name||(employee.obra?'Lotação não localizada':area==='central'?'Administração Central':'Sem lotação'),
    documentation:{...documentation,recorded:dates.length},incomplete,issues,
    needsAttention:!['desligado','arquivado'].includes(lifecycle)&&issues.length>0};
}

export function buildEmployeeDirectory(data,{asOf,canReadPay=false,search='',work='all',status='ativo',pending='all',mode='all'}={}){
  const all=(data.employees||[]).map(employee=>employeeDirectoryRow(employee,data.obras||[],{asOf,canReadPay}));
  const query=normalized(search).trim();
  const comAdiantamento=new Set((data.advances||[]).filter(isAdvanceActive).map(item=>item.empId));
  const scope=all.filter(row=>(work==='all'||(work==='__administrativo__'&&row.area==='central')||(work==='__sem_obra__'&&row.unassigned)||row.employee.obra===work||row.employee.lastObra===work)
    &&normalized([row.employee.name,row.employee.role,row.employee.cpf,row.employee.phone].join(' ')).includes(query)
    &&(mode==='all'||row.mode===mode));
  const counts={ativo:0,desligamento_agendado:0,desligado:0,arquivado:0};
  for(const row of scope)counts[row.lifecycle]=(counts[row.lifecycle]||0)+1;
  const rows=scope.filter(row=>(status==='todos'||row.lifecycle===status)
    &&(pending==='all'||(pending==='documents'&&row.documentation.expired.length>0)||(pending==='expiring'&&row.documentation.expiring.length>0)||(pending==='no_dates'&&!row.documentation.recorded)||(pending==='advances'&&comAdiantamento.has(row.employee.id))||(pending==='no_pix'&&!String(row.employee.pixKey||'').trim())||(pending==='unassigned'&&row.unassigned)||(pending==='attention'&&row.needsAttention)))
    .sort((a,b)=>a.employee.name.localeCompare(b.employee.name,'pt-BR'));
  return {all,rows,scope,counts,total:scope.length,attention:scope.filter(row=>row.needsAttention).length,undated:scope.filter(row=>row.lifecycle==='ativo'&&!row.documentation.recorded).length,
    unassigned:scope.filter(row=>row.unassigned&&row.lifecycle==='ativo').length};
}
