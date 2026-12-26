// Novembro de 2026: diarista com encargo de 20%, feriado pago e um dia em outra obra;
// CLT com salário mensal. Usado pela tela de Relatórios, pelo motor e pelo DRE do servidor.
export const laborByEmployeeScenario = () => ({
  config:{laborCharges:{diaristaPercent:20}},
  obras:[{id:"o1",name:"Alameda"},{id:"o2",name:"Horizonte"}],
  employees:[
    {id:"e1",name:"Ana Diarista",active:true,startDate:"2026-01-01",obra:"o1",dailyRate:100},
    {id:"e2",name:"Bruno Mensalista",active:true,startDate:"2026-01-01",obra:"o2",remunerationMode:"clt",monthlySalary:2100},
  ],
  attendance:{e1:{"2026-11-03":{status:"P",obraId:"o1"},"2026-11-04":{status:"P",obraId:"o2"}}},
  advances:[],
});
