// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';
import Obras from './ObrasCarteira.jsx';

vi.mock('../../../api.js',async original=>({...await original(),statusOneDrive:vi.fn(async()=>({ok:false})),criarEstruturaOneDrive:vi.fn()}));
import {criarEstruturaOneDrive,statusOneDrive} from '../../../api.js';
let host,root,dispatchCommand,onAbrirObra;
const largura=window.innerWidth;
const fases=[{id:'f1',nome:'Estudo',cor:'#0D47A1',ordem:0},{id:'f2',nome:'Obra',cor:'#1E6B31',ordem:1}];
const obras=[{id:'o1',name:'Zeta',status:'active',faseId:'f2',contractValue:100},{id:'o2',name:'Alfa',status:'active',faseId:'f2',contractValue:50}];
const botao=nome=>[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()===nome||b.getAttribute('aria-label')===nome).at(-1);
beforeEach(async()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  window.innerWidth=1440;
  dispatchCommand=vi.fn(async()=>({ok:true}));
  onAbrirObra=vi.fn();
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
  await act(async()=>root.render(<><Obras onAbrirObra={onAbrirObra} data={{obras,fases,fasesVersion:3,employees:[],usuarios:[]}} update={vi.fn()} dispatchCommand={dispatchCommand} showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}}/><ConfirmacaoHost/></>));
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();window.innerWidth=largura;});

it('ordenar por nome muda a sequência dos cartões',async()=>{
  const nomes=()=>[...host.querySelectorAll('article h2')].map(h=>h.textContent);
  expect(nomes()).toEqual(['Zeta','Alfa']);
  const ordem=host.querySelector('select[aria-label="Ordenar obras"]');
  await act(async()=>{ordem.value='nome';ordem.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(nomes()).toEqual(['Alfa','Zeta']);
});

it('excluir fase diz para onde vão as obras e preserva fase criada enquanto a pergunta estava aberta',async()=>{
  await act(async()=>botao('Quadro por fase').click());
  await act(async()=>botao('Excluir fase').click());
  expect(document.body.textContent).toContain('As 2 obras desta coluna vão para "Estudo"');
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>botao('Excluir fase').click());
  const comando=dispatchCommand.mock.calls[0][0]({fases:[...fases,{id:'f3',nome:'Nova',ordem:2}],fasesVersion:4});
  expect(comando.expectedVersion).toBe(4);
  expect(comando.payload.phases.map(f=>f.id)).toEqual(['f1','f3']);
});

const escrever=async(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});

it('no quadro, a busca filtra os cartões, o nome abre a obra e a exclusão da fase conta todas',async()=>{
  await act(async()=>botao('Quadro por fase').click());
  await escrever(host.querySelector('input[aria-label="Buscar obras"]'),'alf');
  expect(botao('Alfa')).toBeTruthy();
  expect(botao('Zeta')).toBeUndefined();
  expect(host.textContent).toContain('1 obra de 2');
  await act(async()=>botao('Alfa').click());
  expect(onAbrirObra).toHaveBeenCalledWith('o2');
  await act(async()=>botao('Excluir fase').click());
  expect(document.body.textContent).toContain('As 2 obras desta coluna vão para "Estudo"');
});

it('mover pelo menu do cartão envia a obra vigente com a nova fase',async()=>{
  await act(async()=>botao('Quadro por fase').click());
  const menu=host.querySelector('summary[aria-label="Mover ou editar obra"]').closest('details');
  await act(async()=>[...menu.querySelectorAll('button')].find(b=>b.textContent.trim()==='Estudo').click());
  expect(dispatchCommand.mock.calls[0][0]({obras,fases}).payload.project).toMatchObject({faseId:'f1'});
});

it('busca sem resultado oferece Limpar filtros',async()=>{
  await escrever(host.querySelector('input[aria-label="Buscar obras"]'),'xyz');
  await act(async()=>botao('Limpar filtros').click());
  expect(host.querySelectorAll('article')).toHaveLength(2);
});

it('fase sem nome acusa no próprio campo',async()=>{
  await act(async()=>botao('Quadro por fase').click());
  await act(async()=>botao('+ Nova fase').click());
  await act(async()=>botao('Salvar').click());
  expect(document.querySelector('[role="dialog"] [aria-invalid="true"]')).toBeTruthy();
  expect(dispatchCommand).not.toHaveBeenCalled();
});

it('cadastro inválido leva ao primeiro campo com erro',async()=>{
  await act(async()=>botao('Nova obra').click());
  const dialogo=document.querySelector('[role=dialog]');
  await act(async()=>{[...dialogo.querySelectorAll('button')].filter(b=>b.dataset.mrcRole==='primary').at(-1).click();});await act(()=>new Promise(r=>setTimeout(r,40)));
  expect(document.activeElement).toBe(dialogo.querySelector('[aria-invalid="true"]'));
  expect(document.activeElement.tagName).not.toBe('BODY');
});

