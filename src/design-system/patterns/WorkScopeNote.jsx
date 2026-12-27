import {UI_TEXT} from '../copy.js';
import {ScopeNote} from './ScopeNote.jsx';

/** @typedef {'obra'|'todas'|'empresa'|'acesso'|'conta'|'recorte'} WorkScopeKind */

const T=UI_TEXT.workScope;
const SOURCE={foco:T.follows,local:T.local,empresa:T.notFiltered};

/**
 * Rótulo único do escopo: a nota, o vazio e o contexto das telas usam esta
 * função para não divergirem.
 * conta: conta bancária (sem nome = todas as contas). recorte: rótulo pronto de
 * um filtro da tela (por exemplo, "Sem lotação"), mostrado como está.
 * @param {{kind?:WorkScopeKind,name?:string,includesDone?:boolean}} scope
 */
export const workScopeLabel=({kind='todas',name='',includesDone=false}={})=>
  kind==='obra'?(name?T.work(name):T.noWork):kind==='acesso'?T.access(name):kind==='conta'?(name?T.account(name):T.allAccounts)
    :kind==='recorte'?name:kind==='empresa'?T.company:includesDone?T.allWorksWithDone:T.allWorks;

/**
 * Telas da empresa: quem é vinculado a uma obra só recebe os dados dela do
 * servidor (projectDataForUser), então o escopo é o acesso dele, não a empresa.
 * @param {{obraId?:string}|null|undefined} user
 * @param {{id:string,name?:string}[]} [obras]
 */
export const companyScope=(user,obras=[])=>{
  const name=user?.obraId&&obras.find(obra=>obra.id===user.obraId)?.name;
  return name?{kind:/** @type {const} */('acesso'),name}:{kind:/** @type {const} */('empresa')};
};

/**
 * Diz o escopo de exibição da tela, acima dos indicadores. Os indicadores e a
 * lista apontam para `id` com aria-describedby. Só apresentação.
 * @param {{kind?:WorkScopeKind,name?:string,includesDone?:boolean,period?:string,source?:'foco'|'local'|'fixa'|'empresa',id?:string,extra?:import('react').ReactNode}} props
 */
export function WorkScopeNote({kind,name,includesDone,period,source,id,extra}){
  const parts=[workScopeLabel({kind,name,includesDone}),period,SOURCE[source]].filter(Boolean);
  return <ScopeNote id={id} title={T.title}>{parts.join(' · ')}{extra&&<>. {extra}</>}</ScopeNote>;
}
