import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

const api=vi.hoisted(()=>({copiar:vi.fn()}));
vi.mock('../../../api',async original=>({
  ...(await original()),
  consultarNucleoRelacionalSombra:vi.fn(async()=>({ok:true,hasRuns:false,liveCounts:{},sample:{},warnings:[]})),
  copiarCaixaNotasRelacional:api.copiar,
}));
const {default:NucleoRelacionalAdmin}=await import('./NucleoRelacionalAdmin.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);api.copiar.mockReset();});
afterEach(()=>{act(()=>root.unmount());container.remove();});
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes(texto));

it('copia caixa e notas e mostra o resultado de cada seção',async()=>{
  api.copiar.mockResolvedValue({ok:true,companyId:'arcd',sections:[
    {section:'caixaObra',result:{workCashEntries:2,changed:2},divergences:0},
    {section:'notasFiscais',result:{supplierInvoices:5,changed:5},divergences:0},
  ]});
  await act(async()=>root.render(<NucleoRelacionalAdmin currentUser={{id:'a',role:'admin'}}/>));
  await act(async()=>botao('Copiar caixa e notas').click());
  expect(api.copiar).toHaveBeenCalledTimes(1);
  const lista=container.querySelector('[aria-label="Resultado da cópia"]').textContent;
  expect(lista).toContain('Caixa da obra');
  expect(lista).toContain('2 registros copiados');
  expect(lista).toContain('5 registros copiados');
  expect(lista).toContain('0 divergências');
});

it('mostra o erro do servidor sem resultado inventado',async()=>{
  api.copiar.mockResolvedValue({ok:false,error:'core_supplier_invoices_invalid_invoice'});
  await act(async()=>root.render(<NucleoRelacionalAdmin currentUser={{id:'a',role:'admin'}}/>));
  await act(async()=>botao('Copiar caixa e notas').click());
  expect(container.querySelector('[role="alert"]').textContent).toContain('core_supplier_invoices_invalid_invoice');
  expect(container.querySelector('[aria-label="Resultado da cópia"]')).toBeNull();
});
