import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,afterEach} from 'vitest';
import {portalDaysLate} from '../format.js';
import {ClientContractSummary} from '../components/ClientContractSummary.jsx';
import {ClientFinancialPage} from '../pages/ClientFinancialPage.jsx';
import {ClientCashPage} from '../pages/ClientCashPage.jsx';
const mounted=[];
function render(ui){const host=document.createElement('div');document.body.append(host);const root=createRoot(host);act(()=>root.render(ui));mounted.push([root,host]);return host;}
afterEach(()=>{for(const [root,host]of mounted.splice(0)){act(()=>root.unmount());host.remove();}});
const position=(asOf,dueDate,balance=6600)=>({frequency:'quinzenal',asOf,contractCurrent:110000,accumulatedPercentage:50,accumulatedAmount:55000,measurementKind:'percentual',openInstallments:[{description:'Medição da quinzena',dueDate,amount:10000,paid:3400,balance,periodPercentage:10}]});

it('conta os dias de atraso pela data da posição publicada, sem atraso antes ou no vencimento',()=>{
  expect(portalDaysLate('2026-11-20','2026-12-17')).toBe(27);
  expect(portalDaysLate('2026-11-20','2026-11-21')).toBe(1);
  expect(portalDaysLate('2026-11-20','2026-11-20')).toBe(0);
  expect(portalDaysLate('2026-12-20','2026-12-17')).toBe(0);
  expect(portalDaysLate(null,'2026-12-17')).toBe(0);
  expect(portalDaysLate('2026-11-20',undefined)).toBe(0);
});

it('mostra o pagamento vencido na voz do cliente, com palavra, data e dias de atraso',()=>{
  const host=render(<ClientContractSummary position={position('2026-12-17','2026-11-20')}/>);
  expect(host.textContent).toContain('Você tem um pagamento vencido');
  expect(host.textContent).toContain('Vencido há 27 dias');
  expect(host.textContent).toContain('Medição da quinzena · venceu em 20 de nov. de 2026');
  expect(host.textContent.replace(/\s/g,' ')).toContain('Valor da cobrança R$ 10.000,00 · você pagou R$ 3.400,00');
  expect(host.textContent).toContain('Dúvidas sobre o pagamento: Financeiro · financeiro@marcelleng.com.br · (81) 98975-1300.');
  expect(host.textContent).not.toContain('Você tem a pagar');
  for(const texto of ['Quinzena vencida','recebido','Valor emitido'])expect(host.textContent).not.toContain(texto);
});

it('mantém o valor a pagar sem alerta antes do vencimento ou com parcela sem data',()=>{
  const beforeDue=render(<ClientContractSummary position={position('2026-11-15','2026-11-20')}/>);
  expect(beforeDue.textContent).toContain('Você tem a pagar');expect(beforeDue.textContent).toContain('vence em 20 de nov. de 2026');expect(beforeDue.textContent).not.toContain('encid');
  const noDate=render(<ClientContractSummary position={position('2026-12-17',null)}/>);
  expect(noDate.textContent).toContain('vencimento a confirmar');expect(noDate.textContent).not.toContain('encid');
});

it('sinaliza só as medições não recebidas que passaram do vencimento',()=>{
  const host=render(<ClientFinancialPage data={{contractPositions:[position('2026-12-17','2026-11-20')],measurements:[
    {id:'a',period:'2026-11',status:'Recebida parcialmente',number:'Medição da quinzena',amount:10000,dueDate:'2026-11-20',percentage:50},
    {id:'b',period:'2026-11',status:'Recebida',number:'Medição anterior',amount:45000,dueDate:'2026-11-06',percentage:40},
  ]}}/>);
  const records=[...host.querySelectorAll('.arcd-client-record')];
  expect(records.find(item=>item.textContent.includes('Medição da quinzena')).textContent).toContain('Vencida há 27 dias');
  expect(records.find(item=>item.textContent.includes('Medição anterior')).textContent).not.toContain('Vencida');
});

it('no extrato, o valor fica alinhado à direita com sinal e tipo escrito',()=>{
  const host=render(<ClientCashPage data={{projectCashMovements:[
    {id:'1',date:'2026-11-18',description:'Aporte para a obra',category:'aporte',type:'aporte',amount:5000,balance:14600},
    {id:'2',date:'2026-11-11',description:'Pagamento de compra',category:'material',type:'despesa',amount:1800,balance:9600},
  ]}}/>);
  const header=[...host.querySelectorAll('th')].find(th=>th.textContent.startsWith('Valor'));
  expect(header?.dataset.align).toBe('end');
  const cells=[...host.querySelectorAll('td[data-align="end"]')].map(td=>td.textContent.replace(/\s/g,' '));
  expect(cells).toContain('+ R$ 5.000,00Entrada');
  expect(cells).toContain('− R$ 1.800,00Saída');
  expect(host.textContent).not.toContain('Tipo e valor');
});
