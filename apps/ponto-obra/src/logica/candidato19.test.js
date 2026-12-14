// @vitest-environment node
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {describe,it,expect} from 'vitest';
import {formatarHora} from './apresentacao.js';
const require=createRequire(import.meta.url);
const configure=require('../../app.config.js');
const base=require('../../app.json').expo;

describe('candidato 19 isolado do APK18',()=>{
 it('possui pacote distinto e versão explícita sem alterar a configuração do APK18',()=>{
  const keys=['PONTO_AMBIENTE','PONTO_PRODUCAO_PILOTO_VARIANT','PONTO_VERSION_CODE','PONTO_API_URL'];
  const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  try {
   Object.assign(process.env,{PONTO_AMBIENTE:'producao',PONTO_PRODUCAO_PILOTO_VARIANT:'repp19',PONTO_VERSION_CODE:'19',PONTO_API_URL:'https://marcellapp.vercel.app/api/data'});
   const candidate=configure({config:base});
   expect(candidate.android.package).toBe('br.com.arcd.pontoobra.piloto.repp19');
   expect(candidate.android.versionCode).toBe(19); expect(candidate.version).toBe('1.1.4');
   expect(candidate.name).toContain('Candidato');
   process.env.PONTO_PRODUCAO_PILOTO_VARIANT='h204fix';process.env.PONTO_VERSION_CODE='18';
   expect(configure({config:base})).toMatchObject({version:'1.1.3',android:{package:'br.com.arcd.pontoobra.piloto.h204fix',versionCode:18}});
  } finally {for(const k of keys){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
 });
 it('o mostrador inclui segundos, atualizados a cada segundo',()=>{
  expect(formatarHora(Date.parse('2026-11-05T10:42:37Z'),'America/Recife',{segundos:true})).toBe('07:42:37');
  const tela=readFileSync(new URL('../telas/TelaPonto.js',import.meta.url),'utf8');
  expect(tela).toContain('const RELOGIO_TELA_MS = 1_000');
  expect(tela).toContain('formatarHora(agora.marcadoEmMs, fuso, { segundos: true })');
 });
 it('o fluxo real de gravação fornece evidência de captura e congela o instante antes de foto/rede',()=>{
  const app=readFileSync(new URL('../../App.js',import.meta.url),'utf8');
  const body=app.slice(app.indexOf('const registrar = useCallback'));
  expect(body.indexOf('const horaCaptura = relogio.agora()')).toBeLessThan(body.indexOf('await prepararFotoDaBatida'));
  expect(body).toContain('await verificarModoCaptura({ api, dispositivoId: sessao.dispositivoId');
  expect(body).toContain('horaCaptura, modoCaptura');
 });
});
