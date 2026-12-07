import { describe, expect, it } from "vitest";
import { podeAcessarAba } from "../src/domains/administracao/abas-acesso.js";
import { authorizeFinancialCommand } from "./command-role-policy.js";
import { projectDataForUser, publicUser } from "./data-projection.js";
import { resolveOperatorProfile } from "./operator-profile.js";
import { authorizeSectionChanges } from "./section-authorizations.js";

describe("perfil Financeiro delegado a Suprimentos",()=>{
  const buyer={id:"buyer",role:"compras",financeAccess:true,obraId:"work",accessTabs:["cmp"]};
  it("reconhece as mesmas ações do Financeiro preservando identidade e obra",()=>{
    const finance=resolveOperatorProfile(buyer,"financeiro");
    expect(finance).toMatchObject({id:"buyer",role:"financeiro",obraId:"work"});
    expect(publicUser(finance).financeAccess).toBe(true);
    expect(podeAcessarAba(finance,"fin")).toBe(true);
    expect(podeAcessarAba(finance,"config")).toBe(false);
    expect(authorizeFinancialCommand("REGISTER_SETTLEMENT",finance.role)).toEqual({ok:true});
    expect(authorizeFinancialCommand("CLOSE_ACCOUNTING_PERIOD",finance.role)).toMatchObject({ok:false,status:403});
    expect(authorizeSectionChanges(finance,{usuarios:[buyer]})).not.toBe("");
    const data={outrasDesp:[{id:"own",obraId:"work"},{id:"foreign",obraId:"other"}]};
    expect(projectDataForUser(data,finance).outrasDesp).toEqual([data.outrasDesp[0]]);
    expect(resolveOperatorProfile(buyer,"compras")).toBe(buyer);
    expect(podeAcessarAba(buyer,"fin")).toBe(false);
  });
  it("recusa modo inventado, perfil desativado e concessão ausente ou revogada",()=>{
    expect(resolveOperatorProfile(buyer,"admin")).toBeNull();
    expect(resolveOperatorProfile({...buyer,active:false},"financeiro")).toBeNull();
    expect(resolveOperatorProfile({...buyer,financeAccess:false},"financeiro")).toBeNull();
    expect(resolveOperatorProfile({...buyer,financeAccess:"true"},"financeiro")).toBeNull();
    expect(resolveOperatorProfile({...buyer,role:"engenheiro"},"financeiro")).toBeNull();
  });
});
