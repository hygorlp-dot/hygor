import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MedicaoEvolucao} from './MedicaoEvolucao.jsx';
import {WorkflowContext} from '../../../features/workflow/WorkflowNavigation.jsx';

let root,container;
const boletim=(numero,extra={})=>({id:`b${numero}`,obraId:'o',numero,data:`2026-11-0${numero}`,itens:[],avancoFisico:numero*10,version:1,...extra});
const base=(medicoesObra=[])=>({obras:[{id:'o',name:'Obra A'}],planos:[{obraId:'o',tarefas:[{id:'t',nome:'Alvenaria',progresso:25}]}],medicoesObra,medicoes:[]});
beforeEach(()=>vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
afterEach(()=>{act(()=>root?.unmount());container?.remove();root=null;vi.unstubAllGlobals();vi.restoreAllMocks();});
const mount=(data,dispatchCommand,update=vi.fn())=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicaoEvolucao data={data} obraIdFixo="o" update={update} showToast={vi.fn()} currentUser={{id:'u',nome:'Ana',role:'admin'}} dispatchCommand={dispatchCommand}/>));
};
const noDialogo=texto=>botoes(texto).filter(b=>b.closest('[role=dialog]'));
const botoes=texto=>[...document.body.querySelectorAll('button')].filter(b=>b.textContent.trim()===texto);

