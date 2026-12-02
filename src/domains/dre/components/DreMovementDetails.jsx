import {useEffect,useRef,useState} from "react";
import {DataTable} from "../../../design-system/data/DataTable.jsx";
import {Button} from "../../../design-system/primitives/Button.jsx";
import {RecordAction} from "../../../design-system/primitives/RecordAction.jsx";
import {fmt,fmtDate,fmtDateFull} from "../../../legacy/format.js";

export default function DreMovementDetails({rows,transactions,children}) {
  const [selectedId,setSelectedId]=useState("");
  const trigger=useRef(null);
  const list=useRef(null);
  const back=useRef(null);
  const selected=rows.find(row=>row.id===selectedId);
  const hasSelection=Boolean(selected);
  const bank=selected?.transactionId
    ? transactions.find(item=>String(item.id)===String(selected.transactionId))
    : null;
  const bankText=bank?.descricaoOriginal||bank?.descricao;
  const restoreFocus=()=>{
    const target=trigger.current?.isConnected ? trigger.current : list.current?.querySelector("input")||list.current;
    target?.focus();
  };
  useEffect(()=>{
    if (hasSelection) back.current?.focus();
    else if (selectedId) {
      setSelectedId("");
      restoreFocus();
    }
  },[hasSelection,selectedId]);

  const close=()=>{
    setSelectedId("");
    requestAnimationFrame(restoreFocus);
  };
  const amount=row=><strong className={row.valorExibido<0?"dre-movement-amount is-negative":"dre-movement-amount"}>{fmt(row.valorExibido)}</strong>;
  const columns=[
    {key:"data",header:"Data",hideable:false,sortable:false,render:row=>fmtDate(row.data)},
    {key:"descricao",header:"Movimento",hideable:false,sortable:false,render:row=><div className="dre-movement-identity">
      <RecordAction onClick={event=>{trigger.current=event.currentTarget;setSelectedId(row.id);}}
        aria-label={`Consultar ${row.descricao}, ${fmt(row.valorExibido)}`}>{row.descricao}</RecordAction>
      <small>{row.obra} · {row.categoria || "Sem categoria"}</small>
    </div>},
    {key:"valorExibido",header:"Valor",hideable:false,sortable:false,align:"end",render:amount},
  ];

  return <>
    <div ref={list} hidden={hasSelection} tabIndex={-1}>
      {children}
      <div className="dre-movement-table">
        <DataTable data={rows} columns={columns} pagination={{pageSize:12}}
          emptyMessage="Nenhum movimento encontrado com estes filtros."/>
      </div>
    </div>
    {selected&&<section className="dre-movement-fields" aria-label="Detalhes do movimento">
      <Button ref={back} variant="secondary" size="sm" onClick={close}>Voltar aos movimentos</Button>
      <h3>{selected.descricao}</h3>
      {selected.nota&&<p>{selected.nota}</p>}
      <dl>
        <div><dt>Valor</dt><dd>{amount(selected)}</dd></div>
        {selected.data&&<div><dt>Data</dt><dd>{fmtDateFull(selected.data)}</dd></div>}
        {selected.competencia&&<div><dt>Competência</dt><dd>{selected.competencia.split("-").reverse().join("/")}</dd></div>}
        <div><dt>Obra</dt><dd>{selected.obra}</dd></div>
        <div><dt>Categoria</dt><dd>{selected.categoria||"Sem categoria"}</dd></div>
        {selected.documento&&<div><dt>Documento</dt><dd>{selected.documento}</dd></div>}
        {bankText&&bankText!==selected.descricao&&<div><dt>Descrição original do extrato</dt><dd>{bankText}</dd></div>}
      </dl>
    </section>}
  </>;
}
