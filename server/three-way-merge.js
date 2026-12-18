const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
const object=value=>Boolean(value)&&typeof value==="object"&&!Array.isArray(value);

// Aplica apenas a intenção representada por `incoming` em relação a `base`
// sobre o estado autoritativo `current`. Isso é obrigatório mesmo quando não
// houve concorrência: `base` e `incoming` podem ser projeções por papel/obra,
// enquanto `current` contém registros que o cliente nunca recebeu.
export const mergeThreeWay=(base,incoming,current)=>{
  if(same(incoming,base))return current;
  if(same(current,base))return incoming;
  if(Array.isArray(incoming)&&Array.isArray(current)&&Array.isArray(base)){
    const identifiable=[...base,...incoming,...current]
      .every(item=>object(item)&&item.id!=null);
    if(!identifiable)return incoming;
    const baseById=new Map(base.map(item=>[String(item.id),item]));
    const incomingById=new Map(incoming.map(item=>[String(item.id),item]));
    const currentById=new Map(current.map(item=>[String(item.id),item]));
    const order=[...current.map(item=>String(item.id)),...incoming.map(item=>String(item.id))]
      .filter((id,index,ids)=>ids.indexOf(id)===index);
    const output=order.flatMap(id=>{
      const original=baseById.get(id);
      const requested=incomingById.get(id);
      const stored=currentById.get(id);
      if(original&&!requested)return same(stored,original)?[]:(stored?[stored]:[]);
      if(!requested)return stored?[stored]:[];
      // `original` existente e `stored` ausente significa que outro cliente
      // já excluiu este registro no estado autoritativo. Não ressuscitar o
      // registro excluído só porque `incoming` ainda carrega uma cópia
      // desatualizada (ex.: pedido cancelado por outro usuário).
      if(!stored)return original?[]:[requested];
      return [mergeThreeWay(original,requested,stored)];
    });
    const commonBefore=base.map(item=>String(item.id)).filter(id=>incomingById.has(id));
    const commonAfter=incoming.map(item=>String(item.id)).filter(id=>baseById.has(id));
    if(!same(commonBefore,commonAfter)){
      const rank=new Map(incoming.map((item,index)=>[String(item.id),index]));
      const ordered=output.filter(item=>rank.has(String(item.id)))
        .sort((a,b)=>rank.get(String(a.id))-rank.get(String(b.id)));
      let index=0;
      return output.map(item=>rank.has(String(item.id))?ordered[index++]:item);
    }
    return output;
  }
  if(object(incoming)&&object(current)){
    const output={};
    const keys=new Set([
      ...Object.keys(base||{}),...Object.keys(current),...Object.keys(incoming),
    ]);
    // Registro identificado (tem `id`): campo ausente no servidor não é
    // "excluído por outro cliente", é campo que nunca foi gravado. A tela
    // preenche padrões ao normalizar (ex.: `obra.portalCliente`), então a
    // base chega com um valor que o servidor não tem. Quando o usuário altera
    // esse campo, a alteração vale. Mapas sem `id` (ponto por dia) seguem a
    // regra de exclusão autoritativa abaixo.
    const record=current.id!=null;
    keys.forEach(key=>{
      const neverStored=record&&!Object.prototype.hasOwnProperty.call(current,key);
      output[key]=neverStored&&!same(incoming[key],base?.[key])
        ?incoming[key]
        :mergeThreeWay(base?.[key],incoming[key],current[key]);
    });
    return output;
  }
  // Mesma lógica de exclusão autoritativa para valores não-array/objeto
  // (ex.: entrada de ponto de um dia específico removida por outro cliente).
  if(current===undefined&&base!==undefined)return undefined;
  return incoming;
};
