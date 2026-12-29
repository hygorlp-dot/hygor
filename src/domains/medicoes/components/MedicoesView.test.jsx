import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import MedicoesView from './MedicoesView.jsx';
import {WorkflowContext} from '../../../features/workflow/WorkflowNavigation.jsx';
import {sessionContext} from '../../../lib/session-context.js';

let root,container;
beforeEach(()=>vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
afterEach(()=>{act(()=>root?.unmount());container?.remove();root=null;vi.unstubAllGlobals();});
const mount=(obra,medicoes=[])=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes,medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}}/>));
};
const kpi=label=>[...container.querySelectorAll('.mrc-kpi-strip__item')].find(item=>item.querySelector('dt')?.textContent===label);

// FI-3/FI-4: sigla explicada, contrato sem valor não vira "saldo R$ 0,00" e zero não ganha cor.
it('sem valor de contrato mostra Contrato não informado e explica a modalidade',()=>{
  mount({id:'o',name:'Obra A',contractType:'fixed_labor',billingType:'mensal_fixo'});
  expect(container.textContent).toContain('Somente mão de obra (MO) · Parcela mensal fixa');
  expect(kpi('Falta receber do contrato').querySelector('dd').textContent).toBe('Contrato não informado');
  expect(kpi('Falta receber do contrato').textContent).toContain('Informe o valor no cadastro da obra');
  expect(['Faturado','Recebido','Pendente'].map(label=>kpi(label).getAttribute('data-tone'))).toEqual([null,null,null]);
  expect(container.textContent).toContain('Nenhuma medição registrada nesta obra.');
  expect([...container.querySelectorAll('button')].filter(b=>b.textContent.includes('Nova medição a faturar'))).toHaveLength(1);
  expect(container.textContent).toContain('Valor do contrato não informado no cadastro da obra');
  expect(container.textContent).not.toContain('Histórico de conferência das duplicidades');
});
it('com contrato informado mostra o saldo e o vigente',()=>{
  mount({id:'o',name:'Obra A',contractType:'fixed_labor',billingType:'livre',contractValue:1000});
  expect(kpi('Falta receber do contrato').querySelector('dd').textContent).toMatch(/R\$\s?1\.000,00/);
  expect(kpi('Falta receber do contrato').hasAttribute('data-tone')).toBe(false);
});
it('saldo negativo do contrato fica em vermelho com o vigente no contexto',()=>{
  mount({id:'o',name:'Obra A',contractType:'fixed_labor_admin',billingType:'livre',contractValue:1000},[{id:'m',obraId:'o',competencia:'2026-11',tipo:'livre',valorPrevisto:1500,recebimentos:[{id:'r',valor:1500,data:'2026-11-20'}]}]);
  expect(container.textContent).toContain('Mão de obra (MO) + taxa de administração');
  expect(kpi('Falta receber do contrato').getAttribute('data-tone')).toBe('danger');
  expect(kpi('Falta receber do contrato').textContent).toMatch(/-R\$\s?500,00/);
});

it('cancelar medição sem motivo não envia nada e com motivo envia a versão atual',async()=>{
  const m={id:'m',obraId:'o',competencia:'2026-11',tipo:'livre',valorPrevisto:1500,descricao:'Parcela de novembro',version:1};
  const obra={id:'o',name:'Obra A',billingType:'livre',contractValue:5000},dispatch=vi.fn(async()=>({ok:true}));
  const prompt=vi.spyOn(window,'prompt').mockReturnValueOnce(null).mockReturnValueOnce('Valor errado');
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes:[m],medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  const cancelar=()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Cancelar medição');
  await act(async()=>cancelar().click());
  expect(prompt.mock.calls[0][0]).toMatch(/Parcela de novembro · R\$\s?1\.500,00 · Obra A/);
  expect(dispatch).not.toHaveBeenCalled();
  await act(async()=>cancelar().click());
  expect(dispatch.mock.calls[0][0]({medicoes:[{...m,version:4}]})).toMatchObject({expectedVersion:4,payload:{measurementId:'m',reason:'Valor errado'}});
  prompt.mockRestore();
});
it('o filtro por situação separa vencidas de recebidas e permite voltar',()=>{
  mount({id:'o',name:'Obra A',billingType:'livre',contractValue:5000},[
    {id:'v',obraId:'o',competencia:'2020-01',tipo:'livre',valorPrevisto:100,descricao:'Vencida antiga',dataVencimento:'2020-01-10'},
    {id:'a',obraId:'o',competencia:'2020-02',tipo:'livre',valorPrevisto:100,descricao:'Sem data',dataVencimento:''}]);
  const select=[...container.querySelectorAll('select')].find(el=>el.labels[0]?.textContent.includes('Situação da cobrança'));
  const escolher=value=>act(()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,value);select.dispatchEvent(new Event('change',{bubbles:true}));});
  const cancelar=()=>[...container.querySelectorAll('button')].filter(b=>b.textContent==='Cancelar medição').length;
  expect(cancelar()).toBe(2);
  escolher('vencida');expect(cancelar()).toBe(1);
  escolher('recebida');expect(container.textContent).toContain('Nenhuma medição nesta situação');
  act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Ver todas').click());
  expect(cancelar()).toBe(2);
});

