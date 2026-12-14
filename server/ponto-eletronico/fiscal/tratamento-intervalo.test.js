// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { snapshotFixture, CPF, opts, empregador } from './fixtures.test-helper.js';
import { sourceSignature } from '../../../src/domains/ponto-eletronico/conferencia.js';
import { tratamentoDoPontoExistente } from './tratamento.js';
import { gerarAej, validarAej } from './aej.js';
import { prepareAttendanceReview } from '../../attendance-review.js';
import { inspectDay, recordSignature } from '../../../src/domains/ponto-eletronico/conferencia.js';
import { SCHEDULE_44 } from '../../../src/domains/rh/work-schedule.js';

async function fixture(typed = true) {
  const s = await snapshotFixture();
  s.eventos = [s.eventos[0], s.eventos[3]];
  if (!typed) s.eventos.forEach(e => { delete e.payload.tipoEvento; delete e.payload.versaoJornada; });
  const source = s.eventos.map(e => ({ eventId:e.event_id, marcadoEm:e.marcado_em_texto, obraId:e.obra_id, tipoEvento:e.payload.tipoEvento }));
  const record = {
    status:'P', entrada:'07:00', saida:'17:00', intervaloSaida:'', intervaloRetorno:'', workedMinutes:540,
    pontoReview:{ adjusted:false, reviewedBy:'rh-sintetico', reviewedAt:opts.geradoEm,
      eventIds:s.eventos.map(e => e.event_id), sourceSignature:sourceSignature(source),
      scheduledBreak:{ source:'work-schedule', minutes:60 },
      schedule:{ working:true, minutes:540, entrada:'07:00', intervaloSaida:'12:00', intervaloRetorno:'13:00', saida:'17:00' } },
  };
  s.config.ptrp = s.config.tratamento.ptrp;
  const dados = { employees:[{...s.employees[0], cpf:CPF}], attendance:{'sintetico-1':{'2026-11-04':record}}, payments:[{id:'intocavel',value:777}] };
  return {s, dados, record};
}

describe('AEJ: intervalo pré-assinalado já conferido pelo RH', () => {
  it('reaproveita o registro produzido pela conferência real do servidor', async () => {
    const {s,dados} = await fixture();
    const employee=dados.employees[0];
    employee.workSchedules=[{code:SCHEDULE_44,effectiveFrom:'2026-11-01'}];
    const events=s.eventos.map(e => ({eventId:e.event_id,employeeId:e.employee_id,obraId:e.obra_id,tipoRegistro:'ponto',tipoEvento:e.payload.tipoEvento,marcadoEm:e.marcado_em_texto,horaConfiavel:true}));
    const day=inspectDay(events,employee,'2026-11-04');
    dados.obras=[{id:events[0].obraId}]; dados.attendance={};
    const reviewed=prepareAttendanceReview(dados,{id:'rh-sintetico',role:'rh'}, {
      date:'2026-11-04',employeeId:employee.id,sourceSignature:sourceSignature(events),scheduleSignature:JSON.stringify(day.schedule),
      expectedRecord:recordSignature(null),clocks:day.clocks,breakMode:'schedule',selectedObraId:events[0].obraId,status:'P',
    },opts.geradoEm,events);
    expect(reviewed.ok).toBe(true);
    dados.attendance={[employee.id]:{'2026-11-04':reviewed.record}};
    expect(tratamentoDoPontoExistente(s,dados,opts).marcacoes.map(m => m.fonte)).toEqual(['O','P','P','O']);
  });
  it.each([true,false])('preserva as duas originais e identifica somente o intervalo como P (tipadas: %s)', async typed => {
    const {s,dados} = await fixture(typed), before = JSON.stringify({s,dados});
    const tratamento = tratamentoDoPontoExistente(s,dados,opts);
    expect(tratamento.marcacoes.map(m => m.fonte)).toEqual(['O','P','P','O']);
    expect(tratamento.marcacoes.filter(m => m.fonte === 'O').map(m => [m.eventId,m.marcadoEm])).toEqual(s.eventos.map(e => [e.event_id,e.marcado_em_texto]));
    for (const m of tratamento.marcacoes.filter(m => m.fonte === 'P')) {
      expect(m.eventId).toBeUndefined(); expect(m.repId).toBeUndefined();
      expect(m.responsavel).toBe('rh-sintetico'); expect(m.tratadoEm).toBe(opts.geradoEm);
    }
    const out = gerarAej({...tratamento,empregador,...opts,originais:s.eventos.map(e => ({eventId:e.event_id,employeeId:e.employee_id,cpf:e.cpf,marcadoEm:e.marcado_em_texto}))});
    expect(validarAej(out.bytes).ok).toBe(true);
    expect(out.bytes.toString('latin1')).toContain('2026-11-04T12:00:00-0300||S|001|P|');
    expect(JSON.stringify({s,dados})).toBe(before);
  });
  it.each(['semAprovacao','semPreassinalacao','minutosAlterados','totalAlterado','idsAlterados','gradeAlterada','intervaloFora','tipoAmbiguo','novaBatida','intervaloManual','ajuste','limiteIntervalo'])('bloqueia inferência ou conferência inconsistente: %s', async change => {
    const {s,dados,record} = await fixture();
    if(change==='semAprovacao') delete record.pontoReview.reviewedBy;
    if(change==='semPreassinalacao') delete record.pontoReview.scheduledBreak;
    if(change==='minutosAlterados') record.pontoReview.scheduledBreak.minutes=30;
    if(change==='totalAlterado') record.workedMinutes=600;
    if(change==='idsAlterados') record.pontoReview.eventIds=['outro'];
    if(change==='gradeAlterada') record.entrada='07:01';
    if(change==='intervaloFora') record.pontoReview.schedule.intervaloRetorno='18:00';
    if(change==='tipoAmbiguo') s.eventos[1].payload.tipoEvento='entrada';
    if(change==='novaBatida') record.pontoReview.sourceSignature='desatualizada';
    if(change==='intervaloManual') record.intervaloSaida='12:00';
    if(change==='ajuste') record.pontoReview.adjusted=true;
    if(change==='limiteIntervalo') record.pontoReview.schedule.intervaloSaida='07:00';
    expect(() => tratamentoDoPontoExistente(s,dados,opts)).toThrow();
  });
});

