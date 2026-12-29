// Regra semanal do feriado (decisão de 27/12/2026). Os mesmos cenários e os
// mesmos valores esperados são usados na Folha (FolhaView.test.jsx), no motor
// (labor-cost-engine.test.js e attendance-engine.test.js), na obra que paga
// (holiday-obra.test.js) e no DRE do servidor (server/dre-labor-cost.test.js).
//
// Feriado de terça, 12/10/2027; semana de segunda 11/10 a sábado 16/10. Todos
// os lançamentos ficam na 1ª quinzena de outubro (06 a 20/10), então o total
// da quinzena é igual ao total do mês. Diarista de R$ 100, sem VT/VR e sem
// encargo: `total` é o bruto da folha e o custo de mão de obra do DRE.
export const WEEKLY_HOLIDAY = "2027-10-12";
export const WEEKLY_HOLIDAY_PERIOD = { year:2027, month:9, fortnight:"q1" };

const P = (obraId = "o1") => ({ status:"P", obraId });
const justificada = { status:"F", obraId:"o1", faltaJustificada:true, faltaMotivo:"Acompanhou familiar ao hospital" };
const data = ({ attendance, employee = {}, holidays = [] }) => ({
  config:{ paymentHolidays:holidays },
  obras:[{ id:"o1", name:"Alameda" }, { id:"o2", name:"Horizonte" }],
  employees:[{ id:"e1", name:"Ana Diarista", active:true, startDate:"2027-01-01", obra:"o1", dailyRate:100, pixKey:"pix", ...employee }],
  attendance:{ e1:attendance },
  advances:[], changeLog:[],
});

