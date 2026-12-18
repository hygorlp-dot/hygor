import {useEffect,useRef,useState} from 'react';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {Textarea} from '../../../design-system/primitives/Textarea.jsx';
import {Select} from '../../../design-system/primitives/Select.jsx';
import {Checkbox} from '../../../design-system/primitives/Checkbox.jsx';
import {contar} from '../../../design-system/copy.js';
import {FilePicker} from '../../../design-system/patterns/FilePicker.jsx';
import {chamarIA} from '../../../api.js';
import {arquivoComoDataUrl} from '../../../legacy/files.js';
import {uid} from '../../../legacy/format.js';
import {useHelpTopic} from '../../../features/help/HelpContext.jsx';
import {findRepeatedMessageRequest,LOCAL_MESSAGE_MODE,LOCAL_MESSAGE_NEW_MATERIAL,matchingMessageMaterials,MESSAGE_MAX_TEXT,
 messageAnalysisPayload,messageDraftItems,messageImageError,readLocalMessage,readMessageSuggestion} from '../message-request.js';

export function MessageRequestSource({source}){
 if(!source)return null;
 return <details className="purchase-reference-search"><summary>{source.modo===LOCAL_MESSAGE_MODE?'Texto original da entrada assistida':'Pedido original da conversa'}</summary>
  {source.arquivoNome&&<p>Arquivo {source.arquivoNome}</p>}
  {source.texto&&<p className="purchase-request-hint" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{source.texto}</p>}
  {!source.imagem?.url&&source.imagem?.dataUrl&&<img src={source.imagem.dataUrl} alt="Print original do pedido" style={{maxWidth:'100%'}}/>}
  {source.imagem?.url&&<a href={source.imagem.url} target="_blank" rel="noreferrer">Abrir print original · {source.imagem.nome}</a>}
 </details>;
}

