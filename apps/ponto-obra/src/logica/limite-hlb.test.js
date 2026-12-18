import {describe,it,expect} from 'vitest';
import {novaReferencia,horaDaMarcacao} from '../../../../src/domains/ponto-eletronico/relogio.js';
const agora=Date.parse('2026-11-05T12:00:00Z');
const base={servidorMs:agora,monotonicoEnvioMs:1000,monotonicoRespostaMs:1200,bootId:'b',tempo:{confiavel:true,status:'verificada',source:'host+ntp:a.st1.ntp.br',offsetMs:10,uncertaintyMs:5,lastVerifiedAt:'2026-11-05T11:59:00Z'}};
describe('limite de incerteza da hora recebida',()=>{
 it('considera também a latência de rede na margem de 30 segundos',()=>{
  const ref=novaReferencia({...base,monotonicoRespostaMs:62000});
  expect(ref.fonteConfiavel).toBe(false);
  expect(horaDaMarcacao({referencia:ref,monotonicoMs:63000,bootId:'b',relogioParedeMs:agora})).toMatchObject({horaConfiavel:false});
 });
 it.each(['semIncerteza','semDesvio','latenciaNegativa','verificacaoFutura','desvioComIncerteza'])('não presume evidência completa: %s',change=>{
  const input=structuredClone(base);
  if(change==='semIncerteza')delete input.tempo.uncertaintyMs;
  if(change==='semDesvio')delete input.tempo.offsetMs;
  if(change==='latenciaNegativa')input.monotonicoRespostaMs=900;
  if(change==='verificacaoFutura')input.tempo.lastVerifiedAt='2026-11-06T12:00:00Z';
  if(change==='desvioComIncerteza')input.tempo.offsetMs=29999;
  expect(novaReferencia(input).fonteConfiavel).toBe(false);
 });
 it('conserva referência válida e a compensação de meia latência',()=>{
  const ref=novaReferencia(base);
  expect(ref).toMatchObject({fonteConfiavel:true,servidorMs:agora+100,latenciaMs:200});
 });
});
