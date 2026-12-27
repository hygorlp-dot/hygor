import {activeCompany,COMPANY_OPTIONS,companyIsolationActive,setActiveCompany,setCompanyIsolation,REMEMBERED_COMPANY_KEY} from './lib/company-scope.js';
import {parseCompanyFileReference} from './domains/arquivos/company-file-reference.js';
// ═══════════════════════════════════════════════════════════════════
// src/api.js — substitui o supabase.js no frontend
//
// Repare no que NÃO tem aqui: nenhuma URL de banco, nenhuma chave, nenhum
// import do @supabase/supabase-js. O navegador não sabe onde fica o banco,
// e é assim que tem que ser.
//
// Tudo passa por /api/data, que roda no servidor e guarda a chave forte.
// A credencial do usuário é o PIN — conferido lá, não aqui.
// ═══════════════════════════════════════════════════════════════════

import { criarRegistroDeTempos, lerServerTiming } from "./domains/sync/call-timing.js";
import { buildSectionDelta } from "./domains/sync/section-delta.js";
import { ONEDRIVE_DIRECT_UPLOAD_MAX_BYTES, ONEDRIVE_UPLOAD_CHUNK_BYTES } from "./onedrive-upload-policy.js";

const ROTA = "/api/data";

const lerObjetoJson = async response => {
  try {
    const json=await response.json();
    if(json&&typeof json==="object"&&!Array.isArray(json))return json;
  }catch{ /* Uma resposta ilegível nunca confirma uma operação. */ }
  return null;
};
const respostaInvalida = response => ({
  ok:false,status:response.status>=400?response.status:502,
  error:"O servidor devolveu uma resposta inválida. Confirme o resultado antes de tentar novamente.",
});

// Quanto cada chamada ao servidor leva e em que fase (Server-Timing). Para o
// administrador investigar lentidão: no console do navegador, arcdTemposResumo().
const tempos = criarRegistroDeTempos();
const registrarTempo = (acao, response, inicio) => {
  try {
    tempos.registrar({
      acao, status: response?.status, clienteMs: performance.now() - inicio,
      servidor: lerServerTiming(response?.headers?.get?.("server-timing")),
    });
  } catch { /* medir nunca pode atrapalhar a chamada */ }
};
if (typeof window !== "undefined") {
  window.arcdTemposResumo = () => { const resumo = tempos.resumo(); console.table(resumo); return resumo; };
}

// Guardado só em memória (não em localStorage): fechou a aba, tem que
// digitar o PIN de novo. Se ficasse no disco, quem pegasse o celular
// destravado entrava sem PIN.
let sessao = { userId: null, pin: null, accessToken: null, refreshToken: null, sessionId: null, remembered:false, operatorProfile:undefined };
try { sessao={...sessao,...JSON.parse(sessionStorage.getItem("arcd_auth_session")||"{}")}; } catch (_) {}
let ultimoUpdatedAt = null;
let renovacaoEmCurso = null;
let presenceAuthBlocked = false;
let sessionEpoch=0;
const sessionChanged=()=>({ok:false,status:0,code:"SESSION_CHANGED",error:"A conta mudou durante a operação. Confira o resultado com a conta original antes de reenviar."});

const novaSessaoId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
};

export const abrirSessao = (userId, pin) => {
  sessionEpoch++;renovacaoEmCurso=null;
  sessao = { userId, pin, accessToken:null,refreshToken:null,sessionId: novaSessaoId(),remembered:false,operatorProfile:undefined };
  presenceAuthBlocked=false;
};

const temLembrete=()=>{
  try{return Boolean(localStorage.getItem(REMEMBERED_COMPANY_KEY));}catch{return false;}
};

const limparLembrete=()=>{try{localStorage.removeItem(REMEMBERED_COMPANY_KEY);}catch{}};

const persistirSessaoEmail=()=>{
  try{
    if(sessao.remembered){
      sessionStorage.removeItem("arcd_auth_session");
      localStorage.setItem(REMEMBERED_COMPANY_KEY,activeCompany());
    }else{
      sessionStorage.setItem("arcd_auth_session",JSON.stringify({...sessao,companyId:activeCompany()}));
    }
  }catch{}
};

const abrirSessaoEmail=(userId,accessToken,refreshToken,remembered=false,operatorProfile=undefined)=>{
  sessionEpoch++;renovacaoEmCurso=null;
  sessao={userId,pin:null,accessToken,refreshToken:remembered?null:refreshToken,sessionId:novaSessaoId(),remembered,operatorProfile};
  presenceAuthBlocked=false;
  persistirSessaoEmail();
};

const credenciais=()=>({companyId:activeCompany(),userId:sessao.userId,pin:sessao.pin,accessToken:sessao.accessToken,operatorProfile:sessao.operatorProfile});
const usuarioDaSessao=r=>({...r.usuario,companyId:r.companyId||activeCompany(),companyIsolationEnabled:!!r.companyIsolationEnabled});

// O conteúdo do JWT é usado somente para saber se vale a pena renová-lo antes
// de baixar o dataset. A autorização real continua sendo feita pelo Supabase
// no servidor; isto evita iniciar uma carga grande com um token já vencido.
const tokenExpiraEmBreve = (token, margemSegundos=30) => {
  try {
    const parte=String(token||"").split(".")[1];
    if(!parte)return true;
    const base64=parte.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(parte.length/4)*4,"=");
    const exp=Number(JSON.parse(atob(base64))?.exp||0);
    return !exp || exp*1000 <= Date.now()+margemSegundos*1000;
  } catch (_) { return true; }
};

