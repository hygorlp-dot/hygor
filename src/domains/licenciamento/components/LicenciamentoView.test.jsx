// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Licenciamento from './LicenciamentoView.jsx';
import {licencaPorId} from '../legacy-checklists.js';

const enviar=vi.hoisted(()=>vi.fn());
vi.mock('../../../api',async original=>({...await original(),enviarArquivoOneDriveEmPartes:enviar}));
let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

const data={obras:[{id:'o1',name:'Obra teste',status:'active'}],usuarios:[{id:'u1',nome:'Ana'},{id:'u2',nome:'Bruno'}],licencas:[]};
const montar=async(dispatchCommand,dados=data)=>act(async()=>root.render(<Licenciamento data={dados} obraIdFixo="o1" showToast={vi.fn()} currentUser={{id:'u1',nome:'Ana',role:'admin'}} dispatchCommand={dispatchCommand}/>));
const comandoDe=dispatchCommand=>dispatchCommand.mock.calls.at(-1)[0](data).payload.license;

it('a situação de cada documento é um seletor com rótulo e grava o status escolhido',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar(dispatchCommand);
  const situacao=host.querySelector('select[aria-label="Situação de Taxa administrativa"]');
  expect(situacao.value).toBe('pendente');
  await act(async()=>{situacao.value='entregue';situacao.dispatchEvent(new Event('change',{bubbles:true}));});
  const item=Object.values(comandoDe(dispatchCommand).itens)[0];
  expect(item.status).toBe('entregue');
  expect(item.data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

it('sem documento concluído, Gerar dossiê não é a ação principal e o responsável pode ser definido em lote',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar(dispatchCommand);
  const dossie=[...host.querySelectorAll('button')].find(b=>b.textContent.includes('Gerar dossiê'));
  expect(dossie.getAttribute('data-variant')).toBe('secondary');
  const lote=host.querySelector('select[aria-label="Responsável dos documentos sem responsável"]');
  await act(async()=>{lote.value='u2';lote.dispatchEvent(new Event('change',{bubbles:true}));});
  await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Aplicar aos sem responsável').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  const itens=Object.values(comandoDe(dispatchCommand).itens);
  expect(itens.length).toBeGreaterThan(1);
  expect(itens.every(i=>i.responsavelId==='u2')).toBe(true);
});

it('se a gravação em lote falhar, a escolha do responsável continua no seletor',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:false,reason:'Sem conexão'}));
  await montar(dispatchCommand);
  const lote=host.querySelector('select[aria-label="Responsável dos documentos sem responsável"]');
  await act(async()=>{lote.value='u2';lote.dispatchEvent(new Event('change',{bubbles:true}));});
  await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Aplicar aos sem responsável').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  expect(host.querySelector('select[aria-label="Responsável dos documentos sem responsável"]').value).toBe('u2');
});

it('Aprovados com zero fica neutro',async()=>{
  await montar(vi.fn(async()=>({ok:true})));
  const grupo=host.querySelector('[aria-label="Situação dos documentos"]');
  const aprovados=[...grupo.querySelectorAll('span')].find(s=>s.textContent.startsWith('Aprovados')).querySelector('b');
  expect(aprovados.textContent).toBe('0');
  expect(aprovados.getAttribute('style')).toBeNull();
});

const digitar=async(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
const protocolo=()=>[...host.querySelectorAll('label')].find(l=>l.textContent.startsWith('Nº do protocolo')).control;

it('condições já atendidas ficam recolhidas; pendentes abrem no computador',async()=>{
  const largura=window.innerWidth;window.innerWidth=1440;
  const bloco=()=>[...host.querySelectorAll('details')].find(d=>d.textContent.startsWith('Condições de entrada'));
  await montar(vi.fn());
  expect(bloco().open).toBe(true);
  const pre=Object.fromEntries(licencaPorId('simplificada').pre.map(p=>[p.id,true]));
  await act(async()=>root.render(null));
  await act(async()=>root.render(<Licenciamento data={{...data,licencas:[{id:'l1',obraId:'o1',tipo:'simplificada',pre,itens:{}}]}} obraIdFixo="o1" showToast={vi.fn()} currentUser={{id:'u1',nome:'Ana',role:'admin'}} dispatchCommand={vi.fn()}/>));
  expect(bloco().open).toBe(false);
  window.innerWidth=largura;
});

it('o protocolo é gravado uma vez, ao sair do campo, sem desfazer o que outra pessoa gravou',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar(dispatchCommand);
  await digitar(protocolo(),'12');await digitar(protocolo(),'123');
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>protocolo().dispatchEvent(new FocusEvent('focusout',{bubbles:true})));
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  const licenca=dispatchCommand.mock.calls[0][0]({...data,licencas:[{id:'l1',obraId:'o1',version:3,observacoes:'De outra pessoa',itens:{}}]}).payload.license;
  expect(licenca).toMatchObject({id:'l1',protocolo:'123',observacoes:'De outra pessoa'});
  expect(host.textContent).toContain('Salvo às');
});

