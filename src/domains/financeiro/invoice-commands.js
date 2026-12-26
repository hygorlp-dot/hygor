import { active, INVOICE_RETENTION_KEYS, invoiceAllocationCents, toCents } from "./facts.js";
import { analyzePurchaseThreeWayMatch, isDateInClosedPeriod } from "./workflows.js";
import { divergenciasDoItem, validarItensNota } from "../compras/nfe-xml.js";
import {invoiceImportConflicts} from './invoice-import-preview.js';
import {isFinancialDate} from './dates.js';
import {invoiceAccessKeys} from './fiscal-payment-identities.js';

export const INVOICE_COMMAND=Object.freeze({
  INVOICE_SAVED:"NOTA_FISCAL_SALVA",
  INVOICE_APPROVED:"NOTA_FISCAL_APROVADA",
  INVOICE_REJECTED:"NOTA_FISCAL_REJEITADA",
  INVOICE_DOCUMENT_PUBLICATION_SET:"NOTA_FISCAL_ANEXO_PUBLICACAO_DEFINIDA",
});

export const INVOICE_COMMAND_TYPES=new Set(Object.values(INVOICE_COMMAND));

const fail=reason=>({ok:false,reason});
const versionOf=item=>Number(item?.version||0);
const actorOf=command=>({
  id:String(command.actorId||""),
  nome:String(command.actorName||"").trim()||"Usuário autenticado",
});
const invoiceById=(data,id)=>(data.notasFiscais||[])
  .find(item=>String(item.id)===String(id));
const projectExists=(data,id)=>(data.obras||[])
  .some(item=>String(item.id)===String(id));
const validDate=value=>!value||isFinancialDate(value);
const sameVersion=(item,expected)=>
  expected!=null&&versionOf(item)===Number(expected);
const inactiveStatus=status=>
  ["cancelada","cancelado","estornada","estornado","rejeitada","rejeitado"]
    .includes(String(status||"").toLowerCase());
const invoicePayments=invoice=>(invoice?.pagamentos||[])
  .filter(item=>active(item));

const normalizeRetentions=(raw,grossCents)=>{
  const retencoes={};
  let totalCents=0;
  for(const key of INVOICE_RETENTION_KEYS){
    const value=Number(raw?.[key]||0),cents=toCents(value);
    if(!Number.isFinite(value)||cents<0)return {error:"As retenções da nota precisam ser valores positivos."};
    retencoes[key]=cents/100;
    totalCents+=cents;
  }
  if(totalCents>grossCents)return {error:"As retenções não podem superar o valor bruto da nota."};
  return {retencoes,totalCents};
};

const normalizeAllocations=(raw,obraId,grossCents)=>{
  const source=Array.isArray(raw)&&raw.length?raw:[{
    id:`rateio-${obraId}`,obraId,etapaId:"",percentual:100,valor:grossCents/100,
  }];
  const rateios=[];
  let totalCents=0;
  for(const item of source){
    const target=String(item?.obraId||"");
    const value=Number(item?.valor);
    const valueCents=toCents(item?.valor);
    if(!target||!Number.isFinite(value)||valueCents<0){
      return {error:"O rateio da nota contém obra ou valor inválido."};
    }
    totalCents+=valueCents;
    rateios.push({
      ...item,id:String(item.id||`rateio-${target}-${rateios.length+1}`),
      obraId:target,etapaId:String(item.etapaId||""),
      percentual:grossCents?valueCents/grossCents*100:0,valor:valueCents/100,
    });
  }
  if(totalCents!==grossCents)return {
    error:"A soma dos rateios precisa conferir com o valor bruto da nota.",
  };
  return {rateios};
};

