// Projeção offline de SELECTs. Topo recebido não é fila conferida no aparelho.
import { createHash } from 'node:crypto';
const H='0'.repeat(64),hash=v=>createHash('sha256').update(v).digest('hex');
const number=v=>v===null||v===undefined?null:Number(v);
export function prepararCorteDeInventario(leitura,contexto){
 if(!Array.isArray(leitura?.aparelhos)||!Array.isArray(leitura?.estabelecimentos)||!Array.isArray(leitura?.topos)||!Number.isFinite(Date.parse(leitura?.consultadoEm)))throw Error('LEITURA_DE_INVENTARIO_INVALIDA');
 if(!contexto?.companyId||!contexto?.destinoLocal||!Array.isArray(contexto?.origens)||!Array.isArray(contexto?.obras)||!/^[a-f0-9]{64}$/.test(contexto?.origemSha256||''))throw Error('CONTEXTO_LOCAL_INVALIDO');
 const company=contexto.companyId,cnpj=contexto.cnpj;
 const matches=leitura.estabelecimentos.filter(e=>e.company_id===company&&e.tipo_inscricao==='cnpj'&&e.numero_inscricao===cnpj);
 if(matches.length>1)throw Error('MAIS_DE_UM_ESTABELECIMENTO_MARCELL_REQUER_CONCILIACAO');
 const target=matches[0]?.id||contexto.destinoLocal;
 const tip=leitura.topos.find(t=>t.company_id===company&&t.estabelecimento_id===target);
 const relevant=leitura.aparelhos.filter(d=>d.company_id===company&&(contexto.origens.includes(d.estabelecimento_id)||contexto.obras.includes(d.obra_id)));
 const summary=d=>({deviceId:d.id,nome:d.nome,obraId:d.obra_id,estabelecimentoId:d.estabelecimento_id,status:d.status,
  versaoDeclarada:d.app_versao,marca:d.marca,modelo:d.modelo,androidDeclarado:d.android,ultimoContatoEm:d.ultimo_contato_em,
  ultimaSequenciaAceita:number(d.ultima_sequencia_local),eventosRecebidos:number(d.eventos_recebidos),
  filaLocal:{quantidade:null,estado:'nao_conferida'},
  topoFormato2Coerente:number(d.eventos_recebidos)>0
   ?number(d.ultima_sequencia_local)===number(d.maior_sequencia_local_recebida)&&d.ultimo_hash_local===d.hash_ultimo_evento_recebido
   :number(d.ultima_sequencia_local)===0&&d.ultimo_hash_local===H});
 const planos=relevant.map(d=>({deviceId:d.id,estabelecimentoId:d.estabelecimento_id,obraId:d.obra_id,statusNoServidor:d.status,
  conferidoNoServidorEm:leitura.consultadoEm,ultimaSequenciaAceita:number(d.ultima_sequencia_local),hashAceito:d.ultimo_hash_local,
  conferidoNoAparelho:false,conferidoEm:null,ultimaSequenciaLocal:null,hashLocal:null,quantidadePendente:null,eventosPendentes:null,
  reparearAgora:false,vinculoOriginalConferido:false}));
 const plan={versao:1,modo:'preparacao_local',companyId:company,cnpj,origemSha256:contexto.origemSha256,
  inventarioAtualSha256:hash(JSON.stringify(leitura)),destino:target,origens:[...contexto.origens],corte:null,
  inventarioServidorConferido:true,inventarioAtualConferido:false,destinoPresenteNoServidor:matches.length===1,
  historicoAdministrativoInstalado:leitura.tabelaAdministrativaFiscalInstalada===true,
  topoDestino:{ultimoNsr:matches.length===1&&tip?.ultimo_nsr!=null?number(tip.ultimo_nsr):null,
   ultimoHash:matches.length===1&&tip?.ultimo_hash_fiscal?tip.ultimo_hash_fiscal:null,
   estado:matches.length===0?'destino_nao_instalado':tip?.ultimo_nsr==null?'contador_nao_encontrado':'topo_recebido_consultado'},
  preservarOrigensParaRecebimento:true,obras:[...contexto.obras],
  dispositivosEsperados:planos.map(d=>({deviceId:d.deviceId,estabelecimentoId:d.estabelecimentoId})),inventario:planos,
  cortePreparado:{estado:'condicionado_a_conferencia_das_filas_e_do_destino',referenciaServidorEm:leitura.consultadoEm,
   instanteEfetivo:null,fixarNaTransacaoEfetiva:true,revalidarCabecas:true,naoUsarHorarioDaConsultaComoCorte:true,proibirRetroacao:true},
  conferenciaDoUsuario:{data:'2026-11-10',resposta:'não conferido',filasReaisConfirmadas:0}};
 return {plano:plan,resumo:{consultadoEm:leitura.consultadoEm,cadastrosTotais:leitura.aparelhos.length,
  ativos:leitura.aparelhos.filter(d=>d.status==='ativo').length,revogados:leitura.aparelhos.filter(d=>d.status==='revogado').length,
  noRecorte:relevant.map(summary),foraDoRecorte:leitura.aparelhos.filter(d=>!relevant.includes(d)).map(summary),
  destinoMarcellInstalado:matches.length===1,toposDasOrigens:leitura.topos.filter(t=>contexto.origens.includes(t.estabelecimento_id)).map(t=>({
   estabelecimentoId:t.estabelecimento_id,ultimoNsr:number(t.ultimo_nsr),registrosRecebidos:number(t.registros_fiscais),
   hashFiscal:t.ultimo_hash_fiscal,coerenciaTopo:t.ultimo_hash_fiscal===t.hash_ultimo_registro_recebido&&number(t.ultimo_nsr)===number(t.maior_nsr_recebido)})),
  filasReaisConhecidas:false,instanteDeCorteDefinido:false}};
}
