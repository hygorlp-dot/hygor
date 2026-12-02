import { act } from 'react';
import { unlinkedArchiveScenario, unlinkedPayrollScenario } from "../../../fixtures/payroll-unlinked-work.js";
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import Folha from './FolhaView';
import { archivedCltScenario } from '../../../fixtures/archived-clt.js';
import { rebuildArchivedLaborCosts } from '../../../../server/financial-archived-costs-source.js';
import { payrollDelayWaiverScenario, waivedDelayPayrollTitle } from '../../../fixtures/payroll-delay-waiver.js';
import { checkPayrollCertificates } from '../../../api.js';

vi.mock('../../../api.js',async importOriginal=>({
  ...await importOriginal(),
  checkPayrollCertificates:vi.fn(async()=>({ok:true,missing:[]})),
}));

let root, container;
afterEach(() => { if(root) act(()=>root.unmount()); container?.remove(); checkPayrollCertificates.mockClear(); vi.useRealTimers(); });

it("mantém na conferência geral os dez dias sem ponto após desvínculo e remunera o feriado sem obra",()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,20,12));
  const data=unlinkedPayrollScenario();
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}}/>));
  const total=()=>container.querySelector(".payroll-summary-strip__net strong").textContent;
  const checklist=()=>container.querySelector('[aria-label="Conferência da folha"]').textContent;
  const work=[...container.querySelectorAll("select")].find(select=>select.querySelector('option[value="base"]'));
  expect(checklist()).toContain("10 dias sem registro");
  expect(total()).toMatch(/200,00/);
  act(()=>{work.value="base";work.dispatchEvent(new Event("change",{bubbles:true}));});
  expect(checklist()).toContain("0 dias sem registro");
  expect(total()).toMatch(/0,00/);
});

it("rateia os mesmos R$ 200 antes e depois do desvínculo no ponto restaurado",()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,20,12));
  const {live}=unlinkedArchiveScenario();
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={live} showToast={()=>{}}/>));
  const total=()=>container.querySelector(".payroll-summary-strip__net strong").textContent;
  expect(total()).toMatch(/200,00/);
  const work=[...container.querySelectorAll("select")].find(select=>select.querySelector('option[value="old"]'));
  act(()=>{work.value="old";work.dispatchEvent(new Event("change",{bubbles:true}));});
  expect(total()).toMatch(/100,00/);
  act(()=>{work.value="base";work.dispatchEvent(new Event("change",{bubbles:true}));});
  expect(total()).toMatch(/0,00/);
});

it("expõe o atestado no bruto e respeita a obra do apontamento",()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,19,12));
  const attendance=Object.fromEntries([6,9,10,11,12,13,16,17,18,19].map(day=>[
    `2026-11-${String(day).padStart(2,"0")}`,{status:day===6?"AT":"P",obraId:day===6?"a":"b"},
  ]));
  const data={config:{},employees:[{id:"e",name:"Diarista de teste",obra:"b",active:true,dailyRate:160}],
    obras:[{id:"a",name:"Obra do atestado"},{id:"b",name:"Obra trabalhada"}],attendance:{e:attendance},advances:[],changeLog:[]};
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}}/>));
  act(()=>container.querySelector(".payroll-person__trigger").click());
  const table=()=>container.querySelector(".payroll-breakdown");
  const parts=()=>[...table().querySelectorAll("tbody tr")].map(row=>[...row.cells].map(cell=>cell.textContent.trim()));
  expect(parts()).toEqual([
    ["Dias trabalhados","9 dias",expect.stringMatching(/1\.440,00/)],
    ["Atestados06/11","1 dia",expect.stringMatching(/160,00/)],
    ["Feriados pagos","1 dia",expect.stringMatching(/160,00/)],
  ]);
  expect(table().tFoot.textContent).toMatch(/1\.760,00/);
  const obra=[...container.querySelectorAll("select")].find(select=>[...select.options].some(option=>option.value==="a"));
  act(()=>{obra.value="a";obra.dispatchEvent(new Event("change",{bubbles:true}));});
  expect(parts()).toEqual([
    ["Dias trabalhados","0 dias",expect.stringMatching(/0,00/)],
    ["Atestados06/11","1 dia",expect.stringMatching(/160,00/)],
    ["Feriados pagos","0 dias",expect.stringMatching(/0,00/)],
  ]);
  expect(table().tFoot.textContent).toMatch(/160,00/);
});