const normalizeInvoice=(data,raw,current)=>{
  const id=String(raw.id||"");
  const obraId=String(raw.obraId||"");
  const numero=String(raw.numero||"").trim();
  const emissao=String(raw.emissao||"");
  const vencimento=String(raw.vencimento||"");
  const grossValue=Number(raw.valorBruto);
  const grossCents=toCents(grossValue);
  if(!id)return {error:"Nota fiscal sem identificação única."};
  if(!obraId||!projectExists(data,obraId))return {error:"Selecione uma obra existente para a nota."};
  if(!numero)return {error:"Informe o número da nota fiscal."};
  if(!validDate(emissao)||!emissao)return {error:"Informe uma data de emissão válida."};
  if(!validDate(vencimento))return {error:"Informe uma data de vencimento válida."};
  if(!Number.isFinite(grossValue)||grossCents<=0){
    return {error:"Informe um valor bruto positivo para a nota."};
  }
  if(isDateInClosedPeriod(data,emissao))return {error:"O período financeiro desta nota está fechado."};
  const pedidoId=String(raw.pedidoId||"");
  const pedido=pedidoId?(data.pedidos||[]).find(item=>String(item.id)===pedidoId):null;
  if(pedidoId&&!pedido)return {error:"O pedido relacionado não foi encontrado."};
  if(pedido&&String(pedido.obraId)!==obraId)return {error:"A nota e o pedido precisam pertencer à mesma obra."};
  const supplierId=String(raw.fornecedorId||current?.fornecedorId||pedido?.fornecedorId||'');
  const {duplicate}=invoiceImportConflicts(data,{...current,...raw,fornecedorId:supplierId},id);
  if(duplicate)return {error:invoiceAccessKeys(duplicate).some(key=>invoiceAccessKeys(raw).includes(key))
    ||raw.chave&&String(duplicate.chave||'').trim()===String(raw.chave).trim()
    ?'Já existe uma nota ativa com esta chave de acesso.'
    :'Já existe uma nota ativa para o mesmo emissor, tipo, série, número e ano. Confira o documento cadastrado antes de lançar outra nota.'};
  // C3.1: itens lidos do XML, ligados (ou não) aos itens do pedido.
  const itensNota=validarItensNota(raw.itensNota,pedido);
  if(itensNota)return {error:itensNota};
  const retentions=normalizeRetentions(raw.retencoes,grossCents);
  if(retentions.error)return retentions;
  const allocations=normalizeAllocations(raw.rateios,obraId,grossCents);
  if(allocations.error)return allocations;
  if(allocations.rateios.some(item=>!projectExists(data,item.obraId))){
    return {error:"Um dos rateios aponta para uma obra inexistente."};
  }
  const liquidCents=grossCents-retentions.totalCents;
  const protectedChanged=current&&invoicePayments(current).length&&[
    [current.obraId,obraId],[current.pedidoId||"",pedidoId],
    [toCents(current.valorBruto),grossCents],
    [toCents(current.valorLiquido),liquidCents],
  ].some(([before,after])=>String(before)!==String(after));
  if(protectedChanged)return {
    error:"A nota possui pagamento ativo. Estorne o pagamento antes de alterar obra, pedido ou valores.",
  };
  return {
    invoice:{
      ...current,...raw,id,obraId,pedidoId,numero,emissao,vencimento,
      // Nota manual ou lida pela IA nasce sem fornecedor; sem isso a avaliação do
      // fornecedor não enxerga a nota. Herda do pedido, nunca sobrescreve o que existe.
      fornecedorId:String(raw.fornecedorId||current?.fornecedorId||pedido?.fornecedorId||""),
      valorBruto:grossCents/100,valorLiquido:liquidCents/100,
      retencoes:retentions.retencoes,rateios:allocations.rateios,
      // Só os campos conhecidos do item do XML (C3.1).
      ...(Array.isArray(raw.itensNota)?{itensNota:raw.itensNota.map(item=>({
        nItem:Number(item.nItem||0),codigo:String(item.codigo||"").slice(0,60),
        descricao:String(item.descricao||"").slice(0,200),ncm:String(item.ncm||"").slice(0,10),
        unidade:String(item.unidade||"").slice(0,10),qtd:Number(item.qtd||0),
        precoUnit:Number(item.precoUnit||0),valorTotal:Number(item.valorTotal||0),
        pedidoItemId:String(item.pedidoItemId||""),
      }))}:{}),
      pagamentos:(current?.pagamentos||[]).map(item=>({...item})),
      // A liberação ao cliente só muda pelo comando próprio: salvar a nota mantém a marca gravada.
      documentos:(raw.documentos||current?.documentos||[]).map((item,index)=>{
        const stored=(current?.documentos||[]).find((doc,position)=>String(doc?.id||`anexo-${position}`)===String(item?.id||`anexo-${index}`));
        const next={...item};delete next.publicarCliente;
        return stored?.publicarCliente===true?{...next,publicarCliente:true}:next;
      }),
    },
  };
};

