import {newCltDraft} from '../domains/ponto/clt-payslip.js';

export const cltPayrollExpected={gross:10000,charges:2000,withheld:1500,advance:3000,net:5500,cost:12000};

export function cltPayrollTitleScenario(){
  const competence='2026-07';
  const advance={id:'advance-qa',empId:'employee-qa',date:'2026-07-20',amount:3000,status:'ativo'};
  const draft={...newCltDraft(competence,{salary:10000}),workedDays:22,registration:'QA',cbo:'0000',confirmed:true,
    fiscalMode:'manual',manualInss:900,manualIrrf:600,manualIrrfBase:9000,manualReason:'Apuração controlada de teste.',
    advanceIds:[advance.id],advances:[advance]};
  return {
    config:{companyName:'Empresa de teste',cnpj:'00000000000000',laborCharges:{inssPatronalPercent:20,ratPercent:0,
      terceirosPercent:0,fgtsPercent:0,multaFgtsPercent:0,provisionar13Ferias:false}},
    employees:[{id:advance.empId,name:'Funcionário QA',cpf:'00000000000',obra:'work-qa',startDate:'2026-07-01',endDate:'2026-07-31',
      remunerationMode:'clt',monthlySalary:10000,version:1,cltPayroll:{drafts:{[competence]:draft}}}],
    obras:[{id:'work-qa',name:'Obra QA',contractType:'fixed_labor'}],advances:[advance],
    transacoes:[
      {id:'bank-advance',data:'2026-07-20',valor:-3000,descricao:'Adiantamento QA',status:'pendente'},
      {id:'bank-salary',data:'2026-08-05',valor:-5500,descricao:'Líquido QA',status:'pendente'},
    ],
  };
}

export const cltPayrollTitleArgs={id:'title-qa',employeeId:'employee-qa',competence:'2026-07'};
