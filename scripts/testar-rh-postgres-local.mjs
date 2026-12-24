// Ensaio descartável: nunca lê .env ou aceita conexão fornecida pelo operador.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'artifacts/rh-acceptance');fs.mkdirSync(output,{recursive:true});
const runId=`${Date.now()}-${randomBytes(3).toString('hex')}`;
const container=`marcell-rh-aceite-${runId}`,database=`rh_aceite_${runId.replaceAll('-','_')}`;
const password=randomBytes(24).toString('hex');
const docker=(...args)=>{
 const r=spawnSync(process.platform==='win32'?'wsl':'docker',process.platform==='win32'?['-d','Ubuntu','--','docker',...args]:args,{encoding:'utf8',windowsHide:true});
 if(r.status!==0)throw new Error(`Docker ${args[0]} falhou: ${r.stderr||r.stdout}`);
 return r.stdout.trim();
};
let started=false;
try{
 docker('image','inspect','postgres:17-alpine');
 docker('run','--detach','--pull=never','--name',container,'--label','marcell.scope=rh-acceptance-local',
  '--publish','127.0.0.1::5432','--env',`POSTGRES_PASSWORD=${password}`,'--env',`POSTGRES_DB=${database}`,
  'postgres:17-alpine');started=true;
 const port=Number(docker('port',container,'5432/tcp').split(':').at(-1));
 if(!Number.isInteger(port)||port<1024)throw new Error('Porta local inválida');
 let ready=false;
 for(let i=0;i<40;i++){
  const r=spawnSync(process.platform==='win32'?'wsl':'docker',process.platform==='win32'?['-d','Ubuntu','--','docker','exec',container,'pg_isready','-h','127.0.0.1','-U','postgres','-d',database]:['exec',container,'pg_isready','-h','127.0.0.1','-U','postgres','-d',database],{encoding:'utf8',windowsHide:true});
  if(r.status===0){ready=true;break;}
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 if(!ready)throw new Error('PostgreSQL não iniciou');
 // Não copiar tokens, URLs, certificados ou variáveis operacionais do host.
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|COMSPEC|PATHEXT|USERPROFILE|LOCALAPPDATA|APPDATA|PROGRAMFILES|PROGRAMFILES\(X86\))$/i.test(k)));
 Object.assign(env,{RH_ACCEPTANCE_PG_URL:`postgres://postgres:${password}@127.0.0.1:${port}/${database}`,
  RH_ACCEPTANCE_RUN_ID:runId,COMPANY_ID:`rh-aceite-${runId}`,SUPABASE_URL:'http://127.0.0.1:1',SUPABASE_SERVICE_ROLE_KEY:'local-synthetic-key-not-a-credential',
  POSTGRES_URL_NON_POOLING:`postgres://postgres:${password}@127.0.0.1:${port}/${database}`,FINANCIAL_ENGINE_ENFORCE:'true',CI:'true',TZ:'America/Bahia'});
 fs.writeFileSync(path.join(output,'environment.json'),JSON.stringify({runId,container,database,host:'127.0.0.1',port,productionAccess:false,syntheticOnly:true},null,2));
 const r=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','--config','scripts/rh-acceptance/vitest.config.mjs','--reporter=default','--reporter=json','--outputFile=artifacts/rh-acceptance/tests.json'],{cwd:root,env,encoding:'utf8',windowsHide:true,timeout:240000,maxBuffer:8*1024*1024});
 const log=(r.stdout||'')+(r.stderr||'');fs.writeFileSync(path.join(output,'run.log'),log);process.stdout.write(log);
 process.exitCode=r.status??1;
 if(r.error)process.stderr.write(`${r.error.name}: execução interrompida; consulte o log local.\n`);
 if(r.status===0){
  // Reinício do banco e processo Node novo: a segunda fase não executa seed/migrations.
  docker('restart',container);
  let restored=false;
  for(let i=0;i<40;i++){
   try{docker('exec',container,'pg_isready','-h','127.0.0.1','-U','postgres','-d',database);restored=true;break;}
   catch{await new Promise(resolve=>setTimeout(resolve,250));}
  }
  if(!restored)throw new Error('Banco não retornou após reinício');
  const restoredPort=Number(docker('port',container,'5432/tcp').split(':').at(-1));
  if(!Number.isInteger(restoredPort)||restoredPort<1024)throw new Error('Porta após reinício inválida');
  const restoredUrl=`postgres://postgres:${password}@127.0.0.1:${restoredPort}/${database}`;
  env.RH_ACCEPTANCE_PG_URL=restoredUrl;env.POSTGRES_URL_NON_POOLING=restoredUrl;
  fs.writeFileSync(path.join(output,'restart.json'),JSON.stringify({container,oldPort:port,newPort:restoredPort,newProcess:true,reseed:false},null,2));
  const check=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','--config','scripts/rh-acceptance/vitest.config.mjs','--reporter=default','--reporter=json','--outputFile=artifacts/rh-acceptance/tests-readback.json'],{cwd:root,env:{...env,RH_ACCEPTANCE_PHASE:'readback'},encoding:'utf8',windowsHide:true,timeout:120000,maxBuffer:4*1024*1024});
  const checkLog=(check.stdout||'')+(check.stderr||'');fs.writeFileSync(path.join(output,'readback.log'),checkLog);process.stdout.write(checkLog);
  process.exitCode=check.status??1;
 }
}finally{
 if(started){docker('stop',container);fs.writeFileSync(path.join(output,'container.json'),JSON.stringify({container,stopped:true,preserved:true},null,2));}
}
