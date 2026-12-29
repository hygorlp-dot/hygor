import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import Folha from './FolhaView';
import { WorkflowContext } from '../../../features/workflow/WorkflowNavigation.jsx';
import { setWorkContextObra, workContextObraId } from '../../../features/workflow/work-context.js';
import { archivedCltScenario } from '../../../fixtures/archived-clt.js';
import { rebuildArchivedLaborCosts } from '../../../../server/financial-archived-costs-source.js';
import { payrollDelayWaiverScenario, waivedDelayPayrollTitle } from '../../../fixtures/payroll-delay-waiver.js';
import { unlinkedPayrollScenario } from '../../../fixtures/payroll-unlinked-work.js';
import { checkPayrollCertificates } from '../../../api.js';
import { cltPayrollExpected,cltPayrollTitleScenario } from '../../../fixtures/clt-payroll-title.js';
import { applyOperationalCommand,OPERATIONAL_COMMAND } from '../../sync/operational-commands.js';
import { yearTurnFortnightExpected,yearTurnFortnightScenario } from '../../../fixtures/year-turn-fortnight.js';
import { withoutLinkAdmittedScenario,withoutLinkExpected,withoutLinkNoteScenario,withoutLinkScenario } from '../../../fixtures/employee-without-link.js';
import { previousRuleHolidayCases,weeklyHolidayCases } from '../../../fixtures/holiday-weekly-rule.js';
import { HOLIDAY_WEEKLY_RULE } from '../holiday-rule-config.js';

// A regra semanal fica travada em produção (holiday-rule-config.js). Aqui ela é
// ligada com a mesma data de corte para provar a regra já codificada.
vi.mock('../holiday-rule-config.js',()=>({HOLIDAY_WEEKLY_RULE:{lastHolidayOnPreviousRule:'2027-01-01',active:true}}));

vi.mock('../../../api.js',async importOriginal=>({
  ...await importOriginal(),
  checkPayrollCertificates:vi.fn(async()=>({ok:true,missing:[]})),
}));

let root, container;
afterEach(() => { if(root) act(()=>root.unmount()); container?.remove(); checkPayrollCertificates.mockClear(); vi.useRealTimers(); setWorkContextObra(''); });

it('desconta o adiantamento da quinzena e rateia o desconto sindical entre as obras trabalhadas',()=>{
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026,1,12,12));
  const data={
    config:{unionDues:{enabled:true,frequency:"every_payroll",professionalValue:20,roleGroups:{pedreiro:"professional"}}},
    employees:[{id:"e",name:"Pedreiro de teste",role:"Pedreiro",obra:"obra-a",active:true,dailyRate:150}],
    obras:[{id:"obra-a",name:"Obra A"},{id:"obra-b",name:"Obra B"}],
    attendance:{e:{"2026-02-10":{status:"P",obraId:"obra-a"},"2026-02-11":{status:"P",obraId:"obra-b"}}},
    advances:[
      {id:"adiantamento-no-ciclo",empId:"e",date:"2026-02-10",amount:40},
      {id:"adiantamento-fora-do-ciclo",empId:"e",date:"2026-01-10",amount:50},
    ],
  };
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}}/>));
  const net=()=>container.querySelector(".payroll-summary-strip__net strong").textContent;
  expect(net()).toMatch(/240,00/);
  const work=[...container.querySelectorAll("select")].find(select=>select.querySelector('option[value="obra-a"]'));
  for(const id of ["obra-a","obra-b"]){
    act(()=>{work.value=id;work.dispatchEvent(new Event("change",{bubbles:true}));});
    expect(net()).toMatch(/120,00/);
  }
});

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
  act(()=>[...container.querySelectorAll("summary")].find(item=>item.textContent.includes("Ver atestados pendentes")).click());
  expect([...container.querySelectorAll("li")].some(item=>item.textContent.includes(employee.name)&&item.textContent.includes("20/11/2026"))).toBe(true);
  expect(button('Fechar quinzena').disabled).toBe(true);
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>button('Conferir anexos novamente').click());
  expect(button('Fechar quinzena').disabled).toBe(false);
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
  expect(container.textContent).toContain('Para reabrir, escolha Todos e Todas as obras.');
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

