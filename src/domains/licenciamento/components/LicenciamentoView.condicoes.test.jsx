// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Licenciamento from './LicenciamentoView.jsx';
import {licencaPorId} from '../legacy-checklists.js';

let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

const base={obras:[{id:'o1',name:'Residencial Alameda',status:'active'}],usuarios:[],licencas:[]};
const montar=dados=>act(async()=>root.render(<Licenciamento data={dados} obraIdFixo="o1" showToast={vi.fn()} currentUser={{id:'u1',nome:'Ana',role:'admin'}} dispatchCommand={vi.fn(async()=>({ok:true}))}/>));
const aviso=()=>host.querySelector('[aria-label="Condições de entrada pendentes"]');

it('rito simplificado sem as condições mostra o aviso visível junto do resumo, sem gravar nada',async()=>{
  const dispatchCommand=vi.fn();
  await act(async()=>root.render(<Licenciamento data={base} obraIdFixo="o1" showToast={vi.fn()} currentUser={{id:'u1'}} dispatchCommand={dispatchCommand}/>));
  expect(aviso()).toBeTruthy();
  expect(aviso().textContent).toContain('Rito simplificado exige as 6 condições · 0 confirmadas');
  expect(dispatchCommand).not.toHaveBeenCalled();
});

it('com uma condição confirmada o plural acompanha, e com todas o aviso some',async()=>{
  const ids=licencaPorId('simplificada').pre.map(p=>p.id);
  await montar({...base,licencas:[{id:'l1',obraId:'o1',tipo:'simplificada',pre:{[ids[0]]:true},itens:{}}]});
  expect(aviso().textContent).toContain('6 condições · 1 confirmada');
  await montar({...base,licencas:[{id:'l1',obraId:'o1',tipo:'simplificada',pre:Object.fromEntries(ids.map(id=>[id,true])),itens:{}}]});
  expect(aviso()).toBeNull();
});

it('no celular o aviso entra no bloco Condomínio e procedimento e o resumo mostra a contagem',async()=>{
  const largura=window.innerWidth;
  Object.defineProperty(window,'innerWidth',{configurable:true,value:390});
  try{
    await montar(base);
    const bloco=[...host.querySelectorAll('details')].find(d=>d.querySelector('summary').textContent.startsWith('Condomínio e procedimento'));
    expect(bloco.querySelector('summary').textContent).toContain('0/6 condições');
    expect(bloco.contains(aviso())).toBe(true);
  }finally{Object.defineProperty(window,'innerWidth',{configurable:true,value:largura});}
});

