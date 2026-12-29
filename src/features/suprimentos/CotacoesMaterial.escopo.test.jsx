import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {CotacoesMaterial} from './CotacoesMaterial.jsx';
import {WorkflowContext} from '../workflow/WorkflowNavigation.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{sessionStorage.clear();container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const abrir=data=>act(async()=>root.render(<CotacoesMaterial data={{planos:[],orcamentos:[],fornecedores:[],pedidos:[],cotacoesMaterial:[],...data}} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
const escopo=()=>container.querySelector('.mrc-scope-note[role=note]');
const kpi=rotulo=>[...container.querySelectorAll('.mrc-kpi-strip__item')].find(el=>el.querySelector('.mrc-kpi__label')?.textContent===rotulo)?.querySelector('.mrc-kpi__value').textContent;
const escolherObra=valor=>act(async()=>{
  const campo=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Todas as obras'));
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('change',{bubbles:true}));
});
// Duas obras com material na curva (Alfa com compra atrasada, Beta no prazo) e uma sem orçamento.
const obra=(id,nome,codigo,descricao,quantidade,precoUnit,inicio)=>({
  obra:{id,name:nome},
  plano:{obraId:id,tarefas:[{etapaId:`e-${id}`,inicio}]},
  orcamento:{id:`orc-${id}`,obraId:id,itens:[{id:`i-${id}`,tipo:'item',codigo,descricao,unidade:'UN',etapaId:`e-${id}`,quantidade,precoUnit}],etapas:[{id:`e-${id}`,nome:'Base'}]},
  baseline:{id:`b-${id}`,obraId:id,tipo:'controle',ativo:true,budgetId:`orc-${id}`},
});
const alfa=obra('o1','Obra Alfa','C1','Cimento',10,5,'2020-01-10'),beta=obra('o2','Obra Beta','A1','Areia',100,3,'2099-01-10');
const duasObras={obras:[alfa.obra,beta.obra,{id:'o3',name:'Obra Gama'}],planos:[alfa.plano,beta.plano],orcamentos:[alfa.orcamento,beta.orcamento],budgetBaselines:[alfa.baseline,beta.baseline]};

it('sem filtro, o escopo lista só as obras que entraram na curva e os indicadores somam as duas',async()=>{
  await abrir(duasObras);
  expect(escopo().textContent).toBe('Escopo: Todas as obras · filtro desta tela; a Obra em foco não muda. Na curva: Obra Alfa, Obra Beta');
  expect(container.textContent).toContain('2 materiais do orçamento');
  expect(kpi('Compra atrasada')).toBe('1');
});

it('com o filtro Obra, aviso, contagem, indicadores e classe ABC valem só para a obra escolhida',async()=>{
  await abrir(duasObras);
  await escolherObra('o2');
  expect(escopo().textContent).toBe('Escopo: Obra Beta · filtro desta tela; a Obra em foco não muda');
  expect(container.textContent).toContain('1 material do orçamento');
  // O cimento atrasado é da Obra Alfa: com a Beta filtrada, nada atrasado.
  expect(kpi('Compra atrasada')).toBe('0');
  expect(container.textContent).toContain('Areia');
  expect(container.textContent).not.toContain('Cimento');
  await escolherObra('');
  expect(kpi('Compra atrasada')).toBe('1');
});

it('com o filtro Obra, a classe ABC é recalculada só com os materiais da obra',async()=>{
  // Na curva conjunta, a areia (R$ 30) fica atrás de um item caro da Alfa e cai para C; sozinha, é A.
  const cara=obra('o1','Obra Alfa','C1','Cimento',100,100,'2020-01-10'),barata=obra('o2','Obra Beta','A1','Areia',10,3,'2099-01-10');
  await abrir({obras:[cara.obra,barata.obra],planos:[cara.plano,barata.plano],orcamentos:[cara.orcamento,barata.orcamento],budgetBaselines:[cara.baseline,barata.baseline]});
  // Coluna Classe da linha da areia (Material, Classe, ...).
  const classeDaAreia=()=>[...container.querySelectorAll('tr')].find(tr=>tr.textContent.includes('Areia'))?.querySelectorAll('td')[1]?.textContent.trim();
  expect(classeDaAreia()).toBe('C');
  await escolherObra('o2');
  expect(classeDaAreia()).toBe('A');
});

it('com uma obra só, o cabeçalho mostra a obra em análise, como o Estoque',async()=>{
  await abrir({obras:[alfa.obra],planos:[alfa.plano],orcamentos:[alfa.orcamento],budgetBaselines:[alfa.baseline]});
  expect(escopo().textContent).toBe('Escopo: Todas as obras · filtro desta tela; a Obra em foco não muda. Na curva: Obra Alfa');
  expect(container.textContent).toContain('1 material do orçamento');
});

it('com várias obras na curva, o escopo lista todas, na ordem do cadastro',async()=>{
  const obras=['A','B','C','D','E'].map((n,i)=>obra(`x${i}`,`Obra ${n}`,`K${i}`,`Item ${n}`,1,10+i,'2099-01-10'));
  await abrir({obras:obras.map(o=>o.obra),planos:obras.map(o=>o.plano),orcamentos:obras.map(o=>o.orcamento),budgetBaselines:obras.map(o=>o.baseline)});
  expect(escopo().textContent).toBe('Escopo: Todas as obras · filtro desta tela; a Obra em foco não muda. Na curva: Obra A, Obra B, Obra C, Obra D, Obra E');
});

