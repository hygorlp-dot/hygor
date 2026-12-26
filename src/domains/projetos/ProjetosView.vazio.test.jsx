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
  expect([...host.querySelectorAll('button')].map(b=>b.textContent.trim())).toEqual(['Novo projeto']);
});

it('com projetos, os filtros voltam e a visualização usa palavras da empresa',async()=>{
  await montar({obras:[],engineeringProjects:[{id:'p1',name:'Projeto da ponte',status:'ativo',sessions:[],links:[]}]});
  const filtros=host.querySelector('[aria-label="Filtros dos projetos"]');
  expect(filtros).not.toBeNull();
  expect(filtros.textContent).toContain('Quadro por etapa');
});

const botao=nome=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);
it('voltar à lista com formulário preenchido pergunta antes; Cancelar sai direto',async()=>{
  const pergunta=vi.spyOn(window,'confirm').mockReturnValue(false);
  const projeto={id:'p1',version:1,name:'Projeto da ponte',status:'ativo',sessions:[],links:[],tasks:[],revisions:[],history:[]};
  await montar({obras:[],usuarios:[],engineeringProjects:[projeto]});
  await act(async()=>botao('Novo projeto').click());
  const nome=host.querySelector('form input');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(nome,'Reforma');nome.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>botao('Novo projeto').click());
  expect(pergunta).toHaveBeenCalledTimes(1);
  expect(host.querySelector('form input').value).toBe('Reforma');
  await act(async()=>botao('Cancelar').click());
  expect(pergunta).toHaveBeenCalledTimes(1);
  expect(host.querySelector('form')).toBeNull();
  pergunta.mockRestore();
});

it('filtro sem resultado oferece Limpar filtros',async()=>{
  await montar({obras:[],engineeringProjects:[{id:'p1',name:'Projeto da ponte',status:'ativo',sessions:[],links:[]}]});
  const busca=[...host.querySelectorAll('label')].find(l=>l.textContent.startsWith('Buscar projetos')).control;
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(busca,'xyz');busca.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>botao('Limpar filtros').click());
  expect(host.textContent).not.toContain('Nenhum projeto com estes filtros');
  expect(host.textContent).toContain('1 projeto ·');
});
