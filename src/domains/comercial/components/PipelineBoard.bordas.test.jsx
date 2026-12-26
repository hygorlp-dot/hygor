import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,it,vi} from 'vitest';
import {PipelineBoard} from './PipelineBoard.jsx';

let host,root;
afterEach(()=>{act(()=>root?.unmount());host?.remove();root=null;});
const render=ui=>{host=document.createElement('div');document.body.append(host);root=createRoot(host);act(()=>root.render(ui));return host;};
const lead={id:'a',nome:'Cliente Exemplo',etapa:'novo',probabilidade:10,responsavelId:'u',etapaDesde:new Date().toISOString()};

it('etapas vazias vizinhas ficam numa faixa própria, na ordem da jornada e com o nome legível',()=>{
 const el=render(<PipelineBoard leads={[lead]} onOpen={vi.fn()} onMove={vi.fn()}/>);
 const captura=el.querySelector('#pipeline-fase-captura').closest('section');
 const faixa=captura.querySelector('.pipeline-board__empty[role=group]');
 expect(faixa).toBeTruthy();
 // A etapa com o lead fica fora da faixa; as vazias entram, todas como destino de soltar.
 expect(faixa.querySelector('h3').textContent).toBe('Primeiro contato');
 expect([...faixa.children].every(c=>c.matches('.pipeline-board__column[data-empty]'))).toBe(true);
 expect(faixa.getAttribute('aria-label')).toBe('Etapas sem oportunidade');
 // Ordem da jornada preservada em toda a fase.
 const ordem=[...captura.querySelectorAll('h3')].map(h=>h.textContent);
 expect(ordem[0]).toBe('Novo lead');
 // Fase sem nenhuma oportunidade vira uma única faixa.
 const cliente=el.querySelector('#pipeline-fase-ganho').closest('section');
 expect(cliente.querySelectorAll('.pipeline-board__empty')).toHaveLength(1);
});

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