it('clique duplo em Confirmar boletim envia uma vez, e repetir depois da falha usa o mesmo id',async()=>{
  let responder;const dispatch=vi.fn(()=>new Promise(resolve=>{responder=resolve;}));
  mount(base(),dispatch);
  act(()=>botoes('Confirmar boletim')[0].click());
  const confirmar=noDialogo('Confirmar boletim')[0];
  await act(async()=>{confirmar.click();confirmar.click();});
  expect(dispatch).toHaveBeenCalledTimes(1);
  await act(async()=>responder({ok:false,reason:'Sem resposta'}));
  await act(async()=>noDialogo('Confirmar boletim')[0].click());
  expect(dispatch).toHaveBeenCalledTimes(2);
  const ids=dispatch.mock.calls.map(([command])=>command.payload.measurement.id);
  expect(ids[0]).toBeTruthy();expect(ids[1]).toBe(ids[0]);
  const chaves=dispatch.mock.calls.map(([command])=>command.idempotencyKey);expect(chaves[1]).toBe(chaves[0]);
  await act(async()=>responder({ok:true}));
  expect(noDialogo('Confirmar boletim')).toHaveLength(0);
});
it('percentual apagado avisa que mantém o do boletim anterior e a ação principal fica no cabeçalho',async()=>{
  mount(base([boletim(1,{status:'aprovada',itens:[{tarefaId:'t',nome:'Alvenaria',pctConfirmado:40,pctDiario:40}]})]),vi.fn());
  expect(botoes('Confirmar boletim')[0].closest('header')).not.toBeNull();
  expect(container.textContent).toContain('Origem: Planejamento');
  act(()=>botoes('Confirmar boletim')[0].click());
  const campo=document.body.querySelector('[role=dialog] input[inputmode=decimal]');
  act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,'');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(document.body.querySelector('[role=dialog]').textContent).toContain('Em branco: mantém 40%');
  expect(document.body.querySelector('[role=dialog] [role=status]').textContent).toBe('1 serviço em branco mantém o percentual do boletim anterior. Para zerar, digite 0.');
});
it('só o último boletim válido pode ser cancelado, e o cancelado aparece como tal',async()=>{
  const data=base([boletim(1),boletim(2),boletim(3,{status:'cancelada'})]);
  const dispatch=vi.fn(async()=>({ok:true}));
  const prompt=vi.spyOn(window,'prompt').mockReturnValueOnce(null).mockReturnValueOnce('Percentual errado');
  mount(data,dispatch);
  expect(container.textContent).toContain('Cancelado');
  expect(botoes('Cancelar boletim')).toHaveLength(1);expect(botoes('Gerar faturamento')).toHaveLength(2);
  await act(async()=>botoes('Cancelar boletim')[0].click());
  expect(prompt.mock.calls[0][0]).toContain('Cancelar o boletim 2?');expect(dispatch).not.toHaveBeenCalled();
  await act(async()=>botoes('Cancelar boletim')[0].click());
  expect(dispatch.mock.calls[0][0]({medicoesObra:[boletim(2,{version:7})]})).toMatchObject({expectedVersion:7,payload:{measurementId:'b2',reason:'Percentual errado'}});
});
it('as três seções têm título de mesmo nível, o percentual tem uma casa e só o cabeçalho confirma boletim',()=>{
  mount(base(),vi.fn());
  expect([...container.querySelectorAll('h3.arcd-heading-section')].map(h=>h.textContent)).toEqual(['Avanço por serviço','Boletins de medição','Terceirizados desta obra']);
  expect(container.textContent).toContain('25,0%');
  expect(botoes('Confirmar boletim')).toHaveLength(1);act(()=>botoes('Confirmar boletim')[0].click());
  expect(noDialogo('Confirmar boletim')).toHaveLength(1);
});
it('sem serviços, some o que ficaria zerado e fica o aviso de como começar',()=>{
  mount({...base(),planos:[]},vi.fn());
  expect(container.querySelector('[aria-label="Resumo da medição"]')).toBeNull();
  expect(container.textContent).not.toContain('Boletins de medição');
  expect(container.querySelector('[aria-label="Como iniciar a medição"]')).not.toBeNull();
});
it('faturar de novo sem resposta repete a chave; vencimento diferente gera outra',async()=>{
  const data={...base([boletim(1,{itens:[{tarefaId:'t',nome:'Alvenaria',pctConfirmado:10,pctDiario:10}]})]),obras:[{id:'o',name:'Obra A',contractValue:1000}]};
  const dispatch=vi.fn(async()=>({ok:false,reason:'Sem resposta'}));
  mount(data,dispatch);
  act(()=>botoes('Gerar faturamento')[0].click());
  const gerar=()=>act(async()=>noDialogo('Gerar faturamento')[0].click());
  await gerar();await gerar();
  const campo=document.body.querySelector('[role=dialog] input[type=date]');
  act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,'2099-01-10');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  await gerar();
  const chaves=dispatch.mock.calls.map(([fazer])=>fazer().idempotencyKey);
  expect(chaves[1]).toBe(chaves[0]);expect(chaves[2]).not.toBe(chaves[0]);
});
it('sem contrato de terceirizado, o vazio leva a Terceiros com a obra',()=>{
  const navigate=vi.fn();
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{navigate}}><MedicaoEvolucao data={base()} obraIdFixo="o" update={vi.fn()} showToast={vi.fn()} currentUser={{id:'u',nome:'Ana',role:'admin'}} dispatchCommand={vi.fn()}/></WorkflowContext.Provider>));
  act(()=>botoes('Abrir Terceiros')[0].click());
  expect(navigate).toHaveBeenCalledWith('terc',{obraId:'o'});
});
// Decisão de 27/12/2026: em branco mantém o percentual do boletim anterior; para zerar, digita-se 0.
const digitar=valor=>{
  const campo=document.body.querySelector('[role=dialog] input[inputmode=decimal]');
  act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
};
it('serviço em branco não pergunta nada e segue vazio para o comando; digitar 0 grava 0%',async()=>{
  const dispatch=vi.fn(async()=>({ok:true})),pergunta=vi.spyOn(window,'confirm'),toast=vi.fn();
  const data={...base([boletim(1,{status:'aprovada',itens:[{tarefaId:'t',nome:'Alvenaria',pctConfirmado:40,pctDiario:40,custo:100}]})]),planos:[{obraId:'o',tarefas:[{id:'t',nome:'Alvenaria',progresso:25,custo:100}]}]};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicaoEvolucao data={data} obraIdFixo="o" update={vi.fn()} showToast={toast} currentUser={{id:'u',nome:'Ana',role:'admin'}} dispatchCommand={dispatch}/>));
  act(()=>botoes('Confirmar boletim')[0].click());
  digitar('');
  await act(async()=>noDialogo('Confirmar boletim')[0].click());
  expect(pergunta).not.toHaveBeenCalled();
  expect(dispatch.mock.calls[0][0].payload.measurement.itens[0].pctConfirmado).toBeNull();
  act(()=>botoes('Confirmar boletim')[0].click());
  digitar('0');
  await act(async()=>noDialogo('Confirmar boletim')[0].click());
  expect(dispatch.mock.calls[1][0].payload.measurement.itens[0].pctConfirmado).toBe(0);
});
it('com todos os serviços preenchidos, confirmar não pergunta nada',async()=>{
  const dispatch=vi.fn(async()=>({ok:true})),pergunta=vi.spyOn(window,'confirm');
  mount(base(),dispatch);
  act(()=>botoes('Confirmar boletim')[0].click());
  await act(async()=>noDialogo('Confirmar boletim')[0].click());
  expect(pergunta).not.toHaveBeenCalled();expect(dispatch).toHaveBeenCalledTimes(1);
});
