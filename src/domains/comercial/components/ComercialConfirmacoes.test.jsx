import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeAll,expect,it,vi} from 'vitest';

vi.mock('../../../hooks/useBreakpoint',()=>({useBreakpoint:()=>({isMobile:false,cols:()=>'1fr',formGrid:()=>'1fr'})}));
import Comercial from './ComercialView.jsx';
import {PipelineBoard} from './PipelineBoard.jsx';
import {PipelineList} from './PipelineList.jsx';
import {RealEstateCommercial} from '../RealEstateCommercial.jsx';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';

beforeAll(()=>{window.matchMedia??=()=>({matches:true,addEventListener(){},removeEventListener(){}});});
let host,root;
afterEach(()=>{act(()=>root?.unmount());host?.remove();root=null;});
const admin={id:'u',nome:'Ana',role:'admin',active:true};
const lead={id:'l1',nome:'Maria',etapa:'negociacao',status:'ativo',responsavelId:'u',historico:[],proximaAtividade:'Ligar',proximaAtividadeEm:'2020-01-05T09:00'};
const proposta={id:'p1',numero:'PROP-0001',versao:1,leadId:'l1',objeto:'Casa',valor:1000,status:'enviada',historico:[]};
const base={usuarios:[admin],obras:[],config:{},comercial:{leads:[lead],propostas:[proposta]}};
const render=ui=>{host=document.createElement('div');document.body.append(host);root=createRoot(host);act(()=>root.render(<>{ui}<ConfirmacaoHost/></>));return host;};
const botao=(raiz,texto)=>[...raiz.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const clicar=(raiz,texto)=>act(async()=>botao(raiz,texto).click());
const dialogo=()=>document.querySelector('[role="dialog"]');
const escolher=(select,valor)=>act(()=>{select.value=valor;select.dispatchEvent(new Event('change',{bubbles:true}));});

it('aceitar proposta pergunta antes e grava uma vez sobre os dados vigentes',async()=>{
 const update=vi.fn(async()=>({ok:true}));
 const el=render(<Comercial data={base} update={update} showToast={vi.fn()} currentUser={admin} view="com_deals" onTab={vi.fn()}/>);
 expect(el.querySelector('.commercial-proposal').textContent).toContain('Enviada');
 await clicar(el,'Aceitar');
 expect(dialogo().textContent).toContain('Aceitar a proposta PROP-0001?');
 await clicar(dialogo(),'Cancelar');
 expect(update).not.toHaveBeenCalled();
 await clicar(el,'Aceitar');
 await clicar(dialogo(),'Aceitar proposta');
 expect(update).toHaveBeenCalledOnce();
 const aplicar=update.mock.calls[0][0];
 const outro={...lead,id:'l2',nome:'Chegou durante a pergunta'};
 const depois=aplicar({...base,comercial:{...base.comercial,leads:[lead,outro]}}).comercial;
 expect(depois.propostas[0].status).toBe('aceita');
 expect(depois.leads.map(l=>l.id)).toEqual(['l1','l2']);
 expect(depois.contratos).toHaveLength(1);
 expect(depois.contratos[0]).toMatchObject({numero:'CONT-0001',propostaId:'p1',status:'elaboracao'});
 // Contrato já criado por outra pessoa enquanto a pergunta estava aberta: não duplica.
 expect(aplicar({...base,comercial:{...base.comercial,contratos:[{id:'k',propostaId:'p1'}]}}).comercial.contratos).toHaveLength(1);
});

it('propostas: cada cartão tem uma ação à vista e a busca vazia oferece Limpar filtros',async()=>{
 const el=render(<Comercial data={base} update={vi.fn()} showToast={vi.fn()} currentUser={admin} view="com_propostas" onTab={vi.fn()}/>);
 const acoes=el.querySelector('.commercial-proposal__actions');
 expect([...acoes.children].map(n=>n.tagName)).toEqual(['BUTTON','DETAILS']);
 const situacao=[...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Todas as situações'));
 escolher(situacao,'aceita');
 expect(el.textContent).toContain('Nenhuma proposta neste filtro');
 await clicar(el,'Limpar filtros');
 expect(el.querySelectorAll('.commercial-proposal')).toHaveLength(1);
});

it('arquivar pelo Pipeline só grava depois da confirmação',async()=>{
 const update=vi.fn(async()=>({ok:true}));
 const el=render(<Comercial data={base} update={update} showToast={vi.fn()} currentUser={admin} view="com_pipeline" onTab={vi.fn()}/>);
 const etapa=()=>[...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='arquivado'));
 escolher(etapa(),'arquivado');
 const mover=()=>[...el.querySelectorAll('button')].find(b=>/^Mover( lead)?$/.test(b.textContent));
 await act(async()=>mover().click());
 expect(dialogo().textContent).toContain('Arquivar Maria?');
 await clicar(dialogo(),'Cancelar');
 expect(update).not.toHaveBeenCalled();
 await act(async()=>mover().click());
 await clicar(dialogo(),'Arquivar');
 expect(update.mock.calls[0][0](base).comercial.leads[0].etapa).toBe('arquivado');
});

it('lead sem nome mostra o erro no campo e não grava',async()=>{
 const update=vi.fn();
 const el=render(<Comercial data={base} update={update} showToast={vi.fn()} currentUser={admin} view="com_relationships" onTab={vi.fn()}/>);
 expect(el.querySelector('.commercial-lead-row [data-tone=danger]').textContent).toContain('Atrasada: Ligar');
 await clicar(el,'Novo lead');
 await clicar(dialogo(),'Salvar lead');
 expect(update).not.toHaveBeenCalled();
 expect(dialogo().textContent).toContain('Informe o nome do lead.');
 expect(dialogo().querySelectorAll('[aria-invalid="true"]')).toHaveLength(2);
});

it('lista do Pipeline escreve Atrasada e mostra o aviso depois de mover',async()=>{
 const el=render(<PipelineList leads={[lead]} users={[]} onOpen={vi.fn()} onMove={vi.fn(async()=>true)}/>);
 expect(el.textContent).toContain('Atrasada: Ligar');
 escolher([...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='escopo')),'escopo');
 await clicar(el,'Mover lead');
 const aviso=[...el.querySelectorAll('[role=status]')].find(n=>n.textContent.includes('Maria movido'));
 expect(aviso.className).not.toContain('sr-only');
});

