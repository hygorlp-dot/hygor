import {describe,it,expect} from 'vitest';
import {employeeDirectoryRow,buildEmployeeDirectory} from './employee-directory.js';

const works=[{id:'a',name:'Obra Alfa'},{id:'b',name:'Obra Beta'}];
const base={id:'qa',name:'Pessoa de teste',role:'Pedreiro',obra:'a',startDate:'2026-01-01',active:true,remunerationMode:'daily',dailyRate:160};
const options={asOf:'2026-12-02',canReadPay:true};

describe('consulta operacional de Equipes',()=>{
 it('apresenta a base correta de diária, CLT e MEI sem estimar valores',()=>{
  expect(employeeDirectoryRow(base,works,options)).toMatchObject({mode:'daily',amount:160,unit:'dia'});
  expect(employeeDirectoryRow({...base,remunerationMode:'clt',monthlySalary:4200,dailyRate:0},works,options)).toMatchObject({mode:'clt',amount:4200,unit:'mês'});
  expect(employeeDirectoryRow({...base,remunerationMode:'mei',meiMonthlyValue:5800,dailyRate:0},works,options)).toMatchObject({mode:'mei',amount:5800,unit:'mês'});
 });
 it('reaproveita a base salarial do cadastro CLT e explicita dados inválidos',()=>{
  expect(employeeDirectoryRow({...base,remunerationMode:'clt',monthlySalary:'',cltPayroll:{profile:{salary:3600}}},works,options).amount).toBe(3600);
  for(const dailyRate of [undefined,'',0,-1,'invalid',Infinity])expect(employeeDirectoryRow({...base,dailyRate},works,options).amount).toBeNull();
 });
 it('respeita a vigência do regime existente e não altera histórico ou remuneração',()=>{
  const employee={...base,remunerationMode:'clt',monthlySalary:4200,remunerationEffectiveFrom:'2027-01-01'};
  const before=structuredClone(employee);
  expect(employeeDirectoryRow(employee,works,options).mode).toBe('daily');
  expect(employeeDirectoryRow(employee,works,{...options,asOf:'2027-01-01'}).mode).toBe('clt');
  expect(employee).toEqual(before);
 });
 it('preserva a obra real de engenheiros enquanto mantém o agrupamento administrativo',()=>{
  expect(employeeDirectoryRow({...base,role:'Engenheiro civil'},works,options)).toMatchObject({area:'central',workLabel:'Obra Alfa',unassigned:false});
  expect(employeeDirectoryRow({...base,obra:'',workArea:'administrativo'},works,options)).toMatchObject({workLabel:'Administração Central',unassigned:false});
 });
 it('não transforma ausência de validades em documentação completa',()=>{
  expect(employeeDirectoryRow(base,works,options).documentation).toEqual({expired:[],expiring:[],recorded:0});
  expect(employeeDirectoryRow({...base,examExpiresAt:'2026-11-01'},works,options).documentation.expired).toHaveLength(1);
 });
 it('restringe remuneração e a pendência financeira aos perfis autorizados',()=>{
  const row=employeeDirectoryRow({...base,dailyRate:undefined},works,{...options,canReadPay:false});
  expect(row.amount).toBeNull();expect(row.incomplete).not.toContain('Remuneração não informada');
 });
 it('mantém contadores no recorte de busca/lotação e aplica situação só à lista',()=>{
  const data={obras:works,employees:[base,{...base,id:'scheduled',name:'Pessoa saída',endDate:'2026-12-20'},{...base,id:'other',obra:'b'}]};
  const result=buildEmployeeDirectory(data,{...options,work:'a',status:'ativo'});
  expect(result.total).toBe(2);expect(result.counts).toMatchObject({ativo:1,desligamento_agendado:1});expect(result.rows.map(row=>row.employee.id)).toEqual(['qa']);
 });
 it('pesquisa sem acento e não soma lotação administrativa à falta de obra',()=>{
  const data={obras:works,employees:[{...base,id:'missing',name:'Márcia QA',obra:''},{...base,id:'admin',name:'Marcia administrativa',obra:'',workArea:'administrativo'}]};
  const result=buildEmployeeDirectory(data,{...options,search:'marcia',pending:'unassigned'});
  expect(result.unassigned).toBe(1);expect(result.rows.map(row=>row.employee.id)).toEqual(['missing']);
 });
});

// Atalho de Indicadores (crítica de 25/12/2026): ativos sem nenhuma validade de ASO ou NR cadastrada.
it('o filtro Sem validade cadastrada mostra só quem não tem nenhuma data de ASO ou NR',()=>{
  const data={obras:[],employees:[
    {id:'a',name:'Sem data',active:true},
    {id:'b',name:'Com ASO',active:true,examExpiresAt:'2030-01-01'},
  ]};
  const result=buildEmployeeDirectory(data,{asOf:'2026-12-25',pending:'no_dates'});
  expect(result.rows.map(row=>row.employee.id)).toEqual(['a']);
});
