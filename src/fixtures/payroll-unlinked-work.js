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
