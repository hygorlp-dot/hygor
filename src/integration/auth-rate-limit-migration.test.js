import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AUTH_RATE_LIMIT_MIGRATIONS } from "../../server/auth-rate-limit-migrations.js";

describe("SEC-002 — limite de tentativas compartilhado", () => {
  const sql=fs.readFileSync(path.join(process.cwd(),"migrations","20260726_auth_rate_limit.sql"),"utf8");
  const successSql=fs.readFileSync(path.join(process.cwd(),"migrations","20260727_auth_rate_limit_success.sql"),"utf8");
  const api=fs.readFileSync(path.join(process.cwd(),"api","data.js"),"utf8");
  const auxiliaryAuth=fs.readFileSync(path.join(process.cwd(),"server","app-auth.js"),"utf8");
  const security=fs.readFileSync(path.join(process.cwd(),"server","app-auth-security.js"),"utf8");

  it("persiste somente um hash do sujeito e aplica bloqueio atômico",()=>{
    expect(sql).toContain("subject_hash text not null");
    expect(sql).toContain("primary key (company_id, subject_hash)");
    expect(sql).toContain("on conflict(company_id,subject_hash) do update");
    expect(sql).toContain("auth_rate_limit_failure");
    expect(sql).toContain("p_limit integer default 8");
    expect(sql).toContain("blocked_until-now()");
  });

  it("não expõe as RPCs SECURITY DEFINER ao navegador",()=>{
    expect(sql).toContain("revoke all on function public.auth_rate_limit_status(text,text) from public, anon, authenticated");
    expect(sql).toContain("revoke all on function public.auth_rate_limit_failure(text,text,integer,integer) from public, anon, authenticated");
    expect(sql).toContain("grant execute on function public.auth_rate_limit_status(text,text) to service_role");
    expect(sql).toContain("grant execute on function public.auth_rate_limit_failure(text,text,integer,integer) to service_role");
    expect(successSql).toContain("revoke all on function public.auth_rate_limit_success(text,text)");
    expect(successSql).toContain("grant execute on function public.auth_rate_limit_success(text,text)");
  });

  it("limita PIN e e-mail, mas não bloqueia sessão JWT válida pelo IP",()=>{
    expect(api).toContain('rateLimitCentral(ip,"status")');
    expect(api).toContain('rateLimitCentral(ip,"failure")');
    expect(api).toContain('rateLimitCentral(limiteUsuario,"status")');
    expect(api).toContain('rateLimitCentral(limiteUsuario,"failure")');
    expect(api).toContain('rateLimitCentral(limiteUsuario,"success")');
    expect(api).toContain('const usaPin=!accessToken');
    expect(api).toContain('rateLimitCentral(authSubject,"status")');
    expect(api).toContain('rateLimitCentral(authSubject,"failure")');
    expect(api).toContain('rateLimitCentral(authSubject,"success")');
    expect(api).toContain("createAppAuthRateLimiter({ db, currentCompany })");
    expect(security).toContain("await applyPersistentAuthRateLimit(db,{company:currentCompany(),subject,action})");
    expect(auxiliaryAuth).toContain("applyPersistentAuthRateLimit");
    expect(security).toContain('crypto.createHash("sha256")');
    expect(security).toContain("crypto.scryptSync");
  });

  it("o gate de produção reaplica as RPCs e depois fixa o search_path",()=>{
    // A sequência é executada de verdade em server/auth-rate-limit-search-path.pglite.test.js.
    expect(AUTH_RATE_LIMIT_MIGRATIONS).toEqual(["20260726_auth_rate_limit.sql","20260727_auth_rate_limit_success.sql","032_auth_rate_limit_search_path.up.sql"]);
  });

  it("migra PIN legado e cria novos PINs somente no servidor",()=>{
    const login=fs.readFileSync(path.join(process.cwd(),"src","components","login","LoginScreen.jsx"),"utf8");
    const legacy=fs.readFileSync(path.join(process.cwd(),"src","LegacyApp.jsx"),"utf8")
      +fs.readFileSync(path.join(process.cwd(),"src","domains","administracao","LegacySettings.jsx"),"utf8");
    expect(security).toContain("APP_PIN_PREFIX=\"scrypt-v1\"");
    expect(auxiliaryAuth).toContain('p_action:"auth_pin_upgraded"');
    expect(api).toContain('action==="auth-pin-set"');
    expect(api).toContain("pin:hashAppPin(pinInicial)");
    expect(login).toContain("pinPlain:pin");
    expect(login).not.toContain("const hashPin");
    expect(legacy).not.toContain("const hashPin");
    expect(legacy).toContain("definirPinOperador(userId,newPin)");
  });
});
