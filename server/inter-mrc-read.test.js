import { describe, expect, it, vi } from "vitest";
import { interMrcBalanceAction, interMrcReadAction, readInterMrc, readInterMrcBalance } from "./inter-mrc-read.js";
import { dreAccountPosition } from "../src/domains/financeiro/dre-bank-position.js";
import { interMovementKey, selectInterMovement } from "./inter-mrc-sync.js";

const admin={role:"admin"};
const config={account:"000987654",clientId:"fixture-id",clientSecret:"fixture-secret"};
const period={start:"2026-01-01",end:"2026-01-02"};

describe("saldo Inter do DRE da MRC",()=>{
  const input={companyId:"mrc",user:admin,accounts:[{id:"inter",banco:"Banco Inter",conta:"987654"}],
    body:{accountId:"inter",year:2026,month:0},settings:()=>config,today:()=>period.end};
  it("consulta a abertura e o fim do recorte por mTLS e entrega somente a posição",async()=>{
    const send=vi.fn(async (path,options)=>{
      if(path==="/oauth/v2/token"){
        expect(new URLSearchParams(options.body).get("scope")).toBe("extrato.read");
        return {access_token:"fixture-token"};
      }
      expect(options.method).toBeUndefined();
      expect(options.headers["x-conta-corrente"]).toBe(config.account);
      return {disponivel:path.endsWith("2025-12-31")?"3444.88":"4627.74",bloqueadoJudicialmente:200};
    });
    const query={...input,read:(settings,range)=>readInterMrcBalance(settings,range,send)};
    const result=await interMrcBalanceAction(query);
    expect(result).toEqual({status:200,position:{...period,accountId:"inter",source:"inter",
      balanceKind:"available",opening:344488,ending:462774}});
    expect(send.mock.calls.map(([path])=>path)).toEqual([
      "/oauth/v2/token","/banking/v2/saldo?dataSaldo=2025-12-31","/banking/v2/saldo?dataSaldo=2026-01-02",
    ]);
    const data={transacoes:[{id:"reused",data:period.end,valor:11,contaBancariaId:"inter"}]};
    const before=structuredClone(data);
    expect(dreAccountPosition(data,"inter",period,[],{interPosition:result.position}))
      .toMatchObject({state:"inter",opening:344488,ending:462774,incoming:1100});
    expect(dreAccountPosition(data,"outra",period,[],{interPosition:result.position}).state).toBe("missing");
    expect(data).toEqual(before);
  });
  it("recusa outra empresa, outros perfis, outra conta e mantém a fonte anterior quando o banco falha",async()=>{
    const read=vi.fn().mockRejectedValue(new Error("Inter fora do ar"));
    expect((await interMrcBalanceAction({...input,companyId:"arcd",read})).status).toBe(403);
    expect((await interMrcBalanceAction({...input,user:{role:"rh"},read})).status).toBe(403);
    expect((await interMrcBalanceAction({...input,user:{role:"financeiro",obraId:"x"},read})).status).toBe(403);
    expect((await interMrcBalanceAction({...input,body:{...input.body,accountId:"outra"},read})).position).toBeNull();
    expect(read).not.toHaveBeenCalled();
    expect(await interMrcBalanceAction({...input,read})).toEqual({status:200,position:null,unavailable:true});
    const data={transacoes:[{id:"ofx",extratoId:"ex",data:period.start,valor:10,contaBancariaId:"inter"},
      {id:"outro",data:period.end,valor:5,contaBancariaId:"inter"}]};
    const evidence=[{id:"ex",accountId:"inter",...period,balanceCents:1500,count:1}];
    expect(dreAccountPosition(data,"inter",period,evidence,{preferBankStatement:true}))
      .toMatchObject({state:"statement",opening:500,ending:1500,outsideStatement:1});
  });
});