it.each([
  ['07:00', '12:00', false], ['13:00', '16:00', false],
  ['07:00', '12:30', true], ['12:30', '16:00', true],
])('verifica meio dia conferido de %s a %s', async (entrada, saida, parcial) => {
  const { s, dados } = await fixture();
  const employee = dados.employees[0];
  employee.workSchedules = [{ code: SCHEDULE_44, effectiveFrom: '2026-11-01' }];
  const date = '2026-11-06';
  const events = s.eventos.map((e, i) => {
    e.marcado_em_texto = date + 'T' + [entrada, saida][i] + ':00-03:00';
    return { eventId: e.event_id, employeeId: employee.id, obraId: e.obra_id, tipoRegistro: 'ponto',
      tipoEvento: e.payload.tipoEvento, marcadoEm: e.marcado_em_texto, horaConfiavel: true };
  });
  dados.obras = [{ id: events[0].obraId }];
  dados.attendance = {};
  const day = inspectDay(events, employee, date);
  const comando = { date, employeeId: employee.id, sourceSignature: sourceSignature(events),
    scheduleSignature: JSON.stringify(day.schedule), expectedRecord: recordSignature(null),
    clocks: day.clocks, breakMode: 'schedule', selectedObraId: events[0].obraId, status: 'M', reason: 'Meio dia conferido' };
  const conferir = extra => prepareAttendanceReview(dados, { id: 'rh-teste', role: 'rh' }, { ...comando, ...extra },
    '2026-11-06T21:00:00Z', events);
  const periodo = { ...opts, de: date, ate: date, geradoEm: '2026-11-06T21:10:00Z' };
  const originais = JSON.stringify(s.eventos);
  if (parcial) {
    expect(conferir({}).ok).toBe(false);
    expect(conferir({breakMode:'semIntervalo',reason:''}).ok).toBe(false);
    expect(conferir({breakMode:'semIntervalo',clocks:{...day.clocks,saida:'16:05'}}).ok).toBe(false);
  }
  for (const modo of parcial ? ['usufruido','semIntervalo'] : ['schedule']) {
    const intervalo = entrada === '07:00' ? ['12:05','12:20'] : ['12:40','12:55'];
    const clocks = modo === 'usufruido' ? {...day.clocks, intervaloSaida:intervalo[0], intervaloRetorno:intervalo[1]} : day.clocks;
    dados.attendance = {};
    const review = conferir({breakMode:modo,clocks});
    expect(review.ok).toBe(true);
    dados.attendance[employee.id] = { [date]: review.record };
    const tratado = tratamentoDoPontoExistente(s, dados, periodo);
    expect(tratado.marcacoes.filter(m=>m.fonte==='O').map(m=>[m.eventId,m.marcadoEm])).toEqual(events.map(e=>[e.eventId,e.marcadoEm]));
    const arquivo = gerarAej({ ...tratado, empregador, ...periodo, originais: events.map(e => ({ ...e, cpf: CPF })) });
    expect(validarAej(arquivo.bytes).ok).toBe(true);
    const linhas = arquivo.bytes.toString('latin1').split('\r\n').filter(l=>l.startsWith('05|')).map(l=>l.split('|'));
    expect(linhas.map(l=>l[6])).toEqual(modo==='usufruido'?['O','I','I','O']:['O','O']);
    if (modo==='usufruido') {
      expect(linhas.slice(1,3).map(l=>[l[2].slice(11,16),l[3],l[8]])).toEqual(intervalo.map(h=>[h,'',comando.reason]));
      expect(review.record.workedMinutes).toBe(entrada==='07:00'?315:195);
    }
    if (parcial && modo==='semIntervalo') expect(review.record.workedMinutes).toBe(entrada==='07:00'?330:210);
    expect(JSON.stringify(s.eventos)).toBe(originais);
  }
});