const renovarSessaoEmail = async () => {
  if(!sessao.refreshToken&&!sessao.remembered)return false;
  if(renovacaoEmCurso)return renovacaoEmCurso;
  const {refreshToken,remembered,userId}=sessao,epoch=sessionEpoch;
  const task=(async()=>{
    const controller=new AbortController();
    const timer=window.setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch(ROTA,{
        method:"POST",signal:controller.signal,
        headers:{"content-type":"application/json"},
        body:JSON.stringify({action:"auth-refresh",companyId:activeCompany(),...(remembered?{remembered:true}:{refreshToken})}),
      });
      const refreshed=await response.json().catch(()=>({}));
      if(epoch!==sessionEpoch)return false;
      if(!response.ok||!refreshed.accessToken){
        if(remembered&&(response.status===401||response.status===403))limparLembrete();
        return false;
      }
      if(remembered&&(!refreshed.userId||(userId&&String(refreshed.userId)!==String(userId))))return false;
      sessao={...sessao,userId:userId||refreshed.userId,sessionId:sessao.sessionId||novaSessaoId(),
        accessToken:refreshed.accessToken,refreshToken:remembered?null:refreshed.refreshToken||sessao.refreshToken};
      presenceAuthBlocked=false;
      persistirSessaoEmail();
      return true;
    }catch{return false;}
    finally{window.clearTimeout(timer);}
  })();
  renovacaoEmCurso=task;
  try{return await task;}
  finally{if(renovacaoEmCurso===task)renovacaoEmCurso=null;}
};

const fecharSessao = () => {
  const forget = sessao.remembered||temLembrete();
  sessionEpoch++;renovacaoEmCurso=null;
  sessao = { userId: null, pin: null, accessToken:null,refreshToken:null,sessionId:null,remembered:false,operatorProfile:undefined };
  presenceAuthBlocked=false;
  try{sessionStorage.removeItem("arcd_auth_session");}catch(_){}
  limparLembrete();
  ultimoUpdatedAt = null;
  return forget?chamar({action:"auth-forget"}):undefined;
};

export const temSessao = () => {
  return !!sessao.userId && (!!sessao.pin || !!sessao.accessToken);
};

