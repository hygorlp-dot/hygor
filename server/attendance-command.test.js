import {describe,expect,it} from "vitest";
import {applyAttendanceCommand,ATTENDANCE_COMMAND} from "./attendance-command.js";

const NOW="2026-07-28T12:00:00.000Z";
const ids=[
  "10000000-0000-4000-8000-000000000001",
  "10000000-0000-4000-8000-000000000002",
  "10000000-0000-4000-8000-000000000003",
  "10000000-0000-4000-8000-000000000004",
  "10000000-0000-4000-8000-000000000005",
];
const operationId=index=>`20000000-0000-4000-8000-${String(index).padStart(12,"0")}`;
const base=()=>({
  obras:[{id:"obra-a",name:"Obra A"},{id:"obra-b",name:"Obra B"}],
  employees:[
    {id:"e-a",name:"Equipe A",obra:"obra-a",active:true,startDate:"2020-01-01"},
    {id:"e-b",name:"Equipe B",obra:"obra-b",active:true,startDate:"2020-01-01"},
  ],
  attendance:{},attendanceLocks:{},unlockRequests:[],changeLog:[],
  config:{attendanceUnlockApproverIds:["rh-aprovador"]},
});
const engineer={id:"eng-a",nome:"Engenheira A",role:"engenheiro",obraId:"obra-a"};
const upsert=(overrides={})=>({
  action:ATTENDANCE_COMMAND.UPSERT,operationId:ids[0],employeeId:"e-a",date:"2026-07-28",
  selectedObraId:"obra-a",record:{status:"P",ot:0,note:"",obraId:"obra-a"},confirmDailyCheck:true,
  ...overrides,
});