const saveInvoice=(data,command,now)=>{
  const raw=command.payload?.invoice||{};
  const current=invoiceById(data,raw.id);
  if(current&&!sameVersion(current,command.expectedVersion)){
    return fail("A nota fiscal foi alterada por outra pessoa. Atualize a tela.");
  }
  if(!current&&command.expectedVersion!==0)return fail("A criação da nota exige versão inicial zero.");
  const normalized=normalizeInvoice(data,raw,current);
  if(normalized.error)return fail(normalized.error);
  const actor=actorOf(command);
  const candidate={
    ...normalized.invoice,
    status:current?.status||"recebida",
    conferenciaFiscalPendente:Boolean(current?.conferenciaFiscalPendente),
    version:current?versionOf(current)+1:1,
    criadoEm:current?.criadoEm||now,criadoPorId:current?.criadoPorId||actor.id,
    criadoPor:current?.criadoPor||actor.nome,
    atualizadoEm:now,updatedAt:now,updatedById:actor.id,updatedBy:actor.nome,
    analiseIA:normalized.invoice.analiseIA?{
      ...normalized.invoice.analiseIA,
      revisadoPorId:actor.id,revisadoPor:actor.nome,revisadoEm:now,
    }:null,
  };
  const base=(data.notasFiscais||[]).filter(item=>String(item.id)!==candidate.id);
  const projection={...data,notasFiscais:[...base,candidate]};
  const match=candidate.pedidoId
    ?analyzePurchaseThreeWayMatch(projection,candidate.pedidoId):null;
  const labels={
    RECEIPT_EXCEEDS_ORDER:"Recebimento físico acima do pedido.",
    INVOICE_EXCEEDS_ORDER:"Notas fiscais acima do valor contratado no pedido.",
    INVOICE_EXCEEDS_PHYSICAL_RECEIPT:"Valor fiscal acima do material fisicamente recebido.",
  };
  const pedidoDaNota=(projection.pedidos||[]).find(item=>String(item.id)===String(candidate.pedidoId||""));
  const itensPedido=new Map((pedidoDaNota?.itens||[]).map(item=>[String(item.id),item]));
  const divergenciasItens=(Array.isArray(candidate.itensNota)?candidate.itensNota:[]).flatMap(item=>{
    const nome=String(item.descricao||`Item ${item.nItem||""}`).trim();
    if(!item.pedidoItemId)return candidate.pedidoId?[`${nome}: sem item correspondente no pedido.`]:[];
    return divergenciasDoItem({qtd:Number(item.qtd||0),precoUnit:Number(item.precoUnit||0)},itensPedido.get(String(item.pedidoItemId)))
      .map(texto=>`${nome}: ${texto}`);
  });
  const divergencias=[...(match?.issues||[]).map(issue=>
    `${labels[issue.code]||issue.code} Diferença: R$ ${(Math.abs(issue.differenceCents||0)/100).toFixed(2)}.`),...divergenciasItens];
  const saved={
    ...candidate,divergencias,
    threeWayMatch:match?{
      status:match.status,orderedCents:match.orderedCents,
      receivedCents:match.receivedCents,invoicedCents:match.invoicedCents,
      checkedAt:now,
    }:null,
  };
  return {
    ok:true,entityId:saved.id,
    summary:{divergenceCount:divergencias.length},
    data:{...data,notasFiscais:current
      ?(data.notasFiscais||[]).map(item=>item.id===saved.id?saved:item)
      :[...(data.notasFiscais||[]),saved]},
  };
};

const approveInvoice=(data,command,now)=>{
  const payload=command.payload||{};
  const invoice=invoiceById(data,payload.invoiceId);
  if(!invoice||inactiveStatus(invoice.status))return fail("Nota fiscal não encontrada ou inativa.");
  if(!sameVersion(invoice,command.expectedVersion)){
    return fail("A nota fiscal foi alterada por outra pessoa. Atualize a tela.");
  }
  if(invoice.status==="aprovada"||invoice.status==="paga"&&!invoice.conferenciaFiscalPendente)return fail("A nota fiscal já foi aprovada.");
  if(isDateInClosedPeriod(data,invoice.emissao))return fail("O período financeiro desta nota está fechado.");
  if(invoice.rateios?.length){
    const grossCents=toCents(invoice.valorBruto??invoice.valorTotal??invoice.total??invoice.valor);
    const totalCents=invoice.rateios.filter(active).reduce((sum,item)=>sum+Math.max(0,invoiceAllocationCents(item,grossCents)),0);
    if(totalCents!==grossCents)return fail("A soma dos rateios precisa conferir com o valor bruto da nota.");
  }
  const actor=actorOf(command);
  const approved={
    ...invoice,status:invoice.status==='paga'?'paga':'aprovada',conferenciaFiscalPendente:false,aprovadoPorId:actor.id,aprovadoPor:actor.nome,
    aprovadoEm:now,atualizadoEm:now,updatedAt:now,
    // Quem aprovou aceitando divergências fica registrado, com quais eram.
    ...((invoice.divergencias||[]).length?{
      riscoAceito:true,divergenciasAceitas:[...invoice.divergencias],
      riscoAceitoPorId:actor.id,riscoAceitoPor:actor.nome,riscoAceitoEm:now,
    }:{}),
    updatedById:actor.id,updatedBy:actor.nome,version:versionOf(invoice)+1,
  };
  return {
    ok:true,entityId:approved.id,
    data:{...data,notasFiscais:(data.notasFiscais||[])
      .map(item=>item.id===approved.id?approved:item)},
  };
};