it('Folha cria título de R$ 5.500 pelo holerite salvo e mostra o saldo ao reabrir',async()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,6,31,12));
  let data=cltPayrollTitleScenario();
  const actor={id:'rh-qa',role:'rh'};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  const button=name=>[...container.querySelectorAll('button')].find(item=>item.textContent.trim()===name);
  const dispatch=vi.fn(async build=>{
    const command=build(data);
    expect(command.type).toBe(OPERATIONAL_COMMAND.CLT_PAYROLL_TITLE_CREATED);
    const result=applyOperationalCommand(data,{...command,actorId:actor.id});
    if(result.ok){data=result.data;render();}
    return result;
  });
  const render=()=>root.render(<Folha data={data} currentUser={actor} showToast={()=>{}} dispatchCommand={dispatch}/>);
  act(render);
  act(()=>button('Holerites CLT').click());
  const select=[...container.querySelectorAll('select')].find(item=>[...item.options].some(option=>option.value==='employee-qa'));
  act(()=>{select.value='employee-qa';select.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(button('Gerar título a pagar').disabled).toBe(false);
  await act(async()=>button('Gerar título a pagar').click());
  expect(data.titulosFolha[0].liquido).toBe(cltPayrollExpected.net);
  expect(container.textContent).toMatch(/saldo a pagar R\$\s*5\.500,00/i);
  expect(button('Gerar título a pagar')).toBeUndefined();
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

// Carimbo de contexto: a obra do topo só filtra a folha; o valor da obra é o
// mesmo de quando ela é escolhida na própria tela. Quem é vinculado a uma obra
// continua nela, sem seguir o topo.
it('a obra do carimbo filtra a folha sem mudar o valor, e o usuário vinculado fica na própria obra', () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026,9,23,12));
  const employees=[{id:'e1',name:'Pedreiro da Alameda',role:'Pedreiro',dailyRate:100,obra:'o1',active:true},{id:'e2',name:'Servente do Horizonte',role:'Servente',dailyRate:80,obra:'o2',active:true}];
  const data={config:{},employees,obras:[{id:'o1',name:'Alameda'},{id:'o2',name:'Horizonte'}],
    attendance:{e1:{'2026-10-21':{status:'P',obraId:'o1'}},e2:{'2026-10-21':{status:'P',obraId:'o2'},'2026-10-22':{status:'P',obraId:'o2'}}},advances:[],changeLog:[]};
  const montar=user=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);act(()=>root.render(<Folha data={data} currentUser={user} showToast={()=>{}}/>));};
  const desmontar=()=>{act(()=>root.unmount());container.remove();root=null;};
  const filtro=()=>[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='o1')&&[...s.options].some(o=>o.value==='all'));
  const escolher=value=>act(()=>{const s=filtro();s.value=value;s.dispatchEvent(new Event('change',{bubbles:true}));});
  const total=()=>container.querySelector('.payroll-summary-strip__net strong').textContent;

  montar({id:'rh',role:'rh'});
  escolher('o2');
  const totalEscolhido=total();
  expect(workContextObraId()).toBe('o2');
  escolher('all');
  expect(workContextObraId()).toBe('');
  desmontar();

  setWorkContextObra('o2');
  montar({id:'rh',role:'rh'});
  expect(filtro().value).toBe('o2');
  expect(container.textContent).toContain('Servente do Horizonte');
  expect(container.textContent).not.toContain('Pedreiro da Alameda');
  expect(total()).toBe(totalEscolhido);
  desmontar();

  montar({id:'enc',role:'rh',obraId:'o1'});
  expect(filtro().value).toBe('o1');
  expect(workContextObraId()).toBe('o2');
});

it("a conferência e o selo da linha contam os mesmos dias, até hoje, sem mudar o líquido",()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,10,12));
  const data={config:{},employees:[{id:"e",name:"Diarista do meio do ciclo",obra:"a",active:true,dailyRate:100,pixKey:"pix"}],
    obras:[{id:"a",name:"Obra A"}],attendance:{e:{"2026-11-09":{status:"P",obraId:"a"}}},advances:[],changeLog:[]};
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}} currentUser={{id:"u",role:"admin"}}/>));
  const checklist=container.querySelector('[aria-label="Conferência da folha"]').textContent;
  expect(checklist).toContain("2 dias sem registro até hoje");
  expect(checklist).toContain("Dia sem registro não soma valor ao pagamento");
  const selo=container.querySelector(".payroll-person__signals").textContent;
  expect(selo).toContain("2 dias sem registro");
  expect(container.querySelector(".payroll-person__work").textContent).toContain("1 feriado pago");
  // Uma diária e o feriado de 20/11 pago pela obra do último dia trabalhado: os rótulos não mudam o valor.
  expect(container.querySelector(".payroll-summary-strip__net strong").textContent).toMatch(/200,00/);
  // O desconto por atraso fica no fechamento, onde a escolha é registrada, com o alcance dito.
  const fechamento=container.querySelector('[aria-label="Fechamento da quinzena"]');
  expect(fechamento.textContent).toContain("Não descontar atrasos nesta quinzena");
  expect(fechamento.textContent).toContain("todas as obras");
});

