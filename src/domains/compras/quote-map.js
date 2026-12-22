// Mapa de cotação (C1.3): uma cotação cobre vários itens e cada fornecedor
// informa preço por item. A decisão é por item e gera um pedido por
// fornecedor vencedor. Cotações antigas (um material, `precoUnit` na
// proposta) são lidas como um mapa de um item só, para a tela e o servidor
// usarem a mesma regra nos dois formatos.

import { contar } from "../../design-system/copy.js";
import { toCents } from "../financeiro/facts.js";
import { custoFinalDaProposta } from "./final-cost.js";
import { estaIndisponivel } from "./quote-availability.js";
export const ITEM_COTACAO_LEGADO="__item";
const EPS=0.000001;

export const cotacaoMultiItens=quote=>Array.isArray(quote?.itens)&&quote.itens.length>0;

export const itensDaCotacao=quote=>{
  if(cotacaoMultiItens(quote))return quote.itens;
  if(!quote?.materialId)return [];
  return [{
    id:ITEM_COTACAO_LEGADO,materialId:quote.materialId,qtd:Number(quote.qtd||0),
    unidadeRef:quote.unidadeRef||"",unidadeCompra:quote.unidadeCompra||"",
    fatorConversao:Number(quote.fatorConversao||1),precoRef:Number(quote.precoRef||0),
    orcItemId:quote.orcItemId||"",orcNivel1Id:quote.orcNivel1Id||"",solicitacaoItemId:quote.solicitacaoItemId||"",
  }];
};

// Célula indisponível (RF04) não tem preço, mesmo que a proposta ainda guarde
// um valor antigo: nenhum consumidor pode usá-lo como oferta.
export const precoDaProposta=(quote,proposal,itemId)=>{
  if(estaIndisponivel(quote,proposal?.id,itemId))return 0;
  const value=cotacaoMultiItens(quote)
    ?Number(proposal?.precos?.[itemId]||0)
    :Number(proposal?.precoUnit||0);
  return Number.isFinite(value)&&value>0?value:0;
};

// Propostas com ao menos uma oferta apta: preço positivo em item não marcado como
// indisponível e sem resposta aguardando revisão. Recusa total e proposta ainda sem
// preço participam da cotação, mas não contam como proposta em indicador nem no
// portal do cliente.
const emRevisao=(quote,proposal)=>(quote?.respostasFornecedor||[]).some(r=>r.proposalId===proposal.id&&r.status==="pendente");
export const propostasComOferta=quote=>{
  const itemIds=cotacaoMultiItens(quote)?quote.itens.map(item=>item.id):[ITEM_COTACAO_LEGADO];
  return (quote?.propostas||[]).filter(proposal=>!emRevisao(quote,proposal)
    &&itemIds.some(itemId=>precoDaProposta(quote,proposal,itemId)>0));
};

// Decisões por item: {itemId:{propostaId,pedidoId,justificativa}}. A cotação
// antiga guarda só `escolhida`/`pedidoId`.
export const decisoesDaCotacao=quote=>{
  if(cotacaoMultiItens(quote))return quote.decisoes||{};
  if(quote?.status==="decidida"&&quote.pedidoId){
    return {[ITEM_COTACAO_LEGADO]:{propostaId:quote.escolhida||"",pedidoId:quote.pedidoId,
      justificativa:quote.justificativaEscolha||""}};
  }
  return {};
};

