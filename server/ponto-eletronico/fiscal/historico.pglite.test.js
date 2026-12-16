// @vitest-environment node
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { novoPglite, lerMigration, camadaSupabase } from "../banco-pglite.test-helper.js";
import { snapshotFixture, EMPRESA as C, ESTAB as E, DEVICE as D, CPF } from "./fixtures.test-helper.js";
import { capturarSnapshotFiscal } from "./snapshot.js";
import { auditarSnapshot } from "./auditoria.js";
import { criarTratadorPonto } from "../handler.js";
import { verificarHistoricoMisto } from "./historico.js";
import { registroFiscalDoBanco } from "./auditoria.js";
vi.setConfig({ testTimeout: 30000, hookTimeout: 30000 });
let db, fixture;
const ator = { id: "rh", cpf: CPF };
const q = async (sql,p=[]) => (await db.query(sql,p)).rows;
const sync = lista => q("select ponto_fiscal_sincronizar_cadastro($1,$2::jsonb,$3::jsonb)",[C,JSON.stringify(ator),JSON.stringify(lista)]);
const empregado = (extra={}) => ({ id:"sintetico-1",name:"PESSOA SINTETICA",cpf:CPF,obra:"obra-sintetica",...extra });
const admins = () => q("select * from ponto_fiscal_administrativos order by nsr");
const observar = (chave="ajuste-1",dados={antes:"2026-11-06T10:00:00Z",depois:"2026-11-06T10:00:01Z"},tipo=4,empresa=C,estab=E) =>
 q("select * from ponto_fiscal_observar($1,$2,$3,$4::jsonb,$5,$6::jsonb)",[empresa,estab,tipo,JSON.stringify(dados),chave,JSON.stringify(ator)]);
