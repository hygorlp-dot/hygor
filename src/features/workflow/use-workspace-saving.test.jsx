// @vitest-environment jsdom
import {act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';

const salvar=vi.hoisted(()=>vi.fn(async()=>({ok:true})));
vi.mock('../../api.js',async original=>({...await original(),saveDataDetailed:salvar}));
vi.mock('../../domains/sync/snapshot-journal.js',async original=>{const real=await original();return {...real,snapshotJournal:{...real.snapshotJournal,protect:async()=>({}),release:async()=>{}}};});
import {useWorkspaceSaving} from './use-workspace-saving.js';

const inicial={obras:[{id:'o1',status:'concluida'}],orcamentos:[]};
let host,root,api,avisos;
function App({role}){
  const [data,setData]=useState(inicial);
  api=useWorkspaceSaving({initialData:inicial,data,setData,currentUser:{id:'u',role},showToast:avisos,normalizeData:d=>d||{},defaultData:()=>({}),hasPendingAttendance:()=>false});
  api.data=data;return null;
}
const montar=async role=>{await act(async()=>root.render(<App role={role}/>));await act(async()=>(api.recoveryProps.onReady||api.recoveryProps.setReady)(true));};
const reativar=atual=>({...atual,obras:[{id:'o1',status:'andamento'}]});
beforeEach(()=>{globalThis.IS_REACT_ACT_ENVIRONMENT=true;salvar.mockClear();avisos=vi.fn();host=document.body.appendChild(document.createElement('div'));root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

it('devolve falha quando a única alteração é de uma seção que o perfil não grava',async()=>{
  await montar('compras');let result;
  await act(async()=>{result=await api.update(reativar);});
  expect(result.ok).toBe(false);expect(result.reason).toContain('perfil');
  expect(salvar).not.toHaveBeenCalled();expect(api.data.obras[0].status).toBe('concluida');
});
it('o administrador grava a mesma alteração',async()=>{
  await montar('admin');let result;
  await act(async()=>{result=await api.update(reativar);});
  expect(result.ok).toBe(true);expect(salvar).toHaveBeenCalledOnce();expect(api.data.obras[0].status).toBe('andamento');
});