it('sair da tela sem sair do campo ainda grava a última edição',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar(dispatchCommand);
  await digitar(protocolo(),'789');
  await act(async()=>root.render(null));
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  expect(comandoDe(dispatchCommand).protocolo).toBe('789');
});

it('se a gravação falhar, o texto continua no campo com aviso',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:false,reason:'Sem conexão'}));
  await montar(dispatchCommand);
  await digitar(protocolo(),'456');
  await act(async()=>protocolo().dispatchEvent(new FocusEvent('focusout',{bubbles:true})));
  expect(protocolo().value).toBe('456');
  expect(host.textContent).toContain('Não foi salvo.');
});

it('condomínio sem nome acusa no campo e não grava',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar(dispatchCommand);
  const botao=nome=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);
  await act(async()=>botao('Cadastrar ou editar condomínios').click());
  await act(async()=>botao('Salvar condomínio').click());
  const invalido=()=>document.querySelector('[role="dialog"] [aria-invalid="true"]');
  expect(invalido()).toBeTruthy();
  expect(dispatchCommand).not.toHaveBeenCalled();
  await digitar(invalido(),'Alameda');
  expect(invalido()).toBeNull();
});

const botaoPor=nome=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);
const situacaoDaTaxa=()=>host.querySelector('select[aria-label="Situação de Taxa administrativa"]');
const escolher=async(campo,valor)=>act(async()=>{campo.value=valor;campo.dispatchEvent(new Event('change',{bubbles:true}));});
const campoDe=rotulo=>[...host.querySelectorAll('label')].find(l=>l.textContent.startsWith(rotulo)).control;

it('trocar a situação oferece Desfazer, que grava a situação anterior',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar(dispatchCommand);
  await escolher(situacaoDaTaxa(),'entregue');
  expect(host.textContent).toContain('Situação alterada.');
  const gravado={...data,licencas:[comandoDe(dispatchCommand)]};
  await montar(dispatchCommand,gravado);
  await act(async()=>botaoPor('Desfazer').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(2);
  expect(comandoDe(dispatchCommand).itens.taxa).toMatchObject({status:'pendente',data:''});
  expect(botaoPor('Desfazer')).toBeUndefined();
});
it('Desfazer some quando outra pessoa muda o documento depois',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await montar(dispatchCommand);
  await escolher(situacaoDaTaxa(),'entregue');
  const gravada=comandoDe(dispatchCommand);
  await montar(dispatchCommand,{...data,licencas:[gravada]});
  expect(botaoPor('Desfazer')).toBeTruthy();
  await montar(dispatchCommand,{...data,licencas:[{...gravada,itens:{...gravada.itens,taxa:{...gravada.itens.taxa,status:'aprovado'}}}]});
  expect(botaoPor('Desfazer')).toBeUndefined();
});

it('se a troca de situação falhar, o aviso fica na linha e Tentar de novo repete a escolha',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));dispatchCommand.mockResolvedValueOnce({ok:false,reason:'Sem conexão'});
  await montar(dispatchCommand);
  await escolher(situacaoDaTaxa(),'aprovado');
  expect(host.querySelector('[role="alert"]').textContent).toContain('Não foi salvo.');
  await act(async()=>botaoPor('Tentar de novo').click());
  expect(comandoDe(dispatchCommand).itens.taxa.status).toBe('aprovado');
  expect(host.querySelector('[role="alert"]')).toBeNull();
});

it('a busca acha o documento em qualquer grupo e Limpar filtros traz a lista de volta',async()=>{
  await montar(vi.fn(async()=>({ok:true})));
  await digitar(campoDe('Buscar documento'),'iptu');
  expect(host.querySelectorAll('button[aria-label^="Editar exigência:"]')).toHaveLength(1);
  await digitar(campoDe('Buscar documento'),'nada parecido');
  expect(host.textContent).toContain('Nenhum documento neste filtro');
  await act(async()=>botaoPor('Limpar filtros').click());
  expect(host.querySelectorAll('button[aria-label^="Editar exigência:"]').length).toBeGreaterThan(5);
});

it('sem nada concluído, a ação principal abre o primeiro documento pendente',async()=>{
  await montar(vi.fn(async()=>({ok:true})));
  const comecar=botaoPor('Começar pelo primeiro documento');
  expect(comecar.getAttribute('data-variant')).toBe('primary');
  await act(async()=>comecar.click());
  expect(document.querySelector('[role="dialog"]').textContent).toContain('Taxa administrativa');
});

