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
const kpi=rotulo=>{const card=[...container.querySelectorAll('.dashboard-kpi')].find(el=>el.querySelector('.dashboard-kpi__label')?.textContent===rotulo);return {valor:Number(card.querySelector('.dashboard-kpi__value').textContent),detalhe:texto(card.querySelector('.dashboard-kpi__detail'))};};

it('o Modo TV mostra as mesmas obras em atenção e as mesmas pendências do Dashboard',async()=>{
  const data=dados();
  await renderDashboard(data);
  const placar=Object.fromEntries([...container.querySelectorAll('.gav-placar__item')].map(b=>[b.className.match(/is-(\w+)/)[1],Number(b.querySelector('b').textContent)]));
  const linhasPendencia=container.querySelectorAll('.dashboard-pendencias__item').length;
  const criticasDashboard=kpi('Pendências críticas hoje').valor;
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

it('o Dashboard lista cada pendência uma vez e o indicador de críticas conta a mesma lista',async()=>{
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
  const {valor,detalhe}=kpi('Pendências críticas hoje');
  expect(valor).toBe(criticasNaLista);
  expect(detalhe).toContain(`de ${titulos.length} pendências`);
  // Crítica de 25/12/2026: dentro da faixa do mês, o indicador diz que é de hoje.
  expect(detalhe).toContain('Não muda com o mês');
  expect(texto(container.querySelector('[data-testid="pendencias-resumo"]'))).toBe(`${titulos.length} pendências no seu acesso hoje · ${criticasNaLista===1?'1 crítica':`${criticasNaLista} críticas`}`);
});

// Crítica de 25/12/2026: uma entrada só para buscar obra no Placar; a pendência de hoje diz que é de hoje.
it('o Dashboard tem um campo só para buscar obra e o indicador de pendências diz que é de hoje',async()=>{
  await renderDashboard(dados());
  expect([...container.querySelectorAll('button')].some(b=>b.textContent.includes('Buscar obra no placar'))).toBe(false);
  const campos=[...container.querySelectorAll('input[type="search"]')].filter(i=>i.id==='buscar-obra-no-placar');
  expect(campos).toHaveLength(1);
  expect(container.querySelector('.dashboard-kpi__label')&&[...container.querySelectorAll('.dashboard-kpi__label')].map(el=>el.textContent)).toContain('Pendências críticas hoje');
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
