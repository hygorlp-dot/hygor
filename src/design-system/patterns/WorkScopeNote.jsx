import {UI_TEXT} from '../copy.js';
import {ScopeNote} from './ScopeNote.jsx';

const T=UI_TEXT.workScope;
const SOURCE={foco:T.follows,local:T.local,empresa:T.notFiltered};

/**
 * Rótulo único do escopo: a nota, o vazio e o contexto das telas usam esta
 * função para não divergirem.
 * @param {{kind?:'obra'|'todas'|'empresa',name?:string,includesDone?:boolean}} scope
 */
export const workScopeLabel=({kind='todas',name='',includesDone=false}={})=>
  kind==='obra'?T.work(name):kind==='empresa'?T.company:includesDone?T.allWorksWithDone:T.allWorks;

/**
 * Diz o escopo de exibição da tela, acima dos indicadores. Os indicadores e a
 * lista apontam para `id` com aria-describedby. Só apresentação.
 * @param {{kind?:'obra'|'todas'|'empresa',name?:string,includesDone?:boolean,period?:string,source?:'foco'|'local'|'fixa'|'empresa',id?:string,extra?:import('react').ReactNode}} props
 */
export function WorkScopeNote({kind,name,includesDone,period,source,id,extra}){
  const parts=[workScopeLabel({kind,name,includesDone}),period,SOURCE[source]].filter(Boolean);
  return <ScopeNote id={id} title={T.title}>{parts.join(' · ')}{extra&&<>. {extra}</>}</ScopeNote>;
}
