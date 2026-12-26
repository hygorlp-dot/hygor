// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Conferencia from './ConferenciaView.jsx';

let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

const obras=[{id:'o1',name:'Obra teste',status:'active'}];
const usuarios=[{id:'u1',nome:'Eng. Ana',role:'engenheiro_auditor'}];
const conferencia={id:'c1',codigo:1,obraId:'o1',status:'em_andamento',data:'2026-12-01',tipo:'periodica',responsavelId:'u1',pendencias:[],historico:[],version:1};
const montar=(conferencias,dispatchCommand)=>act(async()=>root.render(<Conferencia data={{obras,usuarios,conferencias}} obraIdFixo="o1" showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand}/>));
const botao=nome=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim().endsWith(nome));
const clicar=nome=>act(async()=>botao(nome).click());
const comando=(dispatchCommand,i,atual)=>{const fabrica=dispatchCommand.mock.calls[i][0];return typeof fabrica==='function'?fabrica(atual):fabrica;};

it('dois cliques em Criar vistoria gravam uma vez, e tentar de novo repete o mesmo id',async()=>{
  let responder;
  const dispatchCommand=vi.fn(()=>new Promise(resolve=>{responder=resolve;}));
  await montar([],dispatchCommand);
  await clicar('Criar primeira vistoria');
  const criar=botao('Criar vistoria');
  await act(async()=>{criar.click();criar.click();});
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  await act(async()=>responder({ok:false,reason:'Sem conexão'}));
  await clicar('Criar vistoria');
  expect(dispatchCommand).toHaveBeenCalledTimes(2);
  const [primeiro,segundo]=[0,1].map(i=>comando(dispatchCommand,i,{conferencias:[]}));
  expect(segundo.idempotencyKey).toBe(primeiro.idempotencyKey);
  expect(segundo.payload).toMatchObject({conference:{id:primeiro.payload.conference.id}});
  await act(async()=>responder({ok:false}));
});

it('pendência incompleta mostra o erro no campo e não grava',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar([conferencia],dispatchCommand);
  await act(async()=>host.querySelector('.conference-list-item').click());
  await clicar('Registrar pendência');
  await clicar('Salvar pendência');
  expect(document.body.textContent).toContain('Descreva o problema encontrado.');
  expect(document.body.textContent).toContain('Escolha quem fará o ajuste.');
  expect(dispatchCommand).not.toHaveBeenCalled();
});

it('vistoria encerrada escondida pelo filtro oferece Ver todas',async()=>{
  await montar([{...conferencia,status:'concluida'}],vi.fn());
  expect(host.textContent).toContain('esconde 1 vistoria encerrada');
  await clicar('Ver todas');
  expect(host.textContent).toContain('CONF-001');
});

it('cancelar a vistoria sem motivo acusa no campo, e o aviso some ao escrever',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar([conferencia],dispatchCommand);
  await act(async()=>host.querySelector('.conference-list-item').click());
  await clicar('Cancelar vistoria');
  await clicar('Confirmar cancelamento');
  const invalido=()=>document.querySelector('[role="dialog"] textarea[aria-invalid="true"]');
  const campo=invalido();
  expect(campo).toBeTruthy();
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(campo,'Aberta por engano');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(invalido()).toBeNull();
});
