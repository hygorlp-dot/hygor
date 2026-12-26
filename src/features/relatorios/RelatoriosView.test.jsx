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