it('recalcula a prévia e fecha a quinzena sem desconto por atraso quando o RH escolhe',async()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,20,12));
  const data=payrollDelayWaiverScenario();
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  const render=(value,user={id:'rh',role:'rh'})=>act(()=>root.render(<Folha data={value} currentUser={user} showToast={()=>{}} dispatchCommand={dispatchCommand}/>));
  const button=name=>[...document.querySelectorAll('button')].find(item=>item.textContent.trim()===name);
  const total=()=>container.querySelector('.payroll-summary-strip__net strong').textContent;
  render(data,{id:'viewer',role:'financeiro'});
  expect(container.querySelector('[id="folha-desconto-atraso-ajuda"]')).toBeNull();
  await act(async()=>render(data));
  expect(total()).toMatch(/90,00/);
  const checkbox=container.querySelector('[aria-describedby="folha-desconto-atraso-ajuda"]');
  expect(checkbox.checked).toBe(false);
  act(()=>checkbox.click());
  expect(total()).toMatch(/100,00/);
  expect(dispatchCommand).not.toHaveBeenCalled();
  act(()=>button('Fechar quinzena').click());
  expect(document.body.textContent).toContain('Os atrasos dos diaristas não serão descontados');
  await act(async()=>button('Confirmar fechamento').click());
  expect(dispatchCommand.mock.calls[0][0](data).payload).toMatchObject({
    waiveDelayDeduction:true,titles:[{liquido:100,bruto:100,rateiosPorObra:[{obraId:'obra',valor:100}]}],
  });
  render({...data,titulosFolha:[waivedDelayPayrollTitle]});
  expect(total()).toMatch(/100,00/);
  expect(container.textContent).toContain('Quinzena fechada sem desconto por atraso');
  expect(container.textContent).not.toContain('O ponto mudou depois do fechamento');
});

it('lista atestados pendentes e só libera o fechamento depois de conferir as imagens',async()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,20,12));
  const data=payrollDelayWaiverScenario();
  const employee=data.employees[0];
  checkPayrollCertificates.mockResolvedValueOnce({ok:true,missing:[{employeeId:employee.id,name:employee.name,date:"2026-11-20"}]});
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  await act(async()=>root.render(<Folha data={data} currentUser={{id:'rh',role:'rh'}} showToast={()=>{}} dispatchCommand={dispatchCommand}/>));
  const button=name=>[...document.querySelectorAll('button')].find(item=>item.textContent.trim()===name);
  act(()=>[...container.querySelectorAll("button")].find(item=>item.textContent.includes("Ir ao fechamento")).click());
  const warning=document.querySelector('[role="dialog"]');
  expect(warning.textContent).toContain("Atestados sem anexo");
  expect([...warning.querySelectorAll("li")].some(item=>item.textContent.includes(employee.name)&&item.textContent.includes("20/11/2026"))).toBe(true);
  expect(button('Fechar quinzena').disabled).toBe(true);
  expect(dispatchCommand).not.toHaveBeenCalled();
  act(()=>button('Voltar à Folha').click());
  await act(async()=>button('Conferir anexos novamente').click());
  expect(button('Fechar quinzena').disabled).toBe(false);
});

