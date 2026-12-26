import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {ObraDetalhe} from './ObraDetalhe.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('o painel da obra extraído abre a obra pedida sem gravar nada',async()=>{
  const data={
    obras:[{id:'o1',name:'Obra Aurora',status:'andamento',contractValue:100000},{id:'o2',name:'Obra Boreal',status:'andamento'}],
    employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{},
  };
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  const update=vi.fn();
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={vi.fn()} update={update} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand} dispatchAttendanceCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Obra Aurora');
  expect(container.textContent).not.toContain('Obra Boreal');
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

it('próximas ações mostram as mesmas pendências de cadastro da carteira e abrem a edição',async()=>{
  const data={obras:[{id:'o1',name:'Obra Aurora',status:'active'}],employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{}};
  const onEditarObra=vi.fn();
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={onEditarObra} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={vi.fn()} dispatchAttendanceCommand={vi.fn()}/>));
  const painel=container.querySelector('[aria-labelledby="work-next-heading"]');
  expect(painel.textContent).not.toContain('Nenhuma ação prioritária');
  expect(painel.textContent).toContain('3 pendências');
  expect(painel.textContent).toContain('cliente não vinculado');
  const acao=[...painel.querySelectorAll('button')].find(b=>b.textContent.includes('Completar o cadastro'));
  await act(async()=>acao.click());
  expect(onEditarObra).toHaveBeenCalledTimes(1);
});

it('no celular as seções da visão geral ficam num seletor, sem quinze fichas quebradas',async()=>{
  const data={obras:[{id:'o1',name:'Obra Aurora',status:'active'}],employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{}};
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={vi.fn()} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={vi.fn()} dispatchAttendanceCommand={vi.fn()}/>));
  const seletor=container.querySelector('select[aria-label="Seção da visão geral"]');
  expect(seletor).not.toBeNull();
  expect([...seletor.options].map(o=>o.textContent)).toContain('Dados do cliente');
  await act(async()=>{seletor.value='cliente';seletor.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(container.querySelector('.work-overview-section h2')?.textContent).toBe('Dados do cliente');
});

it('obra pausada e prazo vencido aparecem como situação e prazo, não como cadastro a completar',async()=>{
  const data={obras:[{id:'o1',name:'Obra Aurora',status:'paused',engineer:'Eng',cliente:'Cli',address:'Rua 1',contractEnd:'2020-01-01'}],employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{}};
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={vi.fn()} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={vi.fn()} dispatchAttendanceCommand={vi.fn()}/>));
  const painel=container.querySelector('[aria-labelledby="work-next-heading"]');
  expect(painel.textContent).not.toContain('Completar o cadastro');
  expect(painel.textContent).toContain('Revisar situação e prazo da obra');
  expect(painel.textContent).toContain('2 pendências: obra pausada, prazo vencido');
});

it('com orçamento que não é base de controle, o indicador não chama de rascunho',async()=>{
  const data={obras:[{id:'o1',name:'Obra Aurora',status:'active'}],orcamentos:[{id:'b1',obraId:'o1',versionStatus:'arquivado',itens:[]}],employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{}};
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={vi.fn()} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={vi.fn()} dispatchAttendanceCommand={vi.fn()}/>));
  const faixa=container.querySelector('[aria-label="Indicadores da obra"]');
  expect(faixa.textContent).not.toContain('rascunho');
  expect(faixa.textContent).toContain('Sem orçamento de controle aprovado');
});

