import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,it,vi} from 'vitest';
import {PipelineBoard} from './PipelineBoard.jsx';
import {realEstateKpis,realEstateLabel} from '../real-estate.js';
import {UI_TEXT} from '../../../design-system/copy.js';

let host,root;
afterEach(()=>{act(()=>root?.unmount());host?.remove();root=null;});
const render=ui=>{host=document.createElement('div');document.body.append(host);root=createRoot(host);act(()=>root.render(ui));return host;};
const lead={id:'a',nome:'Cliente Exemplo',etapa:'novo',probabilidade:10,temperatura:'morno',responsavelId:'u',etapaDesde:new Date().toISOString()};

it('agrupa as colunas nas fases do painel, na ordem, com nomes completos e o cartão só com o essencial (CO-1, CO-4)',()=>{
 const el=render(<PipelineBoard leads={[lead]} users={[{id:'u',nome:'Ana'}]} onOpen={vi.fn()} onMove={vi.fn()}/>);
 expect([...el.querySelectorAll('h2')].map(h=>h.textContent)).toEqual(['Captura','Qualificação','Reunião','Proposta','Contrato','Cliente','Encerradas']);
 const etapas=[...el.querySelectorAll('h3')].map(h=>h.textContent);
 expect(etapas.slice(0,2)).toEqual(['Novo lead','Primeiro contato']);
 expect(etapas).toContain('Aguardando pagamento da entrada');
 const card=el.querySelector('.pipeline-board__card').textContent;
 expect(card).toContain('Ana');
 expect(card).toContain('Sem próxima ação');
 expect(card).not.toContain('nesta etapa');
 expect(el.querySelectorAll('.pipeline-board__column[data-empty]').length).toBe(18);
 expect(el.textContent).not.toContain('Solte aqui');
});

it('move de etapa por botão, sem arrastar',async()=>{
 const onMove=vi.fn(async()=>true);
 const el=render(<PipelineBoard leads={[lead]} onOpen={vi.fn()} onMove={onMove}/>);
 const select=el.querySelector('select[aria-label="Nova etapa de Cliente Exemplo"]');
 const button=[...el.querySelectorAll('button')].find(b=>b.textContent==='Mover');
 expect(button.disabled).toBe(true);
 act(()=>{select.value='qualificacao';select.dispatchEvent(new Event('change',{bubbles:true}));});
 await act(async()=>button.click());
 expect(onMove).toHaveBeenCalledWith(lead,'qualificacao');
});

it('Venda de imóveis: quatro indicadores à vista, percentual com vírgula e situação com acento (CO-3)',()=>{
 const {main,more}=realEstateKpis({conversionRate:12.5,availableUnits:1,vgvAvailable:1000});
 expect(main.map(k=>k.label)).toEqual(['VGV disponível','VGV vendido','Saldo a receber','Conversão']);
 expect(main.find(k=>k.id==='conversionRate').value).toBe('12,5%');
 expect(realEstateKpis({}).main[3].value).toBe('Sem vendas');
 expect(main[0].detail).toBe('Valor geral de vendas · 1 unidade disponível hoje');
 expect(more.length).toBe(8);
 expect(realEstateLabel('disponivel')).toBe('Disponível');
 expect(realEstateLabel('em_negociacao')).toBe('Em negociação');
});

it('paginação usa o singular quando há um resultado (CO-7)',()=>{
 expect(UI_TEXT.pagination.range(1,1,1,'oportunidades','oportunidade')).toBe('1–1 de 1 oportunidade');
 expect(UI_TEXT.pagination.range(1,2,2,'oportunidades','oportunidade')).toBe('1–2 de 2 oportunidades');
});

it('depois de Mover pelo teclado, o foco volta ao cartão na nova etapa e a mudança é anunciada (R4)',async()=>{
 let leads=[lead];const onMove=vi.fn(async(l,etapa)=>{leads=[{...l,etapa}];return true;});
 const el=render(<PipelineBoard leads={leads} onOpen={vi.fn()} onMove={onMove}/>);
 const select=el.querySelector('select[aria-label="Nova etapa de Cliente Exemplo"]');
 act(()=>{select.value='qualificacao';select.dispatchEvent(new Event('change',{bubbles:true}));});
 await act(async()=>[...el.querySelectorAll('button')].find(b=>b.textContent==='Mover').click());
 act(()=>root.render(<PipelineBoard leads={leads} onOpen={vi.fn()} onMove={onMove}/>));
 const coluna=[...el.querySelectorAll('.pipeline-board__column')].find(c=>c.querySelector('h3').textContent==='Em qualificação');
 expect(document.activeElement).toBe(coluna.querySelector('.mrc-record-action'));
 expect(el.querySelector('[role=status]').textContent).toBe('Cliente Exemplo movido para Em qualificação.');
});

