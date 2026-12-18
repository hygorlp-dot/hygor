import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,afterEach} from 'vitest';
import {ClientPhotosPage} from '../pages/ClientPhotosPage.jsx';
import {ClientCostsPage} from '../pages/ClientCostsPage.jsx';
import {ClientFinancialPage} from '../pages/ClientFinancialPage.jsx';
import {ClientContractSummary} from '../components/ClientContractSummary.jsx';
import {MobileRecordList} from '../../design-system/data/MobileRecordList.jsx';
const mounted=[];
function render(ui){const host=document.createElement('div');document.body.append(host);const root=createRoot(host);act(()=>root.render(ui));mounted.push([root,host]);return host;}
afterEach(()=>{for(const [root,host]of mounted.splice(0)){act(()=>root.unmount());host.remove();}});
const flat=text=>text.replace(/\s/g,' ');

it('o diário abre pelo relato, com o código e as contagens como referência',()=>{
  const host=render(<ClientPhotosPage data={{dailyReports:[
    {id:'r1',date:'2026-11-13',code:'SIM-13',summary:'Concretagem da laje do pavimento superior.',services:[{description:'Laje',quantity:22,unit:'m²',progress:30}]},
    {id:'r2',date:'2026-11-12',code:'SIM-12',summary:'',services:[]},
  ],publishedMedia:[{id:'m1',reportId:'r1',url:'x.jpg'}]}}/>);
  const summaries=[...host.querySelectorAll('summary')].map(item=>item.textContent);
  expect(summaries[0]).toContain('Concretagem da laje do pavimento superior.');
  expect(summaries[0]).toContain('Diário SIM-13 · 1 serviço · 1 foto');
  expect(summaries[1]).toContain('Diário da obra');expect(summaries[1]).toContain('Sem fotos');
  expect(host.textContent).not.toContain('Relato, serviços e fotos do dia');
  expect(host.textContent).not.toContain('0 fotos');
});

it('gastos ordenam as categorias pelo custo e mostram a parte de cada uma',()=>{
  const host=render(<ClientCostsPage data={{costSummaries:[{available:true,asOf:'2026-12-17',recognized:5000,paid:2000,laborToDate:1000,laborBenefitsToDate:0,categories:[
    {category:'outros',recognized:1000,paid:0},{category:'material',recognized:4000,paid:2000}]}]}}/>);
  const rows=[...host.querySelectorAll('tbody tr')].map(row=>flat(row.textContent));
  expect(rows[0]).toContain('Materiais');expect(rows[0]).toContain('80%');
  expect(rows[1]).toContain('Outras categorias');expect(rows[1]).toContain('20%');
});

it('no Financeiro, a prestação de contas em PDF vem depois dos recebimentos',()=>{
  const host=render(<ClientFinancialPage permissions={{downloadDocuments:true,viewCosts:true}} data={{project:{id:'obra'},payments:[]}}/>);
  const text=host.textContent;
  expect(text.indexOf('Recebimentos publicados')).toBeGreaterThan(-1);
  expect(text.indexOf('Prestação de contas')).toBeGreaterThan(text.indexOf('Recebimentos publicados'));
});

it('o resumo compacto do Início omite a explicação longa do contrato',()=>{
  const position={frequency:'quinzenal',asOf:'2026-12-17',contractCurrent:110000,accumulatedPercentage:50,accumulatedAmount:55000,openInstallments:[]};
  expect(render(<ClientContractSummary compact position={position}/>).textContent).not.toContain('O acumulado é uma referência');
  expect(render(<ClientContractSummary position={position}/>).textContent).toContain('O acumulado é uma referência');
});

it('a lista móvel em linhas usa a variante sem cartões aninhados',()=>{
  const columns=[{key:'name',header:'Nome'}];
  const rows=render(<MobileRecordList rows={[{id:1,name:'A'}]} columns={columns} config={{title:'name',layout:'rows'}}/>);
  expect(rows.querySelector('.arcd-record-cards--rows')).not.toBeNull();
  const cards=render(<MobileRecordList rows={[{id:1,name:'A'}]} columns={columns} config={{title:'name'}}/>);
  expect(cards.querySelector('.arcd-record-cards--rows')).toBeNull();
});
