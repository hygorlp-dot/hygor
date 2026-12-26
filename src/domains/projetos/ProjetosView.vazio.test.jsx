// @vitest-environment jsdom
import {act,useState} from 'react';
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

it('prazo vencido só acusa atraso no projeto em andamento',async()=>{
  const base={sessions:[],links:[],deadline:'2020-01-10'};
  await montar({obras:[],engineeringProjects:[{...base,id:'p1',name:'Ponte',status:'ativo',stage:'Levantamento',plannedHours:1200.5},{...base,id:'p2',name:'Muro',status:'concluido',stage:'Concluído'}]});
  const atrasos=[...host.querySelectorAll('.engineering-blocked')].map(e=>e.textContent);
  expect(atrasos).toEqual(['Atrasado · 10/01/2020']);
  expect(host.textContent).toContain('/ 1.200,5 h');
});

it('projeto concluído explica por que não aceita nova atividade',async()=>{
  await montar({obras:[],usuarios:[],engineeringProjects:[{id:'p1',version:1,name:'Ponte',status:'concluido',sessions:[],links:[],tasks:[],revisions:[],history:[]}]});
  await act(async()=>botao('Ponte').click());
  const nova=botao('Nova atividade');
  expect(nova.getAttribute('aria-disabled')).toBe('true');
  expect(nova.disabled).toBe(false);
  await act(async()=>nova.click());
  expect(document.body.textContent).toContain('Mude a situação em Editar projeto');
  expect(host.querySelector('form[aria-label="Nova atividade"]')).toBeNull();
});

const base={status:'ativo',version:1,sessions:[],links:[],tasks:[],revisions:[],history:[]};
const trocar=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('change',{bubbles:true}));});
const campo=rotulo=>[...host.querySelectorAll('label')].find(l=>l.textContent.startsWith(rotulo)).control;

it('mover no quadro falha com Tentar de novo e, depois de movido, dá para desfazer',async()=>{
  let ok=false;const comandos=[];
  let sincronizar;
  function App(){
    const [projects,setProjects]=useState([{...base,id:'p1',name:'Ponte',stage:'Levantamento'}]);
    sincronizar=stage=>setProjects(lista=>lista.map(p=>({...p,stage})));
    const enviar=async comando=>{comandos.push(comando);if(!ok)return {ok:false,reason:'Sem conexão'};
      setProjects(lista=>lista.map(p=>({...p,stage:comando.payload.stage??comando.payload.column,version:p.version+1})));return {ok:true};};
    return <ProjetosView data={{obras:[],usuarios:[],engineeringProjects:projects}} currentUser={{id:'u1',nome:'Admin',role:'admin'}} dispatchCommand={enviar} showToast={vi.fn()} onRefresh={vi.fn()}/>;
  }
  await act(async()=>root.render(<App/>));
  const mover=()=>campo('Mover para');
  const origem=mover().value,destino=[...mover().options].find(o=>o.value!==origem).value;
  await trocar(mover(),destino);
  expect(host.querySelector('[role=alert]').textContent).toContain('Sem conexão');expect(mover().value).toBe(origem);
  ok=true;await act(async()=>botao('Tentar de novo').click());
  expect(mover().value).toBe(destino);expect(comandos[1].idempotencyKey).toBe(comandos[0].idempotencyKey);
  const outro=[...mover().options].find(o=>![origem,destino].includes(o.value)).value;
  await trocar(mover(),outro);expect(mover().value).toBe(outro);
  // Outra pessoa moveu o cartão depois: Desfazer some até ele voltar ao lugar que o aviso descreve.
  await act(async()=>sincronizar(origem));expect(botao('Desfazer')).toBeUndefined();
  await act(async()=>sincronizar(outro));
  await act(async()=>botao('Desfazer').click());
  expect(mover().value).toBe(destino);expect(botao('Desfazer')).toBeUndefined();
  expect(comandos.at(-1).expectedVersion).toBe(3);
});

it('a lista ordena por prazo e por nome',async()=>{
  await montar({obras:[],usuarios:[],engineeringProjects:[{...base,id:'a',name:'Muro',deadline:'2099-05-01'},{...base,id:'b',name:'Ponte',deadline:'2099-01-01'},{...base,id:'c',name:'Casa'}]});
  await trocar(campo('Visualização da carteira'),'list');
  const nomes=()=>[...host.querySelectorAll('.engineering-project-name button')].map(b=>b.textContent.trim());
  await trocar(campo('Ordenar por'),'deadline');expect(nomes()).toEqual(['Ponte','Muro','Casa']);
  await trocar(campo('Ordenar por'),'name');expect(nomes()).toEqual(['Casa','Muro','Ponte']);
});