describe("comandos granulares do ponto",()=>{
  it("salva somente o registro solicitado e confirma a verificação diária",()=>{
    const result=applyAttendanceCommand(base(),engineer,upsert(),NOW);
    expect(result.ok).toBe(true);
    expect(result.data.attendance).toEqual({"e-a":{"2026-07-28":expect.objectContaining({status:"P",obraId:"obra-a"})}});
    expect(result.data.dailyCheckDate).toBe("2026-07-28");
    expect(result.result).toEqual({
      attendance:[expect.objectContaining({employeeId:"e-a",date:"2026-07-28",obraId:"obra-a"})],
      dailyCheckDate:"2026-07-28",
    });
    expect(JSON.stringify(upsert()).length).toBeLessThan(500);
  });

  // Achado de 02/09/2026: a troca de obra do dia (P1-08 -> CA1-06, por
  // exemplo) "não salvava"/revertia sozinha depois de recarregar, porque
  // api/data.js só gravava a linha da obra NOVA - a cópia na linha da obra
  // ANTIGA nunca era apagada. `previousObraId` é o dado que falta para
  // api/data.js saber qual linha antiga também precisa ser tocada (ver
  // server/attendance-obra-routing.js: groupObraDeparturesByBucket).
  it("o primeiro lançamento do dia não carrega previousObraId (nada para apagar)",()=>{
    const result=applyAttendanceCommand(base(),engineer,upsert(),NOW);
    expect(result.result.attendance[0]).not.toHaveProperty("previousObraId");
  });

  it("uma troca de obra do mesmo dia carrega previousObraId com a obra antiga",()=>{
    const admin={id:"admin-1",nome:"Admin",role:"admin"};
    const primeiro=applyAttendanceCommand(base(),admin,upsert(),NOW);
    const trocado=applyAttendanceCommand(primeiro.data,admin,upsert({
      operationId:ids[1],selectedObraId:"obra-b",record:{status:"P",obraId:"obra-b"},
    }),NOW);
    expect(trocado.ok).toBe(true);
    expect(trocado.result.attendance[0]).toMatchObject({
      employeeId:"e-a",date:"2026-07-28",obraId:"obra-b",previousObraId:"obra-a",
    });
  });

  it("editar sem trocar de obra carrega previousObraId igual ao obraId atual (nada a apagar)",()=>{
    const admin={id:"admin-1",nome:"Admin",role:"admin"};
    const primeiro=applyAttendanceCommand(base(),admin,upsert(),NOW);
    const editado=applyAttendanceCommand(primeiro.data,admin,upsert({
      operationId:ids[1],record:{status:"M",obraId:"obra-a"},
    }),NOW);
    expect(editado.result.attendance[0]).toMatchObject({obraId:"obra-a",previousObraId:"obra-a"});
  });

  it("corrige atestado para presença na mesma obra e registra a mudança na auditoria",()=>{
    const original=applyAttendanceCommand(base(),engineer,upsert({
      record:{status:"AT",obraId:"obra-a",note:"Observação anterior"},
    }),NOW);
    expect(original.ok).toBe(true);
    const corrected=applyAttendanceCommand(original.data,engineer,upsert({
      operationId:ids[1],record:{status:"P",obraId:"obra-a"},
    }),NOW);
    expect(corrected.ok).toBe(true);
    expect(corrected.result.attendance[0]).toMatchObject({
      obraId:"obra-a",previousObraId:"obra-a",record:{status:"P",note:"Observação anterior"},
    });
    expect(corrected.audit.before.attendance.record.status).toBe("AT");
    expect(corrected.audit.after.attendance.record.status).toBe("P");
  });

  it("um lote que muda a obra de um lançamento carrega previousObraId corretamente",()=>{
    const admin={id:"admin-1",nome:"Admin",role:"admin"};
    const primeiro=applyAttendanceCommand(base(),admin,upsert(),NOW);
    const lote=applyAttendanceCommand(primeiro.data,admin,{
      action:ATTENDANCE_COMMAND.BATCH_UPSERT,operationId:ids[1],
      patches:[{employeeId:"e-a",date:"2026-07-28",selectedObraId:"obra-b",record:{status:"P"}}],
    },NOW);
    expect(lote.result.attendance[0]).toMatchObject({obraId:"obra-b",previousObraId:"obra-a"});
  });

  it("impede auditor e engenheiro fora do escopo",()=>{
    expect(applyAttendanceCommand(base(),{...engineer,role:"engenheiro_auditor"},upsert(),NOW))
      .toMatchObject({ok:false,status:403});
    expect(applyAttendanceCommand(base(),{...engineer,role:"engenheiro_auditor"},{
      action:ATTENDANCE_COMMAND.DAILY_CHECK,operationId:ids[4],date:"2026-07-28",
    },NOW)).toMatchObject({ok:false,status:403});
    expect(applyAttendanceCommand(base(),engineer,upsert({
      employeeId:"e-b",selectedObraId:"obra-b",record:{status:"P",obraId:"obra-b"},
    }),NOW)).toMatchObject({ok:false,status:403});
  });

  it("aplica lote de forma atômica e grava a obra explicitamente selecionada",()=>{
    const data=base();
    const command={
      action:ATTENDANCE_COMMAND.BATCH_UPSERT,operationId:ids[1],confirmDailyCheck:true,
      patches:[
        {employeeId:"e-a",date:"2026-07-28",selectedObraId:"obra-a",record:{status:"P"}},
        {employeeId:"inexistente",date:"2026-07-28",selectedObraId:"obra-a",record:{status:"P"}},
      ],
    };
    const invalid=applyAttendanceCommand(data,engineer,command,NOW);
    expect(invalid.ok).toBe(false);
    expect(data.attendance).toEqual({});
    const valid=applyAttendanceCommand(data,engineer,{
      ...command,patches:[command.patches[0]],
    },NOW);
    expect(valid.data.attendance["e-a"]["2026-07-28"].obraId).toBe("obra-a");
  });

  it("operationId torna o comando idempotente",()=>{
    const first=applyAttendanceCommand(base(),engineer,upsert(),NOW);
    const repeated=applyAttendanceCommand(first.data,engineer,upsert({record:{status:"F",obraId:"obra-a"}}),NOW);
    expect(repeated).toMatchObject({ok:true,idempotent:true});
    expect(repeated.data.attendance["e-a"]["2026-07-28"].status).toBe("P");
  });

  it("preserva vinte marcações rápidas sem substituir o histórico",()=>{
    let data=base();
    data.employees=Array.from({length:20},(_,index)=>({
      id:`e-${index}`,name:`Equipe ${index}`,obra:"obra-a",active:true,startDate:"2020-01-01",
    }));
    for(let index=0;index<20;index+=1){
      const result=applyAttendanceCommand(data,engineer,{
        action:ATTENDANCE_COMMAND.UPSERT,operationId:operationId(index),
        employeeId:`e-${index}`,date:"2026-07-28",selectedObraId:"obra-a",
        record:{status:"P",obraId:"obra-a"},
      },NOW);
      expect(result.ok).toBe(true);
      data=result.data;
    }
    expect(Object.keys(data.attendance)).toHaveLength(20);
    expect(Object.values(data.attendance).every(days=>days["2026-07-28"].status==="P")).toBe(true);
  });

  it("gera contexto de auditoria exclusivamente no resultado do servidor",()=>{
    const result=applyAttendanceCommand(base(),engineer,upsert(),NOW);
    expect(result.audit).toMatchObject({
      action:"attendance_upsert",
      before:{attendance:{employeeId:"e-a",date:"2026-07-28",obraId:"obra-a"}},
      after:{attendance:{employeeId:"e-a",date:"2026-07-28",obraId:"obra-a"},operationId:ids[0]},
    });
    expect(result.data.changeLog).toEqual([]);
  });

  it("valida bloqueio usando a obra do lançamento",()=>{
    const data=base();
    data.attendanceLocks["2026-07-28__obra-a"]={id:"2026-07-28__obra-a",obraId:"obra-a",date:"2026-07-28",locked:true};
    expect(applyAttendanceCommand(data,engineer,upsert(),NOW)).toMatchObject({ok:false,status:409});
  });

  it("engenheiro finaliza apenas a própria obra",()=>{
    const command={action:ATTENDANCE_COMMAND.LOCK,operationId:ids[2],obraId:"obra-a",date:"2026-07-28"};
    expect(applyAttendanceCommand(base(),engineer,command,NOW).result.lock).toMatchObject({obraId:"obra-a",locked:true});
    expect(applyAttendanceCommand(base(),engineer,{...command,obraId:"obra-b"},NOW)).toMatchObject({ok:false,status:403});
    expect(applyAttendanceCommand(base(),{id:"rh-1",nome:"RH",role:"rh",obraId:"obra-a"},{...command,obraId:"obra-b"},NOW).result.lock)
      .toMatchObject({obraId:"obra-b",locked:true});
    expect(applyAttendanceCommand(base(),{id:"admin-1",nome:"Admin",role:"admin",obraId:"obra-a"},{...command,obraId:"obra-b"},NOW).result.lock)
      .toMatchObject({obraId:"obra-b",locked:true});
  });

  it("solicitante não aprova a própria liberação",()=>{
    const locked=applyAttendanceCommand(base(),engineer,{
      action:ATTENDANCE_COMMAND.LOCK,operationId:ids[2],obraId:"obra-a",date:"2026-07-28",
    },NOW);
    const requested=applyAttendanceCommand(locked.data,engineer,{
      action:ATTENDANCE_COMMAND.UNLOCK_REQUEST,operationId:ids[3],requestId:"req-1",
      obraId:"obra-a",date:"2026-07-28",employeeId:"e-a",reason:"Correção solicitada pelo RH",
    },NOW);
    expect(requested.result.unlockRequest).toMatchObject({requestedById:"eng-a",status:"pending"});
    expect(applyAttendanceCommand(requested.data,{...engineer,role:"admin"},{
      action:ATTENDANCE_COMMAND.UNLOCK_APPROVE,operationId:ids[4],requestId:"req-1",
    },NOW)).toMatchObject({ok:false,status:403});
    const approved=applyAttendanceCommand(requested.data,{id:"admin-2",nome:"Admin",role:"admin"},{
      action:ATTENDANCE_COMMAND.UNLOCK_APPROVE,operationId:ids[4],requestId:"req-1",
      validMinutes:"inválido",
    },NOW);
    expect(approved.result.unlockRequest).toMatchObject({status:"approved",approvedById:"admin-2"});
    expect(approved.result.unlockRequest.validUntil).toBe("2026-07-28T12:30:00.000Z");
  });
});

