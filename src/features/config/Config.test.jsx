import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Config} from './Config.jsx';
import {OPERATIONAL_COMMAND} from '../../domains/sync/operational-commands';

vi.mock('../ia/AgenteIA.jsx',()=>({IntegracaoGemini:()=>null}));
vi.mock('../../design-system/theme/ThemeSettings',()=>({ThemeSettings:()=>null}));

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('mostra a carga tributária somada com vírgula decimal',async()=>{
  const data={config:{aliquotaISS:3,aliquotaPIS:0.65,aliquotaCOFINS:3,aliquotaIR:1.2,aliquotaCSLL:1.08},usuarios:[],obras:[],feriados:[],unlockRequests:[],funcionarios:[]};
  await act(async()=>root.render(<Config data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onLogout={vi.fn()} dispatchAttendanceCommand={vi.fn()} dispatchCommand={vi.fn()}/>));
  for(const d of container.querySelectorAll('details'))d.open=true;
  expect(container.textContent).toContain('Carga sobre faturamento: 6,65%');
  expect(container.textContent).toContain('Provisão IR+CSLL: 2,3%');
});

it('salvar configurações envia COMPANY_CONFIG_SAVED e não grava pelo snapshot legado',async()=>{
  const update=vi.fn(),dispatchCommand=vi.fn(async()=>({ok:true}));
  const data={config:{nomeEmpresa:'MRC'},usuarios:[],obras:[],feriados:[],unlockRequests:[],funcionarios:[]};
  await act(async()=>root.render(<Config data={data} update={update} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onLogout={vi.fn()} dispatchAttendanceCommand={vi.fn()} dispatchCommand={dispatchCommand}/>));
  for(const d of container.querySelectorAll('details'))d.open=true;
  const botao=[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Salvar configurações'));
  await act(async()=>botao.click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  const arg=dispatchCommand.mock.calls[0][0];
  const comando=typeof arg==='function'?arg(data):arg;
  expect(comando.type).toBe(OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED);
  expect(update).not.toHaveBeenCalled();
});
