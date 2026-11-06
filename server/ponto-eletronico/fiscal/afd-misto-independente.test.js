// @vitest-environment node
import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gerarAfd, validarAfd } from './afd.js';
import { crc16Kermit } from './campos.js';
import { empregador, rep, opts, CPF } from './fixtures.test-helper.js';
const t='2026-11-04T12:00:00Z';
const rows=()=>[
 {tipo:2,nsr:1,empregador,gravadoEm:t,responsavelCpf:CPF,local:'LOCAL SINTETICO'},
 {tipo:7,nsr:2,cpf:CPF,marcadoEm:t,gravadoEm:t,coletor:'01',offline:false},
 {tipo:5,nsr:3,operacao:'I',cpf:CPF,nome:'PESSOA SINTETICA',responsavelCpf:CPF,gravadoEm:t},
 {tipo:6,nsr:4,evento:'08',gravadoEm:t},
 {tipo:4,nsr:5,antes:t,depois:'2026-11-04T12:00:02Z',responsavelCpf:CPF},
 {tipo:7,nsr:6,cpf:CPF,marcadoEm:t,gravadoEm:t,coletor:'01',offline:true},
];
const gen=r=>gerarAfd({empregador,rep,registros:r,...opts});
function python(bytes,context={}){
 const dir=mkdtempSync(join(tmpdir(),'afd-independente-'));
 try{writeFileSync(join(dir,'afd.txt'),bytes);writeFileSync(join(dir,'context.json'),JSON.stringify(context.ancorasPorNsr||{}));
  const r=spawnSync('python',['scripts/verificar-afd-independente.py',join(dir,'afd.txt'),'--hash-anterior',context.hashAnterior||'','--contexto',join(dir,'context.json')],{encoding:'utf8',timeout:10000});
  if(r.error||!r.stdout)throw r.error||Error(r.stderr);return JSON.parse(r.stdout);
 }finally{rmSync(dir,{recursive:true,force:true});}
}
it('AFD misto 2/7/5/6/4/7 concorda com verificador Python independente',()=>{
 const p=gen(rows());expect(validarAfd(p.bytes).ok).toBe(true);const r=python(p.bytes);expect(r).toMatchObject({ok:true,assinaturaVerificada:false,hashes:p.hashes});
 expect(p.hashes[6]).toBe('6b07e2f6659726e1a79310c3fe3d3e1f9d459302b5f61cd10e8ed5b5a5936dcc');
 expect(r.contagens).toEqual({'2':1,'3':0,'4':1,'5':1,'6':1,'7':2});
});
it('ambos detectam adulteracao do SHA, CRC e NSR lexical',()=>{
 const lines=gen(rows()).bytes.toString('latin1').split('\r\n');
 for(const [i,mutate] of [[2,l=>l.slice(0,73)+'0'.repeat(64)],[3,l=>l.slice(0,-4)+'FFFF'],[2,l=>'2e0      '+l.slice(9)]]){
  const a=[...lines];a[i]=mutate(a[i]);const b=Buffer.from(a.join('\r\n'),'latin1');expect(validarAfd(b).ok).toBe(false);expect(python(b).ok).toBe(false);
 }
});
it('filtro com exclusao intermediaria precisa das ancoras externas sem reiniciar hash',()=>{
 const r=rows();r[1].gravadoEm='2026-11-03T12:00:00Z';r[4].depois='2026-11-03T12:00:00Z';
 const p=gen(r);const contexto={hashAnterior:p.hashAnteriorAoPeriodo,ancorasPorNsr:p.ancorasPorNsr};
 expect(validarAfd(p.bytes,contexto).ok).toBe(true);expect(python(p.bytes,contexto).ok).toBe(true);
 expect(validarAfd(p.bytes).ok).toBe(false);expect(python(p.bytes).ok).toBe(false);
 expect(p.hashes[6]).toBe(gerarAfd({empregador,rep,registros:r,...opts,de:'2026-11-03'}).hashes[6]);
});
it('CRC recalculado nao substitui assinatura: ambos deixam CAdES explicitamente nao verificado',()=>{
 const lines=gen(rows()).bytes.toString('latin1').split('\r\n');let l=lines[3].slice(0,47)+'OUTRO NOME'.padEnd(52)+lines[3].slice(99);l=l.slice(0,-4)+crc16Kermit(l.slice(0,-4));lines[3]=l;
 const b=Buffer.from(lines.join('\r\n'),'latin1');expect(validarAfd(b)).toMatchObject({ok:true,assinaturaVerificada:false});expect(python(b)).toMatchObject({ok:true,assinaturaVerificada:false});
});
it('CRC KERMIT corresponde ao vetor conhecido 123456789',()=>expect(crc16Kermit('123456789')).toBe('2189'));
