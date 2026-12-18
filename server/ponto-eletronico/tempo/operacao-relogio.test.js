// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { criarFonteHora } from './fonte-hora.js';
import { calcularAjusteMonitor } from '../operacao/servico.js';
import { montarPedidoNtp } from './ntp.js';
const T=Date.parse('2026-11-06T15:00:00Z');
const medida=()=>({ok:true,servidor:'a.st1.ntp.br',verificadoEm:new Date(T).toISOString(),offsetMs:2000,incertezaMs:20});
describe('relogio logico auditavel',()=>{
 it('aplica correcao apenas na evidencia e compara desvio efetivo',async()=>{
  const f=criarFonteHora({relogioHost:()=>T,ultimaVerificacao:async()=>medida(),lerAjuste:async()=>({correcao_ms:2000,revisao:3})});
  expect(await f.evidencia()).toMatchObject({serverTimeMs:T+2000,hostTimeMs:T,offsetMs:0,revisaoRelogio:3,confiavel:true});expect(f.agoraMs()).toBe(T);
 });
 it('rele estado sem cache e renova medicao quando host volta no tempo',async()=>{
  let t=T,rev=0;const ler=vi.fn(async()=>({...medida(),verificadoEm:new Date(t).toISOString()}));
  const f=criarFonteHora({relogioHost:()=>t,ultimaVerificacao:ler,lerAjuste:async()=>({correcao_ms:0,revisao:rev})});
  await f.evidencia();rev=1;t-=100;expect((await f.evidencia()).revisaoRelogio).toBe(1);expect(ler).toHaveBeenCalledTimes(2);
 });
 it.each([null,{correcao_ms:NaN,revisao:1},{correcao_ms:400000,revisao:1},{correcao_ms:0,revisao:-1}])('estado ausente ou invalido nunca cria hora falsa: %s',async state=>{
  const f=criarFonteHora({relogioHost:()=>T,ultimaVerificacao:async()=>medida(),lerAjuste:async()=>state});
  const e=await f.evidencia();expect(Number.isFinite(e.serverTimeMs)).toBe(true);
  if(state!==null)expect(e).toMatchObject({status:'relogio_estado_indisponivel',confiavel:false});
 });
 it('falha do banco nao fornece revisao para a escrita operacional',async()=>{
  const f=criarFonteHora({relogioHost:()=>T,lerAjuste:async()=>{throw Error('FORA');}});
  expect(await f.evidencia()).toMatchObject({status:'relogio_estado_indisponivel',confiavel:false});expect((await f.evidencia()).revisaoRelogio).toBeUndefined();
 });
});
function amostra(){
 const b=Buffer.alloc(48);b[0]=36;b[1]=1;montarPedidoNtp(T).copy(b,24,40,48);
 montarPedidoNtp(T+10).copy(b,32,40,48);montarPedidoNtp(T+11).copy(b,40,40,48);
 return {servidor:'a.st1.ntp.br',t0Ms:T,t3Ms:T+21,respostaBase64:b.toString('base64'),idaMs:T+30,voltaMs:T+50,duracaoMonotonicaMs:20,duracaoNtpMonotonicaMs:21,duracaoEntreNtpESondaMs:9};
}
describe('amostra NTP do monitor independente',()=>{
 it('calcula diferenca entre host do REP e HLB sem usar hora do celular',()=>expect(calcularAjusteMonitor({hostTimeMs:T-1960},amostra())).toMatchObject({correcaoMs:2000,estrato:1}));
 it.each([{servidor:'example.invalid'},{duracaoEntreNtpESondaMs:10000},{duracaoMonotonicaMs:9999},{duracaoNtpMonotonicaMs:9999},{t3Ms:T+6000},{respostaBase64:''}])('rejeita amostra adulterada ou instavel: %s',extra=>expect(()=>calcularAjusteMonitor({hostTimeMs:T},{...amostra(),...extra})).toThrow());
 it('nao aplica correcao maior que cinco minutos',()=>expect(()=>calcularAjusteMonitor({hostTimeMs:T-500000},amostra())).toThrow('FORA_DO_LIMITE'));
});