describe("consulta Inter da MRC",()=>{
  it("bloqueia ARCD, função sem permissão e perfil restrito antes de acessar o conector",async()=>{
    const settings=vi.fn();
    for(const context of [{companyId:"arcd",user:admin},{companyId:"mrc",user:{role:"rh"}},
      {companyId:"mrc",user:{role:"financeiro",obraId:"obra"}}]){
      expect(await interMrcReadAction({...context,settings})).toMatchObject({status:403});
    }
    expect(settings).not.toHaveBeenCalled();
  });

  it("consulta apenas quando identifica exatamente uma conta ativa",async()=>{
    const read=vi.fn().mockResolvedValue({balanceCents:120,rows:[]});
    const row={banco:"Banco Intermedium S/A",conta:"987654",ativa:true};
    const context={companyId:"mrc",user:admin,body:{...period,account:"outra"},settings:()=>config,read};
    for(const accounts of [[],[row,row],[{...row,ativa:false}]]){
      expect(await interMrcReadAction({...context,accounts})).toMatchObject({status:409});
    }
    expect(read).not.toHaveBeenCalled();
    const result=await interMrcReadAction({...context,accounts:[row]});
    expect(result).toMatchObject({status:200,ok:true,accountSuffix:"7654"});
    expect(result).not.toHaveProperty("clientSecret");
    expect(read).toHaveBeenCalledExactlyOnceWith(config,period);
  });

  it("usa somente o escopo de leitura e pagina sem expor identificadores pessoais",async()=>{
    const tx={dataTransacao:"2026-01-02",tipoOperacao:"D",valor:"2.01",titulo:"Pix",descricao:"Identificado 123.456.789-00"};
    const send=vi.fn(async (path,options)=>{
      if (path==="/oauth/v2/token") {
        expect(options.method).toBe("POST");
        expect(new URLSearchParams(options.body).get("scope")).toBe("extrato.read");
        return {access_token:"fixture-token"};
      }
      expect(options.method).toBeUndefined();
      expect(options.headers["x-conta-corrente"]).toBe(config.account);
      if (path==="/banking/v2/saldo") return {disponivel:"100.25"};
      const page=new URL(path,"https://example.test").searchParams.get("pagina");
      return {totalPaginas:2,transacoes:page==="0"?[tx]:[{...tx,tipoOperacao:"C",valor:"15.00"}]};
    });
    const result=await readInterMrc(config,period,send);
    expect(result.balanceCents).toBe(10025);
    expect(result.rows).toMatchObject([{amountCents:-201,description:"Identificado [documento omitido]"},{amountCents:1500}]);
    expect(send).toHaveBeenCalledTimes(4);
  });

  it("pagamento de título com idTransacao em base64 ganha referência e pode ser importado sozinho",async()=>{
    // Formato visto em produção em 10/12/2026: 56 caracteres com "=" no fim.
    const idTransacao="QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVphYmNkZWZnaGlqa2w+/w==";
    const titulo={dataTransacao:"2026-01-02",tipoOperacao:"D",valor:"160.00",tipoTransacao:"PAGAMENTO",
      titulo:"Pagamento de Título",descricao:"PJBANK PAGAMENTOS S A",idTransacao,detalhes:{codBarras:"23790000000000000"}};
    const send=vi.fn(async path=>path==="/oauth/v2/token"?{access_token:"t"}:path==="/banking/v2/saldo"?
      {disponivel:"1.00"}:{totalPaginas:1,transacoes:[titulo,{...titulo,idTransacao:"id inválido!"}]});
    const {rows}=await readInterMrc(config,period,send);
    expect(rows[0]).toMatchObject({bankId:idTransacao,amountCents:-16000});
    expect(rows[1].bankId).toBe("");
    const key=interMovementKey(rows[0]);
    expect(key).toMatch(/^[a-f0-9]{64}$/);
    expect(selectInterMovement(rows,"2026-01-02",key)).toBe(rows[0]);
  });

  it("recusa intervalo inválido antes de solicitar OAuth",async()=>{
    const send=vi.fn();
    await expect(readInterMrc(config,{start:"2026-01-01",end:"2026-02-28"},send)).rejects.toMatchObject({status:400});
    expect(send).not.toHaveBeenCalled();
  });

  it("entrega o atalho para o movimento pendente, sem expor a referência bancária",async()=>{
    const bankRow={date:period.start,amountCents:2500,title:"Pix",description:"Pagamento",bankId:"fixture-reference",endToEndId:"fixture-end",name:"Nome da contraparte"};
    const result=await interMrcReadAction({companyId:"mrc",user:admin,body:period,settings:()=>config,
      accounts:[{id:"inter",banco:"Inter",conta:"987654"}],
      transactions:[{id:"erp-row",fitid:"fixture-reference",contaBancariaId:"inter",data:period.start,valor:25,status:"pendente"}],
      read:vi.fn().mockResolvedValue({rows:[bankRow]})});
    expect(result.rows).toMatchObject([{date:period.start,amountCents:2500,title:"Pix",description:"Pagamento",
      link:{state:"linked",transactionId:"erp-row",accountId:"inter",status:"pendente"},
      comparison:{totalCandidates:1,candidates:[{id:"erp-row",amountCents:2500,sharedReference:"eference"}]}}]);
    expect(JSON.stringify(result)).not.toContain("fixture-reference");
    expect(JSON.stringify(result)).not.toContain("fixture-end");
  });
});