it('soltar na mesma etapa ou com gravação em andamento não chama a gravação (M1)',()=>{
 const onMove=vi.fn(async()=>true);
 const drop=(el,etapa)=>{const coluna=[...el.querySelectorAll('.pipeline-board__column')].find(c=>c.querySelector('h3').textContent===etapa);const event=new Event('drop',{bubbles:true});event.dataTransfer={getData:()=>'a'};act(()=>coluna.dispatchEvent(event));};
 let el=render(<PipelineBoard leads={[lead]} onOpen={vi.fn()} onMove={onMove}/>);
 drop(el,'Novo lead');
 expect(onMove).not.toHaveBeenCalled();
 act(()=>root.render(<PipelineBoard leads={[lead]} onOpen={vi.fn()} onMove={onMove} busy/>));
 drop(el,'Primeiro contato');
 expect(onMove).not.toHaveBeenCalled();
 act(()=>root.render(<PipelineBoard leads={[lead]} onOpen={vi.fn()} onMove={onMove}/>));
 drop(el,'Primeiro contato');
 expect(onMove).toHaveBeenCalledWith(lead,'primeiro_contato');
});

it('etapa vazia fica recolhida e ainda recebe o cartão solto; a faixa leva às fases com oportunidade',async()=>{
 const onMove=vi.fn(async()=>true),outro={...lead,id:'outro',etapa:'negociacao'};
 const el=render(<PipelineBoard leads={[lead,outro]} onOpen={vi.fn()} onMove={onMove}/>);
 const vazia=[...el.querySelectorAll('.pipeline-board__column[data-empty]')].find(c=>c.querySelector('h3').textContent==='Em qualificação');
 expect(vazia.querySelector('ul')).toBeNull();
 const solto=new Event('drop',{bubbles:true,cancelable:true});solto.dataTransfer={getData:()=>lead.id};
 await act(async()=>vazia.dispatchEvent(solto));
 expect(onMove).toHaveBeenCalledWith(lead,'qualificacao');
 const fases=[...el.querySelectorAll('nav[aria-label="Ir para a fase"] button')];
 expect(fases).toHaveLength(2);
 const rolar=Element.prototype.scrollIntoView,rolou=vi.fn();Element.prototype.scrollIntoView=function(){rolou(this.querySelector('h2').textContent);};
 act(()=>fases[1].click());Element.prototype.scrollIntoView=rolar;
 expect(fases[1].textContent).toBe(`${rolou.mock.calls[0][0]} (1)`);
});

it('Desfazer volta o lead à etapa anterior e some quando ele muda depois; as fases sem lead ficam juntas',async()=>{
 let leads=[{...lead,etapaDesde:'2020-01-01'}];const onMove=vi.fn(async(l,etapa)=>{leads=leads.map(x=>({...x,etapa}));return true;});
 const el=render(<PipelineBoard leads={leads} onOpen={vi.fn()} onMove={onMove}/>),montar=()=>act(()=>root.render(<PipelineBoard leads={leads} onOpen={vi.fn()} onMove={onMove}/>));
 const desfazer=()=>[...el.querySelectorAll('button')].find(b=>b.textContent==='Desfazer');
 const mover=async etapa=>{const select=el.querySelector('select');act(()=>{select.value=etapa;select.dispatchEvent(new Event('change',{bubbles:true}));});await act(async()=>[...el.querySelectorAll('button')].find(b=>b.textContent==='Mover').click());montar();};
 expect(el.querySelector('.pipeline-board__card').textContent).toContain('nesta etapa');
 expect(el.querySelectorAll('.pipeline-board__idle section')).toHaveLength(6);
 await mover('qualificacao');
 await act(async()=>desfazer().click());montar();
 expect(onMove).toHaveBeenLastCalledWith(expect.objectContaining({id:'a',etapa:'qualificacao'}),'novo');
 expect(desfazer()).toBeUndefined();
 await mover('qualificacao');
 leads=leads.map(x=>({...x,etapa:'escopo'}));montar();
 expect(desfazer()).toBeUndefined();
 await mover('perdido');
 expect(desfazer()).toBeUndefined();
});

it('fases sem oportunidade começam recolhidas e se abrem ao arrastar um cartão até elas',()=>{
 const el=render(<PipelineBoard leads={[lead]} onOpen={vi.fn()} onMove={vi.fn()}/>);
 const recolhidas=el.querySelector('.pipeline-board__idle details');
 expect(recolhidas.querySelector('summary').textContent).toBe('6 fases sem oportunidade');
 expect(recolhidas.open).toBe(false);
 act(()=>{recolhidas.querySelector('summary').dispatchEvent(new Event('dragenter',{bubbles:true}));});
 expect(recolhidas.open).toBe(true);
});
