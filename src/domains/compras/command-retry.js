// Nova tentativa da mesma janela depois de uma resposta perdida (decisão de 29/12/2026).
// A tela não sabe se a gravação anterior chegou; por isso envia em `payload.retryOf` as chaves das
// tentativas anteriores do mesmo registro novo. A versão divergente só é aceita quando a última
// gravação do registro foi uma dessas tentativas, feita pelo mesmo usuário: se outra pessoa alterou
// depois, o recibo mais recente é dela e a recusa por versão continua.
export const isOwnRetry=(data,command,entityId)=>{
  const keys=command?.payload?.retryOf;
  // Só vale para a criação (versão 0) e para uma lista curta de chaves em texto: edição comum
  // nunca pula a conferência de versão, mesmo com o campo forjado.
  if(Number(command?.expectedVersion)!==0||!Array.isArray(keys)||!keys.length||keys.length>20
    ||keys.some(key=>typeof key!=="string"))return false;
  const last=(Array.isArray(data?.operationalCommandReceipts)?data.operationalCommandReceipts:[])
    .filter(receipt=>String(receipt.entityId)===String(entityId)).at(-1);
  return !!last&&last.type===command.type&&keys.includes(last.idempotencyKey)
    &&String(last.actorId||"")===String(command.actorId||"");
};
