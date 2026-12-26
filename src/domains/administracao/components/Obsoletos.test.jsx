import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Obsoletos} from './Obsoletos.jsx';
import {OPERATIONAL_COMMAND} from '../../sync/operational-commands.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root,confirmacao;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);confirmacao=vi.spyOn(window,'confirm').mockReturnValue(true);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.restoreAllMocks();});

const data={
  obras:[{id:'o1',name:'Residencial Sol',status:'done'},{id:'o2',name:'Galpão Norte',status:'paused'},{id:'o3',name:'Ativa',status:'active'}],
  employees:[{id:'e1',name:'José Lima',role:'Pedreiro',active:false,version:4,endDate:'2026-10-01',terminationReason:'Fim da obra'}],
};
const botao=texto=>[...container.querySelectorAll('button')].filter(b=>b.textContent.includes(texto));
const clicar=el=>act(async()=>{el.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));el.click();});
const montar=async(props={})=>{
  const p={data,update:vi.fn(async()=>({ok:true})),showToast:vi.fn(),onTab:vi.fn(),dispatchCommand:vi.fn(async()=>({ok:true})),...props};
  await act(async()=>root.render(<Obsoletos {...p}/>));return p;
};

it('Reativar só anuncia depois da confirmação do servidor e parte dos dados atuais',async()=>{
  let concluir;
  const p=await montar({update:vi.fn(()=>new Promise(r=>{concluir=r;}))});
  await clicar(botao('Reativar')[0]);
  expect(confirmacao.mock.calls[0][0]).toContain('Reativar a obra Residencial Sol?');
  expect(p.showToast).not.toHaveBeenCalled();
  // Trava enquanto grava: um segundo clique não envia de novo.
  await clicar(container.querySelector('[aria-busy="true"]'));
  expect(p.update).toHaveBeenCalledTimes(1);
  const atual={obras:[{id:'o1',status:'done',name:'Nome novo'}],outros:1};
  expect(p.update.mock.calls[0][0](atual)).toEqual({obras:[{id:'o1',status:'active',name:'Nome novo'}],outros:1});
  await act(async()=>concluir({ok:true}));
  expect(p.showToast).toHaveBeenCalledWith('Obra Residencial Sol reativada.');
});

it('falha ao reativar mostra o motivo e nunca diz que reativou',async()=>{
  const p=await montar({update:vi.fn(async()=>({ok:false,reason:'Sem conexão.'}))});
  await clicar(botao('Reativar')[0]);
  expect(p.showToast.mock.calls).toEqual([['Sem conexão.','error']]);
});

it('desistir da confirmação não grava obra nem pessoa',async()=>{
  confirmacao.mockReturnValue(false);
  const p=await montar();
  await clicar(botao('Reativar')[0]);
  await clicar(botao('Pessoas')[0]);
  await clicar(botao('Readmitir')[0]);
  expect(confirmacao.mock.calls[1][0]).toContain('A data e o motivo do desligamento serão apagados');
  expect(p.update).not.toHaveBeenCalled();
  expect(p.dispatchCommand).not.toHaveBeenCalled();
});

it('Readmitir envia o mesmo comando de antes',async()=>{
  const p=await montar();
  await clicar(botao('Pessoas')[0]);
  await clicar(botao('Readmitir')[0]);
  const comando=p.dispatchCommand.mock.calls[0][0](data);
  expect(comando).toMatchObject({type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,expectedVersion:4,
    payload:{employee:{id:'e1',active:true,endDate:'',terminationReason:'',status:'ativo'}}});
});

it('Ver dados abre a própria obra, a busca aceita situação e o vazio explica',async()=>{
  const p=await montar();
  await clicar(botao('Ver dados')[1]);
  expect(p.onTab).toHaveBeenCalledWith('obras','o2');
  const campo=container.querySelector('input');
  const digitar=v=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,v);campo.dispatchEvent(new Event('input',{bubbles:true}));});
  await digitar('pausada');
  expect(container.textContent).toContain('Galpão Norte');
  expect(container.textContent).not.toContain('Residencial Sol');
  await digitar('zzz');
  await clicar(botao('Limpar filtros')[0]);
  expect(container.textContent).toContain('Residencial Sol');
  await montar({data:{obras:[],employees:[]}});
  expect(container.textContent).toContain('Nenhuma obra no arquivo');
});

it('situação filtra as obras, o engenheiro vem identificado e o vazio leva para Obras',async()=>{
  await montar({data:{obras:[{id:'a',status:'done',name:'Obra pronta',engineer:'Ana QA'},{id:'b',status:'paused',name:'Obra parada'}],employees:[]}});
  expect(container.textContent).toContain('Engenheiro: Ana QA');
  const filtro=container.querySelector('select');
  await act(async()=>{filtro.value='paused';filtro.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(container.textContent).toContain('Obra parada');
  expect(container.textContent).not.toContain('Obra pronta');
  const p=await montar({data:{obras:[],employees:[]}});
  await clicar(botao('Abrir Obras')[0]);
  expect(p.onTab).toHaveBeenCalledWith('obras');
});

it('lista longa é dividida em páginas',async()=>{
  await montar({data:{obras:Array.from({length:15},(_,i)=>({id:`o${i}`,name:`Obra ${i}`,status:'done'})),employees:[]}});
  expect(botao('Reativar')).toHaveLength(12);
  await clicar(botao('Próxima')[0]);
  expect(botao('Reativar')).toHaveLength(3);
});

it('cada aba guarda a própria pesquisa',async()=>{
  await montar();
  const campo=()=>container.querySelector('input');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo(),'sol');campo().dispatchEvent(new Event('input',{bubbles:true}));});
  await clicar(botao('Pessoas')[0]);
  expect(campo().value).toBe('');
  expect(container.textContent).toContain('José Lima');
  await clicar(botao('Obras')[0]);
  expect(campo().value).toBe('sol');
  expect(container.textContent).not.toContain('Galpão Norte');
});
