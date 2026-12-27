import {useEffect,useId,useRef,useSyncExternalStore} from 'react';
import {sessionContext} from '../../lib/session-context.js';
import {companyStorageKey} from '../../lib/company-scope.js';

// Carimbo de contexto (Etapa 1 do redesign): a obra escolhida uma vez no topo
// vale para as telas que o seguem. Mesma chave de obraContextoSalvo(), para
// as telas que ainda só leem o valor inicial continuarem funcionando.
const KEY='arcd_obra_contexto';
const listeners=new Set();
let current=null;
let contextKey='';

export const workContextObraId=()=>{
  const key=companyStorageKey(KEY);
  if(contextKey!==key){contextKey=key;current=null;}
  return current??(current=sessionContext.getItem(KEY)||'');
};

export function setWorkContextObra(obraId){
  const next=String(obraId||'');
  if(next===workContextObraId())return;
  current=next;
  if(next)sessionContext.setItem(KEY,next);else sessionContext.removeItem(KEY);
  for(const listener of listeners)listener();
}

const subscribe=listener=>{listeners.add(listener);return()=>listeners.delete(listener);};
export const useWorkContextObra=()=>useSyncExternalStore(subscribe,workContextObraId,workContextObraId);

// Tela em uso: o topo mostra a obra que a tela usa de fato e some onde nenhuma
// tela o segue. Cada tela que segue o carimbo se registra:
// - follow: segue o carimbo; obraId é a obra da tela ('' = "Todas as obras") e
//   allowAll diz se a tela aceita "Todas".
// - locked: obra fixa (detalhe da obra, usuário vinculado); o topo só mostra o nome.
// - paused: segue, mas está travada agora (ação em curso); o topo mostra a obra
//   da tela sem deixar trocar.
// - passthrough: a tela lê o carimbo à sua maneira; o topo mostra o carimbo.
// - company: a tela é da empresa e não segue o carimbo; o topo só diz
//   "Empresa · todas as obras", sem escolha.
// allowedIds: obras que a tela aceita; o topo só oferece estas. archivedIds:
// obras fora da lista do topo (concluídas) que a tela ainda deixa escolher.
// Vale a última tela aberta. O detalhe da obra se registra depois das abas
// filhas (os efeitos dos filhos rodam antes) e manda nelas.
const screens=new Map();
const screenListeners=new Set();
let activeScreen=null;
function publishScreens(){
  activeScreen=[...screens.values()].at(-1)||null;
  for(const listener of screenListeners)listener();
}
const subscribeScreens=listener=>{screenListeners.add(listener);return()=>screenListeners.delete(listener);};
const readActiveScreen=()=>activeScreen;
export const useActiveWorkContextScreen=()=>useSyncExternalStore(subscribeScreens,readActiveScreen,readActiveScreen);

/** @param {{mode?:'follow'|'locked'|'paused'|'passthrough'|'company',obraId?:string,allowAll?:boolean,allowedIds?:string[]|null,archivedIds?:string[]}} [screen] */
export function useWorkContextScreen({mode='passthrough',obraId='',allowAll=true,allowedIds=null,archivedIds=[]}={}){
  const id=useId();
  const key=[mode,obraId,allowAll,allowedIds?.join('|'),archivedIds.join('|')].join('#');
  useEffect(()=>()=>{screens.delete(id);publishScreens();},[id]);
  useEffect(()=>{
    if(screens.get(id)?.key===key)return;
    // Atualizar sem reordenar: só abrir ou fechar telas muda qual manda.
    screens.set(id,{key,mode,obraId:String(obraId||''),allowAll,allowedIds,archivedIds});
    publishScreens();
  },[id,key]); // eslint-disable-line react-hooks/exhaustive-deps
}

// Para telas de domínio que não podem importar features/: quem as monta põe este
// marcador ao lado e o topo diz que a tela é da empresa (Equipes).
export function CompanyWorkScreen(){useWorkContextScreen({mode:'company'});return null;}

// Liga a obra local de uma tela ao carimbo, nos dois sentidos.
// - Telas de várias obras passam allValue (por exemplo "all"): carimbo vazio
//   é "Todas as obras" e escolher "Todas" na tela limpa o carimbo.
// - Telas de uma obra só não passam allValue: com o carimbo vazio a tela abre
//   na obra dela.
// Só a troca da obra local vai para o carimbo. A obra com que a tela abre, ou
// em que estava quando `fixed` desliga, não vai: senão abrir o Planejamento
// tiraria o Financeiro de "Todas as obras", e abrir o Financeiro em "Todas"
// apagaria o carimbo antes de a tela segui-lo.
// No detalhe de uma obra (fixed) nada muda: a obra fixa manda.
/**
 * @param {string} obraId
 * @param {(id:string)=>void} setObraId
 * fixedShows: com `fixed` que não é uma obra (pausa), o topo mostra o carimbo
 * ('carimbo', padrão) ou a obra da tela sem deixar trocar ('local').
 * archivedIds: obras fora da lista do topo (concluídas) que o topo ainda oferece
 * para esta tela, porque ela não tem outro seletor.
 * company: a tela está agora numa área da empresa (por exemplo, outra aba); o
 * topo só diz isso, e a obra local continua ligada para quando ela voltar.
 * @param {{allowedIds?:string[], archivedIds?:string[], fixed?:string, allValue?:string|null, fixedShows?:'carimbo'|'local', company?:boolean}} [options]
 */
export function useSyncedWorkObra(obraId,setObraId,{allowedIds=[],archivedIds=[],fixed='',allValue=null,fixedShows='carimbo',company=false}={}){
  const stamped=useWorkContextObra();
  const allowed=allowedIds.join('|');
  const fixedObra=Boolean(fixed)&&allowedIds.includes(fixed);
  const local=allValue!==null&&obraId===allValue?'':obraId;
  useWorkContextScreen(company?{mode:'company'}:fixedObra?{mode:'locked',obraId:fixed,allowAll:false}
    :fixed?(fixedShows==='local'?{mode:'paused',obraId:local,allowAll:allValue!==null,allowedIds,archivedIds}:{mode:'passthrough'})
    :{mode:'follow',obraId:local,allowAll:allValue!==null,allowedIds,archivedIds});
  const previous=useRef(obraId);
  useEffect(()=>{
    if(fixed||stamped===obraId)return;
    if(!stamped){if(allValue!==null&&obraId!==allValue)setObraId(allValue);return;}
    if(allowedIds.includes(stamped))setObraId(stamped);
    // Só reage à troca do carimbo; a obra local entra pela segunda via.
  },[stamped,fixed,allowed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{
    const changed=previous.current!==obraId;
    previous.current=obraId;
    if(fixed||!changed)return;
    if(allValue!==null&&obraId===allValue){setWorkContextObra('');return;}
    if(!obraId||!allowedIds.includes(obraId))return;
    setWorkContextObra(obraId);
  },[obraId,fixed,allowed]); // eslint-disable-line react-hooks/exhaustive-deps
}