it("confirma uma falta individual e atualiza a lista sem fechar a folha",async()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,20,12));
  const data=payrollDelayWaiverScenario();
  const first={employeeId:"e1",name:"Pessoa teste",date:"2026-11-06"};
  const other={employeeId:"e2",name:"Outra pessoa",date:"2026-11-09"};
  checkPayrollCertificates.mockResolvedValueOnce({ok:true,missing:[first,other]})
    .mockResolvedValueOnce({ok:true,missing:[other]});
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  const dispatchCommand=vi.fn();
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  await act(async()=>root.render(<Folha data={data} currentUser={{id:"rh",role:"rh"}} showToast={()=>{}}
    dispatchCommand={dispatchCommand} dispatchAttendanceCommand={dispatchAttendanceCommand}/>));
  const button=(name)=>[...document.querySelectorAll("button")].find(item=>item.textContent.trim()===name);
  const choose=()=>document.querySelector('button[aria-label^="Marcar falta para Pessoa teste"]');
  act(()=>button("Ver atestados pendentes").click());
  act(()=>choose().click());
  expect(document.querySelector('[role="dialog"]').textContent).toContain("Pessoa teste");
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  act(()=>button("Cancelar").click());
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  act(()=>choose().click());
  await act(async()=>button("Confirmar falta").click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledExactlyOnceWith({action:"attendance-upsert",employeeId:"e1",
    date:"2026-11-06",payrollCertificatePeriodKey:"2026-11-Q1"});
  expect(document.querySelector('[role="dialog"]').textContent).toContain("Outra pessoa");
  expect(choose()).toBeNull();
  expect(dispatchCommand).not.toHaveBeenCalled();
});

it('separa pessoal de obra e administrativo e impede fechamento parcial da empresa',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,9,23,12));
  const employees=[{id:'p',name:'Pedreiro de campo',role:'Pedreiro',dailyRate:100,obra:'o',active:true},{id:'m',name:'Mestre da equipe',role:'Mestre de obras',dailyRate:200,obra:'o',active:true},{id:'a',name:'Assistente central',workArea:'administrativo',dailyRate:150,active:true}];
  const data={config:{},employees,obras:[{id:'o',name:'Obra'}],attendance:Object.fromEntries(employees.map(employee=>[employee.id,{'2026-10-21':{status:'P',obraId:employee.obra||''}}])),advances:[],changeLog:[]};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} currentUser={{id:'rh',role:'rh'}} showToast={()=>{}}/>));
  const button=name=>[...container.querySelectorAll('button')].find(item=>item.textContent.trim()===name);
  act(()=>button('Administrativo').click());
  expect(container.textContent).toContain('Mestre da equipe');expect(container.textContent).toContain('Assistente central');
  expect(container.textContent).not.toContain('Pedreiro de campo');expect(button('Fechar quinzena').disabled).toBe(true);
  act(()=>button('Pessoal de obra').click());expect(container.textContent).toContain('Pedreiro de campo');expect(container.textContent).not.toContain('Mestre da equipe');
  data.titulosFolha=employees.map(employee=>({id:`t-${employee.id}`,employeeId:employee.id,periodKey:'2026-10-Q2',liquido:employee.dailyRate}));
  act(()=>root.render(<Folha data={data} currentUser={{id:'rh',role:'rh'}} showToast={()=>{}}/>));
  act(()=>button('Administrativo').click());
  expect(container.textContent).not.toContain('O ponto mudou depois do fechamento');
  expect(container.textContent).toContain('Fechamento da empresa (Todos)');
});

it('Folha mantém salário CLT de R$ 2.300 depois do arquivo sem voltar a pagar diária',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,6,18,12));
  const {data,archiveRows}=archivedCltScenario();
  const archived=rebuildArchivedLaborCosts({data,archiveRows}).data;
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={archived} currentUser={{id:'rh',role:'rh'}} showToast={()=>{}}/>));
  expect(container.querySelector('.payroll-summary-strip__net strong').textContent).toMatch(/R\$\s*0,00/);
  const clt=[...container.querySelectorAll('button')].find(button=>button.textContent.trim()==='Holerites CLT');
  act(()=>clt.click());
  const select=[...container.querySelectorAll('select')].find(item=>[...item.options].some(option=>option.value==='clt-1'));
  act(()=>{select.value='clt-1';select.dispatchEvent(new Event('change',{bubbles:true}));});
  const salary=[...container.querySelectorAll('label')].find(label=>label.textContent==='Salário contratual mensal (R$)');
  expect(salary.parentElement.querySelector('input').value).toBe('2300');
  expect(container.querySelector('.clt-totals div:first-child strong').textContent).toMatch(/2\.300,00/);
});

