import {act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,it,expect,vi} from 'vitest';
import ForecastWorkspace from './ForecastWorkspace.jsx';
import {HelpProvider,useCurrentHelpTopic} from '../help/HelpContext.jsx';
import {calcVisaoFinanceira} from '../../domains/financeiro/legacy-calculations.js';
import {data,profile} from '../../../scripts/fixtures/management-forecasts-data.mjs';
import {data as performanceData} from '../../../scripts/fixtures/work-performance-data.mjs';
import {data as executiveData} from '../../../scripts/fixtures/executive-report-data.mjs';
let root,el;
afterEach(()=>{if(root)act(()=>root.unmount());el?.remove();});
// A obra da previsão vem da Obra em foco (o topo); este seletor faz o papel do topo no teste.
function Harness({user=profile,initialArea='cash',fixture=data}){const [view,setView]=useState({area:initialArea,asOf:'2026-11-01',cash:{},labor:{}}),[work,setWork]=useState('a');return <><label htmlFor="topo">Obra em foco</label><select id="topo" value={work} onChange={event=>setWork(event.target.value)}><option value="all">Todas</option>{fixture.obras.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><ForecastWorkspace data={fixture} currentUser={user} calcPeriod={calcVisaoFinanceira} today="2026-11-01" view={view} onViewChange={setView} obraId={work} onOpen={vi.fn()} onCosts={vi.fn()}/><Topic/></>;}
function Topic(){const topic=useCurrentHelpTopic('fin_previsoes');return <output data-topic>{topic}</output>;}
function mount(props){el=document.createElement('div');document.body.append(el);root=createRoot(el);act(()=>root.render(<HelpProvider><Harness {...props}/></HelpProvider>));}
const button=name=>[...el.querySelectorAll('button')].find(item=>item.textContent===name);
const field=label=>{const item=[...el.querySelectorAll('label')].find(item=>item.textContent.startsWith(label));return document.getElementById(item.htmlFor);};
function change(input,value){act(()=>{Object.getOwnPropertyDescriptor(input instanceof HTMLSelectElement?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event(input instanceof HTMLSelectElement?'change':'input',{bubbles:true}));});}
it('integra o adaptador financeiro com saldos reais dos títulos, sem relatório vazio silencioso',()=>{mount();const table=el.querySelector('[aria-label="Tabela do caixa de 13 semanas"]');expect(table.querySelectorAll('tbody tr')).toHaveLength(13);expect(table.textContent).toContain('25.000,00');expect(table.textContent).toContain('18.000,00');expect(el.textContent).toContain('Saldo inicial não confirmado');act(()=>button('Simular saldo inicial zero').click());expect(table.textContent).toContain('-R$');expect(el.querySelector('[data-topic]').textContent).toBe('fin_previsoes_cash');});
it('mudança de obra não reaproveita abertura hipotética sem confirmação',()=>{mount();change(field('Saldo inicial do cenário (R$)'),'1000');expect(button('Simular saldo inicial zero')).toBeUndefined();change(field('Obra em foco'),'b');expect(button('Confirmar saldo neste recorte')).toBeDefined();expect(el.textContent).toContain('Saldo inicial não confirmado');});
it('preserva premissas ao trocar a consulta e seleciona a ajuda própria',()=>{mount();change(field('Saldo inicial do cenário (R$)'),'123');act(()=>button('Custo final por obra').click());expect(el.querySelector('[data-topic]').textContent).toBe('fin_previsoes_cost');expect(el.textContent).toContain('Referência automática');act(()=>button('Caixa de 13 semanas').click());expect(field('Saldo inicial do cenário (R$)').value).toBe('123');act(()=>button('Previsão de mão de obra').click());expect(el.querySelector('[data-topic]').textContent).toBe('fin_previsoes_labor');change(field('Fonte das premissas da mão de obra'),'manual');change(field('Serviço do orçamento de controle'),'forecast-service');act(()=>button('Trazer referência do orçamento').click());expect(field('Quantidade restante do serviço 1').value).toBe('');expect(el.textContent).toContain('Quantidade restante não confirmada');});
it('perfil sem autorização não monta valores financeiros nem permite dimensionar',()=>{mount({user:{...profile,role:'engenheiro'}});expect(el.textContent).toContain('Consulta não disponível para este perfil');expect(el.querySelector('table')).toBeNull();expect(el.querySelector('input')).toBeNull();});

it('modo automático sem base orienta corrigir a origem e não preencher campos ocultos',()=>{mount({initialArea:'labor'});expect(el.textContent).toContain('Jornada da equipe indisponível');expect(el.textContent).toContain('O RH deve conferir');expect(button('Adicionar serviço manual')).toBeUndefined();change(field('Obra em foco'),'b');expect(el.textContent).toContain('Defina o orçamento de controle da obra');expect(el.textContent).not.toContain('Serviços manuais continuam');});

it('indicadores usam ponto, diário e avanços confirmados e preservam o período e a ajuda ao navegar',()=>{mount({initialArea:'kpis',fixture:performanceData});expect(el.querySelector('[data-topic]').textContent).toBe('fin_previsoes_kpis');expect(el.querySelector('[aria-label="Indicadores principais da obra"]').textContent).toContain('30%');expect(el.querySelector('[aria-label="PPC semanal verificado"]').textContent).toContain('50%');expect(el.textContent).toContain('Fechamento pendente');change(field('Período inicial dos indicadores'),'2026-10-26');expect(el.querySelector('[aria-label="Produtividade observada por serviço"]').textContent).toContain('0,32');act(()=>button('Caixa de 13 semanas').click());change(field('Saldo inicial do cenário (R$)'),'789');act(()=>button('Indicadores da obra').click());expect(field('Período inicial dos indicadores').value).toBe('2026-10-26');act(()=>button('Caixa de 13 semanas').click());expect(field('Saldo inicial do cenário (R$)').value).toBe('789');});

it('indicadores exigem uma obra e não oferecem exportação de período inválido',()=>{mount({initialArea:'kpis',fixture:performanceData});change(field('Período inicial dos indicadores'),'2026-11-02');expect(el.textContent).toContain('Escolha um período válido');expect(button('Exportar indicadores da obra')).toBeUndefined();change(field('Obra em foco'),'all');expect(el.textContent).toContain('Escolha uma obra para consultar os indicadores');expect(el.querySelector('table')).toBeNull();});

it('relatório da diretoria preserva recorte, seleciona ajuda e não reaproveita saldo em outra obra',()=>{mount({initialArea:'executive',fixture:executiveData});expect(el.querySelector('[data-topic]').textContent).toBe('fin_previsoes_executive');expect(el.querySelector('[aria-label="Comparativo executivo das obras"]').textContent).toContain('120.000,00');change(field('Início do relatório executivo'),'2026-10-01');change(field('Saldo inicial do caixa executivo (R$)'),'100');act(()=>button('Caixa de 13 semanas').click());act(()=>button('Relatório para diretoria').click());expect(field('Início do relatório executivo').value).toBe('2026-10-01');change(field('Obra em foco'),'all');expect(el.textContent).toContain('Custo final calculável em');expect(el.textContent).toContain('Saldo inicial não confirmado para este recorte');change(field('Início do relatório executivo'),'2020-01-01');expect(button('Preparar apresentação / PDF')).toBeUndefined();});

it('apresentação exige escolha da identidade disponível e perfil sem acesso não monta o dossiê',()=>{mount({initialArea:'executive',fixture:executiveData});const popup=vi.spyOn(window,'open').mockReturnValue(null);act(()=>button('Exportar relatório').click());act(()=>[...document.querySelectorAll('button')].find(item=>item.textContent==='Preparar apresentação / PDF').click());expect(el.textContent).toContain('Aguarde a logomarca e tente novamente.');expect(popup).not.toHaveBeenCalled();popup.mockRestore();act(()=>root.unmount());root=null;el.remove();mount({initialArea:'executive',user:{...profile,role:'engenheiro'},fixture:executiveData});expect(el.querySelector('table')).toBeNull();expect(button('Preparar apresentação / PDF')).toBeUndefined();});

it('abre no resumo do CEO e preserva premissas ao alternar conferência e caixa',()=>{
 mount({initialArea:'executive',fixture:executiveData});
 const region=name=>el.querySelector(`section[aria-label="${name}"]`);
 expect(region('Resumo do CEO').hidden).toBe(false);expect(region('Custos do relatório executivo').hidden).toBe(true);
 change(field('Início do relatório executivo'),'2026-10-15');change(field('Saldo inicial do caixa executivo (R$)'),'5000');
 act(()=>button('Custos').click());expect(region('Resumo do CEO').hidden).toBe(true);expect(region('Custos do relatório executivo').hidden).toBe(false);
 act(()=>button('Caixa').click());expect(region('Caixa do relatório executivo').textContent).toContain('competências inteiras de out. de 2026');expect(region('Caixa do relatório executivo').textContent).toContain('15/10/2026');
 act(()=>button('Resumo do CEO').click());expect(field('Saldo inicial do caixa executivo (R$)').value).toBe('5000');expect(region('Resumo do CEO').textContent).toContain('Revisar antes de apresentar');
});

it('a previsão segue a Obra em foco: sem seletor próprio, a nota diz o escopo e a troca de obra vem do topo',()=>{
 mount();
 const region=el.querySelector('section[aria-label="Previsões gerenciais"]');
 expect([...region.querySelectorAll('label')].some(item=>item.textContent.startsWith('Obra'))).toBe(false);
 const note=region.querySelector('[role="note"]');
 expect(note.textContent).toMatch(/^Escopo: Obra .+ · segue a Obra em foco$/);
 change(field('Obra em foco'),'all');
 expect(note.textContent).toBe('Escopo: Todas as obras e empresa · segue a Obra em foco');
});

it('usuário vinculado a uma obra não escolhe outra obra: trocar o topo não muda a previsão',()=>{
 mount({user:{...profile,obraId:'a'}});
 const region=el.querySelector('section[aria-label="Previsões gerenciais"]');
 expect(region.getAttribute('aria-describedby')).toBe('fin-prev-escopo');
 expect([...region.querySelectorAll('select')].some(item=>(item.labels?.[0]?.textContent||'').startsWith('Obra'))).toBe(false);
 const note=region.querySelector('#fin-prev-escopo');
 expect(note.textContent).toBe('Escopo: Obra Residencial Alameda');
 change(field('Obra em foco'),'b');
 expect(note.textContent).toBe('Escopo: Obra Residencial Alameda');
 change(field('Obra em foco'),'all');
 expect(note.textContent).toBe('Escopo: Obra Residencial Alameda');
});
