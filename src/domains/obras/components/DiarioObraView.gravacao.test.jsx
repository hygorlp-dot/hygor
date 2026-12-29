// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';
import DiarioObra from './DiarioObraView.jsx';

const api=vi.hoisted(()=>({enviar:vi.fn()}));
vi.mock('../../../api.js',async original=>({...await original(),enviarArquivoOneDrive:api.enviar}));

let host,root,dispatchCommand;
const rdo={id:'r1',codigo:7,obraId:'o1',data:'2026-12-01',status:'preparacao',version:2,descricao:'',fotos:[],anexos:[],audios:[],servicos:[]};
const botao=nome=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim().endsWith(nome));
const clicar=nome=>act(async()=>botao(nome).click());
const digitar=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
const relatorio=i=>dispatchCommand.mock.calls[i][0]({rdos:[rdo]}).payload;
beforeEach(async()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  URL.createObjectURL=()=>'blob:audio';
  api.enviar.mockReset();
  dispatchCommand=vi.fn(async()=>({ok:true}));
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
  await act(async()=>root.render(<><DiarioObra data={{obras:[{id:'o1',name:'Obra teste',status:'active'}],rdos:[rdo]}} dispatchCommand={dispatchCommand} showToast={vi.fn()} currentUser={{id:'u1',nome:'Eng',role:'engenheiro'}}/><ConfirmacaoHost/></>));
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

it('sair da tela logo depois de digitar grava a última edição',async()=>{
  await clicar('Abrir e editar');
  await digitar([...host.querySelectorAll('textarea')].find(t=>!t.disabled),'Concretagem da laje');
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>root.render(null));
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(relatorio(0).report)).toContain('Concretagem da laje');
});

it('áudio enviado que não foi salvo fica na tela e a nova tentativa não envia o arquivo de novo',async()=>{
  await clicar('Abrir e editar');
  api.enviar.mockResolvedValue({ok:true,item:{id:'a1',name:'relato.webm',webUrl:'https://example.org/a1'}});
  dispatchCommand.mockResolvedValueOnce({ok:false,reason:'Sem conexão'});
  const campo=botao('Selecionar áudio').parentElement.querySelector('input[type="file"]');
  Object.defineProperty(campo,'files',{configurable:true,value:[new File(['x'],'relato.webm',{type:'audio/webm'})]});
  await act(async()=>{campo.dispatchEvent(new Event('change',{bubbles:true}));await vi.waitFor(()=>expect(dispatchCommand).toHaveBeenCalledTimes(1));});
  expect(host.querySelector('a[download="relato.webm"]')).toBeTruthy();
  // O estado do salvamento tem o seu próprio Tentar de novo: aqui vale o da linha do áudio.
  await act(async()=>host.querySelector('a[download="relato.webm"]').parentElement.querySelector('button').click());
  expect(api.enviar).toHaveBeenCalledTimes(1);
  expect(dispatchCommand).toHaveBeenCalledTimes(2);
  expect(relatorio(1).report.audios).toMatchObject([{id:'a1'}]);
  expect(host.querySelector('a[download="relato.webm"]')).toBeNull();
  expect(botao('Tentar de novo')).toBeUndefined();
});

it('Cancelar diário fica no menu, exige motivo e só então grava',async()=>{
  const menu=botao('Cancelar diário').closest('details');
  expect(menu.open).toBe(false);
  await act(async()=>host.querySelector('[aria-label="Mais ações do RDO-007 de 01/12/2026"]').click());
  await clicar('Cancelar diário');
  const janela=document.querySelector('[role="dialog"],[role="alertdialog"]');
  const confirmar=[...janela.querySelectorAll('button')].find(b=>b.textContent==='Cancelar diário');
  expect(confirmar.disabled).toBe(true);
  expect(dispatchCommand).not.toHaveBeenCalled();
  await digitar(janela.querySelector('textarea'),'Lançado na obra errada');
  await act(async()=>confirmar.click());
  expect(relatorio(0)).toEqual({reportId:'r1',reason:'Lançado na obra errada'});
});

