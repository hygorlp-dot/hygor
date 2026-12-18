import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Cadastros} from './Cadastros.jsx';
import {OPERATIONAL_COMMAND} from '../../domains/sync/operational-commands';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.restoreAllMocks();});

const data={
  unidades:[{id:'u1',sigla:'sc',nome:'Saco'},{id:'u2',sigla:'m3',nome:'Metro cúbico'}],
  materiais:[{id:'m1',descricao:'Cimento',unidade:'sc'},{id:'m2',descricao:'Cal',unidade:'sc'}],
  composicoes:[],fornecedores:[],terceirizados:[],fases:[],
};
const botao=texto=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(texto));

it('unidade em uso não é excluída e o aviso diz quantos itens a usam',async()=>{
  const showToast=vi.fn(),dispatchCommand=vi.fn(),update=vi.fn();
  const confirmar=vi.spyOn(window,'confirm').mockReturnValue(true);
  await act(async()=>root.render(<Cadastros data={data} update={update} showToast={showToast} onTab={()=>{}} currentUser={{id:'a',role:'admin'}} dispatchCommand={dispatchCommand}/>));
  expect(container.textContent).toContain('Unidades de medida');
  await act(async()=>botao('Unidades de medida').click());
  expect(container.textContent).toContain('Saco');
  const menu=document.querySelector('summary[aria-label="Mais ações de sc"]').parentElement;
  menu.open=true;
  await act(async()=>[...menu.querySelectorAll('button')].find(b=>b.textContent.includes('Excluir cadastro')).click());
  expect(showToast).toHaveBeenCalledWith('"sc" está em uso por 2 itens. Troque-os antes.','error');
  expect(confirmar).not.toHaveBeenCalled();
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

const digitar=async(campo,valor)=>{
  const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;
  await act(async()=>{setter.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
};
const campoPorRotulo=texto=>{
  const rotulo=[...document.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith(texto));
  return rotulo?.htmlFor?document.getElementById(rotulo.htmlFor):rotulo?.querySelector('input');
};

it('novo fornecedor vai ao servidor como SUPPLIER_SAVED com a versão vigente',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true})),showToast=vi.fn();
  await act(async()=>root.render(<Cadastros data={data} update={vi.fn()} showToast={showToast} onTab={()=>{}} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand}/>));
  await act(async()=>botao('Fornecedores').click());
  await act(async()=>botao('Novo fornecedor').click());
  await digitar(campoPorRotulo('Nome'),'Areia Boa');
  await act(async()=>botao('Salvar').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  const comando=dispatchCommand.mock.calls[0][0]({fornecedores:[]});
  expect(comando.type).toBe(OPERATIONAL_COMMAND.SUPPLIER_SAVED);
  expect(comando).toMatchObject({expectedVersion:0,actorId:'a'});
  expect(showToast).toHaveBeenCalledWith('Fornecedor cadastrado e confirmado pelo servidor.');
});

it('novo insumo vai ao servidor como MATERIAL_SAVED com a versão vigente',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true})),showToast=vi.fn();
  await act(async()=>root.render(<Cadastros data={data} update={vi.fn()} showToast={showToast} onTab={()=>{}} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand}/>));
  await act(async()=>botao('Insumos').click());
  await act(async()=>botao('Novo insumo').click());
  await digitar(campoPorRotulo('Descrição'),'Brita 1');
  await act(async()=>botao('Salvar').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  const comando=dispatchCommand.mock.calls[0][0]({materiais:[]});
  expect(comando.type).toBe(OPERATIONAL_COMMAND.MATERIAL_SAVED);
  expect(comando).toMatchObject({expectedVersion:0,actorId:'a'});
  expect(showToast).toHaveBeenCalledWith('Insumo cadastrado e confirmado pelo servidor.');
});
