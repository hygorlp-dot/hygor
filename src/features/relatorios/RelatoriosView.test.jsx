import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const xlsx = vi.hoisted(() => ({ carregar: vi.fn() }));
vi.mock('../../legacy/files.js', async importOriginal => ({ ...await importOriginal(), carregarXLSX: xlsx.carregar }));
vi.mock('../../components/charts/RelatoriosChartPanel.jsx', () => ({ default: () => null }));
import RelatoriosView from './RelatoriosView.jsx';
import { WorkflowContext } from '../workflow/WorkflowNavigation.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let container, root;
beforeEach(() => { container = document.createElement('div'); document.body.append(container); root = createRoot(container); xlsx.carregar.mockReset(); });
afterEach(() => { act(() => root.unmount()); container.remove(); });
const data = { obras: [{ id: 'o1', name: 'Alameda', areaM2: 100 }, { id: 'o2', name: 'Horizonte' }], employees: [], attendance: {}, config: {} };
const botao = texto => [...container.querySelectorAll('button')].find(b => b.textContent.includes(texto));
const render = showToast => act(async () => root.render(<RelatoriosView data={data} showToast={showToast} currentUser={{ id: 'e', role: 'engenheiro' }}/>));

it('a obra é destacada por um botão que também desfaz o destaque', async () => {
  await render(vi.fn());
  await act(async () => botao('Alameda').click());
  expect(botao('Alameda').getAttribute('aria-pressed')).toBe('true');
  await act(async () => botao('Alameda').click());
  expect(botao('Alameda').getAttribute('aria-pressed')).toBe('false');
  expect([...container.querySelectorAll('.mrc-kpi__label')].map(l=>l.textContent)).toEqual(expect.arrayContaining(['Faltas','Dias sem ponto']));
  expect(container.textContent).not.toContain('Registros críticos');
});

it('a obra destacada leva ao DRE e ao ponto dela, no mês do relatório', async () => {
  const navigate = vi.fn();
  await act(async () => root.render(<WorkflowContext.Provider value={{ navigate, scopes: {}, intent: null }}>
    <RelatoriosView data={data} showToast={vi.fn()} currentUser={{ id: 'a', role: 'admin' }}/></WorkflowContext.Provider>));
  // O título vem antes das áreas: a projeção é uma aba da mesma tela.
  expect(container.textContent.indexOf('Relatórios')).toBeLessThan(container.textContent.indexOf('Projeção de mão de obra'));
  expect(botao('Abrir DRE da obra')).toBeUndefined();
  await act(async () => botao('Alameda').click());
  await act(async () => botao('Abrir DRE da obra').click());
  expect(navigate).toHaveBeenCalledWith('dre', expect.objectContaining({ obraId: 'o1' }));
  expect(botao('Abrir ponto')).toBeTruthy();
  expect(container.textContent).not.toContain('0 meios períodos');
});

it('exportar mostra andamento, ignora o segundo clique e avisa quando falha', async () => {
  let falhar;
  xlsx.carregar.mockImplementation(() => new Promise((_, reject) => { falhar = reject; }));
  const showToast = vi.fn();
  await render(showToast);
  const exportar = botao('Exportar Excel');
  await act(async () => { exportar.click(); });
  expect(botao('Gerando…').getAttribute('aria-busy')).toBe('true');
  await act(async () => { exportar.click(); });
  expect(xlsx.carregar).toHaveBeenCalledTimes(1);
  await act(async () => { falhar(new Error('sem rede')); });
  expect(showToast).toHaveBeenCalledWith('Não foi possível gerar o Excel. Tente de novo.', 'error');
  expect(botao('Exportar Excel').disabled).toBe(false);
});

it('os rótulos dizem que é mão de obra e a diferença entre os dois totais',async()=>{
  await render(vi.fn());
  const texto=container.textContent;
  expect(texto).toContain('Maiores custos de mão de obra do mês, por profissional');
  expect(texto).toContain('Nenhum custo de mão de obra lançado no período');
  expect(texto).toContain('confira o custo completo no DRE obras');
  expect(texto).not.toContain('Maiores custos do mês');
  expect(texto).toContain('Mão de obra com VT/VR');
  expect(texto).toContain('Com encargos e provisões');
  expect(texto).not.toContain('Custo total de mão de obra');
});

