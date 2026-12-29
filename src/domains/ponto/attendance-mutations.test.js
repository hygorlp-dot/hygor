import { describe,expect,it } from "vitest";
import { applyAttendanceServerResult, applyAttendanceStatus,applyAttendanceStatusBatch } from "./attendance-mutations";

describe("mutações de ponto",()=>{
  it("permite ao primeiro clique confirmar a equipe e lançar a presença",()=>{
    const data={attendance:{},dailyCheckDate:""};
    const next=applyAttendanceStatus({
      data,
      employeeId:"func-1",
      date:"2026-07-28",
      currentDate:"2026-07-28",
      status:"P",
      obraId:"obra-isabela",
    });

    expect(next.dailyCheckDate).toBe("2026-07-28");
    expect(next.attendance["func-1"]["2026-07-28"]).toMatchObject({
      status:"P",
      obraId:"obra-isabela",
    });
    expect(data.attendance).toEqual({});
  });

  it("remove horas contraditórias ao marcar falta",()=>{
    const data={
      attendance:{
        "func-1":{
          "2026-07-28":{
            status:"P",
            obraId:"obra-michelly",
            ot:2,
            entrada:"07:00",
            saida:"17:00",
            workedMinutes:540,
          },
        },
      },
      dailyCheckDate:"",
    };
    const next=applyAttendanceStatus({
      data,
      employeeId:"func-1",
      date:"2026-07-28",
      currentDate:"2026-07-28",
      status:"F",
      obraId:"obra-michelly",
    });

    expect(next.attendance["func-1"]["2026-07-28"]).toMatchObject({
      status:"F",
      obraId:"obra-michelly",
      ot:0,
      entrada:"",
      saida:"",
      workedMinutes:0,
    });
  });

  it("marca toda a equipe na obra sem apagar apontamentos anteriores",()=>{
    const data={
      attendance:{
        "func-1":{"2026-07-27":{status:"P",obraId:"obra-isabela"}},
      },
      dailyCheckDate:"",
    };
    const next=applyAttendanceStatusBatch({
      data,
      employees:[{id:"func-1"},{id:"func-2"}],
      date:"2026-07-28",
      currentDate:"2026-07-28",
      status:"P",
      obraId:"obra-isabela",
    });

    expect(next.dailyCheckDate).toBe("2026-07-28");
    expect(next.attendance["func-1"]["2026-07-27"].status).toBe("P");
    expect(next.attendance["func-1"]["2026-07-28"].status).toBe("P");
    expect(next.attendance["func-2"]["2026-07-28"]).toMatchObject({
      status:"P",
      obraId:"obra-isabela",
    });
  });

  it("aplica somente os fatos confirmados devolvidos pelo servidor",()=>{
    const data={attendance:{e1:{"2026-07-27":{status:"P",obraId:"o1"}}},attendanceLocks:{},unlockRequests:[]};
    const next=applyAttendanceServerResult(data,{
      attendance:[{employeeId:"e1",date:"2026-07-28",record:{status:"F",obraId:"o1"}}],
      dailyCheckDate:"2026-07-28",
      lock:{id:"2026-07-28__o1",obraId:"o1",date:"2026-07-28",locked:true},
    });
    expect(next.attendance.e1["2026-07-27"].status).toBe("P");
    expect(next.attendance.e1["2026-07-28"]).toMatchObject({status:"F",obraId:"o1"});
    expect(next.dailyCheckDate).toBe("2026-07-28");
    expect(next.attendanceLocks["2026-07-28__o1"].locked).toBe(true);
  });

  it("a justificativa acompanha a falta e é apagada quando o dia deixa de ser falta",()=>{
    const data={attendance:{"func-1":{"2026-07-28":{status:"F",obraId:"obra",faltaJustificada:true,faltaMotivo:"Consulta"}}}};
    const trocar=status=>applyAttendanceStatus({data,employeeId:"func-1",date:"2026-07-28",status,obraId:"obra",toggle:false})
      .attendance["func-1"]["2026-07-28"];
    expect(trocar("F")).toMatchObject({status:"F",faltaJustificada:true,faltaMotivo:"Consulta"});
    expect(trocar("P")).not.toHaveProperty("faltaJustificada");
    expect(trocar("P")).not.toHaveProperty("faltaMotivo");
  });
});

