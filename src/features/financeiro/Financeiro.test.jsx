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

it('Notas fiscais, Relatórios e Documentos não mudam a Obra em foco: sem seletor de obra próprio, a nota diz o escopo e os números seguem o topo',async()=>{
  const {WorkContextStamp}=await import('../workflow/WorkContextStamp.jsx');
  const {setWorkContextObra,workContextObraId}=await import('../workflow/work-context.js');
  act(()=>setWorkContextObra(''));
  const obras=[{id:'o',name:'Obra A',status:'active'},{id:'p',name:'Obra B',status:'active'}];
  const nota=(id,obraId)=>({id,tipo:'nfe',numero:id,obraId,status:'recebida',fornecedorNome:'Loja',valorBruto:10,valorLiquido:10,documentos:[],pagamentos:[],divergencias:[]});
  const data={obras,employees:[],funcionarios:[],notasFiscais:[nota('n1','o'),nota('n2','p'),nota('n3','p')],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  await act(async()=>root.render(<><WorkContextStamp obras={obras}/><Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={vi.fn(async()=>({ok:true}))}/></>));
  const area=async texto=>{const item=[...container.querySelectorAll('button,option')].find(el=>el.textContent===texto);await act(async()=>{if(item.tagName==='OPTION'){const s=item.closest('select');s.value=item.value;s.dispatchEvent(new Event('change',{bubbles:true}));}else item.click();});};
  const topo=valor=>act(async()=>{const s=container.querySelector('[data-testid="work-context-stamp"] select');s.value=valor;s.dispatchEvent(new Event('change',{bubbles:true}));});
  const semSeletorDeObra=()=>expect([...container.querySelectorAll('.financial-overview select, .anim select')].filter(s=>!s.closest('[data-testid="work-context-stamp"]')).some(s=>(s.labels?.[0]?.textContent||s.getAttribute('aria-label')||'').trim().startsWith('Obra'))).toBe(false);
  const recebidas=()=>[...container.querySelectorAll('.page-hero__stat')].find(el=>el.textContent.startsWith('Recebidas')).querySelector('.page-hero__stat-value').textContent;
  await area('Notas fiscais');
  semSeletorDeObra();
  expect(container.querySelector('#fin-escopo').textContent).toBe('Escopo: Todas as obras · segue a Obra em foco');
  expect(container.querySelector('.page-hero__stats').getAttribute('aria-describedby')).toBe('fin-escopo');
  expect(recebidas()).toBe('3');
  await topo('p');
  expect(container.querySelector('#fin-escopo').textContent).toBe('Escopo: Obra B · segue a Obra em foco');
  expect(recebidas()).toBe('2');
  await area('Relatórios financeiros');
  semSeletorDeObra();
  expect(container.querySelector('#fin-relat-escopo').textContent).toBe('Escopo: Obra B · segue a Obra em foco');
  await topo('');
  expect(container.querySelector('#fin-relat-escopo').textContent).toBe('Escopo: Todas as obras e empresa · segue a Obra em foco');
  await act(async()=>{const s=container.querySelector('select[aria-label="Visão dos relatórios"]');s.value='work';s.dispatchEvent(new Event('change',{bubbles:true}));});
  await vi.waitFor(()=>expect(container.querySelector('#fin-obra-escopo')).not.toBeNull(),{timeout:5000});
  semSeletorDeObra();
  expect(container.querySelector('#fin-obra-escopo').textContent).toBe('Escopo: Nenhuma obra escolhida · segue a Obra em foco');
  await topo('o');
  expect(container.querySelector('#fin-obra-escopo').textContent).toBe('Escopo: Obra A · segue a Obra em foco');
  await area('Documentos');
  semSeletorDeObra();
  expect(container.querySelector('#fin-escopo').textContent).toBe('Escopo: Obra A · segue a Obra em foco');
  expect(workContextObraId()).toBe('o');
  act(()=>setWorkContextObra(''));
});

it('Financeiro completo por obra: a faixa de totais aponta para a nota de escopo',async()=>{
  const obras=[{id:'o',name:'Obra A',status:'active'}];
  const data={obras,employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  const {setWorkContextObra}=await import('../workflow/work-context.js');
  act(()=>setWorkContextObra('o'));
  await act(async()=>root.render(<Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={vi.fn(async()=>({ok:true}))}/>));
  const item=[...container.querySelectorAll('button,option')].find(el=>el.textContent==='Relatórios financeiros');
  await act(async()=>{if(item.tagName==='OPTION'){const s=item.closest('select');s.value=item.value;s.dispatchEvent(new Event('change',{bubbles:true}));}else item.click();});
  await act(async()=>{const s=container.querySelector('select[aria-label="Visão dos relatórios"]');s.value='work';s.dispatchEvent(new Event('change',{bubbles:true}));});
  await vi.waitFor(()=>expect(container.querySelector('.work-financial-report .mrc-kpi-strip')).not.toBeNull(),{timeout:5000});
  expect(container.querySelector('.work-financial-report .mrc-kpi-strip').getAttribute('aria-describedby')).toBe('fin-obra-escopo');
  expect(container.querySelector('#fin-obra-escopo')).not.toBeNull();
  act(()=>setWorkContextObra(''));
});
it('a área inicial se chama "A pagar e receber" e continua abrindo a fila de vencimentos (id "hoje")',async()=>{
  const data={obras:[],employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  await act(async()=>root.render(<Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={vi.fn()}/>));
  const aba=container.querySelector('nav[aria-label="Áreas do financeiro"] [aria-current="page"]');
  expect(aba.textContent).toBe('A pagar e receber');
  // A mesma faixa vale no celular: não há mais caixa de seleção para as áreas, e só uma aba fica marcada.
  expect([...container.querySelectorAll('select')].find(s=>s.labels?.[0]?.textContent==='Áreas do financeiro')).toBeUndefined();
  expect(container.querySelectorAll('nav[aria-label="Áreas do financeiro"] [aria-current="page"]')).toHaveLength(1);
  expect(container.querySelector('.finance-today')).not.toBeNull();
});
