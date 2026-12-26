// @vitest-environment jsdom
import {act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';
import MarcosCurvaASuprimentos from './MarcosCurvaASuprimentos.jsx';

let host,root,latest,falhar,showToast,update;
const inicial=()=>({obras:[{id:'o1',name:'Obra teste'}],materiais:[{id:'m1',codigo:'M1',descricao:'Cimento',unidade:'kg'}],
  planos:[{id:'p1',obraId:'o1',tarefas:[{id:'t1',nome:'Fundações',etapaId:'e1',inicio:'2027-03-01',fim:'2027-03-20'}]}],
  orcamentos:[{id:'orc1',obraId:'o1',versionStatus:'rascunho',etapas:[{id:'e1',nome:'Fundações'}],itens:[{id:'i1',etapaId:'e1',descricao:'Concreto',quantidade:10,precoUnit:500,
    insumos:[{materialId:'m1',codigo:'M1',descricao:'Cimento',unidade:'kg',coeficiente:2,precoUnitario:30}]}]}]});
function App({role}){
  const [data,setData]=useState(()=>latest);
  update.mockImplementation(async fn=>{
    if(falhar)return {ok:false,reason:'Sem conexão'};
    latest=typeof fn==='function'?fn(latest):fn;setData(latest);return {ok:true};
  });
  return <><MarcosCurvaASuprimentos data={data} update={update} showToast={showToast} currentUser={{id:'u',role}}/><ConfirmacaoHost/></>;
}
const montar=role=>act(async()=>root.render(<App role={role}/>));
const botao=texto=>[...document.body.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const clicar=el=>act(async()=>el.click());
const principais=()=>[...host.querySelectorAll('.supply-actions button')].filter(b=>b.dataset.mrcRole==='primary').map(b=>b.textContent.trim());
beforeEach(()=>{globalThis.IS_REACT_ACT_ENVIRONMENT=true;falhar=false;latest=inicial();showToast=vi.fn();update=vi.fn();
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

it('conduz Gerar, Aprovar e Planejar com um só botão principal e abre o detalhe pelo nome',async()=>{
  await montar('admin');
  expect(principais()).toEqual(['Gerar proposta da Curva A']);
  await clicar(botao('Gerar proposta da Curva A'));
  expect(latest.curvaAbcSnapshots).toHaveLength(1);expect(principais()).toEqual(['Aprovar proposta']);
  await clicar(botao('Aprovar proposta'));
  const dialogo=document.body.querySelector('[role=dialog]');
  expect(dialogo.textContent).toContain('Obra teste');expect(latest.curvaAbcSnapshots[0].status).toBe('proposta');
  await clicar([...dialogo.querySelectorAll('button')].find(b=>b.textContent.trim()==='Cancelar'));
  expect(latest.curvaAbcSnapshots[0].status).toBe('proposta');
  await clicar(botao('Aprovar proposta'));
  await clicar([...document.body.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Aprovar proposta'));
  expect(latest.curvaAbcSnapshots[0].status).toBe('aprovado');expect(principais()).toEqual(['Gerar planos dos itens A']);
  await clicar(botao('Gerar planos dos itens A'));
  expect(latest.planosSuprimento).toHaveLength(1);expect(latest.marcosSuprimento.length).toBeGreaterThan(0);
  expect(principais()).toEqual([]);
  await clicar(botao('Materiais A'));await clicar(botao('Cimento'));
  expect(host.textContent).toContain('De onde vem a data de necessidade');expect(host.textContent).toContain('Fundações');
});

it('falha ao gravar aparece na tela e não anuncia sucesso',async()=>{
  falhar=true;await montar('admin');await clicar(botao('Gerar proposta da Curva A'));
  expect(host.querySelector('[role=alert]').textContent).toContain('Sem conexão');expect(showToast).not.toHaveBeenCalled();
  falhar=false;await clicar(botao('Tentar de novo'));
  expect(latest.curvaAbcSnapshots).toHaveLength(1);expect(host.querySelector('[role=alert]')).toBeNull();
});

it('quem não aprova vê quem precisa aprovar, sem botão de aprovação',async()=>{
  await montar('engenheiro');await clicar(botao('Gerar proposta da Curva A'));
  expect(botao('Aprovar proposta')).toBeUndefined();expect(host.textContent).toContain('espera a aprovação do administrador');
});

it('os limites só são gravados em Salvar parâmetros',async()=>{
  await montar('admin');await clicar(botao('Configuração'));
  const campo=[...host.querySelectorAll('input[type=number]')][0];
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,'70');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(update).not.toHaveBeenCalled();expect(host.textContent).toContain('Alterações não salvas');
  await clicar(botao('Salvar parâmetros'));
  expect(latest.suprimentosConfig.abc).toMatchObject({limiteA:70,limiteB:95});
});
it('repetir a geração depois de uma resposta perdida não cria duas propostas',async()=>{
  await montar('admin');
  // A edição entrou na fila, mas a confirmação não chegou.
  let perdida=true;const gravar=update.getMockImplementation();
  const ids=[];
  update.mockImplementation(async fn=>{const novo=fn(latest);ids.push(novo.curvaAbcSnapshots.at(-1).id);if(perdida){perdida=false;return {ok:false};}return gravar(fn);});
  await clicar(botao('Gerar proposta da Curva A'));
  expect(document.body.textContent).toContain('Ainda sem confirmação do servidor');
  await clicar(botao('Gerar proposta da Curva A'));
  expect(new Set(ids).size).toBe(1);
});
