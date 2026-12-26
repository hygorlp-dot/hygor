import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,it,vi} from 'vitest';
import {PipelineBoard} from './PipelineBoard.jsx';

let host,root;
afterEach(()=>{act(()=>root?.unmount());host?.remove();root=null;});
const render=ui=>{host=document.createElement('div');document.body.append(host);root=createRoot(host);act(()=>root.render(ui));return host;};
const lead={id:'a',nome:'Cliente Exemplo',etapa:'novo',probabilidade:10,responsavelId:'u',etapaDesde:new Date().toISOString()};

it('marca as bordas com fase escondida conforme a rolagem do quadro',()=>{
 const el=render(<PipelineBoard leads={[lead]} onOpen={vi.fn()} onMove={vi.fn()}/>);
 const quadro=el.querySelector('[role=region][aria-label="Quadro do Pipeline por fase e etapa"]');
 expect(quadro.classList.contains('mrc-scroll-edges')).toBe(true);
 Object.defineProperty(quadro,'clientWidth',{configurable:true,value:1000});
 Object.defineProperty(quadro,'scrollWidth',{configurable:true,value:2400});
 quadro.scrollLeft=0;act(()=>quadro.dispatchEvent(new Event('scroll')));
 expect(quadro.hasAttribute('data-more-end')).toBe(true);
 expect(quadro.hasAttribute('data-more-start')).toBe(false);
 quadro.scrollLeft=1400;act(()=>quadro.dispatchEvent(new Event('scroll')));
 expect(quadro.hasAttribute('data-more-start')).toBe(true);
 expect(quadro.hasAttribute('data-more-end')).toBe(false);
 // Continua focável para rolar pelo teclado.
 expect(quadro.tabIndex).toBe(0);
});
