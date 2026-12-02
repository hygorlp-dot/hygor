import { describe, expect, it } from "vitest";
import { canManageAttendanceWorkforce, resolveAttendanceObraId, resolveEmployeeAttendanceObraId, resolveHistoricalEmployeeObraId, resolveHolidayObraId } from "./permissions";

describe("escopo operacional do ponto", () => {
  it("usa a obra selecionada quando o trabalhador está emprestado", () => {
    expect(resolveAttendanceObraId({
      record: null,
      selectedObraId: "obra-destino",
      employeeObraId: "obra-lotacao",
    })).toBe("obra-destino");
  });

  it("a obra explicitamente selecionada prevalece sobre a lotação anterior", () => {
    expect(resolveAttendanceObraId({
      record: { status:"P", obraId:"obra-historica" },
      selectedObraId: "obra-atual",
      employeeObraId: "obra-lotacao",
    })).toBe("obra-atual");
  });

  it("preserva a obra gravada quando não há seleção explícita", () => {
    expect(resolveAttendanceObraId({
      record: { status:"P", obraId:"obra-historica" },
      selectedObraId: "all",
      employeeObraId: "obra-lotacao",
    })).toBe("obra-historica");
  });

  it("reconstrói a lotação histórica sem mover o passado após transferência",()=>{
    const employee={id:"e-1",obra:"obra-nova"};
    const historical=resolveHistoricalEmployeeObraId({
      employee,date:"2026-07-10",obras:[{id:"obra-antiga",name:"Obra antiga"}],
      transferEvents:[{type:"transfer",empId:"e-1",date:"2026-07-20",fromId:"obra-antiga",toId:"obra-nova"}],
    });
    expect(historical).toBe("obra-antiga");
    expect(resolveAttendanceObraId({historicalObraId:historical,employeeObraId:employee.obra})).toBe("obra-antiga");
  });

  it("usa a lotação somente na visão de todas as obras", () => {
    expect(resolveAttendanceObraId({
      selectedObraId: "all",
      employeeObraId: "obra-lotacao",
    })).toBe("obra-lotacao");
  });

  it("preserva a lotação anterior, o intervalo sem obra e a nova lotação", () => {
    const employee={
      id:"e",obra:"nova",lastObra:"base",
      obraHistory:[
        {date:"2026-11-01",fromObraId:"antiga",toObraId:""},
        {date:"2026-11-09",fromObraId:"",toObraId:"nova"},
      ],
    };
    const obra=date=>resolveEmployeeAttendanceObraId({employee,date});
    expect(obra("2026-10-30")).toBe("antiga");
    expect(obra("2026-11-01")).toBe("");
    expect(obra("2026-11-06")).toBe("");
    expect(obra("2026-11-09")).toBe("nova");
  });

  it("usa a obra do último dia trabalhado mesmo após o desvínculo", () => {
    const employee={id:"e",obra:"",lastObra:"base"};
    const transfer={type:"transfer",empId:"e",date:"2026-11-01",fromId:"antiga",toId:"",to:"Sem obra"};
    const data={changeLog:[transfer],attendance:{e:{"2026-11-19":{status:"P",obraId:"emprestada"}}}};
    expect(resolveHolidayObraId({data,employee,holidayIso:"2026-11-20"})).toBe("emprestada");
    expect(resolveHolidayObraId({data:{...data,attendance:{e:{"2026-11-20":{status:"P",obraId:"emprestada"}}}},employee,holidayIso:"2026-11-20"})).toBe("");
  });

  it("preserva a última obra em cadastro antigo sem evento de desvínculo", () => {
    const employee={id:"e",obra:"",lastObra:"base"};
    expect(resolveEmployeeAttendanceObraId({employee,date:"2026-11-06"})).toBe("base");
  });

  it("não oferece movimentação cadastral ao engenheiro de campo", () => {
    expect(canManageAttendanceWorkforce("engenheiro")).toBe(false);
    expect(canManageAttendanceWorkforce("rh")).toBe(true);
    expect(canManageAttendanceWorkforce("admin")).toBe(true);
  });
});
