import {canUseCompanyAccounting} from '../src/domains/financeiro/accounting-indicators.js';
import {podeAcessarAba} from '../src/domains/administracao/abas-acesso.js';
import {OPERATIONAL_COMMAND} from '../src/domains/sync/operational-commands.js';
import {hasGrantedOperationalCommand} from './command-role-policy.js';

export const INTER_STATEMENT_READ_AUDIT='inter_statement_read';

// "role": perfil com acesso contábil; "grant": ação liberada para a pessoa, lida
// sempre do cadastro vigente; "": sem acesso.
export const interStatementAccess=(user,data)=>{
  if(canUseCompanyAccounting(user)&&podeAcessarAba(user,'conc'))return 'role';
  const profile=user?.id&&Array.isArray(data?.usuarios)?data.usuarios.find(item=>item.id===user.id):null;
  return user?.active!==false&&profile&&profile.active!==false&&!user?.obraId&&!profile.obraId&&
    podeAcessarAba(profile,'conc')&&hasGrantedOperationalCommand(OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED,profile)?'grant':'';
};

// Consultar o banco não altera o ERP, por isso o acesso é registrado à parte.
// Guarda quem, conta, período e quantidades; nunca descrição, nome ou valor.
export const recordInterStatementRead=(sql,{companyId,user,access,accountId,start,end,status=200,summary={}})=>sql`
  insert into audit_events(
    company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,
    correlation_id,before_snapshot,after_snapshot,source
  ) values (
    ${companyId},'bank_account',${String(accountId||'')},${INTER_STATEMENT_READ_AUDIT},
    ${String(user.id)},${String(user.nome||user.email||'Sistema')},
    ${crypto.randomUUID()},${sql.json({})}::jsonb,
    ${sql.json({access,start:String(start||''),end:String(end||''),status,checked:Number(summary.checked||0),duplicates:Number(summary.duplicates||0),imported:Number(summary.imported||0)})}::jsonb,
    'api/data'
  )
`;
