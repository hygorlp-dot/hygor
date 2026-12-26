import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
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
