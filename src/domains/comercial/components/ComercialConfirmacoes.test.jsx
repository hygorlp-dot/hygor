import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeAll,expect,it,vi} from 'vitest';

vi.mock('../../../hooks/useBreakpoint',()=>({useBreakpoint:()=>({isMobile:false,cols:()=>'1fr',formGrid:()=>'1fr'})}));
vi.mock('../../../api',async original=>({...(await original()),enviarArquivoOneDrive:vi.fn(async()=>({ok:true,item:{id:'x',name:'planta.pdf',webUrl:'https://exemplo.test/planta'},path:'p'}))}));
import {enviarArquivoOneDrive} from '../../../api';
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
 escolher([...el.querySelectorAll('label')].find(l=>l.textContent==='Situação').control,'vendida');
 expect(el.querySelectorAll('.re-unit')).toHaveLength(1);
 expect(el.querySelector('.re-unit').textContent).toContain('202');
});

it('imóveis: unidade de empreendimento que não existe mais continua na lista',()=>{
 const orfa={...imoveis,unidadesImobiliarias:[...imoveis.unidadesImobiliarias,{id:'u3',empreendimentoId:'apagado',codigo:'303',status:'disponivel',valorTabela:1}]};
 const el=render(<RealEstateCommercial appData={{obras:[],usuarios:[admin]}} currentUser={admin} onSave={vi.fn()} onSection={vi.fn()} onLegacyNavigate={vi.fn()} section="units" commercial={orfa}/>);
 const grupo=[...el.querySelectorAll('.re-unit-group')].at(-1);
 expect(grupo.querySelector('h3').textContent).toBe('Sem empreendimento');
 expect(grupo.textContent).toContain('303');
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
 expect([...el.querySelectorAll('h2')].at(0).textContent).toBe('Etapa antiga');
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
 const unidade=dialogo().querySelector('[data-campo=unidadeId]');
 expect(unidade.querySelector('[role=alert]').textContent).toContain('Selecione uma unidade');
 expect(document.activeElement).toBe(unidade.querySelector('select'));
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
 expect(el.querySelector('.commercial-proposal [data-tone="danger"]').textContent).toBe('Nota 4 · não indicaria');
 expect(el.textContent).toContain('“Atrasou”');
 await clicar(el,'Pesquisa');
 await clicar(dialogo(),'Salvar');
 expect(dialogo().textContent).toContain('Escolha a obra.');
 expect(dialogo().textContent).toContain('Informe a nota de 0 a 10.');
 await clicar(dialogo(),'10');
 expect(dialogo().textContent).not.toContain('Informe a nota');
 expect(dialogo().querySelector('[aria-pressed="true"]').textContent).toBe('10');
 expect(dialogo().textContent).toContain('Indicaria: peça indicação');
});

