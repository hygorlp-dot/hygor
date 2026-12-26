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
  await clicar('Tentar enviar áudio novamente');
  expect(api.enviar).toHaveBeenCalledTimes(1);
  expect(dispatchCommand).toHaveBeenCalledTimes(2);
  expect(relatorio(1).report.audios).toMatchObject([{id:'a1'}]);
  expect(botao('Tentar enviar áudio novamente')).toBeUndefined();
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