// Compra do saldo: parte dos itens que a proposta cotou já virou pedido, dela ou de outro
// fornecedor. O frete é cobrado inteiro no pedido do saldo (decisão do responsável em
// 22/12/2026). Desconto, impostos e despesas acompanham o valor comprado: o que resta da
// proposta, depois dos pedidos vivos dela, é rateado entre os itens que ela não vendeu, para o
// mesmo desconto não valer duas vezes nem sumir quando um pedido é cancelado.
// Decisão antiga não guarda a parcela: levou a proposta inteira.
const jaTemItemDecidido=(quote,proposta)=>Object.keys(decisoesDaCotacao(quote)).some(itemId=>precoDaProposta(quote,proposta,itemId)>0);
const temCustoDaCesta=proposta=>Object.values(proposta.custoFinal||{}).some(value=>Number(value)>0);
export const custoNaDecisao=(quote,proposta)=>{
  const {custoFinal}=proposta,cesta={...custoFinalDaProposta(quote,proposta),custoFinal};
  if(!cesta.complete||!temCustoDaCesta(proposta)||!jaTemItemDecidido(quote,proposta))return cesta;
  const decisoes=decisoesDaCotacao(quote),itens=itensDaCotacao(quote).filter(item=>!decisoes[item.id]);
  if(!itens.length)return cesta;
  const saldo={...quote,itens},naoVendidos=itensDaCotacao(quote).filter(item=>decisoes[item.id]?.propostaId!==proposta.id);
  const parte=custoFinalDaProposta(saldo,proposta).subtotal/custoFinalDaProposta({...quote,itens:naoVendidos},proposta).subtotal||0;
  const levados=Object.values(Object.fromEntries(Object.values(decisoes).filter(d=>d.propostaId===proposta.id).map(d=>[d.pedidoId,d.custoFinal||custoFinal])));
  const doSaldo=Object.fromEntries(Object.entries(custoFinal).map(([key,value])=>[key,key==="frete"?value
    :Math.round(parte*Math.max(0,levados.reduce((resta,custo)=>resta-toCents(custo[key]),toCents(value))))/100]));
  return {...custoFinalDaProposta(saldo,{...proposta,custoFinal:doSaldo}),custoFinal:doSaldo};
};

// Linha decidida mostra o preço que foi para o pedido. Decisões antigas não o guardam.
export const precoDecidido=(decisao,proposta)=>decisao?.propostaId===proposta.id?decisao.precoUnit:undefined;

// Linhas do mapa: uma por item, com as ofertas ordenadas pelo menor preço
// (empate pelo menor prazo) e a melhor destacada. Oferta indisponível não
// entra, e o rateio do custo final já a exclui. O menor total só é destacado
// entre propostas que cobrem todas as linhas da cotação e com custo final completo:
// frete não informado não é frete zero. Cotação antiga, sem custo final em nenhuma
// proposta, compara só os preços.
export const mapaDaCotacao=quote=>{
  const propostas=(quote?.propostas||[]).filter(p=>!emRevisao(quote,p));
  const custos=new Map(propostas.map(p=>[p.id,custoFinalDaProposta(quote,p)]));
  const naDecisao=new Map(propostas.map(p=>[p.id,custoNaDecisao(quote,p)]));
  const decisoes=decisoesDaCotacao(quote);
  const linhas=itensDaCotacao(quote).map(item=>{
    const qtd=Number(item.qtd||0);
    const ofertas=propostas
      .filter(proposta=>!estaIndisponivel(quote,proposta.id,item.id))
      .map(proposta=>({proposta,precoUnit:precoDecidido(decisoes[item.id],proposta)??(decisoes[item.id]?custos:naDecisao).get(proposta.id).precosFinais[item.id]??precoDaProposta(quote,proposta,item.id)}))
      .filter(oferta=>oferta.precoUnit>0)
      .map(oferta=>({...oferta,total:oferta.precoUnit*qtd}))
      .sort((a,b)=>a.precoUnit-b.precoUnit
        ||Number(a.proposta.prazoDias||999)-Number(b.proposta.prazoDias||999));
    const menorPreco=ofertas[0]?.precoUnit||0;
    return {
      item,qtd,ofertas,menorPreco,melhorPropostaId:ofertas[0]?.proposta.id||"",
      decisao:decisoes[item.id]||null,
    };
  });
  const totaisPorProposta=Object.fromEntries(propostas.map(proposta=>[proposta.id,
    custos.get(proposta.id).total??linhas.reduce((sum,linha)=>sum+precoDaProposta(quote,proposta,linha.item.id)*linha.qtd,0)]));
  const pendentes=linhas.filter(linha=>!linha.decisao);
  const coberturaPorProposta=Object.fromEntries(propostas.map(proposta=>[proposta.id,
    pendentes.filter(linha=>linha.ofertas.some(oferta=>oferta.proposta.id===proposta.id)).length]));
  const cestaCompletaPorProposta=Object.fromEntries(propostas.map(proposta=>[proposta.id,
    linhas.length>0&&linhas.every(linha=>linha.ofertas.some(oferta=>oferta.proposta.id===proposta.id))]));
  const usaCustoFinal=propostas.some(proposta=>proposta.custoFinal);
  const menorTotalCompletoPropostaId=propostas
    .filter(proposta=>!usaCustoFinal||custos.get(proposta.id).complete)
    .filter(proposta=>cestaCompletaPorProposta[proposta.id]&&Number(totaisPorProposta[proposta.id])>0)
    .sort((a,b)=>Number(totaisPorProposta[a.id])-Number(totaisPorProposta[b.id]))[0]?.id||"";
  return {linhas,totaisPorProposta,totalPendente:pendentes.length,coberturaPorProposta,
    cestaCompletaPorProposta,menorTotalCompletoPropostaId};
};