it('sem funcionários a folha fica neutra: sem alerta de pronta e sem exportação',()=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={{config:{},employees:[],obras:[{id:'a',name:'Obra A'}],attendance:{},advances:[]}} showToast={vi.fn()} currentUser={{id:'u',role:'admin'}} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Nenhum funcionário com movimento nesta quinzena.');
  expect(container.textContent).not.toContain('Folha pronta para conferência');
  const pdf=[...container.querySelectorAll('button')].find(item=>item.textContent.trim()==='Gerar PDF');
  expect(pdf.disabled||pdf.getAttribute('aria-disabled')==='true').toBe(true);
  for(const nome of ['Enviar por e-mail','Copiar resumo'])expect([...container.querySelectorAll('button')].find(item=>item.textContent.trim()===nome).getAttribute('aria-disabled')).toBe('true');
});

it('cada motivo que impede o fechamento traz ao lado a ação que o resolve',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,10,12));
  const data={config:{},employees:[{id:'e',name:'Diarista sem PIX',obra:'a',active:true,dailyRate:100}],
    obras:[{id:'a',name:'Obra A'}],attendance:{e:{'2026-11-09':{status:'P',obraId:'a'}}},advances:[],changeLog:[]};
  const onTab=vi.fn();
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={vi.fn()} onTab={onTab} currentUser={{id:'u',role:'admin'}} dispatchCommand={vi.fn()}/>));
  const fechamento=container.querySelector('[aria-label="Fechamento da quinzena"]');
  expect(fechamento.textContent).toContain('2 motivos impedem fechar:');
  const botao=nome=>[...fechamento.querySelectorAll('button')].find(item=>item.textContent.trim()===nome);
  act(()=>botao('Preencher PIX').click());
  expect(onTab).toHaveBeenLastCalledWith('equipe');
  act(()=>botao('Revisar ponto').click());
  expect(onTab.mock.calls.at(-1)[0]).toBe('ponto_geral');
});

it('com mais de uma pessoa sem PIX, Equipes abre filtrada; só abrir a Folha não mexe nos filtros de lá',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,10,10,12));
  const pessoa=(id,dailyRate,pixKey)=>({id,name:`Pessoa ${id}`,obra:'a',active:true,dailyRate,pixKey});
  const ponto={'2026-11-06':{status:'P',obraId:'a'},'2026-11-09':{status:'P',obraId:'a'},'2026-11-10':{status:'P',obraId:'a'}};
  const data={config:{},employees:[pessoa('a1',100),pessoa('b2',300),pessoa('c3',200,'pix')],obras:[{id:'a',name:'Obra A'}],
    attendance:{a1:ponto,b2:ponto,c3:ponto},advances:[],changeLog:[]};
  const views=new Map(),onTab=vi.fn(),filtro=chave=>views.get(JSON.stringify(['equipe','',chave]));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{views,scopes:{}}}><Folha data={data} showToast={vi.fn()} onTab={onTab} currentUser={{id:'u',role:'admin'}} dispatchCommand={vi.fn()}/></WorkflowContext.Provider>));
  expect(filtro('pending')).toBe('all');
  const nomes=()=>[...container.querySelectorAll('.payroll-person__name')].map(item=>item.textContent);
  const mostrar=valor=>act(()=>{const campo=[...container.querySelectorAll('select')].find(item=>[...item.options].some(option=>option.value==='pendentes'));campo.value=valor;campo.dispatchEvent(new Event('change',{bubbles:true}));});
  mostrar('liquido');expect(nomes()).toEqual(['Pessoa b2','Pessoa c3','Pessoa a1']);
  mostrar('pendentes');expect(nomes()).toEqual(['Pessoa a1','Pessoa b2']);
  act(()=>[...container.querySelectorAll('button')].find(item=>item.textContent.trim()==='Preencher PIX').click());
  expect(filtro('pending')).toBe('no_pix');expect(filtro('status')).toBe('ativo');
  expect(onTab).toHaveBeenLastCalledWith('equipe');
});