// Rejeitar a nota tira o custo e a conta a pagar dela do razão (a nota vira
// `rejeitada`, que o razão não reconhece) sem apagar nada: o registro, o
// vínculo com o pedido e o motivo ficam para auditoria.
const rejectInvoice=(data,command,now)=>{
  const payload=command.payload||{};
  const invoice=invoiceById(data,payload.invoiceId);
  if(!invoice)return fail("Nota fiscal não encontrada.");
  if(inactiveStatus(invoice.status))return fail("Esta nota já foi rejeitada ou cancelada.");
  if(!sameVersion(invoice,command.expectedVersion)){
    return fail("A nota fiscal foi alterada por outra pessoa. Atualize a tela.");
  }
  const reason=String(payload.reason||"").trim();
  if(!reason)return fail("Informe o motivo da rejeição da nota fiscal.");
  if(isDateInClosedPeriod(data,invoice.emissao))return fail("O período financeiro desta nota está fechado.");
  if(invoicePayments(invoice).length){
    return fail("A nota possui pagamento ativo. Estorne o pagamento antes de rejeitá-la.");
  }
  const actor=actorOf(command);
  const rejected={
    ...invoice,status:"rejeitada",statusAnterior:invoice.status||"",
    motivoRejeicao:reason,rejeitadoPorId:actor.id,rejeitadoPor:actor.nome,rejeitadoEm:now,
    atualizadoEm:now,updatedAt:now,updatedById:actor.id,updatedBy:actor.nome,
    version:versionOf(invoice)+1,
  };
  return {
    ok:true,entityId:rejected.id,
    data:{...data,notasFiscais:(data.notasFiscais||[])
      .map(item=>item.id===rejected.id?rejected:item)},
  };
};

// Só a visibilidade do anexo no Portal do Cliente: valor, status e competência da nota não mudam.
const publishInvoiceDocument=(data,command,now)=>{
  const {invoiceId,documentId,publish}=command.payload||{};
  const invoice=invoiceById(data,invoiceId);
  if(!invoice)return fail("Nota fiscal não encontrada.");
  if(!sameVersion(invoice,command.expectedVersion)){
    return fail("A nota fiscal foi alterada por outra pessoa. Atualize a tela.");
  }
  const same=(item,index)=>String(item?.id||`anexo-${index}`)===String(documentId);
  if(typeof publish!=="boolean"||!(invoice.documentos||[]).some(same))return fail("Anexo da nota fiscal não encontrado.");
  const actor=actorOf(command);
  const saved={
    ...invoice,documentos:invoice.documentos.map((item,index)=>same(item,index)?{...item,publicarCliente:publish}:item),
    atualizadoEm:now,updatedAt:now,updatedById:actor.id,updatedBy:actor.nome,version:versionOf(invoice)+1,
  };
  return {ok:true,entityId:saved.id,data:{...data,notasFiscais:data.notasFiscais.map(item=>item.id===saved.id?saved:item)}};
};

export const invoiceCommandObraId=(data={},command={})=>{
  if(command.type===INVOICE_COMMAND.INVOICE_SAVED){
    const raw=command.payload?.invoice||{};
    return String(invoiceById(data,raw.id)?.obraId||raw.obraId||"");
  }
  return String(invoiceById(data,command.payload?.invoiceId)?.obraId||"");
};

export const applyInvoiceCommand=(data={},command={},now=new Date().toISOString())=>{
  if(!INVOICE_COMMAND_TYPES.has(command.type))return null;
  if(!command.actorId)return fail("Sessão do usuário indisponível para alterar notas fiscais.");
  if(command.type===INVOICE_COMMAND.INVOICE_SAVED)return saveInvoice(data,command,now);
  if(command.type===INVOICE_COMMAND.INVOICE_REJECTED)return rejectInvoice(data,command,now);
  if(command.type===INVOICE_COMMAND.INVOICE_DOCUMENT_PUBLICATION_SET)return publishInvoiceDocument(data,command,now);
  return approveInvoice(data,command,now);
};
