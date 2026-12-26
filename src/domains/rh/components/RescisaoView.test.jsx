import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Rescisao from './RescisaoView.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.restoreAllMocks();});

const data=()=>({obras:[{id:'o1',name:'Obra Aurora'}],config:{},rescisoes:[],advances:[],
  employees:[{id:'e1',name:'Ana Souza',role:'Pedreira',obra:'o1',active:true,startDate:'2025-01-10',endDate:'2026-11-20',dailyRate:100,remunerationMode:'daily'}]});
const montar=props=>act(async()=>root.render(<Rescisao data={data()} showToast={vi.fn()} currentUser={{id:'a',role:'admin'}} dispatchCommand={vi.fn(async()=>({ok:true}))} {...props}/>));
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const campo=texto=>document.getElementById([...container.querySelectorAll('label')].find(l=>l.textContent.replace('✓','').trim().startsWith(texto)).htmlFor);
const escrever=(el,valor)=>act(async()=>{
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,valor);
  el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
});
const escolherAna=()=>escrever([...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='e1')),'e1');

it('avisa a data cadastrada sem preencher sozinho e só usa quando pedem',async()=>{
  await montar();await escolherAna();
  const antes=campo('Data de rescisão').value;
  expect(antes).not.toBe('2026-11-20');
  expect(container.textContent).toContain('Último dia cadastrado em Equipes: 20/11/2026');
  await act(async()=>botao('Usar esta data').click());
  expect(campo('Data de rescisão').value).toBe('2026-11-20');
  expect(botao('Usar esta data')).toBeUndefined();
});

it('mostra o erro no campo de data e não deixa salvar',async()=>{
  const dispatchCommand=vi.fn();await montar({dispatchCommand});await escolherAna();
  await escrever(campo('Data de rescisão'),'2024-12-01');
  expect(campo('Data de rescisão').getAttribute('aria-invalid')).toBe('true');
  expect(container.textContent).toContain('A rescisão não pode ser anterior à admissão.');
  await act(async()=>botao('Salvar no histórico').click());
  expect(dispatchCommand).not.toHaveBeenCalled();
});

it('as verbas são caixas de seleção operáveis e o saldo exige os dias do mês',async()=>{
  await montar();await escolherAna();
  expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(4);
  expect(container.textContent).toContain('Informe os dias trabalhados no mês ou desmarque Saldo de salário.');
  const saldo=campo('Saldo de salário');expect(saldo.checked).toBe(true);
  await act(async()=>saldo.click());
  expect(saldo.checked).toBe(false);
  expect(container.textContent).not.toContain('Informe os dias trabalhados no mês ou desmarque');
  await act(async()=>saldo.click());await escrever(campo('Dias trabalhados no mês'),'0');
  expect(container.textContent).not.toContain('Informe os dias trabalhados no mês ou desmarque');
});
