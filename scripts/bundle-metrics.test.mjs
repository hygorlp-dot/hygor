// @vitest-environment node
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,basename} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {it,expect} from 'vitest';

it('reprova a medição de um build interrompido sem JavaScript',()=>{
 const directory=mkdtempSync(join(tmpdir(),'mrc-bundle-'));
 try{
  mkdirSync(join(directory,'assets'));
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('./bundle-metrics.mjs',import.meta.url))],{env:{...process.env,BUNDLE_DIST_DIR:directory,BUNDLE_REPORT_PATH:join(directory,'report.json')},encoding:'utf8',windowsHide:true});
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('Build incompleto');
 }finally{
  const target=resolve(directory);
  if(dirname(target)!==resolve(tmpdir())||!basename(target).startsWith('mrc-bundle-'))throw new Error('Diretório temporário fora do escopo do teste.');
  rmSync(target,{recursive:true,force:true});
 }
});

function medirComBundleGrande(extraEnv){
 const directory=mkdtempSync(join(tmpdir(),'mrc-bundle-'));
 try{
  mkdirSync(join(directory,'assets'));
  // Conteúdo aleatório não comprime: 2,5 MB passam de qualquer teto total.
  writeFileSync(join(directory,'assets','app-grande.js'),randomBytes(2.5*1024*1024));
  const env={...process.env,BUNDLE_DIST_DIR:directory,BUNDLE_REPORT_PATH:join(directory,'report.json')};
  delete env.VERCEL_ENV;
  return spawnSync(process.execPath,[fileURLToPath(new URL('./bundle-metrics.mjs',import.meta.url))],{env:{...env,...extraEnv},encoding:'utf8',windowsHide:true});
 }finally{
  const target=resolve(directory);
  if(dirname(target)!==resolve(tmpdir())||!basename(target).startsWith('mrc-bundle-'))throw new Error('Diretório temporário fora do escopo do teste.');
  rmSync(target,{recursive:true,force:true});
 }
}

it('reprova o excesso de orçamento fora da Vercel (CI e local)',()=>{
 const result=medirComBundleGrande({});
 expect(result.status).toBe(1);
 expect(result.stderr).toContain('Orçamento de bundle reprovado');
});

it('reprova o excesso de orçamento no build de produção da Vercel',()=>{
 const result=medirComBundleGrande({VERCEL_ENV:'production'});
 expect(result.status).toBe(1);
 expect(result.stderr).toContain('Orçamento de bundle reprovado');
});

it('só informa o excesso na prévia da Vercel, compilada com sourcemaps',()=>{
 const result=medirComBundleGrande({VERCEL_ENV:'preview'});
 expect(result.status).toBe(0);
 expect(result.stderr).toContain('só informativo');
});
