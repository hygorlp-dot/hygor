import { contar } from "../../design-system/copy.js";
import {Input as SharedInput} from '../../components/ui/input.jsx';
import {SelectControl,Select as FilterSelect} from '../../design-system/primitives/Select.jsx';
import {Input as FilterInput} from '../../design-system/primitives/Input.jsx';
import {FilterBar} from '../../design-system/patterns/FilterBar.jsx';
import {RecordAction} from '../../design-system/primitives/RecordAction.jsx';
import {confirmar} from '../../design-system/confirmacao.js';
import {useEnvioUnico} from '../../hooks/useEnvioUnico.js';
import {useWorkspaceState} from '../../navigation/workspace-session.jsx';
import {Alert} from '../../components/ui/alert.jsx';
import {TextareaControl} from '../../design-system/primitives/Textarea.jsx';
import {DialogSurface} from '../../design-system/primitives/Dialog.jsx';
import {Button as SharedButton} from '../../components/ui/button.jsx';
import { cloneElement,createContext,useContext,useId,useMemo,useState } from "react";
import { Bar,BarChart,CartesianGrid,Cell,Pie,PieChart,ResponsiveContainer,Tooltip,XAxis,YAxis } from "recharts";
import { Building2,CalendarDays,FileText,Home,Plus,Users,X } from "lucide-react";
import {
  DEVELOPMENT_STATUSES,PROPERTY_NATURES,PROPERTY_TYPES,UNIT_STATUSES,
  attachRealEstateDocument,createPropertySale,createReservation,realEstateKpis,realEstateLabel,releaseExpiredReservations,selectRealEstateDashboard,updateUnitWithAudit,
} from "./real-estate.js";
import { DEFINICOES, fatiasDoGrafico, percentualComercial, rotuloMes } from "./commercial-overview.js";
import { CHART_SERIES } from "../../design-system/foundations.js";
import { TermoDica } from "../../design-system/patterns/Termo.jsx";
import { ArcdChartTooltip, ChartPanel } from "../../legacy/ui.jsx";
import { EmptyState } from "../../design-system/patterns/FeedbackState.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import "./real-estate.css";

