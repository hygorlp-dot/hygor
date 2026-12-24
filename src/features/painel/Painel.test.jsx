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

it('painel da TV usa os tokens --arcd-tv-* e o dourado da marca, sem o dourado antigo nem pretos soltos (F19)',async()=>{
  const data={obras:[{id:'o1',name:'Obra A',status:'active'}],employees:[],planos:[],rdos:[],conferencias:[],qualidadeRegistros:[],solicitacoesCompra:[]};
  await act(async()=>root.render(<PainelTV data={data} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={[]}/>));
  const estilos=[...container.querySelectorAll('[style]')].map(e=>e.getAttribute('style'));
  // Desde VG-10 o cartão é o mesmo em todas as larguras (antes o celular tinha outro).
  expect(container.querySelector('article.desktop-tv-work')).not.toBeNull();
  const raiz=container.querySelector('.arcd-tv').getAttribute('style');
  expect(raiz).toContain('var(--mrc-gold)');
  expect(raiz).toContain('var(--arcd-tv-canvas)');
  // Valores antigos, como o jsdom os serializa: dourado #D4AF37 e pretos/brancos translúcidos fixos.
  const antigos=['212, 175, 55','212,175,55','17, 20, 18','27, 28, 24','23, 26, 23','14, 16, 15','rgba(0, 0, 0','rgba(4, 5, 6','rgba(5, 8, 10','rgba(6, 8, 9','rgba(255, 255, 255','rgba(245, 243, 238','rgba(18, 18, 18','#000'];
  for(const estilo of estilos)for(const antigo of antigos)expect(estilo,`${antigo} em: ${estilo}`).not.toContain(antigo);
});
