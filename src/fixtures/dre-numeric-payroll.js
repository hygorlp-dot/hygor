// Cenário auditável e fictício. Percentuais zerados não representam regra fiscal.
export const dreNumericPayroll = () => ({
  config:{laborCharges:{inssPatronalPercent:20,ratPercent:0,terceirosPercent:0,fgtsPercent:0,multaFgtsPercent:0,provisionar13Ferias:false}},
  employees:[{id:"qa-adm",active:true,obra:"",remunerationMode:"clt",monthlySalary:10000,startDate:"2026-07-01"}],
});
