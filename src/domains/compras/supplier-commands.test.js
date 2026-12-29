import {describe,expect,it} from "vitest";
import {applySupplierCommand,SUPPLIER_COMMAND} from "./supplier-commands.js";
import {applyOperationalCommand} from "../sync/operational-commands.js";
import {MATERIAL_COMMAND} from "./material-commands.js";

const command=(supplier,expectedVersion=0)=>({type:SUPPLIER_COMMAND.SUPPLIER_SAVED,actorId:"u-1",actorName:"Compras",expectedVersion,payload:{supplier}});

describe("comando transacional de fornecedor",()=>{
  it("cria e versiona sem substituir fornecedores existentes",()=>{
    const data={fornecedores:[{id:"f-1",nome:"Existente",version:2}]};
    const result=applySupplierCommand(data,command({id:"f-2",nome:" Novo fornecedor ",categorias:["ferramentas"]}),"2026-08-06T12:00:00.000Z");
    expect(result.ok).toBe(true);expect(result.data.fornecedores).toHaveLength(2);
    expect(result.data.fornecedores[1]).toMatchObject({id:"f-2",nome:"Novo fornecedor",version:1,updatedById:"u-1"});
  });
  it("protege concorrência e CNPJ duplicado",()=>{
    const data={fornecedores:[{id:"f-1",nome:"A",cnpj:"12.345.678/0001-90",version:2}]};
    expect(applySupplierCommand(data,command({id:"f-1",nome:"B"},1)).ok).toBe(false);
    expect(applySupplierCommand(data,command({id:"f-2",nome:"B",cnpj:"12345678000190"})).reason).toMatch(/CNPJ/);
  });
});

// Decisão de 29/12/2026: a nova tentativa da mesma janela, com o campo corrigido, atualiza o registro que ela criou.
describe.each([
  ["fornecedor",SUPPLIER_COMMAND.SUPPLIER_SAVED,"supplier","fornecedores","nome"],
  ["insumo",MATERIAL_COMMAND.MATERIAL_SAVED,"material","materiais","descricao"],
])("nova tentativa de %s novo depois de resposta perdida",(_,type,campo,lista,nome)=>{
  const enviar=(data,chave,registro,extra={},actorId="u-1")=>applyOperationalCommand(data,{type,idempotencyKey:chave,expectedVersion:0,actorId,actorName:"Compras",payload:{[campo]:{id:"novo-1",...registro},...extra}});
  const criado=()=>enviar({[lista]:[]},"tentativa-0001",{[nome]:"Areial"}).data;
  it("aceita a correção como atualização do mesmo registro",()=>{
    const result=enviar(criado(),"tentativa-0002",{[nome]:"Areial Sul"},{retryOf:["tentativa-0001"]});
    expect(result.ok).toBe(true);
    expect(result.data[lista]).toHaveLength(1);
    expect(result.data[lista][0]).toMatchObject({id:"novo-1",[nome]:"Areial Sul",version:2});
    expect(result.data[lista][0]).not.toHaveProperty("retryOf");
  });
  it("sem as chaves anteriores, ou com chave que não gravou o registro, a recusa continua",()=>{
    expect(enviar(criado(),"tentativa-0002",{[nome]:"Areial Sul"}).reason).toMatch(/alterado por outra pessoa/);
    expect(enviar(criado(),"tentativa-0002",{[nome]:"Areial Sul"},{retryOf:[]}).ok).toBe(false);
    expect(enviar(criado(),"tentativa-0002",{[nome]:"Areial Sul"},{retryOf:["tentativa-9999"]}).ok).toBe(false);
  });
  it("não sobrescreve a alteração de outra pessoa nem aceita as chaves vindas de outro usuário",()=>{
    const base=criado();
    const outro=applyOperationalCommand(base,{type,idempotencyKey:"outra-pessoa-0001",expectedVersion:1,actorId:"u-9",actorName:"Outra",payload:{[campo]:{id:"novo-1",[nome]:"Areial Norte"}}});
    expect(outro.ok).toBe(true);
    const recusa=enviar(outro.data,"tentativa-0002",{[nome]:"Areial Sul"},{retryOf:["tentativa-0001"]});
    expect(recusa.reason).toMatch(/alterado por outra pessoa/);
    expect(enviar(base,"tentativa-0002",{[nome]:"Areial Sul"},{retryOf:["tentativa-0001"]},"u-9").ok).toBe(false);
  });
  it("o atalho vale só para a criação e para uma lista curta de chaves em texto",()=>{
    const base=criado();
    // Edição comum com versão antiga não pula a conferência, mesmo citando a própria chave.
    const editado=applyOperationalCommand(base,{type,idempotencyKey:"edicao-0001",expectedVersion:1,actorId:"u-1",actorName:"Compras",payload:{[campo]:{id:"novo-1",[nome]:"Areial Leste"}}});
    expect(editado.ok).toBe(true);
    const forjado=applyOperationalCommand(editado.data,{type,idempotencyKey:"edicao-0002",expectedVersion:1,actorId:"u-1",actorName:"Compras",payload:{[campo]:{id:"novo-1",[nome]:"Areial Oeste"},retryOf:["edicao-0001"]}});
    expect(forjado.reason).toMatch(/alterado por outra pessoa/);
    expect(enviar(base,"tentativa-0002",{[nome]:"Areial Sul"},{retryOf:Array.from({length:21},()=>"tentativa-0001")}).ok).toBe(false);
    expect(enviar(base,"tentativa-0002",{[nome]:"Areial Sul"},{retryOf:[{toString:()=>"tentativa-0001"}]}).ok).toBe(false);
  });
});
