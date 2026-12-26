import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MedicaoEvolucao} from './MedicaoEvolucao.jsx';

let root,container;
const boletim=(numero,extra={})=>({id:`b${numero}`,obraId:'o',numero,data:`2026-11-0${numero}`,itens:[],avancoFisico:numero*10,version:1,...extra});
const base=(medicoesObra=[])=>({obras:[{id:'o',name:'Obra A'}],planos:[{obraId:'o',tarefas:[{id:'t',nome:'Alvenaria',progresso:25}]}],medicoesObra,medicoes:[]});
beforeEach(()=>vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
afterEach(()=>{act(()=>root?.unmount());container?.remove();root=null;vi.unstubAllGlobals();vi.restoreAllMocks();});
const mount=(data,dispatchCommand,update=vi.fn())=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicaoEvolucao data={data} obraIdFixo="o" update={update} showToast={vi.fn()} currentUser={{id:'u',nome:'Ana',role:'admin'}} dispatchCommand={dispatchCommand}/>));
};
const botoes=texto=>[...document.body.querySelectorAll('button')].filter(b=>b.textContent.trim()===texto);

it('clique duplo em Confirmar boletim envia uma vez, e repetir depois da falha usa o mesmo id',async()=>{
  let responder;const dispatch=vi.fn(()=>new Promise(resolve=>{responder=resolve;}));
  mount(base(),dispatch);
  act(()=>botoes('Confirmar medição')[0].click());
  const confirmar=botoes('Confirmar boletim')[0];
  await act(async()=>{confirmar.click();confirmar.click();});
  expect(dispatch).toHaveBeenCalledTimes(1);
  await act(async()=>responder({ok:false,reason:'Sem resposta'}));
  await act(async()=>botoes('Confirmar boletim')[0].click());
  expect(dispatch).toHaveBeenCalledTimes(2);
  const ids=dispatch.mock.calls.map(([command])=>command.payload.measurement.id);
  expect(ids[0]).toBeTruthy();expect(ids[1]).toBe(ids[0]);
  const chaves=dispatch.mock.calls.map(([command])=>command.idempotencyKey);expect(chaves[1]).toBe(chaves[0]);
  await act(async()=>responder({ok:true}));
  expect(botoes('Confirmar boletim')).toHaveLength(0);
});
it('percentual apagado avisa que grava 0% e a ação principal fica no cabeçalho',async()=>{
  mount(base(),vi.fn());
  expect(botoes('Confirmar medição')).toHaveLength(1);expect(botoes('Confirmar medição')[0].closest('header')).not.toBeNull();
  expect(container.textContent).toContain('Origem: Planejamento');
  act(()=>botoes('Confirmar medição')[0].click());
  const campo=document.body.querySelector('[role=dialog] input[inputmode=decimal]');
  act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,'');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(document.body.querySelector('[role=dialog]').textContent).toContain('Em branco: grava 0%');
});
it('só o último boletim válido pode ser cancelado, e o cancelado aparece como tal',async()=>{
  const data=base([boletim(1),boletim(2),boletim(3,{status:'cancelada'})]);
  const dispatch=vi.fn(async()=>({ok:true}));
  const prompt=vi.spyOn(window,'prompt').mockReturnValueOnce(null).mockReturnValueOnce('Percentual errado');
  mount(data,dispatch);
  expect(container.textContent).toContain('Cancelada');
  expect(botoes('Cancelar boletim')).toHaveLength(1);expect(botoes('Gerar faturamento')).toHaveLength(2);
  await act(async()=>botoes('Cancelar boletim')[0].click());
  expect(prompt.mock.calls[0][0]).toContain('Cancelar o boletim 2?');expect(dispatch).not.toHaveBeenCalled();
  await act(async()=>botoes('Cancelar boletim')[0].click());
  expect(dispatch.mock.calls[0][0]({medicoesObra:[boletim(2,{version:7})]})).toMatchObject({expectedVersion:7,payload:{measurementId:'b2',reason:'Percentual errado'}});
});
