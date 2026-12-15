// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { novoPglite, lerMigration, camadaSupabase } from "../banco-pglite.test-helper.js";
import { snapshotFixture, EMPRESA as C, ESTAB as E, DEVICE as D, CPF } from "../fiscal/fixtures.test-helper.js";
import { assinarProva, conferirProva, lerConfiguracaoOperacao, tratarOperacaoMonitor } from "./servico.js";
vi.setConfig({testTimeout:30000,hookTimeout:30000});
const ator={id:'monitor-local',cpf:CPF},key='chave-sintetica-sem-uso-externo-123456789';
const cfg={chaveProvas:key,verificarAssinador:true,monitores:[{id:'local',token:'token-sintetico-sem-uso-externo-123456789',responsavel:ator,estabelecimentos:[E]}]};
let pg,fix;
const q=async(s,p=[]) => (await pg.query(s,p)).rows;
const provas=(seq,disponivel=true,extra={})=>({versao:1,companyId:C,monitorId:'local',estabelecimentoId:E,desafio:randomUUID(),sequencia:seq,hostTimeMs:Date.now(),verificadoEm:new Date().toISOString(),componentes:[{nome:'arp',disponivel}],disponivel,...extra});
const registrar=p=>q('select * from ponto_operacao_registrar_prova($1,$2,$3,$4::jsonb,$5,$6::jsonb)',[C,'local',E,JSON.stringify(p),p.desafio,JSON.stringify(ator)]);
const medicao={medicao:{servidor:'a.st1.ntp.br',atrasoNtpMs:20,incertezaMs:30,estrato:1}};
const ajustar=(correcao,pedido=randomUUID(),a=ator,estabs=[E])=>q('select * from ponto_operacao_ajustar_relogio($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb)',[C,pedido,pedido,correcao,Date.parse('2026-11-06T15:00:00Z'),JSON.stringify(medicao),JSON.stringify(a),JSON.stringify(estabs)]);
beforeEach(async()=>{
 pg=await novoPglite();fix=await snapshotFixture();
 await q("insert into ponto_estabelecimentos(company_id,id,nome,tipo_inscricao,numero_inscricao,criado_por) values($1,$2,'SINTETICO','cnpj','11222333000181','rh')",[C,E]);
 await q("insert into ponto_estabelecimento_obras(company_id,obra_id,estabelecimento_id,vinculado_por) values($1,'obra-sintetica',$2,'rh')",[C,E]);
 await q("insert into ponto_dispositivos(company_id,id,obra_id,nome,token_hash,criado_por) values($1,$2,'obra-sintetica','SINTETICO',$3,'rh')",[C,D,'a'.repeat(64)]);
 await q('select * from ponto_arp_registrar($1,$2,$3::jsonb,$4::jsonb)',[C,D,JSON.stringify([fix.eventos[0].payload]),JSON.stringify({serverTime:'2026-11-04T20:10:00Z'})]);
 await pg.exec(lerMigration('027_ponto_historico_fiscal.up.sql'));
 await q("select ponto_fiscal_ativar($1,$2::jsonb,'[]'::jsonb)",[C,JSON.stringify(ator)]);
});
afterEach(async()=>{await pg?.close();});
describe('operacao fiscal com persistencia isolada',()=>{
 it('deduplica disponibilidade e registra falha/retomada mantendo batidas e hashes',async()=>{
  const antes=await q('select * from ponto_arp_registros');
  const p=provas(1);await registrar(p);await registrar(p);await registrar(provas(2));await registrar(provas(3,false));await registrar(provas(4,true));
  expect((await q('select nsr,dados from ponto_fiscal_administrativos order by nsr')).map(r=>[Number(r.nsr),r.dados.evento])).toEqual([[2,'07'],[3,'08'],[4,'07']]);
  expect(await q('select * from ponto_arp_registros')).toEqual(antes);
  expect((await q('select * from ponto_operacao_provas')).length).toBe(4);
 });
 it('recusa prova antiga em ordem, conflito e mutacao da evidencia',async()=>{
  const p=provas(3);await registrar(p);
  await expect(registrar(provas(2))).rejects.toThrow('PROVA_FORA_DE_ORDEM');
  await expect(q('update ponto_operacao_provas set sequencia=8')).rejects.toThrow();
  await expect(q('delete from ponto_operacao_provas')).rejects.toThrow();
  await expect(q('truncate ponto_operacao_provas')).rejects.toThrow();
  await expect(q('select * from ponto_operacao_registrar_prova($1,$2,$3,$4::jsonb,$5,$6::jsonb)',[C,'local',E,JSON.stringify(p),'diferente',JSON.stringify(ator)])).rejects.toThrow('PROVA_CONFLITANTE');
 });
 it('ajusta logicamente uma vez e exige revisao atual no ingresso',async()=>{
  const antes=await q('select * from ponto_arp_registros');const id=randomUUID();await ajustar(2000,id);await ajustar(2000,id);
  expect((await q('select * from ponto_operacao_relogios'))[0]).toMatchObject({correcao_ms:2000,revisao:1});
  expect((await q('select tipo,dados from ponto_fiscal_administrativos'))[0]).toMatchObject({tipo:4,dados:{antes:'2026-11-06T15:00:00.000Z',depois:'2026-11-06T15:00:02.000Z'}});
  const params=[C,D,JSON.stringify([fix.eventos[1].payload])];
  await expect(q('select * from ponto_arp_registrar_operacional($1,$2,$3::jsonb,$4::jsonb)',[...params,JSON.stringify({serverTime:'2026-11-06T15:00:02Z',revisaoRelogio:0})])).rejects.toThrow('REVISAO_RELOGIO_DESATUALIZADA');
  const r=await q('select * from ponto_arp_registrar_operacional($1,$2,$3::jsonb,$4::jsonb)',[...params,JSON.stringify({serverTime:'2026-11-06T15:00:02Z',revisaoRelogio:1})]);
  expect(Number(r[0].nsr)).toBe(3);expect((await q('select * from ponto_arp_registros order by nsr'))[0]).toEqual(antes[0]);
  expect((await q('select fonte from ponto_tempo_verificacoes'))[0].fonte).toBe(`monitor_ntp:${C}`);
 });
 it('guarda medicao sem inventar ajuste abaixo de um segundo e aceita ajuste negativo',async()=>{
  expect((await ajustar(100))[0].dados.aplicado).toBe(false);expect(await q('select * from ponto_fiscal_administrativos')).toHaveLength(0);
  expect((await ajustar(-2000))[0].dados.aplicado).toBe(true);
 });
 it('nao ajusta sem CPF, fora do limite ou sem todos estabelecimentos',async()=>{
  await expect(ajustar(2000,randomUUID(),{id:'sem-cpf'})).rejects.toThrow('AJUSTE_SEM_RESPONSAVEL');
  await expect(ajustar(300001)).rejects.toThrow('FORA_DO_LIMITE');
  await expect(ajustar(2000,randomUUID(),ator,[])).rejects.toThrow('MONITOR_SEM_ESCOPO_GLOBAL');
  expect(await q('select * from ponto_operacao_relogios')).toHaveLength(0);
 });
 it('rollback desfaz ajuste, verificacao, contador e evento administrativo juntos',async()=>{
  await expect(pg.transaction(async tx=>{await tx.query('select * from ponto_operacao_ajustar_relogio($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb)',[C,randomUUID(),'prova',2000,Date.now(),JSON.stringify(medicao),JSON.stringify(ator),JSON.stringify([E])]);throw Error('ROLLBACK_TESTE');})).rejects.toThrow('ROLLBACK_TESTE');
  expect(await q('select * from ponto_operacao_ajustes')).toHaveLength(0);expect(await q('select * from ponto_tempo_verificacoes')).toHaveLength(0);
  expect(Number((await q('select ultimo_nsr from ponto_arp_contadores'))[0].ultimo_nsr)).toBe(1);
 });
 it('sonda assinada separa cofre indisponivel de falha real da ARP, autentica antes de carregar servicos',async()=>{
  const chamar=(body,token=cfg.monitores[0].token,db=camadaSupabase(pg))=>tratarOperacaoMonitor({db,companyId:C,body,headers:{authorization:`Bearer ${token}`},config:cfg,lerServicos:async()=>{throw Error('COFRE_FORA');}});
  const body={operacao:'sondar',estabelecimentoId:E,desafio:randomUUID(),sequencia:1};
  expect((await chamar(body,'errado')).status).toBe(403);
  let r=await chamar(body);let p=conferirProva(r.json.prova,key,{companyId:C,monitorId:'local',estabelecimentoId:E,agoraMs:Date.now()});
  expect(p.disponivel).toBe(true);expect(p.componentes[1].disponivel).toBe(false);
  r=await chamar(body,cfg.monitores[0].token,{from(){throw Error('BANCO_FORA');}});
  p=conferirProva(r.json.prova,key,{companyId:C,monitorId:'local',estabelecimentoId:E,agoraMs:Date.now()});expect(p.disponivel).toBe(false);
  const saved=await chamar({operacao:'registrar',estabelecimentoId:E,prova:r.json.prova});expect(saved.status).toBe(200);
 });
 it('prova alterada, expirada e de outro estabelecimento nao consome NSR',async()=>{
  for(const p of [provas(1,true,{estabelecimentoId:randomUUID()}),provas(1,true,{verificadoEm:'2020-01-01T00:00:00Z'})]){
   const r=await tratarOperacaoMonitor({db:camadaSupabase(pg),companyId:C,body:{operacao:'registrar',estabelecimentoId:E,prova:assinarProva(p,key)},headers:{authorization:`Bearer ${cfg.monitores[0].token}`},config:cfg});expect(r.status).toBe(422);
  }
  const p=assinarProva(provas(1),key);p.dados+='x';expect(()=>conferirProva(p,key,{companyId:C,monitorId:'local',estabelecimentoId:E,agoraMs:Date.now()})).toThrow();
  expect(await q('select * from ponto_fiscal_administrativos')).toHaveLength(0);
 });
 it('monitor Python atravessa HTTP real e persiste falha e retorno no banco isolado',async()=>{
  let sondas=0;const db=camadaSupabase(pg);
  const server=createServer(async(req,res)=>{try{
   const chunks=[];for await(const c of req)chunks.push(c);const body=JSON.parse(Buffer.concat(chunks));
   const banco=body.operacao==='sondar'&&++sondas===2?{...db,from(){throw Error('FALHA_SINTETICA');}}:db;
   const r=await tratarOperacaoMonitor({db:banco,companyId:C,body,headers:req.headers,config:cfg,servicos:{recibos:async()=>({emissao:{},envios:{}})}});
   res.writeHead(r.status,{'Content-Type':'application/json'});res.end(JSON.stringify(r.json));
  }catch{res.writeHead(500);res.end('{}');}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const dir=await mkdtemp(join(tmpdir(),'ponto-monitor-'));
  try{
   const code=`import sys
sys.path.insert(0,'scripts/ponto-monitor')
from monitor import FilaMonitor,Monitor,requisitar
for _ in range(3):
 f=FilaMonitor(sys.argv[2]);m=Monitor(f,lambda b:requisitar(sys.argv[1],sys.argv[3],b),[sys.argv[4]])
 m.rodada();assert not f.pendentes(sys.argv[4]);f.close()
`;
   await promisify(execFile)('python',['-c',code,`http://127.0.0.1:${server.address().port}/api/data`,join(dir,'fila.sqlite3'),cfg.monitores[0].token,E],{cwd:process.cwd(),timeout:20000});
   expect((await q('select dados from ponto_fiscal_administrativos order by nsr')).map(r=>r.dados.evento)).toEqual(['07','08','07']);
   expect(await q('select * from ponto_arp_registros')).toHaveLength(1);
  }finally{await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});}
 });
 it('tabelas com RLS e sem escrita direta ou execucao publica',async()=>{
  const rows=await q("select relname,relrowsecurity,has_table_privilege('authenticated',oid,'SELECT') as acesso,has_table_privilege('service_role',oid,'INSERT') as escrita from pg_class where relname like 'ponto_operacao_%'");
  expect(rows.filter(r=>!r.relname.endsWith('_pkey')&&!r.relname.endsWith('_key')).every(r=>r.relrowsecurity&&!r.acesso&&!r.escrita)).toBe(true);
 });
});
it('configuracao recusa sobreposicao e CPF invalido',()=>{
 expect(lerConfiguracaoOperacao({})).toBeNull();
 expect(()=>lerConfiguracaoOperacao({PONTO_OPERACAO_CONFIG_JSON:JSON.stringify({...cfg,monitores:[...cfg.monitores,...cfg.monitores]})})).toThrow('SOBREPOSTO');
 expect(()=>lerConfiguracaoOperacao({PONTO_OPERACAO_CONFIG_JSON:JSON.stringify({...cfg,monitores:[{...cfg.monitores[0],responsavel:{id:'x',cpf:'11111111111'}}]})})).toThrow('MONITOR_INVALIDO');
});
