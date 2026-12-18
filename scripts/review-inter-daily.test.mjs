// @vitest-environment node
import {expect,it} from 'vitest';
import {interDailyRange} from './review-inter-daily.mjs';

it('consulta os dois últimos dias completos pela data de Salvador',()=>{
  expect(interDailyRange({},new Date('2026-12-03T02:30:00Z')))
    .toEqual({start:'2026-11-30',end:'2026-12-01'});
  expect(interDailyRange({},new Date('2026-12-03T11:00:00Z')))
    .toEqual({start:'2026-12-01',end:'2026-12-02'});
});

it('aceita rechecagem explícita e rejeita intervalos inválidos antes da leitura',()=>{
  const now=new Date('2026-12-02T20:00:00Z');
  expect(interDailyRange({start:'2026-12-01',end:'2026-12-02'},now))
    .toEqual({start:'2026-12-01',end:'2026-12-02'});
  for(const range of [
    {start:'2026-12-01'},
    {start:'2026-11-31',end:'2026-12-02'},
    {start:'2026-12-02',end:'2026-12-01'},
    {start:'2026-12-02',end:'2026-12-03'},
    {start:'2026-11-01',end:'2026-12-02'},
  ])expect(()=>interDailyRange(range,now)).toThrow();
});