it('Mês anterior e Próximo mês mudam o mês do relatório, inclusive na virada do ano',async()=>{
  await render(vi.fn());
  const mes=[...container.querySelectorAll('select')].find(s=>s.labels[0]?.textContent.includes('Mês do relatório'));
  const agora=new Date(),valor=delta=>{const d=new Date(agora.getFullYear(),agora.getMonth()+delta,1);return `${d.getFullYear()}-${d.getMonth()}`;};
  await act(async()=>botao('Próximo mês').click());
  expect(mes.value).toBe(valor(1));
  await act(async()=>botao('Mês anterior').click());await act(async()=>botao('Mês anterior').click());
  expect(mes.value).toBe(valor(-1));
  while(!botao('Mês anterior').disabled)await act(async()=>botao('Mês anterior').click());
  expect(mes.value).toBe(`${agora.getFullYear()-1}-0`);
});

it('ao sair e voltar, mês e visão continuam os escolhidos, e mês futuro é avisado',async()=>{
  const views=new Map();
  const abrir=()=>act(async()=>root.render(<WorkflowContext.Provider value={{navigate:vi.fn(),scopes:{},intent:null,views}}>
    <RelatoriosView data={data} showToast={vi.fn()} currentUser={{id:'e',role:'engenheiro'}}/></WorkflowContext.Provider>));
  const mes=()=>[...container.querySelectorAll('select')].find(s=>s.labels[0]?.textContent.includes('Mês do relatório'));
  await abrir();
  expect(container.textContent).not.toContain('Este mês ainda não começou');
  await act(async()=>botao('Próximo mês').click());
  expect(container.textContent).toContain('Este mês ainda não começou');
  const escolhido=mes().value;
  await act(async()=>botao('Relatório executivo').click());
  await act(async()=>root.render(null));
  await abrir();
  expect(mes().value).toBe(escolhido);
  expect(container.textContent).toContain('Visão consolidada de receita, custo e resultado por obra.');
});

// L2 (26/12/2026): a lista por profissional usa o custo da folha e do DRE e soma o indicador.
it('a lista por profissional inclui encargos e feriado e soma o indicador, no total e por obra',async()=>{
  const {laborByEmployeeScenario}=await import('../../fixtures/labor-by-employee.js');
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,10,25,12));
  try{
    await act(async()=>root.render(<RelatoriosView data={laborByEmployeeScenario()} showToast={vi.fn()} currentUser={{id:'a',role:'admin'}}/>));
    const reais=texto=>Number(texto.replace(/[^\d,-]/g,'').replace(',','.'));
    const indicador=()=>reais([...container.querySelectorAll('.mrc-kpi-strip__item')].find(k=>k.textContent.includes('Mão de obra com VT/VR')).querySelector('.mrc-kpi__value').textContent);
    const linhas=()=>[...[...container.querySelectorAll('h3')].find(h=>h.textContent.includes('por profissional')).parentElement.querySelectorAll(':scope > div')]
      .map(l=>[l.querySelector('p').textContent,reais(l.lastElementChild.textContent)]);
    // Ana: (2 dias + 2 feriados) × R$ 100 × 1,20 = R$ 480 (antes, R$ 400 sem encargo).
    // Bruno: salário de R$ 2.100 × 1,6029 = R$ 3.366,18 (antes, fora da lista por não ter diária).
    expect(linhas()).toEqual([['Bruno Mensalista',3366.18],['Ana Diarista',480]]);
    expect(indicador()).toBe(3846.18);
    expect(linhas().reduce((t,[,v])=>t+v,0)).toBeCloseTo(indicador(),2);
    // A obra do recorte vem da Obra em foco, no topo.
    const {setWorkContextObra}=await import('../workflow/work-context.js');
    await act(async()=>setWorkContextObra('o2'));
    // Na Horizonte, Ana tem um dia e o feriado de 20/11, pago pela obra do último dia trabalhado.
    expect(linhas()).toEqual([['Bruno Mensalista',3366.18],['Ana Diarista',240]]);
    expect(linhas().reduce((t,[,v])=>t+v,0)).toBeCloseTo(indicador(),2);
  }finally{vi.useRealTimers();const {setWorkContextObra}=await import('../workflow/work-context.js');act(()=>setWorkContextObra(''));}
});