const ponto = e => q("select * from ponto_arp_registrar($1,$2,$3::jsonb,$4::jsonb)",[C,D,JSON.stringify([e]),JSON.stringify({serverTime:"2026-11-04T20:10:00.000Z"})]);
async function snapshot() { return capturarSnapshotFiscal({db:camadaSupabase(db),companyId:C,estabelecimentoId:E}); }
beforeEach(async()=>{
 db=await novoPglite();fixture=await snapshotFixture();
 await q("insert into ponto_estabelecimentos(company_id,id,nome,tipo_inscricao,numero_inscricao,criado_por) values($1,$2,'EMPRESA SINTETICA','cnpj','11222333000181','rh')",[C,E]);
 await q("insert into ponto_estabelecimento_obras(company_id,obra_id,estabelecimento_id,vinculado_por) values($1,'obra-sintetica',$2,'rh')",[C,E]);
 await q("insert into ponto_dispositivos(company_id,id,obra_id,nome,token_hash,criado_por) values($1,$2,'obra-sintetica','APARELHO',$3,'rh')",[C,D,'a'.repeat(64)]);
 await ponto(fixture.eventos[0].payload);
 await db.exec(lerMigration("029_ponto_historico_fiscal.up.sql"));
 await q("select ponto_fiscal_ativar($1,$2::jsonb,'[]'::jsonb)",[C,JSON.stringify(ator)]);
});
afterEach(async()=>{await db?.close();});
describe("historico fiscal automatico: transicao preservada",()=>{
 it("nao reescreve nada na migration; transicao e idempotente e declara lacuna",async()=>{
  const antes=await q("select * from ponto_arp_registros");
  const originais=await q("select * from ponto_eventos");
  await sync([empregado()]);await sync([empregado()]);
  expect(await q("select * from ponto_arp_registros")).toEqual(antes);
  expect(await q("select * from ponto_eventos")).toEqual(originais);
  expect((await admins()).map(x=>[Number(x.nsr),x.tipo,x.dados.observacaoInicial])).toEqual([[2,5,false]]);
  expect((await q("select * from ponto_fiscal_transicoes"))[0]).toMatchObject({ultimo_nsr_anterior:1,lacuna_anterior:true,batidas_anteriores:1});
  const s=await snapshot();expect((await auditarSnapshot(s)).integridadeValida).toBe(true);
  expect((await auditarSnapshot(s)).pendencias.map(p=>p.codigo)).toContain("LACUNA_ADMINISTRATIVA_ANTERIOR");
 });
 it("batidas e administrativos dividem NSR sem mudar cadeia local nem hash antigo",async()=>{
  const antes=await q("select * from ponto_arp_registros");
  await sync([empregado()]);await observar();
  const novo=await ponto(fixture.eventos[1].payload);
  expect(Number(novo[0].nsr)).toBe(4);expect(Number(novo[0].local_sequence)).toBe(2);
  expect((await q("select * from ponto_arp_registros order by nsr"))[0]).toEqual(antes[0]);
  const s=await snapshot();expect((await auditarSnapshot(s)).integridadeValida).toBe(true);
  expect(verificarHistoricoMisto(s.registros,s.historicoFiscal.administrativos,registroFiscalDoBanco,s.eventos,C,E).ultimoNsr).toBe(4);
 });
 it("registra alteracao, exclusao e reinclusao; telefone/salario nao geram evento",async()=>{
  await sync([empregado()]);await sync([empregado({phone:'81999999999',salary:1000})]);
  await sync([empregado({name:'NOME CONFERIDO'})]);await sync([]);await sync([empregado()]);
  expect((await admins()).map(x=>x.dados.operacao)).toEqual(['I','A','E','I']);
  expect(JSON.stringify(await admins())).not.toContain('81999999999');
 });
 it("nao recicla idempotencia com outro conteudo e retry nao consome NSR",async()=>{
  const r=await observar();expect(await observar()).toEqual(r);
  await expect(observar('ajuste-1',{antes:'2026-11-06T10:00:00Z',depois:'2026-11-06T10:00:02Z'})).rejects.toThrow('CHAVE_ADMINISTRATIVA_CONFLITANTE');
  expect((await admins()).length).toBe(1);
 });
 it("falha reverte cadastro e contador na mesma transacao",async()=>{
  await expect(db.transaction(async tx=>{
   await tx.query("select ponto_fiscal_sincronizar_cadastro($1,$2::jsonb,$3::jsonb)",[C,JSON.stringify(ator),JSON.stringify([empregado()])]);
   throw Error('FALHA_SIMULADA');
  })).rejects.toThrow('FALHA_SIMULADA');
  expect(await admins()).toEqual([]);expect((await q("select * from ponto_fiscal_transicoes")).length).toBe(1);
  expect(Number((await q("select ultimo_nsr from ponto_arp_contadores"))[0].ultimo_nsr)).toBe(1);
 });
 it("trigger registra empregador automaticamente, com contexto e sem duplicar no-op",async()=>{
  await q("select set_config('ponto.fiscal_ator',$1,false)",[JSON.stringify({...ator,local:'LOCAL SINTETICO'})]);
  await q("update ponto_estabelecimentos set nome='EMPRESA ALTERADA' where company_id=$1 and id=$2",[C,E]);
  await q("update ponto_estabelecimentos set nome='EMPRESA ALTERADA' where company_id=$1 and id=$2",[C,E]);
  const rows=await admins();expect(rows.length).toBe(1);expect(rows[0].tipo).toBe(2);
  expect(rows[0].dados).toMatchObject({responsavelCpf:CPF,local:'LOCAL SINTETICO',empregador:{nome:'EMPRESA ALTERADA'}});
 });
 it("novo estabelecimento tem marco proprio sem importar lacuna de outro",async()=>{
  const outro='44444444-4444-4444-8444-444444444444';
  await q("insert into ponto_estabelecimentos(company_id,id,nome,criado_por) values($1,$2,'NOVO','rh')",[C,outro]);
  const t=(await q("select * from ponto_fiscal_transicoes where estabelecimento_id=$1",[outro]))[0];
  expect(t.lacuna_anterior).toBe(false);expect(Number(t.ultimo_nsr_anterior)).toBe(0);
  expect((await admins()).map(r=>Number(r.nsr))).toEqual([1]);
 });
 it("vincular outra obra captura automaticamente trabalhadores ja observados",async()=>{
  await sync([empregado({obra:'nova-obra'})]);expect(await admins()).toEqual([]);
  await q("insert into ponto_estabelecimento_obras(company_id,obra_id,estabelecimento_id,vinculado_por) values($1,'nova-obra',$2,'rh')",[C,E]);
  expect((await admins()).map(r=>r.dados.operacao)).toEqual(['I']);
  await q("delete from ponto_estabelecimento_obras where company_id=$1 and obra_id='nova-obra'",[C]);
  expect((await admins()).map(r=>r.dados.operacao)).toEqual(['I','E']);
 });
 it("CPF ausente fica pendente e flag de configuracao nao libera historico",async()=>{
  await q("select ponto_fiscal_sincronizar_cadastro($1,$2::jsonb,$3::jsonb)",[C,JSON.stringify({id:'rh'}),JSON.stringify([empregado()])]);
  const s=await snapshot();s.config={historicoAdministrativoCompleto:true};
  const a=await auditarSnapshot(s);expect(a.integridadeValida).toBe(true);
  expect(a.pendencias.map(p=>p.codigo)).toContain('DADOS_ADMINISTRATIVOS_PENDENTES');
  expect(a.aptoParaGeracao.comprovante).toBe(false);
 });
 it("detecta adulteracao e omissao de administrativo no snapshot",async()=>{
  await sync([empregado()]);const s=await snapshot();
  s.historicoFiscal.administrativos[0].dados.nome='ADULTERADO';
  expect((await auditarSnapshot(s)).integridadeValida).toBe(false);
  s.historicoFiscal.administrativos=[];expect((await auditarSnapshot(s)).integridadeValida).toBe(false);
 });
 it("isola empresa, impede mutacao e acesso anonimo",async()=>{
  await q("select ponto_fiscal_ativar('outra',$1::jsonb,'[]'::jsonb)",[JSON.stringify(ator)]);
  await expect(observar('x',{},6,'outra',E)).rejects.toThrow('ESTABELECIMENTO_INEXISTENTE');
  await sync([empregado()]);
  await expect(q("update ponto_fiscal_administrativos set origem='forjado'")).rejects.toThrow('imut');
  await expect(q("delete from ponto_fiscal_transicoes")).rejects.toThrow('imut');
  for(const table of ['ponto_fiscal_instalacao','ponto_fiscal_ativacoes','ponto_fiscal_transicoes','ponto_fiscal_administrativos','ponto_fiscal_cadastros','ponto_fiscal_cadastros_estabelecimento']) {
   const [acl]=await q("select relrowsecurity rls,has_table_privilege('anon',$1,'SELECT') anon_le,has_table_privilege('authenticated',$1,'SELECT') usuario_le,has_table_privilege('service_role',$1,'INSERT,UPDATE,DELETE') escrita from pg_class where oid=$1::regclass",[table]);
   expect(acl).toEqual({rls:true,anon_le:false,usuario_le:false,escrita:false});
  }
  await q('set role anon');
  await expect(q('select * from ponto_fiscal_administrativos')).rejects.toThrow('permission denied');
  await expect(observar()).rejects.toThrow('permission denied');await q('reset role');
 });
 it("reaplicar migration nao recria transicao nem renumera administrativos",async()=>{
  await sync([empregado()]);const antes=await admins();
  await db.exec(lerMigration('029_ponto_historico_fiscal.up.sql'));expect(await admins()).toEqual(antes);
 });
 it("mudancas observadas de servico sao automaticas e deduplicadas",async()=>{
  const estado = (v,k) => q("select * from ponto_fiscal_disponibilidade($1,$2,$3,$4::jsonb,$5)",[C,E,v,JSON.stringify(ator),k]);
  await estado(true,'s1');await estado(true,'s2');await estado(false,'s3');await estado(false,'s4');await estado(true,'s5');
  expect((await admins()).map(r=>r.dados.evento)).toEqual(['07','08','07']);
  expect((await auditarSnapshot(await snapshot())).integridadeValida).toBe(true);
 });
 it("API usa CPF do usuario autenticado, nao CPF forjado no corpo",async()=>{
  const tratar=criarTratadorPonto({db:camadaSupabase(db),company:C,autenticarUsuario:async()=>({...ator,role:'admin'}),
   lerDados:async()=>({}),lerConfigFiscal:async()=>({localPrestacao:'LOCAL SINTETICO'})});
  const r=await tratar({action:'ponto-estabelecimento-salvar',body:{cpf:'00000000000',estabelecimento:{id:E,nome:'EMPRESA VIA API',tipoInscricao:'cnpj',numeroInscricao:'11222333000181'}}});
  expect(r.status).toBe(200);expect((await admins())[0].dados.responsavelCpf).toBe(CPF);
 });
 it("salvamento ERP e diario fiscal confirmam juntos; conflito e rollback nao geram fatos",async()=>{
  await db.exec("create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by uuid,primary key(company_id,key));");
  await db.exec(lerMigration('20260725_append_only_audit.sql'));
  await q("insert into company_app_data values($1,'core','{}','2026-11-06T00:00:00Z',null)",[C]);
  const salvar = (lista,expected='2026-11-06T00:00:00Z') => q(`select * from ponto_company_save_with_audit($1,'core',$2,'{"employees":[]}',
   'rh','RH','55555555-5555-4555-8555-555555555555','teste','{}','{}',$3::jsonb,$4::jsonb)`,[C,expected,JSON.stringify(ator),JSON.stringify(lista)]);
  await expect(salvar([empregado(),empregado()])).rejects.toThrow('IDENTIFICADOR_EMPREGADO_INVALIDO');
  expect((await q('select value from company_app_data'))[0].value).toEqual({});expect(await admins()).toEqual([]);
  expect((await salvar([empregado()]))[0].applied).toBe(true);
  expect((await salvar([empregado({name:'CONFLITO'})]))[0].applied).toBe(false);
  expect((await admins()).length).toBe(1);expect((await q('select count(*)::int n from audit_events'))[0].n).toBe(1);
 });

 it("instalar em outra empresa nao ativa registros; ativacao explicita preserva o marco",async()=>{
  const empresa='nova-empresa',estab='66666666-6666-4666-8666-666666666666';
  await q("insert into ponto_estabelecimentos(company_id,id,nome,criado_por)values($1,$2,'INSTALADO INATIVO','rh')",[empresa,estab]);
  expect(await q('select * from ponto_fiscal_administrativos where company_id=$1',[empresa])).toEqual([]);
  const ativar=()=>q("select * from ponto_fiscal_ativar($1,$2::jsonb,'[]'::jsonb)",[empresa,JSON.stringify(ator)]);
  const primeiro=await ativar();expect(await ativar()).toEqual(primeiro);
  expect((await q('select lacuna_anterior from ponto_fiscal_transicoes where company_id=$1',[empresa]))[0].lacuna_anterior).toBe(true);
  await q("update ponto_estabelecimentos set nome='ALTERACAO OBSERVADA' where company_id=$1 and id=$2",[empresa,estab]);
  expect((await q('select * from ponto_fiscal_administrativos where company_id=$1',[empresa])).length).toBe(1);
 });

 it("transferencia entre estabelecimentos registra E e I e conserva a batida de origem",async()=>{
  const destino='77777777-7777-4777-8777-777777777777';
  const originais=await q('select * from ponto_eventos');
  await q("insert into ponto_estabelecimentos(company_id,id,nome,criado_por)values($1,$2,'DESTINO','rh')",[C,destino]);
  await q("select ponto_fiscal_vincular_obra($1,'obra-destino',$2,$3::jsonb)",[C,destino,JSON.stringify(ator)]);
  await sync([empregado()]);await sync([empregado({obra:'obra-destino'})]);
  const rows=await admins();
  expect(rows.filter(r=>r.tipo===5&&r.estabelecimento_id===E).map(r=>r.dados.operacao)).toEqual(['I','E']);
  expect(rows.filter(r=>r.tipo===5&&r.estabelecimento_id===destino).map(r=>r.dados.operacao)).toEqual(['I']);
  expect(await q('select * from ponto_eventos')).toEqual(originais);
 });

});
