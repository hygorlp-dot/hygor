// @vitest-environment node
import {beforeAll,beforeEach,describe,expect,it,vi} from 'vitest';
const f=vi.hoisted(()=>({
  getBucket:vi.fn(), upload:vi.fn(), sign:vi.fn(), authenticate:vi.fn()
}));
vi.mock('@supabase/supabase-js',()=>({
  createClient:()=>({storage:{getBucket:f.getBucket,from:()=>({upload:f.upload,createSignedUrl:f.sign})}})
}));
vi.mock('../../server/app-auth.js',()=>({authenticateAppContext:f.authenticate}));
let handler;
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMFsAAAAASUVORK5CYII=';
async function post(body){
  let status=200,json;
  const res={setHeader(){},status(value){status=value;return this;},json(value){json=value;return value;}};
  await handler({method:'POST',headers:{},query:{},body},res);
  return {status,json};
}
describe('envio protegido para o Storage',()=>{
  beforeAll(async()=>{
    vi.stubEnv('SUPABASE_URL','https://test.invalid');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','local-fixture');
    vi.stubEnv('COMPANY_ISOLATION_ENABLED','false');
    vi.stubEnv('COMPANY_ID','arcd');
    ({default:handler}=await import('../../api/upload.js'));
  });
  beforeEach(()=>{
    vi.clearAllMocks();
    f.authenticate.mockResolvedValue({user:{id:'u',role:'engenheiro',obraId:'obra-1'},payload:{obras:[{id:'obra-1'},{id:'obra-2'}]}});
    f.getBucket.mockResolvedValue({data:{public:false},error:null});
    f.upload.mockResolvedValue({error:null});
  });
  it('usa a extensão do tipo validado e devolve referência privada, sem depender do modo de isolamento',async()=>{
    const res=await post({accessToken:'fixture',obraId:'obra-1',dataUrl:png,ext:'jpeg'});
    expect(res.status).toBe(200);
    expect(res.json.url).toMatch(/^company-file:\/\/arcd\/obra-1\/\d+\/[^/]+\.png$/);
    expect(f.getBucket).toHaveBeenCalledWith('company-files-private');
    expect(f.upload).toHaveBeenCalledWith(res.json.path,expect.any(Buffer),{contentType:'image/png',upsert:false});
  });
  it('não grava em bucket público',async()=>{
    f.getBucket.mockResolvedValue({data:{public:true},error:null});
    expect((await post({accessToken:'fixture',obraId:'obra-1',dataUrl:png})).status).toBe(503);
    expect(f.upload).not.toHaveBeenCalled();
  });
  it('não grava arquivo de obra fora do escopo do perfil',async()=>{
    expect((await post({accessToken:'fixture',obraId:'obra-2',dataUrl:png})).status).toBe(403);
    expect(f.upload).not.toHaveBeenCalled();
  });
});
