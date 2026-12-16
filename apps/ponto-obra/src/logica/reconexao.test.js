import {describe,it,expect,vi} from 'vitest';
import {observarReconexao,emHorarioComercial} from './reconexao.js';
describe('verificação periódica só em horário comercial',()=>{
 it('vale de segunda a sexta, das 7h às 18h do aparelho',()=>{
  // 14/12/2026 é segunda; 19 e 20 são sábado e domingo.
  expect(emHorarioComercial(new Date(2026,11,14,7,0))).toBe(true);
  expect(emHorarioComercial(new Date(2026,11,18,17,59))).toBe(true);
  expect(emHorarioComercial(new Date(2026,11,14,6,59))).toBe(false);
  expect(emHorarioComercial(new Date(2026,11,14,18,0))).toBe(false);
  expect(emHorarioComercial(new Date(2026,11,19,10,0))).toBe(false);
  expect(emHorarioComercial(new Date(2026,11,20,10,0))).toBe(false);
 });
});
describe('reconexão sem esperar o timer periódico',()=>{
 it('sincroniza ao retomar conexão e não repete com o mesmo estado',async()=>{
  let change;const sincronizar=vi.fn(),remove=vi.fn();
  const stop=observarReconexao({assinar:fn=>{change=fn;return {remove};},sincronizar});
  change({isConnected:false});await Promise.resolve();expect(sincronizar).not.toHaveBeenCalled();
  change({isConnected:true,isInternetReachable:true});await Promise.resolve();expect(sincronizar).toHaveBeenCalledTimes(1);
  change({isConnected:true,isInternetReachable:true});await Promise.resolve();expect(sincronizar).toHaveBeenCalledTimes(1);
  change({isConnected:false});change({isConnected:true});await Promise.resolve();expect(sincronizar).toHaveBeenCalledTimes(2);
  stop();expect(remove).toHaveBeenCalledOnce();change({isConnected:false});change({isConnected:true});await Promise.resolve();expect(sincronizar).toHaveBeenCalledTimes(2);
 });
 it('conexão sem alcance não é motivo para declarar sincronização bem-sucedida',async()=>{
  let change;const sincronizar=vi.fn();observarReconexao({assinar:fn=>{change=fn;},sincronizar});
  change({isConnected:true,isInternetReachable:false});await Promise.resolve();expect(sincronizar).not.toHaveBeenCalled();
 });
 it('cancela chamada agendada ao desmontar e aceita falha do módulo de rede',async()=>{
  const sincronizar=vi.fn();let change;
  const stop=observarReconexao({assinar:fn=>{change=fn;},sincronizar});change({isConnected:true});stop();await Promise.resolve();expect(sincronizar).not.toHaveBeenCalled();
  expect(()=>observarReconexao({assinar:()=>{throw Error('sem API nativa');},sincronizar})()).not.toThrow();
 });
});
