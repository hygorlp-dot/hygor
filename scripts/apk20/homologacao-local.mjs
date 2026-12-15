// Ambiente de ensaio fisico, persistente e exclusivamente local. Nao e REP-P liberado.
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import {randomBytes, timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {camadaSupabase,PAPEIS_SUPABASE,lerMigration} from '../../server/ponto-eletronico/banco-pglite.test-helper.js';
import {criarTratadorPonto} from '../../server/ponto-eletronico/handler.js';

export const HOST_USB='homologacao.127.0.0.1.nip.io';
const EMPRESA='homologacao-local-apk20';
const MARKER='MARCELL-APK20-ENSAIO-LOCAL-SEM-VALIDADE-FISCAL';
const RAIZ=fileURLToPath(new URL('../../',import.meta.url));
const igual=(a,b)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const json=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n',{mode:0o600});

export async function criarHomologacao({diretorio,ambiente=process.env}={}) {
  if(!path.isAbsolute(diretorio||'')||path.resolve(diretorio)===path.resolve(RAIZ)||path.resolve(diretorio).startsWith(path.resolve(RAIZ)+path.sep))throw Error('DIRETORIO_PRIVADO_EXTERNO_OBRIGATORIO');
  if(Object.keys(ambiente).some(k=>/^(SUPABASE_|POSTGRES_|DATABASE_URL|PONTO_FISCAL_|PONTO_OPERACAO_)/.test(k)&&ambiente[k]))throw Error('CREDENCIAL_OU_SERVICO_EXTERNO_RECUSADO');
  fs.mkdirSync(diretorio,{recursive:true,mode:0o700});
  const arquivo=path.join(diretorio,'operador.json');
  if(!fs.existsSync(arquivo))json(arquivo,{marker:MARKER,token:randomBytes(32).toString('hex'),pin:String(100000+Math.floor(Math.random()*900000))});
  const operador=JSON.parse(fs.readFileSync(arquivo,'utf8'));
  if(operador.marker!==MARKER||!/^[a-f0-9]{64}$/.test(operador.token)||!/^\d{6}$/.test(operador.pin))throw Error('IDENTIDADE_LOCAL_INVALIDA');
  const pg=new PGlite(path.join(diretorio,'postgres'),{extensions:{pgcrypto}});
  await pg.waitReady;
  const tables=await pg.query("select to_regclass('public.apk20_isolamento') as t");
  if(!tables.rows[0].t){
    const existentes=await pg.query("select tablename from pg_tables where schemaname='public'");
    if(existentes.rows.length){await pg.close();throw Error('BANCO_PREEXISTENTE_SEM_MARCADOR_RECUSADO');}
    await pg.exec('BEGIN');
    try{
      await pg.exec(PAPEIS_SUPABASE);
      for(const m of ['016_create_ponto_eletronico.up.sql','017_ponto_arp_estabelecimento_nsr.up.sql','018_ponto_apropriacoes.up.sql'])await pg.exec(lerMigration(m));
      await pg.exec('create table public.apk20_isolamento(marker text primary key)');
      await pg.query('insert into public.apk20_isolamento values($1)',[MARKER]);
      await pg.exec('COMMIT');
    }catch(e){await pg.exec('ROLLBACK');await pg.close();throw e;}
  }
  if((await pg.query('select marker from public.apk20_isolamento')).rows[0]?.marker!==MARKER){await pg.close();throw Error('MARCADOR_ISOLAMENTO_DIVERGENTE');}
  const dados={obras:[{id:'ensaio-a',name:'ENSAIO LOCAL A - NAO OFICIAL'},{id:'ensaio-b',name:'ENSAIO LOCAL B - NAO OFICIAL'}],
    usuarios:[{id:'operador-local',role:'admin',nome:'OPERADOR DE ENSAIO',active:true,cpf:'52998224725'}],
    employees:[{id:'ensaio-01',name:'ENSAIO LOCAL 01',cpf:'52998224725',obra:'ensaio-a',active:true},
      {id:'ensaio-02',name:'ENSAIO LOCAL 02',cpf:'11144477735',obra:'ensaio-b',active:true}],terceirizados:[]};
  const db=camadaSupabase(pg);
  const pastaFotos=path.join(diretorio,'fotos');fs.mkdirSync(pastaFotos,{mode:0o700,recursive:true});
  const caminhoFoto=c=>{
    if(typeof c!=='string'||!c||c.split(/[\\/]/).some(p=>p==='..')||path.isAbsolute(c))throw Error('CAMINHO_FOTO_INVALIDO');
    const p=path.resolve(pastaFotos,c);if(!p.startsWith(path.resolve(pastaFotos)+path.sep))throw Error('CAMINHO_FOTO_INVALIDO');return p;
  };
  db.storage={from:()=>({
    async upload(c,bytes){const p=caminhoFoto(c);fs.mkdirSync(path.dirname(p),{recursive:true,mode:0o700});try{fs.writeFileSync(p,bytes,{flag:'wx',mode:0o600});return {error:null};}catch(e){return {error:{message:e.code==='EEXIST'?'The resource already exists':'FOTO_LOCAL_INDISPONIVEL'}};}},
    async createSignedUrl(){return {data:null,error:{message:'CONSULTA_DE_FOTOS_NAO_EXPOSTA_NO_ENSAIO'}};},
    async createSignedUrls(cs){return {data:cs.map(p=>({path:p,signedUrl:null,error:'nao exposta'})),error:null};},
  })};
  // A main guarda fotos no OneDrive; no ensaio elas ficam só nesta pasta privada.
  const armazenamentoFotos={
    async salvar(c,bytes){const p=caminhoFoto(c);fs.mkdirSync(path.dirname(p),{recursive:true,mode:0o700});
      try{fs.writeFileSync(p,bytes,{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
      return {caminho:c,provedor:'ensaio-local'};},
    async url(){throw Error('CONSULTA_DE_FOTOS_NAO_EXPOSTA_NO_ENSAIO');},
    async urls(cs){return cs.map(c=>({path:c,signedUrl:null,error:'nao exposta'}));},
  };
  const tratarReal=criarTratadorPonto({db,company:EMPRESA,lerDados:async()=>dados,armazenamentoFotos,
    autenticarUsuario:async b=>igual(b.accessToken,operador.token)?dados.usuarios[0]:null,
    habilitarRelogioAuditavel:false,lerConfigFiscal:async()=>null,lerConfigOperacao:()=>null});
  const admin=(action,body={})=>tratarReal({action,body:{...body,accessToken:operador.token}});
  const ja=(await pg.query('select id from public.ponto_estabelecimentos where company_id=$1',[EMPRESA])).rows;
  let estabelecimento=ja[0]?.id;
  if(!estabelecimento){
    const r=await admin('ponto-estabelecimento-salvar',{estabelecimento:{nome:'EMPREGADOR SINTETICO - ENSAIO LOCAL',tipoInscricao:'cnpj',numeroInscricao:'11222333000181',timezone:'America/Bahia'}});
    if(r.status!==200)throw Error('ESTABELECIMENTO_DE_ENSAIO_NAO_CRIADO');estabelecimento=r.json.estabelecimento.id;
    for(const o of dados.obras){const r=await admin('ponto-estabelecimento-vincular-obra',{obraId:o.id,estabelecimentoId:estabelecimento});if(r.status!==200)throw Error('VINCULO_LOCAL_NAO_CRIADO');}
  }
  await admin('ponto-responsavel-pin',{userId:'operador-local',pin:operador.pin,obras:[]});
  const tratar=async({body={},headers={}})=>{
    if(body.ambienteApp!=='homologacao')return {status:409,json:{ok:false,ambiente:'homologacao',error:'AMBIENTE_DIVERGENTE'}};
    if(body.action==='ponto-ambiente')return {status:200,json:{ok:true,ambiente:'homologacao',isolado:true,marker:MARKER}};
    if(typeof body.action!=='string'||!body.action.startsWith('ponto-')||/fiscal|comprovante|operacao-monitor/.test(body.action))return {status:403,json:{ok:false,error:'OPERACAO_NAO_PERMITIDA_NO_ENSAIO'}};
    const r=await tratarReal({action:body.action,body,headers});return {...r,json:{...r.json,ambiente:'homologacao'}};
  };
  const pareamento=await admin('ponto-codigo-pareamento',{obraId:'ensaio-a',nome:'APK20 LOCAL - NAO OFICIAL'});
  if(pareamento.status!==200)throw Error('CODIGO_LOCAL_INDISPONIVEL');
  json(path.join(diretorio,'pareamento-privado.json'),{...pareamento.json,pin:operador.pin,ambiente:'homologacao',apiUrl:`https://${HOST_USB}/api/data`,aviso:'SOMENTE ENSAIO. Nenhuma credencial de producao.'});
  return {tratar,pg,estabelecimento,admin,fechar:()=>pg.close(),diretorio};
}

export async function iniciar({diretorio,porta=443}={}){
  const s=await criarHomologacao({diretorio});
  const tls={key:fs.readFileSync(path.join(diretorio,'tls-server.key')),cert:fs.readFileSync(path.join(diretorio,'tls-server.pem'))};
  const server=https.createServer(tls,async(req,res)=>{
    const responder=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
    if(req.method!=='POST'||req.url!=='/api/data'||![HOST_USB,`${HOST_USB}:443`].includes(req.headers.host))return responder(404,{error:'ROTA_INVALIDA'});
    try{
      let n=0;const partes=[];for await(const b of req){n+=b.length;if(n>4_000_000)throw Error('REQUISICAO_EXCESSIVA');partes.push(b);}
      const r=await s.tratar({body:JSON.parse(Buffer.concat(partes).toString()),headers:req.headers});responder(r.status,r.json);
    }catch{responder(400,{ok:false,error:'REQUISICAO_LOCAL_INVALIDA'});}
  });
  server.requestTimeout=30000;server.headersTimeout=15000;
  await new Promise((ok,no)=>{server.once('error',no);server.listen(porta,'127.0.0.1',ok);});
  return {...s,server,fechar:async()=>{await new Promise(ok=>server.close(ok));await s.fechar();}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const s=await iniciar({diretorio:process.argv[2]});
  process.stdout.write(JSON.stringify({ambiente:'homologacao',local:true,porta:443,semWhatsApp:true})+'\n');
  const fim=async()=>{await s.fechar();process.exit(0);};process.on('SIGTERM',fim);process.on('SIGINT',fim);
}