it('abrir a lista por um indicador mantém o filtro de obra',async()=>{
  await abrir(duasObras);
  await escolherObra('o2');
  await act(async()=>[...container.querySelectorAll('.mrc-kpi__action')].find(b=>b.textContent.includes('Comprar em até 7 dias')).click());
  expect(escopo().textContent).toBe('Escopo: Obra Beta · filtro desta tela; a Obra em foco não muda');
  expect([...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Todas as obras')).value).toBe('o2');
});

it('filtro de obra salvo que saiu da curva é ignorado e limpo da sessão',async()=>{
  const chave=JSON.stringify(['supr','','obra']);
  const views=new Map([[chave,'Obra Removida']]);
  await act(async()=>root.render(<WorkflowContext.Provider value={{views}}><CotacoesMaterial data={{fornecedores:[],pedidos:[],cotacoesMaterial:[],...duasObras}} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/></WorkflowContext.Provider>));
  expect(escopo().textContent).toBe('Escopo: Todas as obras · filtro desta tela; a Obra em foco não muda. Na curva: Obra Alfa, Obra Beta');
  expect(kpi('Compra atrasada')).toBe('1');
  expect(views.get(chave)).toBe('');
});


it('filtro salvo antigo pelo nome vira o id quando o nome é único; nome repetido é ignorado e limpo',async()=>{
  const chave=JSON.stringify(['supr','','obra']);
  const montar=(views,data)=>act(async()=>root.render(<WorkflowContext.Provider value={{views}}><CotacoesMaterial data={{fornecedores:[],pedidos:[],cotacoesMaterial:[],...data}} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/></WorkflowContext.Provider>));
  const views=new Map([[chave,'Obra Beta']]);
  await montar(views,duasObras);
  expect(views.get(chave)).toBe('o2');
  expect(escopo().textContent).toBe('Escopo: Obra Beta · filtro desta tela; a Obra em foco não muda');
  expect(kpi('Compra atrasada')).toBe('0');
  // Segunda leitura: nada mais muda.
  await montar(views,duasObras);
  expect(views.get(chave)).toBe('o2');
  // Duas obras com o mesmo nome: não dá para saber qual; o filtro é ignorado e limpo.
  const homonimas={...duasObras,obras:[alfa.obra,{...beta.obra,name:'Obra Alfa'}]};
  const outra=new Map([[chave,'Obra Alfa']]);
  act(()=>root.unmount());root=createRoot(container);
  await montar(outra,homonimas);
  expect(outra.get(chave)).toBe('');
  expect(kpi('Compra atrasada')).toBe('1');
});

it('com a curva vazia, sem filtros na tela, a nota diz o que a tela mostra e não fala em filtro',async()=>{
  await abrir({obras:[{id:'o1',name:'Obra Alfa'}]});
  expect(container.textContent).toContain('Nenhum material na curva');
  expect(container.querySelector('select')).toBeNull();
  expect(escopo().textContent).toBe('Escopo: Todas as obras · A Obra em foco não filtra esta tela');
});

it('as obras com o mesmo nome são filtradas pelo id, sem misturar as duas',async()=>{
  const gemea=obra('o9','Obra Beta','Z9','Brita',5,2,'2020-01-10');
  await abrir({...duasObras,obras:[...duasObras.obras,gemea.obra],planos:[...duasObras.planos,gemea.plano],orcamentos:[...duasObras.orcamentos,gemea.orcamento],budgetBaselines:[...duasObras.budgetBaselines,gemea.baseline]});
  await escolherObra('o2');
  expect(container.textContent).toContain('Areia');
  expect(container.textContent).not.toContain('Brita');
  expect(kpi('Compra atrasada')).toBe('0');
});

it('o topo diz que a curva é da empresa, e o filtro Obra não muda a Obra em foco',async()=>{
  const {WorkContextStamp}=await import('../workflow/WorkContextStamp.jsx');
  const {workContextObraId}=await import('../workflow/work-context.js');
  const topo=document.createElement('div');document.body.append(topo);const raiz=createRoot(topo);
  await abrir(duasObras);
  await act(async()=>raiz.render(<WorkContextStamp obras={duasObras.obras}/>));
  expect(topo.textContent).toBe('EscopoEmpresa · todas as obras');
  await escolherObra('o2');
  expect(workContextObraId()).toBe('');
  await act(async()=>raiz.unmount());topo.remove();
});

it('sem obras carregadas, o filtro salvo não é migrado nem limpo',async()=>{
  const chave=JSON.stringify(['supr','','obra']);
  const views=new Map([[chave,'Obra Beta']]);
  await act(async()=>root.render(<WorkflowContext.Provider value={{views}}><CotacoesMaterial data={{obras:[],planos:[],orcamentos:[],fornecedores:[],pedidos:[],cotacoesMaterial:[]}} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/></WorkflowContext.Provider>));
  expect(views.get(chave)).toBe('Obra Beta');
});
