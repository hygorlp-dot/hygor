// @vitest-environment node
import {afterEach,describe,it,expect} from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {calcularHashLocal,HASH_INICIAL,FORMATO_EVENTO} from '../../src/domains/ponto-eletronico/evento.js';
import {criarHomologacao} from './homologacao-local.mjs';
const temps=[],servers=[];
afterEach(async()=>{for(const s of servers.splice(0))await s.fechar();for(const p of temps.splice(0))fs.rmSync(p,{recursive:true,force:true});});
const criar=async(dir)=>{dir??=fs.mkdtempSync(path.join(os.tmpdir(),'apk20-isolado-'));if(!temps.includes(dir))temps.push(dir);const s=await criarHomologacao({diretorio:dir,ambiente:{}});servers.push(s);return s;};
describe('APK20 backend local persistente e isolado',()=>{
  it('recusa credencial externa antes de criar banco',async()=>{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apk20-negativo-'));temps.push(dir);
    await expect(criarHomologacao({diretorio:dir,ambiente:{SUPABASE_URL:'https://producao.invalid'}})).rejects.toThrow('EXTERNO_RECUSADO');
    expect(fs.readdirSync(dir)).toEqual([]);
  });
  it('confirma isolamento e recusa app de producao ou ambiente omitido',async()=>{
    const s=await criar();expect((await s.tratar({body:{action:'ponto-ambiente',ambienteApp:'homologacao'}})).json).toMatchObject({isolado:true,ambiente:'homologacao',ok:true});
    for(const ambienteApp of ['producao',undefined])expect((await s.tratar({body:{action:'ponto-ambiente',ambienteApp}})).status).toBe(409);
    expect((await s.tratar({body:{action:'ponto-fiscal-automacao',ambienteApp:'homologacao'}})).status).toBe(403);
  },60000);
  it('usa pareamento real e conserva sessao apos reabrir banco',async()=>{
    let s=await criar();const dir=s.diretorio;
    const priv=JSON.parse(fs.readFileSync(path.join(dir,'pareamento-privado.json'),'utf8'));
    const r=await s.tratar({body:{action:'ponto-parear',ambienteApp:'homologacao',codigo:priv.codigo}});
    expect(r.status).toBe(200);expect(r.json.token).toBeTruthy();
    // O aparelho recebe o empregador para o comprovante: nome e CNPJ.
    expect(r.json.estabelecimento).toMatchObject({nome:'EMPREGADOR SINTETICO - ENSAIO LOCAL',tipoInscricao:'cnpj',numeroInscricao:'11222333000181'});
    const id=r.json.dispositivoId;
    const evento={formatVersion:FORMATO_EVENTO,eventId:randomUUID(),deviceId:id,estabelecimentoId:'',localSequence:1,tipoRegistro:'ponto',employeeId:'ensaio-02',cpf:'11144477735',marcadoEm:new Date().toISOString(),horaConfiavel:false,metodo:'encarregado',encarregadoId:'operador-local',localPreviousHash:HASH_INICIAL};
    evento.localHash=await calcularHashLocal(evento,v=>createHash('sha256').update(v).digest('hex'));
    const original=JSON.stringify(evento);
    const enviar=()=>s.tratar({body:{action:'ponto-enviar-marcacoes',ambienteApp:'homologacao',eventos:[evento]},headers:{authorization:`Bearer ${r.json.token}`}});
    expect((await s.tratar({body:{action:'ponto-enviar-marcacoes',ambienteApp:'homologacao',eventos:[evento]}})).status).toBe(401);
    const primeira=await enviar();expect(primeira.json.resultados[0]).toMatchObject({eventId:evento.eventId,status:'registrado',nsr:1});
    await s.fechar();servers.splice(servers.indexOf(s),1);s=await criar(dir);
    const registros=await s.pg.query('select id from public.ponto_dispositivos');expect(registros.rows.map(x=>x.id)).toContain(id);
    expect((await s.tratar({body:{action:'ponto-sincronizar',ambienteApp:'homologacao'},headers:{authorization:`Bearer ${r.json.token}`}})).status).toBe(200);
    const repetida=await enviar();expect(repetida.json.resultados[0]).toMatchObject({eventId:evento.eventId,nsr:1});
    expect(JSON.stringify(evento)).toBe(original);
    expect((await s.pg.query('select count(*)::int as n from public.ponto_eventos')).rows[0].n).toBe(1);
  },60000);
});