it('vencida vem primeiro, com as ações no menu do cartão e a data do último recebimento',()=>{
  mount({id:'o',name:'Obra A',billingType:'livre',contractValue:5000},[
    {id:'a',obraId:'o',competencia:'2020-01',tipo:'livre',valorPrevisto:100,descricao:'Já paga',dataVencimento:'2020-01-10',recebimentos:[{id:'r',valor:100,data:'2020-01-09'}]},
    {id:'v',obraId:'o',competencia:'2020-02',tipo:'livre',valorPrevisto:100,descricao:'Atrasada',dataVencimento:'2020-02-10',recebimentos:[{id:'p',valor:40,data:'2020-02-08'}]}]);
  const cartoes=[...container.querySelectorAll('details.record-more')].map(menu=>menu.closest('.mrc-box'));
  expect(cartoes.map(c=>/Atrasada/.test(c.textContent))).toEqual([true,false]);
  expect(cartoes[0].textContent).toMatch(/Saldo a receber R\$\s?60,00 de R\$\s?100,00 · Recebido R\$\s?40,00 em 08\/02\/2020/);
  expect(cartoes[0].querySelector('details.record-more').textContent).toContain('Estornar recebimentos');
  expect(container.textContent).toMatch(/1 cobrança, 1 vencida/);
});
it('fechar a administração pede confirmação com obra, mês e valor',async()=>{
  const m={id:'m',obraId:'o',competencia:'2020-01',tipo:'admin_pct',valorPrevisto:0,valorAdminPct:0,version:1};
  const obra={id:'o',name:'Obra A',contractType:'admin_only',adminPercentage:10,status:'active'},dispatch=vi.fn(async()=>({ok:true}));
  const perguntar=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes:[m],medicoesObra:[],outrasDesp:[{id:'d',obraId:'o',competencia:'2020-01',data:'2020-01-05',date:'2020-01-05',valor:1000,amount:1000}]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  const fechar=()=>act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Fechar valor')).click());
  await fechar();
  expect(perguntar.mock.calls[0][0]).toMatch(/R\$\s?100,00 entram na cobrança de Obra A/);
  expect(dispatch).not.toHaveBeenCalled();
  await fechar();
  expect(dispatch).toHaveBeenCalledTimes(1);
  perguntar.mockRestore();
});

it('pendente só pede atenção com vencida, o título distingue parcelas do mês e a lista pagina',()=>{
  const m=(i,extra={})=>({id:`m${i}`,obraId:'o',competencia:'2099-10',tipo:'livre',valorPrevisto:100,descricao:`Etapa ${i}`,dataVencimento:'2099-10-10',...extra});
  const obra={id:'o',name:'Obra A',billingType:'livre',contractValue:5000};
  mount(obra,Array.from({length:14},(_,i)=>m(i)));
  expect(kpi('Pendente').hasAttribute('data-tone')).toBe(false);
  expect(container.querySelectorAll('details.record-more')).toHaveLength(12);
  expect(container.textContent).toContain('1–12 de 14 medições');
  expect(container.querySelector('summary[aria-label="Mais ações da medição de Outubro 2099 · Etapa 0"]')).toBeTruthy();
  act(()=>root.unmount());container.remove();
  mount(obra,[m(1),m(2,{dataVencimento:'2020-01-01'})]);
  expect(kpi('Pendente').getAttribute('data-tone')).toBe('warning');
});
it('substituir medições existentes pede confirmação com a quantidade e desistir não grava',async()=>{
  const obra={id:'o',name:'Obra A',billingType:'mensal_fixo',contractType:'fixed_labor',parcelaMensal:500,totalParcelas:2,contractStart:'2099-01-01',diaVenc1:5};
  const medicoes=[{id:'g',obraId:'o',competencia:'2098-12',tipo:'mensal_fixo',valorPrevisto:300,origem:'geracao_contrato',dataVencimento:'2098-12-05'},{id:'manual',obraId:'o',competencia:'2098-11',tipo:'livre',valorPrevisto:70,dataVencimento:'2098-11-05'}];
  const dispatch=vi.fn(async()=>({ok:true})),perguntar=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes,medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  const botao=texto=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
  act(()=>botao('Gerar parcelas').click());
  act(()=>document.querySelector('[role=dialog] input[type=checkbox]').click());
  await act(async()=>botao('Gerar 2 parcelas').click());
  expect(perguntar.mock.calls[0][0]).toMatch(/Substituir 1 medição de Obra A\?[\s\S]*R\$\s?300,00/);
  expect(dispatch).not.toHaveBeenCalled();
  await act(async()=>botao('Gerar 2 parcelas').click());
  expect(dispatch).toHaveBeenCalledTimes(1);
  expect(dispatch.mock.calls[0][0]().payload).toMatchObject({overwrite:true,obraId:'o'});
  perguntar.mockRestore();
});
it('recebimento acima do saldo diz por que não confirma',()=>{
  mount({id:'o',name:'Obra A',billingType:'livre',contractValue:5000},[{id:'m',obraId:'o',competencia:'2099-10',tipo:'livre',valorPrevisto:100,dataVencimento:'2099-10-10'}]);
  act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Registrar recebimento').click());
  const valor=document.querySelector('[role=dialog] input[type=number]');
  act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(valor,'150');valor.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(document.querySelector('[role=dialog]').textContent).toContain('O valor passa do saldo da parcela.');
});

