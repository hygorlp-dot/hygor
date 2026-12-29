import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Terceiros from './TerceirosView.jsx';
import {applyThirdPartyCommand} from '../../financeiro/third-party-commands.js';
import {WorkflowContext} from '../../../features/workflow/WorkflowNavigation.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.restoreAllMocks();});

const data=(terceirizados=[{id:'t1',name:'Elétrica Silva',obraId:'o1',situacao:'andamento',active:true,contractValue:1000,startDate:'2026-10-01',endDate:''}])=>({
  obras:[{id:'o1',name:'Obra Aurora',status:'andamento'}],terceirizados,medicoesTerceiros:[],pagamentosTerceiros:[],employees:[],config:{},
});
const montar=(props={})=>act(async()=>root.render(<Terceiros data={data()} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',role:'admin'}} dispatchCommand={vi.fn()} {...props}/>));
const moverPara=texto=>[...container.querySelectorAll('.terceiros-kanban-card__actions button')].find(b=>b.textContent.includes(texto));

it('concluir pede confirmação, aplica sobre os dados atuais e espera o resultado',async()=>{
  let gravar;const update=vi.fn(()=>new Promise(resolve=>{gravar=resolve;})),showToast=vi.fn();
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  const parado=data();parado.terceirizados[0].situacao='pausado';
  await montar({data:parado,update,showToast});
  await act(async()=>moverPara('Concluído').click());
  expect(confirm.mock.calls[0][0]).toContain('Elétrica Silva');expect(confirm.mock.calls[0][0]).toContain('Obra Aurora');
  expect(update).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  await act(async()=>moverPara('Concluído').click());
  expect(update).toHaveBeenCalledOnce();
  const atual=data();atual.terceirizados[0].notes='mudou durante a pergunta';atual.outra=1;
  const novo=update.mock.calls[0][0](atual);
  expect(novo.outra).toBe(1);
  expect(novo.terceirizados[0]).toMatchObject({situacao:'concluido',active:false,notes:'mudou durante a pergunta'});
  expect(novo.terceirizados[0].endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(showToast).not.toHaveBeenCalled();expect(moverPara('Concluído').disabled).toBe(true);
  await act(async()=>gravar({ok:false,reason:'Sem conexão.'}));
  expect(showToast).toHaveBeenCalledWith('Sem conexão.','error');expect(moverPara('Concluído').disabled).toBe(false);
});

it('o nome abre o contrato pelo teclado e o cartão não é um botão com botões dentro',async()=>{
  await montar();
  const card=container.querySelector('.terceiros-kanban-card__actions').closest('article');
  expect(card.getAttribute('role')).toBeNull();
  const abrir=card.querySelector('[aria-label="Abrir contrato de Elétrica Silva"]');
  expect(abrir.tagName).toBe('BUTTON');
  await act(async()=>abrir.click());
  expect(container.querySelector('.terceiros-kanban-card__actions')).toBeNull();
  expect(container.textContent).toContain('Elétrica Silva');
});

it('no Cadastro, o resumo do contrato é um registro em linha que expande',async()=>{
  await montar();
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Cadastro')).click());
  const resumo=()=>container.querySelector('.terceiros-registry-contract__summary');
  expect(resumo().dataset.recordLayout).toBe('row');expect(resumo().dataset.mrcRole).toBeUndefined();
  await act(async()=>resumo().click());
  expect(resumo().getAttribute('aria-expanded')).toBe('true');
});

it('sem contratos, um só vazio com a ação de cadastrar',async()=>{
  await montar({data:data([])});
  const vazios=container.querySelectorAll('.arcd-feedback-state');
  expect(vazios).toHaveLength(1);
  expect([...vazios[0].querySelectorAll('button')].map(b=>b.textContent.trim())).toEqual(['Novo contrato']);
});

const aba=texto=>[...container.querySelectorAll('.workspace-navigation__tab')].find(b=>b.textContent.trim().startsWith(texto));

it('o contador do Quadro conta os cartões à vista e Mover para alcança todas as etapas',async()=>{
  const [ativo]=data().terceirizados;
  await montar({data:data([ativo,{...ativo,id:'t2',name:'José Santos',situacao:'pausado',active:false}])});
  expect(container.querySelectorAll('.terceiros-kanban-card')).toHaveLength(2);
  expect(aba('Quadro').textContent.trim()).toBe('Quadro 2');
  const card=[...container.querySelectorAll('.terceiros-kanban-card')].find(c=>c.textContent.includes('Elétrica Silva'));
  expect([...card.querySelectorAll('.terceiros-kanban-card__actions button')].map(b=>b.textContent.trim())).toEqual(['Contratado','Paralisado','Concluído']);
  await act(async()=>aba('Cadastro').click());
  expect(container.textContent).toContain('Paralisado');expect(container.textContent).not.toContain('Inativo');
});

it('contrato por medição não mostra valor semanal, e sem valor não vira 0% medido',async()=>{
  const [base]=data().terceirizados;
  await montar({data:data([{...base,contractValue:0,weeklyRate:2600,tipoContrato:'medicao'}])});
  expect(container.textContent).toContain('Contrato sem valor');expect(container.textContent).not.toContain('0% medido');
  await act(async()=>aba('Cadastro').click());
  expect(container.textContent).not.toContain('/semana');
});

it('salvar sem nome e obra aponta os campos e não grava',async()=>{
  const update=vi.fn();
  await montar({data:data([]),update});
  await act(async()=>container.querySelector('.arcd-feedback-state button').click());
  const dialogo=document.querySelector('.terceiros-form-modal');
  await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.trim()==='Criar contrato').click());
  expect(update).not.toHaveBeenCalled();
  expect(dialogo.textContent).toContain('Informe o nome do prestador.');expect(dialogo.textContent).toContain('Selecione a obra deste contrato.');
});

const botao=(texto,raiz=document)=>[...raiz.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const emDias=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('sv-SE');};

it('Reativar grava sobre os dados atuais e o aviso diz de quem é o contrato',async()=>{
  const [ativo]=data().terceirizados,update=vi.fn(async()=>({ok:true})),showToast=vi.fn();
  await montar({data:data([{...ativo,situacao:'pausado',active:false}]),update,showToast});
  await act(async()=>aba('Cadastro').click());
  await act(async()=>container.querySelector('.terceiros-registry-contract__summary').click());
  await act(async()=>botao('Reativar',container).click());
  const novo=update.mock.calls[0][0]({outra:1,terceirizados:[{...ativo,active:false,notes:'chegou depois'}]});
  expect(novo).toMatchObject({outra:1,terceirizados:[{active:true,notes:'chegou depois'}]});
  expect(showToast).toHaveBeenCalledWith('Contrato de Elétrica Silva reativado.');
});

it('os documentos críticos aparecem todos quando pedem e o nome abre o cadastro, mesmo fora do filtro',async()=>{
  const [ativo]=data().terceirizados;
  await montar({data:data([{...ativo,documentos:Array.from({length:8},(_,i)=>({id:`d${i}`,tipo:'outros',validade:emDias(i+1)}))}])});
  const itens=()=>container.querySelectorAll('.terceiros-doc-alert__item');
  expect(itens()).toHaveLength(6);
  await act(async()=>botao('Mais 2 documentos',container).click());
  expect(itens()).toHaveLength(8);
  const busca=container.querySelector('.terceiros-registry-filters input');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(busca,'ninguém');busca.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(container.textContent).toContain('Nenhum contrato com estes filtros');
  await act(async()=>container.querySelector('[aria-label="Abrir cadastro de Elétrica Silva"]').click());
  expect(container.querySelector('.terceiros-registry-contract__summary').getAttribute('aria-expanded')).toBe('true');
  expect(botao('Limpar filtros',container)).toBeUndefined();
});

it('a visão e a busca continuam ao voltar para a tela',async()=>{
  const views=new Map(),tela=()=>act(async()=>root.render(<WorkflowContext.Provider value={{views}}><Terceiros data={data()} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',role:'admin'}} dispatchCommand={vi.fn()}/></WorkflowContext.Provider>));
  await tela();await act(async()=>aba('Cadastro').click());
  await act(async()=>root.render(null));await tela();
  expect(aba('Cadastro').dataset.active??aba('Cadastro').getAttribute('aria-current')).toBeTruthy();
  expect(container.querySelector('.terceiros-registry-contract__summary')).toBeTruthy();
});

it('o estorno do pagamento fica no menu do registro',async()=>{
  const [ativo]=data().terceirizados;
  await montar({data:{...data([ativo]),pagsTerceiros:[{id:'p1',tercId:'t1',date:'2026-12-01',amount:100}]}});
  await act(async()=>aba('Cadastro').click());
  await act(async()=>container.querySelector('.terceiros-registry-contract__summary').click());
  const estornar=botao('Estornar pagamento',container);
  expect(estornar.closest('details.record-more').querySelector('summary').getAttribute('aria-label')).toBe('Mais ações do pagamento de 01/12/2026');
});

it('o quadro mostra só as etapas com contrato e não anuncia custo semanal sem contrato semanal',async()=>{
  await montar();
  expect([...container.querySelectorAll('.terceiros-kanban__column h4')].map(h=>h.textContent)).toEqual(['Em andamento']);
  expect(container.textContent).not.toContain('Custo semanal');
});

it('o pagamento aponta quem pagou no campo, mostra o andamento e ignora o segundo clique',async()=>{
  const [ativo]=data().terceirizados;let responder;
  const dispatchCommand=vi.fn(()=>new Promise(resolve=>{responder=resolve;})),showToast=vi.fn();
  await montar({data:data([{...ativo,tipoContrato:'semanal',weeklyRate:500}]),dispatchCommand,showToast});
  await act(async()=>aba('Pagamentos').click());
  await act(async()=>botao('Pagar',container).click());
  await act(async()=>botao('Confirmar pagamento').click());
  expect(document.querySelector('[role="dialog"]').textContent).toContain('Escolha quem pagou.');
  expect(dispatchCommand).not.toHaveBeenCalled();
  const empresa=[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent.startsWith('Empresa'));
  await act(async()=>empresa.click());
  expect(empresa.getAttribute('aria-pressed')).toBe('true');
  await act(async()=>botao('Confirmar pagamento').click());
  const ocupado=botao('Registrando…');
  expect(ocupado.getAttribute('aria-busy')).toBe('true');
  await act(async()=>ocupado.click());
  expect(dispatchCommand).toHaveBeenCalledOnce();
  await act(async()=>responder({ok:false,reason:'Semana já paga.'}));
  expect(showToast).toHaveBeenCalledWith('Semana já paga.','error');
  expect(botao('Confirmar pagamento')).toBeTruthy();
});

it('cancelar o contrato sem motivo aponta o campo e não grava',async()=>{
  const update=vi.fn();
  await montar({update});
  await act(async()=>aba('Cadastro').click());
  await act(async()=>container.querySelector('.terceiros-registry-contract__summary').click());
  await act(async()=>botao('Cancelar contrato',container).click());
  await act(async()=>[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent.trim()==='Cancelar contrato').click());
  expect(document.querySelector('[role="dialog"] [aria-invalid="true"]')).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
});

it('medição a pagar aparece no cartão com o valor devido e abre Medições; sem valor de contrato, avisa antes de pagar',async()=>{
  const [base]=data().terceirizados;
  const dados=data([{...base,contractValue:0}]);
  dados.medicoesTerc=[{id:'m1',tercId:'t1',obraId:'o1',status:'aprovada',total:500,itens:[],data:'2026-11-10'}];
  await montar({data:dados});
  const cartao=container.querySelector('.terceiros-kanban-card').textContent.replace(/\s/g,' ');
  expect(cartao).toContain('500,00 devido por medições');
  expect(cartao).toContain('Contrato sem valor: complete antes de pagar.');
  await act(async()=>container.querySelector('.terceiros-pending').click());
  expect(aba('Medições').getAttribute('aria-current')||aba('Medições').getAttribute('aria-selected')).toBeTruthy();
  expect([...container.querySelectorAll('select')].some(campo=>campo.value==='t1')).toBe(true);
});

it('pagamento avulso: repetir reenvia id e chave, corrigir troca só a chave, valor vazio não grava e outra janela tem id novo',async()=>{
  const [ativo]=data().terceirizados,base={...data([{...ativo,tipoContrato:'semanal',weeklyRate:500}]),pagsTerceiros:[]};
  let resposta={ok:false,reason:'Sem resposta.'};
  const dispatchCommand=vi.fn(async()=>resposta);
  await montar({data:base,dispatchCommand});
  await act(async()=>aba('Pagamentos').click());
  const valor=texto=>act(async()=>{
    const alvo=document.querySelector('[role="dialog"] input[type="number"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(alvo,texto);alvo.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const abrir=async()=>{
    await act(async()=>botao('Pagar',container).click());
    await act(async()=>[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent.startsWith('Empresa')).click());
  };
  const gravar=()=>act(async()=>botao('Confirmar pagamento').click());
  await abrir();await valor('');await gravar();
  expect(document.querySelector('[role="dialog"]').textContent).toContain('Informe o valor pago.');
  expect(dispatchCommand).not.toHaveBeenCalled();
  await valor('500');await gravar();await gravar();
  await valor('450');resposta={ok:true};await gravar();
  await abrir();await gravar();
  const [um,dois,tres,quatro]=dispatchCommand.mock.calls.map(([criar])=>criar());
  expect(dois).toEqual(um);
  expect(tres.payload.payment.id).toBe(um.payload.payment.id);
  expect(tres.idempotencyKey).not.toBe(um.idempotencyKey);
  expect(quatro.payload.payment.id).not.toBe(tres.payload.payment.id);
  const primeiro=applyThirdPartyCommand(base,um);
  expect(primeiro.ok).toBe(true);
  expect(applyThirdPartyCommand(primeiro.data,tres).ok).toBe(false);
  expect(applyThirdPartyCommand(primeiro.data,quatro).ok).toBe(true);
});

it('contrato sem valor não desenha barra e leva ao cadastro; quem não edita contrato não vê o atalho',async()=>{
  const [ativo]=data().terceirizados,semValor=data([{...ativo,contractValue:0}]);
  await montar({data:semValor,currentUser:{id:'m',role:'mestre'}});
  expect(botao('Completar contrato',container)).toBeUndefined();
  await montar({data:semValor});
  expect(container.querySelector('.terceiros-kanban-card [role="progressbar"]')).toBeNull();
  await act(async()=>botao('Completar contrato',container).click());
  expect(container.querySelector('#terceiros-detalhes-t1')).toBeTruthy();
});

it('sem seletor de obra próprio: indicadores e lista seguem a Obra em foco do topo, com a nota acima dos indicadores',async()=>{
  const {setWorkContextObra}=await import('../../../features/workflow/work-context.js');
  setWorkContextObra('');
  const dados={...data([
    {id:'t1',name:'Elétrica Silva',obraId:'o1',situacao:'andamento',active:true,contractValue:1000,startDate:'2026-10-01',endDate:''},
    {id:'t2',name:'Hidráulica Lima',obraId:'o2',situacao:'andamento',active:true,contractValue:500,startDate:'2026-10-01',endDate:''},
  ]),obras:[{id:'o1',name:'Obra Aurora',status:'andamento'},{id:'o2',name:'Obra Brisa',status:'andamento'}]};
  await montar({data:dados});
  const resumo=()=>container.querySelector('[aria-label="Resumo dos terceirizados"]');
  const nota=()=>container.querySelector('#terc-escopo');
  expect([...container.querySelectorAll('label')].some(label=>label.textContent.trim().startsWith('Obra'))).toBe(false);
  expect(resumo().getAttribute('aria-describedby')).toBe('terc-escopo');
  expect(nota().textContent).toBe('Escopo: Todas as obras · segue a Obra em foco');
  expect(resumo().textContent).toContain('De 2 contratos, todas as obras');
  expect(resumo().textContent).toMatch(/Contratado.*1\.500,00/);
  await act(async()=>setWorkContextObra('o2'));
  expect(nota().textContent).toBe('Escopo: Obra Brisa · segue a Obra em foco');
  expect(resumo().textContent).toContain('De 1 contrato nesta obra');
  expect(resumo().textContent).toMatch(/Contratado.*500,00/);
  expect(resumo().textContent).not.toMatch(/1\.500,00/);
  expect(container.textContent).toContain('Hidráulica Lima');
  expect(container.textContent).not.toContain('Elétrica Silva');
  await act(async()=>setWorkContextObra(''));
});

it('no detalhe da obra (obra fixa) sem contratos, o vazio diz que não há cadastro, mesmo com contratos em outra obra',async()=>{
  const dados={...data([{id:'t2',name:'Hidráulica Lima',obraId:'o2',situacao:'andamento',active:true,contractValue:500,startDate:'2026-10-01',endDate:''}]),obras:[{id:'o1',name:'Obra Aurora',status:'andamento'},{id:'o2',name:'Obra Brisa',status:'andamento'}]};
  await montar({data:dados,obraIdFixo:'o1'});
  expect(container.querySelector('#terc-escopo').textContent).toBe('Escopo: Obra Aurora');
  expect([...container.querySelectorAll('label')].some(label=>label.textContent.trim().startsWith('Obra'))).toBe(false);
  expect(container.textContent).toContain('Nenhum contrato de terceiro cadastrado');
  expect(container.textContent).not.toContain('Nenhum contrato com estes filtros');
  expect(container.textContent).not.toContain('Hidráulica Lima');
});

it('Pagamentos segue a Obra em foco do topo, como o resumo',async()=>{
  const {setWorkContextObra}=await import('../../../features/workflow/work-context.js');
  setWorkContextObra('');
  const semanal=(id,name,obraId)=>({id,name,obraId,situacao:'andamento',active:true,tipoContrato:'semanal',weeklyRate:700,contractValue:0,startDate:'2026-01-01',endDate:''});
  const dados={...data([semanal('t1','Elétrica Silva','o1'),semanal('t2','Hidráulica Lima','o2')]),obras:[{id:'o1',name:'Obra Aurora',status:'andamento'},{id:'o2',name:'Obra Brisa',status:'andamento'}]};
  await montar({data:dados});
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.startsWith('Pagamentos')).click());
  const lista=()=>container.querySelector('.terceiros-payment-list').textContent;
  expect(lista()).toContain('Elétrica Silva');expect(lista()).toContain('Hidráulica Lima');
  await act(async()=>setWorkContextObra('o2'));
  expect(lista()).toContain('Hidráulica Lima');expect(lista()).not.toContain('Elétrica Silva');
  expect(container.querySelector('#terc-escopo').textContent).toBe('Escopo: Obra Brisa · segue a Obra em foco');
  await act(async()=>setWorkContextObra(''));
});

it('Limpar filtros limpa só busca e especialidade; a Obra em foco do topo fica',async()=>{
  const {setWorkContextObra,workContextObraId}=await import('../../../features/workflow/work-context.js');
  setWorkContextObra('');
  const dados={...data([
    {id:'t1',name:'Elétrica Silva',obraId:'o1',situacao:'andamento',active:true,contractValue:1000,startDate:'2026-10-01',endDate:''},
    {id:'t2',name:'Hidráulica Lima',obraId:'o2',situacao:'andamento',active:true,contractValue:500,startDate:'2026-10-01',endDate:''},
  ]),obras:[{id:'o1',name:'Obra Aurora',status:'andamento'},{id:'o2',name:'Obra Brisa',status:'andamento'}]};
  await montar({data:dados});
  await act(async()=>setWorkContextObra('o2'));
  const limpar=()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Limpar filtros');
  // Só a obra do topo não é filtro desta tela: nada a limpar.
  expect(limpar()).toBeUndefined();
  const rotulo=[...container.querySelectorAll('label')].find(l=>l.textContent.startsWith('Buscar prestador'));const busca=rotulo.querySelector('input')||document.getElementById(rotulo.htmlFor);
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(busca,'zzz');busca.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(container.textContent).toContain('Nenhum contrato com estes filtros');
  await act(async()=>limpar().click());
  expect(workContextObraId()).toBe('o2');
  expect(container.querySelector('#terc-escopo').textContent).toBe('Escopo: Obra Brisa · segue a Obra em foco');
  expect(container.textContent).toContain('Hidráulica Lima');
  expect(container.textContent).not.toContain('Elétrica Silva');
  await act(async()=>setWorkContextObra(''));
});

// Crítica Impeccable 4 (29/12/2026): no celular a visão inicial é o Cadastro; o número em destaque
// precisa ser o mesmo do Quadro (valor do contrato), com o devido por medições na linha de baixo.
it('Quadro e Cadastro destacam o mesmo valor do contrato, e o devido por medições fica como linha secundária',async()=>{
  const dados=data();
  dados.medicoesTerc=[{id:'m1',tercId:'t1',obraId:'o1',status:'aprovada',total:400,itens:[],data:'2026-11-10'}];
  await montar({data:dados});
  const destaqueQuadro=container.querySelector('.terceiros-kanban-card__header strong').textContent;
  const tomQuadro=container.querySelector('.terceiros-kanban-card__alerts span').dataset.warning;
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Cadastro')).click());
  const saldo=container.querySelector('.terceiros-registry-contract__balance');
  expect(saldo.querySelector('strong').textContent).toBe(destaqueQuadro);
  expect(destaqueQuadro.replace(/\s/g,' ')).toBe('R$ 1.000,00');
  expect(saldo.querySelector('span').textContent.replace(/\s/g,' ')).toBe('R$ 400,00 devido por medições');
  // Mesmo tom de aviso do selo do Quadro (data-warning), não o de erro.
  expect(tomQuadro).toBe('true');
  expect(saldo.querySelector('span').dataset.warning).toBe(tomQuadro);
});
