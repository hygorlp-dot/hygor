const text=value=>String(value??'').trim();
const signature=row=>`${row.data}:${Math.round(Number(row.valor)*100)}`;
const identities=row=>[...new Set([row.endToEndId,row.fitid,row.interTransactionId].map(text).filter(Boolean))];
const fromInter=row=>Boolean(row.interTransactionId||row.metadadosImportacao?.origem==='inter-api');
const add=(map,key,row)=>{
  if(!map.has(key))map.set(key,new Set());
  map.get(key).add(row);
};

// Only the same account can prove a duplicate. Unassigned movements and
// similar amounts can block the operation until someone verifies the source.
export function interBankIdentityCheck(existing,incoming){
  const importingInter=incoming.some(fromInter);
  const byId=new Map(),bySignature=new Map();
  const interAccounts=new Set();
  for(const row of existing){
    if(!importingInter&&!fromInter(row))continue;
    const account=text(row.contaBancariaId);
    if(fromInter(row))interAccounts.add(account);
    for(const id of identities(row))add(byId,JSON.stringify([account,id]),row);
    add(bySignature,JSON.stringify([account,signature(row)]),row);
  }
  return row=>{
    const account=text(row.contaBancariaId);
    const keys=identities(row);
    const matchedIds=scope=>keys.flatMap(key=>[...(byId.get(JSON.stringify([scope,key]))||[])])
      .filter(other=>fromInter(row)||fromInter(other));
    const matches=new Set(matchedIds(account));
    if(account?matchedIds('').length:[...interAccounts].some(scope=>matchedIds(scope).length))return 'conflict';
    if(account&&matches.size===1){
      const [other]=matches;
      if(signature(row)===signature(other)&&(!row.endToEndId||!other.endToEndId||row.endToEndId===other.endToEndId))return 'duplicate';
      return 'conflict';
    }
    if(matches.size)return 'conflict';
    const accounts=account?[account,'']:interAccounts;
    for(const candidateAccount of accounts){
      const candidates=bySignature.get(JSON.stringify([candidateAccount,signature(row)]))||[];
      for(const other of candidates){
        if(!fromInter(row)&&!fromInter(other))continue;
        if(row.interTransactionId&&other.interTransactionId&&row.interTransactionId!==other.interTransactionId)continue;
        if(row.endToEndId&&other.endToEndId&&row.endToEndId!==other.endToEndId)continue;
        return 'conflict';
      }
    }
    return 'new';
  };
}