const digitar=(input,valor)=>act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,valor);input.dispatchEvent(new Event('input',{bubbles:true}));});
const naTela=texto=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
it('medição sem valor mostra o erro no campo com foco e só grava depois de corrigida',async()=>{
  const obra={id:'o',name:'Obra A',billingType:'livre',contractValue:5000},dispatch=vi.fn(async()=>({ok:true}));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes:[],medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  act(()=>naTela('Nova medição a faturar').click());
  const salvar=async()=>{await act(async()=>naTela('Salvar medição').click());await act(async()=>new Promise(r=>requestAnimationFrame(r)));};
  await salvar();
  const campo=document.querySelector('[role=dialog] input[type=number]');
  expect(campo.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(campo);
  expect(document.querySelector('[role=dialog]').textContent).toContain('Informe um valor maior que zero.');
  expect(dispatch).not.toHaveBeenCalled();
  digitar(campo,'250');
  await salvar();
  expect(dispatch).toHaveBeenCalledTimes(1);
  expect(dispatch.mock.calls[0][0]({medicoes:[]}).payload.measurement).toMatchObject({tipo:'livre',valorPrevisto:250,obraId:'o'});
});
it('percentual igual ao acumulado anterior é recusado no campo com o valor de referência',async()=>{
  const obra={id:'o',name:'Obra A',billingType:'percentual',contractValue:1000},dispatch=vi.fn(async()=>({ok:true}));
  const m={id:'m',obraId:'o',competencia:'2026-10',tipo:'percentual',percentualAcumulado:30,valorPrevisto:300,dataVencimento:'2099-01-01'};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes:[m],medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  act(()=>naTela('Nova medição a faturar').click());
  digitar(document.querySelector('[role=dialog] input[type=number]'),'30');
  await act(async()=>naTela('Salvar medição').click());
  expect(document.querySelector('[role=dialog]').textContent).toMatch(/percentual acima de 30(,0)?%/);
  expect(dispatch).not.toHaveBeenCalled();
});
it('sem custo no período, Fechar valor fica bloqueado com o motivo',()=>{
  mount({id:'o',name:'Obra A',contractType:'admin_only',adminPercentage:10,status:'active'},[{id:'m',obraId:'o',competencia:'2020-01',tipo:'admin_pct',valorPrevisto:0,valorAdminPct:0}]);
  const fechar=[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Fechar valor'));
  expect(fechar.disabled||fechar.getAttribute('aria-disabled')==='true').toBe(true);
  expect(container.innerHTML).toContain('Ainda não há custos lançados neste período para calcular.');
});
it('medição cancelada não entra no acumulado: refazer 30% volta a cobrar 30%',async()=>{
  const obra={id:'o',name:'Obra A',billingType:'percentual',contractValue:1000},dispatch=vi.fn(async()=>({ok:true}));
  const m={id:'m',obraId:'o',competencia:'2020-10',tipo:'percentual',percentualAcumulado:30,valorPrevisto:300,dataVencimento:'2099-01-01',status:'cancelada'};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes:[m],medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  act(()=>naTela('Nova medição a faturar').click());
  digitar(document.querySelector('[role=dialog] input[type=number]'),'30');
  await act(async()=>naTela('Salvar medição').click());
  expect(dispatch.mock.calls[0][0]({medicoes:[]}).payload.measurement).toMatchObject({percentualAcumulado:'30',percentualPeriodo:30,valorPrevisto:300});
});

const montar=(obra,medicoes,dispatch)=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes,medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
};
const clicar=texto=>act(async()=>naTela(texto).click());
const comando=call=>typeof call[0]==='function'?call[0]({medicoes:[]}):call[0];
it('resposta perdida: tentar de novo repete ids e chave; valor corrigido troca só a chave',async()=>{
  const dispatch=vi.fn(async()=>({ok:false,reason:'Sem resposta'}));
  montar({id:'o',name:'Obra A',billingType:'livre',contractValue:5000},[{id:'m',obraId:'o',competencia:'2099-10',tipo:'livre',valorPrevisto:100,dataVencimento:'2099-10-10'}],dispatch);
  await clicar('Registrar recebimento');
  await clicar('Confirmar recebimento');await clicar('Confirmar recebimento');
  digitar(document.querySelector('[role=dialog] input[type=number]'),'40');
  await clicar('Confirmar recebimento');
  const [a,b,c]=dispatch.mock.calls.map(comando);
  expect(b).toEqual(a);
  expect(c.idempotencyKey).not.toBe(a.idempotencyKey);
  expect(c.payload.changes[0].receipt.id).toBe(a.payload.changes[0].receipt.id);
});
it('gravação confirmada encerra a tentativa: outra medição igual recebe id e chave novos',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  montar({id:'o',name:'Obra A',billingType:'livre',contractValue:5000},[],dispatch);
  for(let i=0;i<2;i++){
    await clicar('Nova medição a faturar');
    digitar(document.querySelector('[role=dialog] input[type=number]'),'250');
    await clicar('Salvar medição');
  }
  const [a,b]=dispatch.mock.calls.map(comando);
  expect(b.payload.measurement.id).not.toBe(a.payload.measurement.id);
  expect(b.idempotencyKey).not.toBe(a.idempotencyKey);
});
it('estorno sem motivo marca o campo e não envia',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  montar({id:'o',name:'Obra A',billingType:'livre',contractValue:5000},[{id:'m',obraId:'o',competencia:'2099-10',tipo:'livre',valorPrevisto:100,dataVencimento:'2099-10-10',recebimentos:[{id:'r',valor:40,data:'2026-01-01'}]}],dispatch);
  await clicar('Estornar recebimentos');await clicar('Confirmar estorno');
  expect(document.querySelector('[role=dialog]').textContent).toContain('Informe o motivo do estorno.');
  expect(dispatch).not.toHaveBeenCalled();
});
it('gerar parcelas avisa quando usa 12 e fechar com respostas pergunta antes de descartar',async()=>{
  const obra={id:'o',name:'Obra A',billingType:'mensal_fixo',contractType:'fixed_labor',parcelaMensal:500,contractStart:'2020-01-01',diaVenc1:5};
  const dispatch=vi.fn(async()=>({ok:true})),perguntar=vi.spyOn(window,'confirm').mockReturnValue(false);
  montar(obra,[],dispatch);
  await clicar('Gerar parcelas');
  expect(document.querySelector('[role=dialog]').textContent).toContain('Quantidade não cadastrada: usando 12');
  await clicar('Gerar 12 parcelas');
  const geradas=dispatch.mock.calls[0][0]().payload.measurements;
  act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes:geradas,medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  await clicar('Confirmar');
  // Esc ou X: recusar a pergunta mantém a janela e as respostas.
  await act(async()=>document.querySelector('[role=dialog]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
  expect(perguntar.mock.calls[0][0]).toContain('1 parcela marcada como paga volta a ficar em aberto');
  expect(document.querySelector('[role=dialog]')).not.toBeNull();
  await clicar('Salvar respostas e parar');
  expect(perguntar).toHaveBeenCalledTimes(1);
  expect(dispatch).toHaveBeenCalledTimes(2);
  expect(document.querySelector('[role=dialog]')).toBeNull();
  perguntar.mockRestore();
});
it('corrigir só a descrição mantém o valor já emitido, mesmo com a medição anterior cancelada depois',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  const obra={id:'o',name:'Obra A',billingType:'percentual',contractValue:1000};
  montar(obra,[{id:'m1',obraId:'o',competencia:'2099-01',tipo:'percentual',percentualAcumulado:30,percentualPeriodo:30,valorPrevisto:300,status:'cancelada'},
    {id:'m2',obraId:'o',competencia:'2099-02',tipo:'percentual',percentualAcumulado:50,percentualPeriodo:20,valorPrevisto:200,status:'emitida',version:1}],dispatch);
  await clicar('Editar medição');await clicar('Salvar medição');
  const enviado=dispatch.mock.calls[0][0];
  expect((typeof enviado==='function'?enviado({medicoes:[{id:'m2',version:1}]}):enviado).payload.measurement).toMatchObject({id:'m2',valorPrevisto:200,percentualPeriodo:20});
});

// L8 (26/12/2026): a prévia mostra só o que será criado e quantas parcelas já existem.
it('a prévia de gerar parcelas conta só as novas, soma só o valor delas e gera a mesma quantidade',async()=>{
  const obra={id:'o',name:'Obra A',billingType:'mensal_fixo',contractType:'fixed_labor',parcelaMensal:500,totalParcelas:3,contractStart:'2099-01-01',diaVenc1:5};
  const dispatch=vi.fn(async()=>({ok:true}));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  const abrir=medicoes=>act(()=>root.render(<MedicoesView data={{obras:[obra],medicoes,medicoesObra:[]}} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/>));
  const botao=texto=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
  abrir([]);
  act(()=>botao('Gerar parcelas').click());
  await act(async()=>botao('Gerar 3 parcelas').click());
  const [primeira]=dispatch.mock.calls[0][0]().payload.measurements;
  abrir([{...primeira,id:'ja'}]);
  act(()=>botao('Gerar parcelas').click());
  const previa=document.querySelector('[role=dialog]').textContent;
  expect(previa).toMatch(/Total a gerar: R\$\s?1\.000,00/);
  expect(previa).toContain('2 parcelas novas · 1 já existe e será mantida');
  expect(previa).not.toMatch(/1\.500,00/);
  await act(async()=>botao('Gerar 2 parcelas').click());
  expect(dispatch.mock.calls[1][0]().payload.measurements).toHaveLength(2);
  // Marcando Substituir, a prévia volta a prometer as três, que é o que será criado.
  abrir([{...primeira,id:'ja'}]);
  act(()=>botao('Gerar parcelas').click());
  act(()=>document.querySelector('[role=dialog] input[type=checkbox]').click());
  expect(document.querySelector('[role=dialog]').textContent).toMatch(/Total a gerar: R\$\s?1\.500,00[\s\S]*3 parcelas novas/);
  expect(botao('Gerar 3 parcelas').disabled).toBe(false);
});

// Crítica Impeccable 4: escopo único, atalho para o valor do contrato e "Recebimentos confirmados".
const semContrato={id:'o',name:'Obra A',contractType:'fixed_labor',billingType:'mensal_fixo'};
const comFluxo=(navigate,role,obra=semContrato)=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{navigate,intent:null,scopes:{}}}><MedicoesView data={{obras:[obra],medicoes:[],medicoesObra:[]}} currentUser={{id:'u',role}} showToast={()=>{}}/></WorkflowContext.Provider>));
};
const botaoTexto=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
it('Escopo diz a obra e que o seletor local troca a Obra em foco; o quadro não repete o nome',()=>{
  mount(semContrato);
  expect(container.querySelector('#medicoes-escopo')?.textContent).toBe('Escopo: Obra A · segue a Obra em foco. Trocar aqui também troca a Obra em foco');
  expect(container.querySelector('.mrc-kpi-strip').getAttribute('aria-describedby')).toBe('medicoes-escopo');
  expect(container.querySelector('.mrc-box').textContent).not.toContain('Obra A');
  expect(kpi('Recebido').querySelector('.mrc-kpi__detail').textContent).toBe('Recebimentos confirmados');
});
it('sem valor de contrato, o administrador abre o cadastro da obra já em edição',()=>{
  sessionContext.removeItem('arcd_editar_obra');
  const navigate=vi.fn();
  comFluxo(navigate,'admin');
  act(()=>botaoTexto('Informar valor do contrato').click());
  expect(navigate).toHaveBeenCalledWith('obras',{obraId:'o'});
  expect(sessionContext.getItem('arcd_editar_obra')).toBe('o');
  sessionContext.removeItem('arcd_editar_obra');
});
it('quem não edita obras não recebe o atalho do valor do contrato',()=>{
  comFluxo(vi.fn(),'financeiro');
  expect(botaoTexto('Informar valor do contrato')).toBeUndefined();
  expect(kpi('Falta receber do contrato').textContent).toContain('Informe o valor no cadastro da obra');
});
it('com contrato informado não há atalho para informar o valor',()=>{
  comFluxo(vi.fn(),'admin',{...semContrato,contractValue:1000});
  expect(botaoTexto('Informar valor do contrato')).toBeUndefined();
});
