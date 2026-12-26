import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {temAreaLivreParaMarca,useWatermarkSpace} from './use-watermark-space.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let host,root;
beforeEach(()=>{
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
  vi.stubGlobal('ResizeObserver',class{observe(){}disconnect(){}});
  vi.stubGlobal('requestAnimationFrame',cb=>{cb();return 1;});
  vi.stubGlobal('cancelAnimationFrame',()=>{});
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.unstubAllGlobals();vi.restoreAllMocks();});

it('só há área livre quando o conteúdo termina acima do emblema e a página não rola',()=>{
  const base={alturaJanela:1000,alturaMarca:220,folga:24,rola:false};
  expect(temAreaLivreParaMarca({...base,conteudoFim:400})).toBe(true);
  // 1000 - 220 - 24 = 756: o conteúdo mais a folga precisa caber até aí.
  expect(temAreaLivreParaMarca({...base,conteudoFim:732})).toBe(true);
  expect(temAreaLivreParaMarca({...base,conteudoFim:733})).toBe(false);
  expect(temAreaLivreParaMarca({...base,conteudoFim:100,rola:true})).toBe(false);
  // Celular: o CSS tira o emblema (altura 0) e nada é marcado como livre.
  expect(temAreaLivreParaMarca({...base,conteudoFim:100,alturaMarca:0})).toBe(false);
});

function Tela({fim}){
  useWatermarkSpace('main-teste',fim);
  return <main id="main-teste"><section data-fim={fim}>conteúdo</section></main>;
}

it('marca a área de trabalho como livre ou ocupada conforme o fim do conteúdo',async()=>{
  const original=window.getComputedStyle;
  vi.spyOn(window,'getComputedStyle').mockImplementation((el,pseudo)=>pseudo==='::after'?{height:'220px',bottom:'24px'}:original(el));
  vi.spyOn(Element.prototype,'getBoundingClientRect').mockImplementation(function(){
    const fim=Number(this.dataset?.fim||0);
    return {top:0,bottom:fim,left:0,right:0,width:0,height:fim};
  });
  Object.defineProperty(window,'innerHeight',{value:1000,configurable:true});
  await act(async()=>root.render(<Tela fim={400}/>));
  expect(host.querySelector('main').dataset.watermark).toBe('livre');
  await act(async()=>root.render(<Tela fim={900}/>));
  expect(host.querySelector('main').dataset.watermark).toBe('ocupada');
});