const comercial=(view,dados={},props={})=>render(<Comercial data={{...base,comercial:{...base.comercial,...dados}}} update={vi.fn()} showToast={vi.fn()} currentUser={admin} view={view} onTab={vi.fn()} {...props}/>);
const campoPor=(raiz,texto)=>{const rotulo=[...raiz.querySelectorAll('label')].find(l=>l.textContent.replace(/\s*\*$/,'').trim()===texto);return document.getElementById(rotulo.htmlFor);};
const digitar=(campo,valor)=>act(()=>{Object.getOwnPropertyDescriptor((campo.tagName==='TEXTAREA'?HTMLTextAreaElement:HTMLInputElement).prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});

it('Nova proposta não escolhe o cliente entre vários e traz os dados do lead sem apagar o que foi digitado',async()=>{
 const leads=[{...lead,servico:'Reforma',orcamentoEstimado:500},{...lead,id:'l2',nome:'João',servico:'Casa',orcamentoEstimado:900}];
 const el=comercial('com_propostas',{leads});
 await clicar(el,'Nova proposta');
 const campoLead=campoPor(dialogo(),'Lead');
 expect(campoLead.value).toBe('');
 escolher(campoLead,'l1');
 expect(campoPor(dialogo(),'Objeto').value).toBe('Reforma');
 digitar(campoPor(dialogo(),'Objeto'),'Reforma da cozinha');
 escolher(campoLead,'l2');
 expect(campoPor(dialogo(),'Objeto').value).toBe('Reforma da cozinha');
 expect(Number(campoPor(dialogo(),'Valor').value)).toBe(900);
});

it('Nova proposta com um único lead ativo já vem com ele, e o vazio tem uma só ação',async()=>{
 const el=comercial('com_propostas',{propostas:[]});
 expect([...el.querySelectorAll('button')].filter(b=>b.textContent.trim()==='Nova proposta')).toHaveLength(1);
 await clicar(el,'Nova proposta');
 expect(campoPor(dialogo(),'Lead').value).toBe('l1');
});

it('ficha do lead: excluir fica no menu, a situação sai com nome e documento sem link avisa no campo',async()=>{
 const el=comercial('com_relationships',{atividades:[{id:'a1',leadId:'l1',titulo:'Ligar',status:'pendente',dataHora:'2026-12-01T09:00'}]});
 await act(async()=>el.querySelector('.commercial-lead-row').click());
 const excluir=[...dialogo().querySelectorAll('button')].find(b=>b.textContent.trim()==='Excluir lead');
 expect(excluir.closest('details').querySelector('summary').getAttribute('aria-label')).toBe('Mais ações do lead');
 await clicar(dialogo(),'Atividades');
 expect(dialogo().textContent).toContain('Pendente');
 await clicar(dialogo(),'Propostas');
 expect(dialogo().textContent).toContain('PROP-0001 · Versão 1');
 expect(dialogo().textContent).toContain('Enviada');
 await clicar(dialogo(),'Documentos');
 await clicar(dialogo(),'Adicionar');
 expect(dialogo().textContent).toContain('Informe o nome do documento.');
 expect(dialogo().textContent).toContain('Cole o link do arquivo.');
});

it('Relacionamentos divide em páginas, ordena por nome, dá nome à etapa antiga e agenda ação pela linha',async()=>{
 const leads=Array.from({length:14},(_,i)=>({...lead,id:`l${i}`,nome:`Lead ${String.fromCharCode(78-i)}`,etapa:i?'novo':'proposta'}));
 const el=comercial('com_relationships',{leads});
 const linhas=()=>[...el.querySelectorAll('.commercial-lead-row')];
 expect(linhas()).toHaveLength(12);
 expect(linhas()[0].textContent).toContain('Etapa antiga');
 escolher(campoPor(el,'Ordenar por'),'nome');
 expect(linhas()[0].textContent).toContain('Lead A');
 await act(async()=>el.querySelector('[aria-label="Agendar ação com Lead A"]').click());
 expect(dialogo().querySelector('input,textarea')).toBeTruthy();
});

it('sem vendas, o relatório diz Sem vendas, como o painel',()=>{
 const texto=comercial('com_relatorios').textContent;
 expect(texto).toContain('Sem vendas');
 expect(texto).not.toContain('0,0%');
});

// L11 (27/12/2026): a conversão conta o lead do período que virou venda e não passa de 100%.
it('o relatório do mês não passa de 100% e mostra à parte as vendas de leads anteriores, e o painel usa a mesma conta',()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,10,25,12));
 try{
  const novo=(id,createdAt)=>({...lead,id,nome:id,etapa:'novo',createdAt});
  const venda=(id,leadId)=>({id,leadId,responsavelId:'u',valor:100,fechadaEm:'2026-11-20'});
  const dados={leads:[novo('n1','2026-11-03'),novo('n2','2026-11-10'),novo('o1','2026-10-05'),novo('o2','2026-09-05')],
   vendas:[venda('v1','n1'),venda('v2','o1'),venda('v3','o2'),venda('v4','n1')]};
  const el=comercial('com_relatorios',dados);
  escolher(campoPor(el,'Período'),'mes:2026-11');
  const linha=[...el.querySelectorAll('tbody tr')].find(tr=>tr.textContent.includes('Ana'));
  expect(linha.lastElementChild.textContent).toBe('50,0%');
  expect(el.textContent).toContain('2 vendas de leads anteriores ao período');
  expect(el.textContent).not.toContain('acima de 100%');
  act(()=>root.unmount());host.remove();
  // Painel, todo o histórico: 3 dos 4 leads viraram venda (antes: 4 vendas ÷ 4 leads = 100%).
  expect(comercial('com_dash',dados).textContent).toContain('75,0%');
 }finally{vi.useRealTimers();}
});

