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
  await montar();const textos=[...host.querySelectorAll('p')].map(p=>p.textContent.trim());
  expect(textos).toContain('Obra Norte');expect(textos.some(t=>t.startsWith('SINAPI PE · ago/26 · BDI 10,0%'))).toBe(true);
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

it('o cartão aprovado cria a revisão, preserva a versão aprovada e só avança com a confirmação',async()=>{
  const base=inicial();latest={...base,orcamentos:[{...base.orcamentos[0],versionStatus:'aprovado',versionNumber:1}]};
  await montar();
  const criar=()=>clicar(botao('Criar revisão'));
  falhar=true;await criar();
  expect(showToast).toHaveBeenLastCalledWith('Sem conexão','error');expect(latest.orcamentos).toHaveLength(1);expect(botao('Casa')).toBeTruthy();
  falhar=false;await criar();
  expect(latest.orcamentos.map(o=>[o.versionNumber,o.versionStatus])).toEqual([[1,'aprovado'],[2,'rascunho']]);
  expect(showToast).toHaveBeenLastCalledWith(expect.stringContaining('Revisão V2 criada'));expect(host.textContent).toContain('Versão 2 · Rascunho');
});

it('Ordenar por reorganiza a lista por nome e por valor',async()=>{
  const base=inicial(),um=(id,nome,precoUnit)=>({...base.orcamentos[0],id,nome,itens:base.orcamentos[0].itens.map(item=>({...item,precoUnit}))});
  latest={...base,orcamentos:[um('b1','Bloco',10),um('b2','Anexo',5),um('b3','Casa',90)]};
  // Até oito, a lista cabe na tela: a ordenação e a busca só aparecem depois disso.
  const poucos=latest;await montar();expect(host.textContent).not.toContain('Ordenar por');
  latest={...poucos,orcamentos:[...poucos.orcamentos,...Array.from({length:6},(_,i)=>um('x'+i,'Zona '+i,1))]};
  await act(async()=>root.render(<App key="muitos"/>));
  const nomes=()=>[...host.querySelectorAll('.budget-list-group button')].map(b=>b.textContent.trim()).filter(t=>['Bloco','Anexo','Casa'].includes(t));
  const ordenar=valor=>act(async()=>{const campo=host.querySelector('select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(nomes()).toEqual(['Bloco','Anexo','Casa']);
  await ordenar('nome');expect(nomes()).toEqual(['Anexo','Bloco','Casa']);
  await ordenar('valor');expect(nomes()).toEqual(['Casa','Bloco','Anexo']);
});

it('remover um item oferece Desfazer na tela, e a falha não anuncia remoção',async()=>{
  await montar();await clicar(botao('Abrir'));
  const itens=()=>latest.orcamentos[0].itens.filter(i=>!i.excluidoEm&&i.status!=='cancelado').length;
  const remover=async()=>{
    const direto=()=>[...document.body.querySelectorAll('button,[role=menuitem]')].find(b=>/^(Remover|Excluir) item/.test(b.getAttribute('aria-label')||b.textContent.trim()));
    if(!direto())await clicar(host.querySelector('[aria-label^="Mais ações do item"]'));
    await clicar(direto());
  };
  falhar=true;await remover();
  expect(host.querySelector('.budget-undo')).toBeNull();expect(itens()).toBe(1);
  falhar=false;await remover();
  expect(itens()).toBe(0);const faixa=host.querySelector('.budget-undo');expect(faixa.textContent).toContain('Pintura');
  await clicar(botao('Desfazer',faixa));
  expect(itens()).toBe(1);expect(host.querySelector('.budget-undo')).toBeNull();
});

it('uma ferramenta abre o painel direto, sem outro nível para expandir',async()=>{
  await montar();await clicar(botao('Abrir'));
  await clicar(botao('Ferramentas do orçamento'));
  for(const nome of ['PDF','Excel padrão'])expect(botao(nome).closest('details')).toBeNull();
});

const dialogo=()=>document.body.querySelector('[role=dialog]');
it('criar só anuncia e abre depois do servidor; a falha mantém a janela e repetir não duplica',async()=>{
  await montar();await clicar(botao('Novo orçamento'));
  await escrever(dialogo().querySelector('input'),'Galpão');
  falhar=true;await clicar(botao('Criar'));
  expect(dialogo().querySelector('input').value).toBe('Galpão');expect(showToast).toHaveBeenLastCalledWith('Sem conexão','error');
  const primeiro=update.mock.calls[0][0](latest).orcamentos.at(-1).id;
  falhar=false;liberar={};liberar.promessa=new Promise(r=>{liberar.soltar=r;});
  await clicar(botao('Criar'));
  expect(showToast).not.toHaveBeenCalledWith(expect.stringContaining('Orçamento criado'));
  // A primeira tentativa ficou na fila e chegou antes: a segunda troca, não soma.
  latest={...latest,orcamentos:[...latest.orcamentos,{id:primeiro,nome:'Galpão',etapas:[],itens:[]}]};
  await act(async()=>liberar.soltar());
  expect(showToast).toHaveBeenLastCalledWith('Orçamento criado com as 16 etapas padrão.');
  expect(latest.orcamentos.filter(o=>o.nome==='Galpão')).toHaveLength(1);expect(latest.orcamentos.at(-1).etapas).toHaveLength(16);
  expect(dialogo()).toBeNull();
});

it('Dados do orçamento: nome vazio marca o campo e a falha não anuncia nem fecha',async()=>{
  await montar();await clicar(botao('Abrir'));await clicar(botao('Dados'));
  await escrever(dialogo().querySelector('input'),'');await clicar(botao('Salvar dados'));
  expect(dialogo().querySelector('input').getAttribute('aria-invalid')).toBe('true');expect(update).not.toHaveBeenCalled();
  await escrever(dialogo().querySelector('input'),'Casa nova');
  falhar=true;await clicar(botao('Salvar dados'));
  expect(showToast).toHaveBeenLastCalledWith('Sem conexão','error');expect(dialogo().querySelector('input').value).toBe('Casa nova');
  falhar=false;await clicar(botao('Salvar dados'));
  expect(latest.orcamentos[0].nome).toBe('Casa nova');expect(dialogo()).toBeNull();
  expect(showToast).toHaveBeenLastCalledWith('Dados do orçamento atualizados.');
});
