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

it('recusar proposta pergunta antes, mantém o lead na etapa e não sobrescreve quem mudou',async()=>{
 const update=vi.fn(async()=>({ok:true}));
 const el=render(<Comercial data={base} update={update} showToast={vi.fn()} currentUser={admin} view="com_deals" onTab={vi.fn()}/>);
 await clicar(el,'Marcar como recusada');
 expect(dialogo().textContent).toContain('Maria');
 await clicar(dialogo(),'Cancelar');
 expect(update).not.toHaveBeenCalled();
 await clicar(el,'Marcar como recusada');
 await clicar(dialogo(),'Marcar como recusada');
 const aplicar=update.mock.calls[0][0],depois=aplicar(base).comercial;
 expect(depois.propostas[0].status).toBe('rejeitada');
 expect(depois.leads[0].etapa).toBe('negociacao');
 expect(aplicar({...base,comercial:{...base.comercial,propostas:[{...proposta,status:'aceita'}]}}).comercial.propostas[0].status).toBe('aceita');
});

it('propostas: as abertas vêm primeiro pela validade e a vencida é dita',()=>{
 const propostas=[{...proposta,id:'a',numero:'A',status:'aceita',validade:'2020-01-01'},{...proposta,id:'b',numero:'B',validade:'2099-01-01'},{...proposta,id:'c',numero:'C',validade:'2020-02-01'}];
 const el=render(<Comercial data={{...base,comercial:{...base.comercial,propostas}}} update={vi.fn()} showToast={vi.fn()} currentUser={admin} view="com_propostas" onTab={vi.fn()}/>);
 const cartoes=[...el.querySelectorAll('.commercial-proposal')].map(c=>c.textContent);
 expect(cartoes.map(t=>/vencida em/.test(t))).toEqual([true,false,false]);
 expect(cartoes[1]).toContain('B');
});

it('cliente, parceiro e meta: o erro fica no campo, some ao corrigir ou reabrir e nada é gravado',async()=>{
 const update=vi.fn(),tela=v=><Comercial data={base} update={update} showToast={vi.fn()} currentUser={admin} view={v} onTab={vi.fn()}/>;
 const el=render(tela('com_clientes'));
 const invalidos=()=>dialogo().querySelectorAll('[aria-invalid="true"]').length;
 await clicar(el,'Cadastrar cliente');
 await act(async()=>[...dialogo().querySelectorAll('button')].find(b=>/^Salvar/.test(b.textContent.trim())).click());
 expect(dialogo().textContent).toContain('Informe o nome do cliente.');
 expect(dialogo().textContent).toContain('Informe o CPF.');
 expect(invalidos()).toBe(2);
 const nome=dialogo().querySelector('[aria-invalid="true"]');
 act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(nome,'Rita');nome.dispatchEvent(new Event('input',{bubbles:true}));});
 expect(invalidos()).toBe(1);
 act(()=>root.unmount());root=createRoot(host);
 act(()=>root.render(<>{tela('com_parceiros')}<ConfirmacaoHost/></>));
 await clicar(host,'Cadastrar parceiro');
 await act(async()=>[...dialogo().querySelectorAll('button')].find(b=>/^Salvar/.test(b.textContent.trim())).click());
 expect(dialogo().textContent).toContain('Informe o nome do parceiro.');
 expect(update).not.toHaveBeenCalled();
});

it('quadro e lista do Pipeline usam a mesma busca e o mesmo vazio',async()=>{
 const el=render(<PipelineList leads={[lead]} users={[]} Board={PipelineBoard} onOpen={vi.fn()} onMove={vi.fn()}/>);
 expect(el.querySelectorAll('.pipeline-board__card')).toHaveLength(1);
 escolher([...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='missing')),'missing');
 expect(el.textContent).toContain('Nenhuma oportunidade com estes filtros');
 expect(el.querySelector('.pipeline-board')).toBeNull();
});