const chamar = async (body) => {
  body={companyId:activeCompany(),...body};
  const epoch=sessionEpoch;
  const inicioDaChamada = performance.now();
  const requisitar = async payload => {
    const controller=new AbortController();
    const timer=window.setTimeout(()=>controller.abort(),45000);
    try {
      return await fetch(ROTA, {
        method: "POST", signal:controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
    } finally { window.clearTimeout(timer); }
  };
  let r;
  try { r=await requisitar(body); }
  catch(error) {
    return { status:0, error:error?.name==="AbortError"
      ? "O servidor demorou mais de 45 segundos para responder. Verifique a conexão e tente novamente."
      : "Não foi possível conectar ao servidor." };
  }
  if(epoch!==sessionEpoch)return sessionChanged();
  if(r.status===401&&(sessao.refreshToken||sessao.remembered)&&!String(body.action||"").startsWith("auth-")){
    if(await renovarSessaoEmail()) {
      if(epoch!==sessionEpoch)return sessionChanged();
      try { r=await requisitar({...body,accessToken:sessao.accessToken}); }
      catch(error) { return {status:0,error:error?.name==="AbortError"?"O servidor demorou mais de 45 segundos para responder. Tente novamente.":"Não foi possível conectar ao servidor."}; }
    }
  }
  const json = await lerObjetoJson(r);
  if(epoch!==sessionEpoch)return sessionChanged();
  registrarTempo(body.action, r, inicioDaChamada);
  if(!json)return respostaInvalida(r);
  const discovered=r.status===200&&body.action==="auth-login"&&body.discoverCompany===true&&
    COMPANY_OPTIONS.some(company=>company.value===json.companyId);
  if(json.companyIsolationEnabled&&json.companyId!==body.companyId&&!discovered)return {ok:false,status:409,code:'COMPANY_RESPONSE_MISMATCH',error:'A resposta não pertence à empresa solicitada.'};
  const retryAfterHeader=Number(r.headers?.get?.("retry-after")||0);
  return {
    status:r.status,...json,
    retryAfter:Number((json.retryAfter??json.retry_after_seconds??retryAfterHeader)||0),
  };
};

// Rotas serverless que também precisam reconhecer o operador. Centralizar
// aqui evita que cada tela esqueça o PIN/token e garante renovação da sessão
// de e-mail antes de repetir a requisição.
const chamarRotaAutenticada = async (rota, payload = {}) => {
  const epoch=sessionEpoch;
  if (!temSessao()) return { ok:false, status:401, error:"Sessão encerrada." };
  if(sessao.accessToken&&(sessao.refreshToken||sessao.remembered)&&tokenExpiraEmBreve(sessao.accessToken)){
    await renovarSessaoEmail();
  }
  if(epoch!==sessionEpoch)return sessionChanged();
  const executar = async () => {
    const controller=new AbortController();
    const timer=window.setTimeout(()=>controller.abort(),45000);
    try{
      const response=await fetch(rota,{
        method:"POST",signal:controller.signal,
        headers:{"content-type":"application/json"},
        body:JSON.stringify({...credenciais(),...payload}),
      });
      return {response};
    }catch(error){
      return {error:error?.name==="AbortError"
        ?"O servidor demorou mais de 45 segundos para responder."
        :"Não foi possível conectar ao servidor."};
    }finally{window.clearTimeout(timer);}
  };
  let tentativa=await executar();
  if(epoch!==sessionEpoch)return sessionChanged();
  if(!tentativa.response)return {ok:false,status:0,error:tentativa.error};
  let response=tentativa.response;
  if (response.status === 401 && (sessao.refreshToken||sessao.remembered)) {
    if(await renovarSessaoEmail()){
      if(epoch!==sessionEpoch)return sessionChanged();
      tentativa=await executar();
      if(!tentativa.response)return {ok:false,status:0,error:tentativa.error};
      response=tentativa.response;
    }
  }
  const json=await lerObjetoJson(response);
  if(epoch!==sessionEpoch)return sessionChanged();
  if(!json)return respostaInvalida(response);
  if(json.companyIsolationEnabled&&json.companyId!==activeCompany())return {ok:false,status:409,code:'COMPANY_RESPONSE_MISMATCH',error:'A resposta não pertence à empresa solicitada.'};
  return { ok:response.ok, status:response.status, ...json };
};

// App "Ponto de Obra" (REP-P): ações ponto-* despachadas por /api/data para
// server/ponto-eletronico/handler.js. Registros separados da gestão de ponto atual.
export const chamarPontoEletronico = (action, payload = {}) => chamarRotaAutenticada("/api/data", { action, ...payload });
export const chamarIA = payload => chamarRotaAutenticada("/api/ai-agent", payload);
export const verificarStatusIA = () => chamarRotaAutenticada("/api/ai-agent", { action:"status" });
export const configurarGemini = apiKey => chamarRotaAutenticada("/api/ai-agent", { action:"configure", apiKey });
export const removerConfiguracaoIA = () => chamarRotaAutenticada("/api/ai-agent", { action:"remove" });
export const extrairNotaPatrimonioIA = ({dataUrl,fileName}) => chamarRotaAutenticada("/api/ai-agent", {
  action:"asset-invoice-extract",dataUrl,fileName,
});
export const consultarCNPJReceita = cnpj => chamarRotaAutenticada("/api/cnpj", { cnpj });
export const employeeDocumentsRequest = payload => chamarRotaAutenticada('/api/upload',{...payload,folder:'rh'});
export const reconciliationDocumentFile = payload => chamarRotaAutenticada('/api/data',{...payload,action:'reconciliation-document-file'});
export const uploadAttendanceCertificate = payload => chamarRotaAutenticada('/api/data',{...payload,action:'attendance-certificate'});
export const checkPayrollCertificates = periodKey => chamarRotaAutenticada('/api/data',{action:'payroll-certificate-check',periodKey});

export const assetAuthorizationKey=()=>`${activeCompany()}:${sessionEpoch}`;
export const protectedCompanyAsset=value=>typeof value==='string'&&(value.startsWith('company-file:')||value.startsWith('/api/microsoft/onedrive?'));
export async function resolveCompanyAssetUrl(value){
  if(typeof value!=='string'||!value)return {ok:false,error:'Arquivo indisponível.'};
  if(value.startsWith('company-file:')){
    const file=parseCompanyFileReference(value);
    if(!file||file.companyId!==activeCompany())return {ok:false,error:'Arquivo indisponível nesta empresa.'};
    return chamarRotaAutenticada('/api/upload',{action:'signed-company-file',reference:value});
  }
  if(value.startsWith('/api/microsoft/onedrive?')){
    const url=new URL(value,'https://marcell.invalid');
    if(url.searchParams.get('action')!=='file')return {ok:false,error:'Arquivo indisponível.'};
    const company=url.searchParams.get('companyId');
    if(company&&company!==activeCompany())return {ok:false,error:'Arquivo indisponível nesta empresa.'};
    const reference={driveId:url.searchParams.get('driveId'),itemId:url.searchParams.get('itemId')};
    if(!companyIsolationActive())return chamarRotaAutenticada('/api/microsoft/onedrive',{action:'file-link',...reference});
    try{
      const identity=assetAuthorizationKey();
      const response=await lerArquivoOneDrive(reference);
      if(!response.ok)return {ok:false,error:(await lerObjetoJson(response))?.error||'Não foi possível abrir o arquivo.'};
      const blob=await response.blob();
      if(identity!==assetAuthorizationKey())return {ok:false,error:'A empresa ou sessão mudou durante a leitura.'};
      const inert=/^(?:text\/html|(?:image\/svg|(?:text|application)\/(?:xhtml|xml|javascript)))/i.test(blob.type)?new Blob([blob],{type:'application/octet-stream'}):blob;
      return {ok:true,url:URL.createObjectURL(inert),temporaryObjectUrl:true};
    }catch{return {ok:false,error:'Não foi possível abrir o arquivo.'};}
  }
  if(!/^(?:https?:\/\/|\/[^/]|data:image\/|blob:)/i.test(value))return {ok:false,error:'Referência de arquivo inválida.'};
  return {ok:true,url:value};
}
export const buscarResumoDiario = () => chamarRotaAutenticada("/api/ai-agent", { action:"daily-brief" });
export const executarComandoFinanceiro = command => chamar({ action:"financial-command", ...credenciais(), command });
export const reabrirFechamentoFinanceiro = ({closingId,reason,password}) =>
  chamar({action:"financial-reopen-period",...credenciais(),closingId,reason,password});
export const consultarPreviaFechamentoFinanceiro = ({startsOn,endsOn}) =>
  chamar({ action:"financial-closing-preview", ...credenciais(), startsOn, endsOn });
export const gerarLinkAceitePedido = orderId => chamar({ action:"pedido-aceite-link", ...credenciais(), orderId });
export const executarComandoOperacional = command => chamar({ action:"operational-command", ...credenciais(), command });
export const consultarRestricoesD4 = targetUserId => chamar({action:'d4-profile-read',...credenciais(),targetUserId});
export const consultarAplicacaoComposicao = (budgetId,itemId) =>
  chamar({action:'budget-composition-preview',...credenciais(),budgetId,itemId});
export const aplicarVersaoComposicao = ({budgetId,itemId,compositionId,compositionVersion,itemVersion}) =>
  chamar({action:'budget-composition-apply',...credenciais(),budgetId,itemId,compositionId,compositionVersion,itemVersion});
export const salvarRestricoesD4 = (targetUserId,expected,restrictions,reason) =>
  chamar({action:'d4-profile-save',...credenciais(),targetUserId,expected,restrictions,reason});
export const consultarAcoesLiberadas = targetUserId =>
  chamar({action:'granted-commands-read',...credenciais(),targetUserId});
export const salvarAcoesLiberadas = (targetUserId,expected,grantedCommands,enableRequiredTabs,reason) =>
  chamar({action:'granted-commands-save',...credenciais(),targetUserId,expected,grantedCommands,enableRequiredTabs,reason});
export const consultarModeloContrato = () => chamar({action:'commercial-contract-model',...credenciais()});
export const executarComandoConciliacao = command => chamar({ action:"reconciliation-command", ...credenciais(), command });
export const preverLimpezaConciliacaoLocal = scope => chamar({action:'local-bank-cleanup-preview',...credenciais(),scope});
export const apagarConciliacaoLocal = command => chamar({action:'local-bank-cleanup-apply',...credenciais(),command});
export const executarComandoPonto = command => chamar({ ...credenciais(), ...command });
export const consultarSombraFinanceira = () => chamar({ action:"financial-shadow-report", ...credenciais() });
export const gerarProjecoesDreAusentes = sourceIds => chamar({action:"financial-dre-generate-missing",...credenciais(),sourceIds});
export const consultarGestaoDre = () => chamar({ action:"financial-management-report", ...credenciais() });
// CORE-001/002/003 (Fase 2, domínios em modo sombra) - até 01/09/2026 estas
// ações só eram consultadas por scripts/check-*-shadow-status.mjs; ver
// NucleoRelacionalAdmin.jsx (docs/BLUEPRINT_CONCORRENCIA_TRAVA.md) para o
// primeiro consumidor real dentro do app.
export const consultarNucleoRelacionalSombra = () => chamar({ action:"core-registry-report", ...credenciais() });
export const consultarEquipamentosRelacionalSombra = () => chamar({ action:"equipment-registry-report", ...credenciais() });
export const consultarComprasRelacionalSombra = () => chamar({ action:"procurement-registry-report", ...credenciais() });
export const copiarCaixaNotasRelacional = () => chamar({ action:"core-relational-shadow-load", ...credenciais() });
export const consultarPontoRelacionalSombra = () => chamar({ action:"attendance-registry-report", ...credenciais() });
export const prepararSombraFinanceira = () => chamar({ action:"financial-shadow-migrate", ...credenciais() });
export const sincronizarSombraFinanceira = () => chamar({ action:"financial-shadow-sync", ...credenciais() });
export const consultarDreCanonico = ({year,month,period="mes",obraId=""}) =>
  chamar({ action:"financial-dre-report", ...credenciais(), year, month, period, obraId });
export const consultarConferenciaCustosObra = ({obraId,year,month,sourceType,sourceIds}) =>
  chamar({ action:"financial-work-cost-evidence", ...credenciais(), obraId, year, month, sourceType, sourceIds });
export const consultarCustoAcumuladoObras = ({year,month}) =>
  chamar({ action:"obras-custo-acumulado", ...credenciais(), year, month });
export const consultarDreEmpresaCanonico = ({year,month,includeBankAudit=false}) =>
  chamar({ action:"financial-company-dre-report", ...credenciais(), year, month, period:"mes", ...(includeBankAudit&&{includeBankAudit:true}) });
export const consultarSaldoInter = ({accountId,year,month}) =>
  chamar({action:"financial-inter-bank-balance",...credenciais(),accountId,year,month});
export const consultarInterMrc = ({start,end}) => chamar({action:"inter-mrc-read",...credenciais(),start,end});
export const conciliarInterMrc = () => chamar({action:"inter-mrc-sync",...credenciais()});
export const confirmarCorrespondenciaInter = ({date,amountCents,transactionId,reference,movementKey}) =>
  chamar({action:"inter-mrc-match",...credenciais(),date,amountCents,transactionId,reference,movementKey});
export const importarMovimentoInter = ({date,movementKey}) =>
  chamar({action:"inter-mrc-import-one",...credenciais(),date,movementKey});
export const consultarExtratoInter = ({accountId,start,end}) =>
  chamar({action:"financial-inter-statement-preview",...credenciais(),accountId,start,end});
export const importarExtratoInter = ({accountId,start,end,fingerprint}) =>
  chamar({action:"financial-inter-statement-import",...credenciais(),accountId,start,end,fingerprint});
export const consultarDreAnual = (year, includeBankAudit=false) =>
  chamar({ action:"financial-annual-dre-report", ...credenciais(), year, ...(includeBankAudit&&{includeBankAudit:true}) });
export const obterProjecaoMaoObra = (filters = {}) =>
  chamar({ action:"labor-projection-report", ...credenciais(), filters });
export const salvarLayoutDreAnual = ({rows,expectedVersion}) =>
  chamar({ action:"financial-annual-dre-layout", ...credenciais(), rows, expectedVersion });
export const gerenciarAcessoPortalCliente = payload =>
  chamar({ action:"client-portal-admin", ...credenciais(), ...payload });

// ── Tela de login: estado de primeiro acesso ──────────────────────
// Nenhuma lista de operadores é necessária antes da autenticação.
export const listarPerfis = async () => {
  const r = await chamar({ action: "profiles" });
  if (r.status !== 200) return { precisaSetup: false, erro: r.error || "Não foi possível carregar o acesso ao banco." };
  return { precisaSetup: !!r.precisaSetup };
};

// ── Primeiro acesso ────────────────────────────────────────────────
export const criarPrimeiroAdmin = async (payload) => {
  const r = await chamar({ action: "setup", payload });
  if (r.status !== 200) return { ok: false, erro: r.error };
  ultimoUpdatedAt = r.updatedAt || null;
  return { ok: true, data: r.data };
};

// ── Entrar (o PIN é conferido no servidor) ─────────────────────────
export const entrarComPin = async (identificador, pin) => {
  const r = await chamar({ action: "load", identificador, pin });

  if (r.status === 429) return { ok: false, erro: r.error || "Muitas tentativas." };
  if (r.status === 401) return { ok: false, erro: "Identificação ou PIN incorretos." };
  if (r.status !== 200)  return { ok: false, erro: r.error || "Falha ao entrar." };
  if (!r.data || !r.usuario?.id) {
    return { ok:false, erro:"O servidor devolveu uma resposta de autenticação inválida. Tente novamente." };
  }

  setCompanyIsolation(r.companyIsolationEnabled);
  if(sessao.remembered||temLembrete())await fecharSessao();
  abrirSessao(r.usuario.id, pin);
  ultimoUpdatedAt = r.updatedAt || null;
  return { ok: true, data: r.data, usuario: usuarioDaSessao(r) };
};

export const entrarComEmail = async (email,password,{rememberMe=false}={}) => {
  const r=await chamar({action:"auth-login",email,password,rememberMe,discoverCompany:true});
  if(r.status!==200)return{ok:false,erro:r.error||"E-mail ou senha inválidos."};
  if(!r.data||!r.usuario?.id||!r.accessToken){
    return{ok:false,erro:"O servidor devolveu uma resposta de autenticação inválida. Tente novamente."};
  }
  if(r.companyIsolationEnabled)setActiveCompany(r.companyId);
  setCompanyIsolation(r.companyIsolationEnabled);
  if(!r.remembered)limparLembrete();
  abrirSessaoEmail(r.usuario.id,r.accessToken,r.refreshToken,r.remembered===true);
  ultimoUpdatedAt=r.updatedAt||null;
  return{ok:true,data:r.data,usuario:usuarioDaSessao(r)};
};

export const alterarMinhaSenha=async(email,password,newPassword)=>{
  const r=await chamar({action:"auth-change-password",email,password,newPassword});
  if(r.status!==200||!r.ok)return{ok:false,erro:r.error||"Não foi possível alterar a senha."};
  limparLembrete();
  fecharSessao();
  return{ok:true};
};

// Reauthenticate the same operator without unmounting an in-progress editor.
export const renewEditingSession=async({email,password,userId})=>{
 const r=await chamar({action:'auth-login',email,password});
 if(r.status!==200||!r.accessToken||!r.data||String(r.usuario?.id)!==String(userId))return {ok:false,error:r.error||'Renove o acesso com a mesma conta que iniciou a edição.'};
 abrirSessaoEmail(r.usuario.id,r.accessToken,r.refreshToken,sessao.remembered,sessao.operatorProfile);
 return {ok:true,usuario:usuarioDaSessao(r)};
};
export const readRecoveryData=async()=>{
 const r=await chamar({action:'load',...credenciais()});
 return r.status===200&&r.data?{ok:true,data:r.data,usuario:r.usuario,updatedAt:r.updatedAt}:{ok:false,status:r.status,error:r.error||'Não foi possível consultar a versão atual.'};
};

export async function trocarPerfilOperacional(operatorProfile){
  const r=await chamar({action:"load",...credenciais(),operatorProfile});
  if(r.status!==200||!r.data||r.usuario?.role!==operatorProfile)
    return {ok:false,error:r.error||"Não foi possível trocar de perfil."};
  sessionEpoch++;
  renovacaoEmCurso=null;
  sessao={...sessao,operatorProfile:operatorProfile==="financeiro"?operatorProfile:undefined};
  if(sessao.accessToken)persistirSessaoEmail();
  ultimoUpdatedAt=r.updatedAt||null;
  return {ok:true,data:r.data,usuario:usuarioDaSessao(r)};
}

export const restaurarSessaoEmail=async()=>{
  if(!temSessao()){
    if(!temLembrete())return{ok:false};
    sessao={...sessao,remembered:true};
    if(!await renovarSessaoEmail())return{ok:false};
  }else if(sessao.accessToken&&tokenExpiraEmBreve(sessao.accessToken)&&!await renovarSessaoEmail())return{ok:false};
  let r=await chamar({action:"load",...credenciais()});
  if(r.code==="OPERATOR_PROFILE_FORBIDDEN"&&sessao.operatorProfile){
    sessao={...sessao,operatorProfile:undefined};
    if(sessao.accessToken)persistirSessaoEmail();
    r=await chamar({action:"load",...credenciais()});
  }
  if(r.status!==200)return{ok:false};
  setCompanyIsolation(r.companyIsolationEnabled);
  ultimoUpdatedAt=r.updatedAt||null;
  return{ok:true,data:r.data,usuario:usuarioDaSessao(r)};
};

// ── Recarregar ─────────────────────────────────────────────────────
const loadData = async () => {
  if (!temSessao()) return null;
  const r = await chamar({ action: "load", ...credenciais() });
  if (r.status !== 200) return null;
  ultimoUpdatedAt = r.updatedAt || null;
  return r.data;
};

// ── Salvar ─────────────────────────────────────────────────────────
/**
 * @param {Record<string, unknown>} payload
 * @param {Record<string, unknown>|null} [basePayload]
 * @param {{operationId?:string, basePayload?:Record<string, unknown>|null, expectedUpdatedAt?:string|null}} [attempt]
 */
export const saveDataDetailed = async (payload,basePayload=null,attempt={}) => {
  if (!temSessao()) return { ok: false, conflict: false, reason: "Sessão encerrada." };
  if(!attempt.operationId)Object.assign(attempt,{operationId:novaOperacaoId(),basePayload,expectedUpdatedAt:ultimoUpdatedAt});
  basePayload=attempt.basePayload;
  // Ponto e auditoria possuem comandos autoritativos próprios. Excluí-los
  // daqui impede que um snapshot antigo substitua lançamentos ou histórico.
  const commandOnlyKeys=new Set([
    "attendance","attendanceLocks","unlockRequests","dailyCheckDate",
    "attendanceOperationReceipts","operationalCommandReceipts","changeLog",
    "dreBankSource","dreOfxEvidence","employeeBankReceiptLimitedIds","rentalClientWorks",
  ]);
  const safePayload=Object.fromEntries(Object.entries(payload||{}).filter(([key])=>!commandOnlyKeys.has(key)));
  const safeBase=basePayload
    ?Object.fromEntries(Object.entries(basePayload||{}).filter(([key])=>!commandOnlyKeys.has(key)))
    :null;

  // Depois da primeira carga existe uma base confirmada. Nesse caso enviamos
  // apenas as coleções de primeiro nível que realmente mudaram. Isso reduz o
  // corpo da requisição, evita reenviar fotos/metadados de módulos intocados e
  // permite ao servidor combinar usuários trabalhando em setores diferentes.
  const chaves = safeBase
    ? [...new Set([...Object.keys(safeBase),...Object.keys(safePayload)])]
        .filter(k => JSON.stringify(safeBase?.[k]) !== JSON.stringify(safePayload?.[k]))
    : [];
  const porSecoes = !!safeBase && chaves.length > 0;
  if (safeBase && !chaves.length) return { ok:true, conflict:false, unchanged:true, updatedAt:ultimoUpdatedAt };
  // Listas de registros com id vão como delta (só o que mudou); o servidor
  // reconstrói a lista inteira. As demais seções seguem completas.
  const sections = {}, baseSections = {}, sectionDeltas = {};
  if (porSecoes) chaves.forEach(k => {
    const delta = buildSectionDelta(safeBase[k], safePayload[k]);
    if (delta) sectionDeltas[k] = delta;
    else { sections[k] = safePayload[k]; baseSections[k] = safeBase[k]; }
  });

  const r = await chamar({...credenciais(),operationId:attempt.operationId,expectedUpdatedAt:attempt.expectedUpdatedAt,...(porSecoes ? {
    action:"save-sections",sections,baseSections,
    ...(Object.keys(sectionDeltas).length ? { sectionDeltas } : {}),
  } : {
    action:"save",payload:safePayload,basePayload:safeBase,
  })});

  if (r.status === 409 && r.conflict) {
    const detalhe = {
      ok: false, conflict: true,
      reason: r.reason,
      currentData: r.currentData,
      currentUpdatedAt: r.currentUpdatedAt,
      rejectedPayload: safePayload,     // o que VOCÊ fez não se perde
    };
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("arcd:data-conflict", { detail: detalhe }));
    }
    return detalhe;
  }

  if (r.status !== 200 || r.ok !== true) return {
    ok:false,
    conflict:false,
    status:r.status,
    code:r.code || "",
    retryAfter:Number(r.retryAfter||0),
    reason:r.error || "O servidor não confirmou o salvamento. Confirme o resultado antes de tentar novamente.",
  };

  ultimoUpdatedAt = r.updatedAt || null;
  return { ok: true, conflict: false, merged:!!r.merged, data:r.data, savedSections:r.savedSections||chaves, updatedAt: ultimoUpdatedAt };
};

