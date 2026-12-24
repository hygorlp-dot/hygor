// V-09 / VG-9: sem valor no modo escolhido, o gráfico vira uma frase, sem eixos nem "Selecione uma barra".
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import RelatoriosChartPanel,{relatorioSemDados} from './RelatoriosChartPanel.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('relatorioSemDados olha só as séries do modo escolhido',()=>{
  const zeros=[{id:'a',custo:0,custoTotal:0,presentes:0,faltas:0}];
  expect(relatorioSemDados(zeros,'custos')).toBe(true);
  expect(relatorioSemDados([],'custos')).toBe(true);
  expect(relatorioSemDados([{id:'a',custo:0,custoTotal:120,presentes:0,faltas:0}],'custos')).toBe(false);
  expect(relatorioSemDados([{id:'a',custo:500,custoTotal:500,presentes:0,faltas:0}],'ponto')).toBe(true);
  expect(relatorioSemDados([{id:'a',custo:0,custoTotal:0,presentes:0,faltas:2}],'ponto')).toBe(false);
});

it('vazio mostra a frase com o mês, sem legenda, sem gráfico e sem pedir para selecionar barra',async()=>{
  await act(async()=>root.render(<RelatoriosChartPanel byObra={[{id:'a',name:'Obra A',custo:0,custoTotal:0,presentes:0,faltas:0},{id:'b',name:'Obra B',custo:0,custoTotal:0,presentes:0,faltas:0}]}
    chartMode="custos" setChartMode={vi.fn()} highlightObra="" setHighlightObra={vi.fn()} period="Dezembro 2026"/>));
  expect(container.textContent).toContain('Nenhum custo de mão de obra lançado em Dezembro 2026 nas obras escolhidas.');
  expect(container.textContent).not.toContain('Selecione uma barra');
  expect(container.querySelector('.arcd-chart-panel__legend')).toBeNull();
  expect(container.querySelector('.recharts-responsive-container')).toBeNull();
  // O seletor Custos/Ponto continua disponível.
  expect([...container.querySelectorAll('button')].map(b=>b.textContent)).toEqual(['Custos','Ponto']);
});
