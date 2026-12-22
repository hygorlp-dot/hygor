import {afterAll,beforeAll,beforeEach,expect,it,vi} from 'vitest';
const state=vi.hoisted(()=>({rows:{},queries:[],authId:'auth-admin'}));
const queryFor=()=>{
  const filters={},query={select(){return this;},eq(key,value){filters[key]=value;return this;},in(){return this;},like(){return this;},order(){return this;},
    upsert:async()=>({error:null}),
    maybeSingle:async()=>{
      state.queries.push({...filters});
      return {data:state.rows[filters.company_id]?.[filters.key]||null,error:null};
    },then(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject);},
  };return query;
};
const db=vi.hoisted(()=>({from:vi.fn(()=>queryFor()),rpc:vi.fn(async()=>({data:null,error:null})),auth:{getUser:vi.fn(async token=>token==='valid'?{data:{user:{id:state.authId,email:''}},error:null}:{data:null,error:{message:'invalid'}})}}));
db.auth.signInWithPassword=vi.fn();
vi.mock('@supabase/supabase-js',()=>({createClient:()=>db}));
let handler;
const request=async body=>{
  let status=200,json;const headers={};const res={headersSent:false,setHeader(name,value){headers[name]=value;},status(value){status=value;return this;},json(value){json=value;return value;}};
  await handler({method:'POST',body,query:{},headers:{'x-forwarded-for':'local'}},res);return {status,json,headers};
};
beforeAll(async()=>{
  vi.stubEnv('SUPABASE_URL','https://isolated.local.test');vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','local-only');
  vi.stubEnv('COMPANY_ISOLATION_ENABLED','true');vi.stubEnv('POSTGRES_URL_NON_POOLING','');
  ({default:handler}=await import('../../api/data.js'));
},30000);
afterAll(()=>{vi.unstubAllEnvs();vi.resetModules();});
beforeEach(()=>{
  state.queries=[];state.authId='auth-admin';
  db.auth.signInWithPassword.mockReset();
  state.rows=Object.fromEntries(['arcd','mrc'].map(company=>[company,{
    marcell_company_isolation_v1:{value:{version:1,companyId:company,status:'verified'}},
    arced_ponto_v1:{value:{usuarios:[{id:'admin',role:'admin',active:true,authUserId:'auth-admin'}],obras:[{id:company+'-work',name:company}],employees:[]},updated_at:company+'-version'},
  }]));
});

const engineeringEmail='engenharia@example.test';
const login={action:'auth-login',companyId:'arcd',discoverCompany:true,email:engineeringEmail,password:'senha-de-teste',rememberMe:false};
const engineering={id:'engenharia',authUserId:'auth-engenharia',email:engineeringEmail,role:'engenheiro_auditor',active:true};
const authenticated=()=>{
  const user={id:engineering.authUserId,email:engineeringEmail};
  db.auth.signInWithPassword.mockResolvedValue({data:{user,session:{user,access_token:'valid',refresh_token:'refresh'}},error:null});
};

it('abre a MRC pelo login principal quando a identidade autenticada só tem vínculo na MRC',async()=>{
  authenticated();
  state.rows.mrc.arced_ponto_v1.value.usuarios=[engineering];
  const response=await request(login);
  expect(response).toMatchObject({status:200,headers:{'X-MRC-Company':'mrc'},json:{
    companyId:'mrc',companyIsolationEnabled:true,usuario:{id:'engenharia',role:'engenheiro_auditor'},
    data:{obras:[{id:'mrc-work'}]},
  }});
  expect(db.auth.signInWithPassword).toHaveBeenCalledTimes(1);
  expect((await request({...login,discoverCompany:false})).status).toBe(403);
});

it('mantém a empresa pedida quando a pessoa tem vínculo ativo nas duas',async()=>{
  authenticated();
  state.rows.arcd.arced_ponto_v1.value.usuarios=[engineering];
  state.rows.mrc.arced_ponto_v1.value.usuarios=[engineering];
  expect(await request(login)).toMatchObject({status:200,json:{companyId:'arcd',data:{obras:[{id:'arcd-work'}]}}});
  // Só o índice de login da outra empresa é consultado, nunca os dados dela.
  expect(state.queries.some(query=>query.company_id==='mrc'&&query.key==='arced_ponto_v1')).toBe(false);
});

