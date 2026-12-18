import { describe, expect, it } from "vitest";
import {
  applyProjectCommand,
  PROJECT_COMMAND,
} from "./project-commands.js";

const command = (type, payload, expectedVersion = 0) => ({
  type,
  payload,
  expectedVersion,
  idempotencyKey:"project-command-key-0001",
  actorId:"admin-1",
  actorName:"Administrador",
});

it("desvincula só a capa confirmada",()=>{
  const type=PROJECT_COMMAND.PROJECT_COVER_REMOVED;
  const obra={id:"i-8",capaUrl:"capa-anterior",oneDriveFolderId:"pasta-existente",contrato:"contrato-existente"};
  const data={obras:[obra,{id:"outra",capaUrl:"outra-capa"}],documentos:[{id:"doc",obraId:obra.id}]};
  const request=command(type,{projectId:obra.id,expectedCover:obra.capaUrl});
  expect(applyProjectCommand(data,request)).toEqual({ok:true,entityId:obra.id,data:{...data,obras:[{...obra,capaUrl:""},data.obras[1]]}});
  expect(applyProjectCommand(data,{...request,payload:{...request.payload,expectedCover:"imagem-antiga"}})).toMatchObject({ok:false});
});

describe("comandos transacionais de obra", () => {
  it('preserva as opções explícitas da taxa e exige categoria existente para engenharia',()=>{
    const project={id:'admin-work',name:'Obra administrativa',contractType:'admin_only',adminPercentage:12,adminBaseEquipamentos:false,adminBaseEngenhariaCampo:false,adminFieldEngineeringCategoryId:'engenharia_campo'};
    const data={obras:[],categoriasDesp:[{v:'engenharia_campo',l:'Engenharia de campo'}]};
    const result=applyProjectCommand(data,command(PROJECT_COMMAND.PROJECT_SAVED,{project}));
    expect(result.ok).toBe(true);expect(result.data.obras[0]).toMatchObject({adminBaseEquipamentos:false,adminBaseEngenhariaCampo:false,adminFieldEngineeringCategoryId:'engenharia_campo'});
    expect(applyProjectCommand({obras:[]},command(PROJECT_COMMAND.PROJECT_SAVED,{project})).ok).toBe(false);
  });
  it("cria e versiona os dados contratuais da obra", () => {
    const result = applyProjectCommand(
      { obras:[] },
      command(PROJECT_COMMAND.PROJECT_SAVED, {
        project:{
          id:"obra-1", name:"B2-04", contractValue:1358000,
          adminPercentage:10, hasCaixa:true, contractStart:"2026-07-01",
          contractEnd:"2027-12-30",
        },
      }),
      "2026-07-30T12:00:00.000Z",
    );
    expect(result.ok).toBe(true);
    expect(result.data.obras[0]).toMatchObject({
      id:"obra-1", name:"B2-04", contractValue:1358000,
      adminPercentage:10, hasCaixa:true, version:1,
      updatedById:"admin-1",
    });
  });

  it("recusa versão antiga e valores contratuais inválidos", () => {
    const data = { obras:[{ id:"obra-1", name:"B2-04", version:2 }] };
    expect(applyProjectCommand(
      data,
      command(PROJECT_COMMAND.PROJECT_SAVED, {
        project:{ id:"obra-1", name:"B2-04", contractValue:10 },
      }, 1),
    )).toMatchObject({ ok:false });
    expect(applyProjectCommand(
      { obras:[] },
      command(PROJECT_COMMAND.PROJECT_SAVED, {
        project:{ id:"obra-2", name:"K1-02", contractValue:-1 },
      }),
    )).toMatchObject({ ok:false });
  });

  it("exclui somente obra sem histórico e com a versão atual", () => {
    const data = { obras:[{ id:"obra-1", name:"B2-04", version:3 }] };
    const result = applyProjectCommand(
      data,
      command(PROJECT_COMMAND.PROJECT_DELETED, { projectId:"obra-1" }, 3),
    );
    expect(result.ok).toBe(true);
    expect(result.data.obras).toEqual([]);

    const linked = {
      ...data,
      payments:[{ id:"p-1", obraId:"obra-1" }],
    };
    expect(applyProjectCommand(
      linked,
      command(PROJECT_COMMAND.PROJECT_DELETED, { projectId:"obra-1" }, 3),
    )).toMatchObject({ ok:false });
  });

  it("não exclui obra que recebeu material transferido de outra obra (E1.1)", () => {
    const data = {
      obras:[{ id:"obra-1", name:"B2-04", version:3 }, { id:"obra-2", name:"B3-01", version:1 }],
      movEstoque:[{ id:"t1", obraId:"obra-2", obraDestinoId:"obra-1", tipo:"transferencia_saida", qtd:10 }],
    };
    expect(applyProjectCommand(data, command(PROJECT_COMMAND.PROJECT_DELETED, { projectId:"obra-1" }, 3))).toMatchObject({ ok:false });
  });

  it("salva fases de forma versionada, preserva as obras e registra auditoria", () => {
    const data={
      fases:[{id:"antiga",nome:"Antiga",ordem:0}],
      fasesVersion:2,
      obras:[{id:"obra-1",name:"B2-04",faseId:"removida"}],
    };
    const result=applyProjectCommand(data,command(PROJECT_COMMAND.PROJECT_PHASES_SAVED,{phases:[
      {id:"execucao",nome:"Execução",ordem:9},
      {id:"entrega",nome:"Entrega",ordem:3},
    ]},2),"2026-08-05T12:00:00.000Z");
    expect(result).toMatchObject({ok:true,data:{fasesVersion:3}});
    expect(result.data.fases.map(item=>item.ordem)).toEqual([0,1]);
    expect(result.data.obras[0].faseId).toBe("execucao");
    expect(result.data.projectPhaseAudit.at(-1)).toMatchObject({byId:"admin-1",at:"2026-08-05T12:00:00.000Z"});
  });

  it("recusa conflitos e fases inválidas sem alterar o estado", () => {
    const data={fases:[{id:"atual",nome:"Atual",ordem:0}],fasesVersion:4,obras:[]};
    expect(applyProjectCommand(data,command(PROJECT_COMMAND.PROJECT_PHASES_SAVED,{phases:[{id:"nova",nome:"Nova"}]},3))).toMatchObject({ok:false});
    expect(applyProjectCommand(data,command(PROJECT_COMMAND.PROJECT_PHASES_SAVED,{phases:[]},4))).toMatchObject({ok:false});
  });

  it("registra mudança de fase no histórico operacional da obra", () => {
    const data={obras:[{id:"obra-1",name:"B2-04",faseId:"planejamento",version:1}]};
    const result=applyProjectCommand(data,command(PROJECT_COMMAND.PROJECT_SAVED,{project:{id:"obra-1",name:"B2-04",faseId:"execucao"}},1),"2026-08-05T13:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.obras[0].operationalHistory).toContainEqual(expect.objectContaining({type:"phase_changed",from:"planejamento",to:"execucao"}));
  });
});

it("engenharia edita o cadastro sem alterar contrato nem criar obra",()=>{
  const obra={id:"obra-1",name:"Q1-01",version:1,address:"Rua A",clienteId:"cli-1",contractValue:200000,adminPercentage:12,totalParcelas:10,diaVenc1:15,oneDriveUrl:"https://pasta"};
  const engenheiro=payload=>({...command(PROJECT_COMMAND.PROJECT_SAVED,payload,1),actorId:"eng-1",actorName:"Engenheira",actorRole:"engenheiro"});
  const result=applyProjectCommand({obras:[obra]},engenheiro({project:{id:"obra-1",name:"Q1-01",address:"Alameda Pajeú",areaM2:324.67,clienteId:"cli-outro",contractValue:1,adminPercentage:99,totalParcelas:1,oneDriveUrl:"https://outra"}}));
  expect(result.ok).toBe(true);
  expect(result.data.obras[0]).toMatchObject({address:"Alameda Pajeú",areaM2:324.67,clienteId:"cli-1",contractValue:200000,adminPercentage:12,totalParcelas:10,diaVenc1:15,oneDriveUrl:"https://pasta",version:2,updatedById:"eng-1"});
  expect(applyProjectCommand({obras:[obra]},{...engenheiro({project:{id:"obra-nova",name:"Nova"}}),expectedVersion:0})).toMatchObject({ok:false});
});
