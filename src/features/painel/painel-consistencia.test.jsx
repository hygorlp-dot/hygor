// Dashboard × Modo TV (achados VG-3 e VG-4 da crítica de 24/12/2026): as duas telas
// respondem às mesmas perguntas com os mesmos números, e o Dashboard não repete pendência.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async original=>({
  ...(await original()),
  buscarResumoDiario:vi.fn(async()=>({ok:true,noticias:[]})),
  consultarCustoAcumuladoObras:vi.fn(async()=>({ok:true,obras:{}})),
}));

const {Dashboard}=await import('../dashboard/Dashboard.jsx');
const {PainelTV}=await import('./PainelTV.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const admin={id:'qa-admin',nome:'Administrador QA',role:'admin',active:true};
// Mesmo cenário das capturas da crítica: uma obra, uma pessoa sem ponto e sem PIX,
// um movimento sem conciliação e um lead sem próximo passo.
const dados=()=>({
  usuarios:[admin],
  obras:[{id:'obra-qa',name:'Residencial Alameda',status:'active'}],
  employees:[{id:'employee-qa',name:'Funcionário Exemplo',obraId:'obra-qa',status:'active'}],
  transacoes:[{id:'tr-qa',data:'2026-07-22',descricao:'Pagamento',valor:-2450,status:'pendente'}],
  comercial:{leads:[{id:'lead-qa',nome:'Cliente Exemplo',etapa:'novo',status:'ativo',responsavelId:admin.id}]},
  attendance:{},attendanceLocks:{},config:{},pedidos:[],medicoes:[],movEstoque:[],outrasDesp:[],despesasEmpresa:[],
});

const renderDashboard=async data=>{
  await act(async()=>root.render(<Dashboard data={data} update={vi.fn()} showToast={vi.fn()} onTab={vi.fn()} onAbrirObra={vi.fn()} ultimaSync={null} currentUser={admin} onBuscar={vi.fn()} onAtualizar={vi.fn()}/>));
  await act(async()=>{await Promise.resolve();});
};
const renderTV=async data=>{
  await act(async()=>root.render(<PainelTV data={data} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={['home','obras','ponto','ponto_geral','rdo','dre','dre_emp','tv','conc','com_leads','equipe']} currentUser={admin}/>));
  await act(async()=>{await Promise.resolve();});
};
const texto=el=>el.textContent.replace(/\s+/g,' ').trim();

it('o Modo TV mostra as mesmas obras em atenção e as mesmas pendências do Dashboard',async()=>{
  const data=dados();
  await renderDashboard(data);
  const placar=Object.fromEntries([...container.querySelectorAll('.gav-placar__item')].map(b=>[b.className.match(/is-(\w+)/)[1],Number(b.querySelector('b').textContent)]));
  const linhasPendencia=container.querySelectorAll('.dashboard-pendencias__item').length;
  const criticasDashboard=container.querySelectorAll('.dashboard-pendencias__item[data-critical="true"]').length;
  expect(placar.atencao+placar.critico).toBeGreaterThan(0);

  await renderTV(data);
  // Lê o resumo da TV pelo rótulo visível de cada indicador.
  const tv=rotulo=>{const cel=[...container.querySelectorAll('.arcd-tv-summary > div')].find(el=>el.firstChild?.textContent===rotulo);return cel?Number(cel.children[1].textContent):NaN;};
  expect(tv('Obras em atenção')).toBe(placar.atencao+placar.critico);
  expect(linhasPendencia).toBeGreaterThan(0);
  expect(tv('Pendências de hoje')).toBe(linhasPendencia);
  expect(texto(container.querySelector('.arcd-tv-summary'))).toContain(criticasDashboard===1?'1 crítica':`${criticasDashboard} críticas`);
  // Plural correto: nada de "1 ações".
  expect(texto(container.querySelector('.arcd-tv-summary'))).not.toMatch(/\b1 ações\b/);
});

// L3 (26/12/2026): a TV fazia a média simples das tarefas (70%); o Placar pondera (54,6%).
it('o Modo TV mostra o mesmo avanço do Placar do Dashboard',async()=>{
  const data={...dados(),planos:[{obraId:'obra-qa',tarefas:[
    {id:'t1',nome:'Fundação',inicio:'2026-06-01',fim:'2026-06-30',progresso:100},
    {id:'t2',nome:'Estrutura',inicio:'2026-07-01',fim:'2026-09-29',progresso:40},
  ]}]};
  await renderDashboard(data);
  expect(texto(container.querySelector('.gav'))).toContain('54,6% no plano');
  await renderTV(data);
  const cartao=texto(container.querySelector('.desktop-tv-work'));
  expect(cartao).toContain('54,6% executado');
  expect(cartao).not.toContain('70% executado');
  // Com medição oficial, as duas telas passam a mostrar o medido.
  await renderTV({...data,medicoes:[{obraId:'obra-qa',tipo:'percentual',percentualAcumulado:30}]});
  expect(texto(container.querySelector('.desktop-tv-work'))).toContain('30% executado');
});

it('o Dashboard lista cada pendência uma vez e o resumo conta a mesma lista',async()=>{
  await renderDashboard(dados());
  const pagina=texto(container);
  // Antes, cada uma aparecia em "Atenção agora", "Principais pendências" e "Minhas tarefas".
  for(const titulo of ['Fechamento diário do ponto','Diário de obra do dia','Movimentos sem conciliação','Leads sem próximo passo'])
    expect(pagina.split(titulo).length-1,titulo).toBe(1);
  const titulos=[...container.querySelectorAll('.dashboard-pendencias__detalhe > strong')].map(el=>el.firstChild.textContent.trim());
  for(const titulo of titulos)expect(pagina.split(titulo).length-1,titulo).toBe(1);
  expect(container.textContent).not.toContain('Minhas tarefas por registro');
  expect(container.textContent).not.toContain('Outras pendências');
  // O alerta executivo do lead repetia a linha da fila; agora fica só a da fila.
  expect(pagina).not.toMatch(/lead\(s\)|sem proxima atividade/);
  const criticasNaLista=container.querySelectorAll('.dashboard-pendencias__item[data-critical="true"]').length;
  expect(texto(container.querySelector('[data-testid="pendencias-resumo"]'))).toBe(`${titulos.length} pendências no seu acesso hoje · ${criticasNaLista===1?'1 crítica':`${criticasNaLista} críticas`}`);
});

// Uma entrada só para buscar obra no Placar; a pendência de hoje fica fora da faixa do mês.
it('o Dashboard tem um campo só para buscar obra e não repete a pendência de hoje na faixa do mês',async()=>{
  await renderDashboard(dados());
  expect([...container.querySelectorAll('button')].some(b=>b.textContent.includes('Buscar obra no placar'))).toBe(false);
  const campos=[...container.querySelectorAll('input[type="search"]')].filter(i=>i.id==='buscar-obra-no-placar');
  expect(campos).toHaveLength(1);
  const rotulos=[...container.querySelectorAll('.dashboard-kpi__label')].map(el=>el.textContent);
  expect(rotulos).toContain('Resultado por competência');
  expect(rotulos.join()).not.toContain('Pendências');
});

it('o Modo TV diz se a rotação está pausada ou ligada',async()=>{
  // Com uma página só não há rotação, nem estado para mostrar.
  await renderTV(dados());
  expect(container.querySelector('.arcd-tv-rotation-state')).toBeNull();
  await renderTV({...dados(),obras:Array.from({length:6},(_,i)=>({id:`obra-${i}`,name:`Obra ${i}`,status:'active'}))});
  const estado=()=>container.querySelector('.arcd-tv-rotation-state');
  const inicial=estado().textContent;
  const botao=[...container.querySelectorAll('button')].find(b=>/rotação/.test(b.textContent));
  await act(async()=>botao.click());
  expect(estado().textContent).not.toBe(inicial);
  expect([inicial,estado().textContent].sort()).toEqual(['Rotação ligada · troca de página a cada 12 s','Rotação pausada']);
  expect(botao.textContent).toBe(estado().textContent==='Rotação pausada'?'Retomar rotação':'Pausar rotação');
});