export const itensPendentesDaCotacao=quote=>mapaDaCotacao(quote).linhas.filter(linha=>!linha.decisao);

// Sugestão inicial da tela: a melhor oferta de cada item pendente, numa combinação que a decisão
// aceita. Proposta com custos adicionais só entra se levar todos os pendentes que cotou; senão, vale a próxima.
// Se comprar tudo de um fornecedor custar menos que essa combinação, a sugestão é ele.
export const sugestaoDeEscolhas=quote=>{
  const pendentes=itensPendentesDaCotacao(quote),fora=new Set(),cotou=(linha,id)=>linha.ofertas.find(oferta=>oferta.proposta.id===id);
  const linhas=pendentes.filter(linha=>linha.melhorPropostaId&&linha.ofertas.every(({proposta})=>!proposta.custoFinal||custoNaDecisao(quote,proposta).complete));
  for(;;){
    const escolhas=Object.fromEntries(linhas
      .map(linha=>[linha.item.id,linha.ofertas.find(({proposta})=>!fora.has(proposta.id))?.proposta.id])
      .filter(([,propostaId])=>propostaId));
    const dividida=quote.propostas?.find(({id,...proposta})=>temCustoDaCesta(proposta)&&Object.values(escolhas).includes(id)
      &&pendentes.some(linha=>escolhas[linha.item.id]!==id&&cotou(linha,id)));
    // Compara só os itens cobertos (algum pode ficar sem fornecedor) até ninguém vencer inteiro.
    for(let atual=escolhas;!dividida;){
      const cobertas=linhas.filter(linha=>atual[linha.item.id]);
      const soma=escolha=>cobertas.reduce((total,linha)=>total+toCents(cotou(linha,escolha(linha))?.total??Infinity),0);
      let menor=soma(linha=>atual[linha.item.id]),unica="";
      for(const {id,...proposta} of quote.propostas||[]){
        const total=soma(()=>id);
        if(total<menor&&!(temCustoDaCesta(proposta)&&pendentes.some(linha=>cotou(linha,id)&&!linhas.includes(linha)))){menor=total;unica=id;}
      }
      if(!unica)return atual;
      atual=Object.fromEntries(linhas.filter(linha=>cotou(linha,unica)).map(linha=>[linha.item.id,unica]));
    }
    fora.add(dividida.id);
  }
};

// Exige justificativa quando a escolha não é a mais barata ou quando o item
// tem menos de duas ofertas (sem concorrência).
export const escolhaPrecisaJustificativa=(linha,propostaId)=>{
  if(linha.ofertas.length<2)return true;
  const oferta=linha.ofertas.find(item=>String(item.proposta.id)===String(propostaId));
  return !oferta||oferta.precoUnit>linha.menorPreco+EPS;
};

