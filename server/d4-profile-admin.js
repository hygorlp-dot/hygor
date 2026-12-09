import {canManageD4Profiles,d4RestrictionsFor} from '../src/domains/administracao/d4-action-restrictions.js';

export const D4_PROFILE_AUDIT = 'd4_profile_restrictions_changed';

const failure=(status,error)=>({kind:'error',status,error});
const isActionList=value=>Array.isArray(value)&&d4RestrictionsFor({d4ActionRestrictions:value}).length===value.length;

export function d4ProfileAccess(data,actorId,targetId) {
  const users=data.usuarios||[];
  if(!canManageD4Profiles(users.find(user=>user.id===actorId))){
    return failure(403,'Somente o administrador com acesso geral na empresa pode gerenciar restrições.');
  }
  const target=users.find(user=>user.id===targetId);
  if(!target)return failure(404,'Membro não encontrado nesta empresa.');
  return {kind:'profile',profile:{
    id:target.id,name:target.nome,
    role:target.role,obraId:target.obraId||'',active:target.active!==false,
    tabs:Array.isArray(target.accessTabs)?[...target.accessTabs].sort():null,
    restrictions:d4RestrictionsFor(target),
  }};
}

export function applyD4ProfileRestrictions(data,actorId,{targetUserId,expected,restrictions,reason}) {
  const result=d4ProfileAccess(data,actorId,targetUserId);
  if(result.kind==='error')return result;
  const {profile}=result;
  const motive=typeof reason==='string'?reason.trim():'';
  if(!isActionList(restrictions)||!isActionList(expected?.restrictions)||!motive||motive.length>500){
    return failure(400,'Confira as ações e informe um motivo de até 500 caracteres.');
  }
  const next=[...restrictions].sort();
  const sameList=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
  if(expected.role!==profile.role||expected.obraId!==profile.obraId||expected.active!==profile.active||
    !sameList(expected.tabs,profile.tabs)){
    return failure(409,'O perfil ou o escopo do membro mudou. Recarregue a configuração antes de confirmar.');
  }
  if(sameList(next,profile.restrictions))return {kind:'unchanged',profile};
  if(!sameList([...expected.restrictions].sort(),profile.restrictions)){
    return failure(409,'As restrições mudaram. Recarregue a configuração antes de confirmar.');
  }
  return {
    kind:'save',
    profile:{...profile,restrictions:next},
    data:{...data,usuarios:data.usuarios.map(user=>user.id===profile.id?{...user,d4ActionRestrictions:next}:user)},
    before:{userId:profile.id,restrictions:profile.restrictions},
    after:{userId:profile.id,restrictions:next,reason:motive},
  };
}
