import {describe,it,expect,vi} from 'vitest';
import {observarReconexao} from './reconexao.js';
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
