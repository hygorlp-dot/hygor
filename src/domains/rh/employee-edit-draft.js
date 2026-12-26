import {digitsOnly,validateCPF} from '../data/brazilian-documents.js';
import {normalizeRemunerationMode} from './remuneration-mode.js';
const text=value=>value==null?'':String(value);
// Aviso no campo, sem bloquear: cadastros antigos podem ter CPF incompleto ou repetido.
export const avisoCPF=(cpf,employees=[],id='')=>{
  const digits=digitsOnly(cpf);
  if(!digits)return '';
  if(!validateCPF(digits))return 'Atenção: CPF incompleto ou com dígito errado. Confira antes de salvar.';
  const outro=employees.find(item=>item.id!==id&&digitsOnly(item.cpf)===digits);
  return outro?`Atenção: este CPF já está no cadastro de ${outro.name}.`:'';
};

export function employeeEditDraft(employee={}){
  const profile=employee.cltPayroll?.profile||{};
  return {...employee,
    remunerationMode:normalizeRemunerationMode(employee.remunerationMode),
    meiMonthlyValue:text(Number(employee.meiMonthlyValue)>0?employee.meiMonthlyValue:''),meiCnpj:employee.meiCnpj||'',
    monthlySalary:text(Number(employee.monthlySalary)>0?employee.monthlySalary:Number(profile.salary)>0?profile.salary:''),
    remunerationEffectiveFrom:employee.remunerationEffectiveFrom||'',
    dailyRate:text(employee.dailyRate),vtDaily:text(employee.vtDaily),vrDaily:text(employee.vrDaily),
    workdayHours:text(employee.workdayHours??8),workStart:employee.workStart||'07:00',
    overtimeAdditionalPercent:text(employee.overtimeAdditionalPercent??50),examExpiresAt:employee.examExpiresAt||'',
    cltPayroll:employee.cltPayroll?structuredClone(employee.cltPayroll):null,
    trainings:structuredClone(employee.trainings||{}),
  };
}
