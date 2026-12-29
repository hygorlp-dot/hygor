import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Cadastros} from './Cadastros.jsx';
import {OPERATIONAL_COMMAND,applyOperationalCommand} from '../../domains/sync/operational-commands';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.restoreAllMocks();});

const data={
  unidades:[{id:'u1',sigla:'sc',nome:'Saco'},{id:'u2',sigla:'m3',nome:'Metro cúbico'}],
  materiais:[{id:'m1',descricao:'Cimento',unidade:'sc'},{id:'m2',descricao:'Cal',unidade:'sc'}],
  composicoes:[],fornecedores:[],terceirizados:[],fases:[],
};
const botao=texto=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(texto));

it('unidade em uso não é excluída e o aviso diz quantos itens a usam',async()=>{
  const showToast=vi.fn(),dispatchCommand=vi.fn(),update=vi.fn();
  const confirmar=vi.spyOn(window,'confirm').mockReturnValue(true);
  await act(async()=>root.render(<Cadastros data={data} update={update} showToast={showToast} onTab={()=>{}} currentUser={{id:'a',role:'admin'}} dispatchCommand={dispatchCommand}/>));
  expect(container.textContent).toContain('Unidades de medida');
  await act(async()=>botao('Unidades de medida').click());
  expect(container.textContent).toContain('Saco');
  const menu=document.querySelector('summary[aria-label="Mais ações de sc"]').parentElement;
  menu.open=true;
  await act(async()=>[...menu.querySelectorAll('button')].find(b=>b.textContent.includes('Excluir cadastro')).click());
  expect(showToast).toHaveBeenCalledWith('"sc" está em uso por 2 itens: Cimento, Cal. Troque a unidade antes.','error');
  expect(confirmar).not.toHaveBeenCalled();
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

const digitar=async(campo,valor)=>{
  const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;
  await act(async()=>{setter.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
};
const campoPorRotulo=texto=>{
  const rotulo=[...document.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith(texto));
  return rotulo?.htmlFor?document.getElementById(rotulo.htmlFor):rotulo?.querySelector('input');
};

it('novo fornecedor vai ao servidor como SUPPLIER_SAVED com a versão vigente',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true})),showToast=vi.fn();
  await act(async()=>root.render(<Cadastros data={data} update={vi.fn()} showToast={showToast} onTab={()=>{}} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand}/>));
  await act(async()=>botao('Fornecedores').click());
  await act(async()=>botao('Novo fornecedor').click());
  await digitar(campoPorRotulo('Nome'),'Areia Boa');
  await act(async()=>botao('Salvar').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  const comando=dispatchCommand.mock.calls[0][0]({fornecedores:[]});
  expect(comando.type).toBe(OPERATIONAL_COMMAND.SUPPLIER_SAVED);
  expect(comando).toMatchObject({expectedVersion:0,actorId:'a'});
  expect(showToast).toHaveBeenCalledWith('Fornecedor cadastrado e confirmado pelo servidor.');
});

it('novo insumo vai ao servidor como MATERIAL_SAVED com a versão vigente',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true})),showToast=vi.fn();
  await act(async()=>root.render(<Cadastros data={data} update={vi.fn()} showToast={showToast} onTab={()=>{}} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand}/>));
  await act(async()=>botao('Insumos').click());
  await act(async()=>botao('Novo insumo').click());
  await digitar(campoPorRotulo('Descrição'),'Brita 1');
  await act(async()=>botao('Salvar').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  const comando=dispatchCommand.mock.calls[0][0]({materiais:[]});
  expect(comando.type).toBe(OPERATIONAL_COMMAND.MATERIAL_SAVED);
  expect(comando).toMatchObject({expectedVersion:0,actorId:'a'});
  expect(showToast).toHaveBeenCalledWith('Insumo cadastrado e confirmado pelo servidor.');
});

const montar=async(extra={},dados=data)=>{
  const p={data:dados,update:vi.fn(async()=>({ok:true})),showToast:vi.fn(),onTab:()=>{},currentUser:{id:'a',role:'admin'},dispatchCommand:vi.fn(async()=>({ok:true})),...extra};
  await act(async()=>root.render(<Cadastros {...p}/>));return p;
};
const clicar=texto=>act(async()=>botao(texto).click());
const excluirPeloMenu=async rotulo=>{
  const menu=document.querySelector(`summary[aria-label="Mais ações de ${rotulo}"]`).parentElement;menu.open=true;
  await act(async()=>[...menu.querySelectorAll('button')].find(b=>b.textContent.includes('Excluir cadastro')).click());
};

