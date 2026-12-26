import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MedicaoEvolucao} from './MedicaoEvolucao.jsx';

let root,container;
const contrato=(extra={})=>({id:'t1',name:'Eletricista',specialty:'eletricista',obraId:'o',tipoContrato:'medicao',contractValue:6000,etapas:[],...extra});
const dados=terceirizados=>({obras:[{id:'o',name:'Residencial Alameda'}],terceirizados,medicoesTerc:[]});
beforeEach(()=>vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
afterEach(()=>{act(()=>root?.unmount());container?.remove();root=null;vi.unstubAllGlobals();});
const montar=async(data,abrirTerceiro=vi.fn())=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  await act(async()=>root.render(<MedicaoEvolucao data={data} obraIdFixo="o" update={vi.fn()} currentUser={{role:'engenheiro'}} onAbrirTerceiro={abrirTerceiro}/>));
  return abrirTerceiro;
};
const botoes=texto=>[...container.querySelectorAll('button')].filter(b=>b.textContent.trim()===texto);
const aviso=()=>container.querySelector('[aria-label="Como iniciar a medição"]');

it('contrato sem etapas não promete medir: oferece Dividir em etapas, que abre o contrato sem nova medição',async()=>{
  const abrir=await montar(dados([contrato()]));
  expect(aviso().textContent).not.toContain('já pode medir');
  expect(aviso().textContent).toContain('1 contrato de terceirizado sem etapas: divida em etapas');
  expect(botoes('Medir terceirizados')).toHaveLength(0);
  // No cartão do contrato, Nova medição fica desabilitada e aponta o motivo (versão da main).
  const nova=botoes('Nova medição')[0];
  expect(nova.disabled).toBe(true);
  expect(document.getElementById(nova.getAttribute('aria-describedby')).textContent).toContain('ainda sem etapas');
  const dividir=botoes('Dividir em etapas');
  expect(dividir.length).toBeGreaterThan(0);
  await act(async()=>dividir[0].click());
  expect(abrir).toHaveBeenCalledWith('t1',false);
});

it('Confirmar boletim bloqueado nomeia o motivo no aviso ligado ao botão',async()=>{
  await montar(dados([contrato()]));
  const confirmar=[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Confirmar boletim'));
  const motivo=document.getElementById(confirmar.getAttribute('aria-describedby'));
  expect(motivo.textContent).toContain('Confirmar boletim fica bloqueado');
});

it('com etapas, mantém Medir terceirizados e Nova medição',async()=>{
  const abrir=await montar(dados([contrato({etapas:[{id:'e1',nome:'Infra',valor:6000,ordem:0}]})]));
  expect(aviso().textContent).toContain('já pode medir');
  await act(async()=>botoes('Medir terceirizados')[0].click());
  expect(abrir).toHaveBeenCalledWith('t1',true);
  expect(botoes('Nova medição')).toHaveLength(1);
});

it('com vários contratos sem etapas, Dividir em etapas abre a escolha com o texto de dividir',async()=>{
  const abrir=await montar(dados([contrato(),contrato({id:'t2',name:'Hidráulica'})]));
  await act(async()=>botoes('Dividir em etapas')[0].click());
  const dialogo=document.body.querySelector('[role="dialog"]');
  expect(aviso().textContent).toContain('2 contratos de terceirizado sem etapas');
  expect(dialogo.textContent).toContain('Dividir contrato em etapas');
  expect(dialogo.textContent).not.toContain('registrar o percentual');
  await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.includes('Hidráulica')).click());
  expect(abrir).toHaveBeenCalledWith('t2',false);
});

