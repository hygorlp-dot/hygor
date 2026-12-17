import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import AccountingIndicators from './AccountingIndicators.jsx';
import {consultarComparacaoContabil} from '../../../api.js';
import {ACCOUNTING_COMMAND,accountingErpComparisonFromDre} from '../../../domains/financeiro/accounting-indicators.js';
import {applyOperationalCommand} from '../../../domains/sync/operational-commands.js';
import {data as fixture,accountingCsv} from '../../../../scripts/fixtures/accounting-data.mjs';

vi.mock('../../../api.js',()=>({consultarComparacaoContabil:vi.fn()}));
const period={start:'2026-10-01',end:'2026-10-31'};
const serverComparison=accountingErpComparisonFromDre({...period,months:[{ym:'2026-10',source:'calculado',payload:{faturamentoTotal:900,totalCSP:400,totalDespOp:100,lucroLiquido:300.55}}]});
const draft=()=>applyOperationalCommand(structuredClone(fixture),{type:ACCOUNTING_COMMAND.ACCOUNTING_BASE_IMPORTED,expectedVersion:0,idempotencyKey:'tela-contabil-importacao',actorId:'f',actorRole:'financeiro',now:'2026-11-02T18:00:00Z',
 payload:{id:'base-tela',csv:accountingCsv,filename:'b.csv',entity:'Entidade fictícia',document:'Balancete fictício',note:'Importação fictícia da tela',...period}}).data;
let el,root;
const render=props=>act(()=>root.render(<AccountingIndicators asOf="2026-11-02" state={{section:'bases',selected:'base-tela'}} onChange={()=>{}} onExport={()=>{}} {...props}/>));
const text=()=>el.textContent;
const button=label=>[...el.querySelectorAll('button')].find(item=>item.textContent===label);
const type=(field,value)=>act(()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,value);field.dispatchEvent(new Event('input',{bubbles:true}));});
beforeEach(()=>{el=document.createElement('div');document.body.append(el);root=createRoot(el);consultarComparacaoContabil.mockReset();});
afterEach(()=>{act(()=>root.unmount());el.remove();});

it('mostra a DRE da empresa calculada no servidor e envia a impressão digital dela na conferência',async()=>{
 let resolve;consultarComparacaoContabil.mockReturnValue(new Promise(done=>{resolve=done;}));
 const dispatchCommand=vi.fn(async()=>({ok:true}));
 render({data:draft(),dispatchCommand});
 expect(consultarComparacaoContabil).toHaveBeenCalledWith(period);
 expect(text()).toContain('Calculando a DRE da empresa no servidor…');
 expect(button('Conferir base e liberar indicadores').disabled).toBe(true);
 await act(async()=>resolve({ok:true,comparison:serverComparison}));
 expect(text()).toContain('ERP: lucro líquido da DRE da empresa');
 expect(text()).toMatch(/300,55/);
 expect(text()).toContain('com mão de obra do ponto, equipamentos e títulos do Financeiro');
 type([...el.querySelectorAll('textarea')].find(field=>field.closest('label,div')?.textContent.includes('Justificativa da conciliação')),'Diferença explicada na conferência fictícia.');
 act(()=>[...el.querySelectorAll('input[type=checkbox]')].at(-1).click());
 await act(async()=>button('Conferir base e liberar indicadores').click());
 const command=await dispatchCommand.mock.calls[0][0]();
 expect(command.payload.erpFingerprint).toBe(serverComparison.fingerprint);
 expect(command.erpComparison).toBeUndefined();
});

it('conferência do critério anterior fica preservada, sem consulta nem aviso de mudança',async()=>{
 const data=draft();data.accountingBases[0]={...data.accountingBases[0],status:'conferida',version:2,reviewedBy:'Financeiro',reviewedOn:'2026-11-02',erpComparison:{result:7000000,eventCount:3,fingerprint:'[]'},erpDifference:-5000000};
 render({data,dispatchCommand:vi.fn()});
 await act(async()=>{});
 expect(consultarComparacaoContabil).not.toHaveBeenCalled();
 expect(text()).toContain('critério anterior: sem mão de obra própria e equipamentos');
 expect(text()).toContain('não é comparada com a DRE atual');
 expect(text()).not.toContain('Os fatos do ERP mudaram');
});

it('falha do servidor aparece e pode ser repetida; sem comparação não há conferência',async()=>{
 consultarComparacaoContabil.mockResolvedValueOnce({ok:false,error:'Existem quinzenas arquivadas sem o arquivo imutável correspondente.'}).mockResolvedValueOnce({ok:true,comparison:serverComparison});
 render({data:draft(),dispatchCommand:vi.fn()});
 await act(async()=>{});
 expect(text()).toContain('Existem quinzenas arquivadas');
 expect(button('Conferir base e liberar indicadores').disabled).toBe(true);
 await act(async()=>button('Calcular a comparação de novo').click());
 expect(consultarComparacaoContabil).toHaveBeenCalledTimes(2);
 expect(text()).toMatch(/300,55/);
});
