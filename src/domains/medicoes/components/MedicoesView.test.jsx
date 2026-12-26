import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import MedicoesView from './MedicoesView.jsx';

let root,container;
beforeEach(()=>vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
afterEach(()=>{act(()=>root?.unmount());container?.remove();root=null;vi.unstubAllGlobals();});
const mount=(obra,medicoes=[])=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes,medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}}/>));
};
const kpi=label=>[...container.querySelectorAll('.mrc-kpi-strip__item')].find(item=>item.querySelector('dt')?.textContent===label);

// FI-3/FI-4: sigla explicada, contrato sem valor não vira "saldo R$ 0,00" e zero não ganha cor.
it('sem valor de contrato mostra Contrato não informado e explica a modalidade',()=>{
  mount({id:'o',name:'Obra A',contractType:'fixed_labor',billingType:'mensal_fixo'});
  expect(container.textContent).toContain('Somente mão de obra (MO) · Parcela mensal fixa');
  expect(kpi('Saldo do contrato').querySelector('dd').textContent).toBe('Contrato não informado');
  expect(kpi('Saldo do contrato').textContent).toContain('Informe o valor no cadastro da obra');
  expect(['Faturado','Recebido','Pendente'].map(label=>kpi(label).getAttribute('data-tone'))).toEqual([null,null,null]);
  expect(container.textContent).toContain('Nenhuma medição registrada nesta obra.');
  // Padrão único de vazio (EmptyState da base): ícone, texto e ação no mesmo cartão.
  expect([...container.querySelectorAll('.arcd-feedback-state[data-state="empty"]')].some(el=>el.textContent.includes('Nenhuma medição registrada nesta obra.'))).toBe(true);
  expect(container.textContent).toContain('Use Nova medição a faturar');
  expect(container.textContent).toContain('Valor do contrato não informado no cadastro da obra');
  expect(container.textContent).toContain('Duplicidade é o mesmo custo contado duas vezes');
});
it('com contrato informado mostra o saldo e o vigente',()=>{
  mount({id:'o',name:'Obra A',contractType:'fixed_labor',billingType:'livre',contractValue:1000});
  expect(kpi('Saldo do contrato').querySelector('dd').textContent).toMatch(/R\$\s?1\.000,00/);
  expect(kpi('Saldo do contrato').hasAttribute('data-tone')).toBe(false);
});
it('saldo negativo do contrato fica em vermelho com o vigente no contexto',()=>{
  mount({id:'o',name:'Obra A',contractType:'fixed_labor_admin',billingType:'livre',contractValue:1000},[{id:'m',obraId:'o',competencia:'2026-11',tipo:'livre',valorPrevisto:1500,recebimentos:[{id:'r',valor:1500,data:'2026-11-20'}]}]);
  expect(container.textContent).toContain('Mão de obra (MO) + taxa de administração');
  expect(kpi('Saldo do contrato').getAttribute('data-tone')).toBe('danger');
  expect(kpi('Saldo do contrato').textContent).toMatch(/-R\$\s?500,00/);
});
