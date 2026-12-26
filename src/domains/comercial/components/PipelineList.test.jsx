import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,it,expect,vi} from 'vitest';
import {PipelineList,pipelineRows} from './PipelineList.jsx';
vi.mock('../../../hooks/useBreakpoint.js',()=>({useBreakpoint:()=>({isMobile:false})}));
let host,root;
afterEach(()=>{act(()=>root?.unmount());host?.remove();root=null;});
const lead={id:'a',nome:'João · serviço com identificação completa',etapa:'novo',proximaAtividadeEm:'2026-11-01',etapaDesde:'2026-10-01'};
function render(onMove){host=document.createElement('div');document.body.append(host);root=createRoot(host);act(()=>root.render(<PipelineList leads={[lead]} users={[]} onMove={onMove} onOpen={vi.fn()}/>));const select=host.querySelector('select[aria-label]')||[...host.querySelectorAll('select')].at(-1);const target=[...host.querySelectorAll('select')].find(e=>[...e.options].some(o=>o.value==='primeiro_contato'));act(()=>{target.value='primeiro_contato';target.dispatchEvent(new Event('change',{bubbles:true}));});return [...host.querySelectorAll('button')].find(b=>b.textContent==='Mover');}
it('filtra por contato e urgência sem alterar os dados',()=>{const leads=[lead,{...lead,id:'b',nome:'Outra',proximaAtividadeEm:'2027-01-01'}],before=JSON.stringify(leads);expect(pipelineRows(leads,'joao','overdue',Date.parse('2026-11-17')).map(l=>l.id)).toEqual(['a']);expect(JSON.stringify(leads)).toBe(before);});
it('selecionar não grava e um toque repetido não duplica a mudança em andamento',async()=>{let resolve;const move=vi.fn(()=>new Promise(r=>{resolve=r;}));const button=render(move);expect(move).not.toHaveBeenCalled();act(()=>{button.click();button.click();});expect(move).toHaveBeenCalledOnce();expect(move).toHaveBeenCalledWith(lead,'primeiro_contato');await act(async()=>resolve(true));});
it('permite tentar novamente após falha, sem exceção de página',async()=>{const move=vi.fn(async()=>{throw Error('offline');});const button=render(move);await act(async()=>button.click());expect(host.querySelector('[role=alert]').textContent).toContain('Não foi possível confirmar');expect(button.disabled).toBe(false);});
it('com um resultado, a contagem usa o singular e a próxima ação vazia tem texto único',()=>{host=document.createElement('div');document.body.append(host);root=createRoot(host);act(()=>root.render(<PipelineList leads={[{...lead,proximaAtividadeEm:''}]} users={[]} onMove={vi.fn()} onOpen={vi.fn()}/>));expect(host.textContent).toContain('1–1 de 1 oportunidade');expect(host.textContent).not.toContain('1 oportunidades');expect(host.textContent).toContain('Sem próxima ação');expect(host.textContent).not.toContain('Próxima ação: Sem');});
it('etapa não reconhecida não mostra o código nem oferece mover sem escolher',()=>{host=document.createElement('div');document.body.append(host);root=createRoot(host);act(()=>root.render(<PipelineList leads={[{...lead,etapa:'etapa_antiga'}]} users={[]} onMove={vi.fn()} onOpen={vi.fn()}/>));expect(host.textContent).toContain('Etapa antiga');expect(host.textContent).not.toContain('etapa_antiga');expect([...host.querySelectorAll('button')].find(b=>b.textContent==='Mover').disabled).toBe(true);});

it('filtra por responsável, limpa o filtro e o vazio traz o cadastro',()=>{
 host=document.createElement('div');document.body.append(host);root=createRoot(host);
 const montar=leads=>act(()=>root.render(<PipelineList leads={leads} users={[{id:'u',nome:'Ana'}]} onMove={vi.fn()} onOpen={vi.fn()} newLead={<button>Novo lead</button>}/>));
 montar([{...lead,responsavelId:'u'},{...lead,id:'b',nome:'Bruno'}]);
 const campo=[...host.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='sem'));
 act(()=>{campo.value='sem';campo.dispatchEvent(new Event('change',{bubbles:true}));});
 expect(host.textContent).toContain('1–1 de 1');expect(host.textContent).toContain('Bruno');expect(host.textContent).not.toContain('João');
 act(()=>{campo.value='u';campo.dispatchEvent(new Event('change',{bubbles:true}));});
 montar([{...lead,id:'b',nome:'Bruno'}]);
 act(()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Limpar filtros').click());
 expect(host.textContent).toContain('Bruno');
 montar([]);
 expect([...host.querySelectorAll('button')].some(b=>b.textContent==='Novo lead')).toBe(true);
});

it('com busca e resultados na tela, Limpar filtros aparece e desfaz a busca',()=>{
 host=document.createElement('div');document.body.append(host);root=createRoot(host);
 act(()=>root.render(<PipelineList leads={[lead,{...lead,id:'b',nome:'Bruno'}]} users={[]} onMove={vi.fn()} onOpen={vi.fn()}/>));
 const limpar=()=>[...host.querySelectorAll('button')].filter(b=>b.textContent==='Limpar filtros');
 expect(limpar()).toHaveLength(0);
 const campo=host.querySelector('input');
 act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,'bruno');campo.dispatchEvent(new Event('input',{bubbles:true}));});
 expect(host.textContent).toContain('1–1 de 1');
 expect(limpar()).toHaveLength(1);
 act(()=>limpar()[0].click());
 expect(host.textContent).toContain('1–2 de 2');
 expect(limpar()).toHaveLength(0);
});
