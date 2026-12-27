// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Conferencia from './ConferenciaView.jsx';

const api=vi.hoisted(()=>({enviar:vi.fn()}));
vi.mock('../../../api',async original=>({...await original(),enviarArquivoOneDrive:api.enviar}));
vi.mock('../../../legacy/files.js',async original=>({...await original(),comprimirImagem:async()=>'data:image/jpeg;base64,ORIGINAL'}));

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

it('com pendência aberta, Concluir fica bloqueado e diz o motivo',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar([{...conferencia,pendencias:[{id:'p1',descricao:'Trinca',status:'aberta',impacto:'baixo',fotos:[]}]}],dispatchCommand);
  await act(async()=>host.querySelector('.conference-list-item').click());
  const concluir=[...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Concluir vistoria');
  expect(concluir.getAttribute('aria-disabled')).toBe('true');
  expect(document.getElementById(concluir.getAttribute('aria-describedby').split(' ')[0]).textContent).toBe('Valide 1 pendência aberta antes de concluir.');
  await act(async()=>concluir.click());
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it('concluir sem confirmar o escopo ou sem declaração mostra o motivo no diálogo',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar([conferencia],dispatchCommand);
  await act(async()=>host.querySelector('.conference-list-item').click());
  await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Concluir vistoria').click());
  const janela=document.querySelector('[role="dialog"]');
  const enviar=()=>act(async()=>[...janela.querySelectorAll('.conference-confirm-actions button')].at(-1).click());
  await enviar();
  expect(janela.querySelector('[role="alert"]').textContent).toContain('Confirme que todo o escopo');
  await act(async()=>janela.querySelector('.conference-scope-check').click());
  await enviar();
  expect(janela.querySelector('textarea').getAttribute('aria-invalid')).toBe('true');
  expect(dispatchCommand).not.toHaveBeenCalled();
});

it('o ranking mostra quatro medidas e guarda o resto em Ver detalhes',async()=>{
  await montar([conferencia],vi.fn());
  const colunas=()=>host.querySelectorAll('[aria-label="Comparativo da conferência"] th').length;
  expect(colunas()).toBe(6);
  await clicar('Ver detalhes');
  expect(colunas()).toBe(10);
});

// L48 (27/12/2026): a foto já está no OneDrive; se só a gravação falha, repetir não sobe o arquivo de novo.
it('foto da correção enviada que não foi gravada é reaproveitada na nova tentativa, com a mesma evidência e a mesma chave',async()=>{
  vi.stubGlobal('Image',class{set src(_){queueMicrotask(()=>this.onload?.());}get naturalWidth(){return 100;}get naturalHeight(){return 100;}});
  HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>()=>{}});
  HTMLCanvasElement.prototype.toDataURL=()=>'data:image/jpeg;base64,EDITADA';
  api.enviar.mockReset();api.enviar.mockResolvedValue({url:'https://example.org/foto.jpg',item:{id:'od1'},path:'conferencia/foto.jpg'});
  const dispatchCommand=vi.fn(async()=>({ok:true})).mockResolvedValueOnce({ok:false,reason:'Sem conexão'});
  const comPendencia={...conferencia,pendencias:[{id:'p1',descricao:'Trinca no reboco',categoria:'acabamento',status:'aberta',responsavelAjusteId:'e1',fotos:[]}]};
  await act(async()=>root.render(<Conferencia data={{obras,usuarios,conferencias:[comPendencia]}} obraIdFixo="o1" showToast={vi.fn()} currentUser={{id:'e1',nome:'Eng. Bia',role:'engenheiro'}} dispatchCommand={dispatchCommand}/>));
  await act(async()=>host.querySelector('.conference-list-item').click());
  const camera=host.querySelector('.conference-correction-camera input[type="file"]')||host.querySelector('input[type="file"]');
  Object.defineProperty(camera,'files',{configurable:true,value:[new File(['x'],'foto.jpg',{type:'image/jpeg'})]});
  await act(async()=>{camera.dispatchEvent(new Event('change',{bubbles:true}));});
  await act(async()=>{await Promise.resolve();});
  await clicar('Enviar evidência');
  expect(api.enviar).toHaveBeenCalledTimes(1);
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  await clicar('Enviar evidência');
  expect(api.enviar).toHaveBeenCalledTimes(1);
  expect(dispatchCommand).toHaveBeenCalledTimes(2);
  const [primeiro,segundo]=[0,1].map(i=>comando(dispatchCommand,i,{conferencias:[comPendencia]}));
  expect(segundo).toEqual(primeiro);
  expect(primeiro.payload.fotos).toMatchObject([{id:'od1',url:'https://example.org/foto.jpg'}]);
  expect(botao('Enviar evidência')).toBeUndefined();
  vi.unstubAllGlobals();
});
