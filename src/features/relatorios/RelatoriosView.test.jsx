// Crítica de 25/12/2026: em Relatórios, "Maiores custos do mês — Nenhum custo lançado" e
// "Mão de obra" × "Custo total de mão de obra" levavam a ler que não houve custo nenhum
// (a DRE mostrava equipamento) e que os dois números eram a mesma coisa.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api.js',async original=>({...await original(),obterProjecaoMaoObra:vi.fn(async()=>({ok:true}))}));
const {default:Relatorios}=await import('./RelatoriosView.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data={obras:[{id:'obra-qa',name:'Residencial Alameda',status:'active'}],
  employees:[{id:'employee-qa',name:'Funcionário Exemplo',obraId:'obra-qa',obra:'obra-qa',status:'active'}],
  attendance:{},config:{},pedidos:[],notasFiscais:[],outrasDesp:[],medicoes:[],payments:[]};

it('os rótulos dizem que é mão de obra e a diferença entre os dois totais',async()=>{
  await act(async()=>root.render(<Relatorios data={data} showToast={vi.fn()} currentUser={{id:'u',role:'admin'}}/>));
  const texto=container.textContent;
  expect(texto).toContain('Maiores custos de mão de obra do mês, por profissional');
  expect(texto).toContain('Nenhum custo de mão de obra lançado no período');
  expect(texto).toContain('confira o custo completo no DRE obras');
  expect(texto).not.toContain('Maiores custos do mês');
  expect(texto).toContain('Mão de obra sem VT/VR');
  expect(texto).toContain('Mão de obra com VT/VR');
  expect(texto).toContain('Inclui encargos e provisões');
  expect(texto).not.toContain('Custo total de mão de obra');
});