it('a situação inicial é um seletor e a validade anterior à emissão avisa sem bloquear',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await act(async()=>root.render(<Licenciamento data={{...data,licencas:[{id:'l1',obraId:'o1',tipo:'simplificada',pre:{},itens:{},dataEmissao:'2026-12-10',validade:'2026-12-01'}]}} obraIdFixo="o1" showToast={vi.fn()} currentUser={{id:'u1',nome:'Ana',role:'admin'}} dispatchCommand={dispatchCommand}/>));
  expect(host.textContent).toContain('a validade é anterior à data de emissão');
  await escolher(campoDe('Situação inicial'),'ja_aprovada');
  expect(comandoDe(dispatchCommand).modoAprovacao).toBe('ja_aprovada');
});

it('falha ao salvar no detalhe avisa ali mesmo, guarda o texto e não grava o aviso junto',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:false,reason:'Sem conexão'}));
  await montar(dispatchCommand);
  await act(async()=>botaoPor('Começar pelo primeiro documento').click());
  const obs=document.querySelector('[role="dialog"] textarea');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(obs,'Falta assinatura');obs.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>botaoPor('Salvar').click());
  expect(document.querySelector('[role="dialog"] [role="alert"]').textContent).toContain('Não foi salvo.');
  expect(obs.value).toBe('Falta assinatura');
  await act(async()=>botaoPor('Salvar').click());
  const [item]=Object.values(comandoDe(dispatchCommand).itens);
  expect(item.obs).toBe('Falta assinatura');expect(item).not.toHaveProperty('falha');
});

const emDias=n=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
it.each([[-1,'vencida em'],[0,'vence hoje'],[1,'vence em 1 dia'],[30,'vence em 30 dias'],[31,''],[null,'']])('validade a %s dias mostra "%s" no topo e no resumo do protocolo',async(dias,texto)=>{
  await montar(vi.fn(),{...data,licencas:[{id:'l1',obraId:'o1',tipo:'simplificada',pre:{},itens:{},validade:dias===null?'':emDias(dias)}]});
  const topo=host.querySelector('[aria-label="Situação dos documentos"]').textContent.toLowerCase();
  const resumo=[...host.querySelectorAll('summary')].find(s=>s.textContent.includes('Protocolo e emissão')).textContent.toLowerCase();
  if(texto){expect(topo).toContain(`licença: ${texto}`);expect(resumo).toContain(texto);}
  else{expect(topo).not.toContain('licença:');expect(resumo).not.toContain('venc');}
});

it('responsável em lote oferece Desfazer, que só limpa quem continua com a pessoa aplicada',async()=>{
  const dispatchCommand=vi.fn(async criar=>{criar(data);return {ok:true};});
  await montar(dispatchCommand);
  await escolher(host.querySelector('select[aria-label="Responsável dos documentos sem responsável"]'),'u2');
  await act(async()=>botaoPor('Aplicar aos sem responsável').click());
  const gravada=comandoDe(dispatchCommand),[primeiro,segundo]=Object.keys(gravada.itens);
  await montar(dispatchCommand,{...data,licencas:[gravada]});
  await act(async()=>botaoPor('Desfazer').click());
  const atual={...data,licencas:[{...gravada,itens:{...gravada.itens,[primeiro]:{responsavelId:'u1'}}}]};
  const {itens}=dispatchCommand.mock.calls.at(-1)[0](atual).payload.license;
  expect(itens[primeiro].responsavelId).toBe('u1');expect(itens[segundo].responsavelId).toBe('');
});

it('anexo que falha avisa na linha; se só faltou registrar, repetir não envia o arquivo de novo',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));dispatchCommand.mockResolvedValueOnce({ok:false,reason:'Sem conexão'});
  enviar.mockReset().mockRejectedValueOnce(new Error('OneDrive fora do ar')).mockResolvedValue({ok:true,url:'https://x/a.pdf',item:{id:'a1',name:'a.pdf'}});
  await montar(dispatchCommand);
  const campo=host.querySelector('input[type=file]');
  Object.defineProperty(campo,'files',{value:[new File(['x'],'a.pdf',{type:'application/pdf'})]});
  await act(async()=>campo.dispatchEvent(new Event('change',{bubbles:true})));
  expect(host.querySelector('[role="alert"]').textContent).toContain('OneDrive fora do ar');
  await act(async()=>botaoPor('Tentar de novo').click());
  expect(host.querySelector('[role="alert"]').textContent).toContain('não ficou registrado');
  await act(async()=>botaoPor('Tentar de novo').click());
  expect(enviar).toHaveBeenCalledTimes(2);expect(dispatchCommand).toHaveBeenCalledTimes(2);
  expect(comandoDe(dispatchCommand).itens.taxa.documentos.map(d=>d.id)).toEqual(['a1']);
  expect(host.querySelector('[role="alert"]')).toBeNull();
});