it('falha ao salvar o formulário oferece Tentar de novo com a mesma chave e o texto da tela',async()=>{
  let ok=false;const comandos=[];
  const enviar=async comando=>{comandos.push(comando);return ok?{ok:true}:{ok:false,reason:'Sem conexão'};};
  await act(async()=>root.render(<ProjetosView data={{obras:[],usuarios:[{id:'u1',nome:'Admin'}],engineeringProjects:[]}} currentUser={{id:'u1',nome:'Admin',role:'admin'}} dispatchCommand={enviar} showToast={vi.fn()} onRefresh={vi.fn()}/>));
  await act(async()=>botao('Novo projeto').click());
  const nome=host.querySelector('form input');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(nome,'Reforma');nome.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>host.querySelector('form').requestSubmit());
  expect(host.querySelector('[role=alert]').textContent).toContain('Sem conexão');
  ok=true;await act(async()=>botao('Tentar de novo').click());
  expect(comandos).toHaveLength(2);expect(comandos[1].idempotencyKey).toBe(comandos[0].idempotencyKey);
  expect(comandos[1].payload.project.name).toBe('Reforma');expect(host.querySelector('form')).toBeNull();
});

// Servidor de mentira que recusa versão antiga, como o reducer real.
const comServidor=async(inicial)=>{
  const servidor={projeto:inicial},comandos=[];
  let publicar;
  function App(){
    const [projeto,setProjeto]=useState(inicial);publicar=setProjeto;
    const enviar=async pedido=>{
      const comando=typeof pedido==='function'?pedido({engineeringProjects:[servidor.projeto]}):pedido;comandos.push(comando);
      if(comando.expectedVersion!==servidor.projeto.version)return {ok:false,reason:'O projeto foi alterado. Atualize a tela antes de salvar novamente.'};
      const {stage,project}=comando.payload;
      servidor.projeto={...servidor.projeto,...(stage?{stage}:{}),...project,version:servidor.projeto.version+1};publicar(servidor.projeto);return {ok:true};
    };
    return <ProjetosView data={{obras:[],usuarios:[{id:'u1',nome:'Admin'}],engineeringProjects:[projeto]}} currentUser={{id:'u1',nome:'Admin',role:'admin'}} dispatchCommand={enviar} showToast={vi.fn()} onRefresh={async()=>publicar(servidor.projeto)}/>;
  }
  await act(async()=>root.render(<App/>));
  return {servidor,comandos};
};

it('conflito de versão: Tentar de novo usa a versão atual quando o cartão não mudou de lugar',async()=>{
  const {servidor,comandos}=await comServidor({...base,id:'p1',name:'Ponte',stage:'Levantamento'});
  servidor.projeto={...servidor.projeto,client:'Prefeitura',version:4};
  await trocar(campo('Mover para'),'Executivo');
  await act(async()=>botao('Tentar de novo').click());
  expect(comandos.map(c=>c.expectedVersion)).toEqual([1,4]);
  expect(servidor.projeto).toMatchObject({stage:'Executivo',client:'Prefeitura',version:5});
  expect(host.querySelector('[role=alert]')).toBeNull();
});

it('conflito de versão: se outra pessoa moveu o mesmo cartão, nada é gravado e a tela pede para conferir',async()=>{
  const {servidor,comandos}=await comServidor({...base,id:'p1',name:'Ponte',stage:'Levantamento'});
  servidor.projeto={...servidor.projeto,stage:'Anteprojeto',version:2};
  await trocar(campo('Mover para'),'Executivo');
  await act(async()=>botao('Tentar de novo').click());
  expect(comandos).toHaveLength(1);
  expect(host.querySelector('[role=alert]').textContent).toContain('Outra pessoa alterou este item e nada foi gravado');
  expect(botao('Tentar de novo')).toBeUndefined();expect(servidor.projeto.stage).toBe('Anteprojeto');
});

it.each([['stage','Anteprojeto'],['name','Ponte nova']])('conflito no formulário: mudança de %s por outra pessoa',async(chave,valor)=>{
  const {servidor}=await comServidor({...base,id:'p1',name:'Ponte',client:'',responsibleId:'u1',discipline:'Arquitetura',stage:'Levantamento'});
  await act(async()=>botao('Ponte').click());await act(async()=>botao('Editar projeto').click());
  servidor.projeto={...servidor.projeto,[chave]:valor,version:7};
  await act(async()=>host.querySelector('form').requestSubmit());
  await act(async()=>botao('Tentar de novo').click());
  expect(host.querySelector('[role=alert]').textContent).toContain('cancele e abra de novo');
  expect(host.querySelector('form')).toBeTruthy();expect(servidor.projeto).toMatchObject({[chave]:valor,version:7});
});

it('conflito no formulário: mudança em outra parte do projeto não impede salvar o cadastro',async()=>{
  const {servidor}=await comServidor({...base,id:'p1',name:'Ponte',client:'',responsibleId:'u1',discipline:'Arquitetura',stage:'Levantamento'});
  await act(async()=>botao('Ponte').click());await act(async()=>botao('Editar projeto').click());
  servidor.projeto={...servidor.projeto,version:7};
  await act(async()=>host.querySelector('form').requestSubmit());
  await act(async()=>botao('Tentar de novo').click());
  expect(host.querySelector('form')).toBeNull();expect(servidor.projeto.version).toBe(8);
});