it('busca fornecedor pelo CNPJ sem pontuação e pelo nome sem acento; sem resultado oferece limpar',async()=>{
  await montar({},{...data,fornecedores:[{id:'f1',nome:'Depósito Caruaru',cnpj:'12.345.678/0001-90'},{id:'f2',nome:'Areia Boa',cnpj:'99.999.999/0001-99'}]});
  await clicar('Fornecedores');
  const campo=()=>campoPorRotulo('Pesquisar fornecedores');
  await digitar(campo(),'12345678');
  expect(container.textContent).toContain('Depósito Caruaru');
  expect(container.textContent).not.toContain('Areia Boa');
  await digitar(campo(),'deposito');
  expect(container.textContent).toContain('Depósito Caruaru');
  await digitar(campo(),'zzz');
  expect(container.textContent).toContain('Nenhum resultado para esta pesquisa');
  await clicar('Limpar pesquisa');
  expect(container.textContent).toContain('Areia Boa');
});

it('lista vazia diz que não há cadastro e tem um só caminho para criar',async()=>{
  await montar();
  await clicar('Terceirizados');
  expect(container.textContent).toContain('Ainda não há terceirizados');
  expect([...container.querySelectorAll('button')].filter(b=>b.textContent.includes('Novo terceirizado'))).toHaveLength(1);
});

it('sigla repetida mostra o erro no campo e não grava',async()=>{
  const p=await montar();
  await clicar('Unidades de medida');await clicar('Nova unidade');
  await digitar(campoPorRotulo('Sigla'),'SC');await clicar('Salvar');
  expect(campoPorRotulo('Sigla').getAttribute('aria-invalid')).toBe('true');
  expect(document.querySelector('[role="dialog"]').textContent).toContain('A sigla "sc" já existe.');
  expect(p.update).not.toHaveBeenCalled();
});

it('dois cliques em Salvar gravam uma vez só',async()=>{
  let concluir;
  const p=await montar({update:vi.fn(()=>new Promise(r=>{concluir=r;}))});
  await clicar('Unidades de medida');await clicar('Nova unidade');
  await digitar(campoPorRotulo('Sigla'),'kg');
  const salvar=botao('Salvar');
  await act(async()=>{salvar.click();salvar.click();});
  expect(p.update).toHaveBeenCalledTimes(1);
  await act(async()=>concluir({ok:true}));
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it('excluir pergunta pelo nome, só grava se confirmado e recalcula o uso na hora de gravar',async()=>{
  const pergunta=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  const emUso={...data,materiais:[...data.materiais,{id:'m9',unidade:'m3'}]};
  const p=await montar({update:vi.fn(async fn=>{expect(fn(emUso)).toBe(emUso);return {ok:true};})});
  await clicar('Unidades de medida');
  await excluirPeloMenu('m3');
  expect(pergunta.mock.calls[0][0]).toContain('Excluir a unidade m3?');
  expect(p.update).not.toHaveBeenCalled();
  await excluirPeloMenu('m3');
  expect(p.update).toHaveBeenCalledTimes(1);
  expect(p.showToast.mock.calls).toEqual([['"m3" está em uso por 1 item. Troque a unidade antes.','error']]);
});

it('categoria é editada pelo nome e excluída pelo menu; Outros não oferece exclusão',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true);
  const p=await montar({},{...data,categoriasDesp:[{v:'epi',l:'EPI'},{v:'outros',l:'Outros'}],outrasDesp:[]});
  await clicar('Categorias do DRE');
  expect(document.querySelector('summary[aria-label="Mais ações de Outros"]')).toBeNull();
  expect(document.querySelector('button[aria-label="Editar EPI"]')).toBeTruthy();
  await excluirPeloMenu('EPI');
  expect(p.update.mock.calls[0][0]({categoriasDesp:[{v:'epi',l:'EPI'},{v:'outros',l:'Outros'}]}).categoriasDesp).toEqual([{v:'outros',l:'Outros'}]);
  expect(p.showToast).toHaveBeenCalledWith('Categoria removida e alteração salva.');
});

