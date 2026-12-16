// @vitest-environment node
// Ensaio sintético: SQL de ativação é restrito a este banco descartável.
import { expect,it } from 'vitest';
import { criarServidor,criarAparelho } from '../../../apps/ponto-obra/src/logica/cenario.test-helper.js';
import { enviarPendentes,sincronizarCadastro } from '../../../apps/ponto-obra/src/logica/sincronizacao.js';
import { classificarBatidaNoCorte } from '../../../scripts/lib/ativacao-sequencia-local.mjs';
import { executarAtivacaoEnsaioLocal } from '../../../scripts/lib/executar-ativacao-ensaio-local.mjs';

it('corte local conserva filas antigas, recebe tardias na origem e inicia contador comum só para capturas novas',async()=>{
 const s=await criarServidor(),base=JSON.stringify(s.dados);
 const oldA=s.estabelecimentoA,oldB=await s.criarEstabelecimento('ORIGEM B SINTETICA',['obra-b']);
 const a=await criarAparelho(s,{obraId:'obra-a'}),b=await criarAparelho(s,{obraId:'obra-b'});
 for(const ap of [a,b])await sincronizarCadastro({armazem:ap.armazem,api:ap.api,monotonico:ap.monotonico});
 const saved=[];
 const capture=async(ap,stamp)=>{
  const e=await ap.bater({horaCaptura:{marcadoEmMs:Date.parse(stamp),relogioParedeMs:Date.parse(stamp),horaConfiavel:true,relogioAlterado:false,fonteHora:'ENSAIO_LOCAL'},
   ...(ap===b||ap.obraDoEnsaio==='b'?{pessoa:{tipo:'funcionario',id:'e3',cpf:'11144477735'}}:{}),modoCaptura:{versaoCaptura:1,offline:true}});
  saved.push(structuredClone(e));return e;
 };
 const sync=ap=>enviarPendentes({armazem:ap.armazem,api:ap.api});
 await capture(a,'2026-10-01T10:00:00Z');await capture(b,'2026-10-01T10:01:00Z');
 await sync(a);await sync(b);
 const oldRows=[...await s.fiscais(oldA),...await s.fiscais(oldB)];
 const lateA=await capture(a,'2026-10-01T11:00:00Z'),lateB=await capture(b,'2026-10-01T11:01:00Z');
 const r=await s.admin('ponto-estabelecimento-salvar',{estabelecimento:{nome:'DESTINO SINTETICO COMUM',tipoInscricao:'cnpj',numeroInscricao:'11222333000181'}});
 expect(r.status).toBe(200);const target=r.json.estabelecimento.id;
 const p={versao:1,modo:'ensaio_sintetico',origemSha256:'a'.repeat(64),companyId:'arcd',cnpj:'11222333000181',origens:[oldA,oldB],destino:target,corte:'2026-10-01T12:00:00Z',
  inventarioAtualConferido:true,preservarOrigensParaRecebimento:true,topoDestino:{ultimoNsr:0,ultimoHash:'0'.repeat(64)},obras:['obra-a','obra-b'],
  dispositivosEsperados:[{deviceId:a.dispositivoId,estabelecimentoId:oldA},{deviceId:b.dispositivoId,estabelecimentoId:oldB}],inventario:[]};
 for(const [ap,id,e] of [[a,oldA,lateA],[b,oldB,lateB]]){
  const d=(await s.sql('select ultima_sequencia_local,ultimo_hash_local from ponto_dispositivos where id=$1',[ap.dispositivoId]))[0];
  p.inventario.push({deviceId:ap.dispositivoId,estabelecimentoId:id,conferidoNoAparelho:true,conferidoEm:'2026-10-01T11:30:00Z',
   ultimaSequenciaAceita:Number(d.ultima_sequencia_local),hashAceito:d.ultimo_hash_local,ultimaSequenciaLocal:e.localSequence,
   hashLocal:e.localHash,quantidadePendente:1,eventosPendentes:[e],reparearAgora:false});
 }
 const binding=(ap,id)=>({deviceId:ap.dispositivoId,estabelecimentoId:id,companyId:'arcd'});
 expect(classificarBatidaNoCorte(p,lateA,binding(a,oldA)).destino).toBe(oldA);
 // A API atual protege a troca de obra já vinculada. Não contornar isso em produção.
 expect((await s.admin('ponto-estabelecimento-vincular-obra',{obraId:'obra-a',estabelecimentoId:target})).status).toBe(409);
 await expect(executarAtivacaoEnsaioLocal(s.pg,p,p.corte)).rejects.toThrow();
 expect((await s.sql("select to_regclass('ativacao_corte_ensaio') as tabela"))[0].tabela).toBeNull();
 await s.pg.exec("create table marcador_ensaio_ativacao(id integer primary key,finalidade text);insert into marcador_ensaio_ativacao values(1,'SOMENTE_FIXTURES_SINTETICAS')");
 await expect(executarAtivacaoEnsaioLocal(s.pg,p,'2026-10-01T11:59:00Z')).rejects.toThrow('CORTE_NAO_CORRESPONDE');
 const stale=structuredClone(p);
 Object.assign(stale.inventario[0],{ultimaSequenciaAceita:0,hashAceito:'0'.repeat(64),quantidadePendente:2,eventosPendentes:[saved[0],lateA]});
 await expect(executarAtivacaoEnsaioLocal(s.pg,stale,p.corte)).rejects.toThrow('INVENTARIO_FICOU_DESATUALIZADO');
 await expect(executarAtivacaoEnsaioLocal(s.pg,{...p,obras:['obra-a']},p.corte)).rejects.toThrow('OBRAS_DE_CORTE_DIVERGENTES');
 expect((await s.sql('select estabelecimento_id from ponto_estabelecimento_obras where obra_id=$1',['obra-a']))[0].estabelecimento_id).toBe(oldA);
 expect(await executarAtivacaoEnsaioLocal(s.pg,p,p.corte)).toMatchObject({estado:'ativada_somente_em_ensaio',existente:false});
 s.relogioServidor=Date.parse('2026-10-01T13:00:00Z');
 // Reproduz o risco de desativar a origem antes de drenar sua fila.
 await s.sql('update ponto_estabelecimentos set ativo=false where id=$1',[oldA]);
 expect(await sync(a)).toMatchObject({enviadas:0,pendentes:1});
 expect(await a.armazem.eventosPendentes(10)).toEqual([lateA]);
 await s.sql('update ponto_estabelecimentos set ativo=true where id=$1',[oldA]);
 const na=await criarAparelho(s,{obraId:'obra-a'}),nb=await criarAparelho(s,{obraId:'obra-b'});nb.obraDoEnsaio='b';
 for(const ap of [na,nb])await sincronizarCadastro({armazem:ap.armazem,api:ap.api,monotonico:ap.monotonico});
 const currentA=await capture(na,'2026-10-01T13:00:00Z'),currentB=await capture(nb,'2026-10-01T13:01:00Z');
 expect(classificarBatidaNoCorte(p,currentA,binding(na,target)).fluxo).toBe('sequencia_comum_em_ensaio');
 // Tentar entregar a batida antiga com credencial nova não a transplanta.
 await na.api('ponto-enviar-marcacoes',{eventos:[lateA]});
 expect(await s.fiscais(target)).toHaveLength(0);
 await Promise.all([sync(na),sync(nb)]);
 expect((await s.fiscais(target)).map(x=>Number(x.nsr))).toEqual([1,2]);
 s.relogioServidor=Date.parse('2026-10-01T13:05:00Z');
 a.perderResposta=1;
 expect(await sync(a)).toMatchObject({enviadas:0,pendentes:1});
 expect((await s.fiscais(oldA)).map(x=>Number(x.nsr))).toEqual([1,2]);
 expect(await sync(a)).toMatchObject({enviadas:1,pendentes:0});
 expect(await sync(b)).toMatchObject({enviadas:1,pendentes:0});
 for(const id of [oldA,oldB])expect((await s.fiscais(id)).map(x=>Number(x.nsr))).toEqual([1,2]);
 const tardias=await s.sql('select e.event_id,e.estabelecimento_id,e.marcado_em_texto,r.gravado_em_texto from ponto_eventos e join ponto_arp_registros r using(company_id,event_id) where e.event_id=any($1::uuid[])',[[lateA.eventId,lateB.eventId]]);
 expect(tardias.map(x=>x.estabelecimento_id).sort()).toEqual([oldA,oldB].sort());
 for(const e of tardias){expect(Date.parse(e.marcado_em_texto)).toBeLessThan(Date.parse(p.corte));expect(Date.parse(e.gravado_em_texto)).toBeGreaterThan(Date.parse(p.corte));}
 const after=await capture(a,'2026-10-01T14:00:00Z');
 expect(classificarBatidaNoCorte(p,after,binding(a,oldA))).toMatchObject({destino:oldA,requerConferencia:true,aptoParaPdfCanonico:false});
 await sync(a);expect((await s.fiscais(oldA)).map(x=>Number(x.nsr))).toEqual([1,2,3]);
 expect((await s.fiscais(target)).map(x=>Number(x.nsr))).toEqual([1,2]);
 const stable=await s.eventos();
 await Promise.all([sync(a),sync(b),sync(na),sync(nb)]);expect(await s.eventos()).toEqual(stable);
 for(const e of stable)expect(e.payload).toEqual(saved.find(x=>x.eventId===e.event_id));
 for(const row of oldRows)expect([...await s.fiscais(oldA),...await s.fiscais(oldB)]).toContainEqual(row);
 expect(await executarAtivacaoEnsaioLocal(s.pg,p,'2026-10-01T14:00:00Z')).toMatchObject({existente:true});
 expect((await s.fiscais(target)).map(x=>Number(x.nsr))).toEqual([1,2]);
 await expect(executarAtivacaoEnsaioLocal(s.pg,{...p,corte:'2026-10-01T12:01:00Z'},p.corte)).rejects.toThrow('CORTE_DE_ENSAIO_JA_FIXADO');
 await expect(s.sql('delete from ativacao_corte_ensaio')).rejects.toThrow('CORTE_DE_ENSAIO_IMUTAVEL');
 expect(currentA.estabelecimentoId).toBe(target);expect(currentB.estabelecimentoId).toBe(target);expect(JSON.stringify(s.dados)).toBe(base);
},60000);
