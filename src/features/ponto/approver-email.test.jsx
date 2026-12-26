import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {UnlockRequestModal} from './Ponto.jsx';
import {DEFAULT,normalizeData} from '../../domains/data/normalize-data.js';
import {resolveApproverEmail} from '../../domains/ponto/approver-email.js';
import {projectDataForUser} from '../../../server/data-projection.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();document.body.innerHTML='';});

const admin={id:'a',nome:'Admin',role:'admin'};
const base=extra=>({obras:[{id:'o1',name:'Obra Aurora'}],config:{},usuarios:[],...extra});
const render=async(data,props={})=>act(async()=>root.render(<UnlockRequestModal data={data} dispatchAttendanceCommand={props.dispatch||vi.fn()} showToast={props.toast||vi.fn()}
  obraId="o1" date="2026-12-01" onClose={props.onClose||vi.fn()} currentUser={admin} onTab={props.onTab}/>));
const button=label=>[...document.body.querySelectorAll('button')].find(b=>b.textContent.includes(label));

const typeReason=async text=>{const el=document.body.querySelector('textarea');const setter=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;await act(async()=>{setter.call(el,text);el.dispatchEvent(new Event('input',{bubbles:true}));});};

it('sem e-mail disponível, registra o pedido no servidor, não usa endereço fixo e avisa onde o administrador verá',async()=>{
  const dispatch=vi.fn(async()=>({ok:true})),toast=vi.fn(),onTab=vi.fn(),onClose=vi.fn();
  await render(base(),{dispatch,toast,onTab,onClose});
  expect(document.body.textContent).not.toMatch(/@/);
  expect(document.body.textContent).toContain('Ajustes › Liberações do ponto');
  expect(button('Enviar solicitação').disabled).toBe(false);
  await typeReason('Ponto lançado na obra errada');
  await act(async()=>button('Enviar solicitação').click());
  expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({action:'attendance-unlock-request',obraId:'o1',date:'2026-12-01',reason:'Ponto lançado na obra errada'}));
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('Ajustes › Liberações do ponto'));
  expect(onClose).toHaveBeenCalled();
});

for(const perfil of [{id:'eng',nome:'Engenheira',role:'engenheiro',obraId:'o1'},{id:'rh1',nome:'RH',role:'rh'}]){
  it(`com os dados que o servidor entrega ao perfil ${perfil.role}, o pedido continua sendo registrado`,async()=>{
    const payload={config:{companyName:'MRC',approverEmail:'aprova@empresa.test'},obras:[{id:'o1',name:'Obra Aurora'}],
      usuarios:[{id:'adm',nome:'Admin',role:'admin',active:true,email:'gestao@empresa.test'},perfil],employees:[],attendance:{},unlockRequests:[]};
    const projetado=projectDataForUser(payload,perfil);
    expect(projetado.config?.approverEmail).toBeUndefined();
    const dispatch=vi.fn(async()=>({ok:true}));
    await act(async()=>root.render(<UnlockRequestModal data={{obras:[{id:'o1',name:'Obra Aurora'}],...projetado,config:projetado.config||{}}} dispatchAttendanceCommand={dispatch} showToast={vi.fn()}
      obraId="o1" date="2026-12-01" onClose={vi.fn()} currentUser={perfil} onTab={vi.fn()}/>));
    expect(document.body.textContent).not.toMatch(/@/);
    await typeReason('Correção pedida pelo mestre');
    await act(async()=>button('Enviar solicitação').click());
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0][0].action).toBe('attendance-unlock-request');
  });
}

it('sem e-mail configurado, usa o e-mail do administrador ativo cadastrado',async()=>{
  await render(base({usuarios:[{id:'x',role:'admin',active:false,email:'antigo@empresa.test'},{id:'a',role:'admin',active:true,email:'gestao@empresa.test'}]}));
  expect(document.body.textContent).toContain('gestao@empresa.test');
  expect(document.body.textContent).not.toContain('antigo@empresa.test');
  expect(button('Enviar solicitação').disabled).toBe(false);
});

it('o e-mail aprovador configurado tem prioridade',()=>{
  expect(resolveApproverEmail(base({config:{approverEmail:'aprova@empresa.test'},usuarios:[{role:'admin',email:'gestao@empresa.test'}]})))
    .toEqual({email:'aprova@empresa.test',source:'config'});
});

it('a normalização dos dados não injeta nenhum e-mail fixo',()=>{
  expect(DEFAULT().config.approverEmail).toBe('');
  expect(normalizeData({config:{}}).config.approverEmail).toBe('');
  expect(normalizeData({config:{approverEmail:'aprova@empresa.test'}}).config.approverEmail).toBe('aprova@empresa.test');
});

it('motivo curto aponta o campo e não envia; durante o envio o diálogo não fecha nem repete',async()=>{
  let concluir;const dispatch=vi.fn(()=>new Promise(resolve=>{concluir=resolve;})),onClose=vi.fn();
  await render(base(),{dispatch,onClose});
  await typeReason('ok');
  await act(async()=>button('Enviar solicitação').click());
  expect(document.body.querySelector('textarea').getAttribute('aria-invalid')).toBe('true');
  expect(dispatch).not.toHaveBeenCalled();
  await typeReason('Ponto na obra errada');
  const enviar=button('Enviar solicitação');
  await act(async()=>{enviar.click();enviar.click();});
  expect(enviar.textContent).toContain('Enviando…');expect(dispatch).toHaveBeenCalledOnce();
  await act(async()=>button('Cancelar').click());
  expect(onClose).not.toHaveBeenCalled();
  await act(async()=>concluir({ok:true}));
  expect(onClose).toHaveBeenCalledOnce();
});
