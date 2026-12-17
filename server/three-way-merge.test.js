import {describe,expect,it} from "vitest";
import {mergeThreeWay} from "./three-way-merge.js";
import {prepareSectionSave} from "./legacy-save-contract.js";
import {buildSectionDelta} from "../src/domains/sync/section-delta.js";
import {normalizeData} from "../src/domains/data/normalize-data.js";

describe("mescla autoritativa de projeções",()=>{
  it("persiste ordem solicitada preservando edição e inclusão concorrentes",()=>{
    const base={itens:[{id:"a",quantidade:1},{id:"b"},{id:"c"}]};
    const incoming={itens:[base.itens[2],base.itens[0],base.itens[1]]};
    const current={itens:[{id:"a",quantidade:9},{id:"other"},base.itens[1],base.itens[2]]};
    expect(mergeThreeWay(base,incoming,current).itens).toEqual([{id:"c"},{id:"other"},{id:"a",quantidade:9},{id:"b"}]);
    expect(mergeThreeWay(base,incoming,base)).toEqual(incoming);
  });
  it("mantém ordem concorrente quando o cliente só muda uma quantidade",()=>{
    const base=[{id:"a",quantidade:1},{id:"b"}];
    expect(mergeThreeWay(base,[{id:"a",quantidade:5},base[1]],[base[1],base[0]]))
      .toEqual([{id:"b"},{id:"a",quantidade:5}]);
  });
  it("preserva registros de outra obra ausentes da projeção do cliente",()=>{
    const base=[{id:"a",obraId:"obra-a",status:"aberto"}];
    const incoming=[{id:"a",obraId:"obra-a",status:"concluido"}];
    const current=[
      {id:"a",obraId:"obra-a",status:"aberto"},
      {id:"b",obraId:"obra-b",status:"aberto"},
    ];
    expect(mergeThreeWay(base,incoming,current)).toEqual([
      {id:"a",obraId:"obra-a",status:"concluido"},
      {id:"b",obraId:"obra-b",status:"aberto"},
    ]);
  });

  it("remove somente o registro visível explicitamente removido",()=>{
    const base=[{id:"a",obraId:"obra-a"}];
    const current=[{id:"a",obraId:"obra-a"},{id:"b",obraId:"obra-b"}];
    expect(mergeThreeWay(base,[],current)).toEqual([{id:"b",obraId:"obra-b"}]);
  });

  it("preserva seções completas que não existiam na projeção",()=>{
    const base={obras:[{id:"a"}]};
    const incoming={obras:[{id:"a",status:"ativa"}]};
    const current={obras:[{id:"a"}],financeiro:[{id:"f1"}]};
    expect(mergeThreeWay(base,incoming,current)).toEqual({
      obras:[{id:"a",status:"ativa"}],
      financeiro:[{id:"f1"}],
    });
  });

  it("não ressuscita um registro em array já excluído por outro cliente",()=>{
    // Usuário B cancela/exclui o pedido "p1" (current não o contém mais).
    // Usuário A, trabalhando com a cópia antiga (base), edita um campo não
    // relacionado do mesmo pedido. O merge não deve trazer o pedido de volta.
    const base=[{id:"p1",obraId:"obra-a",status:"aprovado",valor:1000}];
    const incoming=[{id:"p1",obraId:"obra-a",status:"aprovado",valor:1000,obs:"nf anexada"}];
    const current=[];
    expect(mergeThreeWay(base,incoming,current)).toEqual([]);
  });

  it("ainda cria um item novo que não existia em base nem em current",()=>{
    const base=[];
    const incoming=[{id:"novo",obraId:"obra-a",status:"aberto"}];
    const current=[];
    expect(mergeThreeWay(base,incoming,current)).toEqual([
      {id:"novo",obraId:"obra-a",status:"aberto"},
    ]);
  });

  it("não ressuscita uma chave de objeto já excluída por outro cliente",()=>{
    // Ex.: lançamento de ponto de um dia específico removido por outro
    // usuário, enquanto o cliente atual ainda envia sua cópia desatualizada.
    const base={emp1:{"2026-01-05":{horas:8}}};
    const incoming={emp1:{"2026-01-05":{horas:9}}};
    const current={emp1:{}};
    expect(mergeThreeWay(base,incoming,current)).toEqual({emp1:{}});
  });

  // Investigação de 27/08/2026 (relato de "orçamento não salva com mais de
  // uma pessoa no app"): confirma que o merge de um ÚNICO registro (mesmo
  // `id` dentro de uma lista, ex.: `orcamentos`) é feito CAMPO A CAMPO, não
  // "o objeto inteiro de um lado vence". Duas pessoas no MESMO orçamento,
  // cada uma mexendo numa seção diferente (itens vs. memoriaCalculo -
  // Pilares/Vigas/Sapatas), não podem perder a mudança da outra em silêncio.
  it("mescla campo a campo dentro do mesmo registro de uma lista (ex.: orçamentos)",()=>{
    const orcamentoBase={
      id:"orc-1",nome:"Obra X",
      itens:[{id:"i1",qtd:10,preco:5}],
      memoriaCalculo:{terreo:{pilares:[]}},
    };
    const base=[orcamentoBase];
    // Pessoa A só mudou os itens (preço/quantidade).
    const incomingDeA=[{
      ...orcamentoBase,
      itens:[{id:"i1",qtd:20,preco:5}],
    }];
    // Pessoa B já salvou primeiro, mudando só a memória de cálculo
    // (Pilares/Vigas/Sapatas) - é o que já está no servidor quando o pedido
    // de A chega.
    const currentAposSalvarDeB=[{
      ...orcamentoBase,
      memoriaCalculo:{terreo:{pilares:[{id:"p1",tipo:"P1",concretoUnit:1}]}},
    }];
    // O resultado tem que ter as DUAS mudanças - a de A (itens) e a de B
    // (memoriaCalculo) - dentro do MESMO orçamento, sem que nenhuma pise na
    // outra.
    expect(mergeThreeWay(base,incomingDeA,currentAposSalvarDeB)).toEqual([{
      id:"orc-1",nome:"Obra X",
      itens:[{id:"i1",qtd:20,preco:5}],
      memoriaCalculo:{terreo:{pilares:[{id:"p1",tipo:"P1",concretoUnit:1}]}},
    }]);
  });
  // Achado de 17/12/2026 ("Portal do cliente não está ativando"): a obra no
  // servidor nunca teve `portalCliente`; a tela preenche um padrão ao
  // normalizar. A base enviada trazia esse padrão, o servidor não tinha o
  // campo, e a mescla tratava como "excluído por outro cliente": 23
  // gravações aceitas sem alterar nada.
  it("grava campo de um registro que o servidor ainda não tinha (padrão criado na tela)",()=>{
    const padrao={ativo:false,publicarFotos:true,mensagem:""};
    const base=[{id:"obra-1",name:"Casa",portalCliente:padrao}];
    const incoming=[{id:"obra-1",name:"Casa",portalCliente:{...padrao,ativo:true}}];
    const current=[{id:"obra-1",name:"Casa",version:3},{id:"obra-2",name:"Outra"}];
    expect(mergeThreeWay(base,incoming,current)).toEqual([
      {id:"obra-1",name:"Casa",version:3,portalCliente:{...padrao,ativo:true}},
      {id:"obra-2",name:"Outra"},
    ]);
  });

  it("não cria no servidor o padrão da tela quando o usuário não mexeu no campo",()=>{
    const padrao={ativo:false,publicarFotos:true};
    const base=[{id:"obra-1",name:"Casa",portalCliente:padrao}];
    const incoming=[{id:"obra-1",name:"Casa nova",portalCliente:padrao}];
    const current=[{id:"obra-1",name:"Casa"}];
    expect(mergeThreeWay(base,incoming,current)).toEqual([{id:"obra-1",name:"Casa nova"}]);
  });
  it("Ativar portal chega ao servidor pelo mesmo caminho da tela (normalização + delta + mescla)",()=>{
    const servidor={obras:[{id:"obra-1",name:"Casa",version:2},{id:"obra-2",name:"Outra"}]};
    const tela=normalizeData(structuredClone(servidor));
    const clique={...tela,obras:tela.obras.map(obra=>obra.id==="obra-1"
      ?{...obra,portalCliente:{...obra.portalCliente,ativo:true,atualizadoEm:"2026-12-17T15:45:00.000Z"}}:obra)};
    const envio=prepareSectionSave({sectionDeltas:{obras:buildSectionDelta(tela.obras,clique.obras)}},servidor);
    expect(envio.ok).toBe(true);
    const gravado=mergeThreeWay(envio.baseSections.obras,envio.sections.obras,servidor.obras);
    expect(gravado[0].portalCliente).toMatchObject({ativo:true,publicarFotos:true});
    expect(gravado[0].version).toBe(2);
    expect(gravado[1]).toEqual({id:"obra-2",name:"Outra"});
  });
});
