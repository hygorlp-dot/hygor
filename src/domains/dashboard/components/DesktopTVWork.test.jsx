// Crítica de 25/12/2026: sem cronograma, "0% executado" com barra vazia parecia obra parada.
import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {DesktopTVWork} from './DesktopTVWork.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});
const item=extra=>({obra:{id:'o',name:'Residencial Alameda'},equipe:0,progresso:0,planejado:0,temPlanejamento:false,desvioFisico:0,
  diarioHoje:false,atrasadas:0,qualidade:0,compras:0,necessidades:[],prazo:null,severidade:0,imagens:[],...extra});

it('sem cronograma e sem avanço, mostra "Sem cronograma" e não desenha a barra',()=>{
  act(()=>root.render(<DesktopTVWork item={item()}/>));
  expect(container.querySelector('progress')).toBeNull();
  expect(container.textContent).not.toContain('0% executado');
  expect(container.textContent).toContain('Sem cronograma');
  expect(container.querySelector('.desktop-tv-work__progress strong').textContent).toBe('Sem avanço lançado');
});

it('com cronograma, mantém o percentual e a barra',()=>{
  act(()=>root.render(<DesktopTVWork item={item({temPlanejamento:true,progresso:40,planejado:50})}/>));
  expect(container.querySelector('progress').value).toBe(40);
  expect(container.textContent).toContain('40% executado');
  expect(container.textContent).toContain('50% planejado');
});

it('os indicadores dizem o que contam',()=>{
  act(()=>root.render(<DesktopTVWork item={item({atrasadas:2})}/>));
  expect([...container.querySelectorAll('dt')].map(dt=>dt.textContent)).toEqual(['Diário de obra','Atividades atrasadas','Fichas de qualidade abertas','Compras pendentes']);
});

it('obra pausada sem alerta diz Pausada no lugar de Em dia',()=>{
  act(()=>root.render(<DesktopTVWork item={item({pausada:true,situacaoRotulo:'Em dia',motivo:'Sem alerta nos critérios da obra'})}/>));
  expect(container.querySelector('.desktop-tv-work__status').textContent).toBe('Pausada');
  expect(container.textContent.match(/Pausada/g)).toHaveLength(1);
  act(()=>root.render(<DesktopTVWork item={item({pausada:true,severidade:3,situacaoRotulo:'Crítico',motivo:'Prazo vencido'})}/>));
  expect(container.querySelector('.desktop-tv-work__status').textContent).toBe('Crítico · Prazo vencido');
  expect(container.textContent).toContain('Pausada · ');
});

it('o rodapé não repete o que os indicadores já contam',()=>{
  act(()=>root.render(<DesktopTVWork item={item({compras:1,atrasadas:2,necessidades:['Definir engenheiro responsável','2 atividades atrasadas','1 ficha de qualidade em inspeção','1 solicitação de compra']})}/>));
  expect(container.querySelector('footer').textContent).toBe('Definir engenheiro responsável');
});
