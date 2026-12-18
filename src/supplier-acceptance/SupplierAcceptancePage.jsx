import {portalCompany} from '../client-portal/company.js';
import { BRAND } from "../brand/identity.js";
import { useEffect, useState } from "react";
import { Alert } from "../components/ui/alert.jsx";
import { Button } from "../design-system/primitives/Button.jsx";
import { Input } from "../design-system/primitives/Input.jsx";
import { Textarea } from "../design-system/primitives/Textarea.jsx";
import "../domains/compras/components/supplier-quote.css";

// Página pública do aceite do pedido pelo fornecedor (C2.5). O código vem no
// fragmento da URL (#...), que o navegador nunca envia ao servidor nem em
// Referer; só esta página o lê e manda no corpo da requisição.
function tokenDaUrl(){
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return "";
  }
}
const brl=value=>Number(value||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const dataBr=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||""))?String(value).split("-").reverse().join("/"):"";
const nomeObrigatorio="Informe o nome de quem confirma o pedido.";

const chamar=async body=>{
  const resposta=await fetch("/api/data",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({companyId:portalCompany(),...body})});
  const json=await resposta.json().catch(()=>({}));
  if(!resposta.ok)throw new Error(json.error||"Não foi possível concluir. Tente novamente.");
  return json;
};

export default function SupplierAcceptancePage(){
  const [token]=useState(tokenDaUrl);
  const [estado,setEstado]=useState({carregando:true,erro:"",dados:null});
  const [form,setForm]=useState({nome:"",previsao:"",observacao:""});
  const [erroNome,setErroNome]=useState("");
  const [enviando,setEnviando]=useState(false);
  const [confirmado,setConfirmado]=useState(false);

  useEffect(()=>{
    document.title="Aceite do pedido de compra";
    if(!token){setEstado({carregando:false,erro:"Link de aceite inválido. Peça um novo link ao setor de Compras.",dados:null});return;}
    let ativo=true;
    chamar({action:"pedido-aceite-ver",token})
      .then(dados=>{if(!ativo)return;setEstado({carregando:false,erro:"",dados});setForm(f=>({...f,previsao:dados.pedido?.previsao||""}));})
      .catch(error=>{if(ativo)setEstado({carregando:false,erro:error.message,dados:null});});
    return()=>{ativo=false;};
  },[token]);

  const confirmar=async event=>{
    event.preventDefault();
    if(form.nome.trim().length<3){setErroNome(nomeObrigatorio);return;}
    setEstado(s=>({...s,erro:""}));
    setEnviando(true);
    try{
      await chamar({action:"pedido-aceite-confirmar",token,...form});
      setConfirmado(true);setEstado(s=>({...s,erro:""}));
    }catch(error){setEstado(s=>({...s,erro:error.message}));}
    finally{setEnviando(false);}
  };

  const {carregando,erro,dados}=estado;
  const pedido=dados?.pedido;
  return <main className="supplier-public">
      <h1 className="arcd-heading-page">Aceite do pedido de compra{pedido?.numero?` ${pedido.numero}`:""}</h1>
      <p className="arcd-body-muted">{pedido?.empresa||BRAND.name} · Portal do fornecedor</p>
      {carregando&&<p role="status">Carregando o pedido…</p>}
      {!carregando&&!pedido&&<Alert variant="destructive">{erro||"Pedido indisponível."}</Alert>}
      {pedido&&<>
        <section className="mrc-box supplier-public__order" aria-label="Dados do pedido">
          <p><b>Fornecedor:</b> {pedido.fornecedor}</p>
          {pedido.obra&&<p><b>Obra:</b> {pedido.obra}</p>}
          {pedido.enderecoEntrega&&<p><b>Entrega em:</b> {pedido.enderecoEntrega}</p>}
          {pedido.previsao&&<p><b>Entrega prevista:</b> {dataBr(pedido.previsao)}</p>}
          <ul>
            {pedido.itens.map((item,index)=><li key={index}>
              <span><b>{item.descricao}</b>
                <span className="arcd-body-muted">{item.qtd.toLocaleString("pt-BR")} {item.unidade} × {brl(item.precoUnit)}</span></span>
              <b className="arcd-number">{brl(item.total)}</b>
            </li>)}
          </ul>
          <p className="supplier-public__total"><b>Total do pedido</b><b className="arcd-number">{brl(pedido.total)}</b></p>
        </section>
        {(confirmado||dados.situacao==="aceito")&&<Alert role="status">
          <p>Pedido aceito{pedido.aceite?.nome&&!confirmado?` por ${pedido.aceite.nome} em ${dataBr(pedido.aceite.data)}`:""}. Obrigado!</p>
        </Alert>}
        {dados.situacao==="alterado"&&!confirmado&&<Alert variant="warning">
          <p>Este pedido foi alterado depois do envio do link. Peça um novo link ao setor de Compras.</p>
        </Alert>}
        {dados.situacao==="pendente"&&!confirmado&&<form onSubmit={confirmar} className="mrc-box supplier-public__form">
          <h2 className="arcd-heading-section">Confirmar o pedido</h2>
          <Input id="aceite-nome" label="Seu nome" required error={erroNome} value={form.nome} maxLength={120} autoComplete="name"
            onInvalid={event=>{event.preventDefault();setErroNome(nomeObrigatorio);event.currentTarget.focus();}}
            onChange={event=>{setErroNome("");setForm(f=>({...f,nome:event.target.value}));}}/>
          <Input id="aceite-previsao" label="Data de entrega que vocês garantem" type="date" value={form.previsao} onChange={e=>setForm(f=>({...f,previsao:e.target.value}))}/>
          <Textarea id="aceite-obs" label="Observação" maxLength={500} value={form.observacao} onChange={e=>setForm(f=>({...f,observacao:e.target.value}))}/>
          {erro&&<Alert variant="destructive">{erro}</Alert>}
          <Button type="submit" loading={enviando} loadingLabel="Enviando…">Aceitar pedido</Button>
          <p className="arcd-body-muted">Link válido até {dataBr(String(dados.expiraEm||"").slice(0,10))}.</p>
        </form>}
      </>}
  </main>;
}