it('falha ao gravar mostra o motivo do servidor',async()=>{
 const showToast=vi.fn();
 const el=comercial('com_relationships',{},{showToast,update:vi.fn(async()=>({ok:false,reason:'Sua sessão expirou.'}))});
 await act(async()=>el.querySelector('.commercial-lead-row').click());
 await clicar(dialogo(),'Salvar lead');
 expect(showToast.mock.calls.at(-1)[0]).toContain('Sua sessão expirou.');
});

it('reserva: mostra o mínimo, confirma com resumo e grava sobre os dados vigentes',async()=>{
 const onSave=vi.fn(async()=>true),comercialImoveis={...imoveis,unidadesImobiliarias:[{...imoveis.unidadesImobiliarias[0],valorMinimo:800}]};
 const el=render(<RealEstateCommercial commercial={comercialImoveis} appData={{obras:[],usuarios:[admin]}} currentUser={admin} section="reservations" onSave={onSave} onSection={vi.fn()} onLegacyNavigate={vi.fn()}/>);
 await clicar(el,'Registrar reserva');
 const form=dialogo().querySelector('form'),campo=nome=>form.querySelector(`[data-campo=${nome}] :is(input,select)`);
 escolher(campo('unidadeId'),'un');
 expect(form.querySelector('[data-campo=valor]').textContent).toContain('Mínimo: R$');
 digitar(campo('valor'),'900');digitar(campo('validade'),'2099-01-10');
 await act(async()=>enviarForm(form));
 const pergunta=[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].find(d=>d.textContent.includes('Reservar Vista Mar · 101?'));
 expect(pergunta.textContent).toContain('até 10/01/2099');
 expect(onSave).not.toHaveBeenCalled();
 await clicar(pergunta,'Reservar');
 expect(onSave.mock.calls[0][0](comercialImoveis).reservasImobiliarias).toHaveLength(1);
});

it('vendas de imóveis: busca por cliente e Limpar filtros',async()=>{
 const el=render(<RealEstateCommercial commercial={{...imoveis,vendasImobiliarias:[{id:'v',unidadeId:'un',leadId:'l1',valor:1000,status:'ativa'}]}} appData={{obras:[],usuarios:[admin]}} currentUser={admin} section="sales" onSave={vi.fn()} onSection={vi.fn()} onLegacyNavigate={vi.fn()}/>);
 const busca=[...el.querySelectorAll('label')].find(l=>l.textContent==='Pesquisar por imóvel ou cliente').control;
 digitar(busca,'maria');expect(el.querySelectorAll('tbody tr')).toHaveLength(1);
 digitar(busca,'xyz');expect(el.textContent).toContain('Nenhuma venda com estes filtros');
 await clicar(el,'Limpar filtros');
 expect(el.querySelectorAll('tbody tr')).toHaveLength(1);
});

it('painel: Ver todas abre as demais pendências, e sem dados Cadastrar lead abre a ficha',async()=>{
 const el=comercial('com_workspace',{leads:Array.from({length:8},(_,i)=>({...lead,id:`l${i}`,nome:`Lead ${i}`,proximaAtividadeEm:'',etapaDesde:new Date().toISOString()})),propostas:[]});
 expect(el.querySelectorAll('.commercial-action-list button')).toHaveLength(6);
 await clicar(el,'Ver todas (8)');
 expect(el.querySelectorAll('.commercial-action-list button')).toHaveLength(8);
 act(()=>root.unmount());host.remove();
 const vazio=comercial('com_workspace',{leads:[],propostas:[]});
 await clicar(vazio,'Cadastrar lead');
 expect(botao(dialogo(),'Salvar lead')).toBeTruthy();
});

it('agenda e jornada: situação com nome, conclusão grava só a atividade e o quadro é o do Pipeline',async()=>{
 const update=vi.fn(async()=>({ok:true})),atividades=[{id:'a1',leadId:'l1',titulo:'Ligar',status:'pendente',dataHora:'2020-01-05T09:00'},{id:'a2',leadId:'l1',titulo:'Enviar',status:'concluida',dataHora:'2020-01-06T09:00'}];
 const el=comercial('com_agenda',{atividades,reunioes:[{id:'r1',leadId:'l1',status:'cancelada',tipo:'visita',dataHora:'2020-01-07T09:00'}]},{update});
 expect(el.textContent).toContain('Atividade · Pendente · Atrasada');
 expect(el.textContent).toContain('Reunião · Cancelada');
 await clicar(el,'Concluir');
 expect(update.mock.calls[0][0]({...base,comercial:{...base.comercial,atividades}}).comercial.atividades.map(a=>a.status)).toEqual(['concluida','concluida']);
 act(()=>root.unmount());host.remove();
 expect(comercial('com_jornada').querySelector('.pipeline-board__card').textContent).toContain('Maria');
});