it('o Estoque aberto pela obra registra movimento no servidor e não oferece transferência sem destino',async()=>{
  const data={obras:[{id:'o1',name:'Obra Aurora',status:'active'},{id:'o2',name:'Obra Boreal',status:'active'}],employees:[],pedidos:[],medicoes:[],composicoes:[],attendance:{},config:{},
    materiais:[{id:'m1',descricao:'Cimento',unidade:'sc',estoqueMin:10}],movEstoque:[{id:'mv1',obraId:'o1',materialId:'m1',tipo:'entrada',qtd:2,data:'2026-12-01'}]};
  const dispatchCommand=vi.fn(async()=>({ok:true})),showToast=vi.fn();
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={vi.fn()} update={vi.fn()} showToast={showToast} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand} dispatchAttendanceCommand={vi.fn()}/>));
  const botao=(texto,raiz=document)=>[...raiz.querySelectorAll('button')].find(b=>b.textContent.includes(texto));
  await act(async()=>botao('Conferir estoque mínimo').click());
  await vi.waitFor(()=>expect(botao('Registrar movimento')).toBeTruthy(),{timeout:10000});
  expect(document.body.textContent).not.toContain('Transferir para outra obra');
  await act(async()=>botao('Registrar movimento').click());
  const janela=document.querySelector('[role="dialog"]');
  const campo=[...janela.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='m1'));
  await act(async()=>{campo.value='m1';campo.dispatchEvent(new Event('change',{bubbles:true}));});
  const qtd=janela.querySelector('input[type="number"]');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(qtd,'3');qtd.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>botao('Registrar',janela).click());
  expect(showToast).not.toHaveBeenCalledWith(expect.stringContaining('exige conexão'),'error');
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  expect(dispatchCommand.mock.calls[0][0].payload.movement).toMatchObject({obraId:'o1',materialId:'m1',qtd:3});
},20000);

it('o painel Portal do cliente lista os anexos das notas da obra e marca um a um pelo comando do servidor',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({accesses:[]}),{status:200,headers:{'Content-Type':'application/json'}})));
  const data={obras:[{id:'o1',name:'Obra Aurora',status:'active',portalCliente:{ativo:true}},{id:'o2',name:'Obra Boreal',status:'active'}],employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{},
    fornecedores:[{id:'f1',nome:'Casa dos Materiais'}],
    notasFiscais:[
      {id:'nf1',obraId:'o1',numero:'1001',fornecedorId:'f1',status:'aprovada',version:3,documentos:[{id:'d1',nome:'Nota 1001.pdf'},{id:'d2',nome:'Comprovante.pdf',publicarCliente:true}]},
      {id:'nf-rascunho',obraId:'o1',numero:'R-1',rascunho:true,documentos:[{id:'dr',nome:'Rascunho.pdf'}]},
      {id:'nf-cancelada',obraId:'o1',numero:'C-1',status:'cancelada',documentos:[{id:'dc',nome:'Cancelada.pdf'}]},
      {id:'nf-outra',obraId:'o2',numero:'2002',status:'aprovada',documentos:[{id:'do',nome:'Outra obra.pdf'}]},
    ]};
  const dispatchCommand=vi.fn(async factory=>{dispatchCommand.command=await factory(data);return {ok:true};}),update=vi.fn();
  try{
    await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={vi.fn()} update={update} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand} dispatchAttendanceCommand={vi.fn()}/>));
    const telas=container.querySelector('select[aria-label="Telas da obra"]');
    await act(async()=>{telas.value='portal';telas.dispatchEvent(new Event('change',{bubbles:true}));});
    const nota=container.querySelector('[role="group"][aria-label="Nota 1001"]');
    expect(nota.textContent).toContain('Nota 1001 · Casa dos Materiais');
    const linhas=[...nota.querySelectorAll('label')];
    expect(linhas.map(linha=>linha.textContent)).toEqual(['Nota 1001.pdfInterno','Comprovante.pdfPublicado']);
    for(const fora of ['Rascunho.pdf','Cancelada.pdf','Outra obra.pdf'])expect(container.textContent).not.toContain(fora);
    await act(async()=>linhas[0].querySelector('input[type="checkbox"]').click());
    expect(dispatchCommand).toHaveBeenCalledTimes(1);
    expect(dispatchCommand.command).toMatchObject({type:'NOTA_FISCAL_ANEXO_PUBLICACAO_DEFINIDA',expectedVersion:3,payload:{invoiceId:'nf1',documentId:'d1',publish:true}});
    expect(dispatchCommand.command.idempotencyKey).toMatch(/^[a-zA-Z0-9_-]{16,200}$/);
    // Nota fiscal é seção financeira: não pode ir pela gravação geral da tela.
    expect(update).not.toHaveBeenCalled();
  }finally{vi.unstubAllGlobals();}
},20000);
