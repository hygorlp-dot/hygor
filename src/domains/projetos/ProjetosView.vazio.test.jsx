// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import ProjetosView from './ProjetosView.jsx';

let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});
const montar=data=>act(async()=>root.render(<ProjetosView data={data} currentUser={{id:'u1',nome:'Admin',role:'admin'}} dispatchCommand={vi.fn()} showToast={vi.fn()} onRefresh={vi.fn()}/>));

it('sem projetos, a tela não mostra cinco filtros sobre o vazio',async()=>{
  await montar({obras:[],engineeringProjects:[]});
  expect(host.textContent).toContain('Seu primeiro projeto começa aqui');
  expect(host.querySelector('[aria-label="Filtros dos projetos"]')).toBeNull();
});

it('com projetos, os filtros voltam e a visualização usa palavras da empresa',async()=>{
  await montar({obras:[],engineeringProjects:[{id:'p1',name:'Projeto da ponte',status:'ativo',sessions:[],links:[]}]});
  const filtros=host.querySelector('[aria-label="Filtros dos projetos"]');
  expect(filtros).not.toBeNull();
  expect(filtros.textContent).toContain('Quadro por etapa');
});
