import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {CalendarioEmpresa} from './CalendarioEmpresa.jsx';
import {PainelTV} from './PainelTV.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});
const botao=texto=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(texto));

it('calendário não grava evento sem título',async()=>{
  const update=vi.fn(),showToast=vi.fn();
  await act(async()=>root.render(<CalendarioEmpresa data={{eventosEmpresa:[]}} update={update} showToast={showToast} currentUser={{id:'a',nome:'Admin'}}/>));
  await act(async()=>botao('Novo evento').click());
  await act(async()=>[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent.trim()==='Salvar').click());
  expect(showToast).toHaveBeenCalledWith('Informe o título do evento.','error');
  expect(update).not.toHaveBeenCalled();
});

it('painel da TV só mostra a aba de equipe a quem tem acesso',async()=>{
  const data={obras:[],funcionarios:[],attendance:{},scheduleActivities:[],qualidadeRegistros:[],pedidos:[],solicitacoesCompra:[]};
  await act(async()=>root.render(<PainelTV data={data} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={[]}/>));
  const semEquipe=container.querySelectorAll('[role="tab"]').length;
  await act(async()=>root.render(<PainelTV data={data} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={['equipe_obras']}/>));
  expect(container.querySelectorAll('[role="tab"]').length).toBe(semEquipe+1);
});
