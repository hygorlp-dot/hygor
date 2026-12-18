import {describe,expect,it,vi} from 'vitest';
import {zipSync,strToU8} from 'fflate';
import {createInterBalanceReader} from './inter-bank-balance.js';
import {dreAccountPosition} from '../src/domains/financeiro/dre-bank-position.js';
import {buildFinancialLedger,selectDRE} from '../src/domains/financeiro/ledger.js';

const env={INTER_COMPANY_ID:'mrc',INTER_ERP_ACCOUNT_ID:'inter',INTER_ACCOUNT_NUMBER:'123456',
  INTER_CLIENT_ID:'fixture',INTER_CLIENT_SECRET:'fixture',INTER_CERT_PATH:'cert',INTER_KEY_PATH:'key'};
const input={company:'mrc',user:{role:'admin'},accountId:'inter',year:2026,month:11,
  data:{contasBancarias:[{id:'inter',conta:'12345-6'}]}};
const fixture=()=>vi.fn(async path=>path.startsWith('/oauth')
  ?{access_token:'token-test',expires_in:300}
  :{disponivel:path.endsWith('2026-11-30')?'100.00':'125.50',bloqueadoJudicialmente:10});
const setup=transport=>createInterBalanceReader({env,transport,read:async file=>Buffer.from(file),
  today:()=> '2026-12-02',now:()=>Date.parse('2026-12-02T15:00:00Z')});

describe('consulta de saldos do Inter',()=>{
  it('autentica por certificado, consulta as duas datas e reutiliza a mesma resposta concorrente',async()=>{
    const transport=fixture(),get=setup(transport);
    const [a,b]=await Promise.all([get(input),get(input)]);
    expect(a).toEqual(b);
    expect(a.body.position).toMatchObject({accountId:'inter',source:'inter',balanceKind:'available',
      start:'2026-12-01',end:'2026-12-02',opening:10000,ending:12550});
    expect(transport.mock.calls.map(([path])=>path)).toEqual(['/oauth/v2/token',
      '/banking/v2/saldo?dataSaldo=2026-11-30','/banking/v2/saldo?dataSaldo=2026-12-02']);
    const [,tokenOptions]=transport.mock.calls[0];
    expect(new URLSearchParams(tokenOptions.body).get('scope')).toBe('extrato.read');
    expect(tokenOptions.cert.toString()).toBe('cert');
    expect(tokenOptions.key.toString()).toBe('key');
    expect(transport.mock.calls[1][1].headers['x-conta-corrente']).toBe('123456');
  });

  it('protege perfil, obra, empresa, cadastro, datas e conta corrente sem chamar o Inter',async()=>{
    const transport=fixture(),get=setup(transport);
    for(const user of [{role:'rh'},{role:'admin',obraId:'x'},{role:'financeiro',accessTabs:['dre_emp']}]){
      expect((await get({...input,user})).status).toBe(403);
    }
    for(const options of [{company:'arcd'},{accountId:'outro'},{year:2027},
      {data:{contasBancarias:[{id:'inter',conta:'900000'}]}}]){
      expect((await get({...input,...options})).body.position).toBeNull();
    }
    expect((await get({...input,month:12})).status).toBe(400);
    expect(transport).not.toHaveBeenCalled();
  });

  it('lê o ZIP do banco em memória e rejeita arquivo com chaves ambíguas',async()=>{
    const archiveEnv={...env,INTER_CERT_PATH:'',INTER_KEY_PATH:'',INTER_TLS_ARCHIVE_PATH:'inter.zip'};
    const transport=fixture();
    const read=vi.fn().mockResolvedValueOnce(zipSync({'inter.crt':strToU8('cert'),'inter.key':strToU8('key')}));
    const get=createInterBalanceReader({env:archiveEnv,transport,read,today:()=> '2026-12-02'});
    expect((await get(input)).body.position?.source).toBe('inter');
    expect(read).toHaveBeenCalledExactlyOnceWith('inter.zip');
    expect(transport.mock.calls[0][1]).toMatchObject({cert:Buffer.from('cert'),key:Buffer.from('key')});
    transport.mockClear();
    read.mockResolvedValueOnce(zipSync({'inter.crt':strToU8('cert'),'inter.key':strToU8('key'),'extra.key':strToU8('key')}));
    const retry=createInterBalanceReader({env:archiveEnv,transport,read,today:()=> '2026-12-02'});
    expect((await retry(input)).body).toEqual({position:null,unavailable:true});
    expect(transport).not.toHaveBeenCalled();
  });

  it('usa o OFX quando uma resposta bancária é inválida e não fabrica saldo zero',async()=>{
    const bank=fixture();
    const get=setup(async(...args)=>args[0].includes('2026-12-02')?{disponivel:null}:bank(...args));
    const result=await get(input);
    expect(result.body).toEqual({position:null,unavailable:true});
    const period={start:'2026-12-01',end:'2026-12-02'};
    const data={transacoes:[{id:'x',extratoId:'ofx',contaBancariaId:'inter',data:period.end,valor:10}]};
    const evidence=[{id:'ofx',accountId:'inter',...period,balanceCents:1000,count:1}];
    expect(dreAccountPosition(data,'inter',period,evidence,{preferBankStatement:true,interPosition:result.body.position}))
      .toMatchObject({state:'statement',opening:0,ending:1000});
  });

  it('prioriza os saldos da API somente no mesmo recorte e preserva o razão do DRE',async()=>{
    const {body:{position}}=await setup(fixture())(input);
    const period={start:position.start,end:position.end};
    const data={transacoes:[{id:'x',extratoId:'ofx',contaBancariaId:'inter',data:period.end,valor:10}]};
    const evidence=[{id:'ofx',accountId:'inter',...period,balanceCents:1000,count:1}];
    const snapshot=structuredClone(data);
    const before=selectDRE(buildFinancialLedger(data));
    const options={preferBankStatement:true,interPosition:position};
    expect(dreAccountPosition(data,'inter',period,evidence,options))
      .toMatchObject({state:'inter',opening:10000,ending:12550,incoming:1000});
    expect(dreAccountPosition(data,'outra',period,evidence,options).state).toBe('missing');
    expect(dreAccountPosition(data,'inter',{...period,end:'2026-12-01'},evidence,options).state).toBe('statement-calculated');
    expect(data).toEqual(snapshot);
    expect(selectDRE(buildFinancialLedger(data))).toEqual(before);
  });
});
