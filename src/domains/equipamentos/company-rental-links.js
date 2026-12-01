// Sites de clientes são endereços de locação, não obras próprias da locadora.
export const rentalProjectOptions=data=>[
 ...(data?.obras||[]),
 ...(data?.rentalClientSites||[]).filter(site=>site.active!==false).map(site=>({
  ...site,
  id:site.id,name:`${site.sourceCompanyId?.toUpperCase()||'Cliente'} · ${site.label}`,
  status:'active',externalRentalSite:true,
 })),
];

// Projeções recebidas pelo servidor. Não constituem contratos nem receita.
export function counterpartCostRecords(data){
 const records=[],seen=new Set();
 for(const fact of data?.equipmentRentalCostFacts||[]){
  if(!fact.sourceCompanyId||!fact.sourceRentalId||!fact.obraId)continue;
  const identity=`${fact.sourceCompanyId}:${fact.sourceRentalId}`;
  if(seen.has(identity))continue;
  seen.add(identity);records.push(fact);
 }
 return records;
}
