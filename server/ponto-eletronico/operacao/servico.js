import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { cpfValido } from "../../../src/domains/ponto-eletronico/estabelecimento.js";
import { lerRespostaNtp, SERVIDORES_HLB } from "../tempo/ntp.js";
const uuid = v => typeof v === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const sha = v => createHash("sha256").update(v).digest("hex");
const igual = (a,b) => { const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y); };
const recusar = () => ({ status:403,json:{ error:"Monitor ou prova operacional nao autorizado." } });
export function lerConfiguracaoOperacao(env=process.env) {
  if (!env.PONTO_OPERACAO_CONFIG_JSON) return null;
  const c=JSON.parse(env.PONTO_OPERACAO_CONFIG_JSON);
  if (!c || !Array.isArray(c.monitores) || c.monitores.length===0 || typeof c.chaveProvas!=="string" || c.chaveProvas.length<32) throw Error("CONFIGURACAO_OPERACIONAL_INVALIDA");
  const escopos=new Set();
  for(const m of c.monitores){
    if(!m.id || typeof m.token!=="string" || m.token.length<32 || !m.responsavel?.id || !cpfValido(m.responsavel.cpf)
      || !Array.isArray(m.estabelecimentos) || !m.estabelecimentos.length || !m.estabelecimentos.every(uuid))throw Error("MONITOR_INVALIDO");
    for(const id of m.estabelecimentos){if(escopos.has(id))throw Error("MONITORES_COM_ESCOPO_SOBREPOSTO");escopos.add(id);}
  }
  return c;
}
export function assinarProva(payload,key) {
  const dados=Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { dados, assinatura:createHmac("sha256",key).update(dados).digest("hex") };
}
export function conferirProva(prova,key,{companyId,monitorId,estabelecimentoId,agoraMs,maxAgeMs=172800000}) {
  if(!prova || typeof prova.dados!=="string" || prova.dados.length>16000 || !/^[a-f0-9]{64}$/.test(prova.assinatura||""))throw Error("PROVA_INVALIDA");
  if(!igual(prova.assinatura,createHmac("sha256",key).update(prova.dados).digest("hex")))throw Error("ASSINATURA_INVALIDA");
  const p=JSON.parse(Buffer.from(prova.dados,"base64url").toString("utf8"));
  const idade=agoraMs-Date.parse(p.verificadoEm);
  if(p.versao!==1 || p.companyId!==companyId || p.monitorId!==monitorId || p.estabelecimentoId!==estabelecimentoId
    || !uuid(p.desafio) || !Number.isSafeInteger(p.sequencia) || p.sequencia<1 || typeof p.disponivel!=="boolean"
    || !Number.isFinite(idade) || idade< -300000 || idade>maxAgeMs)throw Error("ESCOPO_OU_VALIDADE_DA_PROVA_INVALIDO");
  return p;
}
export function calcularAjusteMonitor(p,amostra) {
  const a=amostra;
  if(!a || !SERVIDORES_HLB.includes(a.servidor) || ![a.t0Ms,a.t3Ms,a.idaMs,a.voltaMs,a.duracaoMonotonicaMs,a.duracaoNtpMonotonicaMs,a.duracaoEntreNtpESondaMs].every(Number.isFinite)
    || a.voltaMs<a.idaMs || a.voltaMs-a.idaMs>2000 || Math.abs(a.voltaMs-a.idaMs-a.duracaoMonotonicaMs)>100
    || a.t3Ms<a.t0Ms || a.t3Ms-a.t0Ms>3000 || Math.abs(a.t3Ms-a.t0Ms-a.duracaoNtpMonotonicaMs)>100
    || a.duracaoEntreNtpESondaMs<0 || Math.abs(a.idaMs-a.t3Ms-a.duracaoEntreNtpESondaMs)>100
    || Math.abs(a.idaMs-a.t3Ms)>30000)throw Error("AMOSTRA_DE_HORA_INVALIDA");
  const packet=Buffer.from(a.respostaBase64||"","base64");
  const ntp=lerRespostaNtp(packet,a.t0Ms,a.t3Ms);
  if(ntp.estrato!==1 || ntp.atrasoMs < -1 || !Number.isFinite(ntp.offsetMs))throw Error("RESPOSTA_NTP_INCONSISTENTE");
  const incertezaMs=ntp.incertezaMs+(a.voltaMs-a.idaMs)/2;
  if(incertezaMs>1000 || !Number.isFinite(p.hostTimeMs))throw Error("INCERTEZA_DE_HORA_EXCESSIVA");
  const correcaoMs=Math.round((a.idaMs+a.voltaMs)/2+ntp.offsetMs-p.hostTimeMs);
  if(Math.abs(correcaoMs)>300000)throw Error("CORRECAO_FORA_DO_LIMITE_AUTOMATICO");
  return { correcaoMs,incertezaMs,servidor:a.servidor,offsetLocalMs:ntp.offsetMs,atrasoNtpMs:ntp.atrasoMs,estrato:ntp.estrato };
}
// Credencial propria: nao possui operacao de emissao, cadastro ou WhatsApp.
export async function tratarOperacaoMonitor({db,companyId,body,headers,config,agoraMs=Date.now,servicos,lerServicos}) {
  const bearer=String(headers?.authorization||"").replace(/^Bearer\s+/i,"");
  const monitor=config?.monitores?.find(m=>igual(m.token,bearer));
  if(!monitor || !monitor.estabelecimentos.includes(body.estabelecimentoId))return recusar();
  const estab=body.estabelecimentoId;
  if(body.operacao==="sondar"){
    if(!uuid(body.desafio)||!Number.isSafeInteger(body.sequencia)||body.sequencia<1)return recusar();
    const componentes=[];
    try{const {error}=await db.from("ponto_arp_contadores").select("estabelecimento_id").eq("company_id",companyId).eq("estabelecimento_id",estab).limit(1);if(error)throw error;componentes.push({nome:"arp",disponivel:true});}
    catch{componentes.push({nome:"arp",disponivel:false});}
    if(config.verificarAssinador!==false){
      try{const s=lerServicos ? await lerServicos() : servicos;if(!s?.recibos)throw Error();const r=await s.recibos("situacao",{companyId});if(!r||r.error||typeof r.emissao!=="object"||typeof r.envios!=="object")throw Error();componentes.push({nome:"assinador_cofre",disponivel:true});}
      catch{componentes.push({nome:"assinador_cofre",disponivel:false});}
    }
    const hostTimeMs=agoraMs();
    const p={versao:1,companyId,monitorId:monitor.id,estabelecimentoId:estab,desafio:body.desafio,sequencia:body.sequencia,
      hostTimeMs,verificadoEm:new Date(hostTimeMs).toISOString(),componentes,disponivel:componentes.find(c=>c.nome==="arp").disponivel};
    return {status:200,json:{prova:assinarProva(p,config.chaveProvas)}};
  }
  if(!["registrar","ajustar-relogio"].includes(body.operacao))return recusar();
  try{
    const p=conferirProva(body.prova,config.chaveProvas,{companyId,monitorId:monitor.id,estabelecimentoId:estab,agoraMs:agoraMs(),...(body.operacao==="ajustar-relogio"?{maxAgeMs:30000}:{})});
    const ator={id:monitor.responsavel.id,cpf:monitor.responsavel.cpf};
    if(body.operacao==="registrar"){
      const {data,error}=await db.rpc("ponto_operacao_registrar_prova",{p_company:companyId,p_monitor:monitor.id,p_estab:estab,p_prova:p,p_hash:sha(body.prova.dados),p_ator:ator});
      if(error)throw error;
      return {status:200,json:{registrado:true,provaId:data?.[0]?.desafio||p.desafio,semEnvioDeComprovantes:true}};
    }
    const m=calcularAjusteMonitor(p,body.amostra);
    const {data,error}=await db.rpc("ponto_operacao_ajustar_relogio",{p_company:companyId,p_pedido:p.desafio,
      p_hash:sha(JSON.stringify({prova:body.prova,amostra:body.amostra})),p_correcao:m.correcaoMs,p_host_ms:Math.round(agoraMs()),
      p_dados:{medicao:m,prova:p,amostra:body.amostra},p_ator:ator,p_estabs:monitor.estabelecimentos});
    if(error)throw error;
    return {status:200,json:{revisao:data?.[0]?.revisao,ajuste:data?.[0]?.dados?.aplicado===true,semEnvioDeComprovantes:true}};
  }catch{return {status:422,json:{error:"Prova operacional pendente ou invalida; nenhum comprovante foi emitido."}};}
}