// Feriado é pago pela obra do último dia trabalhado antes dele (decisão de
// 20/10/2026), não pela lotação: trabalhou na obra de trabalho na sexta
// 04/09 e em 14/09, então os feriados de 07/09 e 15/09 vão para ela - mesmo
// com ponto lançado nos próprios feriados.
it('feriados vão para a obra onde o funcionário trabalhou, não para a lotação', () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026,8,18,12));
  const attendance = {};
  for(const day of [4,7,8,9,10,11,14,15,16,17,18]) attendance[`2026-09-${day.toString().padStart(2,'0')}`]={status:'P',obraId:'emprestimo'};
  const data={config:{},employees:[{id:'e',name:'Funcionário emprestado',active:true,obra:'lotacao',dailyRate:100}],
    obras:[{id:'lotacao',name:'Obra de lotação'},{id:'emprestimo',name:'Obra de trabalho'},{id:'vazia',name:'Sem movimento'}],
    attendance:{e:attendance},changeLog:[],advances:[]};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}}/>));
  const total=()=>container.querySelector('.payroll-summary-strip__net strong').textContent;
  const select=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value===data.obras[0].id));
  const filter=value=>act(()=>{select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(total()).toMatch(/1\.000,00/);
  filter('lotacao'); expect(total()).toMatch(/R\$\s*0,00/);
  expect(container.querySelectorAll('article')).toHaveLength(0);
  filter('emprestimo'); expect(total()).toMatch(/1\.000,00/);
  expect(container.querySelectorAll('article')).toHaveLength(1);
  filter('vazia'); expect(total()).toMatch(/0,00/);
  expect(container.querySelectorAll('article')).toHaveLength(0);
  filter('all'); expect(total()).toMatch(/1\.000,00/);
});

it('feriado sem ponto vai para a obra do último dia trabalhado (12/10 na obra por administração)', () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026,9,20,12));
  const attendance = {};
  for(const day of [6,7,8,9,13,14,15,16,19,20]) attendance[`2026-10-${day.toString().padStart(2,'0')}`]={status:'P',obraId:'adm'};
  const data={config:{},employees:[{id:'e',name:'Funcionário global',active:true,obra:'fixa',dailyRate:100}],
    obras:[{id:'fixa',name:'Obra de lotação',contractType:'fixed_labor'},{id:'adm',name:'Obra por administração',contractType:'admin_only',adminPercentage:15}],
    attendance:{e:attendance},changeLog:[],advances:[]};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}}/>));
  const total=()=>container.querySelector('.payroll-summary-strip__net strong').textContent;
  const select=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value===data.obras[0].id));
  const filter=value=>act(()=>{select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(total()).toMatch(/1\.100,00/);
  filter('adm'); expect(total()).toMatch(/1\.100,00/);
  filter('fixa'); expect(total()).toMatch(/R\$\s*0,00/);
});

it('dia sem obra no ponto segue o histórico do cadastro (obraHistory), como a DRE', () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026,8,18,12));
  const attendance = {};
  for(const day of [8,9,10,11,14,15,16,17,18]) attendance[`2026-09-${day.toString().padStart(2,'0')}`]={status:'P'};
  const data={config:{},employees:[{id:'e',name:'Transferido',active:true,obra:'nova',dailyRate:100,
      obraHistory:[{date:'2026-09-14',fromObraId:'antiga',toObraId:'nova'}]}],
    obras:[{id:'antiga',name:'Obra antiga'},{id:'nova',name:'Obra nova'}],
    attendance:{e:attendance},changeLog:[],advances:[]};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}}/>));
  const total=()=>container.querySelector('.payroll-summary-strip__net strong').textContent;
  const select=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value===data.obras[0].id));
  const filter=value=>act(()=>{select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));});
  // Antiga: 08-11/09 (antes da transferência de 14/09) + feriado de 07/09
  // (sem dia trabalhado antes: lotação histórica). Nova: 14, 16, 17, 18/09 +
  // feriado de 15/09 (dia anterior trabalhado já na nova).
  filter('antiga'); expect(total()).toMatch(/R\$\s*500,00/);
  filter('nova'); expect(total()).toMatch(/R\$\s*500,00/);
  filter('all'); expect(total()).toMatch(/1\.000,00/);
});
