import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {PAPEIS_SUPABASE} from "./ponto-eletronico/banco-pglite.test-helper.js";
import {clientPortalFunctionIssues,CLIENT_PORTAL_FUNCTIONS} from "./client-portal-migration-check.js";

const read=name=>readFileSync(`migrations/${name}`,"utf8");
const UP=read("20261114125534_client_portal_atomic_publication.up.sql");
const DOWN=read("20261114125534_client_portal_atomic_publication.down.sql");
let pg;
const functions=async()=>(await pg.query(`
  select p.proname as name,
         has_function_privilege('service_role',p.oid,'execute') as service,
         has_function_privilege('anon',p.oid,'execute') as anon,
         has_function_privilege('authenticated',p.oid,'execute') as authenticated
    from pg_proc p
   where p.pronamespace='public'::regnamespace and p.proname=any($1)`,[[...CLIENT_PORTAL_FUNCTIONS]])).rows;

beforeAll(async()=>{pg=new PGlite();await pg.exec(PAPEIS_SUPABASE);await pg.exec(read("005_client_portal_foundation.up.sql"));},30000);
afterAll(async()=>{await pg.close();});

describe("migration das funções do Portal do Cliente",()=>{
  it("só com a fundação (estado da produção em 17/12/2026) a conferência acusa as funções ausentes",async()=>{
    expect(clientPortalFunctionIssues(await functions())).toEqual([
      "função ausente: client_portal_manage","função ausente: client_portal_change_password",
    ]);
  });
  it("aplica duas vezes sem erro, restringe a service_role e cria o acesso do cliente",async()=>{
    await pg.exec(UP);await pg.exec(UP);
    expect(clientPortalFunctionIssues(await functions())).toEqual([]);
    await pg.query("select public.client_portal_manage($1,$2,$3,$4,$5::jsonb)",["mrc","obra-1","admin-1","provision",
      JSON.stringify({email:"cliente@example.com",phone:"",password_hash:"scrypt-v1$teste",profile:"owner"})]);
    const access=(await pg.query("select m.project_id,m.profile,m.active,u.email from client_portal_project_memberships m join client_portal_users u on u.id=m.portal_user_id")).rows;
    expect(access).toEqual([{project_id:"obra-1",profile:"owner",active:true,email:"cliente@example.com"}]);
    expect((await pg.query("select event_type from client_portal_audit_events")).rows).toEqual([{event_type:"access_provisioned"}]);
  });
  it("o rollback remove só as funções e a reaplicação as devolve",async()=>{
    await pg.exec(DOWN);await pg.exec(DOWN);
    expect(await functions()).toEqual([]);
    expect((await pg.query("select count(*)::int n from client_portal_users")).rows[0].n).toBe(1);
    await pg.exec(UP);
    expect(clientPortalFunctionIssues(await functions())).toEqual([]);
  });
  it("a conferência acusa função aberta ao público",()=>{
    expect(clientPortalFunctionIssues([
      {name:"client_portal_manage",service:true,anon:true,authenticated:false},
      {name:"client_portal_change_password",service:false,anon:false,authenticated:false},
    ])).toEqual(["client_portal_manage acessível a anon/authenticated","client_portal_change_password sem permissão para service_role"]);
  });
});
