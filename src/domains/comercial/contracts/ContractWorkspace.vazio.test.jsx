import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';
import ContractWorkspacePadrao,{ContractWorkspace as Nomeado} from './ContractWorkspace.jsx';

const ContractWorkspace=Nomeado||ContractWorkspacePadrao;
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let host,root;
beforeEach(()=>{host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(()=>{act(()=>root.unmount());host.remove();});
const admin={id:'a',nome:'Admin',role:'admin'};
const contrato=i=>({id:`c${i}`,number:`CT-${i}`,titulo:`Contrato ${i}`,status:'rascunho',revision:1,modelo:{name:'Administração',version:1},partes:[],createdAt:`2026-12-${String(i+1).padStart(2,'0')}T10:00:00Z`,createdById:'a',responsavelId:'a'});
const montar=(data,user=admin)=>act(async()=>root.render(<ContractWorkspace data={{obras:[],usuarios:[admin],comercial:{},...data}} currentUser={user} dispatchCommand={vi.fn()} showToast={vi.fn()} legacyContracts={[]} onLegacyOpen={vi.fn()}/>));
const botao=nome=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);

it('sem contrato, o vazio leva ao cadastro; os modelos abrem e voltam por botão, só para o administrador',async()=>{
  await montar({commercialContractRecords:[]});
  expect(host.textContent).toContain('Nenhum contrato cadastrado');
  expect(host.querySelector('section[data-state=empty] button').textContent.trim()).toBe('Novo contrato');
  // Sem contrato não há o que pesquisar nem filtrar.
  expect(host.textContent).not.toContain('Pesquisar contrato');
  await act(async()=>botao('Modelos de contrato').click());
  expect(botao('Editar cadastro da contratada')).toBeTruthy();
  await act(async()=>botao('Voltar aos contratos').click());
  expect(botao('Novo contrato')).toBeTruthy();
});

it('a lista mostra os contratos mais recentes primeiro e divide em páginas',async()=>{
  await montar({commercialContractRecords:Array.from({length:14},(_,i)=>contrato(i))});
  const linhas=()=>[...host.querySelectorAll('.contract-record-row')];
  expect(linhas()).toHaveLength(12);
  expect(linhas()[0].textContent).toContain('CT-13');
  await act(async()=>[...host.querySelectorAll('button')].find(b=>/Próxima/.test(b.textContent+b.getAttribute('aria-label'))).click());
  expect(linhas()).toHaveLength(2);
});

it('o editor não oferece botões de emissão que nunca funcionam',async()=>{
  await montar({commercialContractRecords:[]});
  await act(async()=>botao('Novo contrato').click());
  const textos=[...document.querySelectorAll('[role=dialog] button')].map(b=>b.textContent.trim());
  expect(textos).toContain('Salvar rascunho');
  expect(textos).not.toContain('Gerar PDF');
  expect(textos).not.toContain('Exportar DOCX');
});

it('sem contrato há um só Novo contrato, e o caminho do PDF fica à vista',async()=>{
  await montar({commercialContractRecords:[]});
  expect([...host.querySelectorAll('button')].filter(b=>b.textContent.trim()==='Novo contrato')).toHaveLength(1);
  expect(host.textContent).toContain('O PDF é preparado fora do ERP e vinculado aqui.');
});

it('em conflito, copia o que foi digitado e abre a versão atual só depois de confirmar',async()=>{
  const linha={...contrato(1),version:1,dados:{obra:{},comercial:{},prazos:{}},confirmacoes:{},contratada:{},anexos:[]};
  const dispatch=vi.fn(async()=>({ok:false,reason:'O contrato mudou desde a abertura.'})),writeText=vi.fn(async()=>{});
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}});
  const mostrar=row=>act(async()=>root.render(<><ContractWorkspace data={{obras:[],usuarios:[admin],comercial:{},commercialContractRecords:[row]}} currentUser={admin} dispatchCommand={dispatch} showToast={vi.fn()}/><ConfirmacaoHost/></>));
  await mostrar(linha);
  await act(async()=>botao('Abrir contrato').click());
  const dialogo=()=>document.querySelector('[role=dialog]'),no=(raiz,nome)=>[...raiz.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);
  const titulo=()=>[...dialogo().querySelectorAll('input')].find(i=>/^(Contrato 1|Meu título|Título da colega)$/.test(i.value));
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(titulo(),'Meu título');titulo().dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>no(dialogo(),'Salvar rascunho').click());
  expect(no(dialogo(),'Abrir versão atual')).toBeUndefined();
  await mostrar({...linha,version:2,titulo:'Título da colega'});
  await act(async()=>no(dialogo(),'Copiar meus dados').click());
  expect(writeText.mock.calls[0][0]).toContain('Título: Meu título');
  await act(async()=>no(dialogo(),'Abrir versão atual').click());
  const pergunta=[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].find(d=>d.textContent.includes('Abrir a versão atual do contrato?'));
  expect(titulo().value).toBe('Meu título');
  await act(async()=>no(pergunta,'Abrir versão atual').click());
  expect(titulo().value).toBe('Título da colega');
});

it('cancelar, encerrar e abrir nova revisão pedem motivo e confirmação com o nome do contrato',async()=>{
  const abrir=async status=>{
    const linha={...contrato(1),status,version:1,dados:{obra:{},comercial:{},prazos:{}},confirmacoes:{},contratada:{},anexos:[]};
    const dispatch=vi.fn(async()=>({ok:false,reason:'Recusado pelo servidor.'}));
    await act(async()=>root.render(null));
    await act(async()=>root.render(<><ContractWorkspace data={{obras:[],usuarios:[admin],comercial:{},commercialContractRecords:[linha]}} currentUser={admin} dispatchCommand={dispatch} showToast={vi.fn()}/><ConfirmacaoHost/></>));
    await act(async()=>botao('Abrir contrato').click());
    return dispatch;
  };
  const dialogos=()=>[...document.querySelectorAll('[role=dialog],[role=alertdialog]')];
  const no=(raiz,nome)=>[...raiz.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);
  for(const [status,nome,titulo,enviado] of [
    ['rascunho','Cancelar contrato','Cancelar CT-1 · Contrato 1?',{status:'cancelado'}],
    ['assinado','Encerrar contrato','Encerrar CT-1 · Contrato 1?',{status:'encerrado'}],
    ['aprovado','Abrir nova revisão','Abrir nova revisão de CT-1 · Contrato 1?',{}],
  ]){
    const dispatch=await abrir(status),editor=dialogos()[0],motivo=[...editor.querySelectorAll('textarea')].at(-1);
    expect(editor.textContent).toContain('Escreva o motivo para liberar:');
    expect(motivo.compareDocumentPosition(no(editor,nome))&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(no(editor,nome).disabled||no(editor,nome).getAttribute('aria-disabled')==='true').toBe(true);
    await act(async()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(motivo,'Pedido do cliente');motivo.dispatchEvent(new Event('input',{bubbles:true}));});
    await act(async()=>no(editor,nome).click());
    const pergunta=dialogos().find(d=>d.textContent.includes(titulo));
    expect(pergunta).toBeTruthy();
    expect(dispatch).not.toHaveBeenCalled();
    await act(async()=>no(pergunta,nome).click());
    expect(dispatch.mock.calls[0][0]().payload).toEqual({id:'c1',reason:'Pedido do cliente',...enviado});
  }
});
