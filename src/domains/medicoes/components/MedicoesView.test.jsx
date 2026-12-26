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
  expect(kpi('Falta receber do contrato').querySelector('dd').textContent).toBe('Contrato não informado');
  expect(kpi('Falta receber do contrato').textContent).toContain('Informe o valor no cadastro da obra');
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
  expect(kpi('Falta receber do contrato').querySelector('dd').textContent).toMatch(/R\$\s?1\.000,00/);
  expect(kpi('Falta receber do contrato').hasAttribute('data-tone')).toBe(false);
});
it('saldo negativo do contrato fica em vermelho com o vigente no contexto',()=>{
  mount({id:'o',name:'Obra A',contractType:'fixed_labor_admin',billingType:'livre',contractValue:1000},[{id:'m',obraId:'o',competencia:'2026-11',tipo:'livre',valorPrevisto:1500,recebimentos:[{id:'r',valor:1500,data:'2026-11-20'}]}]);
  expect(container.textContent).toContain('Mão de obra (MO) + taxa de administração');
  expect(kpi('Falta receber do contrato').getAttribute('data-tone')).toBe('danger');
  expect(kpi('Falta receber do contrato').textContent).toMatch(/-R\$\s?500,00/);
});

it('cancelar medição sem motivo não envia nada e com motivo envia a versão atual',async()=>{
  const m={id:'m',obraId:'o',competencia:'2026-11',tipo:'livre',valorPrevisto:1500,descricao:'Parcela de novembro',version:1};
  const obra={id:'o',name:'Obra A',billingType:'livre',contractValue:5000},dispatch=vi.fn(async()=>({ok:true}));
  const prompt=vi.spyOn(window,'prompt').mockReturnValueOnce(null).mockReturnValueOnce('Valor errado');
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes:[m],medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  const cancelar=()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Cancelar medição');
  await act(async()=>cancelar().click());
  expect(prompt.mock.calls[0][0]).toMatch(/Parcela de novembro · R\$\s?1\.500,00 · Obra A/);
  expect(dispatch).not.toHaveBeenCalled();
  await act(async()=>cancelar().click());
  expect(dispatch.mock.calls[0][0]({medicoes:[{...m,version:4}]})).toMatchObject({expectedVersion:4,payload:{measurementId:'m',reason:'Valor errado'}});
  prompt.mockRestore();
});
it('o filtro por situação separa vencidas de recebidas e permite voltar',()=>{
  mount({id:'o',name:'Obra A',billingType:'livre',contractValue:5000},[
    {id:'v',obraId:'o',competencia:'2020-01',tipo:'livre',valorPrevisto:100,descricao:'Vencida antiga',dataVencimento:'2020-01-10'},
    {id:'a',obraId:'o',competencia:'2020-02',tipo:'livre',valorPrevisto:100,descricao:'Sem data',dataVencimento:''}]);
  const select=[...container.querySelectorAll('select')].find(el=>el.labels[0]?.textContent.includes('Situação da cobrança'));
  const escolher=value=>act(()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,value);select.dispatchEvent(new Event('change',{bubbles:true}));});
  const cancelar=()=>[...container.querySelectorAll('button')].filter(b=>b.textContent==='Cancelar medição').length;
  expect(cancelar()).toBe(2);
  escolher('vencida');expect(cancelar()).toBe(1);
  escolher('recebida');expect(container.textContent).toContain('Nenhuma medição nesta situação');
  act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Ver todas').click());
  expect(cancelar()).toBe(2);
});