export default function MessageRequestImport({form,setForm,obras,materiais,requests,onOpenExisting,disabled}){
 const [open,setOpen]=useState(false),[suggestion,setSuggestion]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [localReview,setLocalReview]=useState(null);
 const revision=useRef(0);
 const reviewHeading=useRef(null),localButton=useRef(null);
 useEffect(()=>()=>{revision.current++;},[]);
 useEffect(()=>{if(localReview)reviewHeading.current?.focus();},[Boolean(localReview)]);
 useHelpTopic('cmp',open?'cmp_mensagem':'cmp_solicitacoes',open?20:-5);
 const source=form.origemMensagem||{texto:'',imagem:null};
 const repeated=localReview&&findRepeatedMessageRequest(requests,form.obraId,source.texto,form.id);
 const changeSource=patch=>{revision.current++;setSuggestion(null);setLocalReview(null);setError('');setForm(f=>({...f,origemMensagem:{...f.origemMensagem,...patch}}));};
 const openTextFile=async file=>{
  if(!file||busy||disabled)return;
  if(!/\.txt$/i.test(file.name)||file.size>MESSAGE_MAX_TEXT*4){setError('Selecione um arquivo TXT de até 6.000 caracteres.');return;}
  if(source.texto?.trim()){setError('Limpe o campo de texto antes de abrir outro arquivo.');return;}
  const attempt=++revision.current;setBusy(true);setError('');
  try{
   const texto=await file.text();
   if(attempt!==revision.current)return;
   if(!texto.trim()||texto.length>MESSAGE_MAX_TEXT||texto.includes('\u0000')||texto.includes('\uFFFD'))throw Error('O arquivo deve conter texto UTF-8 legível, com até 6.000 caracteres.');
   changeSource({texto,arquivoNome:file.name});
  }catch(problem){if(attempt===revision.current)setError(problem.message);}finally{setBusy(false);}
 };
 const readLocally=()=>{
  setError('');setSuggestion(null);setLocalReview(null);
  try{setLocalReview(readLocalMessage(source.texto).map(row=>{
   const matches=row.item?matchingMessageMaterials(row.item,materiais):[];
   return {...row,include:Boolean(row.item),matches,choice:matches.length===1?matches[0].id:''};
  }));}catch(problem){setError(problem.message);}
 };
 const selectRow=(line,patch)=>setLocalReview(rows=>rows.map(row=>row.line===line?{...row,...patch}:row));
 const selected=localReview?.filter(row=>row.include)||[];
 const applyLocal=()=>{
  if(!form.obraId||repeated||!selected.length||selected.some(row=>!row.choice))return;
  const itens=messageDraftItems({itens:selected.map(row=>({...row.item,catalogChoice:row.choice}))},materiais,uid)
   .map((item,index)=>({...item,entradaAssistida:selected[index].choice===LOCAL_MESSAGE_NEW_MATERIAL?'novo':'catalogo'}));
  setForm(f=>({...f,itens:[...f.itens,...itens],origemMensagem:{texto:source.texto,arquivoNome:source.arquivoNome||'',
   modo:LOCAL_MESSAGE_MODE,analisadoEm:new Date().toISOString(),linhasIncluidas:selected.map(row=>row.line)}}));
  setLocalReview(null);setOpen(false);
 };
 const selectImage=async file=>{
  if(!file||busy||disabled)return;
  const problem=messageImageError(file);if(problem){setError(problem);return;}
  const attempt=++revision.current;setBusy(true);setError('');
  try{const dataUrl=await arquivoComoDataUrl(file);if(attempt!==revision.current)return;
   changeSource({imagem:{nome:file.name||'print-conversa.png',dataUrl,uploadKey:uid()}});
  }catch{setError('Não foi possível abrir o print. Selecione novamente a imagem.');}finally{setBusy(false);}
 };
 const paste=event=>{
  const image=Array.from(event.clipboardData?.items||[]).find(item=>item.kind==='file'&&item.type.startsWith('image/'));
  if(image){event.preventDefault();selectImage(image.getAsFile());}
 };
 const analyze=async()=>{
  if(busy||disabled)return;
  const attempt=++revision.current;setBusy(true);setError('');setSuggestion(null);setLocalReview(null);
  try{const response=await chamarIA(messageAnalysisPayload(source.texto,source.imagem,obras));
   if(attempt!==revision.current)return;
   if(!response.ok)throw new Error(response.error||'Não foi possível analisar. Tente novamente ou preencha a solicitação manualmente.');
   setSuggestion(readMessageSuggestion(response.reply||response.answer));
  }catch(e){if(attempt===revision.current)setError(e.message);}finally{if(attempt===revision.current)setBusy(false);}
 };
 const apply=()=>{
  if(!suggestion)return;
  setForm(f=>({...f,obraId:f.obraId||(obras.some(o=>o.id===suggestion.obraId)?suggestion.obraId:''),necessidade:f.necessidade||suggestion.necessidade,
   observacao:[f.observacao,suggestion.observacao].filter(Boolean).join('\n'),
   itens:[...f.itens,...messageDraftItems(suggestion,materiais,uid)],
   origemMensagem:{...f.origemMensagem,analisadoEm:new Date().toISOString(),revisao:'rascunho conferido pelo operador'}}));
  setSuggestion(null);setOpen(false);
 };
 if(form.id||source.analisadoEm)return <MessageRequestSource source={form.origemMensagem}/>;
 return <section className="purchase-request-section" aria-label="Preencher a partir de conversa" onPaste={paste}>
  <Button variant="secondary" type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} disabled={busy||disabled}>Entrada assistida</Button>
  {open&&<div className="purchase-request-search">
   <p className="purchase-request-hint">Para ler no navegador, cole uma linha por item no formato descrição; quantidade; unidade. Também pode colar três colunas de uma planilha ou abrir um arquivo TXT.</p>
   <Textarea label="Texto do pedido ou print colado" value={source.texto||''} onChange={e=>changeSource({texto:e.target.value,arquivoNome:''})} rows={5} maxLength={MESSAGE_MAX_TEXT} disabled={busy||disabled} description="Até 6.000 caracteres. PNG, JPG ou WEBP de até 2 MB. Envie somente a parte necessária da conversa."/>
   {source.arquivoNome&&<p role="status">Arquivo {source.arquivoNome} carregado.</p>}
   <div className="flex flex-wrap gap-2">
    <FilePicker buttonLabel="Abrir arquivo TXT" accept=".txt,text/plain" disabled={busy||disabled} inputProps={{'aria-label':'Arquivo TXT da solicitação'}} onChange={e=>{const file=e.target.files?.[0];e.target.value='';openTextFile(file);}}/>
    <FilePicker buttonLabel="Selecionar print" accept="image/png,image/jpeg,image/webp" disabled={busy||disabled} inputProps={{'aria-label':'Arquivo do print',onClick:e=>{e.target.value='';}}} onChange={e=>selectImage(e.target.files?.[0])}/>
   </div>
   {source.imagem&&<div><p className="purchase-request-hint">Print: {source.imagem.nome}</p>{source.imagem.dataUrl&&<img src={source.imagem.dataUrl} alt="Print original do pedido" style={{maxWidth:'100%'}}/>}<Button variant="ghost" type="button" disabled={busy||disabled} onClick={()=>changeSource({imagem:null})}>Remover print</Button></div>}
   <div className="flex flex-wrap gap-2">
    <Button ref={localButton} variant="secondary" type="button" onClick={readLocally} disabled={busy||disabled||!source.texto?.trim()||!!source.imagem}>Ler texto localmente</Button>
    <Button variant="secondary" type="button" onClick={analyze} disabled={busy||disabled||(!source.texto?.trim()&&!source.imagem?.dataUrl)}>{busy?'Analisando pedido…':'Analisar pedido'}</Button>
   </div>
   <p className="purchase-request-hint">Analisar pedido usa a IA configurada no ERP. A leitura local trabalha com texto. Para ler texto localmente, remova o print selecionado.</p>
   {busy&&<p role="status">Aguarde a leitura. Nenhuma solicitação está sendo enviada para Compras.</p>}
   {error&&<p className="purchase-request-error" role="alert">{error}</p>}
   {localReview&&<section aria-labelledby="purchase-local-message-heading" className="purchase-request-search">
    <h3 id="purchase-local-message-heading" ref={reviewHeading} tabIndex={-1}>Revisar leitura local</h3>
    {repeated?<div role="status"><p>Este texto já consta na solicitação {repeated.numero} desta obra.</p>
     <Button variant="secondary" type="button" onClick={()=>onOpenExisting(repeated)}>Abrir solicitação existente</Button></div>:<>
     <p>{contar(selected.length,'linha selecionada','linhas selecionadas')}. Confira os vínculos antes de acrescentar os itens ao rascunho.</p>
     {!form.obraId&&<p>Selecione a obra no contexto da solicitação para continuar.</p>}
     <ul className="flex flex-col gap-3">{localReview.map(row=><li key={row.line} className="flex min-w-0 flex-col gap-1">
      <p className="break-words"><strong>Linha {row.line}</strong> · {row.value}</p>
      {!row.item?<p>Fora da seleção. Confira descrição, quantidade e unidade no texto.</p>:<>
       <Checkbox label={`Incluir linha ${row.line}`} checked={row.include} onChange={event=>selectRow(row.line,{include:event.target.checked})}/>
       {row.include&&<Select label={`Insumo da linha ${row.line}`} value={row.choice} placeholder="Selecione o vínculo"
        onChange={event=>selectRow(row.line,{choice:event.target.value})} options={row.matches.length?
         row.matches.map(item=>({value:item.id,label:`${item.codigo||item.id} · ${item.descricao} · ${item.unidade}`}))
         :[{value:LOCAL_MESSAGE_NEW_MATERIAL,label:'Cadastrar novo insumo ao formalizar'}]}/>}
      </>}
     </li>)}</ul>
     <Button variant="secondary" type="button" onClick={applyLocal} disabled={!form.obraId||!selected.length||selected.some(row=>!row.choice)}>Usar linhas no rascunho</Button>
    </>}
    <Button variant="secondary" type="button" onClick={()=>{setLocalReview(null);localButton.current?.focus();}}>Descartar leitura</Button>
   </section>}
   {suggestion&&<div role="region" aria-label="Conferir leitura do pedido">
    <h3>Conferir leitura do pedido</h3>
    <p className="purchase-request-hint">{suggestion.itens.length} material(is). Serão acrescentados aos itens atuais. Obra e data já preenchidas serão preservadas.</p>
    {suggestion.alertas.map((a,i)=><p className="purchase-request-error" key={i}>{a}</p>)}
    <p>Obra lida: {obras.find(o=>o.id===suggestion.obraId)?.name||'Não identificada'}. Data necessária: {suggestion.necessidade? suggestion.necessidade.split('-').reverse().join('/'):'Conferir no formulário'}.</p>
    {suggestion.observacao&&<p>{suggestion.observacao}</p>}
    <ul>{suggestion.itens.map((item,i)=><li key={i}>{item.descricao} · {item.quantidade||'Quantidade a conferir'} · {item.unidade||'Unidade a conferir'}{item.observacao?` · ${item.observacao}`:''}</li>)}</ul>
    <p className="purchase-request-hint">Revise descrição, unidade, quantidade e etapa no formulário. O original será guardado com a solicitação; o print será enviado ao Drive ao formalizar.</p>
    <Button variant="secondary" type="button" onClick={apply}>Usar itens no rascunho</Button>
   </div>}
  </div>}
 </section>;
}
