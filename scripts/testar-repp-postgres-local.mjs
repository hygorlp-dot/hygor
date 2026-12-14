// Sem .env, endpoints de produção, APK, publicação ou instalação de serviço.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'artifacts/repp-tecnico');fs.mkdirSync(output,{recursive:true});
const id=Date.now()+'-'+randomBytes(3).toString('hex'),container='marcell-repp-tecnico-'+id;
// Nome exigido pelo guard de segurança da suíte fiscal; contêiner/porta são exclusivos.
const database='k110_isolado',password=randomBytes(24).toString('hex');
const docker=(...args)=>{
 const r=spawnSync(process.platform==='win32'?'wsl':'docker',process.platform==='win32'?['-d','Ubuntu','--','docker',...args]:args,{encoding:'utf8',windowsHide:true});
 if(r.status!==0)throw new Error('Docker '+args[0]+': '+r.stderr);return r.stdout.trim();
};
let started=false;
try{
 docker('image','inspect','postgres:17-alpine');
 docker('run','--detach','--pull=never','--name',container,'--label','marcell.scope=repp-tecnico-local','--publish','127.0.0.1::5432',
  '--env','POSTGRES_PASSWORD='+password,'--env','POSTGRES_DB='+database,'postgres:17-alpine');started=true;
 let ready=false;
 for(let i=0;i<40;i++){
  try{docker('exec',container,'pg_isready','-U','postgres','-d',database);ready=true;break;}
  catch{await new Promise(r=>setTimeout(r,250));}
 }
 if(!ready)throw new Error('PostgreSQL local indisponível');
 const port=Number(docker('port',container,'5432/tcp').split(':').at(-1));
 if(!Number.isInteger(port)||port<1024)throw new Error('Porta local inválida');
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|COMSPEC|PATHEXT|USERPROFILE|LOCALAPPDATA|APPDATA)$/i.test(k)));
 Object.assign(env,{PONTO_PG_URL:`postgres://postgres:${password}@127.0.0.1:${port}/${database}`,CI:'true',TZ:'America/Bahia'});
 const result=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','server/ponto-eletronico/arp/arp-concorrencia.pg.test.js',
  'server/ponto-eletronico/fiscal/historico-concorrencia.pg.test.js','--maxWorkers=1','--reporter=default','--reporter=json','--outputFile=artifacts/repp-tecnico/postgres.json'],
  {cwd:root,env,windowsHide:true,encoding:'utf8',timeout:180000,maxBuffer:4*1024*1024});
 fs.writeFileSync(path.join(output,'postgres.log'),(result.stdout||'')+(result.stderr||''));
 process.stdout.write((result.stdout||'')+(result.stderr||''));process.exitCode=result.status??1;
 fs.writeFileSync(path.join(output,'postgres-environment.json'),JSON.stringify({container,database,host:'127.0.0.1',port,syntheticOnly:true,productionAccess:false},null,2));
}finally{if(started){docker('stop',container);fs.writeFileSync(path.join(output,'postgres-container.json'),JSON.stringify({container,stopped:true,preserved:true},null,2));}}