it('anexo da proposta vai para a pasta da proposta e entra no formulário; arquivo grande é recusado',async()=>{
 const showToast=vi.fn(),el=comercial('com_propostas',{},{showToast});
 await clicar(el,'Nova proposta');
 const anexar=async(arquivo,pronto)=>{const campo=dialogo().querySelector('input[type=file]');Object.defineProperty(campo,'files',{configurable:true,value:[arquivo]});await act(async()=>{campo.dispatchEvent(new Event('change',{bubbles:true}));await vi.waitFor(()=>expect(pronto()).toBe(true));});};
 const grande=new File(['x'],'grande.pdf');Object.defineProperty(grande,'size',{value:6*1024*1024});
 await anexar(grande,()=>showToast.mock.calls.length===1);
 expect(showToast.mock.calls[0]).toEqual(['O arquivo deve ter no máximo 5,5 MB.','error']);
 expect(enviarArquivoOneDrive).not.toHaveBeenCalled();
 await anexar(new File(['x'],'planta.pdf'),()=>showToast.mock.calls.length===2);
 expect(enviarArquivoOneDrive.mock.calls[0][0]).toMatchObject({obraName:'Comercial',category:'comercial',subfolder:'Propostas comerciais/PROP-0002',fileName:'planta.pdf'});
 expect(dialogo().querySelector('a[href="https://exemplo.test/planta"]').textContent).toContain('planta');
});

it('agenda: Concluir avisa quando o servidor recusa',async()=>{
 const showToast=vi.fn(),update=vi.fn(async()=>({ok:false,reason:'Sem conexão.'}));
 const dados={...base,comercial:{...base.comercial,atividades:[{id:'a1',leadId:'l1',titulo:'Ligar',status:'pendente',dataHora:'2020-01-05T09:00'}]}};
 const el=render(<Comercial data={dados} update={update} showToast={showToast} currentUser={admin} view="com_agenda" onTab={vi.fn()}/>);
 await clicar(el,'Concluir');
 expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Sem conexão.'),'error');
});

