import {SelectControl} from '../../design-system/primitives/Select.jsx';
import {UI_TEXT} from '../../design-system/copy.js';
import {setWorkContextObra,useActiveWorkContextScreen,useWorkContextObra} from './work-context.js';
import './work-context-stamp.css';

const T=UI_TEXT.workScope;
// `resumo`: só o texto, para a linha da obra sob o título do celular (a troca fica na folha do título).
const text=(label,value,resumo)=>resumo?<small data-testid="work-context-summary" title={value}>{value}</small>:<p className="work-context-stamp" data-testid="work-context-stamp"><span>{label}</span><strong title={value}>{value}</strong></p>;
const options=list=>list.map(obra=><option key={obra.id} value={obra.id}>{obra.name}</option>);

// Carimbo no topo: a obra em foco é escolhida uma vez e as telas que seguem o
// carimbo obedecem. O topo mostra a obra que a tela usa de fato e some nas telas
// que não o seguem. Telas da empresa dizem isso, sem escolha (para quem é
// vinculado a uma obra, "Seu acesso"). Dentro de uma obra aparece só o nome.
// Quem é vinculado a uma obra escolhe entre ela e "Todas", onde a tela aceita.
// O topo oferece só as obras que a tela aceita (allowedIds) e, quando a tela
// pede, as concluídas que ela ainda deixa escolher (archivedIds).
export function WorkContextStamp({obras=[],todasObras=obras,obraUsuario='',resumo=false}){
  const stamped=useWorkContextObra();
  const tela=useActiveWorkContextScreen();
  if(!tela)return null;
  const nome=id=>todasObras.find(obra=>obra.id===id)?.name||'';
  if(tela.mode==='company')return text(T.title,obraUsuario&&nome(obraUsuario)?T.access(nome(obraUsuario)):T.company,resumo);
  const mesma=(lista,obra)=>lista?.some(id=>String(id)===String(obra.id));
  // Ids comparados como texto: algumas telas registram ids numéricos.
  const aceita=obra=>!tela.allowedIds||mesma(tela.allowedIds,obra);
  const ativas=obras.filter(aceita);
  const concluidas=todasObras.filter(obra=>mesma(tela.archivedIds,obra)&&aceita(obra)&&!ativas.includes(obra)&&(!obraUsuario||obra.id===obraUsuario));
  // Para quem é vinculado a uma obra, "Todas" é o acesso dele.
  const todasRotulo=obraUsuario?T.allAccess:T.allWorks;
  const opcoes=[...ativas,...concluidas];
  const tem=id=>opcoes.some(obra=>obra.id===id);
  if(!opcoes.length&&tela.mode!=='locked')return null;
  const daTela=tela.mode==='follow'||tela.mode==='paused';
  const todas=!daTela||tela.allowAll;
  // Só fixa o nome dentro da obra ou quando a tela não aceita "Todas" e só há uma
  // obra. Com a tela em "Todas" o topo diz isso e deixa voltar a uma obra.
  const fixa=tela.mode==='locked'?tela.obraId:!todas&&opcoes.length===1?opcoes[0].id:'';
  if(fixa)return nome(fixa)?text('Obra',nome(fixa),resumo):null;
  const value=daTela?tela.obraId:tem(stamped)?stamped:'';
  // Obra da tela fora da lista do topo (por exemplo, pausada): aparece como opção para o topo não mentir.
  if(resumo)return text('',nome(value)||(todas?todasRotulo:'Escolha a obra'),true);
  const extra=value&&!tem(value)&&nome(value);
  return <label className="work-context-stamp" data-testid="work-context-stamp">
    <span>{T.focus}</span>
    <SelectControl value={value} title={nome(value)||todasRotulo} disabled={tela.mode==='paused'} onChange={event=>setWorkContextObra(event.target.value)}>
      {todas&&<option value="">{todasRotulo}</option>}
      {!todas&&!value&&<option value="" disabled>Escolha a obra</option>}
      {extra&&<option value={value}>{extra}</option>}
      {options(ativas)}
      {concluidas.length>0&&<optgroup label={T.done}>{options(concluidas)}</optgroup>}
    </SelectControl>
  </label>;
}