it('composição da empresa: item removido volta com Desfazer e o erro de itens aparece no próprio diálogo',async()=>{
  const comp={id:'c1',codigo:'C1',descricao:'Alvenaria',unidade:'m2',itens:[{id:'i1',descricao:'Bloco',unidade:'un',coeficiente:0,precoUnit:2},{id:'i2',descricao:'Cimento',unidade:'kg',coeficiente:1,precoUnit:1}]};
  const p=await montar({},{...data,composicoesEmpresa:[comp]});
  await clicar('Composições');
  await act(async()=>document.querySelector('button[aria-label="Editar C1 · Alvenaria"]')?.click()??[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Alvenaria')).click());
  const dialogo=()=>document.querySelector('[role="dialog"]');
  const itens=()=>dialogo().querySelectorAll('tbody tr').length;
  await act(async()=>dialogo().querySelector('button[aria-label="Remover item 2"]').click());
  expect(itens()).toBe(1);
  await clicar('Desfazer');
  expect(itens()).toBe(2);
  await clicar('Salvar');
  expect(dialogo().querySelector('[role="alert"]').textContent).toContain('coeficiente maior que zero');
  expect([...dialogo().querySelectorAll('[aria-invalid="true"]')].map(i=>i.getAttribute('aria-label'))).toEqual(['Coeficiente do item 1']);
  expect(p.update).not.toHaveBeenCalled();
});

it('no menu, a pesquisa acha em qualquer lista, abre o registro e pode ser limpa',async()=>{
  await montar({},{...data,fornecedores:[{id:'f1',nome:'Casa do Cimento'}]});
  await digitar(campoPorRotulo('Pesquisar unidades'),'cimento');
  expect([...container.querySelectorAll('h2')].map(h=>h.textContent)).toEqual(['Em insumos','Em fornecedores']);
  await act(async()=>document.querySelector('button[aria-label="Editar Casa do Cimento"]').click());
  expect(document.querySelector('[role="dialog"]').textContent).toContain('Editar fornecedor');
  await digitar(campoPorRotulo('Pesquisar unidades'),'zzz');
  await clicar('Limpar pesquisa');
  expect(container.textContent).toContain('Em outras telas');
});

// L21 (27/12/2026): a resposta se perde, a pessoa salva de novo e o segundo envio é o mesmo comando.
it('insumo e fornecedor novos que perderam a resposta são reenviados com o mesmo id e a mesma chave',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  const salvarDuasVezes=async(aba,novo,rotulo,valor,registro)=>{
    dispatchCommand.mockClear();dispatchCommand.mockResolvedValueOnce({ok:false,reason:'Sem conexão.'});
    await act(async()=>root.render(<Cadastros key={aba} data={data} update={vi.fn()} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand}/>));
    await act(async()=>botao(aba).click());
    await act(async()=>botao(novo).click());
    await digitar(campoPorRotulo(rotulo),valor);
    await act(async()=>botao('Salvar').click());
    expect(document.querySelector('[role="dialog"]')).toBeTruthy();
    await act(async()=>botao('Salvar').click());
    const [primeiro,segundo]=dispatchCommand.mock.calls.map(([comando])=>comando({materiais:[],fornecedores:[]}));
    expect(dispatchCommand).toHaveBeenCalledTimes(2);
    expect(segundo).toEqual(primeiro);
    expect(registro(primeiro.payload).id).toBeTruthy();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  };
  await salvarDuasVezes('Insumos','Novo insumo','Descrição','Brita 1',p=>p.material);
  await salvarDuasVezes('Fornecedores','Novo fornecedor','Nome','Areia Boa',p=>p.supplier);
});

// Decisão de 29/12/2026: a correção feita depois da resposta perdida atualiza o mesmo registro. A tela (`data`) não
// sabe que o servidor (`servidor`) gravou a primeira tentativa; quem reconhece a nova tentativa é o servidor.
it('insumo e fornecedor novos: o campo corrigido depois da resposta perdida atualiza o mesmo registro, sem duplicar',async()=>{
  const corrigir=async(aba,novo,rotulo,lista,campo)=>{
    let servidor={...data},perder=true;const comandos=[];
    const dispatchCommand=async montarComando=>{const c=montarComando(data);comandos.push(c);const r=applyOperationalCommand(servidor,c);if(r.ok)servidor=r.data;
      if(perder){perder=false;return {ok:false,status:0};}return r;};
    await act(async()=>root.render(<Cadastros key={aba} data={data} update={vi.fn()} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand}/>));
    await act(async()=>botao(aba).click());
    await act(async()=>botao(novo).click());
    await digitar(campoPorRotulo(rotulo),'Areial');
    await act(async()=>botao('Salvar').click());
    expect(document.querySelector('[role="dialog"]')).toBeTruthy();
    await digitar(campoPorRotulo(rotulo),'Areial Sul');
    await act(async()=>botao('Salvar').click());
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    const novos=servidor[lista].slice(data[lista].length);
    expect(novos).toMatchObject([{[campo]:'Areial Sul',version:2}]);
    expect(comandos[1].payload.retryOf).toEqual([comandos[0].idempotencyKey]);
    expect(comandos[0].payload).not.toHaveProperty('retryOf');
  };
  await corrigir('Insumos','Novo insumo','Descrição','materiais','descricao');
  await corrigir('Fornecedores','Novo fornecedor','Nome','fornecedores','nome');
});

// Revisão da Etapa 2: sem comando do servidor, o insumo da primeira tentativa já está na lista; salvar de novo atualiza.
it('sem dispatchCommand, insumo já aplicado na lista é atualizado na nova tentativa, sem entrar duas vezes',async()=>{
  const update=vi.fn(async()=>({ok:false}));
  const tela=dados=><Cadastros data={dados} update={update} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'a',nome:'Admin',role:'admin'}}/>;
  await act(async()=>root.render(tela(data)));
  await act(async()=>botao('Insumos').click());
  await act(async()=>botao('Novo insumo').click());
  await digitar(campoPorRotulo('Descrição'),'Brita 1');
  await act(async()=>botao('Salvar').click());
  await act(async()=>root.render(tela(update.mock.calls[0][0])));
  await act(async()=>botao('Salvar').click());
  expect(update.mock.calls[1][0].materiais.filter(m=>m.descricao==='Brita 1')).toHaveLength(1);
});
