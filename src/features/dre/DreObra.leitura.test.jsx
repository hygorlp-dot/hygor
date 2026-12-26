// Crítica de 25/12/2026 (P1 números que levam à leitura errada) no DRE obras:
// o tipo de contrato não pode parecer a composição do custo, "Lucro bruto" tem uma grafia,
// a legenda do gráfico de barras é de barra e a lista de obras não repete o consolidado.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async importOriginal=>({...await importOriginal(),consultarDreCanonico:vi.fn(async()=>({ok:true}))}));
vi.mock('../../hooks/useBreakpoint',()=>({useBreakpoint:()=>({isDesktop:true,isMobile:false,cols:4,formGrid:'1fr 1fr'})}));
const {DRE}=await import('./DreObra.jsx');
const {consultarDreCanonico}=await import('../../api');
const {WorkflowContext}=await import('../workflow/WorkflowNavigation.jsx');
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
  // Na lista, a obra aparece uma vez, sem repetir o consolidado; o cartão abre ao escolher a obra.
  expect(container.querySelector('[data-dre-contract]')).toBeNull();
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Residencial Alameda')).click());
  const contrato=container.querySelector('[data-dre-contract]');
  expect(contrato?.textContent).toBe('Contrato: somente mão de obra (MO)');
  expect(container.querySelector('[data-dre-cost-composition]').textContent).toBe('Custo do período: todo em Equipamentos');
  // O rodapé do indicador também não afirma "MO + terceiros" quando o custo é de equipamento.
  expect(container.textContent).not.toContain('MO + terceiros + outros');
  expect(container.textContent).not.toMatch(/LUCRO BRUTO|Lucro Bruto/);
  expect(container.textContent).not.toContain('Backlog');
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

// L1 (26/12/2026): mês fechado na empresa é avisado no DRE obras; o valor oficial fica no DRE da empresa.
it('mês fechado avisa que os números são recalculados e leva ao DRE da empresa só quem tem acesso',async()=>{
  const navigate=vi.fn(),abrir=usuario=>act(async()=>root.render(<WorkflowContext.Provider value={{navigate,scopes:{},intent:null}}>
    <DRE data={data} update={vi.fn()} showToast={vi.fn()} currentUser={usuario} dispatchCommand={vi.fn()}/></WorkflowContext.Provider>));
  const botao=()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Abrir DRE da empresa');
  await abrir(user);
  expect(container.textContent).not.toContain('Mês fechado');
  consultarDreCanonico.mockResolvedValue({ok:true,status:200,source:'canonical_ledger',companyClosed:true,current:null});
  try{
    act(()=>root.unmount());root=createRoot(container);await abrir(user);
    const aviso=[...container.querySelectorAll('[role=status]')].find(a=>a.textContent.includes('Mês fechado'));
    expect(aviso.textContent).toContain('Esta tela recalcula os números com o cadastro de hoje. O valor oficial do fechamento está no DRE da empresa.');
    await act(async()=>botao().click());
    const agora=new Date();
    expect(navigate).toHaveBeenCalledWith('dre_emp',{year:agora.getFullYear(),month:agora.getMonth()});
    act(()=>root.unmount());root=createRoot(container);
    await abrir({id:'e',nome:'Eng',role:'engenheiro',accessTabs:['dre']});
    expect(container.textContent).toContain('Mês fechado');
    expect(botao()).toBeUndefined();
  }finally{consultarDreCanonico.mockResolvedValue({ok:true});}
});
