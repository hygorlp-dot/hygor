import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async importOriginal=>({...await importOriginal(),
  consultarDreCanonico:vi.fn(async()=>({ok:true,rows:[]})),
  consultarDreEmpresaCanonico:vi.fn(async()=>({ok:true,rows:[]})),
}));
const {DRE}=await import('./DreObra.jsx');
const {DREEmpresa}=await import('./DreEmpresa.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data={obras:[],employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
const user={id:'a',nome:'Admin',role:'admin'};

it('as DREs extraídas abrem sem disparar comando',async()=>{
  const dispatchCommand=vi.fn();
  await act(async()=>root.render(<DRE data={data} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>));
  expect(container.textContent.length).toBeGreaterThan(0);
  await act(async()=>root.render(<DREEmpresa data={data} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>));
  expect(container.textContent.length).toBeGreaterThan(0);
  expect(dispatchCommand).not.toHaveBeenCalled();
});
