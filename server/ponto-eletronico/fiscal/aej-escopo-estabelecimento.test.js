// @vitest-environment node
import { expect, it } from 'vitest';
import { snapshotFixture, CPF, opts } from './fixtures.test-helper.js';
import { gerarAejDoSnapshot } from './aej-snapshot.js';
import { prepareAttendanceReview } from '../../attendance-review.js';
import { inspectDay, sourceSignature, recordSignature } from '../../../src/domains/ponto-eletronico/conferencia.js';
async function fixture(){
 const s=await snapshotFixture();s.obras=[{obra_id:'obra-sintetica'}];
 s.config.ptrp=s.config.tratamento.ptrp;delete s.config.tratamento;
 const employee={id:'sintetico-1',cpf:CPF,name:'PESSOA SINTETICA',obra:'obra-sintetica',workSchedules:[{code:'44h-seg-sex',effectiveFrom:'2026-11-01'}]};
 const data={employees:[employee,{id:'outra-pessoa',name:'OUTRO ESTABELECIMENTO',obra:'outra-obra'}],obras:[{id:'obra-sintetica'},{id:'outra-obra'}],attendance:{},payments:[{id:'nao-alterar',amount:100}]};
 const events=s.eventos.map(e=>({eventId:e.event_id,employeeId:e.employee_id,obraId:e.obra_id,marcadoEm:e.marcado_em_texto,tipoRegistro:'ponto',tipoEvento:e.payload.tipoEvento,horaConfiavel:true}));
 const day=inspectDay(events,employee,opts.de);
 const reviewed=prepareAttendanceReview(data,{id:'rh',nome:'RH',role:'rh'},{date:opts.de,employeeId:employee.id,selectedObraId:'obra-sintetica',status:'P',clocks:day.clocks,sourceSignature:sourceSignature(events),scheduleSignature:JSON.stringify(day.schedule),expectedRecord:recordSignature(null)},opts.geradoEm,events);
 expect(reviewed.ok).toBe(true);data.attendance[employee.id]={[opts.de]:reviewed.record};s.dadosPonto=data;
 return {s,data};
}
it.each(['P','M','F','AT'])('AEJ do estabelecimento não é bloqueado pelo registro %s de outra obra explicitamente identificada',async status=>{
 const {s,data}=await fixture();data.attendance['outra-pessoa']={[opts.de]:{status,obraId:'outra-obra'}};
 const original=JSON.stringify(s),out=gerarAejDoSnapshot(s,opts);
 expect(out.validacaoEstrutural.ok).toBe(true);expect(out.bytes.toString('latin1')).not.toContain('OUTRO ESTABELECIMENTO');
 expect(JSON.stringify(s)).toBe(original);
});
it('registro sem obra e sem originais continua pendente, sem atribuição por lotação atual',async()=>{
 const {s,data}=await fixture();data.attendance['outra-pessoa']={[opts.de]:{status:'P'}};
 expect(()=>gerarAejDoSnapshot(s,opts)).toThrow('GRADE_SEM_ORIGINAIS_EXIGE_TRATAMENTO_EXPLICITO');
});