it('profissional sem obra fica fora da lista e do indicador em todas as obras, e a soma continua fechando',async()=>{
  const {laborByEmployeeScenario}=await import('../../fixtures/labor-by-employee.js');
  const data=laborByEmployeeScenario();
  data.employees.push({id:'e3',name:'Caio Sem Obra',active:true,startDate:'2026-01-01',obra:'',dailyRate:200});
  data.attendance.e3={'2026-11-05':{status:'P'},'2026-11-06':{status:'P'}};
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,10,25,12));
  try{
    await act(async()=>root.render(<RelatoriosView data={data} showToast={vi.fn()} currentUser={{id:'a',role:'admin'}}/>));
    const reais=texto=>Number(texto.replace(/[^\d,-]/g,'').replace(',','.'));
    const indicador=reais([...container.querySelectorAll('.mrc-kpi-strip__item')].find(k=>k.textContent.includes('Mão de obra com VT/VR')).querySelector('.mrc-kpi__value').textContent);
    const linhas=[...[...container.querySelectorAll('h3')].find(h=>h.textContent.includes('por profissional')).parentElement.querySelectorAll(':scope > div')]
      .map(l=>[l.querySelector('p').textContent,reais(l.lastElementChild.textContent)]);
    expect(linhas.map(([nome])=>nome)).not.toContain('Caio Sem Obra');
    expect(linhas.reduce((t,[,v])=>t+v,0)).toBeCloseTo(indicador,2);
  }finally{vi.useRealTimers();}
});

it('o Painel analítico segue o topo, sem "Escopo da análise", e a aba Caixa de obra deixa o topo em "Empresa"', async () => {
  const { WorkContextStamp } = await import('../workflow/WorkContextStamp.jsx');
  const { setWorkContextObra } = await import('../workflow/work-context.js');
  act(() => setWorkContextObra(''));
  try {
    await act(async () => root.render(<><WorkContextStamp obras={data.obras}/><RelatoriosView data={data} showToast={vi.fn()} currentUser={{ id: 'a', role: 'admin' }}/></>));
    const topo = () => container.querySelector('[data-testid="work-context-stamp"]');
    expect([...container.querySelectorAll('select')].some(s => s.labels?.[0]?.textContent.includes('Escopo da análise'))).toBe(false);
    const select = topo().querySelector('select');
    await act(async () => { select.value = 'o2'; select.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelector('#relat-escopo').textContent).toMatch(/^Escopo: Obra Horizonte · .+ · segue a Obra em foco$/);
    await act(async () => botao('Caixa de obra').click());
    expect(topo().querySelector('select')).toBeNull();
    expect(topo().textContent).toBe('EscopoEmpresa · todas as obras');
    expect(container.textContent).toContain('A Obra em foco não filtra esta tela');
  } finally { act(() => setWorkContextObra('')); }
});

const indicadorDe = rotulo => [...container.querySelectorAll('.mrc-kpi-strip__item')].find(k => k.querySelector('.mrc-kpi__label')?.textContent === rotulo)?.querySelector('.mrc-kpi__value').textContent;
const emReais = texto => Number(texto.replace(/[^\d,-]/g, '').replace(',', '.'));

// L9 (27/12/2026): pedido pago em parte entra no "Total pago" pelo que foi pago e no saldo só pelo restante.
it('Relatório de compras soma o que já foi pago de cada pedido e o saldo mostra só o restante', async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 10, 25, 12));
  try {
    const pedido = (id, valor, pago) => ({ id, numero: id, data: '2026-11-10', obraId: 'o1', status: 'enviado', itens: [{ id: `${id}-a`, qtd: 1, precoUnit: valor * .6 }, { id: `${id}-b`, qtd: 1, precoUnit: valor * .4 }],
      pagamentos: pago ? [{ id: `${id}-pg`, valor: pago, data: '2026-11-12' }] : [] });
    // O rascunho ainda não é compra: não entra no comprado nem no saldo.
    const dados = { ...data, pedidos: [pedido('PC-1', 1000, 1000), pedido('PC-2', 1000, 400), pedido('PC-3', 500, 0), { ...pedido('PC-4', 700, 0), status: 'rascunho' }] };
    await act(async () => root.render(<RelatoriosView data={dados} showToast={vi.fn()} currentUser={{ id: 'e', role: 'engenheiro' }}/>));
    await act(async () => botao('Relatório de compras').click());
    const [comprado, pago, saldo] = ['Total comprado', 'Total pago', 'Saldo a pagar'].map(r => emReais(indicadorDe(r)));
    expect([comprado, pago, saldo]).toEqual([2500, 1400, 1100]);
    expect(pago + saldo).toBe(comprado);
  } finally { vi.useRealTimers(); }
});