// Valida as escolhas de itens pendentes e agrupa por fornecedor. Itens sem
// escolha ficam pendentes para uma decisão posterior.
export const avaliarEscolhasCotacao=(quote,escolhas={},justificativas={})=>{
  const warnings=[];
  const pendentes=itensPendentesDaCotacao(quote);
  const pendentesPorId=new Map(pendentes.map(linha=>[String(linha.item.id),linha]));
  const escolhidos=Object.entries(escolhas||{}).filter(([,propostaId])=>propostaId);
  if(!escolhidos.length)return {erro:"Escolha a proposta de ao menos um item."};
  const grupos=new Map();
  let economia=0;
  const decisoes={};
  for(const [itemId,propostaId] of escolhidos){
    const linha=pendentesPorId.get(String(itemId));
    if(!linha)return {erro:"Um dos itens escolhidos não existe ou já virou pedido."};
    const oferta=linha.ofertas.find(item=>String(item.proposta.id)===String(propostaId));
    if(!oferta)return {erro:"A proposta escolhida não cotou este item."};
    if(oferta.proposta.custoFinal){
      const cost=custoNaDecisao(quote,oferta.proposta);
      if(!cost.complete)return {erro:"Complete frete, desconto, impostos adicionais e despesas da proposta antes de gerar pedidos. Informe zero quando não houver cobrança."};
      // Custo adicional não é fracionado: a decisão leva todos os itens da proposta ainda pendentes.
      if(temCustoDaCesta(oferta.proposta)&&pendentes.some(({item})=>precoDaProposta(quote,oferta.proposta,item.id)>0&&escolhas[item.id]!==propostaId)){
        return {erro:"A proposta com custos adicionais deve ser comprada integralmente. Para dividir os itens, revise a cotação com os custos de cada fornecedor."};
      }
    }
    const justificativa=String(justificativas?.[itemId]||"").trim();
    if(escolhaPrecisaJustificativa(linha,propostaId)&&!justificativa){
      warnings.push({code:'QUOTE_JUSTIFICATION_MISSING',stage:'compra',owner:'Compras',blocking:false,message:linha.ofertas.length<2?'Compra com uma única proposta e sem justificativa.':'Proposta mais cara escolhida sem justificativa.',resolution:'Registre a justificativa da decisão para manter a rastreabilidade da negociação.'});
    }
    const fornecedorId=String(oferta.proposta.fornecedorId);
    const grupoExistente=grupos.get(fornecedorId);
    if(grupoExistente&&grupoExistente.propostaId!==oferta.proposta.id){
      return {erro:"Use uma única proposta por fornecedor em cada decisão. Confira as condições antes de gerar o pedido."};
    }
    if(!grupos.has(fornecedorId)){
      grupos.set(fornecedorId,{fornecedorId,propostaId:oferta.proposta.id,
        prazoDias:Number(oferta.proposta.prazoDias||0),itens:[],
        custoFinal:custoNaDecisao(quote,oferta.proposta).custoFinal,
        custoDoSaldo:temCustoDaCesta(oferta.proposta)&&jaTemItemDecidido(quote,oferta.proposta)});
    }
    grupos.get(fornecedorId).itens.push({linha,precoUnit:oferta.precoUnit});
    // A economia compara com a cesta inteira do concorrente: decidir por partes não conta o
    // frete dele mais de uma vez.
    const maior=Math.max(...linha.ofertas.map(({proposta})=>custoFinalDaProposta(quote,proposta).precosFinais[linha.item.id]??precoDaProposta(quote,proposta,linha.item.id)));
    const economiaItem=Math.max(0,(maior-oferta.precoUnit)*linha.qtd);
    economia+=economiaItem;
    decisoes[linha.item.id]={propostaId:oferta.proposta.id,precoUnit:oferta.precoUnit,custoFinal:grupos.get(fornecedorId).custoFinal,justificativa,economia:economiaItem};
  }
  const lista=[...grupos.values()].map(grupo=>({
    ...grupo,total:grupo.itens.reduce((sum,item)=>sum+toCents(item.linha.qtd*item.precoUnit),0)/100,
  }));
  return {grupos:lista,economia,decisoes,warnings,
    total:lista.reduce((sum,grupo)=>sum+toCents(grupo.total),0)/100,
    restantes:pendentes.length-escolhidos.length};
};