it('enquanto a mudança de fase é gravada, o cartão fica ocupado e um segundo movimento não é enviado',async()=>{
  let responder;dispatchCommand.mockImplementationOnce(()=>new Promise(r=>{responder=r;}));
  await act(async()=>botao('Quadro por fase').click());
  await act(async()=>botao('Estudo').click());
  expect(host.querySelectorAll('[aria-busy="true"]')).toHaveLength(1);
  await act(async()=>botao('Estudo').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  await act(async()=>responder({ok:true}));
  expect(host.querySelector('[aria-busy="true"]')).toBeNull();
});

// L18 (27/12/2026): a resposta se perde, a pessoa salva de novo e o segundo envio leva o mesmo id (e a mesma chave).
const noDialogo=rotulo=>{const d=[...document.querySelectorAll('[role=dialog]')].at(-1),l=[...d.querySelectorAll('label')].find(x=>x.textContent.trim().startsWith(rotulo));return document.getElementById(l.htmlFor);};
const principal=()=>[...[...document.querySelectorAll('[role=dialog]')].at(-1).querySelectorAll('button')].filter(b=>b.dataset.mrcRole==='primary').at(-1);
it('obra nova e cliente contratual que perderam a resposta são reenviados com o mesmo id e nascem uma vez só',async()=>{
  const update=vi.fn(async()=>({ok:false}));
  await act(async()=>root.render(<><Obras onAbrirObra={onAbrirObra} data={{obras,fases,fasesVersion:3,employees:[],usuarios:[]}} update={update} dispatchCommand={dispatchCommand} showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}}/><ConfirmacaoHost/></>));
  await act(async()=>botao('Nova obra').click());
  await act(async()=>[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Cliente').click());
  for(const [rotulo,valor] of [['Nome completo','Ana Lima'],['CPF','52998224725'],['Telefone','81999990000'],['E-mail','ana@exemplo.com'],['Logradouro','Rua A'],['Número','10'],['Cidade','Caruaru'],['UF','PE']])await escrever(noDialogo(rotulo),valor);
  await act(async()=>botao('Salvar cliente').click());
  update.mockResolvedValue({ok:true});
  await act(async()=>botao('Salvar cliente').click());
  const clientes=update.mock.calls.map(([d])=>d.comercial.clientes);
  expect(clientes).toHaveLength(2);
  expect(clientes[0]).toHaveLength(1);
  expect(clientes[0][0].id).toBeTruthy();
  expect(clientes[1][0].id).toBe(clientes[0][0].id);

  await escrever(noDialogo('Nome'),'Casa Nova');await escrever(noDialogo('Início do contrato'),'2027-01-04');await escrever(noDialogo('Total de parcelas'),'12');
  dispatchCommand.mockResolvedValueOnce({ok:false,reason:'Sem conexão.'});
  await act(async()=>principal().click());await act(async()=>principal().click());
  expect(document.querySelector('[role=dialog]')).toBeTruthy();
  await act(async()=>principal().click());
  const comandos=dispatchCommand.mock.calls.map(([montar])=>montar({obras}));
  expect(comandos).toHaveLength(2);
  expect(comandos[1].idempotencyKey).toBe(comandos[0].idempotencyKey);
  expect(comandos[1].payload.project.id).toBe(comandos[0].payload.project.id);
  expect(comandos[0].payload.project.id).toBeTruthy();
  expect(document.querySelector('[role=dialog]')).toBeNull();
});

// Revisão da Etapa 2: o cliente da primeira tentativa já está na lista local; salvar de novo atualiza, não anexa.
it('cliente contratual já aplicado na lista é atualizado na nova tentativa, sem entrar duas vezes',async()=>{
  const update=vi.fn(async()=>({ok:false}));
  const tela=clientes=><><Obras onAbrirObra={onAbrirObra} data={{obras,fases,fasesVersion:3,employees:[],usuarios:[],comercial:{clientes}}} update={update} dispatchCommand={dispatchCommand} showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}}/><ConfirmacaoHost/></>;
  await act(async()=>root.render(tela([])));
  await act(async()=>botao('Nova obra').click());
  await act(async()=>[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Cliente').click());
  for(const [rotulo,valor] of [['Nome completo','Ana Lima'],['CPF','52998224725'],['Telefone','81999990000'],['E-mail','ana@exemplo.com'],['Logradouro','Rua A'],['Número','10'],['Cidade','Caruaru'],['UF','PE']])await escrever(noDialogo(rotulo),valor);
  await act(async()=>botao('Salvar cliente').click());
  await act(async()=>root.render(tela(update.mock.calls[0][0].comercial.clientes)));
  await act(async()=>botao('Salvar cliente').click());
  expect(update.mock.calls[1][0].comercial.clientes).toHaveLength(1);
});

// Revisão da Etapa 2: a pasta do OneDrive entra na chave; com a pasta criada só na segunda tentativa, é outro comando.
it('obra nova cuja pasta do OneDrive só foi criada na nova tentativa vai com outra chave e o mesmo id',async()=>{
  statusOneDrive.mockResolvedValue({ok:true});
  criarEstruturaOneDrive.mockResolvedValueOnce({ok:false,error:'fora do ar'}).mockResolvedValue({ok:true,driveId:'d1',folderId:'p1',folders:{},webUrl:'https://example.org/p1'});
  await act(async()=>root.render(<><Obras key="onedrive" onAbrirObra={onAbrirObra} data={{obras,fases,fasesVersion:3,employees:[],usuarios:[]}} update={vi.fn()} dispatchCommand={dispatchCommand} showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}}/><ConfirmacaoHost/></>));
  await act(async()=>botao('Nova obra').click());
  await escrever(noDialogo('Nome'),'Casa Nova');await escrever(noDialogo('Início do contrato'),'2027-01-04');await escrever(noDialogo('Total de parcelas'),'12');
  dispatchCommand.mockResolvedValueOnce({ok:false,reason:'Sem conexão.'});
  await act(async()=>principal().click());await act(async()=>principal().click());await act(async()=>principal().click());
  const [primeiro,segundo]=dispatchCommand.mock.calls.map(([montar])=>montar({obras}));
  expect(dispatchCommand).toHaveBeenCalledTimes(2);
  expect(primeiro.payload.project.oneDriveFolderId).toBeFalsy();
  expect(segundo.payload.project).toMatchObject({id:primeiro.payload.project.id,oneDriveFolderId:'p1'});
  expect(segundo.idempotencyKey).not.toBe(primeiro.idempotencyKey);
  statusOneDrive.mockResolvedValue({ok:false});
});
