import {describe,expect,it} from "vitest";
import {planRegistration} from "./20261202-register-b2-04-mrc.mjs";

const arcd={obras:[{id:"old",name:"B2-04",cliente:"ISRAEL ANDRADE NEIVA",contractValue:50000}],planos:[{obraId:"old"}]};
const now="2026-12-02T15:00:00Z";

describe("cadastro separado da B2-04",()=>{
  it("preserva a obra anterior e cria somente obra pausada e referência de licença na MRC",()=>{
    const mrc={obras:[{id:"other",name:"I-8"}],licencas:[],medicoes:[{obraId:"other",valor:40}]};
    const original=structuredClone(arcd);
    const {project,license,data}=planRegistration(arcd,mrc,now);
    expect(project).toMatchObject({name:"B2-04",status:"paused",areaM2:377.26,contractValue:0,totalParcelas:0});
    expect(project.id).not.toBe("old");
    expect(project.contractStart).toBeUndefined();
    expect(license).toMatchObject({obraId:project.id,numeroAprovacao:"0277/2026",dataAprovacao:"2026-03-11"});
    expect(data.medicoes).toEqual(mrc.medicoes);
    expect(data.planos).toBeUndefined();
    expect(arcd).toEqual(original);
    expect(()=>planRegistration(arcd,data,now)).toThrow(/Já há/);
  });
});
