// Crítica de 25/12/2026 (P1 números que levam à leitura errada) no DRE obras:
// o tipo de contrato não pode parecer a composição do custo, "Lucro bruto" tem uma grafia,
// a legenda do gráfico de barras é de barra e a obra única não repete o consolidado aberto.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async importOriginal=>({...await importOriginal(),consultarDreCanonico:vi.fn(async()=>({ok:true}))}));
vi.mock('../../hooks/useBreakpoint',()=>({useBreakpoint:()=>({isDesktop:true,isMobile:false,cols:4,formGrid:'1fr 1fr'})}));
const {DRE}=await import('./DreObra.jsx');
const {ChartLegend}=await import('../../legacy/ui.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data={obras:[{id:'obra-qa',name:'Residencial Alameda',status:'active',contractType:'fixed_labor'}],
  equipamentos:[{id:'eq-qa',nome:'Betoneira QA',ativo:true,status:'disponivel',quantidadeTotal:2,tarifas:{dia:100}}],
  locacoesEquip:[{id:'r',equipamentoId:'eq-qa',obraId:'obra-qa',inicio:'2026-01-01',fim:'',quantidade:1,status:'ativa',lifecycleState:'active',tarifas:{dia:100}}],
  employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],attendance:{},config:{}};
const user={id:'a',nome:'Admin',role:'admin'};

it('o card da obra diz que a modalidade é do contrato e mostra a composição real do custo',async()=>{
  await act(async()=>root.render(<DRE data={data} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  const contrato=container.querySelector('[data-dre-contract]');
  expect(contrato?.textContent).toBe('Contrato: somente mão de obra (MO)');
  expect(container.querySelector('[data-dre-cost-composition]').textContent).toBe('Custo do período: todo em Equipamentos');
  // O rodapé do indicador também não afirma "MO + terceiros" quando o custo é de equipamento.
  expect(container.textContent).not.toContain('MO + terceiros + outros');
  expect(container.textContent).not.toMatch(/LUCRO BRUTO|Lucro Bruto/);
  expect(container.textContent).not.toContain('Backlog');
  // Obra única com os mesmos totais do consolidado: o card fica recolhido, não repetido aberto.
  const resumo=[...container.querySelectorAll('details > summary')].find(s=>s.textContent.includes('as mesmas do consolidado'));
  expect(resumo).toBeTruthy();
  expect(resumo.parentElement.open).toBe(false);
  // Revisão de 25/12/2026: modalidade, contrato e composição ficam fora do recolhido.
  expect(resumo.parentElement.contains(contrato)).toBe(false);
  expect(resumo.parentElement.contains(container.querySelector('[data-dre-cost-composition]'))).toBe(false);
});

it('legenda de gráfico de barras desenha barra, e a de linha continua linha',async()=>{
  await act(async()=>root.render(<ChartLegend items={[{label:'Faturamento',color:'red',shape:'bar'},{label:'Margem',color:'blue'}]}/>));
  const marcas=[...container.querySelectorAll('i[data-shape]')].map(i=>i.dataset.shape);
  expect(marcas).toEqual(['bar','line']);
});

// Revisão de 25/12/2026: com grupo negativo, percentual passaria de 100%; mostra reais.
it('composição com transferência líquida negativa mostra valores em reais, sem percentual',async()=>{
  const {composicaoCustos}=await import('./dre-labels.js');
  const texto=composicaoCustos({laborCost:1000,transferCost:-300,totalCustos:700});
  expect(texto).not.toMatch(/%/);
  expect(texto).toContain('MO própria');
  expect(texto).toMatch(/R\$\s?1\.000,00/);
  expect(texto).toMatch(/-R\$\s?300,00|R\$\s?-300,00/);
  expect(texto).toContain('inclui transferência líquida negativa');
  expect(composicaoCustos({laborCost:600,equipCost:400,totalCustos:1000})).toBe('Custo do período: MO própria 60,0% · Equipamentos 40,0%');
});
