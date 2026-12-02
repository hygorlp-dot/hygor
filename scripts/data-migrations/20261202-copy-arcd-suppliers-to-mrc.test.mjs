import { describe, expect, it } from "vitest";
import { planSupplierCopy } from "./20261202-copy-arcd-suppliers-to-mrc.mjs";

const at="2026-12-02T14:00:00Z";
describe("cópia de fornecedores da ARCD para MRC",()=>{
  it("copia apenas o cadastro, com identidade própria e sem modificar as origens",()=>{
    const arcd={fornecedores:[{id:"arcd-1",nome:"Comércio",cnpj:"12345678000101",telefone:"123",categorias:["material"],ativo:true,version:9,token:"isolado"}],pedidos:[{id:"src-pedido"}]};
    const mrc={fornecedores:[],pedidos:[{id:"dst-pedido"}],despesasEmpresa:[{id:"d-1"}]};
    const source=structuredClone(arcd), destination=structuredClone(mrc);
    const result=planSupplierCopy(arcd,mrc,[],at);
    expect(result.copied).toHaveLength(1);
    expect(result.next.fornecedores[0]).toMatchObject({nome:"Comércio",cnpj:"12345678000101",telefone:"123",version:1});
    expect(result.next.fornecedores[0].token).toBeUndefined();
    expect(result.next.fornecedores[0].id).not.toBe("arcd-1");
    expect(result.next.pedidos).toEqual(mrc.pedidos);
    expect(result.next.despesasEmpresa).toEqual(mrc.despesasEmpresa);
    expect(arcd).toEqual(source);
    expect(mrc).toEqual(destination);
    expect(planSupplierCopy(arcd,result.next,[],at).copied).toEqual([]);
  });

  it("preserva correspondências por documento e separa nomes sem identificação para conferência",()=>{
    const arcd={fornecedores:[{id:"a",nome:"Comércio novo",cnpj:"12.345.678/0001-01"},
      {id:"b",nome:"Máquinas Silva"},{id:"c",nome:"Sem documento único"}]};
    const existing={id:"mrc-1",nome:"Cadastro anterior",cnpj:"12345678000101"};
    const result=planSupplierCopy(arcd,{fornecedores:[existing]},[{id:"archived",name:"Maquinas Silva"}],at);
    expect(result.matched).toEqual(["a"]);
    expect(result.review).toEqual(["b"]);
    expect(result.copied.map(row=>row.sourceId)).toEqual(["c"]);
    expect(result.next.fornecedores[0]).toEqual(existing);
  });
});
