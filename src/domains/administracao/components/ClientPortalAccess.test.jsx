import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {setActiveCompany,setCompanyIsolation} from '../../../lib/company-scope.js';

const gerenciar=vi.hoisted(()=>vi.fn());
vi.mock('../../../api.js',()=>({gerenciarAcessoPortalCliente:gerenciar}));
import ClientPortalAccess from './ClientPortalAccess.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);gerenciar.mockReset();gerenciar.mockImplementation(async({operation})=>operation==='list'?{status:200,accesses:[]}:{status:200,ok:true});});
afterEach(()=>{act(()=>root.unmount());container.remove();setCompanyIsolation(false);setActiveCompany('arcd');});

const digitar=async(rotulo,valor)=>{
  const campo=[...container.querySelectorAll('label')].find(item=>item.textContent.includes(rotulo)).control;
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
};
const botao=texto=>[...container.querySelectorAll('button')].find(item=>item.textContent.includes(texto));

it('o convite copiado leva a empresa quando a separação de empresas está ativa',async()=>{
  setCompanyIsolation(true);setActiveCompany('mrc');
  const writeText=vi.fn(async()=>{});
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}});
  await act(async()=>root.render(<ClientPortalAccess data={{obras:[{id:'o1',name:'Obra MRC'}]}} currentUser={{id:'a',role:'admin'}}/>));
  await digitar('E-mail de login','cliente@example.test');
  await digitar('Senha inicial ou nova senha','SenhaDoConvite1234');
  await act(async()=>container.querySelector('form').requestSubmit());
  await vi.waitFor(()=>expect(botao('Copiar convite do cliente')).toBeTruthy());
  await act(async()=>botao('Copiar convite do cliente').click());
  expect(writeText).toHaveBeenCalledTimes(1);
  const convite=writeText.mock.calls[0][0];
  expect(convite.split('\n')[0]).toMatch(/^Portal MARCELL: \S+\?empresa=mrc$/);
  expect(convite).toContain('E-mail: cliente@example.test');
});
