// @vitest-environment node
import {afterEach,describe,expect,it,vi} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {findLinkedAppUser} from './app-identity.js';
import {applyPersistentAuthRateLimit} from './app-auth-security.js';
import {validateUploadContent} from './upload-content.js';
import {readCompanyBackupRows} from './company-backup.js';
import {assertReleaseTarget} from '../scripts/run-release-migrations.mjs';

afterEach(()=>vi.unstubAllEnvs());
const dataUrl = (mime,body)=>'data:'+mime+';base64,'+Buffer.from(body).toString('base64');
const migration=name=>readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8');

describe('proteções operacionais do ERP',()=>{
  it('usa somente vínculo único ativo, mesmo que e-mails coincidam',()=>{
    const linked={id:'erp1',authUserId:'actor1',active:true};
    const unlinked={id:'erp2',email:'operador@example.test'};
    expect(findLinkedAppUser({usuarios:[unlinked,linked]},{id:'actor1',email:unlinked.email})).toBe(linked);
    expect(findLinkedAppUser({usuarios:[unlinked,linked]},{id:'unknown',email:unlinked.email})).toBeNull();
    expect(findLinkedAppUser({usuarios:[linked,{...linked,id:'erp3',active:false}]},{id:'actor1'})).toBeNull();
    expect(findLinkedAppUser({usuarios:[{...linked,active:false}]},{id:'actor1'})).toBeNull();
  });
  it('distingue contador novo de resposta indisponível',async()=>{
    const args={company:'mrc',subject:'test',action:'status'};
    const db={rpc:vi.fn()};
    db.rpc.mockResolvedValueOnce({data:[],error:null});
    await expect(applyPersistentAuthRateLimit(db,args)).resolves.toEqual({blocked:false,retryAfter:0});
    db.rpc.mockResolvedValueOnce({data:null,error:null});
    await expect(applyPersistentAuthRateLimit(db,args)).resolves.toBeNull();
    db.rpc.mockRejectedValueOnce(Error('indisponível'));
    await expect(applyPersistentAuthRateLimit(db,args)).resolves.toBeNull();
  });
  it('aceita PNG comum pela representação validada, não pelo nome',async()=>{
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMFsAAAAASUVORK5CYII=','base64');
    expect(await validateUploadContent(dataUrl('image/png',png),'work',10000)).toMatchObject({status:200,ext:'png'});
    expect(await validateUploadContent(dataUrl('image/png',png),'work',10)).toEqual({status:413});
    expect(await validateUploadContent(dataUrl('image/jpeg',png),'work',10000)).toEqual({status:400});
    expect(await validateUploadContent(dataUrl('text/plain','nota de teste'),'chat',10000)).toMatchObject({status:200,ext:'txt'});
  });
  it('lê todas as linhas da empresa em uma única consulta ordenada sem credencial OneDrive',async()=>{
    const db=new PGlite();
    try {
      await db.exec("create table public.company_app_data(company_id text, key text, value jsonb, updated_at timestamptz); insert into company_app_data select 'mrc', 'key-'||lpad(n::text,4,'0'), jsonb_build_object('n',n), now() from generate_series(1,1101)n; insert into company_app_data values ('arcd','privado','{}',now()),('mrc','onedrive_auth_v1','{}',now())");
      vi.stubEnv('POSTGRES_URL_NON_POOLING','synthetic-only');
      const sql=vi.fn(async (parts,...params)=>(await db.query(parts.reduce((s,v,i)=>s+(i?'$'+i:'')+v,''),params)).rows);
      const rows=await readCompanyBackupRows('mrc',callback=>callback(sql));
      expect(sql).toHaveBeenCalledTimes(1);
      expect(rows).toHaveLength(1101);
      expect(rows[0].key).toBe('key-0001');
      expect(rows.at(-1).key).toBe('key-1101');
      expect(typeof rows[0].updated_at).toBe('string');
    } finally { await db.close(); }
  },30000);
  it('mantém contratos das RPCs e permissões após a migração e o rollback',async()=>{
    const db=new PGlite();
    try {
      await db.exec('create role anon; create role authenticated; create role service_role;');
      await db.exec(migration('20260726_auth_rate_limit.sql'));
      await db.exec(migration('20260727_auth_rate_limit_success.sql'));
      await db.exec(migration('025_auth_rate_limit_search_path.up.sql'));
      const {rows} = await db.query("select proconfig[1] as config, has_function_privilege('service_role',oid,'execute') as service, has_function_privilege('anon',oid,'execute') as anon from pg_proc where proname like 'auth_rate_limit_%'");
      expect(rows).toHaveLength(3);
      expect(rows).toEqual(Array(3).fill({config:'search_path=pg_catalog, public, pg_temp',service:true,anon:false}));
      expect((await db.query("select * from public.auth_rate_limit_status('mrc','fixture')")).rows).toEqual([]);
      await db.exec("select * from public.auth_rate_limit_failure('mrc','fixture')");
      expect((await db.query("select * from public.auth_rate_limit_status('mrc','fixture')")).rows[0].blocked).toBe(false);
      await db.exec("select public.auth_rate_limit_success('mrc','fixture')");
      await db.exec(migration('025_auth_rate_limit_search_path.down.sql'));
      expect((await db.query("select * from public.auth_rate_limit_status('mrc','fixture')")).rows).toEqual([]);
    } finally { await db.close(); }
  },30000);
  it('exige o mesmo projeto no endpoint e na conexão de release',()=>{
    const projectRef='abcdefghijklmnopqrst';
    const supabaseUrl='https://'+projectRef+'.supabase.co';
    expect(()=>assertReleaseTarget({projectRef,supabaseUrl,databaseUrl:'postgres://postgres@db.'+projectRef+'.supabase.co:5432/postgres'})).not.toThrow();
    expect(()=>assertReleaseTarget({projectRef,supabaseUrl,databaseUrl:'postgresql://postgres.'+projectRef+'@aws-0-sa-east-1.pooler.supabase.com:5432/postgres'})).not.toThrow();
    expect(()=>assertReleaseTarget({projectRef,supabaseUrl,databaseUrl:'postgres://postgres@db.zzzzzzzzzzzzzzzzzzzz.supabase.co/postgres'})).toThrow();
  });
});