it('não procura vínculo na outra empresa com senha inválida',async()=>{
  db.auth.signInWithPassword.mockResolvedValue({data:null,error:{message:'invalid'}});
  expect(await request(login)).toMatchObject({status:401,json:{companyId:'arcd',error:'E-mail ou senha inválidos.'}});
  expect(state.queries.some(query=>query.company_id==='mrc')).toBe(false);
});

it('recusa sem vínculo, sem erro nem dados, quando a outra empresa ainda não está pronta',async()=>{
  authenticated();
  state.rows.mrc.arced_ponto_v1.value.usuarios=[engineering];
  state.rows.mrc.marcell_company_isolation_v1.value.status='pending';
  const response=await request(login);
  expect(response).toMatchObject({status:403,json:{companyId:'arcd',error:'Conta sem vínculo com um operador ativo do ArcD.'}});
  expect(response.json).not.toHaveProperty('accessToken');
  expect(response.json).not.toHaveProperty('data');
});

it.each([{active:false},{authUserId:'de-outra-conta'}])('nega vínculo alternativo que não pertence à conta ativa (%j)',async override=>{
  authenticated();
  state.rows.mrc.arced_ponto_v1.value.usuarios=[{...engineering,...override}];
  const response=await request(login);
  expect(response).toMatchObject({status:403,json:{companyId:'arcd'}});
  expect(response.json).not.toHaveProperty('accessToken');
  expect(response.json).not.toHaveProperty('data');
});
it('consulta somente linhas da empresa pedida e não mistura cargas simultâneas',async()=>{
  const responses=await Promise.all(['mrc','arcd'].map(companyId=>request({action:'load',companyId,accessToken:'valid'})));
  expect(responses.map(result=>result.status)).toEqual([200,200]);
  expect(responses.map(result=>result.json.data.obras.map(work=>work.id))).toEqual([['mrc-work'],['arcd-work']]);
  expect(responses.map(result=>result.json.companyId)).toEqual(['mrc','arcd']);
  expect(state.queries.every(query=>['mrc','arcd'].includes(query.company_id))).toBe(true);
});
it('um operador autorizado só na ARCD não ganha acesso à MRC pelo parâmetro',async()=>{
  state.rows.mrc.arced_ponto_v1.value.usuarios=[];
  expect((await request({action:'load',companyId:'arcd',accessToken:'valid'})).status).toBe(200);
  const result=await request({action:'load',companyId:'mrc',accessToken:'valid'});
  expect(result.status).toBe(401);expect(result.json.data).toBeUndefined();
});
it('recusa migração incompleta antes de consultar os dados de negócio',async()=>{
  delete state.rows.mrc.marcell_company_isolation_v1;
  const result=await request({action:'load',companyId:'mrc',accessToken:'valid'});
  expect(result).toMatchObject({status:503,json:{code:'COMPANY_NOT_READY'}});
  expect(state.queries).toEqual([{company_id:'mrc',key:'marcell_company_isolation_v1'}]);
});

const indice=usuarios=>({value:{usuarios,obras:[]}});

it('libera a troca de empresa no login e na carga só para quem tem cadastro ativo nas duas',async()=>{
  authenticated();
  for(const company of ['arcd','mrc']){
    state.rows[company].arced_ponto_v1.value.usuarios=[engineering];
    state.rows[company].arced_auth_profiles_v1=indice([engineering]);
  }
  expect((await request(login)).json.usuario).toMatchObject({canSwitchCompany:true});
  state.authId=engineering.authUserId;
  expect((await request({action:'load',companyId:'mrc',accessToken:'valid'})).json.usuario).toMatchObject({canSwitchCompany:true});
});

it.each([
  ['sem cadastro na outra empresa',[],'verified'],
  ['com cadastro desativado',[{...engineering,active:false}],'verified'],
  ['com o mesmo e-mail em outra conta',[{...engineering,authUserId:'de-outra-conta'}],'verified'],
  ['com a outra empresa ainda sem separação conferida',[engineering],'pending'],
])('não libera a troca %s',async(_caso,usuarios,status)=>{
  authenticated();
  state.rows.arcd.arced_ponto_v1.value.usuarios=[engineering];
  state.rows.mrc.arced_auth_profiles_v1=indice(usuarios);
  state.rows.mrc.marcell_company_isolation_v1.value.status=status;
  const response=await request(login);
  expect(response.status).toBe(200);
  expect(response.json.usuario).not.toHaveProperty('canSwitchCompany');
});
