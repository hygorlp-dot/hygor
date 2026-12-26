import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Terceiros from './TerceirosView.jsx';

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
  expect([...vazios[0].querySelectorAll('button')].map(b=>b.textContent.trim())).toEqual(['Cadastrar contrato']);
});

const aba=texto=>[...container.querySelectorAll('.tab-row__tab')].find(b=>b.textContent.trim().startsWith(texto));

it('o contador do Quadro conta os cartões à vista e Mover para alcança todas as etapas',async()=>{
  const [ativo]=data().terceirizados;
  await montar({data:data([ativo,{...ativo,id:'t2',name:'José Santos',situacao:'pausado',active:false}])});
  expect(container.querySelectorAll('.terceiros-kanban-card')).toHaveLength(2);
  expect(aba('Quadro').textContent.trim()).toBe('Quadro2');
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
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()==='Cadastrar contrato').click());
  const dialogo=document.querySelector('.terceiros-form-modal');
  await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.trim()==='Criar contrato').click());
  expect(update).not.toHaveBeenCalled();
  expect(dialogo.textContent).toContain('Informe o nome do prestador.');expect(dialogo.textContent).toContain('Selecione a obra deste contrato.');
});