export const provisionarContaEmail=async(targetUserId,password)=>{
  const r=await chamar({action:"auth-provision",...credenciais(),targetUserId,password});
  if(r.status!==200)return{ok:false,erro:r.error||"Falha ao ativar a conta."};
  ultimoUpdatedAt=r.updatedAt||ultimoUpdatedAt;
  return{ok:true,data:r.data,updatedAt:r.updatedAt};
};

export const definirPinOperador=async(targetUserId,newPin)=>{
  const r=await chamar({action:"auth-pin-set",...credenciais(),targetUserId,newPin});
  if(r.status!==200)return{ok:false,erro:r.error||"Não foi possível definir o PIN."};
  ultimoUpdatedAt=r.updatedAt||ultimoUpdatedAt;
  return{ok:true,data:r.data,updatedAt:r.updatedAt};
};

// Depois de um conflito: adota a versão do servidor como base
export const adoptServerVersion = (updatedAt) => { ultimoUpdatedAt = updatedAt || null; };

export const loadDataWithMeta = async () => {
  const data = await loadData();
  return { data, updatedAt: ultimoUpdatedAt };
};

export const logout = fecharSessao;

// ── Presença on-line ───────────────────────────────────────────────
// Cada aba usa um sessionId próprio e grava em uma linha separada do dataset.
const chamarPresenca = async (action, extra = {}, keepalive = false) => {
  const epoch=sessionEpoch;
  if (!temSessao()) return { ok: false, erro: "Sessão encerrada." };
  if(presenceAuthBlocked)return {
    ok:false,status:401,erro:"A presença on-line aguardará a renovação da sessão.",suspended:true,
  };
  const payload={action,sessionId:sessao.sessionId,...extra};
  if(keepalive){
    try{
      const response=await fetch("/api/presence",{
        method:"POST",
        headers:{"content-type":"application/json"},
        body:JSON.stringify({...credenciais(),...payload}),
        keepalive:true,
      });
      if(epoch!==sessionEpoch)return sessionChanged();
      if(response.status===401)presenceAuthBlocked=true;
      const json=await response.json().catch(()=>({}));
      if(epoch!==sessionEpoch)return sessionChanged();
      return {ok:response.ok,status:response.status,erro:json.error,...json};
    }catch{
      return {ok:false,status:0,erro:"Não foi possível atualizar a presença."};
    }
  }
  const result=await chamarRotaAutenticada("/api/presence",payload);
  if(epoch!==sessionEpoch)return sessionChanged();
  if(result.status===401)presenceAuthBlocked=true;
  if(result.ok)presenceAuthBlocked=false;
  return {...result,erro:result.error};
};

