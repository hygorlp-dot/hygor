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

const obraTV=(id,extra={})=>({id,name:`Obra ${id}`,status:'active',...extra});
const abrirTV=(obras,props={})=>act(async()=>root.render(<PainelTV data={{obras,employees:[],planos:[],rdos:[],conferencias:[],qualidadeRegistros:[],solicitacoesCompra:[]}} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={[]} {...props}/>));

it('painel da TV avisa quando os dados pararam de atualizar',async()=>{
  await abrirTV([],{ultimaSync:new Date()});
  expect(container.textContent).not.toContain('Sem atualizar');
  await abrirTV([],{ultimaSync:new Date(Date.now()-12*60000)});
  expect(container.querySelector('.arcd-tv-footer [data-tone="warning"]').textContent).toMatch(/Sem atualizar há 1[12] minutos/);
});

it('painel da TV só oferece rotação quando há o que girar, e as setas trocam a página',async()=>{
  await abrirTV([obraTV('1')]);
  expect(botao('rotação')).toBeUndefined();
  await abrirTV(['1','2','3','4','5'].map(id=>obraTV(id)));
  expect(botao('rotação')).toBeTruthy();
  expect(container.textContent).toContain('Página 1 de');
  await act(async()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));});
  expect(container.textContent).toContain('Página 2 de');
  await act(async()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));});
  expect(botao('Retomar rotação')||botao('Pausar rotação')).toBeTruthy();
});

it('painel da TV fala em equipe da obra, marca a pausada e não repete o diário pendente no rodapé',async()=>{
  // A pausada tem atividade atrasada (alerta próprio); a ativa só deve o diário de hoje.
  await act(async()=>root.render(<PainelTV data={{obras:[obraTV('1',{status:'paused',engineer:'Rui'}),obraTV('2')],employees:[{id:'e',active:true,obra:'1'},{id:'f',active:true,obra:'2'}],planos:[{obraId:'1',tarefas:[{id:'t',nome:'Reboco',inicio:'2020-01-01',fim:'2020-01-31',progresso:10}]}],rdos:[],conferencias:[],qualidadeRegistros:[],solicitacoesCompra:[]}} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={[]}/>));
  const cartoes=Object.fromEntries([...container.querySelectorAll('.desktop-tv-work')].map(el=>[el.querySelector('h2').textContent,el]));
  const pausada=cartoes['Obra 1'],ativa=cartoes['Obra 2'];
  expect(pausada.textContent).toContain('Pausada · 1 pessoa na equipe');
  // L12: obra pausada não tem diário esperado, mesmo com gente lotada.
  expect(pausada.textContent).toContain('Diário de obraNão esperado (pausada)');
  expect(ativa.textContent).toContain('Diário de obraPendente');
  for(const cartao of [pausada,ativa]){
    expect(cartao.textContent).not.toContain('Diário de hoje pendente');
    expect(cartao.querySelector('footer').textContent).not.toContain('Sem pendências');
  }
});

it('painel da TV avisa quando o navegador recusa a tela cheia',async()=>{
  await abrirTV([obraTV('1')]);
  await act(async()=>container.querySelector('[aria-label="Abrir em tela cheia"]').click());
  expect(container.querySelector('.arcd-tv-footer').textContent).toContain('não abriu a tela cheia');
});
