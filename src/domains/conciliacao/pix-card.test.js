import { describe, expect, it } from "vitest";
import { createExactPixLaborCandidate, findRegisteredEmployeePix, hasEmployeePixNameEvidence, isExactPixLaborMatch } from "./pix-card";

const candidate={emp:{id:"e1",name:"Antônio Lourenço",pixHolder:"Maria da Silva",pixKey:"123e4567-e89b",obra:"obra-1"},divergencia:0};

describe("cartão PIX de mão de obra",()=>{
  it("identifica na fila chave PIX somente quando o nome também aparece",()=>{
    const hit=findRegisteredEmployeePix({valor:-500,descricao:"Pix enviado: Cp :18236120-Antonio Pereira"},[
      {id:"e1",name:"Antonio Pereira",pixKey:"18236120",active:true},
    ]);
    expect(hit).toMatchObject({employee:{id:"e1"},match:"chave_documento_e_nome"});
    expect(findRegisteredEmployeePix({valor:500,descricao:"Pix recebido 18236120"},[{id:"e1",pixKey:"18236120"}])).toBeNull();
    expect(findRegisteredEmployeePix({valor:-500,descricao:"Pix enviado: Cp :18236120"},[
      {id:"e1",name:"Antonio Pereira",pixKey:"18236120",active:true},
    ])).toBeNull();
    expect(hasEmployeePixNameEvidence({descricao:"PIX enviado Iveson Alves da Silva"},{name:"Iveson Alves da Silva"})).toBe(true);
    expect(hasEmployeePixNameEvidence({descricao:"PIX enviado Iveson"},{name:"Iveson Alves da Silva"})).toBe(false);
  });
  it("pré-seleciona somente nome/titular/chave com valor exato e obra conhecida",()=>{
    expect(isExactPixLaborMatch({valor:-1000,data:"2026-07-20",descricao:"PIX enviado Antônio Lourenço"},candidate)).toBe(true);
    expect(isExactPixLaborMatch({valor:-1000,data:"2026-07-20",descricao:"PIX Maria da Silva"},candidate)).toBe(true);
  });
  it("mantém divergências para confirmação explícita",()=>{
    expect(isExactPixLaborMatch({valor:-1000,data:"2026-07-20",descricao:"PIX Antônio Lourenço"},{...candidate,divergencia:12})).toBe(false);
    expect(isExactPixLaborMatch({valor:-1000,data:"2026-07-20",descricao:"PIX desconhecido"},candidate)).toBe(false);
    expect(isExactPixLaborMatch({valor:-1000,descricao:"PIX Antônio Lourenço"},candidate)).toBe(false);
    expect(isExactPixLaborMatch({valor:-1000,data:"2026-07-20",descricao:"PIX 123e4567-e89b"},candidate)).toBe(false);
  });
  it("não sugere outro operário por partículas ou sobrenomes em comum",()=>{
    const transaction={valor:-991,data:"2026-11-18",descricaoOriginal:'Pix enviado: "Cp :12345678-Neliene Barbosa dos Santos Silva"',
      descricao:"Anotação sobre Daniel dos Santos",descricaoLancamento:"Daniel dos Santos"};
    const differentPerson={id:"e-other",name:"Daniel dos Santos Sobral Filho",pixKey:"12345678",obra:"obra-1"};
    expect(hasEmployeePixNameEvidence(transaction,differentPerson)).toBe(false);
    expect(findRegisteredEmployeePix(transaction,[differentPerson])).toBeNull();
    expect(createExactPixLaborCandidate(transaction,{emp:differentPerson,divergencia:0})).toBeNull();
    expect(hasEmployeePixNameEvidence(transaction,{...differentPerson,pixHolder:"Neliene Barbosa dos Santos Silva"})).toBe(true);
  });
  it("aceita nome abreviado com o primeiro nome inteiro e outro termo significativo",()=>{
    const person={name:"Ana Paula da Silva"};
    expect(hasEmployeePixNameEvidence({contraparteNome:"Ana P. Silva",descricao:"Pix enviado"},person)).toBe(true);
    expect(hasEmployeePixNameEvidence({descricao:"Pix enviado Mariana Paula"},person)).toBe(false);
  });
  it("promove a correspondência inequívoca para candidata da fila, sem baixá-la",()=>{
    const result=createExactPixLaborCandidate(
      {id:"t1",valor:-1000,data:"2026-07-20",descricao:"PIX Maria da Silva"},
      {...candidate,esperado:1000,diasTrabalhados:10,periodoPonto:"06/07/2026 a 20/07/2026",motivos:["valor exato do ponto"]},
    );
    expect(result).toMatchObject({
      tipo:"maoObraPonto", entidadeId:"e1", obraId:"obra-1", score:100, confianca:"forte",
      podeVincular:false, podeRegistrarPagamento:false,
    });
    expect(result.titulo).toContain("Antônio Lourenço");
    expect(result.motivos).toContain("titular/chave PIX e obra confirmados");
  });
  it("não cria candidata de fila quando a evidência não é inequívoca",()=>{
    expect(createExactPixLaborCandidate({valor:-1000,data:"2026-07-20",descricao:"PIX desconhecido"},candidate)).toBeNull();
  });
});
