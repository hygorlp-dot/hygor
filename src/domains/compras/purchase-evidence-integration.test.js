import {expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {applyOperationalCommand,OPERATIONAL_COMMAND} from "../sync/operational-commands.js";
import {checkOrderPix} from "../financeiro/fiscal-payment-identities.js";
import {checkPaymentPix} from "../financeiro/payable-payment-commands.js";
import {buildFinancialLedger,selectCashFlow} from "../financeiro/ledger.js";
import {filterMaterialPanorama,materialPanorama} from "./material-panorama.js";
import {planilhaOrigensPanorama,planilhaPanorama,planilhasAuditoriaPedidos} from "./export-sheets.js";
import {workbookFromTables} from "../../lib/spreadsheet.js";

const pix="E12345678202608131500AbCdEf12345";
const key="29260812345678000199550010000000011000000018";
const fixture=()=>({
  obras:[{id:"b2",name:"B2-04"},{id:"other",name:"Outra obra"}],
  materiais:[{id:"m1",codigo:"T1",descricao:"Tubo",unidade:"UN"}],
  pedidos:[{id:"oc",numero:"OC01865",obraId:"b2",fornecedorId:"s",data:"2026-08-13",status:"enviado",version:1,
    origemPagamento:"cliente_direto",documentos:[{id:"dav",nome:"Documento Auxiliar de Venda"}],
    itens:[{id:"i1",materialId:"m1",qtd:2,qtdRecebida:0,precoUnit:3427.175,unidadeRef:"UN",unidadeCompra:"UN"}],
    pagamentos:[{id:"paid",e2eId:pix,valor:6854.35,origem:"cliente_direto",data:"2026-08-13",status:"ativo",tipo:"adiantamento"}]}],
  notasFiscais:[],transacoes:[],movEstoque:[],
});

it("consulta o Pix da OC01865 e bloqueia outra baixa com novo ID, preservando estoque e caixa",()=>{
  const data=fixture();
  const before=structuredClone(data);
  expect(checkOrderPix(data,data.pedidos,pix)).toBe("recorded");
  const duplicate=applyOperationalCommand(data,{
    type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,idempotencyKey:"oc01865-novo-id-pix",actorId:"qa",actorRole:"admin",expectedVersion:1,
    payload:{targetType:"pedido",targetId:"oc",payment:{id:"new",endToEndId:pix,data:"2026-08-13",valor:1,origem:"cliente_direto"}},
  });
  expect(duplicate).toMatchObject({ok:false,reason:expect.stringContaining("já consta de um pagamento")});
  expect(data).toEqual(before);
  expect(selectCashFlow(buildFinancialLedger(data)).cashOutCents).toBe(0);
  expect(data.movEstoque).toEqual([]);
});

it("exige vínculo com o extrato quando o Pix já consta num débito e bloqueia identificadores conflitantes",()=>{
  const data=fixture();
  data.pedidos[0].pagamentos=[];
  data.transacoes=[{id:"bank",endToEndId:pix,valor:-6854.35,status:"pendente"}];
  expect(checkOrderPix(data,data.pedidos,pix)).toBe("bank_only");
  expect(checkPaymentPix(data,{e2eId:pix})).toMatchObject({error:expect.stringContaining("já consta do extrato")});
  expect(checkPaymentPix(data,{transacaoId:"bank"})).toMatchObject({id:pix,transactionId:"bank"});
  expect(checkPaymentPix(data,{transacaoId:"bank",e2eId:pix.replace(/5$/,"6")})).toMatchObject({error:expect.stringContaining("diverge")});
});

it("barra nova NF-e com a mesma chave de um registro legado mesmo com número e formatação diferentes",()=>{
  const data=fixture();
  data.notasFiscais=[{id:"old",obraId:"b2",chaveAcesso:key,numero:"33",emissao:"2026-08-10",status:"aprovada"}];
  const result=applyOperationalCommand(data,{
    type:OPERATIONAL_COMMAND.INVOICE_SAVED,idempotencyKey:"oc01865-nfe-ficticia",expectedVersion:0,actorId:"qa",
    payload:{invoice:{id:"new",chave:key.match(/.{1,4}/g).join(" "),numero:"99",obraId:"b2",pedidoId:"oc",emissao:"2026-08-13",valorBruto:6854.35}},
  });
  expect(result).toMatchObject({ok:false,reason:expect.stringContaining("chave de acesso")});
  expect(data.notasFiscais).toHaveLength(1);
  expect(data.movEstoque).toHaveLength(0);
});

it("consolida etapas e embalagens com fator explícito, sem somar cotações alternativas da mesma solicitação",()=>{
  const data=fixture();
  const item={id:"i1",materialId:"m1",unidadeRef:"UN",unidadeCompra:"CX",fatorConversao:5,quantidade:2};
  data.solicitacoesCompra=[{id:"req",obraId:"b2",status:"enviada",itens:[item]}];
  data.cotacoes=[6,10].map((qtd,i)=>({id:`q${i}`,obraId:"b2",status:"aberta",solicitacaoId:"req",
    itens:[{...item,solicitacaoItemId:"i1",unidadeCompra:"UN",qtd}]}));
  data.pedidos[0].itens.push({id:"incompatible",materialId:"m1",qtd:3,unidadeRef:"UN",unidadeCompra:"SC"});
  data.pedidos.push({...data.pedidos[0],id:"foreign",obraId:"other"});
  const model=materialPanorama(data,"b2",{id:"budget",versionId:"v1",itens:[{id:"b",quantidade:20,insumos:[{materialId:"m1",unidade:"UN",coef:1}]}]});
  expect(model.rows).toHaveLength(2);
  expect(model.rows.find(row=>row.unidade==="UN")).toMatchObject({orcado:20,solicitado:10,cotado:10,comprometido:2,recebido:0,aReceber:2});
  expect(model.rows.find(row=>row.unidade==="SC")).toMatchObject({comprometido:3,aReceber:3,review:true,orcado:null});
  const filtered=filterMaterialPanorama(model," t1 ");
  expect(filtered.rows.find(row=>row.unidade==="UN").sources).toMatchObject([
    {kind:"budget",id:"budget",versionId:"v1",quantity:20,items:[{id:"b"}]},
    {kind:"request",id:"req",quantity:10}, {kind:"quote",id:"q1",quantity:10},
    {kind:"order",id:"oc",itemId:"i1",quantity:2,received:0,open:2,unitPrice:3427.175},
  ]);
  expect(planilhaPanorama(filtered,"Obra").linhas).toHaveLength(2);
  const sourceRows=planilhaOrigensPanorama(filtered,"Obra").linhas;
  expect(sourceRows).toHaveLength(5);
  expect(sourceRows.some(row=>row[5]==="foreign"||row[5]==="q0")).toBe(false);
  expect(planilhaOrigensPanorama(filterMaterialPanorama(model,"outro material"),"Obra").linhas).toEqual([]);
  expect(materialPanorama(data,"b2",{id:"foreign-budget",obraId:"other",itens:[{materialId:"m1",unidade:"UN",quantidade:99}]}).rows.every(row=>row.orcado===null)).toBe(true);
});

it("exporta o dossiê, mantém o DAV fora da aba fiscal e restringe Pix ao acesso financeiro",async()=>{
  const data=fixture();
  data.notasFiscais=[{id:"foreign",pedidoId:"oc",obraId:"other"}];
  const sheets=planilhasAuditoriaPedidos(data,data.pedidos,{asOf:"2026-12-03",canReadPayments:true});
  const book=workbookFromTables(sheets);
  expect(book.getWorksheet("Pagamentos").getCell("G2").value).toBe(6854.35);
  expect(book.getWorksheet("Pagamentos").getCell("H2").value).toBe(pix);
  expect(book.getWorksheet("Pagamentos").rowCount).toBe(2);
  expect(book.getWorksheet("Notas fiscais").rowCount).toBe(1);
  expect(book.getWorksheet("Recebimentos").rowCount).toBe(1);
  expect(book.getWorksheet("Índice de anexos").getCell("D2").value).toBe("Pedido");
  expect((await book.xlsx.writeBuffer()).byteLength).toBeGreaterThan(0);
  const restricted=planilhasAuditoriaPedidos(data,data.pedidos);
  expect(restricted.some(sheet=>sheet.nome==="Pagamentos")).toBe(false);
  expect(JSON.stringify(restricted)).not.toContain(pix);
});

const snapshot=process.env.ARCD_PURCHASE_DOSSIER_SNAPSHOT;
it.runIf(Boolean(snapshot))("valida o ID real e o pacote da OC01865 a partir da cópia local, em memória",()=>{
  const {data}=JSON.parse(readFileSync(snapshot,"utf8"));
  const order=data.pedidos.find(candidate=>candidate.numero==="OC01865");
  const payment=order.pagamentos[0];
  expect(checkOrderPix(data,[order],payment.e2eId)).toBe("recorded");
  const duplicate=applyOperationalCommand(data,{
    type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,idempotencyKey:"oc01865-replay-local",actorId:"qa",actorRole:"admin",
    expectedVersion:order.version,payload:{targetType:"pedido",targetId:order.id,
      payment:{id:"duplicate-oc01865",data:payment.data,origem:payment.origem,valor:payment.valor,e2eId:payment.e2eId}},
  });
  expect(duplicate).toMatchObject({ok:false,reason:expect.stringContaining("já consta de um pagamento")});
  const sheets=planilhasAuditoriaPedidos(data,[order],{asOf:"2026-12-03",canReadPayments:true});
  const rows=name=>sheets.find(sheet=>sheet.nome===name).linhas;
  expect(rows("Itens dos pedidos")).toHaveLength(47);
  expect(rows("Pagamentos")).toHaveLength(1);
  expect(rows("Pagamentos")[0][6]).toBe(6854.35);
  expect(rows("Pagamentos")[0][7]===payment.e2eId).toBe(true);
  expect(rows("Recebimentos")).toHaveLength(0);
  expect(rows("Notas fiscais")).toHaveLength(0);
  expect(data.movEstoque.filter(row=>row.pedidoId===order.id)).toHaveLength(0);
});
