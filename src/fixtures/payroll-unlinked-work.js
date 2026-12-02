export const unlinkedPayrollScenario = () => ({
  config:{},
  employees:[{
    id:"employee",name:"Diarista desvinculado",active:true,startDate:"2026-01-01",
    obra:"",lastObra:"base",dailyRate:200,pixKey:"pix-teste",
  }],
  obras:[{id:"base",name:"BASE DE DADOS"},{id:"old",name:"Obra anterior"}],
  changeLog:[{
    type:"transfer",empId:"employee",date:"2026-11-01",
    fromId:"old",from:"Obra anterior",toId:"",to:"Sem obra",
  }],
  attendance:{},advances:[],
});

export function unlinkedArchiveScenario() {
  const before="2026-11-06",after="2026-11-09",key="2026-11-Q1";
  const data=unlinkedPayrollScenario();
  const employee={...data.employees[0],startDate:before,endDate:after,dailyRate:100};
  const attendance={employee:{[before]:{status:"P"},[after]:{status:"P"}}};
  const changeLog=data.changeLog.map(event=>({...event,date:after}));
  const live={...data,employees:[employee],attendance,changeLog};
  const archiveRows=[{key:`arced_ponto_v1__arq__${key}`,value:{
    meta:{archivedAt:"2026-11-30T14:00:00Z"},attendance,
    employeesSnapshot:[{id:employee.id,obra:"",obraHistory:[],dailyRate:100}],
  }}];
  return {live,archived:{...live,attendance:{},quinzenasArquivadas:{[key]:{}}},archiveRows};
}
