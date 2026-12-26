import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ConfirmacaoHost} from '../../design-system/patterns/ConfirmacaoHost.jsx';

vi.mock('../../api',async original=>({...await original(),listarPresencas:vi.fn(async()=>({ok:true,presencas:[]}))}));
const {GestaoUsuarios,GestaoAprovacoes}=await import('./LegacySettings.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const admin={id:'a',nome:'Admin',role:'admin',active:true};
const falha={ok:false,reason:'Servidor fora do ar.'};
let el,root,data,update,showToast,Tela;
beforeEach(()=>{el=document.createElement('div');document.body.append(el);root=createRoot(el);showToast=vi.fn();
  data={usuarios:[admin,{id:'u1',nome:'Bia Souza',role:'engenheiro',obraId:'o1'}],obras:[{id:'o1',name:'Obra Aurora'}]};});
afterEach(()=>{act(()=>root.unmount());el.remove();});

// Como no app: a mudança aparece antes da resposta. Aqui a recusa a mantém, que é o pior caso para a repetição.
const montar=async(tela,...respostas)=>{
  Tela=tela;
  const desenhar=()=>root.render(<><Tela data={data} update={update} showToast={showToast} currentUser={admin}/><ConfirmacaoHost/></>);
  update=vi.fn(async mudanca=>{data=typeof mudanca==='function'?mudanca(data):mudanca;desenhar();return respostas.shift()||{ok:true};});
  await act(async()=>desenhar());
};
const botoes=nome=>[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()===nome);
const clicar=async(nome,i=0)=>act(async()=>botoes(nome).at(i).click());
const campo=nome=>document.getElementById([...document.querySelectorAll('label')].find(l=>l.textContent.replace('*','').trim()===nome).htmlFor);
const digitar=(nome,valor)=>act(async()=>{const c=campo(nome);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(c),'value').set.call(c,valor);c.dispatchEvent(new Event(c.tagName==='SELECT'?'change':'input',{bubbles:true}));});
const texto=()=>document.body.textContent;

it('usuário novo: a falha avisa e mantém a janela; repetir não cria a pessoa duas vezes',async()=>{
  await montar(GestaoUsuarios,falha);
  await clicar('Adicionar membro');
  await clicar('Salvar');
  expect(texto()).toContain('Informe o nome.');
  expect(update).not.toHaveBeenCalled();
  await digitar('Nome completo','Caio Lima');
  await clicar('Salvar');
  expect(showToast).toHaveBeenCalledTimes(1);
  expect(showToast).toHaveBeenCalledWith('Servidor fora do ar.','error');
  expect(texto()).toContain('Novo usuário');
  expect(campo('Nome completo').value).toBe('Caio Lima');
  await clicar('Salvar');
  expect(data.usuarios.filter(u=>u.nome==='Caio Lima')).toHaveLength(1);
  expect(data.usuarios.at(-1)).toMatchObject({pin:'',active:true,role:'engenheiro'});
  expect(showToast).toHaveBeenLastCalledWith('Usuário cadastrado. Defina o PIN agora.');
  expect(texto()).toContain('Definir PIN de acesso');
});

it('inativar pede confirmação com o nome e o efeito, e só anuncia depois do servidor',async()=>{
  await montar(GestaoUsuarios,falha);
  await clicar('Inativar membro',-1);
  expect(texto()).toContain('Inativar Bia Souza?');
  expect(texto()).toContain('deixa de entrar no ERP');
  await clicar('Cancelar',-1);
  expect(update).not.toHaveBeenCalled();
  await clicar('Inativar membro',-1);
  await clicar('Inativar');
  expect(data.usuarios[1].active).toBe(false);
  expect(showToast.mock.calls).toEqual([['Servidor fora do ar.','error']]);
});

it('liberar todas as obras pede confirmação com o nome e a obra de hoje',async()=>{
  await montar(GestaoUsuarios);
  await clicar('Liberar todas as obras');
  expect(texto()).toContain('Liberar todas as obras para Bia Souza?');
  expect(texto()).toContain('só à obra Obra Aurora');
  expect(update).not.toHaveBeenCalled();
  await clicar('Liberar todas as obras',-1);
  expect(data.usuarios[1].obraId).toBe('');
  expect(showToast).toHaveBeenCalledWith('Bia Souza agora pode acessar todas as obras.');
});

it('política nova: a falha mantém a janela e a repetição grava uma só, na versão 1',async()=>{
  await montar(GestaoAprovacoes,falha);
  await clicar('Só o administrador');
  await clicar('Criar política');
  expect(showToast.mock.calls).toEqual([['Servidor fora do ar.','error']]);
  expect(texto()).toContain('Nova política de aprovação');
  await clicar('Criar política');
  expect(data.politicasAprovacao).toHaveLength(1);
  expect(data.politicasAprovacao[0].versao).toBe(1);
  expect(texto()).not.toContain('Nova política de aprovação');
});

it('delegação: a falha preserva o formulário e a repetição não duplica',async()=>{
  await montar(GestaoAprovacoes,falha);
  await digitar('Usuário ausente','a');
  await digitar('Substituto','u1');
  await clicar('Criar delegação');
  expect(showToast.mock.calls).toEqual([['Servidor fora do ar.','error']]);
  expect(campo('Substituto').value).toBe('u1');
  await clicar('Criar delegação');
  expect(data.delegacoesAprovacao).toHaveLength(1);
  expect(campo('Substituto').value).toBe('');
  expect(showToast).toHaveBeenLastCalledWith('Delegação criada.');
});
