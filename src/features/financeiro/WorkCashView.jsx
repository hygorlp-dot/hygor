import {useMemo,useRef,useState} from "react";
import {chaveDaTentativa} from "../../lib/tentativa.js";
import {Button} from "../../design-system/primitives/Button.jsx";
import {Dialog} from "../../design-system/primitives/Dialog.jsx";
import {Input} from "../../design-system/primitives/Input.jsx";
import {Select} from "../../design-system/primitives/Select.jsx";
import {PageHeader} from "../../design-system/patterns/PageHeader.jsx";
import {EmptyState} from "../../design-system/patterns/FeedbackState.jsx";
import {ScopeNote} from "../../design-system/patterns/ScopeNote.jsx";
import {WorkScopeNote} from "../../design-system/patterns/WorkScopeNote.jsx";
import {RecordListPagination} from "../../design-system/data/RecordListPagination.jsx";
import {useRecordPage} from "../../design-system/data/useRecordPage.js";
import {TaskDisclosure} from "../../design-system/patterns/TaskDisclosure.jsx";
import {RecordMore} from "../../design-system/primitives/RecordMore.jsx";
import {contar} from "../../design-system/copy.js";
import {pedirMotivo} from "../../design-system/confirmacao.js";
import {podeAcessarAba} from "../../domains/administracao/abas-acesso.js";
import {active,toCents} from "../../domains/financeiro/facts.js";
import {financialSearchText} from "../../domains/financeiro/search.js";
import {financialDateLabel,isFinancialDate} from "../../domains/financeiro/dates.js";
import {documentEvidenceInfo,entryEvidenceDocuments} from "../../domains/financeiro/document-evidence.js";
import {calculateWorkCash,workCashNature} from "../../domains/financeiro/work-cash.js";
import {WORK_CASH_COMMAND} from "../../domains/financeiro/work-cash-commands.js";
import {fmt,today,uid} from "../../legacy/format.js";
import {useWorkflow} from "../workflow/WorkflowNavigation.jsx";
import {useWorkspaceState} from "../../navigation/workspace-session.jsx";
import {useSyncedWorkObra,workContextObraId} from "../workflow/work-context.js";
import FinancialDocumentLink from "./FinancialDocumentLink.jsx";
import "./work-cash.css";

const newMovement = type=>({id:uid(),data:today(),tipo:type,categoria:type==="aporte"?"aporte":"material",descricao:"",valor:"",comprovante:""});

const cabecalho=<PageHeader className="workspace-header" title="Caixa da obra" description="Saldo, movimentações e comprovantes por obra."/>;

/** Sem obra com caixa a tela não se liga à obra em foco: o topo não pede uma escolha que não muda nada. */
export default function WorkCashView(props){
  const {navigate}=useWorkflow();
  if((props.data.obras||[]).some(work=>work.hasCaixa&&active(work)))return <WorkCash {...props}/>;
  const selected=workContextObraId();
  const canOpenWorks=Boolean(navigate)&&podeAcessarAba(props.currentUser,"obras");
  return <div className="work-cash">{cabecalho}
    <EmptyState title="Nenhuma obra com caixa ativado" description={`O caixa da obra guarda o dinheiro entregue ao mestre ou ao encarregado para pequenas despesas. ${canOpenWorks?"Para usar, abra Obras, edite a obra e marque Esta obra possui caixa de obra.":"Peça a quem cadastra obras para marcar Esta obra possui caixa de obra."}`} action={canOpenWorks&&<Button variant="secondary" onClick={()=>navigate("obras",...(selected?[{obraId:selected}]:[]))}>Abrir Obras</Button>}/>
  </div>;
}