it('imóveis: sem portfólio a visão geral mostra só o próximo passo; unidades filtram por situação',async()=>{
 const props={appData:{obras:[],usuarios:[admin]},currentUser:admin,onSave:vi.fn(),onSection:vi.fn(),onLegacyNavigate:vi.fn()};
 const el=render(<RealEstateCommercial {...props} section="overview" commercial={{...imoveis,empreendimentos:[],unidadesImobiliarias:[]}}/>);
 expect(el.textContent).toContain('Comece pelo portfólio');
 expect(el.querySelector('.mrc-kpi-strip')).toBeNull();
 expect(el.querySelector('select')).toBeNull();
 const duas={...imoveis,unidadesImobiliarias:[...imoveis.unidadesImobiliarias,{id:'u2',empreendimentoId:'e',codigo:'202',status:'vendida',valorTabela:1}]};
 act(()=>root.render(<RealEstateCommercial {...props} section="units" commercial={duas}/>));
 escolher(el.querySelector('select[aria-label="Situação"]'),'vendida');
 expect(el.querySelectorAll('.re-unit')).toHaveLength(1);
 expect(el.querySelector('.re-unit').textContent).toContain('202');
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
 await clicar(el,'Mover');
 const aviso=[...el.querySelectorAll('[role=status]')].find(n=>n.textContent.includes('Maria movido'));
 expect(aviso.className).not.toContain('sr-only');
});

it('lead com etapa desconhecida continua visível no quadro',()=>{
 const el=render(<PipelineBoard leads={[{...lead,etapa:'etapa_antiga'}]} onOpen={vi.fn()} onMove={vi.fn()}/>);
 expect([...el.querySelectorAll('h2')].at(0).textContent).toBe('Etapa não reconhecida');
 expect(el.querySelector('.pipeline-board__card').textContent).toContain('Maria');
});

var imoveis={empreendimentos:[{id:'e',nome:'Vista Mar'}],unidadesImobiliarias:[{id:'un',empreendimentoId:'e',codigo:'101',numero:'101',status:'disponivel',valorTabela:1000}],imoveisAvulsos:[],corretores:[],reservasImobiliarias:[],vendasImobiliarias:[],visitasImobiliarias:[],leads:[lead]};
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

it('venda de imóveis: registrar pergunta antes, porque não há edição, e grava sobre os dados vigentes',async()=>{
 const onSave=vi.fn(async()=>true);
 const el=render(<RealEstateCommercial commercial={imoveis} appData={{obras:[],usuarios:[admin]}} currentUser={admin} section="sales" onSave={onSave} onSection={vi.fn()} onLegacyNavigate={vi.fn()}/>);
 await clicar(el,'Nova venda');
 const formulario=document.querySelector('[role=dialog] form');
 escolher([...formulario.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='unit:un')),'unit:un');
 const valor=formulario.querySelector('input[type=number]');
 act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(valor,'1000');valor.dispatchEvent(new Event('input',{bubbles:true}));});
 const pergunta=()=>[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].find(d=>d.textContent.includes('Registrar a venda de'));
 await act(async()=>enviarForm(formulario));
 expect(pergunta().textContent).toContain('não tem edição nem cancelamento');
 await clicar(pergunta(),'Cancelar');
 expect(onSave).not.toHaveBeenCalled();
 await act(async()=>enviarForm(formulario));
 await clicar(pergunta(),'Registrar venda');
 expect(onSave).toHaveBeenCalledOnce();
 const gravar=onSave.mock.calls[0][0];
 expect(gravar(imoveis).vendasImobiliarias).toHaveLength(1);
 // Vendida por outra pessoa durante a pergunta: a regra recusa em vez de vender de novo.
 expect(()=>gravar({...imoveis,unidadesImobiliarias:[{...imoveis.unidadesImobiliarias[0],status:'vendida'}]})).toThrow();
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

it('indicações: resumo na faixa comum, pesquisa com nota marcada e sem percentual com ponto',async()=>{
 const el=render(<Comercial data={{...base,obras:[{id:'o1',name:'Obra Sol',status:'done'}],comercial:{...base.comercial,pesquisas:[{id:'p1',obraId:'o1',nota:4,comentario:'Atrasou',data:'2026-12-01'}]}}} update={vi.fn()} showToast={vi.fn()} currentUser={admin} view="com_indicacoes" onTab={vi.fn()}/>);
 expect(el.querySelectorAll('.mrc-kpi-strip .mrc-kpi-strip__item')).toHaveLength(4);
 expect(el.querySelector('.commercial-proposal [data-tone="danger"]').textContent).toBe('Nota 4 · detrator');
 expect(el.textContent).toContain('“Atrasou”');
 await clicar(el,'Pesquisa');
 await clicar(dialogo(),'Salvar');
 expect(dialogo().textContent).toContain('Escolha a obra.');
 expect(dialogo().textContent).toContain('Informe a nota de 0 a 10.');
 await clicar(dialogo(),'10');
 expect(dialogo().textContent).not.toContain('Informe a nota');
 expect(dialogo().querySelector('[aria-pressed="true"]').textContent).toBe('10');
 expect(dialogo().textContent).toContain('Promotor: peça indicação');
});