it("diz quem não tem nenhum dia lançado e o detalhe leva ao próximo com pendência",async()=>{
  vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date(2026,10,12,12));
  const pessoa=(id,name)=>({id,name,obra:"a",active:true,dailyRate:100,pixKey:"pix"});
  const completo=Object.fromEntries(["06","09","10","11","12"].map(d=>[`2026-11-${d}`,{status:"P",obraId:"a"}]));
  const data={config:{},employees:[pessoa("e1","Ana Parcial"),pessoa("e2","Bia Completa"),pessoa("e3","Caio Vazio")],obras:[{id:"a",name:"Obra A"}],
    attendance:{e1:{"2026-11-09":{status:"P",obraId:"a"}},e2:completo},advances:[],changeLog:[]};
  container=document.createElement("div");document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}} currentUser={{id:"u",role:"admin"}}/>));
  const linha=nome=>[...container.querySelectorAll(".payroll-person")].find(l=>l.textContent.includes(nome));
  const selo=nome=>linha(nome).querySelector("[data-payroll-no-record]");
  expect(selo("Ana Parcial").textContent).toMatch(/^\d dias sem registro$/);expect(selo("Ana Parcial").dataset.tone).toBe("neutral");
  expect(selo("Bia Completa")).toBeNull();
  expect(selo("Caio Vazio").textContent).toBe("Nenhum dia lançado");expect(selo("Caio Vazio").dataset.tone).toBe("danger");
  await act(async()=>linha("Ana Parcial").querySelector(".payroll-person__trigger").click());
  const proximo=()=>[...container.querySelectorAll("button")].find(b=>b.textContent.startsWith("Próximo com pendência"));
  expect(proximo().textContent).toBe("Próximo com pendência: Caio Vazio");
  await act(async()=>{proximo().click();await new Promise(r=>setTimeout(r,50));});
  expect(linha("Caio Vazio").dataset.expanded).toBe("true");expect(linha("Ana Parcial").dataset.expanded).toBe("false");
  expect(document.activeElement).toBe(linha("Caio Vazio").querySelector(".payroll-person__trigger"));
  expect(proximo()).toBeUndefined();
});

// Crítica de 26/12/2026: "2 feriados pagos" ao lado de líquido R$ 0,00 sem explicação.
it('na linha da pessoa, o feriado pago mostra o valor e, sem valor, diz que falta a diária, sem mudar o líquido', () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026,9,20,12));
  const attendance = {};
  for(const day of [6,7,8,9,13,14,15,16,19,20]) attendance[`2026-10-${day.toString().padStart(2,'0')}`]={status:'P',obraId:'adm'};
  const cenario=dailyRate=>({config:{},employees:[{id:'e',name:'Funcionário global',active:true,obra:'adm',dailyRate}],
    obras:[{id:'adm',name:'Obra por administração'}],attendance:{e:attendance},changeLog:[],advances:[]});
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  const linha=()=>container.querySelector('.payroll-person__work').textContent;
  const total=()=>container.querySelector('.payroll-summary-strip__net strong').textContent;
  act(()=>root.render(<Folha data={cenario(100)} showToast={()=>{}}/>));
  expect(linha()).toMatch(/1 feriado pago \(R\$\s*100,00\)/);
  expect(total()).toMatch(/1\.100,00/);
  act(()=>root.render(<Folha data={cenario(0)} showToast={()=>{}}/>));
  expect(linha()).toContain('1 feriado pago sem valor: diária não informada');
  expect(total()).toMatch(/R\$\s*0,00/);
});