// item: número do item da regra decidida. holiday: feriado conferido no caso.
// reason: "absence" | "no-worked-day" | null (feriado pago). total: R$ da quinzena e do mês.
export const weeklyHolidayCases = [
  { item:3, name:"falta sem justificativa na semana tira o feriado, mesmo sem ser dia vizinho",
    data:() => data({ attendance:{ "2027-10-11":P(), "2027-10-13":P(), "2027-10-14":P(), "2027-10-15":{ status:"F", obraId:"o1" } } }),
    holiday:WEEKLY_HOLIDAY, reason:"absence", absenceDates:["2027-10-15"], total:300 },
  { item:3, name:"meio período, atestado e falta justificada não tiram o feriado",
    data:() => data({ attendance:{ "2027-10-11":P(), "2027-10-13":{ status:"M", obraId:"o1" }, "2027-10-14":{ status:"AT", obraId:"o1" }, "2027-10-15":justificada } }),
    holiday:WEEKLY_HOLIDAY, reason:null, total:350 },
  { item:3, name:"férias e folga não tiram o feriado",
    data:() => data({ attendance:{ "2027-10-11":{ status:"FE", obraId:"o1" }, "2027-10-13":{ status:"FG", obraId:"o1" }, "2027-10-14":P(), "2027-10-15":P() } }),
    holiday:WEEKLY_HOLIDAY, reason:null, total:400 },
  { item:4, name:"falta no dia útil anterior, de outra semana, também tira o feriado",
    data:() => data({ holidays:["2027-10-18"], employee:{ startDate:"2027-10-13" },
      attendance:{ "2027-10-13":P(), "2027-10-14":P(), "2027-10-15":{ status:"F", obraId:"o1" }, "2027-10-19":P(), "2027-10-20":P() } }),
    holiday:"2027-10-18", reason:"absence", absenceDates:["2027-10-15"], total:400 },
  { item:4, name:"falta justificada no dia útil anterior não tira o feriado",
    data:() => data({ holidays:["2027-10-18"], employee:{ startDate:"2027-10-13" },
      attendance:{ "2027-10-13":P(), "2027-10-14":P(), "2027-10-15":justificada, "2027-10-19":P(), "2027-10-20":P() } }),
    holiday:"2027-10-18", reason:null, total:500 },
  { item:5, name:"sem nenhum dia trabalhado na semana não recebe, mesmo sem falta lançada",
    data:() => data({ attendance:{ "2027-10-06":P(), "2027-10-07":P(), "2027-10-08":P() } }),
    holiday:WEEKLY_HOLIDAY, reason:"no-worked-day", total:300 },
  { item:5, name:"semana só com faltas justificadas recebe o feriado",
    data:() => data({ attendance:{ "2027-10-11":justificada, "2027-10-13":justificada, "2027-10-14":justificada, "2027-10-15":justificada } }),
    holiday:WEEKLY_HOLIDAY, reason:null, total:100 },
  { item:5, name:"atestado lançado na semana garante o feriado",
    data:() => data({ attendance:{ "2027-10-13":{ status:"AT", obraId:"o1" } } }),
    holiday:WEEKLY_HOLIDAY, reason:null, total:200 },
  { item:6, name:"dois feriados na mesma semana: uma falta sem justificativa tira os dois",
    data:() => data({ holidays:["2027-10-14"], attendance:{ "2027-10-11":P(), "2027-10-13":P(), "2027-10-15":{ status:"F", obraId:"o1" } } }),
    holiday:"2027-10-14", reason:"absence", absenceDates:["2027-10-15"], lostHolidays:2, total:200 },
  { item:7, name:"falta sem marcação vale como sem justificativa (registro antigo e motivo sem a marcação)",
    data:() => data({ attendance:{ "2027-10-11":"P", "2027-10-13":"P", "2027-10-14":"F", "2027-10-15":{ status:"F", obraId:"o1", faltaMotivo:"motivo sem a marcação" } } }),
    holiday:WEEKLY_HOLIDAY, reason:"absence", absenceDates:["2027-10-14", "2027-10-15"], total:200 },
  { item:8, name:"quem trabalhou no feriado recebe só a diária do feriado",
    data:() => data({ attendance:{ "2027-10-11":P(), [WEEKLY_HOLIDAY]:P(), "2027-10-13":P() } }),
    holiday:WEEKLY_HOLIDAY, reason:null, total:300 },
  { item:9, name:"a obra que paga o feriado continua sendo a do último dia trabalhado",
    data:() => data({ attendance:{ "2027-10-11":P("o2"), "2027-10-13":P() } }),
    holiday:WEEKLY_HOLIDAY, reason:null, total:300, byWork:{ o1:100, o2:200 } },
  { item:10, name:"desligado na semana: falta lançada depois do vínculo não conta",
    data:() => data({ employee:{ endDate:"2027-10-14" },
      attendance:{ "2027-10-11":P(), "2027-10-13":P(), "2027-10-14":P(), "2027-10-15":{ status:"F", obraId:"o1" } } }),
    holiday:WEEKLY_HOLIDAY, reason:null, total:400 },
  { item:10, name:"admitido na semana: falta lançada antes do vínculo não conta",
    data:() => data({ holidays:["2027-10-14"], employee:{ startDate:"2027-10-13" },
      attendance:{ "2027-10-11":{ status:"F", obraId:"o1" }, "2027-10-13":P(), "2027-10-15":P() } }),
    holiday:"2027-10-14", reason:null, total:300 },
];

// Feriados que seguem a regra anterior: o valor é o de antes desta mudança,
// com a regra semanal ligada ou desligada. Nos dois há falta na semana do
// feriado fora dos dias vizinhos, que a regra semanal tiraria.
export const previousRuleHolidayCases = [
  { name:"feriado de 12/10/2026", holiday:"2026-10-12",
    // Folha: 1ª quinzena de outubro de 2026. Motor e DRE: outubro de 2026.
    folha:{ now:[2026, 9, 20], total:300 }, month:{ year:2026, month:9, total:300 },
    data:() => data({ employee:{ startDate:"2026-01-01" },
      attendance:{ "2026-10-09":P(), "2026-10-13":P(), "2026-10-15":{ status:"F", obraId:"o1" } } }) },
  { name:"feriado de 01/01/2027", holiday:"2027-01-01",
    // Folha: 2ª quinzena de dezembro (21/12 a 05/01), com 25/12 e 01/01 pagos.
    // Motor e DRE: janeiro de 2027 (01/01 pago e 04/01 trabalhado).
    folha:{ now:[2026, 11, 28], total:500 }, month:{ year:2027, month:0, total:200 },
    data:() => data({ employee:{ startDate:"2026-01-01" },
      attendance:{ "2026-12-28":P(), "2026-12-29":{ status:"F", obraId:"o1" }, "2026-12-31":P(), "2027-01-04":P() } }) },
];
