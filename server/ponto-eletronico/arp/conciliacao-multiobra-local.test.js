// @vitest-environment node
// Somente coletores simulados e dados sintéticos; não instala/edita APK.
import { expect, it } from 'vitest';
import { criarServidor, criarAparelho } from '../../../apps/ponto-obra/src/logica/cenario.test-helper.js';
import { enviarPendentes } from '../../../apps/ponto-obra/src/logica/sincronizacao.js';

it('duas obras do mesmo CNPJ usam um contador, mantendo as duas cadeias locais dos aparelhos',async()=>{
 const s=await criarServidor(),before=JSON.stringify(s.dados);
 expect((await s.admin('ponto-estabelecimento-salvar',{estabelecimento:{id:s.estabelecimentoA,nome:'EMPRESA SINTETICA MULTIOBRA',tipoInscricao:'cnpj',numeroInscricao:'11222333000181'}})).status).toBe(200);
 const a=await criarAparelho(s,{obraId:'obra-a'}),b=await criarAparelho(s,{obraId:'obra-b'});
 const saved=[];
 for(let i=0;i<2;i++){
  saved.push(await a.bater({modoCaptura:{versaoCaptura:1,offline:true}}));a.passar(60000);
  saved.push(await b.bater({pessoa:{tipo:'funcionario',id:'e3',cpf:'11144477735'},modoCaptura:{versaoCaptura:1,offline:true}}));b.passar(60000);
 }
 const originais=structuredClone(saved);
 await Promise.all([enviarPendentes({armazem:a.armazem,api:a.api}),enviarPendentes({armazem:b.armazem,api:b.api})]);
 const fiscais=await s.fiscais(s.estabelecimentoA);
 expect(fiscais.map(x=>Number(x.nsr))).toEqual([1,2,3,4]);
 for(const device of [a.dispositivoId,b.dispositivoId])expect(fiscais.filter(x=>x.dispositivo_id===device).map(x=>Number(x.local_sequence))).toEqual([1,2]);
 expect((await s.sql('select count(*)::int as n from ponto_arp_contadores')).at(0).n).toBe(1);
 for(const e of await s.eventos())expect(e.payload).toEqual(originais.find(x=>x.eventId===e.event_id));
 const first=await s.eventos();
 await Promise.all([enviarPendentes({armazem:a.armazem,api:a.api}),enviarPendentes({armazem:b.armazem,api:b.api})]);
 expect(await s.eventos()).toEqual(first);expect(saved).toEqual(originais);expect(JSON.stringify(s.dados)).toBe(before);
},60000);
