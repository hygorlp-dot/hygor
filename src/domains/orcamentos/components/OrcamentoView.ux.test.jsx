// @vitest-environment jsdom
import {act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';
import Orcamento from './OrcamentoView';

let host,root,latest,falhar,liberar,showToast,update;
const inicial=()=>({obras:[{id:'o',name:'Obra Norte'}],employees:[],attendance:{},config:{},materiais:[],budgetBaselines:[],
  orcamentos:[{id:'b',obraId:'o',nome:'Casa',fonte:'SINAPI',uf:'PE',dataBase:'2026-08',bdi:10,etapas:[{id:'s',nome:'Etapa'}],itens:[{id:'i',etapaId:'s',descricao:'Pintura',unidade:'M2',quantidade:1,precoUnit:10}]}]});
function App(){
  const [data,setData]=useState(()=>latest);
  update.mockImplementation(async fn=>{
    if(liberar)await liberar.promessa;
    if(falhar)return {ok:false,reason:'Sem conexão'};
    latest=typeof fn==='function'?fn(latest):fn;setData(latest);return {ok:true};
  });
  return <><Orcamento data={data} currentUser={{id:'u',role:'admin'}} showToast={showToast} update={update}/><ConfirmacaoHost/></>;
}
const botao=(texto,base=document.body)=>[...base.querySelectorAll('button,[role=menuitem]')].find(b=>b.textContent.trim()===texto);
const clicar=el=>act(async()=>el.click());
const escrever=(input,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,valor);input.dispatchEvent(new Event('input',{bubbles:true}));});
const montar=()=>act(async()=>root.render(<App/>));
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;sessionStorage.clear();falhar=false;liberar=null;latest=inicial();showToast=vi.fn();update=vi.fn();
  window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  vi.stubGlobal('IntersectionObserver',class {observe(){} disconnect(){} unobserve(){}});window.scrollTo=vi.fn();Element.prototype.scrollIntoView=vi.fn();
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});

it('lista vazia oferece um único Novo orçamento',async()=>{
  latest={...inicial(),orcamentos:[]};await montar();
  expect(host.textContent).toContain('Nenhum orçamento criado');
  expect([...host.querySelectorAll('button')].filter(b=>b.textContent.trim()==='Novo orçamento')).toHaveLength(1);
});

it('a linha da lista separa os dados e escreve a competência por extenso',async()=>{
  await montar();expect(host.textContent).toContain('Obra Norte · SINAPI PE · ago/26 · BDI 10,0%');
});

it('aprovar o orçamento de controle pede confirmação e só anuncia depois do servidor',async()=>{
  await montar();
  const pedir=async()=>{await clicar(host.querySelector('[aria-label="Mais ações do orçamento"]'));await clicar(botao('Aprovar para controle…'));};
  await pedir();
  expect(document.body.querySelector('[role=dialog]').textContent).toContain('Obra Norte');
  await clicar(botao('Cancelar',document.body.querySelector('[role=dialog]')));expect(update).not.toHaveBeenCalled();
  falhar=true;await pedir();await clicar(botao('Aprovar orçamento'));
  expect(showToast).toHaveBeenLastCalledWith('Sem conexão','error');expect(latest.budgetBaselines).toHaveLength(0);
  falhar=false;await pedir();await clicar(botao('Aprovar orçamento'));
  expect(latest.budgetBaselines).toHaveLength(1);expect(showToast).toHaveBeenLastCalledWith(expect.stringContaining('orçamento de controle'));
});

it('nome vazio marca o campo, e o nome na lista abre o orçamento',async()=>{
  await montar();await clicar(botao('Novo orçamento'));await clicar(botao('Criar'));
  const campo=document.body.querySelector('[role=dialog] input');
  expect(campo.getAttribute('aria-invalid')).toBe('true');expect(document.activeElement).toBe(campo);
  expect(document.body.querySelector('[role=dialog]').textContent).toContain('Informe o nome do orçamento.');expect(update).not.toHaveBeenCalled();
  await clicar(botao('Cancelar',document.body.querySelector('[role=dialog]')));
  await clicar(botao('Casa'));expect(host.textContent).toContain('Pintura');
});

it('a busca aparece com mais de oito orçamentos e ignora acentos',async()=>{
  const base=inicial();latest={...base,orcamentos:Array.from({length:9},(_,i)=>({...base.orcamentos[0],id:'b'+i,nome:i?'Casa '+i:'Galpão'}))};
  await montar();const busca=host.querySelector('input[placeholder="Nome, obra ou cliente"]');
  await escrever(busca,'galpao');
  expect(botao('Galpão')).toBeTruthy();expect(botao('Casa 1')).toBeUndefined();
  await escrever(busca,'zzz');expect(host.textContent).toContain('Nenhum orçamento corresponde à busca.');
});

it('cria o insumo em um só diálogo, valida os campos e não grava duas vezes',async()=>{
  const prompt=vi.spyOn(window,'prompt');
  await montar();await clicar(botao('Abrir'));
  await clicar([...host.querySelectorAll('button')].find(b=>/Composições próprias/.test(b.textContent)));
  const busca=[...host.querySelectorAll('input')].find(i=>/insumo/i.test(i.placeholder));
  await escrever(busca,'Tinta azul');
  await clicar([...host.querySelectorAll('button')].find(b=>b.textContent.includes('Criar insumo')));
  const dialogo=()=>document.body.querySelector('[role=dialog]');
  const [,unidade,preco]=dialogo().querySelectorAll('input');
  await escrever(unidade,'L');await escrever(preco,'abc');
  await clicar(botao('Criar insumo',dialogo()));
  expect(dialogo().textContent).toContain('Informe um preço válido');expect(update).not.toHaveBeenCalled();
  await escrever(preco,'1.250,50');
  falhar=true;await clicar(botao('Criar insumo',dialogo()));
  expect(dialogo().textContent).toContain('Sem conexão');expect(preco.value).toBe('1.250,50');
  falhar=false;update.mockClear();
  liberar={};liberar.promessa=new Promise(r=>{liberar.soltar=r;});
  const salvar=dialogo().querySelectorAll('button');const criar=[...salvar].find(b=>b.textContent.includes('Criar insumo'));
  await clicar(criar);await clicar(criar);expect(update).toHaveBeenCalledTimes(1);
  await act(async()=>liberar.soltar());
  expect(latest.materiais).toHaveLength(1);expect(latest.materiais[0]).toMatchObject({descricao:'TINTA AZUL',unidade:'l',precoMedio:1250.5});
  expect(dialogo()).toBeNull();expect(prompt).not.toHaveBeenCalled();
});
