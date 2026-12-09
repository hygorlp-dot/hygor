import {useEffect,useRef,useState} from 'react';
import {aplicarVersaoComposicao,consultarAplicacaoComposicao} from '../../../api.js';
import {activeCompany} from '../../../lib/company-scope.js';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {Dialog} from '../../../design-system/primitives/Dialog.jsx';
import {Select} from '../../../design-system/primitives/Select.jsx';
import {FormSection} from '../../../design-system/patterns/FormSection.jsx';
import {ScopeNote} from '../../../design-system/patterns/ScopeNote.jsx';
import {useHelpTopic} from '../../../features/help/HelpContext.jsx';
import {fmt} from '../../../legacy/format.js';
import './apply-budget-composition.css';

const revisionDate=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia'});
const versionLabel=row=>row.archivedAt
  ? `Histórica · arquivada em ${revisionDate.format(new Date(row.archivedAt))} · ${row.version.slice(0,8)}`
  : `Atual · ${row.version.slice(0,8)}`;

export default function ApplyBudgetCompositionDialog({budgetId,itemId,companyId,triggerRef,update,onClose,onApplied}) {
  useHelpTopic('orc','orc_aplicar_composicao',30);
  const [preview,setPreview]=useState(null);
  const [selected,setSelected]=useState('');
  const [selectedVersion,setSelectedVersion]=useState('');
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [reload,setReload]=useState(0);
  const [stale,setStale]=useState(false);
  const inProgress=useRef(false);
  useEffect(()=>{
    let current=true;
    consultarAplicacaoComposicao(budgetId,itemId).then(result=>{
      if(!current)return;
      if(result.status!==200)throw new Error(result.error||'Não foi possível consultar a biblioteca.');
      setPreview(result);
    }).catch(failure=>{
      if(current)setError(failure.message);
    }).finally(()=>{
      if(current)setLoading(false);
    });
    return ()=>{current=false;};
  },[budgetId,itemId,reload]);
  const compositions=new Map();
  for(const row of preview?.compositions||[]){
    if(!compositions.has(row.id))compositions.set(row.id,[]);
    compositions.get(row.id).push(row);
  }
  const versions=compositions.get(selected)||[];
  const choice=versions.find(row=>row.version===selectedVersion);
  async function apply(){
    if(!choice||stale||inProgress.current)return;
    inProgress.current=true;
    setSaving(true);
    setError('');
    try{
      const queue=await update({__aguardarFila:true});
      if(activeCompany()!==companyId)return;
      if(!queue?.ok)throw new Error('Conclua o salvamento pendente antes de aplicar a composição.');
      const result=await aplicarVersaoComposicao({budgetId,itemId,compositionId:choice.id,compositionVersion:choice.version,itemVersion:preview.version});
      if(activeCompany()!==companyId)return;
      if(result.status!==200){
        setStale(result.status===409);
        throw new Error(result.error||'Não foi possível confirmar a aplicação.');
      }
      await update({__adotarServidorPatch:true,normalizeBudgets:true,sections:result.sections,updatedAt:result.updatedAt});
      onApplied(result.unchanged);
    }catch(failure){
      setError(failure.message);
    }finally{
      inProgress.current=false;
      setSaving(false);
    }
  }
  return <Dialog open size="wide" title="Aplicar composição ao item" triggerRef={triggerRef}
    onOpenChange={()=>{if(!saving)onClose();}}
    footer={<>
      <Button variant="ghost" disabled={saving} onClick={onClose}>Cancelar</Button>
      <Button disabled={!choice||stale||saving||loading} onClick={apply}>{saving?'Aplicando…':'Aplicar somente a este item'}</Button>
    </>}>
    <div className="apply-budget-composition">
      {loading&&<p role="status">Consultando a biblioteca da empresa…</p>}
      {error&&<p role="alert">{error}</p>}
      {error&&(stale||!preview)&&<Button variant="outline" disabled={loading||saving} onClick={()=>{
        setPreview(null);setSelected('');setSelectedVersion('');setError('');setLoading(true);setStale(false);setReload(value=>value+1);
      }}>Consultar novamente</Button>}
      {preview&&<>
        <ScopeNote title="Destino">{preview.budget.workName} · {preview.budget.name} · versão {preview.budget.number} · {preview.item.label}</ScopeNote>
        {compositions.size?<Select label="Composição própria" placeholder="Escolha uma composição" value={selected}
          onChange={event=>{
            const id=event.target.value;
            const options=compositions.get(id)||[];
            setSelected(id);
            setSelectedVersion(options.length===1&&!options[0].archivedAt?options[0].version:'');
          }} disabled={stale||saving}
          options={[...compositions.values()].map(([row])=>({value:row.id,label:`${row.codigo} · ${row.descricao}`}))}/>
          :<p>Nenhuma composição própria está disponível para a unidade {preview.item.unit}.</p>}
        {versions.some(row=>row.archivedAt)&&<Select label="Versão da composição" placeholder="Escolha uma versão" value={selectedVersion}
          onChange={event=>setSelectedVersion(event.target.value)} disabled={stale||saving}
          options={versions.map(row=>({value:row.version,label:versionLabel(row)}))}/>}
        {choice&&<FormSection title="Conferir valores">
          <p>{versionLabel(choice)} · {choice.unidade}</p>
          {choice.archivedAt&&<p>{choice.codigo} · {choice.descricao}</p>}
          <p>Preço unitário sem BDI · {fmt(preview.item.price)} → <strong>{fmt(choice.precoUnit)}</strong></p>
          <p>Quantidade preservada · {preview.item.quantity} {preview.item.unit}</p>
          <p>Custo do item sem BDI · {fmt(preview.item.price*preview.item.quantity)} → <strong>{fmt(choice.precoUnit*preview.item.quantity)}</strong></p>
          <ul className="apply-budget-composition__components">{choice.components.map((row,index)=><li key={index}>
            {row.descricao||row.codigo} · {Number(row.coeficiente).toLocaleString('pt-BR')} {row.unidade} × {fmt(row.precoUnit)}
          </li>)}</ul>
        </FormSection>}
      </>}
    </div>
  </Dialog>;
}