// Cores dos gráficos vêm do tema (Preciso e Noite); a legenda escreve nome, quantidade e percentual.
const COLORS=CHART_SERIES;
const CHART_CURSOR={fill:"var(--arcd-surface-subtle)"};
const id=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
const money=value=>Number(value||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const label=realEstateLabel;
const date=value=>value?new Date(`${String(value).slice(0,10)}T12:00:00`).toLocaleDateString("pt-BR"):"—";
const number=value=>Number(value||0);
const Recusa=createContext(null);
const Field=({label:fieldLabel,children,wide=false,nome,nota})=>{
  const recusa=useContext(Recusa),aqui=!!nome&&recusa?.campo===nome;
  return <label className={wide?"re-field re-field--wide":"re-field"} data-campo={nome}><span>{fieldLabel}</span>{aqui?cloneElement(children,{"aria-invalid":true}):children}{nota&&<small>{nota}</small>}{aqui&&<small role="alert" className="re-field__erro">{recusa.message}</small>}</label>;
};
const Grupo=({children})=><h3 className="re-form-group">{children}</h3>;
const Input=props=><SharedInput {...props}/>;
const Button=({className="",...props})=><SharedButton {...props} className={className} variant={className.includes("re-btn--primary")?"primary":className.includes("re-btn")?"secondary":"quiet"} size={props['aria-label']==='Fechar'?"icon":undefined}/>;
const Select=({options,...props})=><SelectControl {...props}>{options.map(option=><option key={typeof option==="string"?option:option.value} value={typeof option==="string"?option:option.value}>{typeof option==="string"?label(option):option.label}</option>)}</SelectControl>;
const Empty=({children,description,action})=><div className="re-empty"><EmptyState inset headingLevel={3} title={children} description={description} action={action}/></div>;
const Header=({title,description,action,secondary})=><header className="re-page-header"><div><h2>{title}</h2><p>{description}</p></div>{(action||secondary)&&<div className="re-page-header__actions">{secondary}{action}</div>}</header>;

function Dialog({title,onClose,onSubmit,children}){
  const formId=useId();
  const [enviando,enviar]=useEnvioUnico();const [erro,setErro]=useState(null);
  // A recusa da regra (unidade já reservada, valor abaixo do mínimo) fica no campo, com o foco nele.
  const salvar=event=>{event.preventDefault();const form=event.currentTarget;setErro(null);enviar("salvar",async()=>{try{await onSubmit();}catch(error){setErro(error);form.querySelector(`[data-campo="${error.campo}"] :is(input,select)`)?.focus();}});};
  return <DialogSurface open title={title} size="wide" protectEdits={false} onOpenChange={onClose}
    footer={<><SharedButton variant="secondary" onClick={onClose}>Cancelar</SharedButton><SharedButton type="submit" form={formId} loading={!!enviando} loadingLabel="Salvando…">Salvar</SharedButton></>}>
    {erro&&!erro.campo&&<Alert variant="destructive">{erro.message}</Alert>}
    <Recusa.Provider value={erro}><form id={formId} className="re-dialog-grid" onSubmit={salvar} onChange={()=>setErro(null)}>{children}</form></Recusa.Provider>
  </DialogSurface>;
}

const assetName=(commercial,unitId,propertyId)=>{
  const unit=(commercial.unidadesImobiliarias||[]).find(item=>item.id===unitId);
  if(unit){const dev=(commercial.empreendimentos||[]).find(item=>item.id===unit.empreendimentoId);return `${dev?.nome||"Empreendimento"} · ${unit.codigo||unit.numero}`;}
  return (commercial.imoveisAvulsos||[]).find(item=>item.id===propertyId)?.titulo||"Imóvel";
};

const FILE_CATEGORIES=[
  {id:"foto",label:"Fotos",accept:"image/jpeg,image/png,image/webp"},
  {id:"proposta",label:"Propostas",accept:".pdf,.doc,.docx,.xls,.xlsx"},
  {id:"contrato",label:"Contratos",accept:".pdf,.doc,.docx"},
  {id:"documento_imovel",label:"Documentos do imóvel",accept:".pdf,.doc,.docx,.xls,.xlsx,image/jpeg,image/png,image/webp"},
  {id:"planta",label:"Plantas e memoriais",accept:".pdf,image/jpeg,image/png,image/webp"},
];

function PropertyDossier({commercial,onSave,onUploadFile}){
  const assets=[
    ...(commercial.empreendimentos||[]).map(record=>({collection:"empreendimentos",record,label:`Empreendimento · ${record.nome||record.codigo}`})),
    ...(commercial.unidadesImobiliarias||[]).map(record=>({collection:"unidadesImobiliarias",record,label:`Unidade · ${assetName(commercial,record.id,"")}`})),
    ...(commercial.imoveisAvulsos||[]).map(record=>({collection:"imoveisAvulsos",record,label:`Imóvel · ${record.titulo||record.codigo}`})),
  ];
  const [assetKey,setAssetKey]=useState(assets[0]?`${assets[0].collection}:${assets[0].record.id}`:"");
  const [uploading,setUploading]=useState("");
  const selected=assets.find(item=>`${item.collection}:${item.record.id}`===assetKey)||assets[0];
  const documents=selected?.record?.documentos||[];
  const attach=async(category,file)=>{
    if(!selected||!file||!onUploadFile)return;
    setUploading(category.id);
    try{
      const document=await onUploadFile(category.id,selected.record,file);
      if(!document)return;
      await onSave(attachRealEstateDocument(commercial,{collection:selected.collection,recordId:selected.record.id,document}),"Arquivo vinculado ao imóvel.");
    }finally{setUploading("");}
  };
  const unlink=async document=>{
    if(!selected||!await confirmar({title:`Remover o vínculo de ${document.nome||"arquivo"}?`,description:`Ele sai de ${selected.label}. O arquivo continua guardado no OneDrive.`,confirmLabel:"Remover vínculo",tone:"danger"}))return;
    const sem=lista=>(lista||[]).filter(item=>item.id!==document.id);
    await onSave(atual=>({[selected.collection]:(atual[selected.collection]||[]).map(item=>item.id===selected.record.id?{...item,documentos:sem(item.documentos),imagens:sem(item.imagens)}:item)}),"Arquivo desvinculado do imóvel.");
  };
  if(!assets.length)return <Empty>Cadastre um empreendimento, uma unidade ou um imóvel para anexar arquivos.</Empty>;
  return <section className="re-dossier"><header><div><h3>Arquivos por imóvel</h3><p>Fotos, propostas, contratos, plantas e documentos organizados em um único lugar.</p></div><Select aria-label="Imóvel dos arquivos" value={assetKey} onChange={event=>setAssetKey(event.target.value)} options={assets.map(item=>({value:`${item.collection}:${item.record.id}`,label:item.label}))}/></header><div className="re-upload-categories">{FILE_CATEGORIES.map(category=><label key={category.id} className={uploading?"re-upload-action re-upload-action--disabled":"re-upload-action"}><Plus size={15}/><span>{uploading===category.id?"Enviando...":category.label}</span><input type="file" accept={category.accept} disabled={!!uploading} onChange={event=>{const file=event.target.files?.[0];event.target.value="";attach(category,file);}}/></label>)}</div><div className="re-dossier-files">{FILE_CATEGORIES.map(category=>{const rows=documents.filter(document=>(document.categoria||"documento_imovel")===category.id);return <article key={category.id}><h4>{category.label}<b>{rows.length}</b></h4>{rows.map(document=><div key={document.id}><FileText size={16}/><span><strong>{document.nome}</strong><small>{date(document.enviadoEm)} · {document.enviadoPor||"MARCELL"}</small></span>{document.url&&<a href={document.url} target="_blank" rel="noreferrer">Abrir</a>}<Button type="button" onClick={()=>unlink(document)} aria-label={`Remover ${document.nome||"arquivo"}`}><X size={14}/></Button></div>)}{!rows.length&&<p>Nenhum arquivo.</p>}</article>})}</div></section>;
}

const semSituacao={units:"",properties:""};
const SEM_FILTRO={empreendimentoId:"",status:"",tipo:"",corretorId:""};

export function RealEstateCommercial({section,commercial,appData,currentUser,allowedTabs=[],onSave,onUploadFile,onLegacyNavigate,onSection}){
  const clean=useMemo(()=>releaseExpiredReservations(commercial),[commercial]);
  // Atalho para outra tela só aparece para quem tem acesso a ela.
  const pode=tab=>allowedTabs.includes(tab);
  const [modal,setModal]=useState(null);const [form,setForm]=useState({});const [query,setQuery]=useWorkspaceState("com_real_estate","busca","");
  const [filters,setFilters]=useWorkspaceState("com_real_estate","filtros",SEM_FILTRO);
  const [situacao,setSituacao]=useWorkspaceState("com_real_estate","situacao",semSituacao);
  const dashboard=useMemo(()=>selectRealEstateDashboard(clean,filters),[clean,filters]);
  const obras=appData.obras||[],users=(appData.usuarios||[]).filter(user=>user.active!==false);
  const set=(key,value)=>setForm(current=>({...current,[key]:value}));
  const campo=(rotulo,key,{wide,nota,...props}={})=><Field label={rotulo} wide={wide} nome={key} nota={nota}><Input {...props} value={form[key]||""} onChange={e=>set(key,e.target.value)}/></Field>;
  const texto=(rotulo,key)=><Field label={rotulo} wide><TextareaControl value={form[key]||""} onChange={e=>set(key,e.target.value)}/></Field>;
  const pessoa=(rotulo,key,lista)=><Field label={rotulo}><Select value={form[key]||""} onChange={e=>set(key,e.target.value)} options={[{value:"",label:"Selecione"},...(lista||[]).map(item=>({value:item.id,label:item.nome||item.razaoSocial}))]}/></Field>;
  const saveCollection=async(collection,record,message)=>{
    const rows=clean[collection]||[];const next=rows.some(item=>item.id===record.id)?rows.map(item=>item.id===record.id?record:item):[...rows,record];
    const ok=await onSave({...clean,[collection]:next},message);if(ok)setModal(null);
  };
  const open=(type,record={})=>{setForm({...record});setModal(type);};
  const created=()=>new Date().toISOString();

  const saveDevelopment=()=>saveCollection("empreendimentos",{
    ...form,id:form.id||id(),codigo:form.codigo||`EMP-${String(clean.empreendimentos.length+1).padStart(3,"0")}`,
    vgvTotal:number(form.vgvTotal),quantidadeUnidades:number(form.quantidadeUnidades),comissaoPadrao:number(form.comissaoPadrao),
    percentualFisico:number(form.percentualFisico),status:form.status||"estudo",documentos:form.documentos||[],imagens:form.imagens||[],videos:form.videos||[],
    createdAt:form.createdAt||created(),updatedAt:created(),
  },"Empreendimento salvo.");
  const saveUnit=async()=>{
    if(!form.empreendimentoId||!form.codigo)return;
    const previous=clean.unidadesImobiliarias.find(item=>item.id===form.id);
    const record=updateUnitWithAudit({previous,actor:currentUser,unit:{...form,id:form.id||id(),status:form.status||"disponivel",valorTabela:number(form.valorTabela),valorMinimo:number(form.valorMinimo),areaPrivativa:number(form.areaPrivativa),areaTotal:number(form.areaTotal),comissaoPct:number(form.comissaoPct),quartos:number(form.quartos),suites:number(form.suites),banheiros:number(form.banheiros),vagas:number(form.vagas),documentos:form.documentos||[],imagens:form.imagens||[]}});
    await saveCollection("unidadesImobiliarias",record,"Unidade salva com histórico de preço e status.");
  };
  const saveProperty=()=>saveCollection("imoveisAvulsos",{
    ...form,id:form.id||id(),codigo:form.codigo||`IMO-${String(clean.imoveisAvulsos.length+1).padStart(3,"0")}`,
    tipo:form.tipo||"casa",natureza:form.natureza||"proprio",status:form.status||"disponivel",valorVenda:number(form.valorVenda),valorMinimo:number(form.valorMinimo),comissaoPct:number(form.comissaoPct),areaConstruida:number(form.areaConstruida),areaTerreno:number(form.areaTerreno),quartos:number(form.quartos),suites:number(form.suites),banheiros:number(form.banheiros),vagas:number(form.vagas),documentos:form.documentos||[],imagens:form.imagens||[],videos:form.videos||[],createdAt:form.createdAt||created(),updatedAt:created(),
  },"Imóvel salvo.");
  const saveBroker=()=>saveCollection("corretores",{...form,id:form.id||id(),tipo:form.tipo||"interno",comissaoPadrao:number(form.comissaoPadrao),ativo:form.ativo!==false},"Corretor salvo.");
  const nomePor=item=>(clean.clientes||[]).find(row=>row.id===item.clienteId)?.nome||(clean.leads||[]).find(row=>row.id===item.leadId)?.nome||"";
  const saveReservation=async()=>{
    const reservaId=id(),reservar=base=>createReservation({commercial:base,id:reservaId,actor:currentUser,reservation:{...form,valor:number(form.valor)}});
    reservar(clean); // recusa antes de perguntar
    if(!await confirmar({title:`Reservar ${assetName(clean,form.unidadeId,"")}?`,description:`${nomePor(form)||"Sem cliente informado"} · ${money(form.valor)} · até ${date(form.validade)}. A unidade sai da disponibilidade até essa data.`,confirmLabel:"Reservar"}))return;
    if(await onSave(reservar,"Reserva criada e disponibilidade atualizada."))setModal(null);
  };
  const saveSale=async()=>{
    const [type,assetId]=(form.asset||"").split(":"),vendaId=id(),unidadeId=type==="unit"?assetId:"",imovelId=type==="property"?assetId:"";
    const vender=base=>createPropertySale({commercial:base,id:vendaId,actor:currentUser,sale:{...form,unidadeId,imovelId,valor:number(form.valor),valorRecebido:number(form.valorRecebido),comissaoPct:number(form.comissaoPct),aprovadoAbaixoMinimo:form.aprovadoAbaixoMinimo===true}});
    vender(clean); // recusa antes de perguntar
    const cliente=(clean.clientes||[]).find(item=>item.id===form.clienteId),lead=(clean.leads||[]).find(item=>item.id===form.leadId);
    if(!await confirmar({title:`Registrar a venda de ${assetName(clean,unidadeId,imovelId)}?`,description:`${cliente?.nome||cliente?.razaoSocial||lead?.nome||"Sem cliente informado"} · ${money(form.valor)}. O imóvel sai da disponibilidade. Depois de registrada, a venda não tem edição nem cancelamento.`,confirmLabel:"Registrar venda"}))return;
    // Os dados podem ter mudado durante a pergunta: a regra roda de novo sobre os vigentes.
    if(await onSave(vender,"Venda registrada e unidade retirada da disponibilidade."))setModal(null);
  };
  const saveVisit=()=>saveCollection("visitasImobiliarias",{...form,id:form.id||id(),status:form.status||"agendada",createdAt:form.createdAt||created()},"Visita salva.");

  const naSituacao=(item,area)=>!situacao[area]||(item.status||"disponivel")===situacao[area];
  const contem=(...textos)=>textos.join(" ").toLowerCase().includes(query.toLowerCase());
  const unitRows=clean.unidadesImobiliarias.filter(item=>naSituacao(item,"units")&&contem(item.codigo,item.numero,item.tipologia));
  const propertyRows=clean.imoveisAvulsos.filter(item=>naSituacao(item,"properties")&&contem(item.codigo,item.titulo,item.endereco));
  // Unidade sem empreendimento, ou de um que não existe mais, continua visível no fim da lista.
  const comEmpreendimento=new Set(clean.empreendimentos.map(item=>item.id));
  const groupedUnits=[...clean.empreendimentos,{id:"",nome:"Sem empreendimento"}].map(development=>({development,units:unitRows.filter(unit=>development.id?unit.empreendimentoId===development.id:!comEmpreendimento.has(unit.empreendimentoId))})).filter(group=>group.units.length);

  const searchBar=(area,rows,alvo="imóveis ou unidades")=><FilterBar layout="grid" label="Busca e situação"><FilterInput label={`Pesquisar ${alvo}`} value={query} onChange={event=>setQuery(event.target.value)}/>{rows.length>0&&<FilterSelect label="Situação" value={situacao[area]||""} onChange={event=>setSituacao({...situacao,[area]:event.target.value})} options={[{value:"",label:"Todas as situações"},...[...new Set([...rows.map(item=>item.status||"disponivel"),situacao[area]].filter(Boolean))].map(value=>({value,label:label(value)}))]}/>}</FilterBar>;
  const limparFiltros=area=>(query||situacao[area])&&<Button className="re-btn" onClick={()=>{setQuery("");setSituacao({...situacao,[area]:""});}}>Limpar filtros</Button>;
  const novo=(type,texto)=><Button className="re-btn" onClick={()=>open(type,{})}>{texto}</Button>;
  // Reserva e venda levam ao cadastro do imóvel: o registro em si não tem edição.
  const imovelDe=item=>{const unit=clean.unidadesImobiliarias.find(row=>row.id===item.unidadeId),property=clean.imoveisAvulsos.find(row=>row.id===item.imovelId);const nome=assetName(clean,item.unidadeId,item.imovelId);return unit||property?<RecordAction aria-label={`Abrir cadastro de ${nome}`} onClick={()=>unit?open("unit",unit):open("property",property)}>{nome}</RecordAction>:nome;};
  const negocios=(rows,area)=>rows.filter(item=>naSituacao(item,area)&&contem(assetName(clean,item.unidadeId,item.imovelId),nomePor(item)));
  const reservas=negocios(clean.reservasImobiliarias,"reservations"),vendas=negocios(clean.vendasImobiliarias,"sales");
  const semNegocio=(area,nada)=><Empty description="Procure pelo imóvel ou pelo cliente." action={limparFiltros(area)}>{nada}</Empty>;
  const minimoDe=(unidadeId,imovelId)=>{const minimo=number((clean.unidadesImobiliarias.find(row=>row.id===unidadeId)||clean.imoveisAvulsos.find(row=>row.id===imovelId))?.valorMinimo);return minimo?`Mínimo: ${money(minimo)}`:"";};
  let content=null;

  if(section==="overview"){
    const m=dashboard.metrics;const kpis=realEstateKpis(m);
    const hoje=new Date().toLocaleDateString("pt-BR");
    const unitStatus=UNIT_STATUSES.map(status=>({name:label(status),value:dashboard.units.filter(unit=>unit.status===status).length})).filter(item=>item.value);
    const vgvByDevelopment=dashboard.developments.map(dev=>({name:dev.nome,vgv:dashboard.units.filter(unit=>unit.empreendimentoId===dev.id).reduce((sum,unit)=>sum+number(unit.valorTabela),0)})).filter(item=>item.vgv>0);
    const semPortfolio=!clean.empreendimentos.length&&!clean.unidadesImobiliarias.length&&!clean.imoveisAvulsos.length;
    const salesByMonth=Object.values(dashboard.sales.reduce((map,sale)=>{const month=String(sale.fechadaEm||sale.createdAt||"").slice(0,7)||"Sem data";map[month]??={month,value:0};map[month].value+=number(sale.valor);return map;},{})).sort((a,b)=>a.month.localeCompare(b.month)).map(item=>({...item,month:item.month==="Sem data"?item.month:rotuloMes(item.month)}));
    const leadOrigins=Object.values((clean.leads||[]).reduce((map,lead)=>{const origin=lead.origem||"Não informada";map[origin]??={name:origin,value:0};map[origin].value++;return map;},{}));
    const kpi=item=><article className="mrc-kpi-strip__item" key={item.id}><span className="mrc-kpi__label">{item.label}{item.term&&<TermoDica termo={item.label} dica={DEFINICOES[item.term]}/>}</span><strong className="mrc-kpi__value">{item.value}</strong>{item.detail&&<small className="mrc-kpi__detail">{item.detail}</small>}</article>;
    const goTo=id=>onSection?.(id);
    const share=rows=>fatiasDoGrafico(rows,COLORS.length).map(item=>({...item,color:COLORS[item.indice]}));
    const pct=percentualComercial;
    const pieChart=(title,subtitle,rows,frase,empty)=>{
      if(!rows.length)return <ChartPanel title={title} subtitle={subtitle}>{empty}</ChartPanel>;
      const items=share(rows);
      if(items.length===1)return <ChartPanel title={title} subtitle={subtitle}><p className="re-chart-sentence">{frase(items[0])}</p></ChartPanel>;
      return <ChartPanel title={title} subtitle={subtitle} legend={items.map(item=>({label:`${item.name}: ${item.value} (${pct(item.pct)})${item.inclui?` · ${item.inclui.join(", ")}`:""}`,color:item.color}))} height={200}>
        <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={items} dataKey="value" nameKey="name" innerRadius={45} outerRadius={78} isAnimationActive={false}>{items.map(item=><Cell key={item.name} fill={item.color} aria-label={`${item.name}: ${item.value} (${pct(item.pct)})`}/>)}</Pie><Tooltip content={<ArcdChartTooltip formatter={value=>String(value)}/>}/></PieChart></ResponsiveContainer>
      </ChartPanel>;
    };
    content=<><h2 className="sr-only">Visão geral</h2>
      {!semPortfolio&&<><FilterBar layout="grid" label="Filtros da visão geral"><FilterSelect label="Empreendimento" value={filters.empreendimentoId} onChange={event=>setFilters({...filters,empreendimentoId:event.target.value})} options={[{value:"",label:"Todos os empreendimentos"},...clean.empreendimentos.map(item=>({value:item.id,label:item.nome}))]}/><FilterSelect label="Situação da unidade" value={filters.status} onChange={event=>setFilters({...filters,status:event.target.value})} options={[{value:"",label:"Todas as situações"},...UNIT_STATUSES.map(status=>({value:status,label:label(status)}))]}/><FilterSelect label="Corretor" value={filters.corretorId} onChange={event=>setFilters({...filters,corretorId:event.target.value})} options={[{value:"",label:"Todos os corretores"},...clean.corretores.map(item=>({value:item.id,label:item.nome}))]}/>{Object.values(filters).some(Boolean)&&<Button className="re-btn" onClick={()=>setFilters(SEM_FILTRO)}>Limpar filtros</Button>}</FilterBar>
      <p className="re-period-note">Estoque e VGV disponível: situação de hoje ({hoje}). Vendas, recebimentos, comissões e conversão: todo o histórico.</p>
      <div className="mrc-kpi-strip mrc-kpi-strip--summary">{kpis.main.map(kpi)}</div>
      <TaskDisclosure summary={`Mais indicadores (${kpis.more.length})`}><div className="mrc-kpi-strip mrc-kpi-strip--summary">{kpis.more.map(kpi)}</div></TaskDisclosure></>}
      {semPortfolio?<EmptyState headingLevel={3} title="Comece pelo portfólio" description="Cadastre o empreendimento, depois as unidades com o preço de tabela e, por fim, registre reservas e vendas. Imóvel fora de empreendimento entra em Imóveis avulsos." action={<Button className="re-btn re-btn--primary" onClick={()=>goTo("developments")}>Abrir Empreendimentos</Button>}/>:<div className="re-charts">
        <ChartPanel title="Vendas por mês" subtitle="Valor das vendas pela data de fechamento">{salesByMonth.length?<ResponsiveContainer width="100%" height="100%"><BarChart data={salesByMonth}><CartesianGrid vertical={false} stroke="var(--arcd-border-default)"/><XAxis dataKey="month" stroke="var(--arcd-text-secondary)"/><YAxis tickFormatter={value=>`${Math.round(value/1000)} mil`} stroke="var(--arcd-text-secondary)"/><Tooltip cursor={CHART_CURSOR} content={<ArcdChartTooltip formatter={money}/>}/><Bar dataKey="value" name="Vendas" fill={COLORS[0]} isAnimationActive={false}/></BarChart></ResponsiveContainer>:<EmptyState headingLevel={3} title="Nenhuma venda registrada" description="Registre a venda de uma unidade ou imóvel para acompanhar o valor por mês." action={<Button className="re-btn" onClick={()=>goTo("sales")}>Abrir Vendas</Button>}/>}</ChartPanel>
        <ChartPanel title="VGV por empreendimento" subtitle="Preço de tabela das unidades cadastradas">{vgvByDevelopment.length?<ResponsiveContainer width="100%" height="100%"><BarChart data={vgvByDevelopment}><CartesianGrid vertical={false} stroke="var(--arcd-border-default)"/><XAxis dataKey="name" stroke="var(--arcd-text-secondary)"/><YAxis tickFormatter={value=>`${Math.round(value/1000)} mil`} stroke="var(--arcd-text-secondary)"/><Tooltip cursor={CHART_CURSOR} content={<ArcdChartTooltip formatter={money}/>}/><Bar dataKey="vgv" name="VGV" fill={COLORS[0]} isAnimationActive={false}/></BarChart></ResponsiveContainer>:<EmptyState headingLevel={3} title={clean.empreendimentos.length?"Nenhuma unidade com preço de tabela":"Nenhum empreendimento cadastrado"} description={clean.empreendimentos.length?"Cadastre as unidades com o valor de tabela para formar o VGV.":"Cadastre um empreendimento e suas unidades para ver o VGV de cada um."} action={<Button className="re-btn" onClick={()=>goTo(clean.empreendimentos.length?"units":"developments")}>{clean.empreendimentos.length?"Abrir Unidades":"Abrir Empreendimentos"}</Button>}/>}</ChartPanel>
        {pieChart("Unidades por situação","Quantidade de unidades em cada situação",unitStatus,item=>item.value===1?`A única unidade cadastrada está ${item.name.toLocaleLowerCase("pt-BR")}.`:`Todas as ${item.value} unidades estão ${item.name.toLocaleLowerCase("pt-BR")}.`,<EmptyState headingLevel={3} title="Nenhuma unidade cadastrada" description="As unidades aparecem aqui por situação: disponível, reservada, vendida e outras." action={<Button className="re-btn" onClick={()=>goTo("units")}>Abrir Unidades</Button>}/>)}
        {pieChart("Origem dos leads","Quantidade de leads por origem informada no cadastro",leadOrigins,item=>item.value===1?`O único lead cadastrado veio de ${item.name}.`:`Todos os ${item.value} leads vieram de ${item.name}.`,<EmptyState headingLevel={3} title="Nenhum lead cadastrado" description="A origem é preenchida no cadastro do lead, em Relacionamentos." action={pode("com_relationships")?<Button className="re-btn" onClick={()=>onLegacyNavigate?.("com_relationships")}>Abrir Relacionamentos</Button>:undefined}/>)}
      </div>}</>;
  }else if(section==="developments"){
    content=<><Header title="Empreendimentos" description="Dados comerciais conectados às obras, sem duplicar custos ou avanço físico." action={<Button className="re-btn re-btn--primary" onClick={()=>open("development",{})}><Plus size={15}/> Novo empreendimento</Button>}/><div className="re-card-grid">{clean.empreendimentos.map(dev=>{const units=clean.unidadesImobiliarias.filter(unit=>unit.empreendimentoId===dev.id);const work=obras.find(item=>item.id===dev.obraId);return <article className="re-development-card" key={dev.id}><header><div><span>{dev.codigo||"Sem código"}</span><h3>{dev.nome}</h3></div><b>{label(dev.status)}</b></header><p>{dev.endereco||"Endereço não informado"}</p><div className="re-mini-kpis"><span>VGV <strong>{money(dev.vgvTotal||units.reduce((sum,item)=>sum+number(item.valorTabela),0))}</strong></span><span>Unidades <strong>{units.length}</strong></span><span>Disponíveis <strong>{units.filter(item=>item.status==="disponivel").length}</strong></span></div>{work&&<div className="re-work-link"><Building2 size={14}/><span><b>{work.name}</b><small>Obra vinculada · {work.status||"ativa"} · contrato {money(work.contractValue)}</small></span></div>}<footer><Button className="re-btn re-btn--ghost" onClick={()=>open("development",dev)}>Editar</Button></footer></article>;})}{!clean.empreendimentos.length&&<Empty description="O empreendimento reúne as unidades à venda e pode ser ligado à obra." action={novo("development","Cadastrar empreendimento")}>Nenhum empreendimento cadastrado</Empty>}</div></>;
  }else if(section==="units"){
    content=<><Header title="Unidades" description="Disponibilidade por empreendimento, torre, pavimento e situação." action={<Button className="re-btn re-btn--primary" onClick={()=>open("unit",{})}><Plus size={15}/> Nova unidade</Button>}/>{searchBar("units",clean.unidadesImobiliarias)}{groupedUnits.map(({development,units})=><section className="re-unit-group" key={development.id}><header><h3>{development.nome}</h3><span>{contar(units.length,"unidade","unidades")}</span></header><div className="re-unit-grid">{units.map(unit=><Button key={unit.id} className={`re-unit re-unit--${unit.status}`} onClick={()=>open("unit",unit)}><span>{unit.bloco||unit.torre||""} {unit.pavimento?`· ${unit.pavimento}º`:""}</span><strong>{unit.codigo||unit.numero}</strong><small>{unit.tipologia||"Tipologia não informada"} · {unit.areaPrivativa||0} m²</small><b>{money(unit.valorTabela)}</b><em>{label(unit.status)}</em></Button>)}</div></section>)}{!groupedUnits.length&&<Empty description={limparFiltros("units")?"Procure pelo código, número ou tipologia, ou escolha outra situação.":clean.empreendimentos.length?"Cadastre as unidades com o valor de tabela para acompanhar a disponibilidade.":"Cadastre primeiro o empreendimento; depois, as unidades dele."} action={limparFiltros("units")||(clean.empreendimentos.length?novo("unit","Cadastrar unidade"):novo("development","Cadastrar empreendimento"))}>{limparFiltros("units")?"Nenhuma unidade com estes filtros":"Nenhuma unidade cadastrada"}</Empty>}</>;
  }else if(section==="properties"){
    content=<><Header title="Imóveis avulsos" description="Captações próprias, parceiros, terceiros, permutas e exclusividades." action={<Button className="re-btn re-btn--primary" onClick={()=>open("property",{})}><Plus size={15}/> Novo imóvel</Button>}/>{searchBar("properties",clean.imoveisAvulsos)}<div className="re-card-grid">{propertyRows.map(item=><article className="re-property-card" key={item.id}><div className="re-property-image">{item.imagens?.[0]?.url?<img src={item.imagens[0].url} alt=""/>:<Home size={30}/>}</div><div><span>{item.codigo} · {label(item.natureza)}</span><h3>{item.titulo}</h3><p>{label(item.tipo)} · {item.quartos||0} quartos · {item.areaConstruida||item.areaTerreno||0} m²</p><strong>{money(item.valorVenda)}</strong><em>{label(item.status)}</em></div><Button className="re-btn re-btn--ghost" onClick={()=>open("property",item)}>Editar</Button></article>)}{!propertyRows.length&&<Empty description={limparFiltros("properties")?"Procure pelo código, título ou endereço, ou escolha outra situação.":"Use para casas, terrenos e imóveis de terceiros que não pertencem a um empreendimento."} action={limparFiltros("properties")||novo("property","Cadastrar imóvel")}>{limparFiltros("properties")?"Nenhum imóvel com estes filtros":"Nenhum imóvel avulso cadastrado"}</Empty>}</div></>;
  }else if(section==="reservations"){
    content=<><Header title="Reservas" description="Reservas vencidas liberam automaticamente a unidade e preservam o histórico." action={<Button className="re-btn re-btn--primary" onClick={()=>open("reservation",{})}><Plus size={15}/> Nova reserva</Button>}/>{clean.reservasImobiliarias.length>0&&searchBar("reservations",clean.reservasImobiliarias,"por imóvel ou cliente")}{clean.reservasImobiliarias.length?reservas.length?<div className="re-table-wrap"><table className="arcd-data-table__table"><thead><tr><th>Imóvel</th><th>Cliente / lead</th><th>Corretor</th><th>Validade</th><th>Situação</th><th data-align="end">Valor</th></tr></thead><tbody>{reservas.map(item=><tr key={item.id}><td>{imovelDe(item)}</td><td>{nomePor(item)||"—"}</td><td>{clean.corretores.find(broker=>broker.id===item.corretorId)?.nome||"—"}</td><td>{date(item.validade)}</td><td><span className={`re-status re-status--${item.status}`}>{label(item.status)}</span></td><td data-align="end">{money(item.valor)}</td></tr>)}</tbody></table></div>:semNegocio("reservations","Nenhuma reserva com estes filtros"):<Empty description="A reserva segura uma unidade disponível para um cliente até a data de validade." action={novo("reservation","Registrar reserva")}>Nenhuma reserva registrada</Empty>}</>;
  }else if(section==="sales"){
    content=<><Header title="Vendas" description="Contratos, recebimentos, saldo e comissão vinculados ao imóvel vendido." action={<Button className="re-btn re-btn--primary" onClick={()=>open("sale",{})}><Plus size={15}/> Nova venda</Button>}/>{clean.vendasImobiliarias.length>0&&searchBar("sales",[],"por imóvel ou cliente")}{clean.vendasImobiliarias.length?vendas.length?<div className="re-table-wrap"><table className="arcd-data-table__table"><thead><tr><th>Imóvel</th><th>Cliente</th><th>Corretor</th><th>Data</th><th data-align="end">Venda</th><th data-align="end">Recebido</th><th data-align="end">Saldo</th><th data-align="end">Comissão</th></tr></thead><tbody>{vendas.map(item=><tr key={item.id}><td>{imovelDe(item)}</td><td>{nomePor(item)||"—"}</td><td>{clean.corretores.find(broker=>broker.id===item.corretorId)?.nome||"—"}</td><td>{date(item.fechadaEm)}</td>{[item.valor,item.valorRecebido,number(item.valor)-number(item.valorRecebido),item.comissaoPrevista].map((valor,i)=><td key={i} data-align="end">{money(valor)}</td>)}</tr>)}</tbody></table></div>:semNegocio("sales","Nenhuma venda com estes filtros"):<Empty description="Registre a venda de uma unidade ou imóvel para acompanhar recebimentos, saldo e comissão." action={novo("sale","Registrar venda")}>Nenhuma venda registrada</Empty>}</>;
  }else if(section==="visits"){
    const nomeDoLead=item=>(clean.leads||[]).find(lead=>lead.id===item.leadId)?.nome||"Lead não informado",visitas=clean.visitasImobiliarias.filter(item=>contem(assetName(clean,item.unidadeId,item.imovelId),nomeDoLead(item)));
    content=<><Header title="Agenda e visitas" description="Visitas a imóveis e unidades, vinculadas a leads e corretores. Reuniões e tarefas de obra ficam na Agenda comercial." secondary={pode("com_agenda")&&<Button className="re-btn" onClick={()=>onLegacyNavigate?.("com_agenda")}>Abrir Agenda comercial</Button>} action={<Button className="re-btn re-btn--primary" onClick={()=>open("visit",{})}><Plus size={15}/> Nova visita</Button>}/>{clean.visitasImobiliarias.length>0&&searchBar("visits",[],"por imóvel ou lead")}<div className="re-list">{visitas.map(item=><article key={item.id}><CalendarDays size={18}/><div><strong>{date(item.data)} · {item.hora||"Horário não informado"}</strong><p>{assetName(clean,item.unidadeId,item.imovelId)} · {nomeDoLead(item)}</p></div><span className={`re-status re-status--${item.status}`}>{label(item.status)}</span><Button className="re-btn re-btn--ghost" onClick={()=>open("visit",item)}>Abrir</Button></article>)}{clean.visitasImobiliarias.length>0&&!visitas.length&&<Empty action={limparFiltros("visits")}>Nenhuma visita com esta busca</Empty>}{!clean.visitasImobiliarias.length&&<Empty description="Agende a visita com o lead, a unidade e o corretor." action={novo("visit","Agendar visita")}>Nenhuma visita agendada</Empty>}</div></>;
  }else if(section==="brokers"){
    content=<><Header title="Corretores e parceiros" description="Corretores internos e parceiros que vendem imóveis e unidades, com CRECI e comissão padrão. Quem indica clientes de obra fica em Propostas e contratos › Parceiros." secondary={pode("com_parceiros")&&<Button className="re-btn" onClick={()=>onLegacyNavigate?.("com_parceiros")}>Abrir Parceiros de obra</Button>} action={<Button className="re-btn re-btn--primary" onClick={()=>open("broker",{})}><Plus size={15}/> Novo corretor</Button>}/><div className="re-card-grid">{clean.corretores.map(item=><article className="re-broker-card" key={item.id}><Users size={22}/><div><h3>{item.nome}</h3><p>{label(item.tipo)} · CRECI {item.creci||"não informado"}</p><strong>{number(item.comissaoPadrao).toLocaleString("pt-BR")}% de comissão padrão</strong></div><Button className="re-btn re-btn--ghost" onClick={()=>open("broker",item)}>Editar</Button></article>)}{!clean.corretores.length&&<Empty description="Cadastre quem vende os imóveis, com CRECI e comissão padrão." action={novo("broker","Cadastrar corretor")}>Nenhum corretor cadastrado</Empty>}</div></>;
  }else if(section==="documents"){
    const documents=[...clean.empreendimentos,...clean.unidadesImobiliarias,...clean.imoveisAvulsos,...clean.reservasImobiliarias,...clean.vendasImobiliarias,...(clean.propostas||[]),...(clean.contratos||[])].flatMap(record=>(record.documentos||[]).map(document=>({...document,reference:record.nome||record.codigo||record.titulo||record.numero||"Registro comercial"}))),achados=documents.filter(document=>contem(document.nome,document.legenda,document.reference));
    content=<><Header title="Arquivos dos imóveis" description="Materiais, plantas, propostas, reservas, contratos e evidências reunidos."/>{documents.length>0&&searchBar("documents",[],"arquivo ou imóvel")}<div className="re-list">{achados.map((document,index)=><article key={document.id||index}><FileText size={18}/><div><strong>{document.nome||document.legenda||"Documento"}</strong><p>{document.reference}</p></div>{document.url&&<a className="re-btn re-btn--ghost" href={document.url} target="_blank" rel="noreferrer">Abrir</a>}</article>)}{documents.length>0&&!achados.length&&<Empty action={limparFiltros("documents")}>Nenhum arquivo com esta busca</Empty>}{!documents.length&&<Empty description="Escolha o imóvel abaixo e anexe fotos, propostas, contratos ou plantas.">Nenhum documento comercial anexado</Empty>}</div></>;
  }else if(section==="reports"){
    content=<><Header title="Relatórios dos imóveis" description="Inventário, VGV, disponibilidade, vendas e recebimentos por empreendimento, de todo o histórico. Desempenho por vendedor e origem fica em Gestão comercial › Relatórios." secondary={pode("com_relatorios")&&<Button className="re-btn" onClick={()=>onLegacyNavigate?.("com_relatorios")}>Abrir relatórios da equipe</Button>}/><div className="re-report-grid">{clean.empreendimentos.map(dev=>{const units=clean.unidadesImobiliarias.filter(item=>item.empreendimentoId===dev.id);const sales=clean.vendasImobiliarias.filter(sale=>units.some(unit=>unit.id===sale.unidadeId));return <article key={dev.id}><h3>{dev.nome}</h3><dl><div><dt>Unidades</dt><dd>{units.length}</dd></div><div><dt>Disponíveis</dt><dd>{units.filter(item=>item.status==="disponivel").length}</dd></div><div><dt>Vendidas</dt><dd>{units.filter(item=>item.status==="vendida").length}</dd></div><div><dt>VGV disponível</dt><dd>{money(units.filter(item=>item.status==="disponivel").reduce((sum,item)=>sum+number(item.valorTabela),0))}</dd></div><div><dt>Vendas</dt><dd>{money(sales.reduce((sum,item)=>sum+number(item.valor),0))}</dd></div><div><dt>Recebido</dt><dd>{money(sales.reduce((sum,item)=>sum+number(item.valorRecebido),0))}</dd></div></dl></article>})}{!clean.empreendimentos.length&&<Empty description="Os relatórios somam as unidades, as vendas e os recebimentos de cada empreendimento." action={<Button className="re-btn" onClick={()=>onSection?.("developments")}>Abrir Empreendimentos</Button>}>Nenhum empreendimento para relatar</Empty>}</div></>;
  }else content=<Empty>Abra uma seção comercial.</Empty>;

  return <section className="re-commercial">{content}{section==="documents"&&<PropertyDossier commercial={clean} onSave={onSave} onUploadFile={onUploadFile}/>}
    {modal==="development"&&<Dialog title={form.id?"Editar empreendimento":"Novo empreendimento"} onClose={()=>setModal(null)} onSubmit={saveDevelopment}><Grupo>Identificação</Grupo>{campo("Código","codigo")}{campo("Nome comercial","nome",{required:true})}{campo("Razão social da SPE (empresa criada para o empreendimento)","spe")}{campo("CNPJ da SPE","cnpjSpe")}<Field label="Situação"><Select value={form.status||"estudo"} onChange={e=>set("status",e.target.value)} options={DEVELOPMENT_STATUSES}/></Field><Field label="Obra vinculada"><Select value={form.obraId||""} onChange={e=>set("obraId",e.target.value)} options={[{value:"",label:"Sem vínculo"},...obras.map(work=>({value:work.id,label:work.name}))]}/></Field>{campo("Endereço","endereco",{wide:true})}<Grupo>Registro e prazos</Grupo>{campo("Registro de incorporação","registroIncorporacao")}{campo("Matrícula principal","matriculaPrincipal")}{campo("Lançamento","dataLancamento",{type:"date"})}{campo("Previsão de entrega","previsaoEntrega",{type:"date"})}<Grupo>Valores</Grupo>{campo("VGV total","vgvTotal",{type:"number"})}{campo("Quantidade de unidades","quantidadeUnidades",{type:"number"})}{campo("Comissão padrão %","comissaoPadrao",{type:"number"})}{pessoa("Responsável comercial","responsavelId",users)}<Grupo>Divulgação</Grupo>{texto("Descrição comercial","descricao")}{texto("Diferenciais","diferenciais")}</Dialog>}
    {modal==="unit"&&<Dialog title={form.id?"Editar unidade":"Nova unidade"} onClose={()=>setModal(null)} onSubmit={saveUnit}><Grupo>Identificação</Grupo><Field label="Empreendimento"><Select required value={form.empreendimentoId||""} onChange={e=>set("empreendimentoId",e.target.value)} options={[{value:"",label:"Selecione"},...clean.empreendimentos.map(dev=>({value:dev.id,label:dev.nome}))]}/></Field>{campo("Código","codigo",{required:true})}<Field label="Bloco / torre"><Input value={form.bloco||form.torre||""} onChange={e=>set("bloco",e.target.value)}/></Field>{campo("Pavimento","pavimento")}{campo("Número","numero")}{campo("Tipologia","tipologia")}<Grupo>Características</Grupo>{campo("Quartos","quartos",{type:"number"})}{campo("Suítes","suites",{type:"number"})}{campo("Banheiros","banheiros",{type:"number"})}{campo("Vagas","vagas",{type:"number"})}{campo("Área privativa m²","areaPrivativa",{type:"number"})}{campo("Área total m²","areaTotal",{type:"number"})}<Grupo>Valores</Grupo>{campo("Valor de tabela","valorTabela",{type:"number"})}{campo("Valor mínimo","valorMinimo",{type:"number"})}{campo("Comissão %","comissaoPct",{type:"number"})}<Grupo>Situação e posição</Grupo><Field label="Situação"><Select value={form.status||"disponivel"} onChange={e=>set("status",e.target.value)} options={UNIT_STATUSES}/></Field>{campo("Posição / vista","vista")}{campo("Orientação solar","orientacaoSolar")}{texto("Observações","observacoes")}</Dialog>}
    {modal==="property"&&<Dialog title={form.id?"Editar imóvel":"Novo imóvel"} onClose={()=>setModal(null)} onSubmit={saveProperty}><Grupo>Identificação</Grupo>{campo("Código","codigo")}{campo("Título do anúncio","titulo",{required:true})}<Field label="Tipo"><Select value={form.tipo||"casa"} onChange={e=>set("tipo",e.target.value)} options={PROPERTY_TYPES}/></Field><Field label="Origem do imóvel"><Select value={form.natureza||"proprio"} onChange={e=>set("natureza",e.target.value)} options={PROPERTY_NATURES}/></Field>{campo("Proprietário","proprietario")}{campo("Contato do proprietário","contatoProprietario")}{campo("Endereço","endereco",{wide:true})}<Grupo>Valores</Grupo>{campo("Valor de venda","valorVenda",{type:"number"})}{campo("Valor mínimo","valorMinimo",{type:"number"})}{campo("Comissão %","comissaoPct",{type:"number"})}{campo("Área construída m²","areaConstruida",{type:"number"})}{campo("Área do terreno m²","areaTerreno",{type:"number"})}<Grupo>Características</Grupo>{campo("Quartos","quartos",{type:"number"})}{campo("Suítes","suites",{type:"number"})}{campo("Banheiros","banheiros",{type:"number"})}{campo("Vagas","vagas",{type:"number"})}<Grupo>Registro e divulgação</Grupo>{campo("Matrícula","matricula")}{campo("Exclusividade até","exclusividadeAte",{type:"date"})}{texto("Descrição","descricao")}</Dialog>}
    {modal==="reservation"&&<Dialog title="Nova reserva" onClose={()=>setModal(null)} onSubmit={saveReservation}><Field label="Unidade" nome="unidadeId"><Select required value={form.unidadeId||""} onChange={e=>set("unidadeId",e.target.value)} options={[{value:"",label:"Selecione"},...clean.unidadesImobiliarias.filter(unit=>unit.status==="disponivel").map(unit=>({value:unit.id,label:assetName(clean,unit.id,"")}))]}/></Field>{pessoa("Lead","leadId",clean.leads)}{pessoa("Cliente","clienteId",clean.clientes)}{pessoa("Corretor","corretorId",clean.corretores)}{campo("Valor","valor",{type:"number",required:true,nota:minimoDe(form.unidadeId,"")})}{campo("Validade","validade",{type:"date",required:true})}{texto("Observações","observacoes")}</Dialog>}
    {modal==="sale"&&<Dialog title="Registrar venda" onClose={()=>setModal(null)} onSubmit={saveSale}><Field label="Imóvel" nome="asset"><Select required value={form.asset||""} onChange={e=>set("asset",e.target.value)} options={[{value:"",label:"Selecione"},...clean.unidadesImobiliarias.filter(unit=>unit.status!=="vendida").map(unit=>({value:`unit:${unit.id}`,label:assetName(clean,unit.id,"")})),...clean.imoveisAvulsos.filter(item=>item.status!=="vendido").map(item=>({value:`property:${item.id}`,label:item.titulo}))]}/></Field>{pessoa("Cliente","clienteId",clean.clientes)}{pessoa("Lead","leadId",clean.leads)}{pessoa("Corretor","corretorId",clean.corretores)}{campo("Valor da venda","valor",{type:"number",required:true,nota:minimoDe(...["unit","property"].map(tipo=>form.asset?.startsWith(`${tipo}:`)?form.asset.split(":")[1]:""))})}{campo("Valor recebido","valorRecebido",{type:"number"})}{campo("Comissão %","comissaoPct",{type:"number"})}{campo("Data da venda","fechadaEm",{type:"date"})}<Field label="Aprovação abaixo do mínimo" wide><label className="re-check"><input type="checkbox" checked={form.aprovadoAbaixoMinimo===true} onChange={e=>set("aprovadoAbaixoMinimo",e.target.checked)}/> Aprovação administrativa registrada</label></Field></Dialog>}
    {modal==="broker"&&<Dialog title={form.id?"Editar corretor":"Novo corretor"} onClose={()=>setModal(null)} onSubmit={saveBroker}>{campo("Nome","nome",{required:true})}{campo("CRECI","creci")}<Field label="Tipo"><Select value={form.tipo||"interno"} onChange={e=>set("tipo",e.target.value)} options={["interno","parceiro","imobiliaria"]}/></Field>{campo("Comissão padrão %","comissaoPadrao",{type:"number"})}{campo("Telefone","telefone")}{campo("E-mail","email",{type:"email"})}</Dialog>}
    {modal==="visit"&&<Dialog title={form.id?"Editar visita":"Nova visita"} onClose={()=>setModal(null)} onSubmit={saveVisit}>{pessoa("Lead","leadId",clean.leads)}<Field label="Unidade"><Select value={form.unidadeId||""} onChange={e=>set("unidadeId",e.target.value)} options={[{value:"",label:"Selecione"},...clean.unidadesImobiliarias.map(unit=>({value:unit.id,label:assetName(clean,unit.id,"")}))]}/></Field>{pessoa("Corretor","corretorId",clean.corretores)}{campo("Data","data",{type:"date",required:true})}{campo("Hora","hora",{type:"time"})}<Field label="Situação"><Select value={form.status||"agendada"} onChange={e=>set("status",e.target.value)} options={["agendada","confirmada","realizada","cancelada"]}/></Field>{texto("Observações","observacoes")}</Dialog>}
  </section>;
}
