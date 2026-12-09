// The requested profile is an authorization selector, never a credential.
export function resolveOperatorProfile(user, requested){
  if(!user||user.active===false)return null;
  if(requested===undefined||(requested==="compras"&&user.role==="compras"))return user;
  if(requested!=="financeiro"||user.role!=="compras"||user.financeAccess!==true)return null;
  return {...user,role:"financeiro",accessTabs:null};
}
