const text=value=>typeof value==="string"?value.trim():"";

export function fieldReportEvidence(report,evidence) {
  const excerpt=text(evidence?.trecho);
  if(!excerpt||excerpt.length>300)return null;
  if(evidence.origem==="relato"&&text(report?.descricao).includes(excerpt)){
    return {origem:"relato",trecho:excerpt};
  }
  const index=evidence.indiceFoto;
  if(evidence.origem==="legenda"&&Number.isInteger(index)&&index>=0&&index<6&&text(report?.fotos?.[index]?.legenda).includes(excerpt)){
    return {origem:"legenda",indiceFoto:index,trecho:excerpt};
  }
  return null;
}

export function reviewableFieldReportSuggestion(report,value) {
  const description=text(value?.descricao);
  const evidence=fieldReportEvidence(report,value?.evidencia);
  if(!description||description.length>500||/[\r\n]/.test(description)||!evidence)return null;
  return {descricao:description,evidencia:evidence};
}

export function appendFieldReportSuggestion(report,suggestion) {
  const proposal=reviewableFieldReportSuggestion(report,suggestion);
  if(!proposal)return null;
  const pending=String(report.pendencias||"");
  const entry=`• ${proposal.descricao}`;
  if(pending.split(/\r?\n/).some(line=>line.trim()===entry))return null;
  return [pending,entry].filter(Boolean).join("\n");
}