// Leitura do mapa em frases curtas, para quem decide sem percorrer a tabela. Usa os mesmos
// números do mapa (custo final, itens ainda pendentes); não escolhe nada sozinho.
const reais=valor=>Number(valor||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export const resumoDaCotacao=(quote,nomeFornecedor=()=>"")=>{
  const pendentes=itensPendentesDaCotacao(quote);
  const linhas=pendentes.filter(linha=>linha.ofertas.length);
  if(!linhas.length){
    const participantes=(quote?.propostas||[]).length+(quote?.convidados||[]).length;
    if(!pendentes.length||!participantes||(quote.status&&quote.status!=="aberta"))return [];
    return [`${pendentes.length===1?"O item a decidir não tem oferta":`Nenhum dos ${pendentes.length.toLocaleString("pt-BR")} itens a decidir tem oferta`}. A cotação continua aberta.`];
  }
  // Linhas sem oferta apta (sem preço ou indisponíveis em todos) continuam na
  // contagem: não há "comprar tudo" nem economia de cesta integral sem elas.
  const semOferta=pendentes.length-linhas.length;
  const nome=proposta=>nomeFornecedor(proposta.fornecedorId)||proposta.fornecedorNome||"Fornecedor sem nome";
  const propostas=new Map(linhas.flatMap(linha=>linha.ofertas.map(oferta=>[oferta.proposta.id,oferta.proposta])));
  const resumo=[...propostas.values()].map(proposta=>{
    const ofertas=linhas.map(linha=>linha.ofertas.find(oferta=>oferta.proposta.id===proposta.id));
    return {proposta,vitorias:linhas.filter(linha=>linha.melhorPropostaId===proposta.id).length,
      completo:!semOferta&&ofertas.every(Boolean),total:ofertas.reduce((soma,oferta)=>soma+toCents(oferta?.total),0)/100};
  });
  const frases=[`${contar(pendentes.length,"item","itens")} a decidir, com preço de ${contar(resumo.length,"fornecedor","fornecedores")}.`];
  if(semOferta)frases.push(`${linhas.length.toLocaleString("pt-BR")} de ${contar(pendentes.length,"item","itens")} com oferta • ${semOferta.toLocaleString("pt-BR")} sem oferta.`);
  // O total dividido é o da combinação que a decisão aceita, com os centavos do pedido.
  const sugestao=sugestaoDeEscolhas(quote),avaliacao=avaliarEscolhasCotacao(quote,sugestao);
  const divide=linhas.every(linha=>sugestao[linha.item.id]),dividido=avaliacao.total,pedidos=contar(avaliacao.grupos?.length||0,"pedido","pedidos");
  const menores=linhas.every(linha=>sugestao[linha.item.id]===linha.melhorPropostaId),criterio=menores?"elo menor preço de cada item":"ela sugestão por item";
  const vencedores=resumo.filter(r=>r.vitorias).sort((a,b)=>b.vitorias-a.vitorias);
  frases.push(`Menor preço: ${vencedores.map(r=>`${nome(r.proposta)} em ${contar(r.vitorias,"item","itens")}`).join("; ")}.`);
  const unico=resumo.filter(r=>r.completo).sort((a,b)=>a.total-b.total)[0];
  if(semOferta){
    const alvo=linhas.length===1?"do item com oferta":`dos ${linhas.length.toLocaleString("pt-BR")} itens com oferta`;
    if(divide)frases.push(`Total ${alvo}, p${criterio}: ${reais(dividido)}, em ${pedidos}.`);
    frases.push(semOferta===1
      ?"O item sem oferta continua pendente na cotação."
      :`Os ${semOferta.toLocaleString("pt-BR")} itens sem oferta continuam pendentes na cotação.`);
  }else if(unico){
    const diferenca=divide?unico.total-dividido:0,tudo=`Comprar tudo de ${nome(unico.proposta)} custa ${reais(unico.total)}`;
    frases.push(diferenca>0.005
      ?`${tudo}. Dividir p${criterio} custa ${reais(dividido)}: ${reais(diferenca)} a menos (${(diferenca/unico.total*100).toLocaleString("pt-BR",{maximumFractionDigits:1})}%), em ${pedidos}.`
      :`${tudo}${divide&&menores?" e já é a combinação mais barata":""}.`);
  }else frases.push(`Nenhum fornecedor cotou todos os itens.${divide?` P${criterio}, o total é ${reais(dividido)}, em ${pedidos}.`:""}`);
  const semConcorrencia=linhas.filter(linha=>linha.ofertas.length<2).length;
  if(semConcorrencia)frases.push(`${contar(semConcorrencia,"item tem","itens têm")} só uma proposta e ${semConcorrencia===1?"exige":"exigem"} justificativa.`);
  const prazos=resumo.filter(r=>Number(r.proposta.prazoDias)>0).sort((a,b)=>Number(a.proposta.prazoDias)-Number(b.proposta.prazoDias));
  if(prazos.length>1&&Number(prazos[0].proposta.prazoDias)<Number(prazos.at(-1).proposta.prazoDias))
    frases.push(`Prazo de entrega: ${prazos.map(r=>`${nome(r.proposta)}, ${contar(Number(r.proposta.prazoDias),"dia","dias")}`).join("; ")}.`);
  return frases;
};