it('obra já aprovada mostra número e data também no procedimento municipal, e o atalho segue para o próximo pendente',async()=>{
  const [doc1]=licencaPorId('simplificada').docs;
  await montar(vi.fn(),{...data,licencas:[{id:'l1',obraId:'o1',tipo:'simplificada',modoAprovacao:'ja_aprovada',pre:{},itens:{[doc1.id]:{status:'aprovado'}}}]});
  expect(campoDe('Nº da aprovação / licença')).toBeTruthy();expect(campoDe('Data da aprovação')).toBeTruthy();
  await act(async()=>botaoPor('Continuar no próximo pendente').click());
  expect(document.querySelector('[role="dialog"]').textContent).not.toContain(doc1.nome);
});

it('no filtro Sem responsável, o lote confirma e oferece Desfazer só do que trocou',async()=>{
  const dispatchCommand=vi.fn(async criar=>{criar(data);return {ok:true};});
  await montar(dispatchCommand);
  await escolher(host.querySelector('select[aria-label="Responsável dos documentos sem responsável"]'),'u2');
  await act(async()=>botaoPor('Aplicar aos sem responsável').click());
  const gravada=comandoDe(dispatchCommand);
  const filtro=[...host.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='sem_responsavel'));
  await montar(dispatchCommand,data);await escolher(filtro,'sem_responsavel');
  await escolher(host.querySelector('select[aria-label="Responsável dos documentos sem responsável"]'),'u2');
  await act(async()=>botaoPor('Aplicar aos sem responsável').click());
  await montar(dispatchCommand,{...data,licencas:[gravada]});
  expect(host.textContent).toContain('Nenhum documento neste filtro');
  expect(host.textContent).toContain('Responsável definido em');
  expect(botaoPor('Desfazer')).toBeTruthy();
});

// L19 (27/12/2026): salvar de novo depois de uma resposta perdida reenvia o mesmo comando.
it('condomínio novo que perdeu a resposta é reenviado com o mesmo id e a mesma chave',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:false,reason:'Sem conexão.'}));
  await montar(dispatchCommand);
  const botao=nome=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);
  await act(async()=>botao('Cadastrar ou editar condomínios').click());
  const nome=document.querySelector('[role="dialog"] input');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(nome,'Terras Altas');nome.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>botao('Salvar condomínio').click());
  dispatchCommand.mockResolvedValue({ok:true});
  await act(async()=>botao('Salvar condomínio').click());
  const comandos=dispatchCommand.mock.calls.map(([montarComando])=>montarComando(data));
  expect(comandos).toHaveLength(2);
  expect(comandos[1].idempotencyKey).toBe(comandos[0].idempotencyKey);
  expect(comandos[1].payload.condominium).toEqual(comandos[0].payload.condominium);
  expect(comandos[0].payload.condominium).toMatchObject({nome:'Terras Altas'});
  // Depois da confirmação, o próximo condomínio é outro registro.
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(document.querySelector('[role="dialog"] input'),'Terras Altas');document.querySelector('[role="dialog"] input').dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>botao('Salvar condomínio').click());
  expect(dispatchCommand.mock.calls[2][0](data).payload.condominium.id).not.toBe(comandos[0].payload.condominium.id);
});

// Revisão da Etapa 2: o condomínio A gravou e já aparece em Cadastrados; trocar os campos para B cria outro, não sobrescreve A.
it('com o condomínio da tentativa anterior já cadastrado, trocar os campos e salvar cria outro registro',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:false,reason:'Sem conexão.'}));
  await montar(dispatchCommand);
  const botao=nome=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);
  const nomear=valor=>act(async()=>{const campo=document.querySelector('[role="dialog"] input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>botao('Cadastrar ou editar condomínios').click());
  await nomear('Terras Altas');
  await act(async()=>botao('Salvar condomínio').click());
  const gravado={...dispatchCommand.mock.calls[0][0](data).payload.condominium,version:1};
  const comA={...data,condominios:[gravado]};
  await montar(dispatchCommand,comA);
  await nomear('Jardim do Vale');
  await act(async()=>botao('Salvar condomínio').click());
  const segundo=dispatchCommand.mock.calls[1][0](comA);
  expect(segundo.payload.condominium).toMatchObject({nome:'Jardim do Vale'});
  expect(segundo.payload.condominium.id).not.toBe(gravado.id);
  expect(segundo.expectedVersion).toBe(0);
});
