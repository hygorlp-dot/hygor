import {hashPortalPassword,normalizePortalEmail,validPortalPassword} from "./client-portal-auth.js";
import {buildClientPortalPublicationRows} from "./client-portal-publication.js";
import {clientPortalPermissions} from "./client-portal-policy.js";
import {readPortalDashboard} from "./client-portal-dashboard.js";

const PROFILES=new Set(["owner","spouse","representative","financial","external_architect","observer"]);
export async function executeClientPortalAdmin({db,companyId,data,actor,body={}}) {
  if(actor?.role!=="admin")return {status:403,error:"Apenas administradores podem gerenciar acessos de clientes."};
  const operation=String(body.operation||"list"),projectId=String(body.obraId||"");
  if(!data.obras?.some(item=>String(item.id)===projectId))return {status:404,error:"Obra não encontrada."};
  if(actor.obraId&&String(actor.obraId)!==projectId)return {status:403,error:"Você não possui acesso a esta obra."};
  if(operation==="list"){
    const {data:memberships,error}=await db.from("client_portal_project_memberships")
      .select("id,portal_user_id,profile,active,client_portal_users!inner(email,phone,status,last_login_at)")
      .eq("company_id",companyId).eq("project_id",projectId).order("created_at",{ascending:false});
    if(error)throw error;
    return {status:200,ok:true,accesses:(memberships||[]).map(item=>{
      const client=Array.isArray(item.client_portal_users)?item.client_portal_users[0]:item.client_portal_users;
      return {id:item.id,userId:item.portal_user_id,profile:item.profile,active:item.active,email:client?.email||"",phone:client?.phone||"",status:client?.status||"",lastLoginAt:client?.last_login_at||""};
    })};
  }
  // Prévia do administrador: a mesma montagem do acesso do cliente
  // (readPortalDashboard), com as permissões do perfil escolhido. Somente
  // leitura: não cria usuário, sessão nem publicação.
  if(operation==="view"){
    const profile=String(body.profile||"owner");
    if(!PROFILES.has(profile))return {status:400,error:"Perfil de cliente inválido."};
    const permissions=clientPortalPermissions({profile});
    const user={id:`previa-administrador:${actor.id}`,profile,projectIds:[projectId],permissions:Object.keys(permissions).filter(capability=>permissions[capability])};
    try{
      const view=await readPortalDashboard(db,projectId,user,permissions,{month:body.month});
      if(!view)return {status:404,code:"PORTAL_NOT_PUBLISHED",error:"Esta obra ainda não tem dados publicados. Use Atualizar dados publicados e abra a prévia de novo."};
      return {status:200,ok:true,profile,permissions,portal:view.portal};
    }catch(error){
      if(error?.status===404)return {status:404,code:"PORTAL_SUSPENDED",error:"O portal desta obra está desativado. Ative o portal para ver o que o cliente consulta."};
      if(error?.status===400)return {status:400,error:"Escolha um mês válido até o mês atual."};
      throw error;
    }
  }
  if(!["provision","revoke","publish","suspend","preview"].includes(operation))return {status:400,error:"Operação de portal inválida."};
  let values={};
  if(operation==="provision"){
    const email=normalizePortalEmail(body.email),password=String(body.password||""),profile=String(body.profile||"owner");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return {status:400,error:"Informe um e-mail válido."};
    if(!validPortalPassword(password))return {status:400,error:"A senha inicial deve ter ao menos 12 caracteres, letras e números."};
    if(!PROFILES.has(profile))return {status:400,error:"Perfil de cliente inválido."};
    // Cadastrar de novo redefine a senha da pessoa em todas as obras. Quem administra uma obra só
    // não pode fazer isso com quem também acessa outra: passaria a entrar no portal como esse cliente.
    if(actor.obraId){
      const {data:existing,error:lookupError}=await db.from("client_portal_users").select("id").eq("company_id",companyId).eq("email",email).maybeSingle();
      if(lookupError)throw lookupError;
      if(existing){
        const {data:others,error:othersError}=await db.from("client_portal_project_memberships").select("project_id").eq("company_id",companyId).eq("portal_user_id",existing.id);
        if(othersError)throw othersError;
        if((others||[]).some(item=>String(item.project_id)!==projectId))return {status:403,error:"Este e-mail já acessa o portal de outra obra. Peça a um administrador geral para incluir esta obra."};
      }
    }
    values={email,password_hash:hashPortalPassword(password),profile,phone:String(body.phone||"").trim()};
  }
  if(operation==="revoke"){
    if(!body.membershipId)return {status:400,error:"Informe o acesso que deseja revogar."};
    values={membership_id:String(body.membershipId)};
  }
  if(operation==="publish"||operation==="preview"){
    values={rows:buildClientPortalPublicationRows({data,projectId})};
    if(operation==="preview")return {status:200,ok:true,domains:Object.fromEntries([...new Set(values.rows.map(row=>row.domain))].map(domain=>[domain,values.rows.filter(row=>row.domain===domain).length]))};
  }
  const {error}=await db.rpc("client_portal_manage",{p_company_id:companyId,p_project_id:projectId,p_actor_id:String(actor.id),p_operation:operation,p_values:values});
  if(error)throw error;
  return {status:200,ok:true};
}
