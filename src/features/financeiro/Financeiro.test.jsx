import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Financeiro} from './Financeiro.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('a tela Financeiro extraída abre para o administrador com a base vazia',async()=>{
  const data={obras:[],employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await act(async()=>root.render(<Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={dispatchCommand}/>));
  expect(container.textContent.length).toBeGreaterThan(0);
  expect(container.textContent).toMatch(/Financeiro|Contas a pagar|Pagamentos/);
  expect(dispatchCommand).not.toHaveBeenCalled();
});

const abrirFiscal=async({notasFiscais=[],dispatchCommand})=>{
  const data={obras:[{id:'o',name:'Obra A',status:'active'}],employees:[],funcionarios:[],notasFiscais,pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  await act(async()=>root.render(<Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={dispatchCommand}/>));
  const ferramenta=[...container.querySelectorAll('button,option')].find(el=>el.textContent==='Notas fiscais');
  await act(async()=>{if(ferramenta.tagName==='OPTION'){const s=ferramenta.closest('select');s.value=ferramenta.value;s.dispatchEvent(new Event('change',{bubbles:true}));}else ferramenta.click();});
  return data;
};
const botao=texto=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
it('nota com divergência só tem a conferência concluída depois da confirmação',async()=>{
  const nota={id:'n',tipo:'nfe',numero:'77',obraId:'o',status:'recebida',fornecedorNome:'Cimentos Silva',valorBruto:300,valorLiquido:300,documentos:[],pagamentos:[],divergencias:['Nota acima do pedido.'],version:3};
  const dispatchCommand=vi.fn(async()=>({ok:true})),perguntar=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  await abrirFiscal({notasFiscais:[nota],dispatchCommand});
  await act(async()=>botao('Concluir conferência fiscal').click());
  expect(perguntar.mock.calls[0][0]).toMatch(/nota 77 com divergência[\s\S]*Cimentos Silva · R\$\s?300,00[\s\S]*Nota acima do pedido\./);
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>botao('Concluir conferência fiscal').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  // A nota mudou enquanto a pergunta estava aberta: vale a versão lida, e o servidor recusa.
  expect(dispatchCommand.mock.calls[0][0]({notasFiscais:[{...nota,version:4}]})).toMatchObject({expectedVersion:3,payload:{invoiceId:'n',riskAccepted:true}});
  perguntar.mockRestore();
});
it('nota sem divergência conclui sem pergunta',async()=>{
  const nota={id:'n',tipo:'nfe',numero:'78',obraId:'o',status:'recebida',valorBruto:300,valorLiquido:300,documentos:[],pagamentos:[],divergencias:[],version:3};
  const dispatchCommand=vi.fn(async()=>({ok:true})),perguntar=vi.spyOn(window,'confirm');
  await abrirFiscal({notasFiscais:[nota],dispatchCommand});
  await act(async()=>botao('Concluir conferência fiscal').click());
  expect(perguntar).not.toHaveBeenCalled();
  expect(dispatchCommand.mock.calls[0][0]({notasFiscais:[{...nota,version:4}]})).toMatchObject({expectedVersion:4,payload:{riskAccepted:false}});
  // Divergência que surgiu depois do clique não foi lida: vai a versão antiga, e o servidor recusa.
  expect(dispatchCommand.mock.calls[0][0]({notasFiscais:[{...nota,version:4,divergencias:['Pedido cancelado']}]})).toMatchObject({expectedVersion:3,payload:{riskAccepted:false}});
  perguntar.mockRestore();
});
it('nota sem obra, número e valor marca os três campos, foca o primeiro e não grava',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await abrirFiscal({dispatchCommand});
  await act(async()=>botao('Receber nota').click());
  await act(async()=>botao('Salvar e conferir').click());
  await act(async()=>new Promise(r=>requestAnimationFrame(r)));
  const invalidos=[...document.querySelectorAll('.invoice-conference-modal [aria-invalid="true"]')];
  expect(invalidos).toHaveLength(3);
  expect(document.activeElement).toBe(invalidos[0]);
  expect(document.querySelector('.invoice-conference-modal').textContent).toContain('Escolha a obra.');
  expect(dispatchCommand).not.toHaveBeenCalled();
});

const abrirVisao=()=>act(async()=>{const visao=[...container.querySelectorAll('button,option')].find(el=>el.textContent==='Visão financeira');
  if(visao.tagName==='OPTION'){const s=visao.closest('select');s.value=visao.value;s.dispatchEvent(new Event('change',{bubbles:true}));}else visao.click();});
it('repetir o recebimento que falhou leva o mesmo id e a mesma chave, mesmo depois de reabrir a janela',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:false,reason:'Sem conexão'}));
  const data={obras:[{id:'o',name:'Obra A',status:'active'}],employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  await act(async()=>root.render(<Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={dispatchCommand}/>));
  await abrirVisao();
  await act(async()=>botao('Novo').click());
  await act(async()=>botao('Salvar').click());await act(async()=>botao('Salvar').click());
  await act(async()=>botao('Cancelar').click());await act(async()=>botao('Novo').click());await act(async()=>botao('Salvar').click());
  const [a,b,c]=dispatchCommand.mock.calls.map(([criar])=>criar());
  expect(b).toEqual(a);expect(c).toEqual(a);
});
it('dois recebimentos iguais e confirmados são dois lançamentos: id e chave novos',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  const data={obras:[{id:'o',name:'Obra A',status:'active'}],employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  await act(async()=>root.render(<Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={dispatchCommand}/>));
  await abrirVisao();
  for(let i=0;i<2;i++){await act(async()=>botao('Novo').click());await act(async()=>botao('Salvar').click());}
  const [a,b]=dispatchCommand.mock.calls.map(([criar])=>criar());
  expect(b.payload.receipt.id).not.toBe(a.payload.receipt.id);
  expect(b.idempotencyKey).not.toBe(a.idempotencyKey);
});

it('com a Obra em foco vazia e uma única obra ativa, topo, nota e vazio dizem "Todas as obras"',async()=>{
  const {WorkContextStamp}=await import('../workflow/WorkContextStamp.jsx');
  const {setWorkContextObra}=await import('../workflow/work-context.js');
  act(()=>setWorkContextObra(''));
  const obras=[{id:'o',name:'Obra A',status:'active'}];
  const data={obras,employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  await act(async()=>root.render(<><WorkContextStamp obras={obras}/><Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={vi.fn(async()=>({ok:true}))}/></>));
  const topo=container.querySelector('[data-testid="work-context-stamp"] select');
  expect(topo.value).toBe('');
  expect(topo.selectedOptions[0].textContent).toBe('Todas as obras');
  const nota=container.querySelector('#fin-escopo');
  expect(nota.textContent).toBe('Escopo: Todas as obras · segue a Obra em foco');
  expect(container.querySelector('[aria-describedby="fin-escopo"]')).not.toBeNull();
  const vazio=container.querySelector('.arcd-feedback-state');
  expect(vazio.textContent).toContain('Todas as obras');
  expect(vazio.textContent).not.toContain('Obra A');
  // Sem seletor local de obra: o topo é o único que muda a Obra em foco.
  expect([...container.querySelectorAll('main select, .financial-overview select')].some(s=>s.labels?.[0]?.textContent.trim().startsWith('Obra'))).toBe(false);
});