it('Concluir diário bloqueado diz o que falta',async()=>{
  await clicar('Abrir e editar');
  expect(host.querySelector('.rdo-document-status').textContent).toContain('Para concluir, falta: ');
  expect(botao('Concluir diário').getAttribute('aria-disabled')).toBe('true');
  await clicar('Concluir diário');
  expect(dispatchCommand).not.toHaveBeenCalled();
});

const comEquipe=async(presencas,clima={})=>act(async()=>root.render(<><DiarioObra data={{obras:[{id:'o1',name:'Obra teste',status:'active'}],employees:[{id:'e1',name:'Ana',obra:'o1'},{id:'e2',name:'Bruno',obra:'o1'}],rdos:[{...rdo,presencas,clima}]}} dispatchCommand={dispatchCommand} showToast={vi.fn()} currentUser={{id:'u1',nome:'Eng',role:'engenheiro'}}/><ConfirmacaoHost/></>));
const janela=()=>document.querySelector('[role="dialog"],[role="alertdialog"]');
const naJanela=nome=>act(async()=>[...janela().querySelectorAll('button')].find(b=>b.textContent.trim()===nome).click());

it('Marcar todos presentes pergunta antes de trocar falta e não toca na falta lançada durante a pergunta',async()=>{
  await comEquipe([{empId:'e1',status:'falta'}]);await clicar('Abrir e editar');
  await clicar('Marcar todos presentes');
  expect(janela().textContent).toContain('1 pessoa já tem outra situação');expect(janela().textContent).toContain('Ana (Falta)');
  await naJanela('Cancelar');expect(dispatchCommand).not.toHaveBeenCalled();
  await clicar('Marcar todos presentes');await naJanela('Marcar presentes');
  const {report}=dispatchCommand.mock.calls[0][0]({rdos:[{...rdo,presencas:[{empId:'e1',status:'falta'},{empId:'e2',status:'meio'}]}]}).payload;
  expect(report.presencas).toEqual([{empId:'e1',status:'presente'},{empId:'e2',status:'meio'}]);
});

it('sem falta nem meio período, Marcar todos presentes grava direto; clima já informado pergunta',async()=>{
  await comEquipe([],{manha:'sol'});await clicar('Abrir e editar');
  await clicar('Marcar todos presentes');
  expect(janela()).toBeNull();expect(relatorio(0).report.presencas.map(p=>p.status)).toEqual(['presente','presente']);
  const todos=host.querySelector('[aria-label="Aplicar o mesmo clima aos três períodos"]'),outro=[...todos.options].find(o=>o.value&&o.value!=='sol').value;
  await act(async()=>{todos.value=outro;todos.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(janela().textContent).toContain('Troca o clima já informado: manhã');expect(dispatchCommand).toHaveBeenCalledTimes(1);
  await naJanela('Trocar clima');
  expect(relatorio(1).report.clima).toEqual({manha:outro,tarde:outro,noite:outro});
});

// L20 (27/12/2026): Duplicar que perdeu a resposta reenvia a mesma cópia; não ficam dois rascunhos.
it('Duplicar que perdeu a resposta reenvia o mesmo rascunho, com o mesmo id e a mesma chave',async()=>{
  dispatchCommand.mockResolvedValueOnce({ok:false,reason:'Sem conexão'});
  await clicar('Duplicar');
  await clicar('Duplicar');
  const [primeiro,segundo]=dispatchCommand.mock.calls.map(([comando])=>comando);
  expect(dispatchCommand).toHaveBeenCalledTimes(2);
  expect(segundo.idempotencyKey).toBe(primeiro.idempotencyKey);
  expect(segundo.payload.report.id).toBe(primeiro.payload.report.id);
  expect(primeiro.payload.report).toMatchObject({codigo:8,status:'preparacao'});
  expect(primeiro.payload.report.id).toMatch(/^[a-z0-9]+$/);
});