// Regra semanal do feriado (27/12/2026): mesmos cenários e valores do motor e do DRE do servidor.
const montarFolhaDoFeriado=(data,[year,month,day])=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(year,month,day,12));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={data} showToast={()=>{}} currentUser={{id:'u',role:'admin'}}/>));
  return Number(container.querySelector('.payroll-summary-strip__net strong').textContent.replace(/[^0-9,]/g,'').replace(',','.'));
};
it.each(weeklyHolidayCases)('folha, item $item: $name (R$ $total)',({data,total,reason,lostHolidays})=>{
  expect(montarFolhaDoFeriado(data(),[2027,9,20])).toBe(total);
  act(()=>container.querySelector('.payroll-person__trigger').click());
  const regras=[...container.querySelectorAll('.payroll-holiday-rule')];
  const perdidos=regras.filter(item=>item.dataset.tone==='danger');
  expect(perdidos).toHaveLength(reason?(lostHolidays||1):0);
  if(reason==='absence')expect(perdidos[0].textContent).toContain('Perdido por falta sem justificativa em');
  if(reason==='no-worked-day')expect(perdidos[0].textContent).toContain('Perdido: sem dia trabalhado nem ausência justificada na semana de 11/10 a 16/10.');
  if(!reason)expect(regras.at(-1).textContent).toContain('Feriado pago');
});
it.each(previousRuleHolidayCases)('folha: $name dá o mesmo valor de antes, com a regra semanal ligada ou travada',({data,folha})=>{
  try{
    for(const active of [true,false]){
      HOLIDAY_WEEKLY_RULE.active=active;
      expect(montarFolhaDoFeriado(data(),folha.now)).toBe(folha.total);
      act(()=>root.unmount());container.remove();root=null;
    }
  }finally{HOLIDAY_WEEKLY_RULE.active=true;}
});
it('folha: com a trava desligada, o feriado posterior à data de corte continua pago e explica a regra anterior',()=>{
  try{
    HOLIDAY_WEEKLY_RULE.active=false;
    expect(montarFolhaDoFeriado(weeklyHolidayCases[0].data(),[2027,9,20])).toBe(400);
    act(()=>container.querySelector('.payroll-person__trigger').click());
    expect(container.querySelector('.payroll-holiday-rule').textContent).toContain('Sem falta no dia útil anterior (11/10) nem no posterior (13/10).');
  }finally{HOLIDAY_WEEKLY_RULE.active=true;}
});

// Mesmo cenário e valores do motor, do DRE do servidor e da Conciliação.
it('a folha de 21/12/2026 a 05/01/2027 paga R$ 500, com os feriados de 25/12 e de 01/01',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date(2026,11,28,12));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<Folha data={yearTurnFortnightScenario()} showToast={()=>{}} currentUser={{id:'u',role:'admin'}}/>));
  const total=Number(container.querySelector('.payroll-summary-strip__net strong').textContent.replace(/[^0-9,]/g,'').replace(',','.'));
  expect(total).toBe(yearTurnFortnightExpected.fortnight);
  expect(container.querySelector('.payroll-person__work').textContent).toMatch(/2 feriados pagos \(R\$\s*200,00\)/);
});

// Cadastro sem vínculo registrado (29/12/2026): mesmo cenário e valores do motor e do DRE do servidor.
const pessoasDaFolha=()=>[...container.querySelectorAll('.payroll-person__trigger')].map(item=>item.textContent);
it.each([['sem ponto',withoutLinkScenario],['com uma observação no ponto',withoutLinkNoteScenario]])(
  'folha, cadastro copiado sem vínculo %s: paga R$ 1.920 e não lista o copiado',(_,scenario)=>{
  expect(montarFolhaDoFeriado(scenario(),[2026,11,28])).toBe(withoutLinkExpected.fortnight);
  const pessoas=pessoasDaFolha();
  expect(pessoas).toHaveLength(2);
  expect(pessoas.join(' ')).toContain('Ana Ativa');
  expect(pessoas.join(' ')).toContain('Dora Desligada');
  expect(container.textContent).not.toContain('Caio Copiado');
  const trabalho=[...container.querySelectorAll('.payroll-person__work')].map(item=>item.textContent).join(' | ');
  expect(trabalho).toMatch(/2 feriados pagos \(R\$\s*200,00\)/);
  expect(trabalho).toMatch(/1 feriado pago \(R\$\s*120,00\)/);
});
it('folha: depois de Registrar admissão, o copiado volta com os dias a partir da admissão e sem o feriado anterior',()=>{
  expect(montarFolhaDoFeriado(withoutLinkAdmittedScenario(),[2026,11,28])).toBe(withoutLinkExpected.afterAdmission.fortnight);
  expect(pessoasDaFolha()).toHaveLength(3);
  expect(container.textContent).toContain('Caio Copiado');
});