function WorkCash({data,currentUser,dispatchCommand,showToast,categories,onReport}){
  const {intent,navigate}=useWorkflow();
  const works=data.obras || [];
  const enabled=works.filter(work=>work.hasCaixa && active(work));
  const [selected,setSelected]=useState(()=>workContextObraId() || enabled[0]?.id || "");
  const [form,setForm]=useState(null);
  const [pending,setPending]=useState(false);
  const [tentou,setTentou]=useState(false);
  const formRef=useRef(null);
  const tentativaRef=useRef(null);
  const [mes,setMes]=useWorkspaceState("caixa","mes","",selected);
  const [busca,setBusca]=useWorkspaceState("caixa","busca","",selected);
  // O topo só oferece obras com caixa (inclusive concluídas) e é o seletor desta tela.
  useSyncedWorkObra(selected,setSelected,{allowedIds:enabled.map(work=>work.id),archivedIds:enabled.filter(work=>work.status==="done").map(work=>work.id),fixed:form?selected:""});
  // Usuário vinculado a uma obra sem caixa não tem o topo com opções: o seletor local continua.
  const topoSemOpcao=Boolean(currentUser?.obraId)&&!enabled.some(work=>work.id===currentUser.obraId);
  const obra=enabled.find(work=>work.id===selected);
  const cash=useMemo(()=>calculateWorkCash(data,selected),[data.caixaObra,selected]);
  const scoped=!currentUser?.obraId || currentUser.obraId===selected;
  const canManage=scoped && podeAcessarAba(currentUser,"caixa") && ["admin","financeiro"].includes(currentUser?.role);
  const canBank=scoped && navigate && podeAcessarAba(currentUser,"conc") && ["admin","financeiro"].includes(currentUser?.role);
  const canOpenWorks=Boolean(navigate) && podeAcessarAba(currentUser,"obras");
  const opening=intent?.tabId==="caixa" && intent.action==="review-work-cash" ? intent.record?.movementId : null;
  const focused=cash.movimentos.find(item=>item.id===opening);
  const rows=focused ? [focused,...cash.movimentos.filter(item=>item.id!==focused.id)] : cash.movimentos;
  const meses=[...new Set(rows.map(item=>String(item.data||"").slice(0,7)))].filter(Boolean).sort().reverse();
  const mesAtivo=meses.includes(mes)?mes:"";
  const termo=financialSearchText(busca).trim();
  const filtradas=rows.filter(item=>item===focused||(String(item.data||"").startsWith(mesAtivo)&&financialSearchText([item.descricao,workCashNature(item),item.comprovante].join(" ")).includes(termo)));
  const pagina=useRecordPage("caixa",filtradas,JSON.stringify([mesAtivo,termo,opening]),selected);
  const amount=toCents(form?.valor);
  const nextBalance=cash.saldo+(form?.tipo==="aporte"?amount:-amount)/100;
  const passaDoSaldo=amount>0 && form?.tipo!=="aporte" && toCents(nextBalance)<0;
  const erroData=!isFinancialDate(form?.data)&&"Informe a data.";
  const erroValor=passaDoSaldo?"A despesa supera o saldo do caixa.":!(amount>0)&&"Informe um valor maior que zero.";
  const abrir=type=>{setTentou(false);setForm(newMovement(type));};
  const setField=(key,value)=>setForm(current=>({...current,[key]:value}));

  const save=async event=>{
    event.preventDefault();
    if(!canManage||!obra||!dispatchCommand||pending)return;
    if(erroData||erroValor){
      setTentou(true);
      requestAnimationFrame(()=>formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setPending(true);
    try{
      const result=await dispatchCommand({
        type:WORK_CASH_COMMAND.WORK_CASH_MOVEMENT_CREATED,idempotencyKey:chaveDaTentativa(tentativaRef,`work-cash-create-${form.id}`,{...form,obraId:obra.id}),expectedVersion:0,
        payload:{movement:{...form,obraId:obra.id,valor:amount/100}},
      });
      if(!result?.ok)throw new Error(result?.reason || "Não foi possível registrar o movimento.");
      setForm(null);
      const low=form.tipo==="despesa"&&nextBalance<=Math.max(500,cash.totalAportes*.10);
      showToast(low?`Despesa registrada. Saldo baixo de ${fmt(nextBalance)}.` : form.tipo==="aporte"?"Entrada registrada.":"Despesa registrada.",low?"warn":undefined);
    }catch(error){showToast(error.message,"error");}
    finally{setPending(false);}
  };

  const cancel=async movement=>{
    if(!canManage||pending||!dispatchCommand)return;
    const reason=await pedirMotivo({title:`Cancelar o lançamento ${movement.descricao||workCashNature(movement)}?`,confirmLabel:"Cancelar lançamento",
      description:`${fmt(movement.valor)} em ${financialDateLabel(movement.data)} · ${obra.name}. O saldo do caixa muda e o lançamento fica no histórico.`});
    if(!reason)return;
    setPending(true);
    try{
      const result=await dispatchCommand({
        type:WORK_CASH_COMMAND.WORK_CASH_MOVEMENT_CANCELLED,
        idempotencyKey:`work-cash-cancel-${movement.id}-${uid()}`,expectedVersion:Number(movement.version||0),
        payload:{movementId:movement.id,reason},
      });
      if(!result?.ok)throw new Error(result?.reason || "Não foi possível cancelar o movimento.");
      showToast("Lançamento cancelado e preservado no histórico.");
    }catch(error){showToast(error.message,"error");}
    finally{setPending(false);}
  };

  const history=(data.caixaObra||[]).filter(item=>item.obraId===obra?.id&&!active(item));
  return <div className="work-cash">
    {cabecalho}
      {topoSemOpcao&&<Select label="Obra do caixa" value={selected} disabled={Boolean(form)} onChange={event=>setSelected(event.target.value)}>
        {!obra&&<option value={selected} disabled>{works.find(work=>work.id===selected)?.name || "Obra não disponível"} · Caixa não ativado</option>}
        {enabled.map(work=><option key={work.id} value={work.id}>{work.name}</option>)}
      </Select>}
      {enabled.length>1&&<TaskDisclosure summary="Saldos das obras">
        {enabled.map(work=><Button key={work.id} variant="quiet" aria-pressed={work.id===selected} disabled={Boolean(form)} onClick={()=>setSelected(work.id)}>
          {work.name} · {fmt(calculateWorkCash(data,work.id).saldo)}
        </Button>)}
      </TaskDisclosure>}
      {!obra ? <EmptyState title="A obra em foco não possui caixa ativado" description={`Escolha outra obra em ${topoSemOpcao?"Obra do caixa":"Obra em foco, no topo,"} ou edite esta em Obras e marque Esta obra possui caixa de obra.`}
        action={canOpenWorks&&<Button variant="secondary" onClick={()=>navigate("obras",{obraId:selected})}>Abrir Obras</Button>}/> : <>
        <WorkScopeNote id="caixa-escopo" kind="obra" name={obra.name} source={form?"fixa":"foco"}/>
        <dl className="mrc-kpi-strip mrc-kpi-strip--summary" aria-label={`Resumo do caixa de ${obra.name}`} aria-describedby="caixa-escopo">
          {[["Saldo em caixa",cash.saldo,"Dinheiro na obra"],["Entradas",cash.totalAportes,"Dinheiro entregue à obra"],["Despesas",cash.totalDespesas,"Pagas pelo caixa"],["Devoluções",cash.totalDevolucoes,"Dinheiro devolvido à empresa"]].map(([label,value,detail])=>
            <div className="mrc-kpi-strip__item" data-tone={value<0?"danger":undefined} key={label}><dt className="mrc-kpi__label">{label}</dt><dd className="mrc-kpi__value">{fmt(value)}</dd><dd className="mrc-kpi__detail">{detail}</dd></div>)}
        </dl>
        {canManage&&<div className="work-cash__actions">
          <Button disabled={pending} onClick={()=>abrir("despesa")}>Registrar despesa</Button>
          <Button variant="secondary" disabled={pending} onClick={()=>abrir("aporte")}>Registrar entrada</Button>
        </div>}
        {!canManage&&<ScopeNote title="Só consulta">Seu perfil vê o caixa, mas não registra nem cancela lançamentos.</ScopeNote>}
        <section className="work-cash__panel" aria-label="Extrato do caixa">
          <header className="work-cash__row"><h2>Extrato do caixa</h2>
            {rows.length>0&&<Button variant="quiet" onClick={()=>onReport(obra,cash)}>{mesAtivo||termo?"PDF de todos os meses":"PDF do extrato"}</Button>}
          </header>
          {rows.length>1&&<div className="work-cash__movement work-cash__filters"><Input type="search" label="Buscar no extrato" value={busca} onChange={event=>setBusca(event.target.value)}/>{meses.length>1&&<Select label="Mês do extrato" value={mesAtivo} onChange={event=>setMes(event.target.value)}>
            <option value="">Todos os meses</option>{meses.map(item=><option key={item} value={item}>{item.split("-").reverse().join("/")}</option>)}
          </Select>}</div>}
          {opening&&!focused&&<p role="status">O movimento de origem não está disponível neste caixa.</p>}
          {!rows.length&&<EmptyState inset title="Nenhum movimento no caixa" description={`${canManage?"Use Registrar entrada para o dinheiro entregue à obra. ":""}Se o valor passou pelo banco, comece na Conciliação: a transferência aparece aqui com o vínculo bancário.`}/>}
          {rows.length>0&&!filtradas.length&&<EmptyState inset title="Nenhum lançamento nesta busca" action={<Button variant="secondary" onClick={()=>{setBusca("");setMes("");}}>Ver todos</Button>}/>}
          {pagina.rows.map(movement=>{
            const transaction=(data.transacoes||[]).find(item=>movement.transacaoId && item.id===movement.transacaoId && active(item));
            const bankId=transaction?.id;
            const documents=entryEvidenceDocuments({record:movement,documents:transaction?.documentos});
            const nature=workCashNature(movement);
            const linked=Boolean(movement.pagamentoId||movement.pedidoId||movement.notaFiscalId||movement.medicaoId);
            const date=movement.data;
            return <article className="work-cash__movement" key={movement.id}>
              <div className="work-cash__row">
                <div><h3>{movement.descricao || nature}</h3><p>{nature} · {financialDateLabel(date)}</p></div>
                <div className="work-cash__amount"><strong>{movement.tipo==="aporte"?`+ ${fmt(movement.valor)}`:fmt(-movement.valor)}</strong><p>Saldo após {fmt(movement.saldoAcumulado)}</p></div>
                {canManage&&!linked&&!movement.transacaoId&&<RecordMore className="record-more--end" label={`Mais ações de ${movement.descricao||nature}`}><Button variant="destructive" disabled={pending} onClick={()=>cancel(movement)}>Cancelar lançamento</Button></RecordMore>}
              </div>
              <TaskDisclosure key={movement.id+String(movement.id===opening)} defaultOpen={movement.id===opening} summary="Origem, comprovante e DRE">
                <p>{bankId?"Movimento do extrato bancário vinculado.":movement.transacaoId?"Movimento bancário indisponível neste recorte.":linked?"Movimento gerado por um registro financeiro vinculado.":"Lançamento registrado diretamente no caixa."}</p>
                {movement.comprovante&&<p>Referência do comprovante · {movement.comprovante}</p>}
                {documents.length>0 ? <ul>{documents.map((item,index)=>{
                  const {url,reference}=documentEvidenceInfo(item);
                  return <li key={item.id || index}>{url||reference?<FinancialDocumentLink href={url} reference={reference}>{item.legenda||item.nome||"Abrir comprovante"}</FinancialDocumentLink>:"Comprovante cadastrado sem link disponível."}</li>;
                })}</ul> : !movement.comprovante&&<p>Sem comprovante vinculado.</p>}
                <p>{movement.tipo==="despesa"?(linked?"O custo é apurado no registro de origem.":"A despesa é reconhecida no DRE da obra."):"Movimento de caixa sem efeito no resultado."}</p>
                <div className="work-cash__actions">
                  {bankId&&canBank&&<Button variant="secondary" onClick={()=>navigate("conc",{obraId:obra.id},{
                    action:"review-financial-origin",record:{transactionIds:[bankId],accountId:transaction.contaBancariaId||"",label:movement.descricao||nature},
                  })}>Ver na Conciliação</Button>}
                  {navigate&&scoped&&podeAcessarAba(currentUser,"dre")&&isFinancialDate(date)&&<Button variant="quiet"
                    onClick={()=>navigate("dre",{obraId:obra.id,year:Number(date.slice(0,4)),month:Number(date.slice(5,7))-1})}>Ver DRE por obra</Button>}
                </div>
              </TaskDisclosure>
            </article>;
          })}
          {pagina.pageCount>1&&<div className="work-cash__movement"><RecordListPagination pagination={pagina} label="lançamentos"/></div>}
        </section>
        {history.length>0&&<TaskDisclosure summary={contar(history.length,"lançamento cancelado ou estornado","lançamentos cancelados ou estornados")}>
          <ul>{history.map(item=><li key={item.id}>{item.descricao || workCashNature(item)} · {fmt(item.valor)}{item.motivoCancelamento ? ` · ${item.motivoCancelamento}` : ""}</li>)}</ul>
        </TaskDisclosure>}
      </>}
    {form&&obra&&<Dialog open title={form.tipo==="aporte"?"Registrar entrada":"Registrar despesa"} onOpenChange={()=>!pending&&setForm(null)}>
      <form ref={formRef} noValidate className="work-cash" onSubmit={save}>
        <p>Obra do lançamento <strong>{obra.name}</strong></p>
        <Input label="Data" type="date" required error={tentou&&erroData||undefined} value={form.data} onChange={event=>setField("data",event.target.value)}/>
        {form.tipo==="despesa"&&<Select label="Categoria" value={form.categoria} onChange={event=>setField("categoria",event.target.value)}
          options={categories.map(item=>({value:item.v,label:item.l}))}/>}
        <Input label="Descrição" description="Identifica o lançamento no extrato. Em branco, aparece só o tipo." value={form.descricao} onChange={event=>setField("descricao",event.target.value)}/>
        <Input label="Valor (R$)" type="number" inputMode="decimal" required min=".01" step=".01" error={(tentou||passaDoSaldo)&&erroValor||undefined}
          value={form.valor} onChange={event=>setField("valor",event.target.value)}/>
        <Input label="Referência da nota ou comprovante" value={form.comprovante} onChange={event=>setField("comprovante",event.target.value)}/>
        {amount>0&&<p role="status">Saldo após o lançamento <strong>{fmt(nextBalance)}</strong></p>}
        <p>{form.tipo==="aporte"?"Se o valor veio do banco, registre o vínculo pela Conciliação.":"Se a despesa já veio de Compras ou da Conciliação, consulte o registro de origem antes de lançar."}</p>
        <div className="work-cash__actions">
          <Button variant="quiet" disabled={pending} onClick={()=>setForm(null)}>Cancelar</Button>
          <Button type="submit" loading={pending} loadingLabel="Registrando…">{form.tipo==="aporte"?"Registrar entrada":"Registrar despesa"}</Button>
        </div>
      </form>
    </Dialog>}
  </div>;
}
