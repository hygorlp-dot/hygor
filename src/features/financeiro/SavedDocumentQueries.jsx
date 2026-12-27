import {SelectControl} from '../../design-system/primitives/Select.jsx';
import {useEffect,useRef,useState} from 'react';
import {UI_TEXT} from '../../design-system/copy.js';
import {Button} from '../../components/ui/button.jsx';
import {Input} from '../../components/ui/input.jsx';
import {readQueries,restoreQuery,sanitizeQuery} from '../../domains/financeiro/saved-queries.js';

export default function SavedDocumentQueries({storageKey,value,works,restrictedWork,onApply,onUseWork=undefined}){
 const [rows,setRows]=useState(()=>{try{return readQueries(window.localStorage,storageKey);}catch{return [];}});
 const [name,setName]=useState(''),[selected,setSelected]=useState(''),[message,setMessage]=useState(''),[workNotice,setWorkNotice]=useState(null);
 const status=useRef(null);
 // O aviso da obra salva vale para a Obra em foco em que foi dado: trocou o topo, ele sai.
 useEffect(()=>{setWorkNotice(null);},[value.obraId]);
 const workName=id=>id==='all'?(restrictedWork?UI_TEXT.workScope.allAccess:UI_TEXT.workScope.allWorks):works.find(w=>String(w.id)===String(id))?.name||id;
 function persist(next){try{window.localStorage.setItem(storageKey,JSON.stringify(next));setRows(next);return true;}catch{setMessage('Não foi possível salvar neste navegador. Seus filtros continuam disponíveis nesta sessão.');return false;}}
 function save(){const title=name.trim();if(!title)return;const existing=rows.find(r=>r.name.toLocaleLowerCase('pt-BR')===title.toLocaleLowerCase('pt-BR'));if(!existing&&rows.length>=20){setMessage('Você já tem 20 consultas. Exclua uma consulta ou atualize pelo mesmo nome.');return;}const id=existing?.id||crypto.randomUUID();const next=[...rows.filter(r=>r.id!==id),{id,name:title,value:sanitizeQuery(value)}].slice(-20);if(persist(next)){setSelected(id);setName('');setMessage(existing?'Consulta atualizada neste navegador.':'Consulta salva neste navegador.');}}
 function apply(){const row=rows.find(r=>r.id===selected);if(!row)return;const restored=restoreQuery({...row.value,obraId:value.obraId},{works,currentWork:value.obraId,restrictedWork});onApply(restored.value);
 // A obra salva não muda a Obra em foco sozinha: a tela avisa e, fora do acesso restrito a uma obra, oferece usá-la no topo.
 const saved=row.value.obraId,valid=saved!=='all'&&saved!==value.obraId&&restoreQuery(row.value,{works,currentWork:value.obraId,restrictedWork}).value.obraId===saved;
 setWorkNotice(valid?{saved,current:value.obraId}:null);setMessage(valid?'':restored.message||'Consulta aplicada. Nenhum registro foi alterado.');}
 return <details className="saved-document-queries"><summary>Consultas salvas neste navegador · {rows.length}</summary>{!storageKey?<p>Informe a identificação da empresa para salvar consultas por usuário. Os filtros atuais continuam disponíveis na sessão.</p>:<>
 <p>Salva busca, situação, obra e mês para este usuário e empresa. Ao aplicar, a obra salva não muda a Obra em foco: se for outra, a tela avisa e, quando o seu acesso permite, oferece usá-la no topo. Não inclui anexos ou rascunhos.</p>
 <div className="saved-document-queries__controls"><div className="document-center__filters"><label>Nome da consulta<Input value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label><Button variant="outline" disabled={!name.trim()} onClick={save}>Salvar consulta atual</Button></div>
 <div className="document-center__filters"><label>Consulta salva<SelectControl ref={status} aria-label="Consulta salva" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Selecione uma consulta</option>{rows.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</SelectControl></label><Button variant="outline" disabled={!selected} onClick={apply}>Aplicar consulta</Button><Button variant="ghost" disabled={!selected} onClick={()=>{if(persist(rows.filter(r=>r.id!==selected))){setSelected('');setMessage('Consulta removida deste navegador.');}}}>Excluir consulta</Button></div></div></>}{message&&<p role="status">{message}</p>}{workNotice&&<p role="status">A obra salva ({workName(workNotice.saved)}) não foi aplicada; a tela segue a Obra em foco ({workName(workNotice.current)}).</p>}{workNotice&&onUseWork&&!restrictedWork&&<Button variant="secondary" onClick={()=>{onUseWork(workNotice.saved);setWorkNotice(null);setMessage('Obra da consulta aplicada no topo. Nenhum registro foi alterado.');status.current?.focus();}}>Usar {workName(workNotice.saved)} no topo</Button>}</details>;
}