const descricaoDispositivo = () => {
  if (typeof navigator === "undefined") return "Dispositivo";
  const ua = navigator.userAgent || "";
  const tipo = /tablet|ipad/i.test(ua) ? "Tablet" : /mobile|android|iphone/i.test(ua) ? "Celular" : "Computador";
  const navegador = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  return `${tipo} · ${navegador}`;
};

export const registrarPresenca = tab => chamarPresenca("heartbeat", {
  tab: tab || "home",
  device: descricaoDispositivo(),
});

export const encerrarPresenca = (keepalive = false) => chamarPresenca("offline", {}, keepalive);

export const listarPresencas = async () => {
  const r = await chamarPresenca("list");
  if (!r.ok) return { ok: false, erro: r.erro, presencas: [] };
  return { ok: true, presencas: r.presencas || [], serverTime: r.serverTime };
};

// ── Chat interno da empresa e ranking (ajustes manuais) ─────────────
// Dividem o endpoint /api/presence (dispatch por "action") em vez de cada um
// ganhar seu próprio arquivo - o Hobby plan do Vercel tem um teto de 12
// Serverless Functions por deployment.
const novaOperacaoId=()=>globalThis.crypto?.randomUUID?.()
  || `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
/**
 * @param {string} texto
 * @param {{mentions?: import("./domains/chat/contracts").ChatMention[], attachment?: import("./domains/chat/contracts").ChatAttachment | null}} [options]
 */
export const enviarMensagemChat = (texto, { mentions = [], attachment = null } = {}) => chamarRotaAutenticada("/api/presence", {
  action:"chat-send",text:texto,mentions,attachment,operationId:novaOperacaoId(),
});
export const listarMensagensChat = () => chamarRotaAutenticada("/api/presence", { action: "chat-list" });
// Anexo de chat: sobe pro Storage num caminho próprio ("chat/"), sem exigir
// obra (o chat é da empresa toda) e aceitando mais tipos que a foto do diário.
export const subirDocumentoPatrimonio = async ({ dataUrl, ext }) => {
  if (!temSessao()) return { ok:false, error:"Sem sessão." };
  const r = await fetch("/api/upload", {
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({ ...credenciais(), dataUrl, ext, folder:"patrimonio" }),
  });
  const j=await r.json().catch(()=>({error:"Falha no upload patrimonial."}));
  return {ok:r.ok&&j.ok!==false&&!j.error,...j};
};

export const obterDocumentoPatrimonio = async path => {
  if (!temSessao()) return {ok:false,error:"Sem sessão."};
  const r=await fetch("/api/upload",{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({...credenciais(),folder:"patrimonio",action:"signed-url",path}),
  });
  const j=await r.json().catch(()=>({error:"Falha ao abrir documento patrimonial."}));
  return {ok:r.ok&&j.ok!==false&&!j.error,...j};
};

export const subirAnexoChat = async ({ dataUrl, ext }) => {
  if (!temSessao()) return { ok: false, error: "Sem sessão." };
  const r = await fetch("/api/upload", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...credenciais(), dataUrl, ext, folder: "chat" }),
  });
  const j = await r.json().catch(() => ({ error: "Falha no upload." }));
  return { ok: r.ok && j.ok !== false && !j.error, ...j };
};
export const apagarMensagemChat = messageId => chamarRotaAutenticada("/api/presence", { action: "chat-delete", messageId });
export const silenciarUsuarioChat = targetUserId => chamarRotaAutenticada("/api/presence", { action: "chat-mute", targetUserId });
export const dessilenciarUsuarioChat = targetUserId => chamarRotaAutenticada("/api/presence", { action: "chat-unmute", targetUserId });

export const listarAjustesRanking = () => chamarRotaAutenticada("/api/presence", { action: "ranking-list" });
// operationId vem da tela: repetir o mesmo ajuste depois de uma resposta perdida não soma os pontos de novo.
export const adicionarAjusteRanking = (targetUserId, pontos, motivo, operationId) =>
  chamarRotaAutenticada("/api/presence", { action:"ranking-add",targetUserId,pontos,motivo,operationId });
export const removerAjusteRanking = adjustmentId => chamarRotaAutenticada("/api/presence", { action: "ranking-remove", adjustmentId });

// ── Quinzenas arquivadas ──────────────────────────────────────────
// Quinzena finalizada e paga sai do JSON principal e vira linha propria no
// banco. As acoes que ALTERAM o principal (arquivar/restaurar) devolvem o
// dataset novo + carimbo, que o app adota como base (sem re-salvar).
export const arquivarQuinzena = async (archive) => {
  if (!temSessao()) return { ok: false, erro: "Sessão encerrada." };
  const r = await chamar({ action: "archive-quinzena", ...credenciais(), archive });
  if (r.status !== 200) return { ok: false, erro: r.error || "Falha ao arquivar." };
  ultimoUpdatedAt = r.updatedAt || null;
  return { ok: true, data: r.data, updatedAt: r.updatedAt, meta: r.meta };
};

export const restaurarQuinzena = async (quinzenaId) => {
  if (!temSessao()) return { ok: false, erro: "Sessão encerrada." };
  const r = await chamar({ action: "restore-quinzena", ...credenciais(), quinzenaId });
  if (r.status !== 200) return { ok: false, erro: r.error || "Falha ao restaurar." };
  ultimoUpdatedAt = r.updatedAt || null;
  return { ok: true, data: r.data, updatedAt: r.updatedAt, devolvidos: r.devolvidos, mantidos: r.mantidos };
};

export const carregarQuinzenaArquivada = async (quinzenaId) => {
  if (!temSessao()) return { ok: false, erro: "Sessão encerrada." };
  const r = await chamar({ action: "load-quinzena-archive", ...credenciais(), quinzenaId });
  if (r.status !== 200) return { ok: false, erro: r.error || "Falha ao carregar o arquivo." };
  return { ok: true, arquivo: r.arquivo, updatedAt: r.updatedAt };
};

// ── Bases de referência do orçamento ─────────────────────────────
// SINAPI é persistido em lotes; ORSE guarda a competência e pesquisa a
// base pública oficial pelo servidor. O PIN nunca sai deste módulo.
const chamarReferencias = async (action, payload = {}) => {
  if (!temSessao()) return { ok: false, error: "Sessão encerrada." };
  const controller=new AbortController();
  const timer=window.setTimeout(()=>controller.abort(),60000);
  let r;
  try { r=await fetch("/api/references", {
    method: "POST", signal:controller.signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...credenciais(), ...payload }),
  }); } catch(error) {
    return {ok:false,status:0,error:error?.name==="AbortError"?"A importação não recebeu resposta em 60 segundos. Verifique a conexão e tente novamente.":"Não foi possível falar com o servidor de referências."};
  } finally { window.clearTimeout(timer); }
  const json = await r.json().catch(() => ({}));
  if (!r.ok && !json.error) {
    json.error = r.status === 404
      ? "A rota /api/references não foi publicada no servidor."
      : `Falha na base de referência (HTTP ${r.status}).`;
  }
  return { ok: r.ok, status: r.status, ...json };
};

export const listarBasesReferencia = async () => chamarReferencias("list");
export const iniciarBaseReferencia = async meta => chamarReferencias("begin", { meta });
export const enviarLoteReferencia = async (baseId, items) => chamarReferencias("chunk", { baseId, items });
export const enviarLoteInsumosReferencia = async (baseId, items) => chamarReferencias("input-chunk", { baseId, items });
export const enviarLoteComponentesReferencia = async (baseId, items) => chamarReferencias("component-chunk", { baseId, items });
export const finalizarBaseReferencia = async baseId => chamarReferencias("finish", { baseId });
export const pesquisarBasesReferencia = async (referenceIds, query) => chamarReferencias("search", { referenceIds, query });
export const pesquisarInsumosReferencia = async (referenceIds, query, itemType = "TODOS") =>
  chamarReferencias("search-inputs", { referenceIds, query, itemType });
export const resolverCodigosReferencia = async (referenceIds, entries, {includeVariants=false}={}) =>
  chamarReferencias("resolve", {referenceIds, entries, ...(includeVariants?{includeVariants}: {})});
export const detalharComposicoesReferencia = async (referenceIds, entries) => chamarReferencias("composition-details", { referenceIds, entries });
export const removerBaseReferencia = async baseId => chamarReferencias("delete", { baseId });

// ── Sobe foto do diário de obra ───────────────────────────────────
// A foto já vem comprimida do cliente. Reutiliza o PIN da sessão em memória.
export const subirFoto = async ({ dataUrl, obraId, ext }) => {
  if (!temSessao()) return { error: "Sem sessão." };
  const r = await fetch("/api/upload", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...credenciais(), dataUrl, obraId, ext }),
  });
  return await r.json().catch(() => ({ error: "Falha no upload." }));
};

// ── OneDrive / Microsoft Graph ────────────────────────────────────
export const conectarOneDrive = async () => {
  if (!temSessao()) return {ok:false,error:"Sessão encerrada."};
  const r=await fetch("/api/microsoft/connect",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(credenciais())});
  const j=await r.json().catch(()=>({})); if(r.ok&&j.url)window.location.href=j.url; return {ok:r.ok,...j};
};
const chamarOneDrive = (action, payload = {}) =>
  chamarRotaAutenticada('/api/microsoft/onedrive',{action,...payload});

export const excluirDocumentoOneDrive = payload => chamarOneDrive('trash-document',payload);
export const statusOneDrive = () => chamarOneDrive("status");
export const criarEstruturaOneDrive = obraName => chamarOneDrive("create-workspace", { obraName });
export const sincronizarEstruturasOneDrive = obras => chamarOneDrive("sync-workspaces", { obras });
export const criarPastaOneDrive = payload => chamarOneDrive("create-folder", payload);
export const listarPastaOneDrive = payload => chamarOneDrive("list-folder", payload);
const confirmarArquivoEnviado = result => {
  if(!result.ok)return result;
  if(typeof result.url!=="string"||!result.url.trim()||!(result.item?.id||result.path))return {
    ok:false,status:502,error:"O OneDrive não confirmou o arquivo enviado. Verifique a pasta antes de tentar novamente.",
  };
  return result;
};
export const enviarArquivoOneDrive = async payload => confirmarArquivoEnviado(await chamarOneDrive("upload", payload));

const blobDataUrl=blob=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result||""));
  reader.onerror=()=>reject(new Error("Não foi possível ler o arquivo."));
  reader.readAsDataURL(blob);
});

export const enviarArquivoOneDriveEmPartes=async({file,...payload})=>{
  if(!file||typeof file.size!=="number")return{ok:false,error:"Arquivo inválido."};

  // Arquivos pequenos continuam no caminho simples. Para os maiores, usamos
  // sessão resumível e fragmentos que cabem no teto de payload da Vercel.
  if(file.size<=ONEDRIVE_DIRECT_UPLOAD_MAX_BYTES){
    const dataUrl=await blobDataUrl(file);
    return enviarArquivoOneDrive({...payload,dataUrl,fileName:file.name});
  }

  const inicio=await chamarOneDrive("upload-start",{
    ...payload,fileName:file.name,fileSize:file.size,mime:file.type||"application/octet-stream",
  });
  if(!inicio.ok)return inicio;

  let uploadToken=inicio.uploadToken;
  let offset=Number(inicio.nextStart||0);
  while(offset<file.size){
    const end=Math.min(offset+ONEDRIVE_UPLOAD_CHUNK_BYTES,file.size);
    const dataUrl=await blobDataUrl(file.slice(offset,end));
    const comma=dataUrl.indexOf(",");
    const dataBase64=comma>=0?dataUrl.slice(comma+1):"";
    if(!dataBase64)return{ok:false,error:"Não foi possível preparar um fragmento do arquivo."};

    const parte=await chamarOneDrive("upload-chunk",{
      obraName:payload.obraName,driveId:payload.driveId,
      uploadToken,start:offset,total:file.size,dataBase64,
    });
    if(!parte.ok)return parte;
    if(parte.complete)return confirmarArquivoEnviado({...parte,workspace:parte.workspace||inicio.workspace});

    uploadToken=parte.uploadToken;
    const proximo=Number(parte.nextStart);
    offset=Number.isFinite(proximo)&&proximo>offset?proximo:end;
  }
  return{ok:false,error:"O OneDrive não confirmou a conclusão do upload."};
};

export const obterLinkArquivoOneDrive = payload => chamarOneDrive("file-link", payload);

export const gerarLinkRespostaCotacao = (quoteId,proposalId) => chamar({action:"cotacao-fornecedor-link",...credenciais(),quoteId,proposalId});

// Leitura autenticada já publicada para PDFs e dossiês de Arquivos.
export const lerArquivoOneDrive = (reference,{signal}={}) => fetch('/api/microsoft/onedrive',{method:'POST',signal,headers:{'content-type':'application/json'},body:JSON.stringify({...credenciais(),...reference,action:'read-file'})});

// Confere o acesso antes de descartar o contexto atual. Falha preserva a sessão.
export async function trocarEmpresa(companyId){
  if(!temSessao())return {ok:false,error:'Sessão encerrada.'};
  const response=await chamar({action:'load',...credenciais(),companyId});
  if(response.status!==200||response.companyId!==companyId||!response.companyIsolationEnabled||!(response.usuario?.role==='admin'||response.usuario?.canSwitchCompany)||!response.data){
    return {ok:false,error:response.error||'Esta empresa não está disponível para seu acesso.'};
  }
  sessionEpoch++;renovacaoEmCurso=null;ultimoUpdatedAt=null;presenceAuthBlocked=false;
  setActiveCompany(companyId);setCompanyIsolation(true);
  sessao={...sessao,sessionId:novaSessaoId()};
  if(sessao.accessToken)persistirSessaoEmail();
  return {ok:true,companyId};
}
