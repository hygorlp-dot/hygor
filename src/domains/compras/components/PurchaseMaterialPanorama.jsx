import {useLayoutEffect,useRef} from "react";
import {DataTable} from "../../../design-system/data/DataTable.jsx";
import {contar} from "../../../design-system/copy.js";
import {Button} from "../../../design-system/primitives/Button";
import {Input} from "../../../design-system/primitives/Input";
import {panoramaSourceLabels} from "../material-panorama.js";

const quantity=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:6});
const currency=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:4});
const columns=[
  {key:"name",header:"Insumo",hideable:false,render:row=><div className="break-words">{row.name}{row.codigo&&<small className="block">{row.codigo}</small>}{row.review&&<small className="block">Conferir cadastro ou unidade</small>}</div>},
  {key:"unidade",header:"Unidade",hideable:false},
  ...[
    ["orcado","Orçado"],["solicitado","Solicitado"],["cotado","Cotado"],
    ["comprometido","Comprometido"],["recebido","Recebido"],["aReceber","A receber"],
  ].map(([key,header])=>({key,header,align:"end",hideable:false,render:row=>row[key]==null?"—":quantity.format(row[key])})),
];

export default function PurchaseMaterialPanorama({model,hasBudget,query,onQuery,selected,onSelect,onOpenSource,onOpenBudget,onOpenHistory}){
  const trigger=useRef(null),heading=useRef(null),list=useRef(null);
  const detail=model.rows.find(row=>row.id===selected);
  useLayoutEffect(()=>{
    if(heading.current){heading.current.focus({preventScroll:true});heading.current.scrollIntoView({block:"nearest"});}
  },[detail?.id]);
  const close=()=>{onSelect(null);(trigger.current?.isConnected?trigger.current:list.current)?.focus();};
  const action={key:"sources",header:"Origens",hideable:false,sortable:false,render:row=><Button type="button" variant="secondary"
    aria-label={`Conferir origens de ${row.name} em ${row.unidade}`} onClick={event=>{trigger.current=event.currentTarget;onSelect(row.id);}}>Conferir origens</Button>};
  return <section className="purchase-material-panorama grid gap-3" aria-label="Panorama por insumo">
    <div>
    <h3 ref={list} tabIndex={-1}>Panorama por insumo</h3>
    <p>As quantidades mostram cada etapa da compra. Leia as etapas separadamente, pois o mesmo insumo pode passar por várias delas.</p>
    {!hasBudget&&<p>Sem orçamento de controle aprovado. As quantidades de Compras continuam disponíveis.</p>}
    {model.pendingBudget>0&&<p>{contar(model.pendingBudget,"insumo do orçamento com vínculo ou unidade a conferir","insumos do orçamento com vínculo ou unidade a conferir")} antes da comparação.</p>}
    </div>
    <Input label="Buscar insumo" type="search" value={query} onChange={event=>{onSelect(null);onQuery(event.target.value);}}/>
    {detail&&<section className="mrc-box mrc-box--padded" aria-labelledby="purchase-panorama-origin-title">
      <h4 ref={heading} tabIndex={-1} id="purchase-panorama-origin-title" className="break-words">Origens de {detail.name} · {detail.unidade}</h4>
      <Button type="button" variant="ghost" onClick={close}>Voltar à lista de insumos</Button>
      {detail.sources.some(source=>source.kind==='quote')&&<p>Para cotações alternativas da mesma solicitação, a tabela considera a maior quantidade.</p>}
      <ul className="grid gap-2">{detail.sources.map(source=><li key={JSON.stringify([source.kind,source.id,source.itemId])} className="break-words">
        <strong>{panoramaSourceLabels[source.kind]} {source.label} · {quantity.format(source.quantity)} {detail.unidade}</strong>
        {source.kind==='budget'?<ul>{source.items.map(item=><li key={item.id}>{item.label}{onOpenBudget&&<Button type="button" variant="ghost"
          onClick={()=>onOpenBudget({budgetId:source.id,budgetVersionId:source.versionId,itemId:item.id})}>Abrir item no Orçamento</Button>}</li>)}</ul>:<>
          {source.kind==='order'&&<p>Recebido {quantity.format(source.received)} · A receber {quantity.format(source.open)} {detail.unidade}
            {source.unitPrice!=null&&` · Preço do pedido ${currency.format(source.unitPrice)} / ${detail.unidade}`}</p>}
          <Button type="button" variant="ghost" onClick={()=>onOpenSource(source)}>Abrir {panoramaSourceLabels[source.kind].toLocaleLowerCase("pt-BR")} {source.label}</Button>
        </>}
      </li>)}</ul>
      {detail.materialId&&detail.sources.some(source=>source.kind==='order')&&<Button type="button" variant="secondary" onClick={()=>onOpenHistory(detail)}>Ver histórico de preços deste insumo</Button>}
    </section>}
    <DataTable data={model.rows} columns={[...columns,action]}
      mobileConfig={{title:"name",subtitle:row=>[row.codigo,row.unidade,row.review?"Conferir cadastro ou unidade":""].filter(Boolean).join(" · "),
        primaryFields:["orcado","solicitado","cotado","comprometido","recebido","aReceber","sources"]}} emptyMessage="Nenhum insumo encontrado neste recorte."/>
  </section>;
}