it('lead com etapa desconhecida continua visível no quadro',()=>{
 const el=render(<PipelineBoard leads={[{...lead,etapa:'etapa_antiga'}]} onOpen={vi.fn()} onMove={vi.fn()}/>);
 expect([...el.querySelectorAll('h2')].at(-1).textContent).toBe('Etapa não reconhecida');
 expect(el.querySelector('.pipeline-board__card').textContent).toContain('Maria');
});

const imoveis={empreendimentos:[{id:'e',nome:'Vista Mar'}],unidadesImobiliarias:[{id:'un',empreendimentoId:'e',codigo:'101',numero:'101',status:'disponivel',valorTabela:1000}],imoveisAvulsos:[],corretores:[],reservasImobiliarias:[],vendasImobiliarias:[],visitasImobiliarias:[],leads:[lead]};
const enviarForm=form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
it('venda de imóveis: a recusa da regra fica escrita no diálogo da reserva',async()=>{
 const onSave=vi.fn();
 const el=render(<RealEstateCommercial commercial={imoveis} appData={{obras:[],usuarios:[admin]}} currentUser={admin} section="reservations" onSave={onSave} onSection={vi.fn()} onLegacyNavigate={vi.fn()}/>);
 await clicar(el,'Registrar reserva');
 await act(async()=>enviarForm(dialogo().querySelector('form')));
 expect(onSave).not.toHaveBeenCalled();
 expect(dialogo().querySelector('[role=alert]').textContent.length).toBeGreaterThan(5);
});

it('venda de imóveis: dois envios gravam uma vez',async()=>{
 let responder;const onSave=vi.fn(()=>new Promise(r=>{responder=r;}));
 const el=render(<RealEstateCommercial commercial={imoveis} appData={{obras:[],usuarios:[admin]}} currentUser={admin} section="units" onSave={onSave} onSection={vi.fn()} onLegacyNavigate={vi.fn()}/>);
 await act(async()=>[...el.querySelectorAll('button')].find(b=>/101/.test(b.textContent)).click());
 const form=dialogo().querySelector('form');
 await act(async()=>{enviarForm(form);enviarForm(form);});
 expect(onSave).toHaveBeenCalledOnce();
 await act(async()=>responder(true));
 expect(dialogo()).toBeNull();
});

it('venda de imóveis: filtros da visão geral têm rótulo e Limpar filtros',async()=>{
 const el=render(<RealEstateCommercial commercial={imoveis} appData={{obras:[],usuarios:[admin]}} currentUser={admin} section="overview" onSave={vi.fn()} onSection={vi.fn()} onLegacyNavigate={vi.fn()}/>);
 const campo=[...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='e'));
 expect(el.querySelector(`label[for="${campo.id}"]`).textContent).toContain('Empreendimento');
 expect(botao(el,'Limpar filtros')).toBeUndefined();
 escolher(campo,'e');
 await clicar(el,'Limpar filtros');
 expect(campo.value).toBe('');
});
