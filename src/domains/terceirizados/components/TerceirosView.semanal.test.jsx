// Crítica de 25/12/2026: a faixa dizia "Custo semanal: Não se aplica" e o cartão da obra,
// "R$ 0,00/semana". Sem contrato semanal, as duas falam a mesma coisa.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import Terceiros from './TerceirosView.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data={obras:[{id:'obra-qa',name:'Residencial Alameda',status:'active'}],
  terceirizados:[{id:'terc-qa',prestadorId:'prov-qa',name:'Elétrica Modelo',specialty:'eletricista',obraId:'obra-qa',contractValue:3500,weeklyRate:0,situacao:'andamento',active:true,documentos:[],etapas:[]}],
  pagsTerceiros:[],medicoesTerceiros:[],prestadores:[],employees:[],config:{}};

it('sem contrato semanal, o cartão da obra não mostra R$ 0,00/semana',async()=>{
  await act(async()=>root.render(<Terceiros data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'u',role:'admin'}} dispatchCommand={vi.fn()}/>));
  // A lista por obra fica na área Cadastro.
  const aba=[...container.querySelectorAll('button')].find(b=>/^Cadastro/.test(b.textContent.trim()));
  await act(async()=>aba.click());
  const linha=container.querySelector('[data-terc-weekly]');
  expect(linha).not.toBeNull();
  expect(linha.textContent).toContain('sem pagamento semanal');
  expect(linha.textContent).not.toContain('/semana');
  expect(container.textContent).toContain('Só contratos semanais ou por diária');
});