const dialogos=()=>[...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')];
const comTexto=texto=>dialogos().findLast(d=>d.textContent.includes(texto));
const abrirFicha=async(update,showToast=vi.fn())=>{
 const el=render(<Comercial data={base} update={update} showToast={showToast} currentUser={admin} view="com_relationships" onTab={vi.fn()}/>);
 await act(async()=>el.querySelector('.commercial-lead-row').click());
 return comTexto('Lead · Maria');
};

it('ficha do lead: marcar como perdido pede o motivo e grava junto o que foi digitado',async()=>{
 const update=vi.fn(async()=>({ok:true})),ficha=await abrirFicha(update);
 digitar(campoPor(ficha,'Nome'),'Maria Souza');
 escolher(campoPor(ficha,'Etapa'),'perdido');
 await clicar(ficha,'Salvar lead');
 const perda=comTexto('Registrar a perda de Maria Souza');
 expect(perda).toBeTruthy();
 await clicar(perda,'Confirmar perda');
 expect(perda.textContent).toContain('Informe o motivo da perda.');
 expect(update).not.toHaveBeenCalled();
 // Desistir da perda devolve a ficha com o que foi digitado.
 await clicar(perda,'Cancelar');
 expect(campoPor(comTexto('Lead · Maria'),'Nome').value).toBe('Maria Souza');
 await clicar(comTexto('Lead · Maria'),'Salvar lead');
 const denovo=comTexto('Registrar a perda de'),motivo=campoPor(denovo,'Motivo');
 escolher(motivo,motivo.options[1].value);
 await clicar(denovo,'Confirmar perda');
 expect(update).toHaveBeenCalledOnce();
 const [gravado]=update.mock.calls[0][0](base).comercial.leads;
 expect(gravado).toMatchObject({nome:'Maria Souza',etapa:'perdido',status:'perdido',motivo:motivo.options[1].value});
 expect(gravado.historico.at(-1).tipo).toBe('perda');
 expect(gravado).not.toHaveProperty('ficha');
 expect(dialogos()).toHaveLength(0);
});

it('ficha do lead: arquivar e contratar pedem a mesma confirmação do quadro',async()=>{
 const update=vi.fn(async()=>({ok:true})),ficha=await abrirFicha(update);
 escolher(campoPor(ficha,'Etapa'),'contratado');
 await clicar(ficha,'Salvar lead');
 await clicar(comTexto('Marcar Maria como contratado?'),'Cancelar');
 expect(update).not.toHaveBeenCalled();
 escolher(campoPor(ficha,'Etapa'),'arquivado');
 await clicar(ficha,'Salvar lead');
 await clicar(comTexto('Arquivar Maria?'),'Arquivar');
 expect(update.mock.calls[0][0](base).comercial.leads[0]).toMatchObject({etapa:'arquivado',status:'arquivado'});
});

it('negociação sem valor mostra o erro no campo e não grava',async()=>{
 const update=vi.fn(async()=>({ok:true}));
 const el=render(<Comercial data={base} update={update} showToast={vi.fn()} currentUser={admin} view="com_deals" onTab={vi.fn()}/>);
 await clicar(el,'Negociar');
 digitar(campoPor(dialogo(),'Valor negociado'),'');
 await clicar(dialogo(),'Salvar negociação');
 expect(dialogo().textContent).toContain('Informe um valor maior que zero.');
 expect(update).not.toHaveBeenCalled();
 digitar(campoPor(dialogo(),'Valor negociado'),'900');
 await clicar(dialogo(),'Salvar negociação');
 expect(update.mock.calls[0][0](base).comercial.propostas[0]).toMatchObject({valor:900,status:'negociacao'});
});

it('salvar proposta avisa para qual etapa o lead passou',async()=>{
 const showToast=vi.fn(),update=vi.fn(async()=>({ok:true}));
 const el=render(<Comercial data={base} update={update} showToast={showToast} currentUser={admin} view="com_deals" onTab={vi.fn()}/>);
 await clicar(el,'Nova proposta');
 await clicar(dialogo(),'Salvar rascunho');
 expect(showToast.mock.calls[0][0]).toMatch(/^Proposta salva\. O lead Maria passou para .+\.$/);
 expect(update.mock.calls[0][0](base).comercial.leads[0].etapa).toBe('proposta_elaboracao');
});

it('perda pelo quadro sem observação não apaga as observações do lead',async()=>{
 const update=vi.fn(async()=>({ok:true}));
 const dados={...base,comercial:{...base.comercial,leads:base.comercial.leads.map(l=>({...l,observacoes:'Prefere contato à tarde'}))}};
 const el=render(<Comercial data={dados} update={update} showToast={vi.fn()} currentUser={admin} view="com_pipeline" onTab={vi.fn()}/>);
 escolher(el.querySelector('[aria-label^="Nova etapa de"]'),'perdido');
 await clicar(el,'Mover');
 const perda=comTexto('Registrar a perda de'),motivo=campoPor(perda,'Motivo');
 escolher(motivo,motivo.options[1].value);
 await clicar(perda,'Confirmar perda');
 expect(update.mock.calls[0][0](dados).comercial.leads[0]).toMatchObject({etapa:'perdido',observacoes:'Prefere contato à tarde'});
});

it('o motivo gravado na perda aparece em Motivos de perda, e o cadastro antigo também',()=>{
 const perdido={...lead,etapa:'perdido',status:'perdido'};
 const dados={...base,comercial:{...base.comercial,leads:[{...perdido,motivo:'Preço'},{...perdido,id:'l2',nome:'João',motivoPerda:'Prazo'}]}};
 const el=render(<Comercial data={dados} update={vi.fn()} showToast={vi.fn()} currentUser={admin} view="com_perdas" onTab={vi.fn()}/>);
 expect(el.textContent).toContain('Maria · Preço');expect(el.textContent).toContain('João · Prazo');
 expect(el.textContent).not.toContain('Motivo não informado');
});