it('o Excel do Painel analítico leva, por obra e no total, as colunas somadas na ordem do cabeçalho', async () => {
  const folhas = [];
  xlsx.carregar.mockResolvedValue({ utils: { book_new: () => ({}), aoa_to_sheet: linhas => { folhas.push(linhas); return {}; }, book_append_sheet: vi.fn() }, writeFile: vi.fn() });
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 10, 25, 12));
  try {
    const { laborByEmployeeScenario } = await import('../../fixtures/labor-by-employee.js');
    await act(async () => root.render(<RelatoriosView data={laborByEmployeeScenario()} showToast={vi.fn()} currentUser={{ id: 'a', role: 'admin' }}/>));
    await act(async () => { botao('Exportar Excel').click(); });
    const [, , , cabecalho, ...linhas] = folhas[0], total = linhas.at(-1), obras = linhas.slice(0, -1);
    expect(cabecalho.slice(0, 11)).toEqual(['Obra', 'Área (m²)', 'Trabalhadores ativos', 'Presenças', 'Meio dia', 'Faltas', 'Sem registro', 'Mão de obra', 'Feriados pagos', 'VT/VR', 'Total com benefícios']);
    expect(total[0]).toBe('TOTAL');
    expect(total).toHaveLength(cabecalho.length);
    // Cada coluna somada do total é a soma das obras, e o custo é o do indicador (R$ 3.846,18).
    for (let c = 1; c <= 10; c++) expect(total[c]).toBeCloseTo(obras.reduce((s, l) => s + l[c], 0), 6);
    expect(total[7]).toBeCloseTo(3846.18, 2);
    expect(total[8]).toBe(200);
  } finally { vi.useRealTimers(); }
});

// L10 (27/12/2026): "Dias sem ponto" conta só até hoje.
it('Dias sem ponto conta até hoje no mês atual, o mês inteiro no passado e zero no futuro', async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 9, 9, 12));
  try {
    const dados = { ...data, employees: [{ id: 'e1', name: 'Ana', active: true, startDate: '2026-01-01', obra: 'o1', dailyRate: 100 }], attendance: {} };
    await act(async () => root.render(<WorkflowContext.Provider value={{ navigate: vi.fn(), scopes: {}, intent: null, views: new Map() }}>
      <RelatoriosView data={dados} showToast={vi.fn()} currentUser={{ id: 'e', role: 'engenheiro' }}/></WorkflowContext.Provider>));
    const semPonto = () => Number(indicadorDe('Dias sem ponto'));
    const noMesAtual = semPonto();
    await act(async () => botao('Próximo mês').click());
    expect(semPonto()).toBe(0);
    await act(async () => botao('Mês anterior').click()); await act(async () => botao('Mês anterior').click());
    const noMesPassado = semPonto();
    // Outubro até o dia 9: 9 dias. Setembro inteiro: 30 dias menos 2 feriados.
    expect([noMesAtual, noMesPassado]).toEqual([9, 28]);
  } finally { vi.useRealTimers(); }
});

// Crítica Impeccable 4 (29/12/2026): a equipe e os dias sem ponto seguem a lotação histórica
// do cadastro (mesma regra do Modo TV), não só o campo atual "obra".
it('equipe e Dias sem ponto seguem a lotação na data: transferido depois do mês conta na obra de origem, MEI fica fora', async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 29, 12));
  try {
    const dados = { ...data, attendance: {},
      employees: [
        // Hoje na Horizonte, mas só foi transferido em 10/12: em novembro era da Alameda.
        { id: 'e1', name: 'Ana', active: true, startDate: '2026-01-01', obra: 'o2', dailyRate: 100 },
        // MEI não tem ponto: não é pendência nem entra na equipe.
        { id: 'e2', name: 'Caio MEI', active: true, startDate: '2026-11-16', obra: 'o1', remunerationMode: 'mei', meiMonthlyValue: 3000 },
      ],
      changeLog: [{ type: 'transfer', empId: 'e1', date: '2026-12-10', fromId: 'o1', toId: 'o2' }] };
    const { setWorkContextObra } = await import('../workflow/work-context.js');
    act(() => setWorkContextObra('o1'));
    await act(async () => root.render(<RelatoriosView data={dados} showToast={vi.fn()} currentUser={{ id: 'a', role: 'admin' }}/>));
    await act(async () => botao('Mês anterior').click());
    const cartao = () => [...container.querySelectorAll('.mrc-box')].find(b => b.textContent.includes('Alameda')).textContent;
    // Novembro de 2026: 30 dias corridos menos os feriados em dia útil (02/11 e 20/11), só da Ana.
    expect(Number(indicadorDe('Dias sem ponto'))).toBe(28);
    expect(cartao()).toContain('1 trabalhador');
    expect(container.textContent).toContain('dias corridos até hoje, por pessoa, sem feriados');
  } finally { vi.useRealTimers(); const { setWorkContextObra } = await import('../workflow/work-context.js'); act(() => setWorkContextObra('')); }
});