// Falta justificada (27/12/2026): marcação do próprio registro "F", com motivo.
describe("falta justificada no registro de ponto",()=>{
  const admin={id:"admin-1",nome:"Admin",role:"admin"};
  const falta=(record,index=1)=>upsert({operationId:operationId(index),record:{status:"F",...record}});
  const registro=result=>result.data.attendance["e-a"]["2026-07-28"];

  it("grava a marcação com o motivo, sem criar situação nova",()=>{
    const result=applyAttendanceCommand(base(),admin,falta({faltaJustificada:true,faltaMotivo:"  Consulta médica do filho  "}),NOW);
    expect(result.ok).toBe(true);
    expect(registro(result)).toMatchObject({status:"F",faltaJustificada:true,faltaMotivo:"Consulta médica do filho"});
    expect(result.audit.after.attendance.record).toMatchObject({faltaJustificada:true});
  });

  it("recusa justificar sem motivo e recusa marcação que não seja verdadeiro ou falso",()=>{
    expect(applyAttendanceCommand(base(),admin,falta({faltaJustificada:true,faltaMotivo:"   "}),NOW))
      .toMatchObject({ok:false,status:400,error:"Informe o motivo para justificar a falta."});
    expect(applyAttendanceCommand(base(),admin,falta({faltaJustificada:"sim",faltaMotivo:"Consulta"}),NOW))
      .toMatchObject({ok:false,status:400});
  });

  it("falta sem a marcação fica sem justificativa, mesmo com motivo enviado",()=>{
    const result=applyAttendanceCommand(base(),admin,falta({faltaMotivo:"Consulta"}),NOW);
    expect(registro(result)).not.toHaveProperty("faltaJustificada");
    expect(registro(result)).not.toHaveProperty("faltaMotivo");
  });

  it("quem reenvia a falta sem o campo (app, lote, tela antiga) mantém a justificativa gravada",()=>{
    const justificada=applyAttendanceCommand(base(),admin,falta({faltaJustificada:true,faltaMotivo:"Consulta"}),NOW);
    const reenviada=applyAttendanceCommand(justificada.data,admin,falta({note:"Avisou por telefone"},2),NOW);
    expect(registro(reenviada)).toMatchObject({status:"F",note:"Avisou por telefone",faltaJustificada:true,faltaMotivo:"Consulta"});
    const lote=applyAttendanceCommand(reenviada.data,admin,{action:ATTENDANCE_COMMAND.BATCH_UPSERT,operationId:operationId(3),
      patches:[{employeeId:"e-a",date:"2026-07-28",selectedObraId:"obra-a",record:{status:"F"}}]},NOW);
    expect(registro(lote)).toMatchObject({faltaJustificada:true,faltaMotivo:"Consulta"});
  });

  it("remove a justificativa a pedido e apaga a marcação quando o dia deixa de ser falta",()=>{
    const justificada=applyAttendanceCommand(base(),admin,falta({faltaJustificada:true,faltaMotivo:"Consulta"}),NOW);
    const removida=applyAttendanceCommand(justificada.data,admin,falta({faltaJustificada:false,faltaMotivo:""},2),NOW);
    expect(registro(removida)).not.toHaveProperty("faltaJustificada");
    const presente=applyAttendanceCommand(justificada.data,admin,upsert({operationId:operationId(3),
      record:{...registro(justificada),status:"P"}}),NOW);
    expect(registro(presente)).toMatchObject({status:"P"});
    expect(registro(presente)).not.toHaveProperty("faltaJustificada");
    expect(registro(presente)).not.toHaveProperty("faltaMotivo");
    // De volta para falta, a marcação antiga não reaparece.
    const faltaDeNovo=applyAttendanceCommand(presente.data,admin,falta({},4),NOW);
    expect(registro(faltaDeNovo)).not.toHaveProperty("faltaJustificada");
  });

  it("engenheiro lança a falta, mas recebe 403 ao justificar, trocar o motivo ou remover a justificativa",()=>{
    const rh={id:"rh-1",nome:"RH",role:"rh"};
    const negado={ok:false,status:403,error:"Somente RH e administrador podem justificar falta ou alterar a justificativa."};
    expect(applyAttendanceCommand(base(),engineer,falta({}),NOW).ok).toBe(true);
    expect(applyAttendanceCommand(base(),engineer,falta({faltaJustificada:true,faltaMotivo:"Consulta"}),NOW)).toMatchObject(negado);
    const justificada=applyAttendanceCommand(base(),rh,falta({faltaJustificada:true,faltaMotivo:"Consulta"}),NOW);
    expect(justificada.ok).toBe(true);
    expect(applyAttendanceCommand(justificada.data,engineer,falta({faltaJustificada:true,faltaMotivo:"Outro motivo"},2),NOW)).toMatchObject(negado);
    expect(applyAttendanceCommand(justificada.data,engineer,falta({faltaJustificada:false},2),NOW)).toMatchObject(negado);
    expect(registro(justificada)).toMatchObject({faltaJustificada:true,faltaMotivo:"Consulta"});
    // Trocar a situação ou apagar o dia também remove a justificativa: o engenheiro não pode.
    expect(applyAttendanceCommand(justificada.data,engineer,upsert({operationId:operationId(2),record:{...registro(justificada),status:"P"}}),NOW)).toMatchObject(negado);
    expect(applyAttendanceCommand(justificada.data,engineer,upsert({operationId:operationId(2),record:{status:""}}),NOW)).toMatchObject(negado);
    expect(applyAttendanceCommand(justificada.data,rh,upsert({operationId:operationId(2),record:{...registro(justificada),status:"P"}}),NOW).ok).toBe(true);
    // Reenviar a falta como estava (observação, tela antiga) não é justificar.
    const observacao=applyAttendanceCommand(justificada.data,engineer,falta({...registro(justificada),note:"Avisou"},2),NOW);
    expect(observacao.ok).toBe(true);
    expect(registro(observacao)).toMatchObject({note:"Avisou",faltaJustificada:true,faltaMotivo:"Consulta"});
    // Falta ainda sem justificativa: o engenheiro continua trocando a situação.
    const simples=applyAttendanceCommand(base(),engineer,falta({}),NOW);
    expect(applyAttendanceCommand(simples.data,engineer,upsert({operationId:operationId(3),record:{status:"P"}}),NOW).ok).toBe(true);
  });

  it("perfil sem permissão de ponto não justifica falta",()=>{
    expect(applyAttendanceCommand(base(),{id:"fin",role:"financeiro"},falta({faltaJustificada:true,faltaMotivo:"Consulta"}),NOW))
      .toMatchObject({ok:false,status:403});
  });
});
