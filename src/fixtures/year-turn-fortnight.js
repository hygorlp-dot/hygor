// 2ª quinzena de dezembro de 2026 (21/12 a 05/01/2027): diarista de R$ 100, sem
// VT/VR e sem encargo. Três dias trabalhados (R$ 300) e os feriados de 25/12 e
// de 01/01 (R$ 200). Usado pela Folha, pelo motor, pelo DRE do servidor e pela
// sugestão de pagamento da Conciliação: todos precisam dar R$ 500 na quinzena.
// Por mês nada muda: dezembro R$ 300 (28/12, 31/12 e 25/12) e janeiro R$ 200.
export const yearTurnFortnightExpected = Object.freeze({ fortnight:500, december:300, january:200 });
export const yearTurnFortnightScenario = () => ({
  config:{},
  obras:[{ id:"o1", name:"Alameda" }],
  employees:[{ id:"e1", name:"Ana Diarista", active:true, startDate:"2026-01-01", obra:"o1", dailyRate:100, pixKey:"pix" }],
  attendance:{ e1:{
    "2026-12-28":{ status:"P", obraId:"o1" }, "2026-12-29":{ status:"F", obraId:"o1" },
    "2026-12-31":{ status:"P", obraId:"o1" }, "2027-01-04":{ status:"P", obraId:"o1" },
  } },
  advances:[], changeLog:[],
});
