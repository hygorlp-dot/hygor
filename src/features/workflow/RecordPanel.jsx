import {useEffect,useRef} from 'react';
import {Modal} from '../../legacy/ui.jsx';
import {HelpButton} from '../help/HelpButton.jsx';
import {useHelpTopic} from '../help/HelpContext.jsx';
import {useWorkflow} from './WorkflowNavigation.jsx';
import './record-panel.css';

// Consulta e formulários curtos compartilham a pilha de foco do app.
export function RecordPanel({title,pageId,recordKey,positionKey,openerLabel,onClose,children}){
 const {views}=useWorkflow();
 const content=useRef(null);
 const savedPosition=useRef(positionKey?views?.get(JSON.stringify(['recordPanel',positionKey])):null);
 useEffect(()=>{
  if(!positionKey||!views)return;
  const body=content.current?.closest('.arcd-dialog__body');if(!body)return;
  const address=JSON.stringify(['recordPanel',positionKey]);
  const frame=requestAnimationFrame(()=>{
   const saved=savedPosition.current;if(!saved)return;
   body.scrollTop=saved.top;
   [...body.querySelectorAll('[aria-label]')].find(node=>node.getAttribute('aria-label')===saved.focusLabel)?.focus({preventScroll:true});
  });
  // Salve no evento, antes da navegação remover o nó e mudar o foco.
  const save=()=>views.set(address,{top:body.scrollTop,focusLabel:body.contains(document.activeElement)?document.activeElement?.getAttribute('aria-label'):views.get(address)?.focusLabel});
  body.addEventListener('scroll',save,{passive:true});body.addEventListener('focusin',save);
  return()=>{cancelAnimationFrame(frame);if(body.isConnected)save();body.removeEventListener('scroll',save);body.removeEventListener('focusin',save);};
 },[positionKey,views]);
 useHelpTopic(pageId,`${pageId}_ficha`,10);
 const origin=useRef(null);
 useEffect(()=>{
  const explicitOpener=openerLabel&&[...document.querySelectorAll('button[aria-label]')].find(node=>node.getAttribute('aria-label')===openerLabel);
  const opener=explicitOpener||[...document.querySelectorAll('[data-record]')].find(node=>node.dataset.record===recordKey)?.querySelector('.mrc-record-action')||document.activeElement;
  origin.current={opener,positions:[...document.querySelectorAll('main,[role="region"],html,body')].map(node=>({node,top:node.scrollTop,left:node.scrollLeft}))};
  const frame=requestAnimationFrame(()=>{origin.current.positions=origin.current.positions.map(pos=>({...pos,top:pos.node.scrollTop,left:pos.node.scrollLeft}));});
  return()=>{cancelAnimationFrame(frame);const saved=origin.current;requestAnimationFrame(()=>{if(!saved.opener?.isConnected)return;for(const {node,top,left} of saved.positions)if(node.isConnected){node.scrollTop=top;node.scrollLeft=left;}if(saved.opener?.isConnected)saved.opener.focus({preventScroll:true});});};
 },[]);
 return <Modal title={title} onClose={onClose} panelClass="mrc-record-panel">
  <div className="mrc-record-panel__tools"><HelpButton pageId={pageId} allowedTabs={[pageId]}/></div>
  <div ref={content} className="mrc-record-panel__content">{children}</div>
 </Modal>;
}
