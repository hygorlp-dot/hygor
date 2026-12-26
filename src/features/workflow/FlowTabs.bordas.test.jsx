// Crítica de 25/12/2026: abas da Folha cortadas ("Prontu…") em 1440 px sem sinal de rolagem.
// A faixa marca os lados com abas escondidas, e o CSS esmaece a borda.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {FlowTabs} from './WorkflowNavigation.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('a faixa de abas marca o fim escondido e, ao rolar, também o início',()=>{
  act(()=>root.render(<FlowTabs label="Áreas da folha" active="a" onChange={vi.fn()} steps={[{id:'a',label:'Folha da quinzena'},{id:'b',label:'Prontuário documental'}]}/>));
  const faixa=container.querySelector('nav[aria-label="Áreas da folha"]');
  Object.defineProperty(faixa,'clientWidth',{configurable:true,value:300});
  Object.defineProperty(faixa,'scrollWidth',{configurable:true,value:900});
  faixa.scrollLeft=0;
  act(()=>faixa.dispatchEvent(new Event('scroll')));
  expect(faixa.hasAttribute('data-more-end')).toBe(true);
  expect(faixa.hasAttribute('data-more-start')).toBe(false);
  faixa.scrollLeft=600;
  act(()=>faixa.dispatchEvent(new Event('scroll')));
  expect(faixa.hasAttribute('data-more-start')).toBe(true);
  expect(faixa.hasAttribute('data-more-end')).toBe(false);
});

it('a faixa observa cada aba e reavalia as bordas quando os itens mudam',()=>{
  const observados=[];const original=globalThis.ResizeObserver;
  globalThis.ResizeObserver=class{constructor(cb){this.cb=cb;}observe(el){observados.push(el);}disconnect(){}};
  try{
    const passos=[{id:'a',label:'Folha da quinzena'}];
    act(()=>root.render(<FlowTabs label="Áreas" active="a" onChange={vi.fn()} steps={passos}/>));
    const faixa=container.querySelector('nav[aria-label="Áreas"]');
    expect(observados).toContain(faixa);
    expect(observados).toContain(faixa.children[0]);
    Object.defineProperty(faixa,'clientWidth',{configurable:true,value:300});
    Object.defineProperty(faixa,'scrollWidth',{configurable:true,value:900});
    act(()=>root.render(<FlowTabs label="Áreas" active="a" onChange={vi.fn()} steps={[...passos,{id:'b',label:'Prontuário documental'}]}/>));
    expect(faixa.hasAttribute('data-more-end')).toBe(true);
    expect(observados).toContain(faixa.children[1]);
  }finally{globalThis.ResizeObserver=original;}
});
