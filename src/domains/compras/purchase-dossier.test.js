import { expect,it } from "vitest";
import { fichaDaCompra,purchaseItemTrace,urlDocumentoCompra } from "./purchase-dossier";
import { purchaseOrderEvidence } from "./purchase-dossier-status.js";
it("reúne pedidos da cotação sem misturar compras do fornecedor ou de outra obra",()=>{
  const data={cotacoes:[{id:"c",obraId:"o",solicitacaoId:"s",propostas:[{documentos:[{id:"cot"}]}]}],
    solicitacoesCompra:[{id:"s",obraId:"o",aprovacaoInstanciaId:"ap"}],instanciasAprovacao:[{id:"ap",status:"aprovada"}],
    pedidos:[{id:"p1",numero:"1",cotacaoId:"c",obraId:"o",documentos:[{id:"pedido"}]},{id:"p2",cotacaoId:"c",obraId:"o"},{id:"p3",cotacaoId:"outro",obraId:"o"},{id:"p4",cotacaoId:"c",obraId:"outra"}],
    notasFiscais:[{id:"n1",pedidoId:"p1",obraId:"o",documentos:[{id:"nf"}]},{id:"n2",pedidoId:"p2",obraId:"o"},{id:"n3",pedidoId:"p3",obraId:"o"},{id:"n4",pedidoId:"p1",obraId:"outra"}]};
  const f=fichaDaCompra(data,{pedidoId:"p1"});
  expect(f.orders.map(p=>p.id)).toEqual(["p1","p2"]);
  expect(f.invoices.map(n=>n.id)).toEqual(["n1","n2"]);
  expect(f.documents.map(d=>d.id)).toEqual(["cot","pedido","nf"]);
  expect(f.approval.status).toBe("aprovada");
});
it("pedido sem cotação não reúne todos os registros sem origem",()=>{
  expect(fichaDaCompra({pedidos:[{id:"1",obraId:"o"},{id:"2",obraId:"o"}]},{pedidoId:"1"}).orders).toHaveLength(1);
});
it("só abre anexos com endereços HTTPS válidos",()=>{
  expect(urlDocumentoCompra({url:"javascript:alert(1)"})).toBe("");
  expect(urlDocumentoCompra({url:"https://drive.google.com/file/d/abc/view"})).toContain("drive.google.com");
});

it("mantém anexos comerciais, pagamentos e comprovantes de entrega em suas origens",()=>{
  const pdf={url:"https://example.test/document.pdf"};
  const order={id:"p1",numero:"OC01865",obraId:"b2",documentos:[{...pdf,id:"dav"}],
    pagamentos:[{id:"paid",comprovantes:[{...pdf,id:"pix"}]}],
    itens:[{id:"a",qtd:4,qtdRecebida:1,recebimentos:[{id:"receipt",qtd:1,comprovantes:[{...pdf,id:"delivery"}]}]}]};
  const data={pedidos:[order],notasFiscais:[{id:"different-work",pedidoId:"p1",obraId:"other"}]};
  const dossier=fichaDaCompra(data,{pedidoId:"p1"});
  expect(dossier.documents.map(doc=>[doc.id,doc.kind,doc.restricted])).toEqual([
    ["dav","Anexo",false],["delivery","Anexo do recebimento",false],["pix","Comprovante vinculado ao pagamento",true],
  ]);
  expect(purchaseOrderEvidence(data,order,[])).toMatchObject({
    pendingItems:1,deliveryProof:true,fiscalStatus:"Sem nota vinculada",
  });
  order.itens[0].recebimentos[0].status="estornado";
  expect(purchaseOrderEvidence(data,order,[]).deliveryProof).toBe(false);
});

it("lista o documento do fornecedor convidado ainda sem preço",()=>{
  const data={fornecedores:[{id:"f1",nome:"Convidada"}],cotacoes:[{id:"c",obraId:"o",propostas:[],
    convidados:[{id:"pr-1",fornecedorId:"f1",documentos:[{id:"d",nome:"proposta.pdf"}]}]}]};
  expect(fichaDaCompra(data,{cotacaoId:"c"}).documents).toEqual([expect.objectContaining({id:"d",origem:"Cotação · Convidada"})]);
});
it("rastreia somente vínculos explícitos em compras divididas e expõe divergências",()=>{
  const request={id:"sc",itens:[{id:"s1",materialId:"cimento"},{id:"s2",materialId:"cimento"}]};
  const quote={id:"c",itens:[{id:"c1",solicitacaoItemId:"s1"},{id:"c2",solicitacaoItemId:"s2"}]};
  const first={id:"p1",cotacaoId:"c",itens:[{id:"p1-a",cotacaoItemId:"c1"}]};
  const second={id:"p2",cotacaoId:"c",itens:[{id:"p2-a",solicitacaoItemId:"s1"},
    {id:"p2-b",cotacaoItemId:"c2",solicitacaoItemId:"s1"},{id:"p2-c",materialId:"cimento"}]};
  const projection=purchaseItemTrace({request,quote,orders:[first,second]});
  expect(projection.map(row=>[row.id,row.orders.map(({item})=>item.id),Boolean(row.conflict)])).toEqual([
    ["request:s1",["p1-a","p2-a"],false],["request:s2",[],false],
    ["order:p2:p2-b",["p2-b"],true],["order:p2:p2-c",["p2-c"],false],
  ]);
  expect(purchaseItemTrace({request,quote:{id:"legacy",materialId:"cimento",solicitacaoItemId:"s2"},orders:[]})[1].quotes).toHaveLength(1);
});
