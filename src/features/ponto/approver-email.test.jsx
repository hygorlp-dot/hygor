import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {UnlockRequestModal} from './Ponto.jsx';
import {DEFAULT,normalizeData} from '../../domains/data/normalize-data.js';
import {resolveApproverEmail} from '../../domains/ponto/approver-email.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();document.body.innerHTML='';});

const admin={id:'a',nome:'Admin',role:'admin'};
const base=extra=>({obras:[{id:'o1',name:'Obra Aurora'}],config:{},usuarios:[],...extra});
const render=async(data,props={})=>act(async()=>root.render(<UnlockRequestModal data={data} dispatchAttendanceCommand={props.dispatch||vi.fn()} showToast={props.toast||vi.fn()}
  obraId="o1" date="2026-12-01" onClose={props.onClose||vi.fn()} currentUser={admin} onTab={props.onTab}/>));
const button=label=>[...document.body.querySelectorAll('button')].find(b=>b.textContent.includes(label));

it('sem e-mail configurado nem administrador com e-mail, não usa endereço fixo e pede para configurar',async()=>{
  const dispatch=vi.fn(),onTab=vi.fn(),onClose=vi.fn();
  await render(base(),{dispatch,onTab,onClose});
  const texto=document.body.textContent;
  expect(texto).not.toMatch(/@/);
  expect(texto).toContain('Sem e-mail aprovador');
  expect(button('Enviar solicitação').disabled).toBe(true);
  await act(async()=>button('Abrir Ajustes').click());
  expect(onClose).toHaveBeenCalled();
  expect(onTab).toHaveBeenCalledWith('config');
  expect(dispatch).not.toHaveBeenCalled();
});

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
