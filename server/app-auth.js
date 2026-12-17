import {currentCompany} from './company-context.js';
import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import { compactProfiles, decodeAppData, encodeAppData } from "./data-codec.js";
import { applyPersistentAuthRateLimit, hashAppPin, verifyAppPin } from "./app-auth-security.js";
import { criarValidadorDeToken } from "./token-auth.js";
import { findLinkedAppUser } from "./app-identity.js";
import { assuntoLimitePinUsuario } from "./login-identity.js";
import { resolveOperatorProfile } from "./operator-profile.js";

const URL = process.env.SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DATA_KEY = "arced_ponto_v1";
const PROFILE_KEY = "arced_auth_profiles_v1";

// Cliente só para validar tokens, compartilhado entre requisições da mesma
// instância: o cache das chaves públicas (JWKS) do getClaims mora no cliente, e
// um cliente novo a cada chamada o perderia. Nunca é usado para .from()/.rpc().
let validadorDeToken = null;
const validarToken = accessToken => {
  validadorDeToken ??= criarValidadorDeToken(createClient(URL, SERVICE, {
    auth: { persistSession: false, autoRefreshToken: false },
  }), {expectedIssuer:URL.replace(/\/+$/, "") + "/auth/v1"});
  return validadorDeToken(accessToken);
};

// Autenticação comum às rotas auxiliares. Assim, consultas externas e IA
// ficam disponíveis para todo operador autenticado, sem transformar a função
// serverless em um endpoint público que possa consumir a cota da empresa.
export const authenticateAppContext = async ({ userId, pin, accessToken, operatorProfile } = {}) => {
  if (!URL || !SERVICE) return null;
  const db = createClient(URL, SERVICE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // db.auth.getUser(accessToken) muda o estado interno de autenticação do
  // cliente (achado de 24/08/2026, ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md),
  // afetando .from()/.rpc() posteriores. Por isso a validação do token usa um
  // cliente à parte (validarToken), nunca `db`.
  const centralSubject = assuntoLimitePinUsuario(userId);
  if (!accessToken) {
    if (typeof userId !== "string" || !userId || typeof pin !== "string" || !pin) return null;
    const central = await applyPersistentAuthRateLimit(db, {company:currentCompany(),subject:centralSubject,action:"status"});
    if (!central || central.blocked) return null;
  }
  const {data:profileRow,error:profileError}=await db.from("company_app_data")
    .select("value")
    .eq("company_id", currentCompany())
    .eq("key", PROFILE_KEY)
    .maybeSingle();
  if(profileError)return null;
  let payload=profileRow?.value||null;
  // Índices antigos não possuíam o hash do PIN nem as obras (usadas pelo
  // escopo de upload do OneDrive). Fazemos uma única leitura do blob legado
  // e regeneramos o índice; autenticações seguintes permanecem leves e não
  // descompactam toda a empresa.
  const indexedUser=(payload?.usuarios||[]).find(u=>u.id===userId);
  const needsFullPayload=operatorProfile==="financeiro"||!payload||!Array.isArray(payload?.obras)||(!accessToken&&userId&&pin&&!indexedUser?.pin);
  if(needsFullPayload){
    const {data,error}=await db.from("company_app_data")
      .select("value")
      .eq("company_id",currentCompany())
      .eq("key",DATA_KEY)
      .maybeSingle();
    if(error||!data)return null;
    const fullPayload=decodeAppData(data.value);
    payload=compactProfiles(fullPayload);
    if(operatorProfile!=="financeiro"){
      const {error:indexError}=await db.from("company_app_data").upsert({
        company_id:currentCompany(),key:PROFILE_KEY,value:payload,updated_at:new Date().toISOString(),
      },{onConflict:"company_id,key"});
      if(indexError)console.error("Não foi possível atualizar o índice de autenticação:",indexError.message);
    }
  }
  const contextFor=user=>{
    const actor=user&&resolveOperatorProfile(user,operatorProfile);
    return actor?{user:actor,payload}:null;
  };
  if (accessToken) {
    const { data: auth, error: authError } = await validarToken(accessToken);
    return !authError ? contextFor(findLinkedAppUser(payload, auth?.user)) : null;
  }

  const user = (payload?.usuarios || []).find(u => u.id === userId && u.active !== false);
  const verification=user&&pin?verifyAppPin(pin,user.pin):{ok:false,needsUpgrade:false};
  if (!verification.ok){
    await applyPersistentAuthRateLimit(db,{company:currentCompany(),subject:centralSubject,action:"failure"});
    return null;
  }
  await applyPersistentAuthRateLimit(db,{company:currentCompany(),subject:centralSubject,action:"success"});
  if(verification.needsUpgrade){
    const upgradedPin=hashAppPin(pin);
    const {data:fullRow}=await db.from("company_app_data").select("value,updated_at")
      .eq("company_id",currentCompany()).eq("key",DATA_KEY).maybeSingle();
    if(fullRow){
      const full=decodeAppData(fullRow.value);
      const usuarios=(full.usuarios||[]).map(item=>item.id===user.id?{...item,pin:upgradedPin}:item);
      const next={...full,usuarios};
      const correlationId=crypto.randomUUID();
      const saved=await db.rpc("company_save_with_audit",{
        p_company_id:currentCompany(),p_key:DATA_KEY,p_expected_updated_at:fullRow.updated_at,p_value:encodeAppData(next),
        p_actor_id:String(user.id),p_actor_name:String(user.nome||user.email||"Operador"),
        p_correlation_id:correlationId,p_action:"auth_pin_upgraded",
        p_before:{userId:user.id,algorithm:"sha256"},p_after:{userId:user.id,algorithm:"scrypt-v1"},
      });
      const result=Array.isArray(saved.data)?saved.data[0]:saved.data;
      if(!saved.error&&result?.applied){
        user.pin=upgradedPin;
        payload={...payload,usuarios:(payload.usuarios||[]).map(item=>item.id===user.id?{...item,pin:upgradedPin}:item)};
        await db.from("company_app_data").upsert({company_id:currentCompany(),key:PROFILE_KEY,value:payload,updated_at:new Date().toISOString()},{onConflict:"company_id,key"});
      }
    }
  }
  return contextFor(user);
};

export const authenticateAppUser = async (credentials = {}, options = {}) =>
  (await authenticateAppContext(credentials, options))?.user || null;
